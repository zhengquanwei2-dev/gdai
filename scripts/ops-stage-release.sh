#!/usr/bin/env bash
set -euo pipefail

action=${1:-}
label=${2:-}
[[ $label =~ ^[a-z0-9][a-z0-9-]{2,29}$ ]] || { echo 'Supply a 3–30 character release label' >&2; exit 2; }
[[ $EUID -eq 0 ]] || { echo 'Run as the VPS operator' >&2; exit 2; }

base=/opt/moshu-studio-releases/full-20261207
candidate=/opt/moshu-studio-releases/candidate-$label
unit=moshu-studio-candidate-$label
state=/var/lib/$unit
node=/opt/moshu/node
api=http://127.0.0.1:4493

verify() {
  systemctl is-active --quiet "$unit"
  python3 - "$api" <<'PY'
import json, re, sys
from time import monotonic, sleep
from urllib.request import urlopen

api = sys.argv[1]
deadline = monotonic() + 15
while True:
    try:
        with urlopen(api + '/api/health', timeout=2) as response:
            result = json.load(response)
            if result.get('ok') is not True:
                raise RuntimeError('Candidate health returned an unhealthy result')
        break
    except OSError:
        if monotonic() >= deadline:
            raise
        sleep(.25)
with urlopen(api + '/', timeout=4) as response:
    entry = re.search(r'''src=["'](/v2/assets/[^"']+\.[cm]?js)["']''', response.read().decode())
    if not entry:
        raise RuntimeError('Candidate homepage did not serve a v2 entry')
with urlopen(api + entry.group(1), timeout=4) as response:
    if not response.read(1):
        raise RuntimeError('Candidate entry bundle is empty')
print('Candidate health, homepage and v2 bundle: HTTP 200')
PY
  echo "Release: $candidate"
  echo "Service: $unit"
  echo "Runtime data: $state"
}

case $action in
  prepare)
    [[ -d $base && ! -L $base && ! -e $candidate && ! -L $candidate ]]
    mkdir -m 0755 -- "$candidate"
    cp -a --reflink=auto -- "$base/." "$candidate/"
    echo "Candidate cloned into $candidate"
    ;;
  start)
    [[ -f $candidate/scripts/managed-start.mjs && ! -L $candidate ]]
    if ss -H -ltn '( sport = :4493 or sport = :4494 or sport = :4495 )' | grep -q .; then
      echo 'A candidate port is occupied' >&2
      exit 1
    fi
    systemd-run --unit="$unit" --working-directory="$candidate" \
      --property=DynamicUser=yes --property="StateDirectory=$unit" \
      --property=StateDirectoryMode=0700 --property=UMask=0077 \
      --property=ProtectHome=yes --property=ProtectSystem=strict --property=PrivateTmp=yes \
      --property=NoNewPrivileges=yes --property=IPAddressDeny=any --property=IPAddressAllow=localhost \
      --property='InaccessiblePaths=-/etc/moshu-studio-release -/var/lib/moshu-studio -/var/lib/moshu-studio-stage-full-20261207' \
      --setenv=PORT=4493 --setenv=MOSHU_PREVIEW_PORT=4494 --setenv=MOSHU_WORKER_CONTROL_PORT=4495 \
      --setenv=HOST=127.0.0.1 --setenv=MOSHU_RELEASE_ID="$unit" \
      "$node" --input-type=module -e 'import {randomBytes} from "node:crypto";
        process.env.MOSHU_DATA = process.env.STATE_DIRECTORY;
        process.env.HOME = process.env.STATE_DIRECTORY;
        process.env.MOSHU_RELEASE_TOKEN = randomBytes(32).toString("hex");
        await import("./scripts/managed-start.mjs");'
    verify
    ;;
  verify)
    verify
    ;;
  backup-test)
    verify
    python3 - "$candidate" "$state" <<'PY'
import importlib.util, pathlib, sqlite3, sys, tempfile

candidate, source = map(pathlib.Path, sys.argv[1:])
module = importlib.util.spec_from_file_location('studio_backup', candidate / 'scripts/studio-backup.py')
backup = importlib.util.module_from_spec(module)
module.loader.exec_module(backup)
with tempfile.TemporaryDirectory(prefix='moshu-candidate-backup-') as temporary:
    destination = pathlib.Path(temporary)
    copy = backup.create_backup(source.resolve(strict=True), destination)
    backup.verify_backup(copy)
    database = next(pathlib.Path(copy).rglob('studio.sqlite'))
    with sqlite3.connect(database.as_uri() + '?mode=ro', uri=True) as connection:
        if connection.execute('PRAGMA quick_check').fetchone()[0] != 'ok':
            raise RuntimeError('Restored candidate database failed quick_check')
print('Synthetic candidate backup, manifest and restored SQLite: verified')
PY
    ;;
  stop)
    systemctl stop "$unit"
    ;;
  *)
    echo 'Usage: ops-stage-release.sh prepare|start|verify|backup-test|stop LABEL' >&2
    exit 2
    ;;
esac
