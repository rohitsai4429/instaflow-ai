import os
from pathlib import Path

from pydantic_settings import BaseSettings


PROJECT_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    database_url: str = os.getenv("DATABASE_URL", "sqlite:///./insta_automation.db")
    jwt_secret: str = os.getenv("JWT_SECRET", "change-this-secret-for-production")
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24
    owner_email: str | None = os.getenv("OWNER_EMAIL")
    owner_password: str | None = os.getenv("OWNER_PASSWORD")
    frontend_url: str = os.getenv("FRONTEND_URL", "http://localhost:5173")
    buffer_client_id: str | None = os.getenv("BUFFER_CLIENT_ID")
    buffer_client_secret: str | None = os.getenv("BUFFER_CLIENT_SECRET")
    buffer_redirect_uri: str | None = os.getenv("BUFFER_REDIRECT_URI")
    buffer_token_encryption_key: str | None = os.getenv("BUFFER_TOKEN_ENCRYPTION_KEY")
    buffer_scopes: str = os.getenv(
        "BUFFER_SCOPES",
        "account:read posts:read posts:write assets:read assets:write offline_access",
    )
    gemini_api_key: str | None = os.getenv("GEMINI_API_KEY")
    gemini_model: str = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
    groq_api_key: str | None = os.getenv("GROQ_API_KEY")
    groq_model: str = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b")
    openrouter_api_key: str | None = os.getenv("OPENROUTER_API_KEY")
    openrouter_model: str = os.getenv("OPENROUTER_MODEL", "openai/gpt-oss-20b")
    mistral_api_key: str | None = os.getenv("MISTRAL_API_KEY")
    mistral_model: str = os.getenv("MISTRAL_MODEL", "mistral-small-latest")
    together_api_key: str | None = os.getenv("TOGETHER_API_KEY")
    together_model: str = os.getenv("TOGETHER_MODEL", "meta-llama/Meta-Llama-3.1-8B-Instruct-Turbo")
    meta_app_id: str | None = os.getenv("META_APP_ID")
    meta_app_secret: str | None = os.getenv("META_APP_SECRET")
    demo_access_enabled: bool = False
    cors_origins: str = os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173",
    )

    class Config:
        env_file = PROJECT_ROOT / ".env"
        extra = "ignore"


settings = Settings()

