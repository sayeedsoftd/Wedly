import logging
from functools import lru_cache
from typing import List
from pydantic import AliasChoices, Field
from pydantic_settings import BaseSettings, SettingsConfigDict

logger = logging.getLogger("wedly.config")


class Settings(BaseSettings):
    APP_NAME: str = "WEDLY"
    APP_ENV: str = "development"
    DEBUG: bool = True
    API_PREFIX: str = "/api"
    STRICT_PRODUCTION_CONFIG: bool = False

    SECRET_KEY: str = Field(
        default="wedly-dev-insecure-key-override-in-env",
        validation_alias=AliasChoices("SECRET_KEY", "JWT_SECRET_KEY"),
    )
    ALGORITHM: str = Field(
        default="HS256",
        validation_alias=AliasChoices("ALGORITHM", "JWT_ALGORITHM"),
    )
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440

    DATABASE_URL: str = "mysql+pymysql://root:password@localhost:3306/wedly?charset=utf8mb4"
    AUTO_CREATE_DB: bool = True
    AUTO_SEED_DATA: bool = True

    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"
    FRONTEND_URL: str = "http://localhost:5173"
    BACKEND_URL: str = "http://localhost:8000"

    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""

    CLOUDINARY_CLOUD_NAME: str = ""
    CLOUDINARY_API_KEY: str = ""
    CLOUDINARY_API_SECRET: str = ""

    ADMIN_NAME: str = "WEDLY Administrator"
    ADMIN_EMAIL: str = ""
    ADMIN_PASSWORD: str = ""

    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = "noreply@wedly.app"

    MAX_UPLOAD_SIZE_MB: int = 5

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
        populate_by_name=True,
    )

    @property
    def cors_origins_list(self) -> List[str]:
        return [origin.strip().rstrip("/") for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def cloudinary_configured(self) -> bool:
        return bool(self.CLOUDINARY_CLOUD_NAME and self.CLOUDINARY_API_KEY and self.CLOUDINARY_API_SECRET)

    @property
    def google_oauth_configured(self) -> bool:
        return bool(self.GOOGLE_CLIENT_ID)

    @property
    def smtp_configured(self) -> bool:
        return bool(self.SMTP_HOST and self.SMTP_FROM_EMAIL)

    def validate_production_config(self) -> List[str]:
        issues: List[str] = []
        is_prod = self.APP_ENV.lower() == "production" or not self.DEBUG
        if not is_prod:
            return issues

        key_lower = (self.SECRET_KEY or "").lower()
        if len(self.SECRET_KEY or "") < 32 or "insecure" in key_lower or "change-this" in key_lower:
            issues.append("SECRET_KEY/JWT_SECRET_KEY must be a strong random secret of at least 32 characters.")

        if self.DATABASE_URL.startswith("sqlite"):
            issues.append("Production DATABASE_URL should use MySQL (mysql+pymysql://...), not SQLite.")

        if "localhost" in self.FRONTEND_URL or "127.0.0.1" in self.FRONTEND_URL:
            issues.append("FRONTEND_URL points to localhost in production mode.")

        if any("localhost" in o or "127.0.0.1" in o for o in self.cors_origins_list):
            issues.append("CORS_ORIGINS contains localhost/127.0.0.1 in production mode.")

        if not self.cloudinary_configured:
            logger.warning("Cloudinary credentials missing: user image uploads will return 503 until configured.")

        if not self.google_oauth_configured:
            logger.info("GOOGLE_CLIENT_ID not set: Google Sign-In disabled.")

        for issue in issues:
            logger.warning("Production config check: %s", issue)

        if issues and self.STRICT_PRODUCTION_CONFIG:
            raise RuntimeError("Invalid production configuration: " + "; ".join(issues))

        return issues


@lru_cache
def get_settings() -> Settings:
    return Settings()
