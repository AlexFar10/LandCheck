"""Sign in with Google (PRD Section 12.8, LC-36).

Google is replaced by a fake that signs ID tokens with a test key, so these tests need no
network and no real credentials.
"""

import time
from urllib.parse import parse_qs, urlsplit

import httpx
import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient
from itsdangerous import URLSafeTimedSerializer

from landcheck.api.auth import (
    GOOGLE_AUTHORIZE_URL,
    GOOGLE_TOKEN_URL,
    LOGIN_COOKIE,
    SESSION_COOKIE,
    Allowlist,
    AuthConfigError,
    Google,
    SignInError,
    pkce_challenge,
)
from landcheck.api.config import Settings
from landcheck.api.main import create_app

CLIENT_ID = "test-client.apps.googleusercontent.com"
PUBLIC_URL = "https://landcheck.example.com"
SECRET = "s" * 40
ALLOWED = "analyst@example.com"

KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)
OTHER_KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)


def settings(**overrides) -> Settings:
    values = dict(
        dataset_dir=None,
        cors_origins="",
        auth="google",
        GOOGLE_CLIENT_ID=CLIENT_ID,
        GOOGLE_CLIENT_SECRET="test-client-secret",
        session_secret=SECRET,
        allowed_emails=ALLOWED,
        allowed_domains="agency.example",
        public_url=PUBLIC_URL,
    )
    values.update(overrides)
    return Settings(_env_file=None, **values)


class FakeGoogle:
    """Stands in for Google. `claims` changes what the next ID token says."""

    def __init__(self) -> None:
        self.claims: dict = {}
        self.signing = KEY
        self.fail: Exception | None = None
        self.nonce = ""
        self.calls: list[tuple[str, str, str]] = []

    def exchange_code(self, code: str, code_verifier: str, redirect_uri: str) -> str:
        self.calls.append((code, code_verifier, redirect_uri))
        if self.fail is not None:
            raise self.fail
        now = int(time.time())
        claims = {
            "iss": "https://accounts.google.com",
            "aud": CLIENT_ID,
            "sub": "1234567890",
            "iat": now,
            "exp": now + 3600,
            "email": ALLOWED,
            "email_verified": True,
            "name": "Test Analyst",
            "nonce": self.nonce,
        }
        claims.update(self.claims)
        claims = {k: v for k, v in claims.items() if v is not None}
        return jwt.encode(claims, self.signing, algorithm="RS256")

    def signing_key(self, id_token: str):
        return KEY.public_key()


@pytest.fixture
def google() -> FakeGoogle:
    return FakeGoogle()


def make_client(google: FakeGoogle, **overrides) -> TestClient:
    app = create_app(settings(**overrides), google=google)
    # https, so the client sends back the Secure cookies.
    return TestClient(app, base_url="https://testserver", follow_redirects=False)


@pytest.fixture
def client(google) -> TestClient:
    return make_client(google)


def start_login(client: TestClient, google: FakeGoogle) -> dict[str, str]:
    response = client.get("/auth/login")
    assert response.status_code == 302
    query = {k: v[0] for k, v in parse_qs(urlsplit(response.headers["location"]).query).items()}
    google.nonce = query["nonce"]
    return query


def sign_in(client: TestClient, google: FakeGoogle) -> httpx.Response:
    query = start_login(client, google)
    return client.get("/auth/callback", params={"code": "auth-code", "state": query["state"]})


def outcome(response: httpx.Response) -> str | None:
    assert response.status_code == 303
    location = urlsplit(response.headers["location"])
    assert f"{location.scheme}://{location.netloc}" == PUBLIC_URL
    return parse_qs(location.query).get("signin", [None])[0]


def cookie_header(response: httpx.Response, name: str) -> str:
    headers = [h for h in response.headers.get_list("set-cookie") if h.startswith(f"{name}=")]
    assert len(headers) == 1, headers
    return headers[0]


def assert_error(response, status: int, code: str) -> None:
    assert response.status_code == status
    assert response.json()["error"]["code"] == code


# Sign-in off (the default)


def test_sign_in_is_off_by_default():
    assert Settings(_env_file=None).auth == "off"


def test_with_sign_in_off_the_api_is_public_and_the_auth_routes_do_not_exist():
    client = TestClient(create_app(Settings(_env_file=None, dataset_dir=None, cors_origins="")))
    assert client.get("/api/v1/layers").status_code == 200
    assert_error(client.get("/api/v1/me"), 404, "NOT_FOUND")
    assert_error(client.get("/auth/login"), 404, "NOT_FOUND")
    assert_error(client.get("/auth/callback"), 404, "NOT_FOUND")


# Without a session


@pytest.mark.parametrize(
    "path",
    [
        "/api/v1/layers",
        "/api/v1/zones?bbox=27.70,45.55,27.90,45.70",
        "/api/v1/zones?bbox=not-a-bbox",
        "/api/v1/zones/sample_flood_history_v0-0001",
        "/api/v1/me",
    ],
)
def test_every_api_route_needs_a_session(client, path):
    assert_error(client.get(path), 401, "UNAUTHENTICATED")


def test_health_stays_public(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


# Login


def test_login_redirects_to_google_with_pkce_state_and_nonce(client):
    response = client.get("/auth/login")
    assert response.status_code == 302
    location = urlsplit(response.headers["location"])
    assert f"{location.scheme}://{location.netloc}{location.path}" == GOOGLE_AUTHORIZE_URL
    query = {k: v[0] for k, v in parse_qs(location.query).items()}
    assert query["client_id"] == CLIENT_ID
    assert query["redirect_uri"] == f"{PUBLIC_URL}/auth/callback"
    assert query["response_type"] == "code"
    assert set(query["scope"].split()) == {"openid", "email", "profile"}
    assert query["code_challenge_method"] == "S256"
    assert len(query["state"]) >= 32 and len(query["nonce"]) >= 32
    header = cookie_header(response, LOGIN_COOKIE).lower()
    for attribute in ("httponly", "secure", "samesite=lax", "path=/auth"):
        assert attribute in header


def test_each_login_gets_a_new_state():
    google = FakeGoogle()
    first = start_login(make_client(google), google)
    second = start_login(make_client(google), google)
    assert first["state"] != second["state"]
    assert first["code_challenge"] != second["code_challenge"]


# Callback


def test_an_allowed_account_signs_in_and_can_use_the_api(client, google):
    query = start_login(client, google)
    response = client.get("/auth/callback", params={"code": "auth-code", "state": query["state"]})
    assert outcome(response) is None

    code, verifier, redirect_uri = google.calls[0]
    assert code == "auth-code"
    assert pkce_challenge(verifier) == query["code_challenge"]
    assert redirect_uri == f"{PUBLIC_URL}/auth/callback"

    header = cookie_header(response, SESSION_COOKIE).lower()
    for attribute in ("httponly", "secure", "samesite=lax", "path=/"):
        assert attribute in header

    assert client.get("/api/v1/me").json() == {"email": ALLOWED, "name": "Test Analyst"}
    assert client.get("/api/v1/layers").status_code == 200


def test_the_session_cookie_holds_only_email_name_and_expiry(client, google):
    response = sign_in(client, google)
    value = response.cookies[SESSION_COOKIE]
    data = URLSafeTimedSerializer(SECRET, salt="landcheck-session").loads(value)
    assert set(data) == {"email", "name", "exp"}
    assert data["exp"] > time.time()


@pytest.mark.parametrize("email", ["someone@agency.example", "Analyst@Example.COM"])
def test_the_allowlist_matches_emails_and_domains_ignoring_case(client, google, email):
    google.claims = {"email": email}
    assert outcome(sign_in(client, google)) is None
    assert client.get("/api/v1/me").json()["email"] == email.lower()


@pytest.mark.parametrize(
    "email", ["someone@gmail.com", "someone@mail.agency.example", "analyst@example.com.evil"]
)
def test_an_account_not_on_the_allowlist_gets_no_session(client, google, email):
    google.claims = {"email": email}
    response = sign_in(client, google)
    assert outcome(response) == "not_allowed"
    assert SESSION_COOKIE not in response.cookies
    assert_error(client.get("/api/v1/me"), 401, "UNAUTHENTICATED")


def test_an_empty_allowlist_lets_nobody_in(google):
    client = make_client(google, allowed_emails="", allowed_domains="")
    assert outcome(sign_in(client, google)) == "not_allowed"


@pytest.mark.parametrize(
    "claims",
    [
        {"aud": "another-client.apps.googleusercontent.com"},
        {"iss": "https://evil.example"},
        {"exp": int(time.time()) - 3600, "iat": int(time.time()) - 7200},
        {"nonce": "another-nonce"},
        {"email_verified": False},
        {"email_verified": None},
        {"email": None},
    ],
    ids=["audience", "issuer", "expired", "nonce", "unverified", "no-email-verified", "no-email"],
)
def test_an_id_token_that_fails_a_check_is_refused(client, google, claims):
    google.claims = claims
    response = sign_in(client, google)
    assert outcome(response) == "failed"
    assert SESSION_COOKIE not in response.cookies


def test_an_id_token_signed_by_another_key_is_refused(client, google):
    google.signing = OTHER_KEY
    assert outcome(sign_in(client, google)) == "failed"


@pytest.mark.parametrize("error", [SignInError("invalid_grant"), httpx.ConnectError("down")])
def test_a_failed_code_exchange_is_reported_as_failed(client, google, error):
    google.fail = error
    assert outcome(sign_in(client, google)) == "failed"


def test_a_callback_with_the_wrong_state_is_refused_without_calling_google(client, google):
    start_login(client, google)
    response = client.get("/auth/callback", params={"code": "auth-code", "state": "forged"})
    assert outcome(response) == "failed"
    assert google.calls == []


def test_a_callback_without_a_login_is_refused(google):
    client = make_client(google)
    response = client.get("/auth/callback", params={"code": "auth-code", "state": "anything"})
    assert outcome(response) == "failed"
    assert google.calls == []


def test_cancelling_on_google_is_reported_as_cancelled(client, google):
    query = start_login(client, google)
    response = client.get(
        "/auth/callback", params={"error": "access_denied", "state": query["state"]}
    )
    assert outcome(response) == "cancelled"
    assert google.calls == []


def test_the_login_state_works_once(client, google):
    query = start_login(client, google)
    first = client.get("/auth/callback", params={"code": "auth-code", "state": query["state"]})
    assert outcome(first) is None
    # The callback deletes the login cookie, so replaying the same state fails.
    assert LOGIN_COOKIE not in client.cookies
    second = client.get("/auth/callback", params={"code": "auth-code", "state": query["state"]})
    assert outcome(second) == "failed"


# Session


def test_sign_out_ends_the_session(client, google):
    sign_in(client, google)
    assert client.get("/api/v1/me").status_code == 200
    response = client.post("/auth/logout")
    assert response.status_code == 204
    assert f"{SESSION_COOKIE}=" in response.headers["set-cookie"]
    assert_error(client.get("/api/v1/me"), 401, "UNAUTHENTICATED")


def test_a_tampered_session_cookie_is_refused(client, google):
    sign_in(client, google)
    value = client.cookies[SESSION_COOKIE]
    client.cookies.clear()
    client.cookies.set(SESSION_COOKIE, value[:-2] + ("AA" if value[-2:] != "AA" else "BB"))
    assert_error(client.get("/api/v1/me"), 401, "UNAUTHENTICATED")


def test_a_session_signed_with_another_secret_is_refused(client):
    forged = URLSafeTimedSerializer("x" * 40, salt="landcheck-session").dumps(
        {"email": ALLOWED, "name": "", "exp": int(time.time()) + 3600}
    )
    client.cookies.set(SESSION_COOKIE, forged)
    assert_error(client.get("/api/v1/me"), 401, "UNAUTHENTICATED")


def test_an_expired_session_is_refused(client):
    expired = URLSafeTimedSerializer(SECRET, salt="landcheck-session").dumps(
        {"email": ALLOWED, "name": "", "exp": int(time.time()) - 1}
    )
    client.cookies.set(SESSION_COOKIE, expired)
    assert_error(client.get("/api/v1/me"), 401, "UNAUTHENTICATED")


def test_removing_an_account_from_the_allowlist_ends_its_access(google):
    session = URLSafeTimedSerializer(SECRET, salt="landcheck-session").dumps(
        {"email": ALLOWED, "name": "", "exp": int(time.time()) + 3600}
    )
    client = make_client(google, allowed_emails="someone-else@example.com", allowed_domains="")
    client.cookies.set(SESSION_COOKIE, session)
    assert_error(client.get("/api/v1/layers"), 403, "NOT_ALLOWED")


# Configuration


@pytest.mark.parametrize(
    ("overrides", "variable"),
    [
        ({"GOOGLE_CLIENT_ID": ""}, "GOOGLE_CLIENT_ID"),
        ({"GOOGLE_CLIENT_SECRET": ""}, "GOOGLE_CLIENT_SECRET"),
        ({"session_secret": "too-short"}, "LANDCHECK_SESSION_SECRET"),
        ({"public_url": ""}, "LANDCHECK_PUBLIC_URL"),
        ({"public_url": "http://landcheck.example.com"}, "LANDCHECK_PUBLIC_URL"),
        ({"public_url": "https://landcheck.example.com/app"}, "LANDCHECK_PUBLIC_URL"),
    ],
)
def test_sign_in_refuses_to_start_without_its_settings(overrides, variable):
    with pytest.raises(AuthConfigError, match=variable) as raised:
        create_app(settings(**overrides), google=FakeGoogle())
    # The message names the variable, never a secret value.
    assert "test-client-secret" not in str(raised.value)
    assert SECRET not in str(raised.value)


def test_localhost_may_use_http(google):
    client = make_client(google, public_url="http://127.0.0.1:3000")
    query = start_login(client, google)
    assert query["redirect_uri"] == "http://127.0.0.1:3000/auth/callback"


def test_allowlist_parsing():
    allowlist = Allowlist.parse(" A@Example.com , ,b@example.com", "@Agency.example, other.example")
    assert allowlist.emails == {"a@example.com", "b@example.com"}
    assert allowlist.domains == {"agency.example", "other.example"}
    assert allowlist.allows("x@other.example")
    assert not allowlist.allows("not-an-email")
    assert not allowlist.allows("@agency.example")


# The real Google client, with Google's token endpoint mocked


def test_google_exchanges_the_code_with_the_verifier():
    seen = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["url"] = str(request.url)
        seen["form"] = parse_qs(request.content.decode())
        return httpx.Response(200, json={"id_token": "header.payload.signature"})

    google = Google(CLIENT_ID, "test-client-secret", http=httpx.Client(transport=httpx.MockTransport(handler)))
    token = google.exchange_code("auth-code", "the-verifier", f"{PUBLIC_URL}/auth/callback")
    assert token == "header.payload.signature"
    assert seen["url"] == GOOGLE_TOKEN_URL
    form = {k: v[0] for k, v in seen["form"].items()}
    assert form == {
        "grant_type": "authorization_code",
        "code": "auth-code",
        "code_verifier": "the-verifier",
        "redirect_uri": f"{PUBLIC_URL}/auth/callback",
        "client_id": CLIENT_ID,
        "client_secret": "test-client-secret",
    }


@pytest.mark.parametrize(
    "answer",
    [httpx.Response(400, json={"error": "invalid_grant"}), httpx.Response(200, json={})],
)
def test_google_raises_when_the_token_endpoint_gives_no_id_token(answer):
    google = Google(
        CLIENT_ID, "test-client-secret", http=httpx.Client(transport=httpx.MockTransport(lambda r: answer))
    )
    with pytest.raises(SignInError):
        google.exchange_code("auth-code", "the-verifier", f"{PUBLIC_URL}/auth/callback")
