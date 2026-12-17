"""Polyline, distance, and checkpoint sampling along routes."""

from __future__ import annotations

import math
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Iterable


EARTH_RADIUS_MI = 3958.8


def haversine_mi(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    rlat1, rlat2 = math.radians(lat1), math.radians(lat2)
    dlat = math.radians(lat2 - lat1)
    dlng = math.radians(lng2 - lng1)
    a = (
        math.sin(dlat / 2) ** 2
        + math.cos(rlat1) * math.cos(rlat2) * math.sin(dlng / 2) ** 2
    )
    return 2 * EARTH_RADIUS_MI * math.asin(min(1.0, math.sqrt(a)))


def decode_flexible_polyline(encoded: str) -> list[tuple[float, float]]:
    """Decode HERE flexible polyline to (lat, lng) pairs."""
    import flexpolyline

    decoded = flexpolyline.decode(encoded)
    return [(float(lat), float(lng)) for lat, lng in decoded]


def cumulative_distances_mi(coords: list[tuple[float, float]]) -> list[float]:
    if not coords:
        return []
    dists = [0.0]
    for i in range(1, len(coords)):
        lat1, lng1 = coords[i - 1]
        lat2, lng2 = coords[i]
        dists.append(dists[-1] + haversine_mi(lat1, lng1, lat2, lng2))
    return dists


@dataclass
class SampledCheckpoint:
    lat: float
    lng: float
    distance_mi: float
    eta: datetime


def sample_checkpoints(
    coords: list[tuple[float, float]],
    interval_mi: float,
    departure: datetime,
    total_duration_seconds: float,
    total_distance_mi: float,
) -> list[SampledCheckpoint]:
    if not coords or total_distance_mi <= 0:
        return []

    cum = cumulative_distances_mi(coords)
    end_mi = cum[-1]
    use_total_mi = total_distance_mi if total_distance_mi > 0 else end_mi

    targets: list[float] = []
    d = interval_mi
    while d < use_total_mi:
        targets.append(d)
        d += interval_mi
    if not targets or targets[-1] < use_total_mi - 0.5:
        targets.append(use_total_mi)

    checkpoints: list[SampledCheckpoint] = []
    for target in targets:
        lat, lng = _interpolate_at_distance(coords, cum, target)
        frac = min(1.0, target / use_total_mi)
        eta = departure + timedelta(seconds=total_duration_seconds * frac)
        checkpoints.append(
            SampledCheckpoint(lat=lat, lng=lng, distance_mi=target, eta=eta)
        )
    return checkpoints


def _interpolate_at_distance(
    coords: list[tuple[float, float]],
    cum: list[float],
    target_mi: float,
) -> tuple[float, float]:
    if target_mi <= 0:
        return coords[0]
    if target_mi >= cum[-1]:
        return coords[-1]

    lo = 0
    hi = len(cum) - 1
    while lo < hi - 1:
        mid = (lo + hi) // 2
        if cum[mid] <= target_mi:
            lo = mid
        else:
            hi = mid

    seg_start, seg_end = cum[lo], cum[hi]
    if seg_end == seg_start:
        return coords[lo]
    t = (target_mi - seg_start) / (seg_end - seg_start)
    lat1, lng1 = coords[lo]
    lat2, lng2 = coords[hi]
    return lat1 + t * (lat2 - lat1), lng1 + t * (lng2 - lng1)


def simplify_polyline(
    coords: list[tuple[float, float]], max_points: int = 500
) -> list[tuple[float, float]]:
    if len(coords) <= max_points:
        return coords
    step = max(1, len(coords) // max_points)
    simplified = [coords[i] for i in range(0, len(coords), step)]
    if simplified[-1] != coords[-1]:
        simplified.append(coords[-1])
    return simplified


def corridor_heatmap_cells(
    coords: list[tuple[float, float]],
    *,
    along_step_mi: float = 18.0,
    lateral_offsets_deg: tuple[float, ...] = (-0.12, 0.0, 0.12),
    max_cells: int = 40,
) -> set[tuple[float, float]]:
    """Sample cells along route with optional lateral offsets for visible corridor heatmap."""
    if not coords:
        return set()
    cum = cumulative_distances_mi(coords)
    total = cum[-1]
    cells: set[tuple[float, float]] = set()
    d = 0.0
    while d <= total and len(cells) < max_cells:
        lat, lng = _interpolate_at_distance(coords, cum, min(d, total))
        for off in lateral_offsets_deg:
            cells.add((round(lat + off, 1), round(lng, 1)))
        d += along_step_mi
    return set(list(cells)[:max_cells])


def bounding_box(
    coords_list: Iterable[list[tuple[float, float]]], buffer_deg: float = 0.5
) -> list[float]:
    lats: list[float] = []
    lngs: list[float] = []
    for coords in coords_list:
        for lat, lng in coords:
            lats.append(lat)
            lngs.append(lng)
    if not lats:
        return [-125, 24, -66, 49]
    return [
        min(lngs) - buffer_deg,
        min(lats) - buffer_deg,
        max(lngs) + buffer_deg,
        max(lats) + buffer_deg,
    ]