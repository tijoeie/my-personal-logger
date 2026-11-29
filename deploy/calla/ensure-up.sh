#!/bin/bash
# Keeps the Personal Logger running: at boot it waits for Docker and for the Tailscale address the proxy binds to,
# and every 5 minutes it starts anything that is not running. To stop the app on purpose, comment out the two
# ensure-up lines in `crontab -e` first.
set -euo pipefail
export PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
cd /srv/projects/personal-logger
exec 9>/tmp/personal-logger-up.lock
flock -n 9 || exit 0
IP=100.95.59.115
ready() { ip -4 addr show | grep -qw "$IP" && docker info >/dev/null 2>&1; }
for _ in $(seq 1 60); do ready && break; sleep 10; done
ready || { echo "$(date '+%F %T') Docker or the Tailscale address is not ready after 10 minutes"; exit 1; }
need=0
for c in personal-logger personal-logger-n8n personal-logger-proxy; do
  [ "$(docker inspect -f '{{.State.Running}}' $c 2>/dev/null || true)" = true ] || need=1
done
# a proxy started before the address existed can be running without its published ports
published() { docker port personal-logger-proxy 9100 2>/dev/null | grep -q "$IP"; }
if [ $need = 0 ] && published; then exit 0; fi
echo "$(date '+%F %T') starting the stack"
docker compose up -d --no-build
published || docker compose up -d --no-build --force-recreate proxy
