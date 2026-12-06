"""Address search (issue #70, PRD decision D-14) against the bundled sample fixture.

The geocoder is replaced by a stand-in, so these tests never call OpenCage.
"""

import io
import json
import logging
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs, urlparse

import pytest
from fastapi.testclient import TestClient

from landcheck.api import geocode as geocode_module
from landcheck.api.config import Settings
from landcheck.api.geocode import GeocoderUnavailable, OpenCageGeocoder, Place, places
from landcheck.api.main import ACCESS_LOG_FILTER, create_app

ADDRESS = "Strada Principala 12, Pechea"
INSIDE = Place(lng=27.77, lat=45.62, label="Strada Principală 12, Pechea, România")
OUTSIDE = Place(lng=21.23, lat=45.75, label="Timișoara, România")  # outside the pilot


def make_client(geocoder) -> TestClient:
    return TestClient(create_app(Settings(dataset_dir=None, cors_origins=""), geocoder=geocoder))


def answers(*found: Place):
    def geocoder(query: str) -> list[Place]:
        return list(found)

    return geocoder


def unavailable(query: str) -> list[Place]:
    raise GeocoderUnavailable


def search(client: TestClient, q=ADDRESS):
    return client.post("/api/v1/geocode", json={"q": q})


def assert_error(response, status: int, code: str) -> dict:
    assert response.status_code == status
    body = response.json()
    assert set(body) == {"error"}
    assert body["error"]["code"] == code
    assert body["error"]["details"] == {}
    return body["error"]


def test_address_inside_the_pilot_returns_the_point():
    response = search(make_client(answers(INSIDE)))
    assert response.status_code == 200
    assert response.json() == {
        "lng": INSIDE.lng,
        "lat": INSIDE.lat,
        "label": INSIDE.label,
        "in_pilot": True,
    }


def test_address_outside_the_pilot_says_so():
    response = search(make_client(answers(OUTSIDE)))
    assert response.status_code == 200
    assert response.json()["in_pilot"] is False


def test_the_first_match_inside_the_data_wins_over_a_better_ranked_one_outside():
    # "Strada Combinatului, Galați" first matched a street of that name in Movileni (#70).
    response = search(make_client(answers(OUTSIDE, INSIDE)))
    assert response.json() == {
        "lng": INSIDE.lng,
        "lat": INSIDE.lat,
        "label": INSIDE.label,
        "in_pilot": True,
    }


def test_when_no_match_is_inside_the_best_one_is_shown_as_outside():
    other = Place(lng=26.10, lat=44.43, label="București, România")
    response = search(make_client(answers(OUTSIDE, other)))
    assert response.json()["label"] == OUTSIDE.label
    assert response.json()["in_pilot"] is False


def test_unknown_address_is_404():
    assert_error(search(make_client(answers())), 404, "ADDRESS_NOT_FOUND")


def test_unreachable_geocoder_is_503_and_the_rest_of_the_api_works():
    client = make_client(unavailable)
    assert_error(search(client), 503, "GEOCODER_UNAVAILABLE")
    assert client.get("/health").status_code == 200
    assert client.get("/api/v1/layers").status_code == 200


def test_without_a_key_search_is_unavailable_and_the_app_starts():
    client = TestClient(create_app(Settings(dataset_dir=None, cors_origins="", geocoder_key="")))
    assert_error(search(client), 503, "GEOCODER_UNAVAILABLE")
    assert client.get("/health").status_code == 200


def test_the_query_is_trimmed_before_it_is_sent():
    seen = []

    def geocoder(query: str) -> list[Place]:
        seen.append(query)
        return [INSIDE]

    search(make_client(geocoder), q=f"   {ADDRESS}  ")
    assert seen == [ADDRESS]


@pytest.mark.parametrize(
    "body",
    [
        {},
        {"q": ""},
        {"q": "  ab  "},
        {"q": "x" * 201},
        {"q": 12},
        {"q": ADDRESS, "extra": 1},
        [ADDRESS],
    ],
)
def test_invalid_body_is_400_and_never_reaches_the_geocoder(body):
    called = []
    client = make_client(lambda q: called.append(q) or [])
    response = client.post("/api/v1/geocode", json=body)
    error = assert_error(response, 400, "INVALID_ADDRESS")
    assert called == []
    assert ADDRESS not in json.dumps(error)


def test_body_that_is_not_json_is_400():
    client = make_client(answers(INSIDE))
    response = client.post(
        "/api/v1/geocode", content=b"not json", headers={"Content-Type": "application/json"}
    )
    assert_error(response, 400, "INVALID_ADDRESS")


def test_get_is_not_allowed_so_the_address_never_goes_in_the_url():
    response = make_client(answers(INSIDE)).get("/api/v1/geocode", params={"q": ADDRESS})
    assert response.status_code == 405


@pytest.mark.parametrize("geocoder", [answers(INSIDE), answers(OUTSIDE), answers(), unavailable])
def test_the_address_is_never_logged(geocoder, caplog):
    caplog.set_level(logging.DEBUG)
    search(make_client(geocoder))
    assert ADDRESS not in caplog.text
    assert "Pechea" not in caplog.text


def test_unavailable_dataset_is_503(tmp_path):
    client = TestClient(
        create_app(Settings(dataset_dir=tmp_path / "missing", cors_origins=""), answers(INSIDE))
    )
    assert_error(search(client), 503, "DATASET_UNAVAILABLE")


# The OpenCage client itself, with urlopen replaced.


class FakeResponse(io.BytesIO):
    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False


def opencage_body(*places: Place) -> dict:
    return {
        "results": [
            {"geometry": {"lng": p.lng, "lat": p.lat}, "formatted": p.label} for p in places
        ]
    }


def test_opencage_sends_no_record_and_limits_to_romania(monkeypatch):
    seen = {}

    def fake_urlopen(request, timeout):
        seen["url"] = request.full_url
        seen["timeout"] = timeout
        seen["agent"] = request.get_header("User-agent")
        return FakeResponse(json.dumps(opencage_body(OUTSIDE, INSIDE)).encode())

    monkeypatch.setattr(geocode_module, "urlopen", fake_urlopen)
    found = OpenCageGeocoder("test-key")(ADDRESS)

    assert found == [OUTSIDE, INSIDE]
    params = parse_qs(urlparse(seen["url"]).query)
    assert params["q"] == [ADDRESS]
    assert params["no_record"] == ["1"]
    assert params["countrycode"] == ["ro"]
    assert params["limit"] == [str(geocode_module.RESULTS_LIMIT)]
    assert seen["timeout"] == geocode_module.TIMEOUT_S
    assert "LandCheck" in seen["agent"]


def test_opencage_without_a_key_does_not_call_out(monkeypatch):
    monkeypatch.setattr(geocode_module, "urlopen", lambda *a, **k: pytest.fail("called out"))
    with pytest.raises(GeocoderUnavailable):
        OpenCageGeocoder("")(ADDRESS)


def test_opencage_with_no_results_is_not_found(monkeypatch):
    monkeypatch.setattr(
        geocode_module, "urlopen", lambda *a, **k: FakeResponse(b'{"results": []}')
    )
    assert OpenCageGeocoder("test-key")(ADDRESS) == []


@pytest.mark.parametrize("status", [400, 401, 402, 403, 429, 503])
def test_opencage_http_errors(monkeypatch, caplog, status):
    def fake_urlopen(request, timeout):
        raise HTTPError(request.full_url, status, "error", {}, None)

    monkeypatch.setattr(geocode_module, "urlopen", fake_urlopen)
    caplog.set_level(logging.DEBUG)
    # 400 means OpenCage could not read the query. Key, quota, rate limit and outages are failures.
    if status == 400:
        assert OpenCageGeocoder("test-key")(ADDRESS) == []
    else:
        with pytest.raises(GeocoderUnavailable):
            OpenCageGeocoder("test-key")(ADDRESS)
    assert "Pechea" not in caplog.text
    assert "test-key" not in caplog.text


@pytest.mark.parametrize("error", [URLError("no route"), TimeoutError(), ValueError("bad json")])
def test_opencage_network_failures_are_unavailable(monkeypatch, caplog, error):
    def fake_urlopen(request, timeout):
        raise error

    monkeypatch.setattr(geocode_module, "urlopen", fake_urlopen)
    caplog.set_level(logging.DEBUG)
    with pytest.raises(GeocoderUnavailable):
        OpenCageGeocoder("test-key")(ADDRESS)
    assert "Pechea" not in caplog.text
    assert "test-key" not in caplog.text


@pytest.mark.parametrize(
    "body",
    [
        {},
        [],
        {"results": None},
        {"results": [{}]},
        {"results": ["x"]},
        {"results": [{"geometry": {"lng": "x", "lat": 1}}]},
    ],
)
def test_malformed_answers_are_not_found(body):
    assert places(body) == []


def test_a_malformed_result_is_skipped_and_the_others_kept():
    body = opencage_body(INSIDE)
    body["results"].insert(0, {"geometry": None})
    assert places(body) == [INSIDE]

def test_access_log_lines_lose_their_query_string():
    # The bbox of a clicked or searched point is its location, so it stays out of the log too.
    create_app(Settings(dataset_dir=None, cors_origins=""), answers(INSIDE))
    access_log = logging.getLogger("uvicorn.access")
    assert ACCESS_LOG_FILTER in access_log.filters
    record = logging.LogRecord(
        "uvicorn.access",
        logging.INFO,
        __file__,
        1,
        '%s - "%s %s HTTP/%s" %d',
        ("127.0.0.1:1", "GET", "/api/v1/zones?bbox=27.786,45.647,27.787,45.648", "1.1", 200),
        None,
    )
    assert ACCESS_LOG_FILTER.filter(record) is True
    assert "bbox" not in record.getMessage()
    assert record.getMessage() == '127.0.0.1:1 - "GET /api/v1/zones HTTP/1.1" 200'

def test_address_search_has_the_rate_limit_of_issue_108():
    # The overall window allows one search a second (PRD 12.12), so the second quick one is 429.
    client = make_client(answers(INSIDE))
    assert search(client).status_code == 200
    response = search(client)
    assert response.status_code == 429
    error = response.json()["error"]
    assert error["code"] == "TOO_MANY_REQUESTS"
    assert error["details"] == {"limit": "geocode"}
    assert int(response.headers["Retry-After"]) >= 1