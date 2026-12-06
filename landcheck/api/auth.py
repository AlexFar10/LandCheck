"""Sign-in (PRD Section 12.8, LC-36).

Only used with LANDCHECK_AUTH=on. People sign in with an account stored in the accounts file
(landcheck/api/accounts.py), in one of two ways:

- Email and password. POST /auth/signup creates the account with an invite code, and
  POST /auth/login signs in. Passwords are kept only as salted bcrypt hashes.
- Google, when GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are set. The OAuth 2.0 authorization
  code flow with PKCE:
  1. GET /auth/google/login keeps a random state, nonce and PKCE verifier in a short-lived
     signed cookie and redirects to Google.
  2. Google sends the browser back to GET /auth/google/callback. The server exchanges the code
     for an ID token and checks its signature, audience, issuer, expiry, nonce and
     email_verified. Google's tokens are not kept.
  3. A known Google account is signed in. A new one also needs an invite code: the callback
     keeps the verified identity in a short-lived signed cookie, and the app asks for the code
     and sends it to POST /auth/google/complete.

A signed-in account gets a signed session cookie holding only its account id and expiry. Every
/api/v1 route then needs that cookie, and the account is looked up on every request, so
removing an account ends its sessions at once.
"""

from __future__ import annotations

import base64
import hashlib
import logging
import secrets
import threading
import time
from collections import deque
from collections.abc import Callable
from typing import Any, Protocol, TypeVar
from urllib.parse import urlencode, urlsplit

import httpx
import jwt
from fastapi import FastAPI, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse, RedirectResponse, Response
from itsdangerous import BadSignature, URLSafeTimedSerializer
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from landcheck.api import accounts as store
from landcheck.api.accounts import Account, AccountError, Accounts
from landcheck.api.config import Settings
from landcheck.api.errors import ApiError

log = logging.getLogger(__name__)

GOOGLE_AUTHORIZE_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_CERTS_URL = "https://www.googleapis.com/oauth2/v3/certs"
GOOGLE_ISSUERS = ("https://accounts.google.com", "accounts.google.com")

SESSION_COOKIE = "landcheck_session"
LOGIN_COOKIE = "landcheck_login"
PENDING_COOKIE = "landcheck_google_pending"
SESSION_SECONDS = 12 * 60 * 60
LOGIN_SECONDS = 10 * 60
MIN_SECRET_LENGTH = 32
# Allowed difference between our clock and Google's when checking the token's times.
CLOCK_LEEWAY_SECONDS = 30

# Failed attempts allowed before a 429, per window.
ATTEMPT_WINDOW_SECONDS = 15 * 60
LOGIN_FAILURES_PER_EMAIL = 5
# Across all clients: the app sits behind a proxy, so the client address is not reliable.
INVITE_FAILURES = 20

# The app reads ?signin=... after the Google callback and shows the matching message or step.
OUTCOME_CANCELLED = "cancelled"
OUTCOME_FAILED = "failed"
OUTCOME_NEEDS_INVITE = "needs_invite"
OUTCOME_EMAIL_TAKEN = "email_taken"

INVALID_INVITE_MESSAGE = "This invite code is not valid or was already used."
COOKIE_FLAGS: dict[str, Any] = {"secure": True, "httponly": True, "samesite": "lax"}


class SignInError(Exception):
    """Google's answer cannot be trusted or used. The reason stays in the server log."""


class AuthConfigError(RuntimeError):
    """LANDCHECK_AUTH=on without the settings it needs. The app does not start."""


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


class Attempts:
    """Counts failed attempts per key in a sliding window, in memory.

    An attempt is counted when it starts (`begin`), not when it fails, so parallel requests
    cannot all pass the check before any of them is recorded: at most `limit` attempts per
    window ever reach the password or invite check. A successful attempt gives its slot back
    (`succeeded`), or clears the key (`clear`, after a correct password).
    """

    def __init__(self, limit: int, window: float = ATTEMPT_WINDOW_SECONDS, clock=time.monotonic):
        self._limit = limit
        self._window = window
        self._clock = clock
        self._failures: dict[str, deque[float]] = {}
        self._lock = threading.Lock()

    def _recent(self, key: str) -> deque[float]:
        cutoff = self._clock() - self._window
        failures = self._failures.setdefault(key, deque())
        while failures and failures[0] <= cutoff:
            failures.popleft()
        return failures

    def begin(self, key: str) -> float:
        """Counts one attempt as failed until it succeeds. Raises 429 while the key has used up
        its attempts. Returns the attempt's mark for `succeeded`."""
        with self._lock:
            failures = self._recent(key)
            if len(failures) >= self._limit:
                wait = int(failures[0] + self._window - self._clock()) + 1
                raise ApiError(
                    429,
                    "TOO_MANY_ATTEMPTS",
                    "Too many failed attempts. Wait a few minutes and try again.",
                    headers={"Retry-After": str(max(wait, 1))},
                )
            mark = self._clock()
            failures.append(mark)
            return mark

    def succeeded(self, key: str, mark: float) -> None:
        """Gives back the slot of an attempt that did not fail."""
        with self._lock:
            failures = self._failures.get(key)
            if failures is not None and mark in failures:
                failures.remove(mark)

    def clear(self, key: str) -> None:
        with self._lock:
            self._failures.pop(key, None)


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
    if not isinstance(claims["email"], str) or not isinstance(claims["sub"], str):
        raise SignInError("Email or subject is not a string.")
    return claims


def check_settings(settings: Settings) -> None:
    """Fails loudly when sign-in is on but cannot work. Names variables, never values."""
    problems = []
    if len(settings.session_secret.get_secret_value()) < MIN_SECRET_LENGTH:
        problems.append(f"LANDCHECK_SESSION_SECRET must have at least {MIN_SECRET_LENGTH} characters.")
    if len(settings.invite_seed.get_secret_value()) < MIN_SECRET_LENGTH:
        problems.append(f"LANDCHECK_INVITE_SEED must have at least {MIN_SECRET_LENGTH} characters.")
    if settings.invite_seed.get_secret_value() == settings.session_secret.get_secret_value():
        problems.append("LANDCHECK_INVITE_SEED and LANDCHECK_SESSION_SECRET must differ.")
    if settings.accounts_db is None:
        problems.append("LANDCHECK_ACCOUNTS_DB is not set.")
    elif not settings.accounts_db.parent.is_dir():
        problems.append("LANDCHECK_ACCOUNTS_DB must be in a folder that exists.")
    elif not settings.accounts_db.is_file():
        # Never created here: a missing file usually means the volume is not mounted.
        problems.append(
            "LANDCHECK_ACCOUNTS_DB does not exist yet. "
            "Create it once with: python -m landcheck.api.accounts init."
        )
    if settings.google_enabled:
        if not settings.google_client_id:
            problems.append("GOOGLE_CLIENT_ID is not set, but GOOGLE_CLIENT_SECRET is.")
        if not settings.google_client_secret.get_secret_value():
            problems.append("GOOGLE_CLIENT_SECRET is not set, but GOOGLE_CLIENT_ID is.")
        url = urlsplit(settings.public_url)
        local = url.hostname in ("localhost", "127.0.0.1")
        if not url.hostname or url.path not in ("", "/") or url.query or url.fragment:
            problems.append("LANDCHECK_PUBLIC_URL must be the site's address, like https://landcheck.example.com.")
        elif url.scheme != "https" and not (url.scheme == "http" and local):
            # The session cookie is Secure, so a plain http site could never keep it.
            problems.append("LANDCHECK_PUBLIC_URL must use https, except for localhost.")
    if problems:
        raise AuthConfigError("LANDCHECK_AUTH=on, but: " + " ".join(problems))


# Request bodies. Sizes are capped before any hashing.


class _Body(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


Body = TypeVar("Body", bound=_Body)


class SignupBody(_Body):
    email: str = Field(max_length=320)
    name: str = Field(max_length=500)
    password: str = Field(max_length=1000)
    invite_code: str = Field(max_length=64)


class LoginBody(_Body):
    email: str = Field(max_length=320)
    password: str = Field(max_length=1000)


class InviteBody(_Body):
    invite_code: str = Field(max_length=64)


async def read_json(request: Request, model: type[Body]) -> Body:
    # JSON only: a cross-site HTML form cannot send it, which with SameSite cookies keeps
    # these routes safe from cross-site requests.
    content_type = request.headers.get("content-type", "").split(";")[0].strip().lower()
    if content_type != "application/json":
        raise ApiError(415, "UNSUPPORTED_MEDIA_TYPE", "Send the request body as JSON.")
    try:
        data = await request.json()
    except ValueError:
        raise ApiError(400, "INVALID_REQUEST", "The request body is not valid JSON.") from None
    try:
        return model.model_validate(data)
    except ValidationError as exc:
        fields = sorted({str(e["loc"][0]) for e in exc.errors() if e["loc"]})
        raise ApiError(400, "INVALID_REQUEST", "Some fields are missing or invalid.", {"fields": fields}) from None


def account_json(account: Account) -> dict[str, str]:
    return {"email": account.email, "name": account.name}


def install_auth(
    app: FastAPI, settings: Settings, google: GoogleClient | None = None
) -> Callable[[Request], Account | None]:
    """Adds the sign-in routes and returns the dependency every /api/v1 route uses.

    Only called with LANDCHECK_AUTH=on (main.sign_in_dependency). With "off", /auth/* and
    /api/v1/me answer 404 like any unknown path.
    """
    if settings.auth != "on":
        raise AuthConfigError(f"install_auth needs LANDCHECK_AUTH=on, not {settings.auth!r}")
    check_settings(settings)
    assert settings.accounts_db is not None
    try:
        accounts = Accounts(settings.accounts_db)
    except AccountError as exc:
        raise AuthConfigError(f"LANDCHECK_AUTH=on, but: {exc.message}") from None
    seed = settings.invite_seed.get_secret_value()
    secret = settings.session_secret.get_secret_value()
    sessions = URLSafeTimedSerializer(secret, salt="landcheck-session")
    logins = URLSafeTimedSerializer(secret, salt="landcheck-login")
    pendings = URLSafeTimedSerializer(secret, salt="landcheck-google-pending")
    login_failures = Attempts(LOGIN_FAILURES_PER_EMAIL)
    invite_failures = Attempts(INVITE_FAILURES)

    def current_user(request: Request) -> Account:
        raw = request.cookies.get(SESSION_COOKIE)
        data: Any = None
        if raw:
            try:
                data = sessions.loads(raw, max_age=SESSION_SECONDS)
            except BadSignature:
                data = None
        account = None
        if (
            isinstance(data, dict)
            and store.is_account_id(data.get("id"))
            and isinstance(data.get("exp"), int)
            and data["exp"] > time.time()
        ):
            # A removed account has no row, so its sessions end here.
            account = accounts.get(data["id"])
        if account is None:
            raise ApiError(401, "UNAUTHENTICATED", "Sign in to use Land Check.")
        return account

    def start_session(response: Response, account: Account) -> None:
        session = {"id": account.id, "exp": int(time.time()) + SESSION_SECONDS}
        response.set_cookie(SESSION_COOKIE, sessions.dumps(session), max_age=SESSION_SECONDS, path="/", **COOKIE_FLAGS)

    def take_invite(code: str) -> int:
        """The invite's number, if the code is valid and unused. Counts failures."""
        attempt = invite_failures.begin("all")
        number = store.invite_number(seed, code)
        if number is None or accounts.invite_used(number):
            raise ApiError(400, "INVALID_INVITE", INVALID_INVITE_MESSAGE)
        invite_failures.succeeded("all", attempt)
        return number

    def create(**fields: Any) -> Account:
        try:
            return accounts.create(**fields)
        except AccountError as exc:
            status = 409 if exc.code == "ACCOUNT_EXISTS" else 400
            raise ApiError(status, exc.code, exc.message) from None

    # Email and password

    def signup_sync(body: SignupBody) -> Account:
        try:
            email = store.normalize_email(body.email)
            name = store.normalize_name(body.name)
            store.check_password_rules(body.password)
        except AccountError as exc:
            raise ApiError(400, exc.code, exc.message) from None
        number = take_invite(body.invite_code)
        if accounts.by_email(email) is not None:
            # Only someone holding a valid invite gets this far, so saying so is acceptable.
            raise ApiError(409, "ACCOUNT_EXISTS", "An account with this email already exists. Sign in instead.")
        return create(email=email, name=name, invite=number, password_hash=store.hash_password(body.password))

    def login_sync(body: LoginBody) -> Account:
        email = body.email.strip().lower()
        # Counted before the check, so parallel guesses share the same five attempts.
        login_failures.begin(email)
        found = accounts.password_hash(email)
        if found is None or found[1] is None:
            # No account, or a Google-only one. Same answer and timing as a wrong password.
            store.burn_password_check(body.password)
            ok, account = False, None
        else:
            account, password_hash = found
            ok = store.password_matches(body.password, password_hash)
        if not ok or account is None:
            raise ApiError(401, "INVALID_CREDENTIALS", "The email or password is not correct.")
        login_failures.clear(email)
        accounts.touch(account.id)
        return account

    @app.post("/auth/signup", include_in_schema=False, status_code=201)
    async def signup(request: Request) -> JSONResponse:
        body = await read_json(request, SignupBody)
        account = await run_in_threadpool(signup_sync, body)
        response = JSONResponse(account_json(account), status_code=201)
        start_session(response, account)
        return response

    @app.post("/auth/login", include_in_schema=False)
    async def login(request: Request) -> JSONResponse:
        body = await read_json(request, LoginBody)
        account = await run_in_threadpool(login_sync, body)
        response = JSONResponse(account_json(account))
        start_session(response, account)
        return response

    @app.post("/auth/logout", include_in_schema=False, status_code=204)
    def logout() -> Response:
        response = Response(status_code=204)
        response.delete_cookie(SESSION_COOKIE, path="/", **COOKIE_FLAGS)
        return response

    @app.get("/auth/config", include_in_schema=False)
    def auth_config() -> dict[str, bool]:
        """What the sign-in screen offers."""
        return {"google": settings.google_enabled}

    @app.get("/api/v1/me")
    def me(request: Request) -> dict[str, str]:
        return account_json(current_user(request))

    if settings.google_enabled:
        install_google(app, settings, google, accounts, take_invite, create, start_session, logins, pendings)

    return current_user


def install_google(
    app: FastAPI,
    settings: Settings,
    google: GoogleClient | None,
    accounts: Accounts,
    take_invite: Callable[[str], int],
    create: Callable[..., Account],
    start_session: Callable[[Response, Account], None],
    logins: URLSafeTimedSerializer,
    pendings: URLSafeTimedSerializer,
) -> None:
    client_id = settings.google_client_id
    public_url = settings.public_url.rstrip("/")
    redirect_uri = f"{public_url}/auth/google/callback"
    google = google or Google(client_id, settings.google_client_secret.get_secret_value())

    def back_to_app(outcome: str | None = None) -> RedirectResponse:
        # 303, so the browser loads the app with GET.
        target = f"{public_url}/" + (f"?signin={outcome}" if outcome else "")
        response = RedirectResponse(target, status_code=303)
        response.delete_cookie(LOGIN_COOKIE, path="/auth", **COOKIE_FLAGS)
        return response

    def read_cookie(request: Request, name: str, serializer: URLSafeTimedSerializer, keys: tuple[str, ...]) -> dict | None:
        raw = request.cookies.get(name)
        if not raw:
            return None
        try:
            data = serializer.loads(raw, max_age=LOGIN_SECONDS)
        except BadSignature:
            return None
        if isinstance(data, dict) and all(isinstance(data.get(k), str) for k in keys):
            return data
        return None

    @app.get("/auth/google/login", include_in_schema=False)
    def google_login() -> RedirectResponse:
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
            **COOKIE_FLAGS,
        )
        return response

    @app.get("/auth/google/callback", include_in_schema=False)
    def google_callback(
        request: Request,
        code: str | None = None,
        state: str | None = None,
        error: str | None = None,
    ) -> RedirectResponse:
        login_data = read_cookie(request, LOGIN_COOKIE, logins, ("state", "nonce", "verifier"))
        if not (login_data and state is not None and secrets.compare_digest(state, login_data["state"])):
            # Started elsewhere, too old, or forged. Nothing is sent to Google.
            log.warning("Google callback without a matching login state.")
            return back_to_app(OUTCOME_FAILED)
        if error is not None:
            return back_to_app(OUTCOME_CANCELLED if error == "access_denied" else OUTCOME_FAILED)
        if not code:
            return back_to_app(OUTCOME_FAILED)
        try:
            id_token = google.exchange_code(code, login_data["verifier"], redirect_uri)
            claims = verify_id_token(id_token, google.signing_key(id_token), client_id, login_data["nonce"])
            email = store.normalize_email(claims["email"])
        except (SignInError, AccountError, jwt.PyJWTError, httpx.HTTPError, ValueError) as exc:
            # The reason only. Tokens and codes never reach the log.
            log.warning("Google sign-in failed: %s: %s", type(exc).__name__, exc)
            return back_to_app(OUTCOME_FAILED)

        account = accounts.by_google_sub(claims["sub"])
        if account is not None:
            accounts.touch(account.id)
            response = back_to_app()
            start_session(response, account)
            return response
        if accounts.by_email(email) is not None:
            # The email belongs to a password account. It is not joined to this Google account,
            # because nobody checked that the password account's owner controls the address.
            return back_to_app(OUTCOME_EMAIL_TAKEN)
        raw_name = claims.get("name")
        try:
            name = store.normalize_name(raw_name if isinstance(raw_name, str) else "")
        except AccountError:
            name = email.split("@")[0]
        # A new account. The verified identity waits here while the app asks for an invite.
        response = back_to_app(OUTCOME_NEEDS_INVITE)
        pending = pendings.dumps({"sub": claims["sub"], "email": email, "name": name})
        response.set_cookie(PENDING_COOKIE, pending, max_age=LOGIN_SECONDS, path="/auth", **COOKIE_FLAGS)
        return response

    def complete_sync(pending: dict, body: InviteBody) -> Account:
        number = take_invite(body.invite_code)
        if accounts.by_email(pending["email"]) is not None:
            raise ApiError(409, "ACCOUNT_EXISTS", "An account with this email already exists. Sign in instead.")
        return create(email=pending["email"], name=pending["name"], invite=number, google_sub=pending["sub"])

    @app.post("/auth/google/complete", include_in_schema=False, status_code=201)
    async def google_complete(request: Request) -> JSONResponse:
        body = await read_json(request, InviteBody)
        pending = read_cookie(request, PENDING_COOKIE, pendings, ("sub", "email", "name"))
        if pending is None:
            raise ApiError(400, "GOOGLE_SIGN_IN_EXPIRED", "Sign in with Google again, then enter the invite code.")
        account = await run_in_threadpool(complete_sync, pending, body)
        response = JSONResponse(account_json(account), status_code=201)
        response.delete_cookie(PENDING_COOKIE, path="/auth", **COOKIE_FLAGS)
        start_session(response, account)
        return response
