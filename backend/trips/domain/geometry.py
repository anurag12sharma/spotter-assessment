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
    """
    Decode HERE flexible polyline to (lat, lng) pairs.
    See https://github.com/heremaps/flexible-polyline
    """
    decoder = _FlexibleDecoder(encoded)
    return decoder.decode()


class _FlexibleDecoder:
    def __init__(self, encoded: str):
        self.encoded = encoded
        self.index = 0
        self.lat = 0.0
        self.lng = 0.0

    def _decode_unsigned(self) -> int:
        result = 0
        shift = 0
        while True:
            if self.index >= len(self.encoded):
                raise ValueError("polyline decode overflow")
            b = ord(self.encoded[self.index]) - 63
            self.index += 1
            result |= (b & 0x1F) << shift
            shift += 5
            if b < 0x20:
                break
        return result

    def _decode_signed(self) -> int:
        u = self._decode_unsigned()
        return ~(u >> 1) if (u & 1) else (u >> 1)

    def decode(self) -> list[tuple[float, float]]:
        header = self._decode_unsigned()
        precision = header & 15
        third_dim = (header >> 4) & 7
        third_prec = (header >> 7) & 15
        factor = 10**precision
        third_factor = 10**third_prec

        coords: list[tuple[float, float]] = []
        while self.index < len(self.encoded):
            self.lat += self._decode_signed() / factor
            self.lng += self._decode_signed() / factor
            if third_dim:
                _ = self._decode_signed() / third_factor
            coords.append((self.lat, self.lng))
        return coords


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