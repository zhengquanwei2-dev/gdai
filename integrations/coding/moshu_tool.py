"""Registered in the official OpenHands server using --import-modules."""
import json
import os
import threading
import urllib.request
from pathlib import Path
from typing import Literal

from openhands.sdk.tool import Action, Observation, ToolAnnotations, ToolDefinition, ToolExecutor, register_tool
from pydantic import Field

from project_files import MAX_WRITE, check_javascript, inventory, save_text, scoped

class ProjectAction(Action):
    operation: Literal["list", "read", "write", "delete", "test_js", "plugin"]
    path: str = Field(default="", description="Relative project file, e.g. index.html.")
    content: str = Field(default="", description="Full UTF-8 text for write, or JS assertions for test_js.")

class ProjectObservation(Observation):
    pass

class ProjectExecutor(ToolExecutor):
    def __init__(self):
        self.root = Path(os.environ["MOSHU_DRAFT"]).resolve(strict=True)
        self.lock = threading.Lock()

    def __call__(self, action, conversation=None):
        try:
            with self.lock:
                result = self.execute(action)
            return ProjectObservation.from_text(result)
        except Exception as exc:
            return ProjectObservation.from_text(str(exc)[:600], is_error=True)

    def execute(self, action):
        if os.environ.get("MOSHU_REVIEW_ONLY") and action.operation in ("write", "delete"):
            raise ValueError("本轮仅审阅代码，请使用 list 或 read 并向用户说明结果。")
        if action.operation == "plugin":
            address = os.environ.get("MOSHU_PLUGIN_URL")
            if not address:
                raise ValueError("本次没有选择插件")
            payload = json.dumps({"name":action.path, "arguments":json.loads(action.content or "{}")}).encode()
            req = urllib.request.Request(address, data=payload, headers={"Authorization":"Bearer "+os.environ["MOSHU_PLUGIN_TOKEN"],"Content-Type":"application/json"})
            with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(req, timeout=75) as response:
                return response.read().decode("utf-8")
        if action.operation == "list":
            return json.dumps(inventory(self.root)[0], ensure_ascii=False)
        path = scoped(self.root, action.path)
        if action.operation == "read":
            if path.stat().st_size > MAX_WRITE:
                raise ValueError("文件过大，无法作为文本读取")
            return path.read_text(encoding="utf-8-sig")
        if action.operation == "write":
            save_text(self.root, action.path, action.content)
            return "Saved " + action.path
        if action.operation == "delete":
            path.unlink()
            return "Removed " + action.path
        return check_javascript(self.root, action.path, action.content)

class ProjectFilesTool(ToolDefinition[ProjectAction, ProjectObservation]):
    @classmethod
    def create(cls, conv_state=None, **params):
        return [cls(
            action_type=ProjectAction, observation_type=ProjectObservation,
            description=(
                "List, read, write, or delete files in your persistent project. "
                "For a selected plugin use operation plugin, path=tool name and content=JSON arguments per the prompt. "
                "Use test_js to execute a plain standalone JS file plus assertions in an isolated QuickJS "
                "WebAssembly runtime, with no DOM, network, filesystem, timers or imports. "
                "Bundled browser UI is exercised in preview. Write full files and use relative paths."
            ),
            annotations=ToolAnnotations(readOnlyHint=False, destructiveHint=True, idempotentHint=False, openWorldHint=False),
            executor=ProjectExecutor(),
        )]

register_tool(ProjectFilesTool.name, ProjectFilesTool)
