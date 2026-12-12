"""Install the pinned official OpenHands Agent Server in this integration only."""
import hashlib
import os
import platform
import tempfile
import urllib.request
from pathlib import Path

VERSION = "1.65.0"
ROOT = Path(__file__).resolve().parent
ASSETS = {
    ("Windows", "x86_64"): ("windows-x86_64.exe", "177a4fd06bdb218e91b8938d5d29caa5c7a6df5d2c3d5f0e74fa0bc0e2590ce9", 809745584),
    ("Linux", "x86_64"): ("linux-x86_64", "c6dbe3303eaf0acd6827f7e8434d760d568b7a5fb8240791bfd4c1f4aa172ce6", 809745580),
    ("Linux", "arm64"): ("linux-arm64", "b1e0a88001d5e6574146b9535be17828d7951b285a09dc8048dbbb745445acfa", 809745582),
    ("Darwin", "x86_64"): ("macos-x86_64", "880a4f7984b66b9fa3dcba1c1902aa3c1a8255c13e760c0a4b23d61e15fe7fc8", 809745586),
    ("Darwin", "arm64"): ("macos-arm64", "166af1f4b67abfc624330b04524010a1ef05586021860f1101be3397d7e5e799", 809745583),
}

def asset():
    cpu = {"amd64": "x86_64", "aarch64": "arm64"}.get(platform.machine().lower(), platform.machine().lower())
    if (platform.system(), cpu) not in ASSETS:
        raise ValueError("OpenHands 暂未发布适合当前系统的便携版本。")
    suffix, digest, asset_id = ASSETS[(platform.system(), cpu)]
    return ROOT / "bin" / f"agent-server-{VERSION}-{suffix}", digest, asset_id

def install(progress=print):
    binary, expected, asset_id = asset()
    binary.parent.mkdir(parents=True, exist_ok=True)
    if binary.is_file():
        with binary.open("rb") as stream:
            if hashlib.file_digest(stream, "sha256").hexdigest() == expected:
                return binary
    progress("正在下载并校验 OpenHands 编码服务")
    urls = [
        f"https://github.com/OpenHands/software-agent-sdk/releases/download/v{VERSION}/{binary.name}",
        f"https://api.github.com/repos/OpenHands/software-agent-sdk/releases/assets/{asset_id}",
    ]
    last_error = None
    for url in urls:
        name = None
        try:
            request = urllib.request.Request(url, headers={"User-Agent": "MoshuStudio", "Accept": "application/octet-stream"})
            with urllib.request.urlopen(request, timeout=60) as response, tempfile.NamedTemporaryFile(dir=binary.parent, delete=False) as dest:
                name = dest.name
                digest = hashlib.sha256()
                while chunk := response.read(1024 * 1024):
                    dest.write(chunk)
                    digest.update(chunk)
            if digest.hexdigest() != expected:
                raise ValueError("下载内容未通过官方 SHA-256 校验")
            os.chmod(name, 0o755)
            os.replace(name, binary)
            return binary
        except (OSError, ValueError) as exc:
            last_error = exc
        finally:
            if name:
                Path(name).unlink(missing_ok=True)
    raise RuntimeError(f"OpenHands 下载失败，请检查 GitHub 网络连接后重试。{last_error}")

if __name__ == "__main__":
    print(install())
