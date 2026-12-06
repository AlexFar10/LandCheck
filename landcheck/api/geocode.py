"""Address search: turns a typed address into a point (issue #70, PRD decision D-14).

The provider is the OpenCage Geocoding API. Every request sends no_record=1, so OpenCage does not
store the query text (https://opencagedata.com/gdpr). Land Check never logs or stores a searched
address either: nothing in this module logs the query or the request URL, which holds the query
and the key.
"""

import json
import logging
from dataclasses import dataclass
from typing import Any, Protocol
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

log = logging.getLogger(__name__)

OPENCAGE_URL = "https://api.opencagedata.com/geocode/v1/json"
# Long enough for a slow answer, short enough that a dead geocoder does not hang the search box.
TIMEOUT_S = 5.0
# The pilot is in Romania, so only Romanian results are useful.
COUNTRY_CODE = "ro"
USER_AGENT = "LandCheck (https://github.com/AlexFar10/LandCheck)"
# Several candidates, because a name like "Strada Combinatului, Galați" can match a street of the
# same name elsewhere in the county first. The API keeps the first one inside the data (main.py).
RESULTS_LIMIT = 5
# OpenCage answers 400 when it cannot read the query, which for us means "not found".
NOT_FOUND_STATUSES = {400}


@dataclass(frozen=True)
class Place:
    lng: float
    lat: float
    # The address as the geocoder understood it, so the user can check it found the right place.
    label: str


class GeocoderUnavailable(Exception):
    """No key, no network, a timeout, a quota or rate limit, or any other failure."""


class Geocoder(Protocol):
    def __call__(self, query: str) -> list[Place]:
        """The matches, best first. Empty when the address is not found."""
        ...


class OpenCageGeocoder:
    def __init__(self, key: str, url: str = OPENCAGE_URL, timeout: float = TIMEOUT_S) -> None:
        self._key = key
        self._url = url
        self._timeout = timeout

    @property
    def configured(self) -> bool:
        return bool(self._key)

    def __call__(self, query: str) -> list[Place]:
        if not self._key:
            raise GeocoderUnavailable
        params = {
            "q": query,
            "key": self._key,
            "no_record": 1,
            "countrycode": COUNTRY_CODE,
            "limit": RESULTS_LIMIT,
            "no_annotations": 1,
        }
        request = Request(
            f"{self._url}?{urlencode(params)}",
            headers={"Accept": "application/json", "User-Agent": USER_AGENT},
        )
        try:
            with urlopen(request, timeout=self._timeout) as response:
                body = json.load(response)
        except HTTPError as exc:
            if exc.code in NOT_FOUND_STATUSES:
                return []
            # The status only (402 quota, 403 key, 429 rate limit), never the URL or the query.
            log.warning("Geocoder answered HTTP %s", exc.code)
            raise GeocoderUnavailable from None
        except Exception as exc:
            # Timeout, DNS, refused connection or a body that is not JSON. Only the type is logged:
            # the message of some errors would contain the URL.
            log.warning("Geocoder unreachable (%s)", type(exc).__name__)
            raise GeocoderUnavailable from None
        return places(body)


def places(body: Any) -> list[Place]:
    """The results of an OpenCage answer in their order. Malformed results are left out."""
    results = body.get("results") if isinstance(body, dict) else None
    found = []
    for result in results if isinstance(results, list) else []:
        try:
            lng = float(result["geometry"]["lng"])
            lat = float(result["geometry"]["lat"])
            label = str(result.get("formatted") or "")
        except (KeyError, TypeError, ValueError, AttributeError):
            continue
        found.append(Place(lng=lng, lat=lat, label=label))
    return found
