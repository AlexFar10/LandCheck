"""Sign in with Google (PRD Section 12.8, LC-36).

Only used with LANDCHECK_AUTH=google. The flow is the OAuth 2.0 authorization code flow with
PKCE:

1. GET /auth/login stores a random state, nonce and PKCE verifier in a short-lived signed
   cookie and redirects to Google.
2. Google sends the browser back to GET /auth/callback. The server exchanges the code for an
   ID token, checks its signature, audience, issuer, expiry, nonce and email_verified, and
   checks the email against the allowlist.
3. An allowed account gets a signed session cookie that holds only its email, name and expiry.
   Google's tokens are not kept.

Every /api/v1 route then needs that cookie. The allowlist is checked again on every request,
so removing an address takes effect without waiting for its session to expire.
"""

from __future__ import annotations

import base64
import hashlib
import logging
import secrets
import time
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any, Protocol
from urllib.parse import urlencode, urlsplit

import httpx
import jwt
from fastapi import FastAPI, Request
from fastapi.responses import RedirectResponse, Response
from itsdangerous import BadSignature, URLSafeTimedSerializer

from landcheck.api.config import Settings
from landcheck.api.errors import ApiError

log = logging.getLogger(__name__)

GOOGLE_AUTHORIZE_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_CERTS_URL = "https://www.googleapis.com/oauth2/v3/certs"
GOOGLE_ISSUERS = ("https://accounts.google.com", "accounts.google.com")

SESSION_COOKIE = "landcheck_session"
LOGIN_COOKIE = "landcheck_login"
SESSION_SECONDS = 12 * 60 * 60
LOGIN_SECONDS = 10 * 60
MIN_SECRET_LENGTH = 32
# Allowed difference between our clock and Google's when checking the token's times.
CLOCK_LEEWAY_SECONDS = 30

# The app reads ?signin=... after the callback and shows the matching message (PRD 10.2).
OUTCOME_NOT_ALLOWED = "not_allowed"
OUTCOME_CANCELLED = "cancelled"
OUTCOME_FAILED = "failed"


class SignInError(Exception):
    """Google's answer cannot be trusted or used. The reason stays in the server log."""


class AuthConfigError(RuntimeError):
    """LANDCHECK_AUTH=google without the settings it needs. The app does not start."""


class GoogleClient(Protocol):
    """The two calls to Google. Tests replace it, so they need no network or credentials."""

    def exchange_code(self, code: str, code_verifier: str, redirect_uri: str) -> str:
        """Returns the ID token for an authorization code."""
        ...

    def signing_key(self, id_token: str) -> Any:
        """Returns Google's public key that signed this ID token."""
        ...


class Google:
    """Talks to Google's token endpoint and published signing keys."""

    def __init__(self, client_id: str, client_secret: str, http: httpx.Client | None = None):
        self._client_id = client_id
        self._client_secret = client_secret
        self._http = http or httpx.Client(timeout=10)
        # Google rotates its keys every few days. Cached for an hour.
        self._keys = jwt.PyJWKClient(GOOGLE_CERTS_URL, lifespan=3600, timeout=10)

    def exchange_code(self, code: str, code_verifier: str, redirect_uri: str) -> str:
        response = self._http.post(
            GOOGLE_TOKEN_URL,
            data={
                "grant_type": "authorization_code",
                "code": code,
                "code_verifier": code_verifier,
                "redirect_uri": redirect_uri,
                "client_id": self._client_id,
                "client_secret": self._client_secret,
            },
            headers={"Accept": "application/json"},
        )
        if response.status_code != 200:
            # Google's error body names the problem (e.g. invalid_grant) and holds no secret.
            raise SignInError(f"Token endpoint returned {response.status_code}: {response.text[:200]}")
        id_token = response.json().get("id_token")
        if not isinstance(id_token, str) or not id_token:
            raise SignInError("Token endpoint returned no ID token.")
        return id_token

    def signing_key(self, id_token: str) -> Any:
        return self._keys.get_signing_key_from_jwt(id_token).key


@dataclass(frozen=True)
class Allowlist:
    emails: frozenset[str]
    domains: frozenset[str]

    @classmethod
    def parse(cls, emails: str, domains: str) -> Allowlist:
        def entries(raw: str) -> frozenset[str]:
            return frozenset(e.strip().lower().lstrip("@") for e in raw.split(",") if e.strip())

        return cls(entries(emails), entries(domains))

    def allows(self, email: str) -> bool:
        email = email.strip().lower()
        local, at, domain = email.rpartition("@")
        if not (local and at and domain):
            return False
        # The exact domain only, so "example.com" does not let in "mail.example.com".
        return email in self.emails or domain in self.domains


@dataclass(frozen=True)
class User:
    email: str
    name: str


def pkce_challenge(verifier: str) -> str:
    digest = hashlib.sha256(verifier.encode("ascii")).digest()
    return base64.urlsafe_b64encode(digest).rstrip(b"=").decode("ascii")


def verify_id_token(id_token: str, key: Any, client_id: str, nonce: str) -> dict[str, Any]:
    """The ID token's claims, once its signature, audience, issuer, expiry, nonce and
    email_verified are checked. Raises jwt.InvalidTokenError or SignInError otherwise."""
    claims = jwt.decode(
        id_token,
        key,
        algorithms=["RS256"],
        audience=client_id,
        leeway=CLOCK_LEEWAY_SECONDS,
        options={"require": ["iss", "aud", "exp", "iat", "sub", "email"]},
    )
    if claims["iss"] not in GOOGLE_ISSUERS:
        raise SignInError("Unexpected issuer.")
    if not secrets.compare_digest(str(claims.get("nonce", "")), nonce):
        raise SignInError("Nonce does not match.")
    if claims.get("email_verified") is not True:
        raise SignInError("Email is not verified.")
    if not isinstance(claims["email"], str):
        raise SignInError("Email is not a string.")
    return claims


def check_settings(settings: Settings) -> None:
    """Fails loudly when sign-in is on but cannot work. Names variables, never values."""
    problems = []
    if not settings.google_client_id:
        problems.append("GOOGLE_CLIENT_ID is not set.")
    if not settings.google_client_secret.get_secret_value():
        problems.append("GOOGLE_CLIENT_SECRET is not set.")
    if len(settings.session_secret.get_secret_value()) < MIN_SECRET_LENGTH:
        problems.append(f"LANDCHECK_SESSION_SECRET must have at least {MIN_SECRET_LENGTH} characters.")
    url = urlsplit(settings.public_url)
    local = url.hostname in ("localhost", "127.0.0.1")
    if not url.hostname or url.path not in ("", "/") or url.query or url.fragment:
        problems.append("LANDCHECK_PUBLIC_URL must be the site's address, like https://landcheck.example.com.")
    elif url.scheme != "https" and not (url.scheme == "http" and local):
        # The session cookie is Secure, so a plain http site could never keep it.
        problems.append("LANDCHECK_PUBLIC_URL must use https, except for localhost.")
    if problems:
        raise AuthConfigError("LANDCHECK_AUTH=google, but: " + " ".join(problems))


def install_auth(
    app: FastAPI, settings: Settings, google: GoogleClient | None = None
) -> Callable[[Request], User | None]:
    """Adds the sign-in routes and returns the dependency every /api/v1 route uses.

    With LANDCHECK_AUTH=off nothing is added, the dependency lets every request through, and
    /auth/* and /api/v1/me answer 404 like any unknown path.
    """
    if settings.auth == "off":

        def no_sign_in(request: Request) -> None:
            return None

        return no_sign_in

    check_settings(settings)
    client_id = settings.google_client_id
    public_url = settings.public_url.rstrip("/")
    redirect_uri = f"{public_url}/auth/callback"
    allowlist = Allowlist.parse(settings.allowed_emails, settings.allowed_domains)
    if not (allowlist.emails or allowlist.domains):
        log.warning("Sign-in is on but the allowlist is empty, so nobody can sign in.")
    google = google or Google(client_id, settings.google_client_secret.get_secret_value())
    secret = settings.session_secret.get_secret_value()
    sessions = URLSafeTimedSerializer(secret, salt="landcheck-session")
    logins = URLSafeTimedSerializer(secret, salt="landcheck-login")

    def current_user(request: Request) -> User:
        raw = request.cookies.get(SESSION_COOKIE)
        data: Any = None
        if raw:
            try:
                data = sessions.loads(raw, max_age=SESSION_SECONDS)
            except BadSignature:
                data = None
        if not (
            isinstance(data, dict)
            and isinstance(data.get("email"), str)
            and isinstance(data.get("name"), str)
            and isinstance(data.get("exp"), int)
            and data["exp"] > time.time()
        ):
            raise ApiError(401, "UNAUTHENTICATED", "Sign in to use Land Check.")
        if not allowlist.allows(data["email"]):
            raise ApiError(403, "NOT_ALLOWED", "This Google account is not allowed to use Land Check.")
        return User(email=data["email"], name=data["name"])

    def back_to_app(outcome: str | None = None) -> RedirectResponse:
        # 303, so the browser loads the app with GET.
        target = f"{public_url}/" + (f"?signin={outcome}" if outcome else "")
        response = RedirectResponse(target, status_code=303)
        response.delete_cookie(LOGIN_COOKIE, path="/auth", secure=True, httponly=True, samesite="lax")
        return response

    @app.get("/auth/login", include_in_schema=False)
    def login() -> RedirectResponse:
        state = secrets.token_urlsafe(32)
        nonce = secrets.token_urlsafe(32)
        verifier = secrets.token_urlsafe(48)
        query = urlencode(
            {
                "client_id": client_id,
                "redirect_uri": redirect_uri,
                "response_type": "code",
                "scope": "openid email profile",
                "state": state,
                "nonce": nonce,
                "code_challenge": pkce_challenge(verifier),
                "code_challenge_method": "S256",
                "prompt": "select_account",
            }
        )
        response = RedirectResponse(f"{GOOGLE_AUTHORIZE_URL}?{query}", status_code=302)
        response.set_cookie(
            LOGIN_COOKIE,
            logins.dumps({"state": state, "nonce": nonce, "verifier": verifier}),
            max_age=LOGIN_SECONDS,
            path="/auth",
            secure=True,
            httponly=True,
            samesite="lax",
        )
        return response

    @app.get("/auth/callback", include_in_schema=False)
    def callback(
        request: Request,
        code: str | None = None,
        state: str | None = None,
        error: str | None = None,
    ) -> RedirectResponse:
        login_data: Any = None
        if raw := request.cookies.get(LOGIN_COOKIE):
            try:
                login_data = logins.loads(raw, max_age=LOGIN_SECONDS)
            except BadSignature:
                login_data = None
        if not (
            isinstance(login_data, dict)
            and all(isinstance(login_data.get(k), str) for k in ("state", "nonce", "verifier"))
            and state is not None
            and secrets.compare_digest(state, login_data["state"])
        ):
            # Started elsewhere, too old, or forged. Nothing is sent to Google.
            log.warning("Sign-in callback without a matching login state.")
            return back_to_app(OUTCOME_FAILED)
        if error is not None:
            return back_to_app(OUTCOME_CANCELLED if error == "access_denied" else OUTCOME_FAILED)
        if not code:
            return back_to_app(OUTCOME_FAILED)
        try:
            id_token = google.exchange_code(code, login_data["verifier"], redirect_uri)
            claims = verify_id_token(
                id_token, google.signing_key(id_token), client_id, login_data["nonce"]
            )
        except (SignInError, jwt.PyJWTError, httpx.HTTPError, ValueError) as exc:
            # The reason only. Tokens and codes never reach the log.
            log.warning("Google sign-in failed: %s: %s", type(exc).__name__, exc)
            return back_to_app(OUTCOME_FAILED)
        email = claims["email"].strip().lower()
        if not allowlist.allows(email):
            log.info("Sign-in refused: the account is not on the allowlist.")
            return back_to_app(OUTCOME_NOT_ALLOWED)
        name = claims.get("name")
        session = {
            "email": email,
            "name": name if isinstance(name, str) else "",
            "exp": int(time.time()) + SESSION_SECONDS,
        }
        response = back_to_app()
        response.set_cookie(
            SESSION_COOKIE,
            sessions.dumps(session),
            max_age=SESSION_SECONDS,
            path="/",
            secure=True,
            httponly=True,
            samesite="lax",
        )
        return response

    @app.post("/auth/logout", include_in_schema=False, status_code=204)
    def logout() -> Response:
        response = Response(status_code=204)
        response.delete_cookie(SESSION_COOKIE, path="/", secure=True, httponly=True, samesite="lax")
        return response

    @app.get("/api/v1/me")
    def me(request: Request) -> dict[str, str]:
        user = current_user(request)
        return {"email": user.email, "name": user.name}

    return current_user
