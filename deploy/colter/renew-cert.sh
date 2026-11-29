#!/bin/bash
# Weekly Tailscale certificate renewal for the recovered logger/n8n stack (runs from colter's crontab).
set -euo pipefail
export PATH=/usr/local/bin:/usr/bin:/bin
cd /srv/projects/personal-logger-recovered/ssl
before=$(sha256sum tls.crt)
# renew only when fewer than 30 days of validity remain
tailscale cert --min-validity=720h --cert-file tls.crt --key-file tls.key colter-server.tailcadf24.ts.net >/dev/null
chmod 644 tls.crt; chmod 600 tls.key
expires=$(openssl x509 -enddate -noout -in tls.crt | cut -d= -f2)
if [ "$before" != "$(sha256sum tls.crt)" ]; then
  docker restart personal-logger-proxy >/dev/null
  echo "$(date '+%F %T') cert renewed, expires $expires"
else
  echo "$(date '+%F %T') cert unchanged, expires $expires"
fi
