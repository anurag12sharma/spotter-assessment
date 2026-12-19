import pytest
from django.urls import reverse
from rest_framework.test import APIClient


@pytest.fixture
def client():
    return APIClient()


def test_health(client):
    res = client.get("/api/v1/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_plan_trip_mock(client, settings):
    settings.HERE_API_KEY = ""
    body = {
        "origin": {"label": "Chicago, IL", "lat": 41.8781, "lng": -87.6298},
        "destination": {"label": "Indianapolis, IN", "lat": 39.7684, "lng": -86.1581},
        "departure_at": "2026-12-18T14:00:00Z",
        "load_weight_lb": 32000,
        "checkpoint_interval_mi": 25,
    }
    res = client.post("/api/v1/trips/plan", body, format="json")
    assert res.status_code == 200
    data = res.json()
    assert len(data["routes"]) == 3
    assert data["recommended_route_id"] == "A"
    assert "recommendation_explanation" in data
    assert data["recommendation_explanation"]["winner_route_id"] == "A"