from functools import lru_cache
from pathlib import Path
from typing import Literal
from pydantic import model_validator,Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_env: str = "development"
    app_name: str = "Gaas"
    cors_origins: list[str] = ['*']
    api_base_url: str = "http://localhost:8000"

    database_url: str = "postgresql+asyncpg://gaas:gaas@localhost:5432/gaas"
    database_echo: bool = False
    database_connection_mode: Literal["auto","session"] = "auto"
    database_pool_size: int = 5
    database_max_overflow: int = 10
    database_pool_recycle_seconds: int = 1800
    database_create_tables: bool = False
    database_statement_cache_size: int | None = None
    database_ssl_verify: bool = True
    database_ssl_ca_file: str | None = None
    redis_url: str = "redis://localhost:6379/0"

    supabase_url: str | None = None
    supabase_anon_key: str | None = None
    supabase_publishable_key: str | None = None
    supabase_service_role_key: str | None = None
    supabase_auth_timeout_seconds: float = 10
    auth_redirect_url: str | None = None
    auth_native_redirect_url: str | None = None
    database_ssl: bool = False

    jwt_secret_key: str = "change-me"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 30

    openai_api_key: str | None = None
    gemini_api_key: str | None = None
    gemini_model: str = 'gemini-3.1-flash-lite'
    llm_provider: str = "local"
    openai_model: str = "gpt-4.1-mini"
    openai_embedding_model: str = "text-embedding-3-small"
    match_minimum_decisions: int = Field(default=8,ge=1,le=1000)
    match_minimum_dimensions: int = Field(default=2,ge=1,le=6)
    match_stable_updates: int = Field(default=2,ge=1,le=10)
    match_minimum_interests: int = Field(default=2,ge=1,le=100)
    discovery_chat_operations_enabled: bool = False
    match_coherence: float = Field(default=.6,gt=0,le=1)
    match_readiness_policy: Literal['dimensions-v2','candidate-support-v1','candidate-support-v2'] = 'candidate-support-v2'
    match_compatibility_policy: Literal['legacy','compatibility-v2'] = 'legacy'
    discovery_language: str = "it-IT"
    discovery_region: str = "IT"
    discovery_ai_timeout_seconds: float = 25
    discovery_ai_max_output_tokens: int = 800
    discovery_availability_max_days: int = 14

    tmdb_api_key: str | None = None
    tmdb_api_access_token: str | None = None
    omdb_api_key: str | None = None
    tmdb_base_url: str = "https://api.themoviedb.org/3"
    tmdb_image_base_url: str = "https://image.tmdb.org/t/p/w500"

    anilist_api_url: str = "https://graphql.anilist.co"
    jikan_api_base_url: str = "https://api.jikan.moe/v4"

    rawg_api_key: str | None = None
    rawg_base_url: str = "https://api.rawg.io/api"

    google_books_api_key: str | None = None
    google_books_base_url: str = "https://www.googleapis.com/books/v1"

    open_library_base_url: str = "https://openlibrary.org"

    spotify_client_id: str | None = None
    spotify_client_secret: str | None = None
    spotify_token_url: str = "https://accounts.spotify.com/api/token"
    spotify_api_base_url: str = "https://api.spotify.com/v1"

    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[3] / ".env",
        extra="ignore",
    )

    @model_validator(mode="after")
    def validate_production_secrets(self) -> "Settings":
        if self.app_env.lower() in {"production", "prod"} and self.jwt_secret_key.startswith("change-me"):
            raise ValueError("JWT_SECRET_KEY must be set to a strong secret in production")
        if self.auth_native_redirect_url and self.auth_native_redirect_url!='gaas://auth/callback':raise ValueError('Native callback must use the registered GAAS route')
        if self.app_env.lower() in {'production','prod'}:
            if '*' in self.cors_origins:raise ValueError('Production CORS origins must be explicit')
            if self.database_create_tables or not self.database_ssl_verify:raise ValueError('Production requires verified TLS and explicit migrations')
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
