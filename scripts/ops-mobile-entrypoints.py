"""Update the standalone Android landing page and redirect old mobile Web URLs."""

import argparse
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
from time import monotonic, sleep
from urllib.parse import urlsplit


HOST = 'www.gdai.fun'
APP = Path('/var/www/moshu-studio-app')
INDEX = APP / 'index.html'
SITES = tuple(Path('/etc/nginx/sites-available') / name for name in ('moshu-studio-gdai', 'moshu-studio'))
PATHS = (INDEX, *SITES)
BACKUPS = Path('/var/backups/moshu-studio-mobile-entrypoints')
LEGACY_ROUTES = ('/mobile', '/mobile/', '/mobile/index.html')


def landing_page(current):
    for old, new in (
        ('模枢 Studio · 移动端下载中心', '果冻AI · 移动端下载'),
        ('MOSHU STUDIO · v7.0.0 vNext', '果冻AI · Android v7.0.0'),
        ('模枢移动端 · 全新旗舰版', '果冻AI 移动端'),
        ('href="/mobile/index.html">免安装：直接打开新版移动 Web 工作台 →',
         'href="/">打开果冻AI 网页版，无需安装 →'),
    ):
        if current.count(old) == 1:
            current = current.replace(old, new)
        elif current.count(new) != 1:
            raise ValueError(f'Landing page marker changed: {old}')
    return current


def add_mobile_redirects(current):
    location_blocks = ''.join(
        '    location = ' + route + ' {\n'
        '        return 302 /$is_args$args;\n'
        '    }\n'
        for route in LEGACY_ROUTES
    ) + '\n'
    if location_blocks in current:
        return current
    if any(re.search(r'(?m)^\s*location\s+=\s+' + re.escape(route) + r'\s*\{', current)
           for route in LEGACY_ROUTES):
        raise ValueError('An existing exact mobile route needs review')
    marker = '    location = /app {\n'
    if current.count(marker) != 1:
        raise ValueError('Could not locate the standalone /app server block')
    return current.replace(marker, location_blocks + marker)


def sha256(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def install_bytes(data, target):
    if target.is_symlink() or not target.is_file():
        raise ValueError(f'Unexpected target: {target}')
    info = target.stat()
    handle, file_name = tempfile.mkstemp(prefix=f'.{target.name}.', dir=target.parent)
    temporary = Path(file_name)
    try:
        with os.fdopen(handle, 'wb') as stream:
            stream.write(data)
            stream.flush()
            os.fsync(stream.fileno())
        os.chown(temporary, info.st_uid, info.st_gid)
        os.chmod(temporary, info.st_mode & 0o777)
        os.replace(temporary, target)
    finally:
        temporary.unlink(missing_ok=True)


def request(path, *, head=False):
    command = ['curl', '--silent', '--show-error', '--noproxy', '*', '--max-time', '6',
               '--resolve', f'{HOST}:443:127.0.0.1', '--dump-header', '-']
    if head:
        command.append('--head')
    data = subprocess.check_output([*command, f'https://{HOST}{path}'])
    header, _, body = data.partition(b'\r\n\r\n')
    lines = header.decode('iso-8859-1').splitlines()
    status = int(lines[0].split()[1])
    headers = {}
    for line in lines[1:]:
        key, _, value = line.partition(':')
        headers[key.lower()] = value.strip()
    return status, headers, body


def verify_routes():
    status, _, body = request('/app/')
    page = body.decode('utf-8')
    if (status != 200 or '<title>果冻AI · 移动端下载</title>' not in page or
            'href="/">打开果冻AI 网页版' not in page or 'href="/mobile/index.html"' in page):
        raise RuntimeError('/app/ still has the previous brand or Web destination')
    for route in LEGACY_ROUTES:
        status, headers, _ = request(route + '?from=legacy')
        location = urlsplit(headers.get('location', ''))
        if status != 302 or location.path != '/' or location.query != 'from=legacy':
            raise RuntimeError(f'{route} expected query-preserving redirect, got {status} {location.path}?{location.query}')


def verify(downloads, *, wait_for_reload=False):
    deadline = monotonic() + (4 if wait_for_reload else 0)
    while True:
        try:
            verify_routes()
            break
        except RuntimeError as error:
            if monotonic() >= deadline:
                raise
            print(f'Awaiting Nginx reload: {error}', flush=True)
            sleep(0.25)
    for path in ('/', '/api/health', *('/app/' + name for name in downloads)):
        status, _, _ = request(path, head=path.startswith('/app/'))
        if status != 200:
            raise RuntimeError(f'{path} expected 200, got {status}')
    for name, digest in downloads.items():
        if sha256(APP / name) != digest:
            raise RuntimeError(f'Download bytes changed: {name}')
    print(f'Verified brand, Web link, legacy redirects, public health, {len(downloads)} unchanged downloads/metadata files')


def nginx_reload():
    subprocess.run(['nginx', '-t'], check=True)
    subprocess.run(['systemctl', 'reload', 'nginx'], check=True)


def apply(downloads):
    before = {path: path.read_bytes() for path in PATHS}
    after = {INDEX: landing_page(before[INDEX].decode()).encode()}
    after.update({path: add_mobile_redirects(before[path].decode()).encode() for path in SITES})
    if after == before:
        verify(downloads)
        return
    backup = Path(tempfile.mkdtemp(prefix='before-', dir=BACKUPS))
    for path, data in before.items():
        (backup / path.name).write_bytes(data)
    (backup / 'installed.json').write_text(json.dumps({str(path): hashlib.sha256(data).hexdigest()
                                                       for path, data in after.items()}))
    shutil.copy2(__file__, backup / Path(__file__).name)
    print(f'Backup and rollback helper: {backup}', flush=True)
    try:
        for path, data in after.items():
            install_bytes(data, path)
        nginx_reload()
        verify(downloads, wait_for_reload=True)
    except (OSError, RuntimeError, ValueError, subprocess.SubprocessError):
        for path, data in before.items():
            install_bytes(data, path)
        nginx_reload()
        raise


def rollback(backup):
    backup = backup.resolve(strict=True)
    if backup.parent != BACKUPS or not backup.name.startswith('before-'):
        raise ValueError('Select a backup created by this script')
    installed = json.loads((backup / 'installed.json').read_text())
    if any(sha256(path) != installed[str(path)] for path in PATHS):
        raise ValueError('The deployed files no longer match this rollback point')
    previous = {path: path.read_bytes() for path in PATHS}
    try:
        for path in PATHS:
            install_bytes((backup / path.name).read_bytes(), path)
        nginx_reload()
    except (OSError, RuntimeError, ValueError, subprocess.SubprocessError):
        for path, data in previous.items():
            install_bytes(data, path)
        nginx_reload()
        raise


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=('apply', 'verify', 'rollback'))
    parser.add_argument('--backup', type=Path)
    args = parser.parse_args()
    if args.action == 'rollback' and args.backup is None:
        parser.error('rollback requires --backup')
    BACKUPS.mkdir(mode=0o700, exist_ok=True)
    with (BACKUPS / 'lock').open('w') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        if args.action == 'rollback':
            rollback(args.backup)
        else:
            downloads = {path.name: sha256(path) for path in APP.iterdir()
                         if path.is_file() and path.suffix in ('.apk', '.json')}
            if not any(name.endswith('.apk') for name in downloads):
                raise ValueError('No existing Android packages found')
            if args.action == 'verify':
                verify(downloads)
            else:
                apply(downloads)


if __name__ == '__main__':
    main()
