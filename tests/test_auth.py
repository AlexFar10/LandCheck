"""Sign-in (PRD Section 12.8, LC-36): accounts with a password or Google, and invite codes.

Google is replaced by a fake that signs ID tokens with a test key, so these tests need no
network and no real credentials. Each test gets its own accounts file.
"""

import os
import re
import sqlite3
import subprocess
import sys
import threading
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import parse_qs, urlsplit

import httpx
import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi import FastAPI
from fastapi.routing import APIRoute
from fastapi.testclient import TestClient
from itsdangerous import URLSafeTimedSerializer

from landcheck.api import accounts as store
from landcheck.api.accounts import Accounts, create_database, invite_code
from landcheck.api.auth import (
    GOOGLE_AUTHORIZE_URL,
    GOOGLE_TOKEN_URL,
    INVITE_FAILURES,
    LOGIN_COOKIE,
    LOGIN_FAILURES_PER_EMAIL,
    SESSION_COOKIE,
    Attempts,
    AuthConfigError,
    Google,
    SignInError,
    pkce_challenge,
)
from landcheck.api.config import Settings
from landcheck.api.errors import ApiError
from landcheck.api.main import create_app

CLIENT_ID = "test-client.apps.googleusercontent.com"
PUBLIC_URL = "https://landcheck.example.com"
SECRET = "s" * 40
SEED = "i" * 40
EMAIL = "analyst@example.com"
# The zoom 8 map tile over the sample fixture near Pechea.
TILE = "/api/v1/tiles/sample_flood_history_v0/8/147/91.mvt"
PASSWORD = "correct horse battery"

KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)
OTHER_KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)


@pytest.fixture(autouse=True)
def fast_bcrypt(monkeypatch):
    # The lowest cost bcrypt allows, so the suite stays fast. Production uses 12.
    monkeypatch.setattr(store, "BCRYPT_ROUNDS", 4)
    monkeypatch.setattr(store, "_dummy_hash", None)


@pytest.fixture
def db(tmp_path):
    path = tmp_path / "accounts.sqlite3"
    create_database(path)
    return path


def settings(db, **overrides) -> Settings:
    values = dict(
        dataset_dir=None,
        cors_origins="",
        auth="on",
        accounts_db=db,
        invite_seed=SEED,
        session_secret=SECRET,
        GOOGLE_CLIENT_ID=CLIENT_ID,
        GOOGLE_CLIENT_SECRET="test-client-secret",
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
            "email": "google.user@example.com",
            "email_verified": True,
            "name": "Google User",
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


def make_client(google: FakeGoogle, db, **overrides) -> TestClient:
    app = create_app(settings(db, **overrides), google=google)
    # https, so the client sends back the Secure cookies.
    return TestClient(app, base_url="https://testserver", follow_redirects=False)


@pytest.fixture
def client(google, db) -> TestClient:
    return make_client(google, db)


def invite(n: int) -> str:
    return invite_code(SEED, n)


def signup(client: TestClient, n: int = 1, **fields) -> httpx.Response:
    body = {"email": EMAIL, "name": "Test Analyst", "password": PASSWORD, "invite_code": invite(n)}
    body.update(fields)
    return client.post("/auth/signup", json=body)


def login(client: TestClient, email: str = EMAIL, password: str = PASSWORD) -> httpx.Response:
    return client.post("/auth/login", json={"email": email, "password": password})


def start_google(client: TestClient, google: FakeGoogle) -> dict[str, str]:
    response = client.get("/auth/google/login")
    assert response.status_code == 302
    query = {k: v[0] for k, v in parse_qs(urlsplit(response.headers["location"]).query).items()}
    google.nonce = query["nonce"]
    return query


def google_sign_in(client: TestClient, google: FakeGoogle) -> httpx.Response:
    query = start_google(client, google)
    return client.get("/auth/google/callback", params={"code": "auth-code", "state": query["state"]})


def outcome(response: httpx.Response) -> str | None:
    assert response.status_code == 303
    location = urlsplit(response.headers["location"])
    assert f"{location.scheme}://{location.netloc}" == PUBLIC_URL
    return parse_qs(location.query).get("signin", [None])[0]


def cookie_header(response: httpx.Response, name: str) -> str:
    headers = [h for h in response.headers.get_list("set-cookie") if h.startswith(f"{name}=")]
    assert len(headers) == 1, headers
    return headers[0]


def assert_cookie_flags(response: httpx.Response, name: str, path: str) -> None:
    header = cookie_header(response, name).lower()
    for attribute in ("httponly", "secure", "samesite=lax", f"path={path}"):
        assert attribute in header


def assert_error(response, status: int, code: str) -> None:
    assert response.status_code == status, response.text
    assert response.json()["error"]["code"] == code


def stored_rows(db) -> list[sqlite3.Row]:
    con = sqlite3.connect(db)
    con.row_factory = sqlite3.Row
    try:
        return con.execute("SELECT * FROM accounts ORDER BY id").fetchall()
    finally:
        con.close()


# Sign-in off (the default)


def test_sign_in_is_off_by_default():
    assert Settings(_env_file=None).auth == "off"


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("GET", "/api/v1/me"),
        ("GET", "/auth/config"),
        ("POST", "/auth/signup"),
        ("POST", "/auth/login"),
        ("GET", "/auth/google/login"),
        ("GET", "/auth/google/callback"),
    ],
)
def test_with_sign_in_off_the_api_is_public_and_the_auth_routes_do_not_exist(method, path):
    client = TestClient(create_app(Settings(_env_file=None, dataset_dir=None, cors_origins="")))
    assert client.get("/api/v1/layers").status_code == 200
    response = client.request(method, path)
    if method == "GET":
        assert_error(response, 404, "NOT_FOUND")
    else:
        # 405 when web/dist is built: the app's page route then answers GET on any path.
        assert (response.status_code, response.json()["error"]["code"]) in {
            (404, "NOT_FOUND"),
            (405, "METHOD_NOT_ALLOWED"),
        }


# Without a session


@pytest.mark.parametrize(
    "path",
    [
        "/api/v1/layers",
        "/api/v1/zones?bbox=27.70,45.55,27.90,45.70",
        "/api/v1/zones?bbox=not-a-bbox",
        "/api/v1/zones/sample_flood_history_v0-0001",
        "/api/v1/summary",
        "/api/v1/me",
        # Map tiles too. A tile for an unknown layer gets 401, not 404, so layer IDs do not leak.
        TILE,
        "/api/v1/tiles/no_such_layer/8/147/91.mvt",
    ],
)
def test_every_api_route_needs_a_session(client, path):
    assert_error(client.get(path), 401, "UNAUTHENTICATED")


def test_routes_added_later_need_a_session_too(client):
    # Reads the routes from the app, so a new /api/v1 route (such as the raster image of #97)
    # fails here until it takes the signed_in dependency.
    # Each route is called with its own method, so a POST route such as /api/v1/geocode (#70)
    # is checked too instead of answering 405 to a GET.
    routes = [
        route for route in client.app.routes if isinstance(route, APIRoute) and route.path.startswith("/api/v1")
    ]
    assert "/api/v1/layers" in [route.path for route in routes]
    for route in routes:
        path = re.sub(r"{[^}]+}", "x", route.path)
        for method in route.methods:
            response = client.request(method, path)
            assert response.status_code == 401, (method, path)
            assert response.json()["error"]["code"] == "UNAUTHENTICATED", (method, path)


def test_health_and_the_sign_in_options_stay_public(client):
    assert client.get("/health").json()["status"] == "ok"
    assert client.get("/auth/config").json() == {"google": True}


def test_privacy_and_terms_pages_stay_public(google, db, tmp_path, monkeypatch):
    # Google's consent screen links these pages, so they must open without an account (#175).
    web = tmp_path / "web"
    web.mkdir()
    (web / "index.html").write_text(
        '<html><head><title>Land Check</title></head><body><div id="root"></div></body></html>',
        encoding="utf-8",
    )
    (web / "privacy.html").write_text("<h1>Privacy policy</h1>", encoding="utf-8")
    (web / "terms.html").write_text("<h1>Terms of use</h1>", encoding="utf-8")
    monkeypatch.setattr("landcheck.api.main.WEB_DIST", web)
    client = make_client(google, db)

    for path, heading in [("/privacy.html", "Privacy policy"), ("/terms.html", "Terms of use")]:
        response = client.get(path)
        assert response.status_code == 200, path
        assert response.headers["content-type"].startswith("text/html")
        assert heading in response.text
    # The data still needs a session.
    assert_error(client.get("/api/v1/layers"), 401, "UNAUTHENTICATED")


def test_search_engines_see_the_page_robots_and_sitemap_with_sign_in_on(google, db, tmp_path, monkeypatch):
    # Crawlers have no account, so what they read must not need one (#180).
    web = tmp_path / "web"
    web.mkdir()
    (web / "index.html").write_text(
        '<html><head><title>Land Check</title></head><body><div id="root"></div></body></html>',
        encoding="utf-8",
    )
    (web / "og-image.png").write_bytes(b"\x89PNG\r\n\x1a\n")
    monkeypatch.setattr("landcheck.api.main.WEB_DIST", web)
    client = make_client(google, db)
    address = "https://landcheck.example.com"

    page = client.get("/")
    assert page.status_code == 200
    assert f'<link rel="canonical" href="{address}/" />' in page.text
    assert client.get("/robots.txt").text.endswith(f"Sitemap: {address}/sitemap.xml\n")
    assert f"<loc>{address}/</loc>" in client.get("/sitemap.xml").text
    assert client.get("/og-image.png").status_code == 200
    assert_error(client.get("/api/v1/layers"), 401, "UNAUTHENTICATED")


# Creating an account with a password


def test_an_invited_person_creates_an_account_and_can_use_the_api(client, db):
    response = signup(client)
    assert response.status_code == 201
    assert response.json() == {"email": EMAIL, "name": "Test Analyst"}
    assert_cookie_flags(response, SESSION_COOKIE, "/")
    assert client.get("/api/v1/me").json() == {"email": EMAIL, "name": "Test Analyst"}
    assert client.get("/api/v1/layers").status_code == 200
    assert client.get(TILE).status_code == 200
    (row,) = stored_rows(db)
    assert row["invite_number"] == 1
    assert row["google_sub"] is None


def test_passwords_are_stored_only_as_salted_bcrypt_hashes(client, db):
    signup(client, 1, email="a@example.com")
    signup(client, 2, email="b@example.com")
    hashes = [row["password_hash"] for row in stored_rows(db)]
    for value in hashes:
        assert value.startswith("$2b$")
        assert PASSWORD not in value
    # The same password gets a different salt, so a different hash.
    assert hashes[0] != hashes[1]
    assert PASSWORD.encode() not in db.read_bytes()


def test_the_email_is_stored_in_lowercase_and_the_name_tidied(client, db):
    response = signup(client, email="  Analyst@Example.COM ", name="  Test   Analyst ")
    assert response.json() == {"email": EMAIL, "name": "Test Analyst"}
    assert stored_rows(db)[0]["email"] == EMAIL


@pytest.mark.parametrize(
    ("fields", "code"),
    [
        ({"invite_code": "0001-AAAAA-AAAAA"}, "INVALID_INVITE"),
        ({"invite_code": invite_code("another seed " * 4, 1)}, "INVALID_INVITE"),
        ({"invite_code": "not a code"}, "INVALID_INVITE"),
        ({"password": "short"}, "INVALID_PASSWORD"),
        ({"password": "é" * 37}, "INVALID_PASSWORD"),  # 74 bytes, over bcrypt's 72
        ({"email": "not-an-email"}, "INVALID_EMAIL"),
        ({"name": "   "}, "INVALID_NAME"),
    ],
)
def test_signup_is_refused_with_a_bad_field(client, db, fields, code):
    response = signup(client, **fields)
    assert_error(response, 400, code)
    assert SESSION_COOKIE not in response.cookies
    assert stored_rows(db) == []


def test_a_refused_signup_does_not_use_up_the_invite(client):
    assert_error(signup(client, password="short"), 400, "INVALID_PASSWORD")
    assert signup(client).status_code == 201


def test_the_invite_code_ignores_case_dashes_and_spaces(client):
    assert signup(client, invite_code=" " + invite(1).lower().replace("-", " ") + " ").status_code == 201


def test_an_invite_code_works_once(client):
    assert signup(client, 1, email="first@example.com").status_code == 201
    assert_error(signup(client, 1, email="second@example.com"), 400, "INVALID_INVITE")


def test_an_email_has_one_account(client):
    assert signup(client, 1).status_code == 201
    assert_error(signup(client, 2, email=EMAIL.upper()), 409, "ACCOUNT_EXISTS")


# Request bodies


def test_signup_and_login_take_only_json(client):
    for path in ("/auth/signup", "/auth/login"):
        # A cross-site HTML form can send text/plain, never application/json.
        response = client.post(path, content='{"email": "a@example.com"}', headers={"Content-Type": "text/plain"})
        assert_error(response, 415, "UNSUPPORTED_MEDIA_TYPE")


@pytest.mark.parametrize(
    ("body", "fields"),
    [
        ({"email": EMAIL}, ["password"]),
        ({"email": EMAIL, "password": 12345678901}, ["password"]),
        ({"email": EMAIL, "password": PASSWORD, "admin": True}, ["admin"]),
        ({"email": EMAIL, "password": "x" * 1001}, ["password"]),
        (["not", "an", "object"], []),
    ],
)
def test_a_malformed_body_is_refused(client, body, fields):
    response = client.post("/auth/login", json=body)
    assert_error(response, 400, "INVALID_REQUEST")
    assert response.json()["error"]["details"].get("fields", []) == fields


def test_a_body_that_is_not_json_is_refused(client):
    response = client.post("/auth/login", content="{", headers={"Content-Type": "application/json"})
    assert_error(response, 400, "INVALID_REQUEST")


# Signing in with a password


def test_an_account_signs_in_with_its_password(google, db):
    signup(make_client(google, db))
    client = make_client(google, db)
    response = login(client, email="ANALYST@example.com")
    assert response.status_code == 200
    assert response.json() == {"email": EMAIL, "name": "Test Analyst"}
    assert_cookie_flags(response, SESSION_COOKIE, "/")
    assert client.get("/api/v1/me").status_code == 200


def test_accounts_survive_a_restart(google, db):
    signup(make_client(google, db))
    # A new app on the same accounts file, as after a redeploy with the volume kept.
    assert login(make_client(google, db)).status_code == 200


@pytest.mark.parametrize(("email", "password"), [(EMAIL, "wrong password!"), ("nobody@example.com", PASSWORD)])
def test_a_wrong_password_and_an_unknown_email_get_the_same_answer(client, email, password):
    signup(client)
    client.cookies.clear()
    response = login(client, email, password)
    assert_error(response, 401, "INVALID_CREDENTIALS")
    assert response.json()["error"]["message"] == "The email or password is not correct."
    assert SESSION_COOKIE not in response.cookies


def test_repeated_wrong_passwords_lock_the_email_for_a_while(client):
    signup(client)
    for _ in range(LOGIN_FAILURES_PER_EMAIL):
        assert_error(login(client, password="wrong password!"), 401, "INVALID_CREDENTIALS")
    # Even the right password waits now, so guessing cannot continue.
    response = login(client)
    assert_error(response, 429, "TOO_MANY_ATTEMPTS")
    assert int(response.headers["retry-after"]) > 0
    # Other emails are not affected.
    assert_error(login(client, "other@example.com", "wrong password!"), 401, "INVALID_CREDENTIALS")


def test_a_successful_sign_in_resets_the_failures(client):
    signup(client)
    for _ in range(LOGIN_FAILURES_PER_EMAIL - 1):
        login(client, password="wrong password!")
    assert login(client).status_code == 200
    for _ in range(LOGIN_FAILURES_PER_EMAIL - 1):
        assert_error(login(client, password="wrong password!"), 401, "INVALID_CREDENTIALS")


def test_repeated_wrong_invite_codes_are_slowed_down(client):
    for n in range(INVITE_FAILURES):
        assert_error(signup(client, email=f"p{n}@example.com", invite_code="0001-AAAAA-AAAAA"), 400, "INVALID_INVITE")
    assert_error(signup(client), 429, "TOO_MANY_ATTEMPTS")


def test_a_valid_invite_gives_its_attempt_back(client):
    for n in range(INVITE_FAILURES - 1):
        assert_error(signup(client, email=f"p{n}@example.com", invite_code="0001-AAAAA-AAAAA"), 400, "INVALID_INVITE")
    # One attempt left. Valid invites do not use it up.
    for n in (1, 2, 3):
        assert signup(client, n, email=f"ok{n}@example.com").status_code == 201
    assert_error(signup(client, email="last@example.com", invite_code="0001-AAAAA-AAAAA"), 400, "INVALID_INVITE")
    assert_error(signup(client, 4, email="ok4@example.com"), 429, "TOO_MANY_ATTEMPTS")


def test_attempts_are_forgotten_after_the_window():
    now = [1000.0]
    attempts = Attempts(limit=2, window=60, clock=lambda: now[0])
    attempts.begin("k")
    attempts.begin("k")
    with pytest.raises(ApiError) as raised:
        attempts.begin("k")
    assert raised.value.status == 429
    now[0] += 61
    attempts.begin("k")


def test_attempts_still_running_count_against_the_limit():
    # Review of #75: counting a failure only after the check let parallel guesses all pass.
    now = [1000.0]
    attempts = Attempts(limit=3, window=60, clock=lambda: now[0])
    marks = []
    for _ in range(3):
        marks.append(attempts.begin("k"))
        now[0] += 1
    with pytest.raises(ApiError):
        attempts.begin("k")  # three attempts are still running, none has failed yet
    attempts.succeeded("k", marks[1])
    attempts.begin("k")
    with pytest.raises(ApiError):
        attempts.begin("k")
    assert attempts.begin("other") > 0


def test_parallel_wrong_passwords_get_no_more_than_the_limit(client, monkeypatch):
    signup(client)
    client.cookies.clear()
    checked = threading.Event()

    def slow_wrong(password, password_hash):
        # Every guess is still being checked while the others arrive.
        checked.wait(0.5)
        return False

    monkeypatch.setattr(store, "password_matches", slow_wrong)
    guesses = 30
    with ThreadPoolExecutor(guesses) as pool:
        statuses = list(pool.map(lambda _: login(client, password="wrong password!").status_code, range(guesses)))
    checked.set()
    assert statuses.count(401) == LOGIN_FAILURES_PER_EMAIL
    assert statuses.count(429) == guesses - LOGIN_FAILURES_PER_EMAIL


# Sessions


def test_sign_out_ends_the_session(client):
    signup(client)
    response = client.post("/auth/logout")
    assert response.status_code == 204
    assert f"{SESSION_COOKIE}=" in response.headers["set-cookie"]
    assert_error(client.get("/api/v1/me"), 401, "UNAUTHENTICATED")


def me_id(client, response) -> str:
    """The account ID in the session cookie a response set."""
    data = URLSafeTimedSerializer(SECRET, salt="landcheck-session").loads(response.cookies[SESSION_COOKIE])
    return data["id"]


def test_the_session_cookie_holds_only_the_account_id_and_expiry(client, db):
    response = signup(client)
    data = URLSafeTimedSerializer(SECRET, salt="landcheck-session").loads(response.cookies[SESSION_COOKIE])
    assert set(data) == {"id", "exp"}
    assert data["exp"] > time.time()
    # The account's random UUID, as stored.
    assert uuid.UUID(data["id"]).version == 4
    (row,) = stored_rows(db)
    assert row["id"] == data["id"]


def test_a_tampered_session_cookie_is_refused(client):
    signup(client)
    value = client.cookies[SESSION_COOKIE]
    client.cookies.clear()
    client.cookies.set(SESSION_COOKIE, value[:-2] + ("AA" if value[-2:] != "AA" else "BB"))
    assert_error(client.get("/api/v1/me"), 401, "UNAUTHENTICATED")


@pytest.mark.parametrize(
    ("secret", "data"),
    [
        ("x" * 40, "own-id"),
        (SECRET, {"exp": int(time.time()) - 1}),
        (SECRET, {"id": "1", "exp": int(time.time()) + 3600}),
        (SECRET, {"id": 1, "exp": int(time.time()) + 3600}),
        (SECRET, {"id": True, "exp": int(time.time()) + 3600}),
        (SECRET, {"id": str(uuid.uuid4()), "exp": int(time.time()) + 3600}),
    ],
    ids=["other-secret", "expired", "id-as-text", "old-integer-id", "id-as-bool", "unknown-uuid"],
)
def test_a_forged_or_expired_session_is_refused(client, secret, data):
    own_id = me_id(client, signup(client))
    if data == "own-id":
        data = {"id": own_id, "exp": int(time.time()) + 3600}
    elif "id" not in data:
        data = {"id": own_id, **data}
    client.cookies.clear()
    client.cookies.set(SESSION_COOKIE, URLSafeTimedSerializer(secret, salt="landcheck-session").dumps(data))
    assert_error(client.get("/api/v1/me"), 401, "UNAUTHENTICATED")


def test_removing_an_account_ends_its_sessions_and_its_id_is_not_reused(client, db):
    signup(client, 1)
    old_session = client.cookies[SESSION_COOKIE]
    assert Accounts(db).remove(EMAIL)
    assert_error(client.get("/api/v1/layers"), 401, "UNAUTHENTICATED")

    # A new account must not inherit the removed account's id, or the old cookie would work.
    other = make_client(FakeGoogle(), db)
    signup(other, 2, email="new@example.com")
    client.cookies.clear()
    client.cookies.set(SESSION_COOKIE, old_session)
    assert_error(client.get("/api/v1/me"), 401, "UNAUTHENTICATED")


# Google


def test_without_a_google_client_only_passwords_are_offered(google, db):
    client = make_client(google, db, GOOGLE_CLIENT_ID="", GOOGLE_CLIENT_SECRET="", public_url="")
    assert client.get("/auth/config").json() == {"google": False}
    assert_error(client.get("/auth/google/login"), 404, "NOT_FOUND")
    assert signup(client).status_code == 201


def test_google_login_redirects_with_pkce_state_and_nonce(client):
    response = client.get("/auth/google/login")
    assert response.status_code == 302
    location = urlsplit(response.headers["location"])
    assert f"{location.scheme}://{location.netloc}{location.path}" == GOOGLE_AUTHORIZE_URL
    query = {k: v[0] for k, v in parse_qs(location.query).items()}
    assert query["client_id"] == CLIENT_ID
    assert query["redirect_uri"] == f"{PUBLIC_URL}/auth/google/callback"
    assert query["response_type"] == "code"
    assert set(query["scope"].split()) == {"openid", "email", "profile"}
    assert query["code_challenge_method"] == "S256"
    assert len(query["state"]) >= 32 and len(query["nonce"]) >= 32
    assert_cookie_flags(response, LOGIN_COOKIE, "/auth")


def test_each_google_login_gets_a_new_state(google, db):
    first = start_google(make_client(google, db), google)
    second = start_google(make_client(google, db), google)
    assert first["state"] != second["state"]
    assert first["code_challenge"] != second["code_challenge"]


def test_a_new_google_account_is_created_without_an_invite(client, google, db):
    # Google has checked the address, so a new Google account needs no invite code (#177).
    query = start_google(client, google)
    response = client.get("/auth/google/callback", params={"code": "auth-code", "state": query["state"]})
    assert outcome(response) is None
    code, verifier, redirect_uri = google.calls[0]
    assert pkce_challenge(verifier) == query["code_challenge"]
    assert redirect_uri == f"{PUBLIC_URL}/auth/google/callback"
    assert_cookie_flags(response, SESSION_COOKIE, "/")
    assert client.get("/api/v1/me").json() == {"email": "google.user@example.com", "name": "Google User"}
    assert client.get("/api/v1/layers").status_code == 200
    (row,) = stored_rows(db)
    assert row["google_sub"] == "1234567890"
    assert row["password_hash"] is None
    assert row["invite_number"] is None
    # No invite was used up.
    assert Accounts(db).used_invites() == {}


def test_a_known_google_account_signs_in_to_the_same_account(client, google, db):
    first_id = me_id(client, google_sign_in(client, google))
    client.cookies.clear()
    response = google_sign_in(client, google)
    assert outcome(response) is None
    assert_cookie_flags(response, SESSION_COOKIE, "/")
    assert me_id(client, response) == first_id
    assert len(stored_rows(db)) == 1


def test_two_google_sign_ins_racing_to_create_the_account_share_it(client, google, db, monkeypatch):
    # The other sign-in creates the account between this callback's lookups and its insert.
    Accounts(db).create(email="google.user@example.com", name="Google User", google_sub="1234567890")
    missed = {"by_google_sub": True, "by_email": True}
    for method in missed:
        real = getattr(Accounts, method)

        def miss_once(self, value, _real=real, _method=method):
            if missed[_method]:
                missed[_method] = False
                return None
            return _real(self, value)

        monkeypatch.setattr(Accounts, method, miss_once)
    response = google_sign_in(client, google)
    assert outcome(response) is None
    assert client.get("/api/v1/me").json()["email"] == "google.user@example.com"
    assert len(stored_rows(db)) == 1


def test_password_accounts_still_need_an_invite_when_google_is_on(client, google):
    google_sign_in(client, google)
    client.cookies.clear()
    assert_error(signup(client, email="new@example.com", invite_code=""), 400, "INVALID_INVITE")
    assert_error(signup(client, email="new@example.com", invite_code="0001-AAAAA-AAAAA"), 400, "INVALID_INVITE")
    assert signup(client, 1, email="new@example.com").status_code == 201


def test_the_google_invite_step_is_gone(client):
    response = client.post("/auth/google/complete", json={"invite_code": invite(1)})
    assert (response.status_code, response.json()["error"]["code"]) in {
        (404, "NOT_FOUND"),
        (405, "METHOD_NOT_ALLOWED"),
    }


def test_a_google_account_cannot_take_an_email_that_has_a_password(client, google, db):
    signup(client, email="google.user@example.com")
    client.cookies.clear()
    response = google_sign_in(client, google)
    assert outcome(response) == "email_taken"
    assert SESSION_COOKIE not in response.cookies
    (row,) = stored_rows(db)
    assert row["google_sub"] is None


def test_a_google_only_account_has_no_password(client, google):
    google_sign_in(client, google)
    client.cookies.clear()
    assert_error(login(client, "google.user@example.com", PASSWORD), 401, "INVALID_CREDENTIALS")
    assert_error(signup(client, 2, email="google.user@example.com"), 409, "ACCOUNT_EXISTS")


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
        {"email": "not-an-email"},
    ],
    ids=["audience", "issuer", "expired", "nonce", "unverified", "no-email-verified", "no-email", "bad-email"],
)
def test_an_id_token_that_fails_a_check_is_refused(client, google, db, claims):
    google.claims = claims
    response = google_sign_in(client, google)
    assert outcome(response) == "failed"
    assert SESSION_COOKIE not in response.cookies
    assert stored_rows(db) == []


def test_an_id_token_signed_by_another_key_is_refused(client, google):
    google.signing = OTHER_KEY
    assert outcome(google_sign_in(client, google)) == "failed"


@pytest.mark.parametrize("error", [SignInError("invalid_grant"), httpx.ConnectError("down")])
def test_a_failed_code_exchange_is_reported_as_failed(client, google, error):
    google.fail = error
    assert outcome(google_sign_in(client, google)) == "failed"


def test_a_callback_with_the_wrong_state_is_refused_without_calling_google(client, google):
    start_google(client, google)
    response = client.get("/auth/google/callback", params={"code": "auth-code", "state": "forged"})
    assert outcome(response) == "failed"
    assert google.calls == []


def test_a_callback_without_a_login_is_refused(client, google):
    response = client.get("/auth/google/callback", params={"code": "auth-code", "state": "anything"})
    assert outcome(response) == "failed"
    assert google.calls == []


def test_cancelling_on_google_is_reported_as_cancelled(client, google):
    query = start_google(client, google)
    response = client.get("/auth/google/callback", params={"error": "access_denied", "state": query["state"]})
    assert outcome(response) == "cancelled"
    assert google.calls == []


def test_the_login_state_works_once(client, google):
    query = start_google(client, google)
    first = client.get("/auth/google/callback", params={"code": "auth-code", "state": query["state"]})
    assert outcome(first) is None
    # The callback deletes the login cookie, so replaying the same state fails.
    assert LOGIN_COOKIE not in client.cookies
    second = client.get("/auth/google/callback", params={"code": "auth-code", "state": query["state"]})
    assert outcome(second) == "failed"


# Configuration


@pytest.mark.parametrize(
    ("overrides", "variable"),
    [
        ({"session_secret": "too-short"}, "LANDCHECK_SESSION_SECRET"),
        ({"invite_seed": "too-short"}, "LANDCHECK_INVITE_SEED"),
        ({"invite_seed": SECRET}, "must differ"),
        ({"accounts_db": None}, "LANDCHECK_ACCOUNTS_DB"),
        ({"GOOGLE_CLIENT_ID": ""}, "GOOGLE_CLIENT_ID"),
        ({"GOOGLE_CLIENT_SECRET": ""}, "GOOGLE_CLIENT_SECRET"),
        ({"public_url": ""}, "LANDCHECK_PUBLIC_URL"),
        ({"public_url": "http://landcheck.example.com"}, "LANDCHECK_PUBLIC_URL"),
        ({"public_url": "https://landcheck.example.com/app"}, "LANDCHECK_PUBLIC_URL"),
    ],
)
def test_sign_in_refuses_to_start_without_its_settings(db, overrides, variable):
    with pytest.raises(AuthConfigError, match=variable) as raised:
        create_app(settings(db, **overrides), google=FakeGoogle())
    # The message names the variable, never a secret value.
    for value in ("test-client-secret", SECRET, SEED):
        assert value not in str(raised.value)


def test_the_accounts_file_must_be_in_a_folder_that_exists(tmp_path):
    with pytest.raises(AuthConfigError, match="LANDCHECK_ACCOUNTS_DB"):
        create_app(settings(tmp_path / "missing" / "accounts.sqlite3"), google=FakeGoogle())


def test_sign_in_refuses_to_start_without_the_accounts_file(tmp_path):
    # A missing file usually means the volume is not mounted. The app must not start with an
    # empty store, where every used invite code would work again.
    path = tmp_path / "accounts.sqlite3"
    with pytest.raises(AuthConfigError, match="accounts init"):
        create_app(settings(path), google=FakeGoogle())
    assert not path.exists()


def test_sign_in_refuses_to_start_with_an_accounts_file_of_another_schema(tmp_path):
    path = tmp_path / "accounts.sqlite3"
    old = sqlite3.connect(path)
    old.execute("CREATE TABLE accounts (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT)")
    old.commit()
    old.close()
    with pytest.raises(AuthConfigError, match="schema version"):
        create_app(settings(path), google=FakeGoogle())


def test_sign_in_upgrades_a_schema_1_accounts_file_and_keeps_its_accounts(google, tmp_path):
    # The live file before #177: every account had an invite number.
    path = tmp_path / "accounts.sqlite3"
    old = sqlite3.connect(path)
    with old:
        old.executescript(
            """
            CREATE TABLE accounts (
                id TEXT PRIMARY KEY NOT NULL CHECK (length(id) = 36),
                email TEXT NOT NULL UNIQUE COLLATE NOCASE,
                name TEXT NOT NULL,
                password_hash TEXT,
                google_sub TEXT UNIQUE,
                invite_number INTEGER NOT NULL UNIQUE,
                created_at TEXT NOT NULL,
                last_login_at TEXT,
                CHECK (password_hash IS NOT NULL OR google_sub IS NOT NULL)
            );
            """
        )
        old.execute(
            "INSERT INTO accounts VALUES (?, ?, ?, ?, NULL, 3, '2026-12-01T10:00:00+00:00', NULL)",
            (str(uuid.uuid4()), EMAIL, "Test Analyst", store.hash_password(PASSWORD)),
        )
        old.execute("PRAGMA user_version = 1")
    old.close()

    client = make_client(google, path)
    assert login(client).status_code == 200
    client.cookies.clear()
    assert outcome(google_sign_in(client, google)) is None
    assert client.get("/api/v1/me").json()["email"] == "google.user@example.com"
    assert Accounts(path).used_invites() == {3: EMAIL}
    assert len(list(tmp_path.glob("accounts.sqlite3.schema1-*.bak"))) == 1
    # Invite 3 stays used for password sign-up.
    assert_error(signup(client, 3, email="new@example.com"), 400, "INVALID_INVITE")


def test_localhost_may_use_http(google, db):
    client = make_client(google, db, public_url="http://127.0.0.1:3000")
    query = start_google(client, google)
    assert query["redirect_uri"] == "http://127.0.0.1:3000/auth/google/callback"


# The real Google client, with Google's token endpoint mocked


def test_google_exchanges_the_code_with_the_verifier():
    seen = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["url"] = str(request.url)
        seen["form"] = parse_qs(request.content.decode())
        return httpx.Response(200, json={"id_token": "header.payload.signature"})

    google = Google(CLIENT_ID, "test-client-secret", http=httpx.Client(transport=httpx.MockTransport(handler)))
    redirect = f"{PUBLIC_URL}/auth/google/callback"
    token = google.exchange_code("auth-code", "the-verifier", redirect)
    assert token == "header.payload.signature"
    assert seen["url"] == GOOGLE_TOKEN_URL
    form = {k: v[0] for k, v in seen["form"].items()}
    assert form == {
        "grant_type": "authorization_code",
        "code": "auth-code",
        "code_verifier": "the-verifier",
        "redirect_uri": redirect,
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
        google.exchange_code("auth-code", "the-verifier", f"{PUBLIC_URL}/auth/google/callback")


def test_sign_in_libraries_are_not_needed_with_sign_in_off(tmp_path):
    # Review of #75: an install without the sign-in libraries must still serve the demo.
    code = """
import sys
for name in ("bcrypt", "jwt", "itsdangerous"):
    sys.modules[name] = None  # importing it now fails
from fastapi.testclient import TestClient
from landcheck.api.config import Settings
from landcheck.api.main import create_app
app = create_app(Settings(_env_file=None, dataset_dir=None, cors_origins="", auth="off"))
client = TestClient(app)
assert client.get("/health").status_code == 200
assert client.get("/api/v1/layers").status_code == 200
assert client.get("/api/v1/me").status_code == 404
assert "landcheck.api.auth" not in sys.modules
"""
    # The whole environment, so Windows keeps SYSTEMROOT (Bianca, #106), with sign-in off.
    env = {**os.environ, "LANDCHECK_AUTH": "off"}
    result = subprocess.run([sys.executable, "-c", code], capture_output=True, text=True, env=env, cwd=tmp_path)
    assert result.returncode == 0, result.stderr


def test_install_auth_refuses_to_run_with_sign_in_off(db):
    from landcheck.api.auth import install_auth

    with pytest.raises(AuthConfigError):
        install_auth(FastAPI(), settings(db, auth="off"))
