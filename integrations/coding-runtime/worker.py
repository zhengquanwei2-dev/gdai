"""Cline execution with the existing application-owned draft/file boundary."""
import contextlib
import http.server
import json
import os
import queue
import secrets
import shutil
import subprocess
import sys
import threading
import time
import urllib.request
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent / "coding"))
from project_files import MAX_WRITE, inventory, scoped, save_text, check_javascript
from service import INSTRUCTIONS, model_bridge, run_project

ENGINE = "Cline SDK 0.2.2"

def emit(value):
    print(json.dumps(value, ensure_ascii=True), flush=True)

def private_state(project):
    return {"id": str(uuid.uuid4()), "bridgeKey": secrets.token_hex(32)}

@contextlib.contextmanager
def tool_bridge(root, plugin, checkpoint, check_stop, review):
    token = secrets.token_hex(32)
    lock = threading.Lock()
    class Handler(http.server.BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass
        def do_POST(self):
            if self.path != "/tool" or not secrets.compare_digest(self.headers.get("Authorization", ""), "Bearer " + token):
                self.send_error(403)
                return
            try:
                length = int(self.headers.get("Content-Length", "0"))
                if length <= 0 or length > 2 * MAX_WRITE:
                    raise ValueError("工具请求过大")
                action = json.loads(self.rfile.read(length))
                if not isinstance(action, dict):
                    raise ValueError("工具参数无效")
                operation, name, content = action.get("operation"), action.get("path", ""), action.get("content", "")
                if operation not in ("list", "read", "write", "delete", "test_js", "plugin") or not isinstance(name, str) or not isinstance(content, str):
                    raise ValueError("工具操作或参数无效")
                with lock:
                    check_stop()
                    if review and operation in ("write", "delete"):
                        raise ValueError("本轮仅审阅代码，不能修改文件；请使用 list 或 read 并向用户说明结果。")
                    if operation == "list":
                        result = inventory(root)[0]
                    elif operation == "plugin":
                        if not plugin:
                            raise ValueError("本轮未选择插件")
                        request = urllib.request.Request(plugin["url"], data=json.dumps({"name": name, "arguments": json.loads(content or "{}")}).encode(), headers={"Authorization": "Bearer " + plugin["token"], "Content-Type": "application/json"})
                        with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(request, timeout=75) as response:
                            result = response.read(2 * MAX_WRITE).decode("utf-8")
                    else:
                        path = scoped(root, name)
                        if operation == "read":
                            if path.stat().st_size > MAX_WRITE:
                                raise ValueError("文件过大，无法作为文本读取")
                            result = path.read_text(encoding="utf-8-sig")
                        elif operation == "write":
                            save_text(root, name, content); checkpoint(); result = "已保存 " + name
                        elif operation == "delete":
                            path.unlink(); checkpoint(); result = "已移除 " + name
                        else:
                            result = check_javascript(root, name, content)
                    value = {"ok": True, "result": result}
            except Exception as error:
                value = {"ok": False, "error": str(error)[:600]}
            encoded = json.dumps(value, ensure_ascii=False).encode("utf-8")
            try:
                self.send_response(200); self.send_header("Content-Type", "application/json; charset=utf-8"); self.send_header("Content-Length", str(len(encoded))); self.end_headers(); self.wfile.write(encoded)
            except (BrokenPipeError, ConnectionResetError):
                pass
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    server.daemon_threads = True
    thread = threading.Thread(target=server.serve_forever, daemon=True); thread.start()
    try:
        yield "http://127.0.0.1:" + str(server.server_port) + "/tool", token
    finally:
        server.shutdown(); server.server_close()

def cline_turn(project, draft, state, prompt, settings, progress, parts, plugin, checkpoint, review, check_stop):
    task_id = str(uuid.UUID(state["taskId"]))
    state["id"] = task_id
    node = os.environ.get("MOSHU_NODE") or shutil.which("node")
    if not node:
        raise ValueError("Cline SDK 需要 Node.js 22 或以上")
    if not (ROOT / "node_modules" / "@cline" / "sdk" / "package.json").is_file():
        raise ValueError("Cline SDK 尚未安装，请安装 coding-runtime 中锁定的依赖")
    session = project / "agent" / "cline" / (task_id + ".json")
    prompt += "\n当前受控工作副本文件（以此为准，未完成调用不会自动重放）：" + json.dumps(inventory(draft)[0], ensure_ascii=False)
    environment = {key: os.environ[key] for key in ("SystemRoot", "WINDIR", "PATH", "TEMP", "TMP", "MOSHU_NODE") if key in os.environ}
    environment.update({"DO_NOT_TRACK": "1", "OTEL_SDK_DISABLED": "true", "NO_PROXY": "localhost,127.0.0.1", "NODE_NO_WARNINGS": "1"})
    with model_bridge(settings, state, parts, model_retries=1) as errors, tool_bridge(draft, plugin, checkpoint, check_stop, review) as (tool_url, tool_token):
        request = {"taskId": task_id, "instructions": INSTRUCTIONS + "\n调用 finish 完成本轮。工具返回 ok:false 时必须修复原因；只报告真正执行过的检查。",
                   "prompt": prompt, "parts": parts, "sessionFile": str(session), "modelUrl": "http://127.0.0.1:" + str(state["port"]) + "/v1/chat/completions",
                   "modelToken": state["bridgeKey"], "modelName": settings[1], "toolUrl": tool_url, "toolToken": tool_token}
        proc = subprocess.Popen([node, str(ROOT / "agent.mjs")], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                                text=True, encoding="utf-8", cwd=ROOT, env=environment, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        rows, stderr = queue.Queue(), []
        def read_lines():
            for line in proc.stdout:
                rows.put(line)
            rows.put(None)
        def read_errors():
            for line in proc.stderr:
                stderr.append(line[:500]); del stderr[:-4]
        threading.Thread(target=read_lines, daemon=True).start(); threading.Thread(target=read_errors, daemon=True).start()
        proc.stdin.write(json.dumps(request, ensure_ascii=True) + "\n"); proc.stdin.flush()
        deadline = time.monotonic() + 1200
        try:
            progress("Cline SDK 正在受控工作副本中处理需求")
            while time.monotonic() < deadline:
                check_stop()
                try:
                    line = rows.get(timeout=.1)
                except queue.Empty:
                    continue
                if line is None:
                    break
                try:
                    row = json.loads(line)
                except ValueError:
                    continue
                if row.get("progress"):
                    progress(row["progress"])
                if row.get("modelObservation"):
                    emit({"modelObservation": row["modelObservation"]})
                if row.get("error"):
                    raise RuntimeError(errors[-1] if errors else row["error"])
                if row.get("result"):
                    state["usage"] = row["result"].get("usage")
                    state["outcome"] = row["result"].get("outcome", "completed")
                    return row["result"].get("summary") or ("" if state["outcome"] == "clarification" else "项目修改已完成。")
            raise RuntimeError(errors[-1] if errors else "Cline SDK 进程中断或超时，草稿已保留。")
        finally:
            if proc.poll() is None:
                try:
                    proc.stdin.write('{"cancel":true}\n'); proc.stdin.flush(); proc.wait(timeout=5)
                except (OSError, subprocess.TimeoutExpired):
                    proc.kill(); proc.wait(timeout=5)
            proc.stdin.close(); proc.stdout.close(); proc.stderr.close()

def main(request):
    project = Path(request["projectDir"])
    if not project.is_absolute():
        raise ValueError("项目目录应由服务端指定")
    return run_project(project, request["prompt"], request.get("provider") or {}, request.get("attachments") or [], lambda value: emit({"progress": value}),
                       task_id=request.get("taskId"), parts=request.get("parts") or [], plugin=request.get("plugin"), resume=bool(request.get("resumeDraft")),
                       review=bool(request.get("reviewOnly")), executor=cline_turn, engine=ENGINE, state_loader=private_state,
                       original_request=request.get("originalRequest"), clarification_supported=True)

if __name__ == "__main__":
    try:
        emit({"result": main(json.loads(sys.stdin.buffer.readline()))})
    except Exception as error:
        emit({"error": str(error)}); sys.exit(1)
