"""Weather and load risk classification per Spotter assessment rules."""

from __future__ import annotations

from enum import IntEnum
from typing import Optional


class RiskLevel(IntEnum):
    LOW = 0
    MODERATE = 1
    HIGH = 2
    SEVERE = 3
    NO_TRAVEL = 4


RISK_LABELS = {
    RiskLevel.LOW: "low",
    RiskLevel.MODERATE: "moderate",
    RiskLevel.HIGH: "high",
    RiskLevel.SEVERE: "severe",
    RiskLevel.NO_TRAVEL: "no_travel",
}


def _max_level(*levels: RiskLevel) -> RiskLevel:
    return max(levels, key=lambda x: x.value)


def classify_wind_mph(wind_mph: Optional[float]) -> RiskLevel:
    if wind_mph is None:
        raise ValueError("missing wind")
    if wind_mph < 25:
        return RiskLevel.LOW
    if wind_mph < 35:
        return RiskLevel.MODERATE
    if wind_mph < 45:
        return RiskLevel.HIGH
    if wind_mph < 55:
        return RiskLevel.SEVERE
    return RiskLevel.NO_TRAVEL


def classify_rain_inhr(rain_inhr: Optional[float]) -> RiskLevel:
    if rain_inhr is None:
        raise ValueError("missing rain")
    if rain_inhr < 0.10:
        return RiskLevel.LOW
    if rain_inhr < 0.25:
        return RiskLevel.MODERATE
    if rain_inhr < 0.50:
        return RiskLevel.HIGH
    if rain_inhr <= 1.00:
        return RiskLevel.SEVERE
    return RiskLevel.NO_TRAVEL


def classify_snow_inhr(snow_inhr: Optional[float]) -> RiskLevel:
    if snow_inhr is None:
        raise ValueError("missing snow")
    if snow_inhr < 0.5:
        return RiskLevel.LOW
    if snow_inhr < 1.0:
        return RiskLevel.MODERATE
    if snow_inhr < 2.0:
        return RiskLevel.HIGH
    if snow_inhr <= 3.0:
        return RiskLevel.SEVERE
    return RiskLevel.NO_TRAVEL


def apply_wind_load_rules(wind_mph: float, load_weight_lb: float) -> RiskLevel:
    """Load-aware wind classification (uses gust/sustained speed in mph)."""
    base = classify_wind_mph(wind_mph)
    if wind_mph >= 55:
        return RiskLevel.NO_TRAVEL
    if wind_mph >= 45 and load_weight_lb > 30_000:
        return RiskLevel.NO_TRAVEL
    if wind_mph >= 35 and load_weight_lb > 40_000:
        return _max_level(base, RiskLevel.SEVERE)
    return base


def checkpoint_composite_risk(
    wind_mph: Optional[float],
    rain_inhr: Optional[float],
    snow_inhr: Optional[float],
    load_weight_lb: float,
    *,
    wind_is_gust: bool = True,
) -> tuple[RiskLevel, dict]:
    """
    Worst-of wind (with load rules), rain, snow.
    Returns (level, components dict for API/UI).
    """
    components: dict = {"wind_is_gust": wind_is_gust, "status": "ok"}

    levels: list[RiskLevel] = []

    if wind_mph is not None:
        wind_level = apply_wind_load_rules(wind_mph, load_weight_lb)
        components["wind_mph"] = wind_mph
        components["wind"] = RISK_LABELS[wind_level]
        levels.append(wind_level)
    else:
        components["wind"] = None

    if rain_inhr is not None:
        rain_level = classify_rain_inhr(rain_inhr)
        components["rain_inhr"] = rain_inhr
        components["rain"] = RISK_LABELS[rain_level]
        levels.append(rain_level)
    else:
        components["rain"] = None

    if snow_inhr is not None:
        snow_level = classify_snow_inhr(snow_inhr)
        components["snow_inhr"] = snow_inhr
        components["snow"] = RISK_LABELS[snow_level]
        levels.append(snow_level)
    else:
        components["snow"] = None

    if not levels:
        return RiskLevel.LOW, {**components, "status": "missing_data", "level": "unknown"}

    level = _max_level(*levels)
    components["level"] = RISK_LABELS[level]
    return level, components


def risk_miles_for_checkpoints(
    checkpoint_distances_mi: list[float],
    checkpoint_levels: list[Optional[RiskLevel]],
) -> dict[str, float]:
    """
    Distance-weighted miles per risk tier; unknown segments excluded from tier sums.
    """
    n = len(checkpoint_distances_mi)
    if n == 0:
        return {
            "total_mi": 0.0,
            "no_travel_mi": 0.0,
            "severe_mi": 0.0,
            "high_mi": 0.0,
            "moderate_mi": 0.0,
            "low_mi": 0.0,
            "unknown_mi": 0.0,
        }

    owned: list[float] = []
    for i in range(n):
        if n == 1:
            owned.append(checkpoint_distances_mi[0])
            continue
        if i == 0:
            seg = checkpoint_distances_mi[1] - checkpoint_distances_mi[0]
            owned.append(seg / 2)
        elif i == n - 1:
            seg = checkpoint_distances_mi[i] - checkpoint_distances_mi[i - 1]
            owned.append(seg / 2)
        else:
            seg_prev = checkpoint_distances_mi[i] - checkpoint_distances_mi[i - 1]
            seg_next = checkpoint_distances_mi[i + 1] - checkpoint_distances_mi[i]
            owned.append((seg_prev + seg_next) / 2)

    totals = {
        "no_travel_mi": 0.0,
        "severe_mi": 0.0,
        "high_mi": 0.0,
        "moderate_mi": 0.0,
        "low_mi": 0.0,
        "unknown_mi": 0.0,
    }
    for dist, level in zip(owned, checkpoint_levels):
        if level is None:
            totals["unknown_mi"] += dist
            continue
        key = f"{RISK_LABELS[level]}_mi"
        if key in totals:
            totals[key] += dist

    totals["total_mi"] = sum(owned)
    return totals


def average_risk_score(
    checkpoint_distances_mi: list[float],
    checkpoint_levels: list[Optional[RiskLevel]],
) -> Optional[float]:
    """Distance-weighted mean ordinal risk; None if no known segments."""
    n = len(checkpoint_distances_mi)
    if n == 0:
        return None

    owned: list[float] = []
    for i in range(n):
        if n == 1:
            owned.append(checkpoint_distances_mi[0])
            continue
        if i == 0:
            owned.append((checkpoint_distances_mi[1] - checkpoint_distances_mi[0]) / 2)
        elif i == n - 1:
            owned.append((checkpoint_distances_mi[i] - checkpoint_distances_mi[i - 1]) / 2)
        else:
            seg_prev = checkpoint_distances_mi[i] - checkpoint_distances_mi[i - 1]
            seg_next = checkpoint_distances_mi[i + 1] - checkpoint_distances_mi[i]
            owned.append((seg_prev + seg_next) / 2)

    weighted = 0.0
    known_mi = 0.0
    for dist, level in zip(owned, checkpoint_levels):
        if level is None:
            continue
        weighted += dist * level.value
        known_mi += dist
    if known_mi == 0:
        return None
    return weighted / known_mi