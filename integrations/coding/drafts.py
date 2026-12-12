"""Keep the working snapshot separate from a previously published site."""
import hashlib
import json
import os
import shutil
import uuid
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

from project_files import atomic_bytes, inventory, save_text, scoped

def file_hashes(folder):
    return {name: hashlib.sha256((folder / name).read_bytes()).hexdigest() for name in inventory(folder)[0]}

def entry_point(files):
    for name in ("index.html", "index.htm", "dist/index.html", "public/index.html"):
        if name in files:
            return name
    return next((name for name in files if not name.startswith(("assets/","imports/")) and name.lower().endswith((".html", ".htm"))), None)

def validate_preview(root, entry):
    if not entry:
        return

    class References(HTMLParser):
        def handle_starttag(self, tag, attrs):
            attrs = dict(attrs)
            if tag == "script":
                url = attrs.get("src")
            elif tag == "link" and "stylesheet" in (attrs.get("rel") or "").lower().split():
                url = attrs.get("href")
            else:
                return
            if not url or any(mark in url for mark in ("{{", "${", "<%")):
                return
            parsed = urlsplit(url)
            if parsed.scheme or parsed.netloc or not parsed.path:
                return
            relative = unquote(parsed.path)
            if relative.startswith(("/", "\\")):
                raise ValueError(f"网页的脚本或样式须使用项目内的相对路径：{url}。草稿已保留。")
            path = ((root / entry).parent / relative).resolve()
            if not path.is_relative_to(root.resolve()) or not path.is_file():
                raise ValueError(f"网页入口 {entry} 引用了缺失的文件：{url}。请补齐后继续，草稿已保留。")

    parser = References()
    parser.feed((root / entry).read_text(encoding="utf-8-sig", errors="replace"))
    parser.close()

def record_draft(project, task_id, files):
    data = {"taskId": task_id, "entry": entry_point(files), "files": list(files),
            "updatedAt": datetime.now(timezone.utc).isoformat()}
    atomic_bytes(project / "code-draft.json", json.dumps(data, ensure_ascii=False).encode())
    return data

def matches_task(project, task_id):
    try:
        return json.loads((project / "code-draft.json").read_text(encoding="utf-8"))["taskId"] == task_id
    except (FileNotFoundError, ValueError, KeyError):
        return False

def prepare(project, task_id, resume=False):
    draft, source = project / "draft-source", project / "source"
    if draft.is_dir() and (matches_task(project, task_id) or resume):
        inventory(draft)
        return draft
    if draft.exists():
        marker = project / "code-draft.json"
        if file_hashes(draft) == file_hashes(source):
            shutil.rmtree(draft)
            marker.unlink(missing_ok=True)
        else:
            archive = project / "saved-drafts" / uuid.uuid4().hex
            archive.mkdir(parents=True)
            os.replace(draft, archive / "source")
            if marker.exists():
                marker.rename(archive / marker.name)
    if source.is_dir():
        inventory(source)
        shutil.copytree(source, draft)
    else:
        draft.mkdir()
    return draft

def recover_events(project, task_id, conversation):
    # A legacy incomplete run has no working copy. Restore only successful writes
    # from its last user turn, without modifying its published files.
    if (project / "draft-source").exists():
        raise ValueError("项目已存在草稿，已保留")
    events = project / "agent" / "workspace" / "conversations" / uuid.UUID(conversation).hex / "events"
    rows = sorted((json.loads(f.read_bytes()) for f in events.glob("*.json")),key=lambda e:e["timestamp"])
    begin = max((i for i,e in enumerate(rows) if e.get("kind")=="MessageEvent" and e.get("source")=="user"),default=0)
    recent = rows[begin:]
    successful = {e.get("action_id") for e in recent if e.get("kind")=="ObservationEvent" and not e.get("observation",{}).get("is_error", True)}
    writes = [e["action"] for e in recent if e.get("id") in successful and e.get("action",{}).get("operation") in ("write","delete")]
    if not writes:
        raise ValueError("执行记录没有已确认的文件写入")
    draft = prepare(project,task_id)
    for action in writes:
        if action["operation"]=="write":
            save_text(draft,action["path"],action["content"])
        else:
            scoped(draft,action["path"]).unlink(missing_ok=True)
    return record_draft(project,task_id,inventory(draft)[0])

