#!/bin/bash
# Daily backup of the entire Personal Logger app, pulled from the Calla server. Keeps 5 days; older copies are
# permanently deleted, and only after today's copy has been checked.
set -euo pipefail
umask 077
D="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$D/daily"
exec 9>"$D/.lock"
flock -n 9 || exit 0
# --if-missing (hourly and after a reboot): run only if the copy due by now is not there, e.g. a server was off at 03:10
if [ "${1:-}" = "--if-missing" ]; then
  if [[ $(date +%H%M) < 0310 ]]; then want=$(date -d yesterday +%Y%m%d); else want=$(date +%Y%m%d); fi
  for f in "$D"/daily/personal-logger-full-*.tar.gz; do
    [ -e "$f" ] || continue
    stamp=${f##*personal-logger-full-}
    [[ "${stamp%%-*}" < "$want" ]] || exit 0
  done
fi
OUT="$D/daily/personal-logger-full-$(date +%Y%m%d-%H%M).tar.gz"
T=$(mktemp -d)
trap 'rm -rf "$T" "$OUT.part"' EXIT
ssh -q -i "$HOME/.ssh/pl-full-backup" -o IdentitiesOnly=yes -o BatchMode=yes -o ConnectTimeout=30 calla@100.95.59.115 > "$OUT.part"
# check the copy opens: app data parses, n8n database is sound, settings and secrets are inside
tar xzf "$OUT.part" -C "$T"
python3 - "$T" <<'PY'
import json, os, sqlite3, sys
t = sys.argv[1]
assert json.load(open(t + '/personal-logger/data/state.json'))['state']['expenses'] is not None
db = sqlite3.connect(t + '/n8n/database.sqlite')
assert db.execute('pragma integrity_check').fetchone()[0] == 'ok'
assert db.execute('select count(*) from workflow_entity').fetchone()[0] >= 5
for f in ('personal-logger/.env', 'personal-logger/docker-compose.yml', 'personal-logger/server/server.js', 'n8n/config'):
    assert os.path.getsize(t + '/' + f) > 0, f
PY
mv "$OUT.part" "$OUT"
echo "$(date -Is) ok $(basename "$OUT") $(stat -c%s "$OUT") bytes" >> "$D/backup.log"
# keep today and the 4 days before it; delete older copies for good
CUT=$(date -d '4 days ago' +%Y%m%d)
for f in "$D"/daily/personal-logger-full-*.tar.gz; do
  stamp=${f##*personal-logger-full-}; stamp=${stamp%%-*}
  if [[ "$stamp" < "$CUT" ]]; then rm -f -- "$f"; echo "$(date -Is) deleted old copy $(basename "$f")" >> "$D/backup.log"; fi
done
