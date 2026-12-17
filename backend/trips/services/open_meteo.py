"""Open-Meteo forecast client with coordinate rounding and caching."""

from __future__ import annotations

import logging
from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Optional

import requests
from django.core.cache import cache

logger = logging.getLogger(__name__)

FORECAST_HORIZON_HOURS = 48
COORD_ROUND = 1  # 0.1° rounding = 1 decimal place conceptually via round(lat, 1)


@dataclass
class HourlyWeather:
    wind_mph: Optional[float]
    wind_gust_mph: Optional[float]
    rain_inhr: float
    snow_inhr: float
    status: str  # ok | missing_data | beyond_horizon


def round_cell(lat: float, lng: float) -> tuple[float, float]:
    return round(lat, 1), round(lng, 1)


class OpenMeteoClient:
    BASE_URL = "https://api.open-meteo.com/v1/forecast"

    def __init__(self, max_workers: int = 8, timeout: int = 20):
        self.max_workers = max_workers
        self.timeout = timeout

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
        unique_cells: set[tuple[float, float]] = {round_cell(p[0], p[1]) for p in points}
        series_cache: dict[tuple[float, float], dict] = {}

        def load(cell: tuple[float, float]) -> tuple[tuple[float, float], dict]:
            return cell, self._get_hourly_series(cell[0], cell[1])

        with ThreadPoolExecutor(max_workers=self.max_workers) as pool:
            futures = [pool.submit(load, c) for c in unique_cells]
            for fut in as_completed(futures):
                cell, series = fut.result()
                series_cache[cell] = series

        results: dict[tuple[float, float, str], HourlyWeather] = {}
        for lat, lng, eta in points:
            cell = round_cell(lat, lng)
            series = series_cache[cell]
            weather = self._sample_at_eta(series, eta)
            hour_key = _eta_hour_bucket(eta).isoformat()
            results[(cell[0], cell[1], hour_key)] = weather
        return results

    def fetch_grid_hours(
        self,
        lat_min: float,
        lat_max: float,
        lng_min: float,
        lng_max: float,
        step: float,
        departure: datetime,
        hours: int = FORECAST_HORIZON_HOURS,
    ) -> dict:
        """Grid of composite risk index per hour for heatmap."""
        lats = _frange(lat_min, lat_max, step)
        lngs = _frange(lng_min, lng_max, step)
        cells = [(lat, lng) for lat in lats for lng in lngs]
        series_map: dict[tuple[float, float], dict] = {}

        with ThreadPoolExecutor(max_workers=self.max_workers) as pool:
            futures = {
                pool.submit(self._get_hourly_series, lat, lng): (lat, lng) for lat, lng in cells
            }
            for fut in as_completed(futures):
                lat, lng = futures[fut]
                try:
                    series_map[(lat, lng)] = fut.result()
                except Exception:
                    logger.exception("grid cell weather failed %s %s", lat, lng)

        time_slices = []
        for h in range(0, min(hours, FORECAST_HORIZON_HOURS) + 1):
            valid_at = departure + timedelta(hours=h)
            points = []
            for (lat, lng), series in series_map.items():
                w = self._sample_at_eta(series, valid_at)
                gust = w.wind_gust_mph if w.wind_gust_mph is not None else w.wind_mph
                score = _rough_hazard_score(gust, w.rain_inhr, w.snow_inhr, w.status)
                points.append({"lat": lat, "lng": lng, "weight": score})
            time_slices.append({"hour_offset": h, "valid_at": valid_at.isoformat(), "points": points})

        return {
            "lat_min": lat_min,
            "lat_max": lat_max,
            "lng_min": lng_min,
            "lng_max": lng_max,
            "step": step,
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
        resp = requests.get(self.BASE_URL, params=params, timeout=self.timeout)
        resp.raise_for_status()
        payload = resp.json()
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
        if eta.tzinfo is None:
            eta = eta.replace(tzinfo=timezone.utc)
        now = datetime.now(timezone.utc)
        if eta > now + timedelta(hours=FORECAST_HORIZON_HOURS):
            return HourlyWeather(None, None, 0.0, 0.0, "beyond_horizon")

        times = series.get("time") or []
        if not times:
            return HourlyWeather(None, None, 0.0, 0.0, "missing_data")

        target = eta.astimezone(timezone.utc).replace(minute=0, second=0, microsecond=0)
        idx = None
        for i, t in enumerate(times):
            ts = datetime.fromisoformat(t.replace("Z", "+00:00"))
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
    if eta.tzinfo is None:
        eta = eta.replace(tzinfo=timezone.utc)
    return eta.astimezone(timezone.utc).replace(minute=0, second=0, microsecond=0)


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