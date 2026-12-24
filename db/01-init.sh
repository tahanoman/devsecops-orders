#!/bin/bash
(
    set -eu
    ORDERS_DB_PASSWORD=$(cat /run/secrets/orders_db_password)
    # Match the API when a password file already has a Windows line ending.
    ORDERS_DB_PASSWORD="${ORDERS_DB_PASSWORD%$'\r'}"
    export ORDERS_DB_PASSWORD
    psql --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
        --set=ON_ERROR_STOP=1 --file=/opt/orders/orders.sql
)
