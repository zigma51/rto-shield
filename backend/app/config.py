# OWNER: A
"""Application settings loaded from environment variables."""
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """All runtime configuration. Defaults are safe for local memory-mode runs."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    gemini_api_key: str = ""
    gemini_text_model: str = "gemini-3.8-flash"
    gemini_text_models: str = "gemini-3.5-flash,gemini-3.1-flash-lite,gemini-3.5-flash-lite"
    gemini_live_model: str = "gemini-3.8-live"
    gcp_project: str = ""
    repo_backend: str = "memory"  # "memory" | "firestore"
    bq_dataset: str = "rto_shield"
    use_bqml: bool = False
    webhook_secret: str = "dev-secret"
    payment_webhook_secret: str = "dev-pay-secret"
    public_base_url: str = "http://localhost:8000"
    maps_api_key: str = ""
    demo_mode: bool = True
    default_merchant_id: str = "kesar-demo"


@lru_cache
def get_settings() -> Settings:
    """Return the cached settings instance."""
    return Settings()
