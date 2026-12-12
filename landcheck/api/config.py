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
    # The container image sets it to the packaged pilot dataset (datasets/pilot-pechea/v4).
    dataset_dir: Path | None = None
    # Comma-separated browser origins allowed to call the API. Empty in production, where the
    # web app is served from the same origin. Local dev uses the Vite proxy, so no CORS either.
    cors_origins: str = ""
    # OpenCage API key for address search (PRD decision D-14). Secret: only in .env, never with
    # a VITE_ prefix. Empty means address search answers GEOCODER_UNAVAILABLE and nothing else changes.
    geocoder_key: SecretStr = SecretStr("")

    # Sign-in (PRD Section 12.8). "off" keeps every route public, as in development, CI and the
    # offline demo. "on" needs the variables below; the app refuses to start without them.
    auth: Literal["off", "on"] = "off"
    # The accounts file (SQLite). Its folder must exist and survive redeploys, e.g. a volume.
    accounts_db: Path | None = None
    # Invite codes are derived from this seed (python -m landcheck.api.accounts invites).
    # At least 32 characters. Changing it makes every unused code invalid.
    invite_seed: SecretStr = SecretStr("")
    # Signs the session cookie. At least 32 characters. Changing it signs everyone out.
    session_secret: SecretStr = SecretStr("")
    # Optional "Sign in with Google". Both set turns it on, both empty leaves it off.
    # No LANDCHECK_ prefix, as Google names them.
    google_client_id: str = Field(default="", validation_alias=AliasChoices("GOOGLE_CLIENT_ID"))
    google_client_secret: SecretStr = Field(
        default=SecretStr(""), validation_alias=AliasChoices("GOOGLE_CLIENT_SECRET")
    )
    # The address people open, e.g. https://landcheck.example.com. Needed for Google, which
    # sends people back to {public_url}/auth/google/callback, the OAuth client's redirect URI.
    # Search engines get the canonical link, the sitemap and the preview image from it (#180).
    public_url: str = ""

    @property
    def google_enabled(self) -> bool:
        return bool(self.google_client_id or self.google_client_secret.get_secret_value())

    @property
    def resolved_dataset_dir(self) -> Path:
        return self.dataset_dir if self.dataset_dir is not None else SAMPLE_DATASET_DIR

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
