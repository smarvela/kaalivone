#!/bin/sh
set -eu
if [ -n "${DATABASE_URL:-}" ]; then
  npx prisma migrate deploy
fi
exec npx next start -H 0.0.0.0 -p "${PORT:-3000}"
