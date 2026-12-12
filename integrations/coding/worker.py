"""Single-operation NDJSON process boundary for the local HTTP service."""
import json
import sys
from pathlib import Path

from project_files import export_zip, project_lock
from service import coding_status, forward_model, provider_settings, run_project

def emit(message):
    print(json.dumps(message, ensure_ascii=True), flush=True)

def main(request):
    provider = request.get("provider") or {}
    op = request.get("op")
    if op == "status":
        return coding_status(provider)
    if op == "test":
        settings = provider_settings(provider)
        payload = {
            "messages":[{"role":"user","content":"Call the connection_ok tool."}],
            "tools":[{"type":"function","function":{"name":"connection_ok","description":"Verify tool calling","parameters":{"type":"object","properties":{}}}}],
            "tool_choice":{"type":"function","function":{"name":"connection_ok"}},"stream":False,
        }
        try:
            with forward_model(settings,payload) as response:
                data = json.load(response)
            calls = data["choices"][0]["message"].get("tool_calls",[])
            if not any(c.get("function",{}).get("name") == "connection_ok" for c in calls):
                raise ValueError("模型可连接，但未执行所需的工具调用。")
        except OSError as exc:
            raise ValueError(f"无法连接编码模型（{getattr(exc,'code','网络错误')}）。请检查地址、密钥和模型名。") from exc
        return {**coding_status(provider), "message":"编码模型连接与工具调用验证通过。"}
    project = Path(request["projectDir"])
    if not project.is_absolute():
        raise ValueError("项目目录应由服务端指定")
    if op == "zip":
        with project_lock(project):
            return export_zip(project)
    if op == "run":
        return run_project(project, request["prompt"],provider,request.get("attachments") or [], lambda s:emit({"progress":s}), task_id=request.get("taskId"),parts=request.get("parts"),plugin=request.get("plugin"),resume=bool(request.get("resumeDraft")),review=bool(request.get("reviewOnly")),original_request=request.get("originalRequest"))
    raise ValueError("未知的编码操作")

if __name__ == "__main__":
    try:
        data = json.loads(sys.stdin.buffer.readline())
        emit({"result":main(data)})
    except Exception as error:
        emit({"error":str(error)})
        sys.exit(1)
