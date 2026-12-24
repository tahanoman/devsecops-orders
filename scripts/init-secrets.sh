#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
umask 077
mkdir -p .secrets

for name in orders-token orders-db-password postgres-admin-password; do
    path=".secrets/$name"
    if [[ ! -e "$path" ]]; then
        # Normalize the output from OpenSSL on Windows.
        (set -o noclobber; openssl rand -hex 32 | tr -d '\r' > "$path")
    fi
    if [[ ! -s "$path" ]]; then
        printf '%s is empty.\n' "$path" >&2
        exit 1
    fi
done
# PostgreSQL reads this mount after dropping root privileges.
# The host directory keeps the group and other users from reaching the file.
chmod 700 .secrets
chmod 644 .secrets/orders-db-password
printf 'Local secret files are ready.\n'
