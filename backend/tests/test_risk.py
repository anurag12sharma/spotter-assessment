import pytest

from trips.domain.risk import (
    RiskLevel,
    apply_wind_load_rules,
    average_risk_score,
    checkpoint_composite_risk,
    classify_rain_inhr,
    classify_snow_inhr,
    classify_wind_mph,
    risk_miles_for_checkpoints,
)


@pytest.mark.parametrize(
    "mph,expected",
    [
        (24.9, RiskLevel.LOW),
        (25, RiskLevel.MODERATE),
        (34.9, RiskLevel.MODERATE),
        (35, RiskLevel.HIGH),
        (44.9, RiskLevel.HIGH),
        (45, RiskLevel.SEVERE),
        (54.9, RiskLevel.SEVERE),
        (55, RiskLevel.NO_TRAVEL),
    ],
)
def test_wind_thresholds(mph, expected):
    assert classify_wind_mph(mph) == expected


@pytest.mark.parametrize(
    "rain,expected",
    [
        (0.09, RiskLevel.LOW),
        (0.10, RiskLevel.MODERATE),
        (0.24, RiskLevel.MODERATE),
        (0.25, RiskLevel.HIGH),
        (0.49, RiskLevel.HIGH),
        (0.50, RiskLevel.SEVERE),
        (1.00, RiskLevel.SEVERE),
        (1.01, RiskLevel.NO_TRAVEL),
    ],
)
def test_rain_thresholds(rain, expected):
    assert classify_rain_inhr(rain) == expected


@pytest.mark.parametrize(
    "snow,expected",
    [
        (0.49, RiskLevel.LOW),
        (0.5, RiskLevel.MODERATE),
        (0.99, RiskLevel.MODERATE),
        (1.0, RiskLevel.HIGH),
        (1.99, RiskLevel.HIGH),
        (2.0, RiskLevel.SEVERE),
        (3.0, RiskLevel.SEVERE),
        (3.01, RiskLevel.NO_TRAVEL),
    ],
)
def test_snow_thresholds(snow, expected):
    assert classify_snow_inhr(snow) == expected


@pytest.mark.parametrize(
    "wind,load,expected",
    [
        (54, 25_000, RiskLevel.SEVERE),
        (54, 30_001, RiskLevel.NO_TRAVEL),
        (44, 40_001, RiskLevel.SEVERE),
        (44, 39_000, RiskLevel.HIGH),
        (55, 0, RiskLevel.NO_TRAVEL),
    ],
)
def test_load_rules(wind, load, expected):
    assert apply_wind_load_rules(wind, load) == expected


def test_composite_worst_of():
    level, _ = checkpoint_composite_risk(20, 0.05, 0, 20_000)
    assert level == RiskLevel.LOW
    level, _ = checkpoint_composite_risk(20, 0.30, 0, 20_000)
    assert level == RiskLevel.HIGH


def test_risk_miles_sum_to_route():
    dists = [0, 50, 100]
    levels = [RiskLevel.LOW, RiskLevel.HIGH, RiskLevel.SEVERE]
    miles = risk_miles_for_checkpoints(dists, levels)
    assert abs(miles["total_mi"] - 100) < 0.01
    assert miles["high_mi"] == pytest.approx(50, abs=0.1)


def test_average_risk_weighted():
    dists = [0, 50, 100]
    levels = [RiskLevel.LOW, RiskLevel.HIGH, RiskLevel.HIGH]
    avg = average_risk_score(dists, levels)
    assert avg == pytest.approx((25 * 0 + 50 * 2 + 25 * 2) / 100, abs=0.01)