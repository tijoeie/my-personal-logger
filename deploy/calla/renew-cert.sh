#!/bin/bash
# Weekly Tailscale certificate renewal for the Personal Logger stack (runs from calla's crontab).
set -euo pipefail
export PATH=/usr/local/bin:/usr/bin:/bin
cd /srv/projects/personal-logger/ssl
before=$(sha256sum tls.crt 2>/dev/null || true)
# renews only when fewer than 30 days of validity remain
sudo -n tailscale cert --min-validity=720h --cert-file tls.crt --key-file tls.key calla-kallos-server.tailcadf24.ts.net >/dev/null
sudo -n chown calla:calla tls.crt tls.key
chmod 644 tls.crt; chmod 600 tls.key
expires=$(openssl x509 -enddate -noout -in tls.crt | cut -d= -f2)
if [ "$before" != "$(sha256sum tls.crt)" ]; then
  docker restart personal-logger-proxy >/dev/null 2>&1 || true
  echo "$(date '+%F %T') cert renewed, expires $expires"
else
  echo "$(date '+%F %T') cert unchanged, expires $expires"
fi
