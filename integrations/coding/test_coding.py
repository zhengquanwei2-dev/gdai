"""Real OpenHands binary and its tool loop, driven by a deterministic local LLM fixture."""
import http.server
import json
import os
import subprocess
import sys
import tempfile
import threading
import time
import unittest
from unittest.mock import patch
import uuid
import zipfile
from pathlib import Path

from project_files import add_attachments, check_javascript, scoped
from drafts import entry_point, validate_preview
from service import unpack_directory

ROOT = Path(__file__).resolve().parent

class Fixture(http.server.BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        assert self.headers["Authorization"] == "Bearer test-only"
        assert body["model"] == "fixture"
        tools = [item["function"]["name"] for item in body["tools"]]
        if "connection_ok" in tools:
            name, args = "connection_ok", {}
        else:
            messages = body["messages"]
            latest = max(i for i, m in enumerate(messages) if m["role"] == "user")
            is_edit = "second turn" in str(messages[latest])
            done = any(m["role"] == "tool" for m in messages[latest+1:])
            if done:
                name, args = "finish", {"message":"已完成测试交付"}
            else:
                name = next(n for n in tools if n != "finish")
                args = {"operation":"write","path":"index.html","content":"<button>年份筛选</button>" if is_edit else "<h1>作品集</h1>"}
        response = {
            "id":"chatcmpl-" + uuid.uuid4().hex,"object":"chat.completion","created":int(time.time()),"model":"fixture",
            "choices":[{"index":0,"finish_reason":"tool_calls","message":{"role":"assistant","content":None,
                       "tool_calls":[{"id":"call_"+uuid.uuid4().hex[:12],"type":"function","function":{"name":name,"arguments":json.dumps(args)}}]}}],
            "usage":{"prompt_tokens":300,"completion_tokens":90,"total_tokens":390},
        }
        data = json.dumps(response).encode()
        self.send_response(200)
        self.send_header("Content-Type","application/json")
        self.send_header("Content-Length",str(len(data)))
        self.end_headers()
        self.wfile.write(data)

class CodingTests(unittest.TestCase):
    def test_engine_unpack_fallback_and_cleanup_after_failure(self):
        with tempfile.TemporaryDirectory() as tmp:
            first, second = Path(tmp)/"full", Path(tmp)/"available"
            first.mkdir()
            second.mkdir()
            class Space:
                def __init__(self, free): self.free = free
            with patch("service.unpack_candidates", return_value=[first, second]), patch(
                "service.shutil.disk_usage", side_effect=lambda p: Space(0 if p == first else 1024**3)
            ), self.assertRaisesRegex(RuntimeError, "simulated stop"):
                with unpack_directory() as stage:
                    self.assertEqual(Path(stage).parent, second)
                    (Path(stage)/"_MEI-fixture").mkdir()
                    (Path(stage)/"_MEI-fixture"/"runtime").write_bytes(b"test")
                    raise RuntimeError("simulated stop")
            self.assertEqual(list(second.iterdir()), [])
            self.assertEqual(list(first.iterdir()), [])
            with patch("service.unpack_candidates", return_value=[first]), patch(
                "service.shutil.disk_usage", return_value=Space(0)
            ), self.assertRaisesRegex(RuntimeError, "512 MiB"):
                with unpack_directory():
                    self.fail("an engine must not start on a full disk")

    def test_preview_dependencies(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            page = root / "site" / "index.html"
            page.parent.mkdir()
            page.write_text('<script src="../app.js?v=1"></script><link rel="stylesheet" href="main.css">')
            with self.assertRaisesRegex(ValueError, "app.js"):
                validate_preview(root, "site/index.html")
            (root / "app.js").write_text("")
            with self.assertRaisesRegex(ValueError, "main.css"):
                validate_preview(root, "site/index.html")
            (page.parent / "main.css").write_text("")
            validate_preview(root, "site/index.html")
            self.assertIsNone(entry_point(["main.py", "assets/example.html"]))
            validate_preview(root, None)

    def test_scope(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for path in ["../outside", "d:/escape", ".git/config", "file.txt:stream", "CON.txt", "a\\b", "/absolute"]:
                with self.assertRaises(ValueError):
                    scoped(root,path)
            archive = root/"bad.zip"
            with zipfile.ZipFile(archive,"w") as stream:
                stream.writestr("../escape","x")
            with self.assertRaises(ValueError):
                add_attachments(root,[{"name":"bad.zip","path":str(archive)}])

    def test_isolated_js(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root/"example.js").write_text("function square(x) { return x*x; }")
            result = check_javascript(root,"example.js","if(square(3)!==9 || typeof process!=='undefined' || typeof require!=='undefined' || typeof fetch!=='undefined') throw Error('unexpected');")
            self.assertIn("passed",result)
            with self.assertRaises(ValueError):
                check_javascript(root,"example.js","for(;;){}")

    def test_agent_continuation_and_zip(self):
        server = http.server.ThreadingHTTPServer(("127.0.0.1",0),Fixture)
        thread = threading.Thread(target=server.serve_forever,daemon=True)
        thread.start()
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        with tempfile.TemporaryDirectory() as tmp:
            project = Path(tmp)/"project"
            ref = Path(tmp)/"note.txt"
            ref.write_text("参考")
            provider = {"baseUrl":f"http://127.0.0.1:{server.server_port}/v1","model":"fixture","apiKey":"test-only"}
            def worker(op, **kwargs):
                req = {"op":op,"projectDir":str(project),"provider":provider,**kwargs}
                command = [sys.executable,str(ROOT/"worker.py")]
                done = subprocess.run(command,input=json.dumps(req).encode()+b"\n",capture_output=True,timeout=250)
                messages = [json.loads(line) for line in done.stdout.splitlines()]
                if done.returncode:
                    log = project/"agent/server.log"
                    print(log.read_text(encoding="utf-8",errors="replace")[-7000:] if log.exists() else "", flush=True)
                    self.fail(str(messages))
                return messages[-1]["result"]
            self.assertTrue(worker("test")["ready"])
            first = worker("run",prompt="first turn",attachments=[{"name":"note.txt","path":str(ref)}])
            self.assertEqual(first["preview"],"index.html")
            self.assertIn("作品集",(project/"source/index.html").read_text(encoding="utf-8"))
            second = worker("run",prompt="second turn")
            self.assertEqual(second["conversationId"],first["conversationId"])
            self.assertIn("年份",(project/"source/index.html").read_text(encoding="utf-8"))
            with zipfile.ZipFile(worker("zip")["path"]) as archive:
                self.assertEqual(sorted(archive.namelist()), ["assets/note.txt","index.html"])
                self.assertIn("年份",archive.read("index.html").decode())

if __name__ == "__main__":
    unittest.main()
