"""Rate limits for the costly routes (PRD 12.12, issue #108)."""

import threading
from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient
from starlette.requests import Request

from landcheck.api import limits, main
from landcheck.api.config import REPO_ROOT, Settings
from landcheck.api.errors import ApiError
from landcheck.api.limits import (
    GEOCODE,
    SWEEP_EVERY,
    Limiter,
    Policy,
    Window,
    client_key,
)
from landcheck.api.main import create_app

S1 = REPO_ROOT / "datasets" / "pechea-s1-flood" / "v3"
S1_LAYER = "flood_s1_pechea_20240914"
IMAGE = f"/api/v1/layers/{S1_LAYER}/raster.png?bbox=27.80,45.60,27.81,45.61&width=16&height=16"
TILE = f"/api/v1/tiles/{S1_LAYER}/12/2364/1456.png"

TWO_PER_CLIENT = Policy(
    name="test",
    message="Too many test requests.",
    per_client=(Window(2, 60),),
    overall=(Window(3, 60),),
)


class Clock:
    def __init__(self) -> None:
        self.now = 1000.0

    def __call__(self) -> float:
        return self.now


def request_from(host: str | None = "10.0.0.9", forwarded: str | None = None) -> Request:
    headers = [(b"x-forwarded-for", forwarded.encode())] if forwarded is not None else []
    scope = {"type": "http", "headers": headers, "client": (host, 5000) if host else None}
    return Request(scope)


def refused(limiter: Limiter, policy: Policy, client: str) -> ApiError:
    with pytest.raises(ApiError) as raised:
        limiter.take(policy, client)
    return raised.value


# Who the client is


def test_the_client_is_the_address_the_proxy_added_last():
    assert client_key(request_from(forwarded="203.0.113.7")) == "203.0.113.7"
    # A client can send its own header, but the proxy appends the address it saw.
    assert client_key(request_from(forwarded="1.2.3.4, 5.6.7.8, 203.0.113.7")) == "203.0.113.7"
    assert client_key(request_from(forwarded=" 203.0.113.7 , ")) == "203.0.113.7"


def test_without_a_proxy_the_client_is_the_socket_address():
    assert client_key(request_from("10.0.0.9")) == "10.0.0.9"
    assert client_key(request_from("10.0.0.9", forwarded="")) == "10.0.0.9"
    assert client_key(request_from(None)) == "unknown"


def test_a_long_header_cannot_make_a_long_key():
    assert len(client_key(request_from(forwarded="x" * 10_000))) == limits.MAX_CLIENT_KEY


# The windows


def test_a_client_gets_its_share_and_then_429_with_retry_after():
    clock = Clock()
    limiter = Limiter(clock)
    limiter.take(TWO_PER_CLIENT, "a")
    clock.now += 10
    limiter.take(TWO_PER_CLIENT, "a")
    error = refused(limiter, TWO_PER_CLIENT, "a")
    assert (error.status, error.code, error.message) == (429, "TOO_MANY_REQUESTS", "Too many test requests.")
    assert error.details == {"limit": "test"}
    # The first request leaves the window 60 s after it was made, 50 s from now.
    assert error.headers == {"Retry-After": "50"}
    # Another client still has room.
    limiter.take(TWO_PER_CLIENT, "b")


def test_the_overall_window_holds_whoever_asks():
    limiter = Limiter(Clock())
    for client in ("a", "b", "c"):
        limiter.take(TWO_PER_CLIENT, client)
    assert refused(limiter, TWO_PER_CLIENT, "d").status == 429


def test_slots_come_back_when_the_window_moves_on():
    clock = Clock()
    limiter = Limiter(clock)
    limiter.take(TWO_PER_CLIENT, "a")
    limiter.take(TWO_PER_CLIENT, "a")
    refused(limiter, TWO_PER_CLIENT, "a")
    clock.now += 60
    limiter.take(TWO_PER_CLIENT, "a")


def test_a_refused_request_takes_no_slot():
    clock = Clock()
    limiter = Limiter(clock)
    limiter.take(TWO_PER_CLIENT, "a")
    limiter.take(TWO_PER_CLIENT, "a")
    for _ in range(5):
        refused(limiter, TWO_PER_CLIENT, "a")
    # Only the two that passed count towards the overall window: one more fits.
    limiter.take(TWO_PER_CLIENT, "b")
    refused(limiter, TWO_PER_CLIENT, "c")


def test_policies_do_not_share_windows():
    limiter = Limiter(Clock())
    other = Policy("other", "Too many.", per_client=(Window(1, 60),), overall=(Window(1, 60),))
    limiter.take(other, "a")
    limiter.take(TWO_PER_CLIENT, "a")


def test_address_search_stays_under_the_opencage_free_trial():
    # 2,500 requests a day and 1 a second (https://opencagedata.com/pricing, December 6).
    day = [w for w in GEOCODE.overall if w.seconds == limits.DAY]
    second = [w for w in GEOCODE.overall if w.seconds == 1.0]
    assert day and day[0].count < 2500
    assert second and second[0].count <= 1
    clock = Clock()
    limiter = Limiter(clock)
    limiter.take(GEOCODE, "a")
    error = refused(limiter, GEOCODE, "b")
    assert error.headers == {"Retry-After": "1"}
    clock.now += 1
    limiter.take(GEOCODE, "b")


def test_parallel_requests_cannot_slip_past_a_full_window():
    limiter = Limiter()
    policy = Policy("p", "Too many.", per_client=(Window(5, 60),), overall=(Window(1000, 60),))
    start = threading.Barrier(40)

    def one(_: int) -> bool:
        start.wait()
        try:
            limiter.take(policy, "a")
        except ApiError:
            return False
        return True

    with ThreadPoolExecutor(40) as pool:
        passed = list(pool.map(one, range(40)))
    assert passed.count(True) == 5


def test_clients_that_left_are_forgotten():
    clock = Clock()
    limiter = Limiter(clock)
    policy = Policy("p", "Too many.", per_client=(Window(5, 60),), overall=(Window(10**6, 60),))
    for n in range(SWEEP_EVERY - 1):
        limiter.take(policy, f"client-{n}")
    assert limiter.tracked() == SWEEP_EVERY  # every client, plus the overall window
    clock.now += 61
    limiter.take(policy, "late")  # the sweep runs on this request
    assert limiter.tracked() == 2


# The routes


@pytest.fixture
def client(monkeypatch) -> TestClient:
    monkeypatch.setattr(main, "RASTER_IMAGE", TWO_PER_CLIENT)
    monkeypatch.setattr(main, "RASTER_TILES", TWO_PER_CLIENT)
    return TestClient(create_app(Settings(_env_file=None, dataset_dir=S1, cors_origins="")))


@pytest.mark.parametrize("path", [IMAGE, TILE])
def test_the_raster_routes_are_limited_per_client(client, path):
    assert client.get(path).status_code == 200
    assert client.get(path).status_code == 200
    response = client.get(path)
    assert response.status_code == 429
    assert response.json()["error"]["code"] == "TOO_MANY_REQUESTS"
    assert int(response.headers["retry-after"]) >= 1
    # Another client behind the proxy is counted on its own, until the overall window is full.
    other = {"X-Forwarded-For": "203.0.113.50"}
    assert client.get(path, headers=other).status_code == 200
    assert client.get(path, headers=other).status_code == 429


def test_the_cheap_routes_are_not_limited(client):
    for _ in range(10):
        assert client.get("/api/v1/layers").status_code == 200
        assert client.get(f"/api/v1/tiles/{S1_LAYER}/12/2364/1456.mvt").status_code == 200


def test_a_request_without_a_session_takes_no_slot(monkeypatch, tmp_path):
    from tests.test_auth import FakeGoogle, make_client, signup

    from landcheck.api.accounts import create_database

    one = Policy("one", "Too many.", per_client=(Window(1, 60),), overall=(Window(1, 60),))
    monkeypatch.setattr(main, "RASTER_IMAGE", one)
    db = tmp_path / "accounts.sqlite3"
    create_database(db)
    client = make_client(FakeGoogle(), db, dataset_dir=S1)
    for _ in range(3):
        assert client.get(IMAGE).status_code == 401
    assert signup(client).status_code == 201
    assert client.get(IMAGE).status_code == 200
    assert client.get(IMAGE).status_code == 429
