#!/usr/bin/env bash
# Runs once on first docker compose up (postgres-initdb volume empty).
# Creates keycloak database and app_rw / collector_rw roles.
set -euo pipefail

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-SQL
    CREATE DATABASE keycloak;
SQL

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-SQL
    CREATE ROLE app_rw       WITH LOGIN PASSWORD '$APP_RW_PASSWORD'       NOINHERIT;
    CREATE ROLE collector_rw WITH LOGIN PASSWORD '$COLLECTOR_RW_PASSWORD' NOINHERIT;
    GRANT CONNECT ON DATABASE "$POSTGRES_DB" TO app_rw, collector_rw;
SQL
