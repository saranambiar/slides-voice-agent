from __future__ import annotations

from functools import lru_cache
from typing import Optional

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    deepgram_api_key: str = ""
    deepgram_grant_url: str = "https://api.deepgram.com/v1/auth/grant"
    deepgram_token_ttl_seconds: int = 60
    telemetry_enabled: bool = True
    cors_allow_origins: str = ""
    port: int = 8000
    frontend_dist: str = "frontend-dist"


@lru_cache
def get_settings() -> Settings:
    return Settings()
