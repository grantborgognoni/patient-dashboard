from functools import lru_cache
from typing import Literal

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime configuration, read from environment variables.

    Every setting has a default that works with `docker compose up`, so the only
    required step for a reviewer is copying `.env.example`.
    """

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    environment: Literal["development", "test", "production"] = "development"
    log_level: str = "INFO"

    database_url: str = "postgresql+psycopg://postgres:postgres@localhost:5432/patients"

    # Comma-separated origins allowed to call the API from a browser. Empty by
    # default: the frontend reaches the API through a same-origin /api proxy in
    # both development (Vite) and production (nginx), so no CORS is needed.
    cors_origins: str = ""

    seed_patient_count: int = 150

    # The summary narrative comes from a template unless a key is set here.
    anthropic_api_key: SecretStr | None = None

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
