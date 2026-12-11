"""Rate limits for the routes that cost more than a normal request (PRD 12.12, issue #108).

Each policy has sliding windows per client and overall. A request takes one slot in every window
of its policy before its work starts, under one lock, so parallel requests cannot all pass the
check before any of them is counted. When any window is full, the request gets 429
TOO_MANY_REQUESTS with Retry-After and takes nothing.

The overall windows protect what one deployment can afford: the OpenCage quota and the CPU that
draws rasters. They hold whoever the client is. The per-client windows keep one client from using
up the overall ones alone.

Counts live in memory, like the sign-in attempt counts (PRD 12.8). The API runs one worker
(landcheck/api/__main__.py), so all requests share them. A restart forgets them.
"""

from __future__ import annotations

import math
import threading
import time
from collections import deque
from collections.abc import Callable
from dataclasses import dataclass

from fastapi import Request

from landcheck.api.errors import ApiError

# Tracked clients are swept for stale entries every this many requests, so the table cannot grow
# without bound while clients come and go.
SWEEP_EVERY = 1000
MAX_CLIENT_KEY = 100


@dataclass(frozen=True)
class Window:
    """At most `count` requests in any `seconds`."""

    count: int
    seconds: float


@dataclass(frozen=True)
class Policy:
    name: str
    # Says what is limited. The API returns it as the error message.
    message: str
    per_client: tuple[Window, ...]
    overall: tuple[Window, ...]


MINUTE = 60.0
DAY = 24 * 60 * 60.0

# The PDF map image (PRD 12.10): up to 4096 x 4096 px per request. A report needs one image per
# layer shown.
RASTER_IMAGE = Policy(
    name="raster_image",
    message="Too many map images were requested. Wait a moment and try again.",
    per_client=(Window(30, MINUTE),),
    overall=(Window(120, MINUTE),),
)

# Raster tiles for the live map (PRD 12.11). Browsers cache a tile for 5 minutes, and a pan
# or zoom asks for a few dozen new ones, so these limits are far above one analyst's use.
RASTER_TILES = Policy(
    name="raster_tiles",
    message="Too many map tiles were requested. Wait a moment and try again.",
    per_client=(Window(1200, MINUTE),),
    overall=(Window(6000, MINUTE),),
)

# Address search (#106). Every call spends OpenCage quota. The free trial allows 2,500 requests a
# day and 1 a second (https://opencagedata.com/pricing, checked December 6), so the overall
# windows stay below both. A paid plan needs new numbers here (D-14).
GEOCODE = Policy(
    name="geocode",
    message="Too many address searches. Wait a moment and try again.",
    per_client=(Window(10, MINUTE), Window(200, DAY)),
    overall=(Window(1, 1.0), Window(2000, DAY)),
)


def client_key(request: Request) -> str:
    """Who is asking. Behind the proxy, the last X-Forwarded-For entry is the address the proxy
    saw. A client can only add entries before it, so it cannot choose this one. Without the
    header, the socket address."""
    forwarded = request.headers.get("x-forwarded-for", "")
    entries = [e.strip() for e in forwarded.split(",") if e.strip()]
    if entries:
        return entries[-1][:MAX_CLIENT_KEY]
    if request.client is not None and request.client.host:
        return request.client.host[:MAX_CLIENT_KEY]
    return "unknown"


class Limiter:
    def __init__(self, clock: Callable[[], float] = time.monotonic) -> None:
        self._clock = clock
        self._lock = threading.Lock()
        # (policy name, client or "", window index) -> the window and the times of its requests
        self._hits: dict[tuple[str, str, int], tuple[Window, deque[float]]] = {}
        self._requests = 0

    def _recent(self, key: tuple[str, str, int], window: Window, now: float) -> deque[float]:
        _, hits = self._hits.setdefault(key, (window, deque()))
        while hits and hits[0] <= now - window.seconds:
            hits.popleft()
        return hits

    def take(self, policy: Policy, client: str) -> None:
        """Counts one request, or raises 429 when a window of the policy is full."""
        with self._lock:
            now = self._clock()
            self._requests += 1
            if self._requests % SWEEP_EVERY == 0:
                self._sweep(now)
            slots = [
                (self._recent((policy.name, client, i), w, now), w)
                for i, w in enumerate(policy.per_client)
            ] + [
                (self._recent((policy.name, "", i), w, now), w)
                for i, w in enumerate(policy.overall)
            ]
            full = [(hits, w) for hits, w in slots if len(hits) >= w.count]
            if full:
                # When the first of the full windows has room again.
                wait = max(hits[0] + w.seconds - now for hits, w in full)
                raise ApiError(
                    429,
                    "TOO_MANY_REQUESTS",
                    policy.message,
                    {"limit": policy.name},
                    headers={"Retry-After": str(max(1, math.ceil(wait)))},
                )
            for hits, _ in slots:
                hits.append(now)

    def _sweep(self, now: float) -> None:
        # Forget the windows whose requests have all expired, e.g. of clients that left.
        stale = [
            key
            for key, (window, hits) in self._hits.items()
            if not hits or hits[-1] <= now - window.seconds
        ]
        for key in stale:
            del self._hits[key]

    def tracked(self) -> int:
        with self._lock:
            return len(self._hits)


def rate_limited(limiter: Limiter, policy: Policy) -> Callable[[Request], None]:
    """A route dependency. List it after signed_in, so a request without a session gets 401 and
    takes no slot."""

    def take_slot(request: Request) -> None:
        limiter.take(policy, client_key(request))

    return take_slot
