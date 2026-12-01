from functools import lru_cache

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime configuration, read from environment variables.

    Every setting has a default that works with `docker compose up`, so the only
    required step for a reviewer is copying `.env.example`.
    """

    # The repo's `.env` sits one level up from `backend/`, where the host commands
    # run. In a container there is no file, and compose supplies the variables.
    model_config = SettingsConfigDict(env_file=("../.env", ".env"), extra="ignore")

    log_level: str = "INFO"

    # The default matches the port docker-compose.yml publishes, so the API also
    # runs on the host against `docker compose up -d db`.
    database_url: str = "postgresql+psycopg://postgres:postgres@localhost:5433/patients"

    seed_patient_count: int = 150

    # The summary narrative comes from a template unless a key is set here.
    anthropic_api_key: SecretStr | None = None


@lru_cache
def get_settings() -> Settings:
    return Settings()
