"""Settings from environment variables or the repo-root .env file (PRD Section 11.5)."""

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import AliasChoices, Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

REPO_ROOT = Path(__file__).resolve().parents[2]
# Labelled sample data for local development and tests.
SAMPLE_DATASET_DIR = Path(__file__).resolve().parent / "fixtures" / "sample"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="LANDCHECK_",
        env_file=REPO_ROOT / ".env",
        extra="ignore",
    )

    # HTTP port. PORT has no LANDCHECK_ prefix because the platform (Coolify) sets it.
    port: int = Field(default=3000, validation_alias=AliasChoices("PORT"))
    # Dataset folder in the PRD Section 7.4 layout. Unset means the bundled sample fixture.
    # The container image sets it to the packaged pilot dataset (datasets/pilot-pechea/v1).
    dataset_dir: Path | None = None
    # Comma-separated browser origins allowed to call the API. Empty in production, where the
    # web app is served from the same origin. Local dev uses the Vite proxy, so no CORS either.
    cors_origins: str = ""

    # Sign-in (PRD Section 12.8). "off" keeps every route public, as in development, CI and the
    # offline demo. "google" needs every variable below; the app refuses to start without them.
    auth: Literal["off", "google"] = "off"
    # The Google OAuth client. No LANDCHECK_ prefix, as Google names them.
    google_client_id: str = Field(default="", validation_alias=AliasChoices("GOOGLE_CLIENT_ID"))
    google_client_secret: SecretStr = Field(
        default=SecretStr(""), validation_alias=AliasChoices("GOOGLE_CLIENT_SECRET")
    )
    # Signs the session cookie. At least 32 characters.
    session_secret: SecretStr = SecretStr("")
    # Comma-separated. An account is allowed if its email or its email's domain is listed.
    # Both empty means nobody can sign in.
    allowed_emails: str = ""
    allowed_domains: str = ""
    # The address people open, e.g. https://landcheck.example.com. Google sends them back to
    # {public_url}/auth/callback, which must match the redirect URI set on the OAuth client.
    public_url: str = ""

    @property
    def resolved_dataset_dir(self) -> Path:
        return self.dataset_dir if self.dataset_dir is not None else SAMPLE_DATASET_DIR

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
