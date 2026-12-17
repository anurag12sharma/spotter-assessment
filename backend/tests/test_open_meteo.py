from unittest.mock import MagicMock, patch

import pytest
import requests

from trips.services.open_meteo import OpenMeteoClient, round_cell


@pytest.mark.django_db
def test_open_meteo_retries_connection_error_then_succeeds():
    client = OpenMeteoClient(request_pause_s=0)
    ok = MagicMock()
    ok.status_code = 200
    ok.raise_for_status = MagicMock()
    ok.json.return_value = {
        "hourly": {
            "time": ["2026-12-18T00:00"],
            "wind_speed_10m": [10],
            "wind_gusts_10m": [15],
            "rain": [0],
            "showers": [0],
            "snowfall": [0],
        }
    }

    with (
        patch.object(
            client._session, "get", side_effect=[requests.ConnectionError("reset"), ok]
        ) as mock_get,
        patch("trips.services.open_meteo.time.sleep"),
    ):
        series = client._get_hourly_series(41.1, -87.2)

    assert series["time"] == ["2026-12-18T00:00"]
    assert mock_get.call_count == 2


@pytest.mark.django_db
def test_open_meteo_empty_series_after_exhausted_retries():
    client = OpenMeteoClient(request_pause_s=0)
    with (
        patch.object(
            client._session,
            "get",
            side_effect=requests.ConnectionError("reset"),
        ),
        patch("trips.services.open_meteo.time.sleep"),
    ):
        series = client._get_hourly_series(29.7, -95.3)

    assert series["time"] == []
    from datetime import datetime, timezone

    w = client._sample_at_eta(series, datetime(2026, 12, 18, 3, tzinfo=timezone.utc))
    assert w.status == "missing_data"