"""The production entry point (python -m landcheck.api)."""

from landcheck.api import __main__ as entrypoint


def test_the_api_runs_one_worker_even_with_web_concurrency_set(monkeypatch):
    # The sign-in attempt limits live in memory, so they only hold in one process (PRD 12.8).
    monkeypatch.setenv("WEB_CONCURRENCY", "4")
    monkeypatch.setenv("PORT", "3123")
    entrypoint.get_settings.cache_clear()
    calls = []
    monkeypatch.setattr(entrypoint.uvicorn, "run", lambda app, **kwargs: calls.append((app, kwargs)))
    try:
        entrypoint.main()
    finally:
        entrypoint.get_settings.cache_clear()
    assert calls == [("landcheck.api.main:app", {"host": "0.0.0.0", "port": 3123, "workers": 1})]
