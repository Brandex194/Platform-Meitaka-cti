"""Session-scoped PostgreSQL 16 container for RLS integration tests."""
import os

import psycopg2
import pytest
from alembic import command
from alembic.config import Config
from testcontainers.postgres import PostgresContainer


@pytest.fixture(scope="session")
def pg_container():
    """Spin up a real PostgreSQL 16 container and run migrations once."""
    with PostgresContainer("postgres:16-alpine") as pg:
        url = pg.get_connection_url()  # postgresql+psycopg2://...

        # Run alembic upgrade as the container's superuser (= owner for tests)
        cfg = Config(os.path.join(os.path.dirname(__file__), "..", "alembic.ini"))
        # env.py reads DATABASE_OWNER_URL; set it to the container's sync URL
        sync_url = url.replace("postgresql+psycopg2", "postgresql+asyncpg")
        os.environ["DATABASE_OWNER_URL"] = sync_url

        command.upgrade(cfg, "head")

        # Allow app_rw to login so tests can connect directly
        with psycopg2.connect(url) as conn:
            conn.autocommit = True
            with conn.cursor() as cur:
                cur.execute("ALTER ROLE app_rw LOGIN PASSWORD 'test_app_rw'")
                cur.execute(f"GRANT CONNECT ON DATABASE {pg.dbname} TO app_rw")

        yield pg


@pytest.fixture
def owner_conn(pg_container):
    """Autocommit connection as the container superuser (owner)."""
    conn = psycopg2.connect(pg_container.get_connection_url())
    conn.autocommit = True
    yield conn
    conn.close()


@pytest.fixture
def app_rw_conn(pg_container):
    """Transaction-scoped connection as app_rw (non-superuser, subject to RLS)."""
    parsed = pg_container.get_connection_url()
    # Replace user/password in the DSN
    conn = psycopg2.connect(
        host=pg_container.get_container_host_ip(),
        port=pg_container.get_exposed_port(5432),
        dbname=pg_container.dbname,
        user="app_rw",
        password="test_app_rw",
    )
    conn.autocommit = False
    yield conn
    conn.rollback()
    conn.close()
