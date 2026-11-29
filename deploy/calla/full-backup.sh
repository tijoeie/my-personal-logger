#!/bin/bash
# Writes a tar.gz of the ENTIRE Personal Logger app to stdout: the project folder (code, settings, .env secrets,
# certificate, data, receipts) and the n8n data (database snapshot, encryption key, nodes). colter pulls it daily
# with a key that can only run this script. Docker images are not included: they are rebuilt or pulled on restore.
set -euo pipefail
export PATH=/usr/local/bin:/usr/bin:/bin
VOL=personal-logger_n8n_data
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
mkdir "$T/n8n"
docker run --rm -v "$VOL":/v:ro --entrypoint tar caddy:2 cf - -C /v . | tar xf - -C "$T/n8n"
rm -f "$T"/n8n/database.sqlite*
# a consistent snapshot of the live n8n database (a plain file copy could catch it half-written)
docker run --rm --user 1000:1000 -v "$VOL":/v -v "$T/n8n":/o node:22-alpine node --no-warnings -e \
  "const {DatabaseSync}=require('node:sqlite'); const db=new DatabaseSync('/v/database.sqlite'); db.exec('PRAGMA busy_timeout=15000'); db.exec(\"VACUUM INTO '/o/database.sqlite'\"); db.close()" >&2
tar czf - -C /srv/projects --exclude=personal-logger/boot.log --exclude=personal-logger/renew-cert.log personal-logger -C "$T" n8n
