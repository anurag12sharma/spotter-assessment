"""Open-Meteo forecast client with coordinate rounding and caching."""

from __future__ import annotations

import logging
import time
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Optional

import requests
from django.core.cache import cache
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

logger = logging.getLogger(__name__)


class OpenMeteoClientError(Exception):
    """Open-Meteo unavailable after retries."""

FORECAST_HORIZON_HOURS = 48
COORD_ROUND = 1  # 0.1° rounding = 1 decimal place conceptually via round(lat, 1)


def _utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _parse_open_meteo_hour(t: str) -> datetime:
    """Open-Meteo UTC hourly timestamps may omit the Z suffix."""
    ts = datetime.fromisoformat(t.replace("Z", "+00:00"))
    return _utc(ts)


@dataclass
class HourlyWeather:
    wind_mph: Optional[float]
    wind_gust_mph: Optional[float]
    rain_inhr: float
    snow_inhr: float
    status: str  # ok | missing_data | beyond_horizon


def round_cell(lat: float, lng: float) -> tuple[float, float]:
    return round(lat, 1), round(lng, 1)


def _empty_hourly_series() -> dict:
    return {
        "time": [],
        "wind_speed_10m": [],
        "wind_gusts_10m": [],
        "rain": [],
        "showers": [],
        "snowfall": [],
    }


class OpenMeteoClient:
    BASE_URL = "https://api.open-meteo.com/v1/forecast"

    def __init__(self, timeout: int = 30, request_pause_s: float = 0.25):
        self.timeout = timeout
        self.request_pause_s = request_pause_s
        retry = Retry(
            total=3,
            connect=3,
            read=3,
            backoff_factor=0.6,
            status_forcelist=(429, 500, 502, 503, 504),
            allowed_methods=frozenset(["GET"]),
            raise_on_status=False,
        )
        adapter = HTTPAdapter(max_retries=retry)
        self._session = requests.Session()
        self._session.mount("https://", adapter)
        self._session.headers.setdefault(
            "User-Agent", "spotter-weather-routing/1.0 (assessment)"
        )

    def fetch_for_eta(self, lat: float, lng: float, eta: datetime) -> HourlyWeather:
        cell = round_cell(lat, lng)
        series = self._get_hourly_series(cell[0], cell[1])
        return self._sample_at_eta(series, eta)

    def fetch_bulk(
        self,
        points: list[tuple[float, float, datetime]],
    ) -> dict[tuple[float, float, str], HourlyWeather]:
        """
        points: (lat, lng, eta). Returns keyed by (rounded_lat, rounded_lng, eta_iso_hour).
        """
        unique_cells = sorted({round_cell(p[0], p[1]) for p in points})
        series_cache: dict[tuple[float, float], dict] = {}
        for cell in unique_cells:
            series_cache[cell] = self._get_hourly_series(cell[0], cell[1])

        results: dict[tuple[float, float, str], HourlyWeather] = {}
        for lat, lng, eta in points:
            cell = round_cell(lat, lng)
            series = series_cache[cell]
            weather = self._sample_at_eta(series, eta)
            hour_key = _eta_hour_bucket(eta).isoformat()
            results[(cell[0], cell[1], hour_key)] = weather
        return results

    def build_corridor_heatmap(
        self,
        cells: set[tuple[float, float]],
        departure: datetime,
        *,
        hour_step: int = 1,
        hours: int = FORECAST_HORIZON_HOURS,
    ) -> dict:
        """
        Heatmap from checkpoint cells only — reuses cache from fetch_bulk (no extra burst).
        """
        if not cells:
            return None

        series_map: dict[tuple[float, float], dict] = {}
        for lat, lng in sorted(cells):
            series_map[(lat, lng)] = self._get_hourly_series(lat, lng)

        lats = [c[0] for c in cells]
        lngs = [c[1] for c in cells]
        lat_min, lat_max = min(lats), max(lats)
        lng_min, lng_max = min(lngs), max(lngs)

        time_slices = []
        for h in range(0, min(hours, FORECAST_HORIZON_HOURS) + 1, max(1, hour_step)):
            valid_at = _utc(departure) + timedelta(hours=h)
            points = []
            for (lat, lng), series in series_map.items():
                w = self._sample_at_eta(series, valid_at)
                gust = w.wind_gust_mph if w.wind_gust_mph is not None else w.wind_mph
                score = _rough_hazard_score(gust, w.rain_inhr, w.snow_inhr, w.status)
                wind_n = min(1.0, (gust or 0) / 55.0) if w.status == "ok" else 0.05
                rain_n = min(1.0, w.rain_inhr / 1.0) if w.status == "ok" else 0.05
                snow_n = min(1.0, w.snow_inhr / 3.0) if w.status == "ok" else 0.05
                points.append(
                    {
                        "lat": lat,
                        "lng": lng,
                        "weight": score,
                        "wind": wind_n,
                        "rain": rain_n,
                        "snow": snow_n,
                    }
                )
            time_slices.append(
                {"hour_offset": h, "valid_at": valid_at.isoformat(), "points": points}
            )

        return {
            "lat_min": lat_min,
            "lat_max": lat_max,
            "lng_min": lng_min,
            "lng_max": lng_max,
            "step": 0.1,
            "time_slices": time_slices,
        }

    def _get_hourly_series(self, lat: float, lng: float) -> dict:
        cache_key = f"openmeteo:{lat:.1f}:{lng:.1f}"
        cached = cache.get(cache_key)
        if cached:
            return cached

        params = {
            "latitude": lat,
            "longitude": lng,
            "hourly": "wind_speed_10m,wind_gusts_10m,rain,showers,snowfall",
            "wind_speed_unit": "mph",
            "precipitation_unit": "inch",
            "forecast_hours": FORECAST_HORIZON_HOURS + 1,
            "timezone": "UTC",
        }
        payload = None
        last_resp = None
        last_err: Exception | None = None
        for attempt in range(6):
            try:
                last_resp = self._session.get(
                    self.BASE_URL, params=params, timeout=self.timeout
                )
            except requests.RequestException as exc:
                last_err = exc
                wait = min(12.0, 0.5 * (2**attempt))
                logger.warning(
                    "Open-Meteo connection error (%s); retry in %.1fs",
                    exc.__class__.__name__,
                    wait,
                )
                time.sleep(wait)
                continue
            if last_resp.status_code == 429:
                wait = min(12.0, 0.75 * (2**attempt))
                logger.warning("Open-Meteo 429; retry in %.1fs", wait)
                time.sleep(wait)
                continue
            try:
                last_resp.raise_for_status()
            except requests.HTTPError as exc:
                last_err = exc
                wait = min(12.0, 0.5 * (2**attempt))
                logger.warning(
                    "Open-Meteo HTTP %s; retry in %.1fs",
                    last_resp.status_code,
                    wait,
                )
                time.sleep(wait)
                continue
            payload = last_resp.json()
            if self.request_pause_s:
                time.sleep(self.request_pause_s)
            break
        if payload is None:
            logger.error(
                "Open-Meteo failed for lat=%s lng=%s after retries: %s",
                lat,
                lng,
                last_err or (last_resp.status_code if last_resp is not None else "unknown"),
            )
            series = _empty_hourly_series()
            cache.set(cache_key, series, timeout=180)
            return series
        hourly = payload.get("hourly") or {}
        series = {
            "time": hourly.get("time") or [],
            "wind_speed_10m": hourly.get("wind_speed_10m") or [],
            "wind_gusts_10m": hourly.get("wind_gusts_10m") or [],
            "rain": hourly.get("rain") or [],
            "showers": hourly.get("showers") or [],
            "snowfall": hourly.get("snowfall") or [],
        }
        cache.set(cache_key, series, timeout=900)
        return series

    def _sample_at_eta(self, series: dict, eta: datetime) -> HourlyWeather:
        eta = _utc(eta)
        now = datetime.now(timezone.utc)
        if eta > now + timedelta(hours=FORECAST_HORIZON_HOURS):
            return HourlyWeather(None, None, 0.0, 0.0, "beyond_horizon")

        times = series.get("time") or []
        if not times:
            return HourlyWeather(None, None, 0.0, 0.0, "missing_data")

        target = eta.replace(minute=0, second=0, microsecond=0)
        idx = None
        for i, t in enumerate(times):
            ts = _parse_open_meteo_hour(t)
            if ts >= target:
                idx = i
                break
        if idx is None:
            return HourlyWeather(None, None, 0.0, 0.0, "beyond_horizon")

        def val(key: str) -> Optional[float]:
            arr = series.get(key) or []
            if idx >= len(arr):
                return None
            v = arr[idx]
            return float(v) if v is not None else None

        rain = val("rain") or 0.0
        showers = val("showers") or 0.0
        snow = val("snowfall") or 0.0
        gust = val("wind_gusts_10m")
        wind = val("wind_speed_10m")
        if gust is None and wind is None and rain == 0 and showers == 0 and snow == 0:
            return HourlyWeather(wind, gust, rain + showers, snow, "missing_data")
        return HourlyWeather(wind, gust, rain + showers, snow, "ok")


def _eta_hour_bucket(eta: datetime) -> datetime:
    return _utc(eta).replace(minute=0, second=0, microsecond=0)


def _frange(start: float, stop: float, step: float) -> list[float]:
    vals = []
    v = start
    while v <= stop + 1e-9:
        vals.append(round(v, 3))
        v += step
    return vals


def _rough_hazard_score(
    wind_mph: Optional[float],
    rain: float,
    snow: float,
    status: str,
) -> float:
    if status != "ok":
        return 0.1
    score = 0.0
    if wind_mph is not None:
        score = max(score, min(1.0, wind_mph / 55.0))
    score = max(score, min(1.0, rain / 1.0))
    score = max(score, min(1.0, snow / 3.0))
    return max(0.05, score)