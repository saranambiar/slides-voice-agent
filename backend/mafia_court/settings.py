from __future__ import annotations

from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    deepgram_api_key: str = ""
    deepgram_speak_model: str = "flux-kit-en"
    port: int = 8000
    frontend_dist: str = "frontend-dist"


@lru_cache
def get_settings() -> Settings:
    return Settings()
