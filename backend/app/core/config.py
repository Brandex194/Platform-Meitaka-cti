from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # Database
    database_url: str = "postgresql+asyncpg://app_rw:change_me@postgres:5432/meitaka"
    database_owner_url: str = "postgresql+asyncpg://owner:change_me@postgres:5432/meitaka"

    # Redis
    redis_url: str = "redis://redis:6379/0"

    # Keycloak
    keycloak_server_url: str = "http://keycloak:8080"
    keycloak_realm: str = "meitaka"
    keycloak_client_id: str = "meitaka-api"
    keycloak_client_secret: str = "change_me"  # noqa: S105

    # Encryption (AES-GCM master key, 32-byte, base64-encoded)
    encryption_master_key: str = "change_me"

    # Email
    smtp_host: str = "mailpit"
    smtp_port: int = 1025

    # Hardening
    DEBUG: bool = False
    CORS_ORIGINS: list[str] = ["http://localhost:5173"]


settings = Settings()
