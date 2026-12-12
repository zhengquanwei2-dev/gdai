"""Per-project orchestration for a native, capability-limited OpenHands agent."""
import contextlib
import http.server
import io
import json
import os
import secrets
import shutil
import socket
import subprocess
import tempfile
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from pathlib import Path

from project_files import add_attachments, atomic_bytes, export_zip, inventory, project_lock
from runtime import ROOT, VERSION, asset, install
from drafts import prepare, file_hashes, entry_point, record_draft, validate_preview
from intent_prompt import coding_request

ENGINE = "OpenHands Agent Server"
INSTRUCTIONS = """你是模枢工作台的编码助手。在同一轮内理解用户口语需求，结合现有项目和参考文件明确目标、范围、限制及验收标准，再使用 project_files 执行。
先读取再修改，沿用已有项目结构、技术栈和功能。仅在空项目新建普通静态网页时默认 index.html；网页预览禁用联网、模块跨域和系统命令。
有独立 JavaScript 逻辑时用 test_js 和断言实际检查。仅报告实际执行的验证。其他类型项目附上中文运行说明。
继续修改时读取已有文件，保留既有功能。完成后用 finish 给出简短中文交付摘要。"""

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

LOCAL = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
UPSTREAM = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())

def provider_settings(raw):
    raw = raw or {}
    base = str(raw.get("baseUrl") or "").strip().rstrip("/")
    model = str(raw.get("model") or "").strip()
    key = str(raw.get("apiKey") or "")
    url = urllib.parse.urlsplit(base)
    if not (base and model):
        raise ValueError("请在设置中填写支持工具调用的编码模型地址和模型名。")
    if url.scheme not in ("http","https") or not url.hostname or url.username or url.password or url.query or url.fragment:
        raise ValueError("编码模型地址格式不正确")
    endpoint = base if base.endswith("/chat/completions") else base + "/chat/completions"
    proxy = str(raw.get("proxyUrl") or "").strip()
    if proxy:
        parsed = urllib.parse.urlsplit(proxy)
        if parsed.scheme not in ("http", "https") or not parsed.hostname or parsed.username or parsed.password or parsed.query or parsed.fragment or parsed.path not in ("", "/"):
            raise ValueError("编码模型代理地址格式不正确")
    return endpoint, model, key, proxy

def read_json(url, data=None, token=None, timeout=25, method=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["X-Session-API-Key"] = token
    req = urllib.request.Request(url, headers=headers, data=json.dumps(data).encode() if data is not None else None, method=method)
    try:
        with LOCAL.open(req, timeout=timeout) as resp:
            return json.load(resp)
    except urllib.error.HTTPError as exc:
        # Upstream validation messages may contain request models or credentials.
        raise RuntimeError(f"OpenHands 接口 {urllib.parse.urlsplit(url).path} 返回 HTTP {exc.code}") from exc

def forward_model(settings, data, scope=None):
    endpoint, model, key = settings[:3]
    proxy = settings[3] if len(settings) > 3 else ""
    node = os.environ.get("MOSHU_NODE") or shutil.which("node")
    if not node:
        raise ValueError("编码模型连接需要 Node.js 22 或以上")
    process = None
    try:
        lock = scope["lock"] if scope else contextlib.nullcontext()
        with lock:
            if scope and scope["stopped"]:
                raise OSError("编码模型请求已停止")
            process = subprocess.Popen(
                [node, str(Path(__file__).with_name("model-request.mjs"))],
                stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0,
            )
            if scope: scope["processes"].add(process)
        output, _ = process.communicate(json.dumps({"endpoint": endpoint, "provider": {"model": model, "apiKey": key, "proxyUrl": proxy}, "payload": data}).encode(), timeout=190)
    except subprocess.TimeoutExpired as exc:
        process.kill()
        process.communicate()
        raise OSError("编码模型响应超时") from exc
    finally:
        if scope and process:
            with scope["lock"]: scope["processes"].discard(process)
    if process.returncode:
        raise OSError("编码模型连接进程异常退出")
    value = json.loads(output)
    if value.get("error"):
        raise OSError(value["error"])
    body = io.BytesIO(value["body"].encode("utf-8"))
    if not 200 <= value["status"] < 300:
        raise urllib.error.HTTPError(endpoint, value["status"], "Model request failed", {}, body)
    return body

def model_error_detail(exc, settings):
    if not isinstance(exc, urllib.error.HTTPError):
        return ""
    try:
        raw = exc.read(8000).decode("utf-8", "replace")
        value = json.loads(raw)
        if not isinstance(value, dict): return ""
        if value.get("error_code") == 1010 or value.get("error_name") == "browser_signature_banned":
            return "模型服务网关拒绝了客户端连接，请联系接口服务方检查访问规则。"
        detail = value.get("error", {}).get("message") if isinstance(value.get("error"), dict) else value.get("detail") or value.get("message")
        if detail:
            import re
            detail = str(detail)
            if settings[2]: detail = detail.replace(settings[2], "[已隐藏]")
            return re.sub(r"(?i)(?:Bearer\s+\S+|sk-[\w-]+)", "[已隐藏]", detail)[:350]
    except (ValueError, OSError):
        pass
    return ""

def completion_bytes(settings, data, retries=3, scope=None):
    for attempt in range(retries):
        try:
            with forward_model(settings, data, scope) as response:
                body = response.read(10 * 1024 * 1024 + 1)
                if len(body) > 10 * 1024 * 1024:
                    raise ValueError("模型返回内容过大")
                json.loads(body)
                return body
        except (OSError, json.JSONDecodeError) as exc:
            if scope and scope["stopped"]: raise
            if attempt == retries - 1 or (isinstance(exc,urllib.error.HTTPError) and exc.code not in (408,429,500,502,503,504)):
                raise
            time.sleep(1.5 * (attempt + 1))

@contextlib.contextmanager
def model_bridge(settings, state, parts, model_retries=3):
    # The native conversation stores only this project-scoped adapter identity.
    # Every request uses the current user settings, including after changing models.
    errors = []
    scope = {"lock": threading.Lock(), "stopped": False, "processes": set()}
    allowed_images = {url for part in parts for url in part.get("image_urls", [])}
    class Bridge(http.server.BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass
        def do_POST(self):
            if self.path != "/v1/chat/completions" or not secrets.compare_digest(
                self.headers.get("Authorization", ""), "Bearer " + state["bridgeKey"]
            ):
                self.send_error(403)
                return
            data = {}
            try:
                size = int(self.headers.get("Content-Length", "0"))
                if size <= 0 or size > 96 * 1024 * 1024:
                    self.send_error(413)
                    return
                data = json.loads(self.rfile.read(size))
                # The native conversation includes earlier attachments. Send each
                # selected image only once, at its most recent use in this round.
                seen_images = set()
                for message in reversed(data.get("messages", [])):
                    if not isinstance(message.get("content"), list):
                        continue
                    cleaned = []
                    for part in message["content"]:
                        if part.get("type") == "image_url":
                            url = part["image_url"].get("url")
                            if url not in allowed_images or url in seen_images:
                                continue
                            seen_images.add(url)
                        cleaned.append(part)
                    message["content"] = cleaned or [{"type":"text", "text":"[附件已存入项目素材]"}]
                body = completion_bytes(settings, data, retries=model_retries, scope=scope)
                self.send_response(200)
                self.send_header("Content-Type","application/json")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
            except Exception as exc:
                code = exc.code if isinstance(exc, urllib.error.HTTPError) else 502
                has_images = any(part.get("type") == "image_url" for m in data.get("messages",[]) if isinstance(m.get("content"),list) for part in m["content"])
                hint = "可把图片改成「仅作为文件」，并用文字描述布局。" if has_images and code in (400,415,422) else "请检查模型服务后重试。"
                detail = model_error_detail(exc, settings)
                errors.append(f"编码模型请求失败（HTTP {code}）。" + (detail or hint))
                self.send_error(code, "Model request failed")
    try:
        server = http.server.ThreadingHTTPServer(("127.0.0.1", state.get("port", 0)), Bridge)
    except OSError as exc:
        raise RuntimeError("该项目的本地模型端口已被占用，请结束占用后重试。") from exc
    state["port"] = server.server_port
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        yield errors
    finally:
        with scope["lock"]:
            scope["stopped"] = True
            for process in list(scope["processes"]):
                if process.poll() is None: process.terminate()
        server.shutdown()
        server.server_close()

def saved_state(project):
    file = project / "session.json"
    if file.exists():
        return json.loads(file.read_text(encoding="utf-8"))
    return {"id": str(uuid.uuid4()), "bridgeKey": secrets.token_hex(32), "serverKey": secrets.token_hex(32)}

def save_state(project, state):
    atomic_bytes(project / "session.json", json.dumps(state).encode())

def clean_env(project, state, draft, plugin=None, review=False):
    private = str(project / "agent")
    env = {key: os.environ[key] for key in ("SystemRoot","WINDIR","COMSPEC","TEMP","TMP","PATH","LANG","MOSHU_NODE") if key in os.environ}
    env.update({
        "HOME": private, "USERPROFILE": private, "APPDATA": private, "LOCALAPPDATA": private,
        "OH_SESSION_API_KEYS_0": state["serverKey"], "OH_SECRET_KEY": state["serverKey"],
        "OH_ENABLE_VSCODE": "false", "OH_PRELOAD_TOOLS": "false", "OH_MAX_CONCURRENT_RUNS":"1",
        "OH_LEASE_TTL_SECONDS":"0",
        "LITELLM_LOCAL_MODEL_COST_MAP": "True", "DO_NOT_TRACK":"1", "HF_HUB_OFFLINE":"1",
        "NO_PROXY": "localhost,127.0.0.1", "MOSHU_DRAFT": str(draft), "PYTHONIOENCODING":"utf-8", "PYTHONUTF8":"1",
    })
    if plugin:
        env.update({"MOSHU_PLUGIN_URL":plugin["url"],"MOSHU_PLUGIN_TOKEN":plugin["token"]})
    if review:
        env["MOSHU_REVIEW_ONLY"] = "1"
    return env

def unpack_candidates():
    preferred = os.environ.get("MOSHU_AGENT_TEMP")
    if preferred:
        yield Path(preferred)
    try:
        yield Path(tempfile.gettempdir())
    except OSError:
        pass
    if os.name == "nt":
        import ctypes
        drives = ctypes.windll.kernel32.GetLogicalDrives()
        for n in range(26):
            if drives & (1 << n):
                drive = Path(chr(65+n) + ":/")
                if ctypes.windll.kernel32.GetDriveTypeW(str(drive)) == 3:
                    yield drive

@contextlib.contextmanager
def unpack_directory():
    # The portable executable expands ~276 MB. If its process tree is stopped
    # on Windows the bootloader can't remove its own _MEI directory.
    seen = set()
    for parent in unpack_candidates():
        try:
            parent = parent.resolve()
            if parent in seen:
                continue
            seen.add(parent)
            if not parent.is_dir() or shutil.disk_usage(parent).free < 512 * 1024 * 1024:
                continue
            stage = tempfile.TemporaryDirectory(prefix="moshu-openhands-", dir=parent)
            break
        except OSError:
            continue
    else:
        raise RuntimeError("启动编码引擎需要至少 512 MiB 的本地临时空间，请释放磁盘空间，或设置 MOSHU_AGENT_TEMP 指向其他可写目录。")
    try:
        yield stage.name
    finally:
        # Windows can report that the process tree exited before a mapped .pyd
        # is unlocked. Only retry cleanup of the directory this invocation owns.
        for attempt in range(21):
            try:
                stage.cleanup()
                break
            except PermissionError:
                if attempt == 20:
                    raise
                time.sleep(0.25)

@contextlib.contextmanager
def server_process(project, state, draft, progress, plugin=None, review=False):
    binary = install(progress)
    home = project / "agent"
    home.mkdir(exist_ok=True)
    # v1.65 writes UTF-8 but restores base_state.json with Windows' ANSI codepage.
    # ASCII JSON escapes preserve the complete Unicode record for either reader.
    record_dir = home / "workspace" / "conversations" / uuid.UUID(state["id"]).hex
    for name in ("base_state.json", "meta.json"):
        record = record_dir / name
        if record.is_file():
            stored = record.read_bytes()
            doc = json.loads(stored)
            changed = False
            if name == "base_state.json":
                llm = doc.get("agent", {}).get("llm", {})
                if llm.get("model") == "openai/moshu-coding":
                    capabilities = llm.get("capability_overrides") or {}
                    if capabilities.get("supports_vision") is not True:
                        llm["capability_overrides"] = {**capabilities, "supports_vision":True}
                        changed = True
            if changed or (os.name == "nt" and not stored.isascii()):
                atomic_bytes(record, json.dumps(doc, ensure_ascii=True).encode("ascii"))
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    url = "http://127.0.0.1:" + str(port)
    progress("正在启动此项目的 OpenHands")
    with unpack_directory() as stage, (home / "server.log").open("wb") as log:
        env = clean_env(project, state, draft, plugin, review)
        env.update({"TEMP":stage, "TMP":stage, "TMPDIR":stage})
        proc = subprocess.Popen(
            [str(binary), "--host","127.0.0.1","--port",str(port),"--extra-python-path",str(ROOT),"--import-modules","moshu_tool"],
            cwd=home, env=env, stdin=subprocess.DEVNULL, stdout=log, stderr=log,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
        try:
            until = time.monotonic() + 120
            while time.monotonic() < until:
                if proc.poll() is not None:
                    raise RuntimeError("OpenHands 未能启动，请查看项目私有目录 agent/server.log")
                try:
                    read_json(url + "/api/conversations/count", token=state["serverKey"], timeout=1)
                    break
                except (OSError, RuntimeError):
                    time.sleep(0.4)
            else:
                raise RuntimeError("OpenHands 启动超时")
            yield url
        finally:
            if proc.poll() is None:
                if os.name == "nt":
                    subprocess.run(["taskkill.exe","/pid",str(proc.pid),"/t","/f"], capture_output=True,
                                   creationflags=subprocess.CREATE_NO_WINDOW)
                else:
                    proc.terminate()
                try:
                    proc.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    proc.kill()
                    proc.wait()

def agent_turn(project, draft, state, prompt, settings, progress, parts, plugin, checkpoint, review=False, check_stop=lambda: None):
    with model_bridge(settings, state, parts) as errors, server_process(project,state,draft,progress,plugin,review) as url:
        save_state(project, state)
        api = url + "/api/conversations"
        secret = state["serverKey"]
        work = project / "agent" / "workspace" / "project"
        work.mkdir(parents=True, exist_ok=True)
        payload = {
            "conversation_id":state["id"], "workspace":{"working_dir":str(work)},
            "agent":{"kind":"Agent", "system_prompt":INSTRUCTIONS, "tools":[{"name":"project_files"}],
                     "llm":{"model":"openai/moshu-coding", "api_mode":"chat", "base_url":f"http://127.0.0.1:{state['port']}/v1",
                            "api_key":state["bridgeKey"], "num_retries":0, "stream":False, "timeout":195,
                            "capability_overrides":{"supports_vision":True},"max_output_tokens":16000}},
            "max_iterations":40, "tool_module_qualnames":{"project_files":"moshu_tool"},
        }
        info = read_json(api, payload, secret, timeout=95)
        session = api + "/" + state["id"]
        if not info.get("title"):
            read_json(session, {"title":prompt[:120]}, secret, method="PATCH")
        events_url = session + "/events/search?sort_order=TIMESTAMP_DESC&limit=50"
        known = {ev["id"] for ev in read_json(events_url,token=secret).get("items",[])}
        names, _ = inventory(draft)
        prompt += "\n\n本次工作区现有文件如下，以此列表为准。如先前未完成的尝试中写过某文件、但此处未列出，请重新写入。\n" + json.dumps(names,ensure_ascii=False)
        progress("OpenHands 正在处理需求")
        # The public events endpoint returns after queueing the turn. The private
        # OpenAI gateway has a fixed two-minute deadline irrespective of client timeout.
        content = [{"type":"text","text":prompt}, *parts]
        read_json(session + "/events", {"role":"user","content":content,"run":True}, secret, timeout=95)
        deadline = time.monotonic() + 1200
        final_message = ""
        visited = set(known)
        while time.monotonic() < deadline:
            check_stop()
            events = read_json(events_url,token=secret).get("items",[])
            for event in reversed(events):
                if event["id"] in visited:
                    continue
                visited.add(event["id"])
                action = event.get("action") or {}
                operation = action.get("operation")
                if operation:
                    label = {"list":"列出项目文件","read":"读取文件","write":"写入文件","delete":"移除文件","test_js":"运行 JavaScript 断言","plugin":"调用插件"}.get(operation, operation)
                    progress((label + " " + str(action.get("path","")))[:220])
                if action.get("kind") == "FinishAction":
                    final_message = action.get("message") or final_message
                if event.get("kind") == "ObservationEvent" and not event.get("observation",{}).get("is_error") and event.get("tool_name") == "project_files":
                    checkpoint()
                if event.get("kind") == "MessageEvent" and event.get("source") == "agent":
                    final_message = " ".join(part.get("text","") for part in event.get("llm_message",{}).get("content",[]) if part.get("type")=="text") or final_message
                if event.get("key") == "execution_status":
                    status = event.get("value")
                    if status == "finished":
                        return final_message or "项目文件已保存。"
                    if status in ("error","stuck","paused","waiting_for_confirmation"):
                        raise RuntimeError(errors[-1] if errors else "编码服务未完成本轮，草稿已保留（"+status+"）。")
            if errors:
                raise RuntimeError(errors[-1])
            time.sleep(0.35)
        raise RuntimeError("OpenHands 本轮运行超时，已保留上次交付的文件。")

def run_project(project, prompt, provider, attachments, progress, task_id=None, parts=None, plugin=None, resume=False, review=False, executor=None, engine=None, state_loader=None, original_request=None, clarification_supported=False):
    settings = provider_settings(provider)
    if not isinstance(prompt,str) or not prompt.strip():
        raise ValueError("请输入编码需求")
    task_id = task_id or str(uuid.uuid4())
    project = project.resolve()
    with project_lock(project), contextlib.ExitStack() as cleanup:
        source = project / "source"
        previous = project / "previous"
        if previous.exists() and not source.exists():
            previous.rename(source)
        if previous.exists():
            shutil.rmtree(previous)
        state = (state_loader or saved_state)(project)
        state["taskId"] = task_id
        state.pop("outcome", None)
        published = file_hashes(source)
        had_draft = (project / "draft-source").exists()
        prompt = coding_request(prompt, original_request, review=review, existing=bool(published), clarification=clarification_supported)
        if review:
            draft = Path(cleanup.enter_context(tempfile.TemporaryDirectory(dir=project)))
            draft_source = project / "draft-source"
            base = draft_source if resume and draft_source.is_dir() else source
            if base.is_dir():
                inventory(base)
                shutil.copytree(base, draft, dirs_exist_ok=True)
            prompt += "\n用户要求只审阅和解释。请读取项目并给出审阅意见。"
        else:
            draft = prepare(project,task_id,resume)
        imported = add_attachments(draft, attachments)
        initial = file_hashes(draft)
        prompt += "\n本轮附件与实际文件路径：" + json.dumps([{"name":a["name"],"path":f} for a,f in zip(attachments,imported)], ensure_ascii=False)
        if plugin:
            prompt += "\n本轮可用 MCP 工具，使用 project_files 的 plugin 操作，path 填 name，content 填 JSON 参数：\n" + json.dumps(plugin["tools"],ensure_ascii=False)
        def checkpoint():
            if not review:
                record_draft(project, task_id, inventory(draft)[0])
        def check_stop():
            if (project / "agent" / ("stop-" + task_id)).exists():
                raise RuntimeError("已停止编码，草稿已保留。")
        try:
            checkpoint()
            check_stop()
            summary = (executor or agent_turn)(project,draft,state,prompt,settings,progress,parts or [],plugin,checkpoint,review,check_stop)
            check_stop()
            if review:
                return {"summary":summary,"files":list(published),"changedFiles":[],"preview":entry_point(published),
                        "engine":engine or ENGINE,"conversationId":state["id"], **({"usage":state["usage"]} if state.get("usage") else {})}
            final = file_hashes(draft)
            if clarification_supported and state.get("outcome") == "clarification":
                if not isinstance(summary, str) or not summary.strip():
                    raise ValueError("编码助手未返回需要补充的具体问题，请继续补充需求。")
                if final != initial:
                    raise ValueError("本轮仍需补充需求，但已修改工作草稿，暂未发布。草稿已保留。\n" + summary)
                # Only discard a new, unchanged copy. Imported attachments and a
                # pre-existing user draft remain recoverable while waiting.
                if not had_draft and final == published:
                    shutil.rmtree(draft)
                    (project / "code-draft.json").unlink(missing_ok=True)
                return {"summary":summary,"outcome":"clarification","files":list(published),"changedFiles":[],"preview":entry_point(published),
                        "engine":engine or ENGINE,"conversationId":state["id"], **({"usage":state["usage"]} if state.get("usage") else {})}
            if final == initial:
                raise ValueError("本轮没有修改源码，未交付新的版本。可以补充要求后继续。")
            if not final:
                raise ValueError("编码模型没有交付文件，草稿已保留。")
            preview = entry_point(final)
            validate_preview(draft, preview)
            if file_hashes(source) != published:
                raise ValueError("正式源码已被其他操作修改，本次草稿已保留，请核对后再提交。")
            progress("正在保存项目文件")
            if source.exists():
                source.rename(previous)
            try:
                draft.rename(source)
            except BaseException:
                if previous.exists():
                    previous.rename(source)
                raise
            (project / "code-draft.json").unlink(missing_ok=True)
            if previous.exists():
                shutil.rmtree(previous)
            changed_files = sorted(name for name in set(published) | set(final) if published.get(name) != final.get(name))
            return {"summary":summary,"preview":preview,"files":list(final),"changedFiles":changed_files,"engine":engine or ENGINE,"conversationId":state["id"], **({"usage":state["usage"]} if state.get("usage") else {})}
        except BaseException:
            if draft.exists():
                checkpoint()
            raise

def coding_status(provider):
    binary, _, _ = asset()
    try:
        provider_settings(provider)
        message = "已配置编码模型，启动任务时连接 OpenHands。"
        ready = True
    except ValueError as exc:
        message, ready = str(exc), False
    return {"ready":ready,"engine":ENGINE,"version":VERSION,"installed":binary.is_file(),"message":message}
