"""All filesystem operations exposed to the agent use this constrained namespace."""
import contextlib
import hashlib
import json
import os
import re
import shutil
import stat
import subprocess
import tempfile
import time
import zipfile
from pathlib import Path

MAX_FILES = 600
MAX_BYTES = 80 * 1024 * 1024
MAX_WRITE = 1024 * 1024
RESERVED = re.compile(r"^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)", re.I)

def is_link(path):
    return path.is_symlink() or (hasattr(path, "is_junction") and path.is_junction()) or (
        path.exists() and getattr(path.lstat(), "st_file_attributes", 0) & 0x400
    )

def scoped(root, name):
    if not isinstance(name, str) or not name or len(name) > 380 or "\\" in name:
        raise ValueError("文件名必须是项目内的相对路径")
    current = root
    for part in name.split("/"):
        if (not part or part.startswith(".") or part.endswith((" ", ".")) or
            re.search(r'[<>:"|?*\x00-\x1f]', part) or RESERVED.match(part)):
            raise ValueError("不支持此文件名或目录")
        current = current / part
        if is_link(current):
            raise ValueError("项目文件不能使用文件系统链接")
    if not current.resolve().is_relative_to(root.resolve()):
        raise ValueError("文件超出项目目录")
    return current

def inventory(root):
    found = []
    total = 0
    for parent, dirs, files in os.walk(root, followlinks=False):
        for entry in dirs + files:
            scoped(root, (Path(parent) / entry).relative_to(root).as_posix())
        for name in files:
            path = Path(parent) / name
            if not path.is_file() or path.stat().st_nlink > 1:
                raise ValueError("项目只支持普通文件")
            total += path.stat().st_size
            found.append(path.relative_to(root).as_posix())
            if len(found) > MAX_FILES or total > MAX_BYTES:
                raise ValueError("项目超过 600 个文件或 80 MiB")
    return sorted(found), total

def atomic_bytes(path, content):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as stream:
        tmp = Path(stream.name)
        try:
            stream.write(content)
        except BaseException:
            stream.close()
            tmp.unlink(missing_ok=True)
            raise
    try:
        for attempt in range(8):
            try:
                os.replace(tmp, path)
                break
            except PermissionError:
                if os.name != "nt" or attempt == 7:
                    raise
                # Windows readers (preview, virus scanning) briefly hold the old file.
                time.sleep(0.012 * (attempt + 1))
    finally:
        tmp.unlink(missing_ok=True)

def save_text(root, name, content):
    dest = scoped(root, name)
    encoded = content.encode("utf-8")
    names, size = inventory(root)
    if len(encoded) > MAX_WRITE or len(names) + (not dest.exists()) > MAX_FILES or (
        size + len(encoded) - (dest.stat().st_size if dest.is_file() else 0) > MAX_BYTES
    ):
        raise ValueError("文件或项目过大，请分割文件")
    atomic_bytes(dest, encoded)

def add_attachments(root, attachments):
    imported = []
    for item in attachments:
        source = Path(item["path"])
        name = item["name"]
        if "/" in name or "\\" in name or not source.is_file() or source.stat().st_size > MAX_BYTES:
            raise ValueError("附件名称或大小无效")
        inventory(root)
        dest = scoped(root, "assets/" + name)
        fingerprint = hashlib.sha256(source.read_bytes()).hexdigest()
        if name.lower().endswith(".zip"):
            # Never unpack a user archive into the service or executable directory.
            prefix = "imports/" + dest.stem + "-" + fingerprint[:12]
            with zipfile.ZipFile(source) as archive:
                records = archive.infolist()
                expanded = sum(entry.file_size for entry in records)
                if len(records) > MAX_FILES or expanded + inventory(root)[1] > MAX_BYTES:
                    raise ValueError("压缩包过大")
                for entry in records:
                    member = entry.filename.rstrip("/")
                    out = scoped(root, prefix + "/" + member)
                    if stat.S_ISLNK(entry.external_attr >> 16) or entry.flag_bits & 1:
                        raise ValueError("压缩包包含不支持的链接或加密文件")
                    if not entry.is_dir():
                        atomic_bytes(out, archive.read(entry))
            imported.append(prefix)
        else:
            number = 1
            while dest.exists() and (not dest.is_file() or hashlib.sha256(dest.read_bytes()).hexdigest() != fingerprint):
                number += 1
                label = Path(name)
                dest = scoped(root, "assets/" + label.stem + "-" + str(number) + label.suffix)
            imported.append(dest.relative_to(root).as_posix())
            if dest.exists():
                continue
            if inventory(root)[1] + source.stat().st_size > MAX_BYTES:
                raise ValueError("附件超出项目空间")
            atomic_bytes(dest, source.read_bytes())
    inventory(root)
    return imported

@contextlib.contextmanager
def project_lock(project):
    project.mkdir(parents=True, exist_ok=True)
    with (project / "edit.lock").open("a+b") as stream:
        if stream.tell() == 0:
            stream.write(b"\0")
            stream.flush()
        stream.seek(0)
        try:
            if os.name == "nt":
                import msvcrt
                msvcrt.locking(stream.fileno(), msvcrt.LK_NBLCK, 1)
            else:
                import fcntl
                fcntl.flock(stream, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError as exc:
            raise ValueError("此项目正在编辑，请等待当前任务完成") from exc
        yield

def export_zip(project):
    root = project / "source"
    names, _ = inventory(root)
    if not names:
        raise ValueError("项目暂无可下载的文件")
    dest = project / "export.zip"
    with tempfile.NamedTemporaryFile(dir=project, delete=False) as stream:
        tmp = Path(stream.name)
    try:
        with zipfile.ZipFile(tmp, "w", compression=zipfile.ZIP_DEFLATED) as archive:
            for name in names:
                archive.write(scoped(root, name), name)
        os.replace(tmp, dest)
    finally:
        tmp.unlink(missing_ok=True)
    return {"path": str(dest), "files": names}

def check_javascript(root, name, checks):
    src = scoped(root, name)
    if src.stat().st_size > MAX_WRITE or len(checks) > 20000:
        raise ValueError("JavaScript 检查超出大小限制")
    runner = Path(__file__).resolve().parent / "check-js.cjs"
    node = os.environ.get("MOSHU_NODE") or shutil.which("node")
    if not node:
        raise ValueError("JavaScript 沙盒需要 Node.js")
    programs = [{"name": name, "code": src.read_text(encoding="utf-8")}, {"name": "assertions.js", "code": checks}]
    completed = subprocess.run(
        [node, str(runner)], input=json.dumps(programs).encode(), capture_output=True,
        timeout=7, cwd=runner.parent, env={key: os.environ[key] for key in ("SystemRoot","WINDIR","PATH","TEMP","TMP") if key in os.environ},
        creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
    )
    if completed.returncode:
        raise ValueError(completed.stderr.decode(errors="replace")[:500])
    return completed.stdout.decode(errors="replace")[:500]
