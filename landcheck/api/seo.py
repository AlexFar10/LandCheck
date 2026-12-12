"""What search engines and link previews see (#180).

The repository never names the site's address. `web/index.html` carries the title, the
description and the preview text, and the server adds the parts that need the address, from
LANDCHECK_PUBLIC_URL:

- the canonical link, `og:url`, `og:image` and `WebSite` structured data on the page;
- the `Sitemap:` line of /robots.txt;
- /sitemap.xml.

Without LANDCHECK_PUBLIC_URL the page is served as built, /robots.txt names no sitemap, and
/sitemap.xml answers 404. All of it is public with sign-in on: it says nothing about the data.
"""

from __future__ import annotations

import html
import json
import re
from pathlib import Path
from urllib.parse import urlsplit

from fastapi import FastAPI
from fastapi.responses import HTMLResponse, PlainTextResponse, Response

SITE_NAME = "Land Check"
PREVIEW_IMAGE = "og-image.png"
# Crawlers stay out of the data, the sign-in routes and the API itself. The data needs a session
# anyway, and following /auth/google/login would start a sign-in.
PRIVATE_PATHS = ("/api/", "/auth/", "/docs", "/redoc", "/openapi.json", "/health")
# The public pages, in sitemap order, and the file in web/dist that each one serves.
PAGES = (("/", "index.html"), ("/privacy.html", "privacy.html"), ("/terms.html", "terms.html"))
# The page must be fetched again after a deploy, so a new build's tags are seen at once.
PAGE_CACHE_CONTROL = "no-cache"
# Letters, digits, dots and dashes: an internationalised name is written in its xn-- form.
HOST_NAME = re.compile(r"[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?")


class SeoConfigError(ValueError):
    """LANDCHECK_PUBLIC_URL is set but is not a site address."""


def site_address(public_url: str) -> str | None:
    """The site's address without a trailing slash, or None when LANDCHECK_PUBLIC_URL is unset.

    A set but wrong value stops the app, so a typo never reaches the canonical link.
    """
    if not public_url:
        return None
    url = urlsplit(public_url)
    try:
        port = url.port
    except ValueError:  # a port that is not a number
        url, port = urlsplit(""), None
    local = url.hostname in ("localhost", "127.0.0.1")
    if (
        not url.hostname
        or not HOST_NAME.fullmatch(url.hostname)
        or url.username is not None
        or url.path not in ("", "/")
        or url.query
        or url.fragment
    ):
        raise SeoConfigError(
            "LANDCHECK_PUBLIC_URL must be the site's address, like https://landcheck.example.com."
        )
    if url.scheme != "https" and not (url.scheme == "http" and local):
        raise SeoConfigError("LANDCHECK_PUBLIC_URL must use https, except for localhost.")
    return f"{url.scheme}://{url.hostname}" + (f":{port}" if port is not None else "")


def head_tags(address: str) -> str:
    """The tags that need the site's address, for the end of the page's <head>."""
    home = html.escape(f"{address}/", quote=True)
    image = html.escape(f"{address}/{PREVIEW_IMAGE}", quote=True)
    website = {
        "@context": "https://schema.org",
        "@type": "WebSite",
        "name": SITE_NAME,
        "url": f"{address}/",
    }
    # "<" escaped, so no value can close the script element.
    data = json.dumps(website, ensure_ascii=False).replace("<", "\\u003c")
    return (
        f'    <link rel="canonical" href="{home}" />\n'
        f'    <meta property="og:url" content="{home}" />\n'
        f'    <meta property="og:image" content="{image}" />\n'
        f'    <script type="application/ld+json">{data}</script>\n'
    )


def with_head_tags(page: str, address: str) -> str:
    """`page` with the address tags added just before its </head>."""
    if page.count("</head>") != 1:
        raise SeoConfigError("web/dist/index.html must have exactly one </head>.")
    end = page.index("</head>")
    line_start = page.rfind("\n", 0, end) + 1
    if page[line_start:end].strip():
        # </head> shares its line with other markup: start the tags on a line of their own.
        return page[:end] + "\n" + head_tags(address) + page[end:]
    return page[:line_start] + head_tags(address) + page[line_start:]


def robots_txt(address: str | None) -> str:
    lines = ["User-agent: *", *(f"Disallow: {path}" for path in PRIVATE_PATHS)]
    if address is not None:
        lines += ["", f"Sitemap: {address}/sitemap.xml"]
    return "\n".join(lines) + "\n"


def sitemap_xml(address: str, web_dist: Path) -> str:
    """The public pages that this build has."""
    urls = [
        f"  <url><loc>{html.escape(address + path)}</loc></url>"
        for path, file in PAGES
        if (web_dist / file).is_file()
    ]
    return "\n".join(
        [
            '<?xml version="1.0" encoding="UTF-8"?>',
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
            *urls,
            "</urlset>",
            "",
        ]
    )


def install_seo(app: FastAPI, public_url: str, web_dist: Path) -> None:
    """Adds /robots.txt, and with a site address the page tags and /sitemap.xml.

    Call it before the web app's StaticFiles is set as the router default: these routes win.
    """
    address = site_address(public_url)
    robots = robots_txt(address)

    @app.api_route("/robots.txt", methods=["GET", "HEAD"], include_in_schema=False)
    def robots_route() -> Response:
        return PlainTextResponse(robots)

    if address is None or not web_dist.is_dir():
        return

    sitemap = sitemap_xml(address, web_dist)

    @app.api_route("/sitemap.xml", methods=["GET", "HEAD"], include_in_schema=False)
    def sitemap_route() -> Response:
        return Response(sitemap, media_type="application/xml")

    index = web_dist / "index.html"
    if not index.is_file():
        return
    # Built once: web/dist does not change while the app runs.
    page = with_head_tags(index.read_text(encoding="utf-8"), address)

    @app.api_route("/", methods=["GET", "HEAD"], include_in_schema=False)
    @app.api_route("/index.html", methods=["GET", "HEAD"], include_in_schema=False)
    def page_route() -> Response:
        return HTMLResponse(page, headers={"Cache-Control": PAGE_CACHE_CONTROL})
