"""What search engines and link previews see (#180): landcheck/api/seo.py."""

import json
import re
import xml.etree.ElementTree as ET

import pytest
from fastapi.testclient import TestClient

from landcheck.api.config import Settings
from landcheck.api.main import create_app
from landcheck.api.seo import PRIVATE_PATHS, SeoConfigError, head_tags, site_address

ADDRESS = "https://landcheck.example.com"
PAGE = (
    '<!doctype html>\n<html lang="en">\n  <head>\n    <title>Land Check</title>\n  </head>\n'
    '  <body><div id="root"></div></body>\n</html>\n'
)
SITEMAP_NS = "{http://www.sitemaps.org/schemas/sitemap/0.9}"


@pytest.fixture
def web(tmp_path, monkeypatch):
    web = tmp_path / "web"
    web.mkdir()
    (web / "index.html").write_text(PAGE, encoding="utf-8")
    (web / "privacy.html").write_text("<h1>Privacy policy</h1>", encoding="utf-8")
    (web / "terms.html").write_text("<h1>Terms of use</h1>", encoding="utf-8")
    (web / "og-image.png").write_bytes(b"\x89PNG\r\n\x1a\n")
    monkeypatch.setattr("landcheck.api.main.WEB_DIST", web)
    return web


def app_client(public_url: str = "") -> TestClient:
    return TestClient(create_app(Settings(dataset_dir=None, public_url=public_url)))


def structured_data(page: str) -> list[dict]:
    found = re.findall(r'<script type="application/ld\+json">(.*?)</script>', page, re.S)
    return [json.loads(item) for item in found]


@pytest.mark.parametrize(
    ("public_url", "address"),
    [
        ("", None),
        ("https://landcheck.example.com", ADDRESS),
        ("https://landcheck.example.com/", ADDRESS),
        ("HTTPS://LandCheck.Example.com/", ADDRESS),
        ("https://landcheck.example.com:8443", "https://landcheck.example.com:8443"),
        ("http://127.0.0.1:5173", "http://127.0.0.1:5173"),
        ("http://localhost:5173/", "http://localhost:5173"),
    ],
)
def test_the_site_address_comes_from_landcheck_public_url(public_url, address):
    assert site_address(public_url) == address


@pytest.mark.parametrize(
    "public_url",
    [
        "landcheck.example.com",
        "http://landcheck.example.com",
        "https://landcheck.example.com/app",
        "https://landcheck.example.com/?x=1",
        "https://landcheck.example.com/#top",
        "https://someone@landcheck.example.com",
        "https://landcheck.example.com:port",
        'https://a"><script>.example.com',
        "https://-landcheck.example.com",
    ],
)
def test_a_wrong_site_address_stops_the_app(public_url, web):
    with pytest.raises(SeoConfigError):
        site_address(public_url)
    with pytest.raises(SeoConfigError):
        create_app(Settings(dataset_dir=None, public_url=public_url))


def test_without_an_address_the_page_is_served_as_built_and_there_is_no_sitemap(web):
    client = app_client()

    assert client.get("/").text == PAGE
    robots = client.get("/robots.txt")
    assert robots.status_code == 200
    assert robots.headers["content-type"].startswith("text/plain")
    assert "Sitemap:" not in robots.text
    assert client.get("/sitemap.xml").status_code == 404


def test_robots_txt_keeps_crawlers_out_of_the_data_and_sign_in(web):
    lines = app_client(ADDRESS).get("/robots.txt").text.splitlines()

    assert lines[0] == "User-agent: *"
    assert [line for line in lines if line.startswith("Disallow:")] == [
        f"Disallow: {path}" for path in PRIVATE_PATHS
    ]
    assert {"/api/", "/auth/", "/docs", "/openapi.json"} <= set(PRIVATE_PATHS)
    # The page, the public pages and the preview image stay open to crawlers.
    for path in ("/", "/privacy.html", "/terms.html", "/og-image.png", "/favicon.svg"):
        assert not any(path.startswith(private) for private in PRIVATE_PATHS), path
    assert lines[-1] == f"Sitemap: {ADDRESS}/sitemap.xml"


def test_the_page_names_its_canonical_address_preview_image_and_site(web):
    client = app_client(ADDRESS + "/")

    response = client.get("/")
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/html")
    assert response.headers["cache-control"] == "no-cache"
    page = response.text
    assert f'<link rel="canonical" href="{ADDRESS}/" />' in page
    assert f'<meta property="og:url" content="{ADDRESS}/" />' in page
    assert f'<meta property="og:image" content="{ADDRESS}/og-image.png" />' in page
    website = {"@context": "https://schema.org", "@type": "WebSite", "name": "Land Check"}
    assert structured_data(page) == [{**website, "url": f"{ADDRESS}/"}]
    # Added at the end of <head>, and the rest of the page is as built.
    assert page == PAGE.replace("  </head>", head_tags(ADDRESS) + "  </head>")
    assert "\n    <link rel=\"canonical\"" in page
    # The same page at /index.html and with the Google callback's ?signin=...
    assert client.get("/index.html").text == page
    assert client.get("/?signin=email_taken").text == page
    assert client.head("/").status_code == 200


def test_the_sitemap_lists_the_public_pages_this_build_has(web):
    client = app_client(ADDRESS)

    response = client.get("/sitemap.xml")
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("application/xml")
    urls = [loc.text for loc in ET.fromstring(response.text).iter(f"{SITEMAP_NS}loc")]
    assert urls == [f"{ADDRESS}/", f"{ADDRESS}/privacy.html", f"{ADDRESS}/terms.html"]

    (web / "terms.html").unlink()
    sitemap = ET.fromstring(app_client(ADDRESS).get("/sitemap.xml").text)
    assert [loc.text for loc in sitemap.iter(f"{SITEMAP_NS}loc")] == [
        f"{ADDRESS}/",
        f"{ADDRESS}/privacy.html",
    ]


def test_a_built_page_without_one_head_stops_the_app(web):
    (web / "index.html").write_text('<div id="root"></div>', encoding="utf-8")
    with pytest.raises(SeoConfigError, match="</head>"):
        app_client(ADDRESS)


def test_the_api_still_answers_beside_the_search_engine_routes(web):
    client = app_client(ADDRESS)
    assert client.get("/health").json()["status"] == "ok"
    assert client.get("/og-image.png").status_code == 200
    assert client.get("/privacy.html").text == "<h1>Privacy policy</h1>"
    assert client.get("/missing.html").status_code == 404
