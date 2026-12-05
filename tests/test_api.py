import pytest
from fastapi.testclient import TestClient

import server

client = TestClient(server.app)

VALID = dict(airline="IndiGo", source="Banglore", destination="Delhi",
             date="2019-05-12", stops=0, dep_hour=9)


def post(**overrides):
    return client.post("/api/estimate", json={**VALID, **overrides})


def test_health():
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


def test_options_lists_only_trained_routes():
    body = client.get("/api/options").json()
    routes = {(r["source"], r["destination"]) for r in body["routes"]}
    assert ("Banglore", "Delhi") in routes
    assert len(routes) == 5
    assert body["data"]["year"] == 2019


def test_estimate_returns_fare_inside_range():
    r = post()
    assert r.status_code == 200
    body = r.json()
    assert body["low"] < body["fare"] < body["high"]
    assert 1000 < body["fare"] < 50000
    assert 0 <= body["route_percentile"] <= 100
    assert "2019" in body["data_note"]


def test_estimate_is_deterministic():
    assert post().json() == post().json()


def test_city_aliases_are_accepted():
    assert post(source="Bengaluru", destination="New Delhi").status_code == 200


def test_more_stops_on_long_route_changes_estimate():
    a = post(source="Delhi", destination="Cochin", stops=0, airline="Air India").json()["fare"]
    b = post(source="Delhi", destination="Cochin", stops=2, airline="Air India").json()["fare"]
    assert a != b


@pytest.mark.parametrize("overrides, fragment", [
    (dict(destination="Banglore"), "must be different"),
    (dict(airline="Akasa Air"), "Unknown airline"),
    (dict(airline="Go First"), "Unknown airline"),
    (dict(source="Delhi", destination="Banglore"), "No training data"),
    (dict(date="2026-09-15"), "March-June 2019"),
    (dict(date="2019-08-01"), "March-June 2019"),
    (dict(source="Chennai", destination="Kolkata", stops=2), "stop fares"),
])
def test_invalid_requests_are_rejected(overrides, fragment):
    r = post(**overrides)
    assert r.status_code == 422
    assert fragment in r.text


@pytest.mark.parametrize("overrides", [dict(stops=-1), dict(dep_hour=24), dict(date="nope")])
def test_field_ranges(overrides):
    assert post(**overrides).status_code == 422


def test_cors_allows_only_configured_origins():
    ok = client.options("/api/estimate", headers={
        "Origin": "http://localhost:5174", "Access-Control-Request-Method": "POST"})
    assert ok.headers.get("access-control-allow-origin") == "http://localhost:5174"
    bad = client.options("/api/estimate", headers={
        "Origin": "https://evil.example", "Access-Control-Request-Method": "POST"})
    assert "access-control-allow-origin" not in bad.headers


def test_cors_allows_linked_netlify_sites_only():
    ok = client.options("/api/predict", headers={"Origin": "https://flyfinder.netlify.app",
                                                 "Access-Control-Request-Method": "POST"})
    assert ok.headers.get("access-control-allow-origin") == "https://flyfinder.netlify.app"
    bad = client.options("/api/predict", headers={"Origin": "https://evil.netlify.app",
                                                  "Access-Control-Request-Method": "POST"})
    assert "access-control-allow-origin" not in bad.headers
