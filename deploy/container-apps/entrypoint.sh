#!/bin/sh
set -eu

if [ -n "${CONTAINER_APP_NAME:-}" ] && [ -z "${LABINVENTORY_SQL_CONNECTION_STRING:-}" ]; then
  echo 'Container Apps requires the LABINVENTORY_SQL_CONNECTION_STRING secret.' >&2
  exit 1
fi

exec "$@"
