"""Route ranking and recommendation explanation."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any


@dataclass
class RouteScore:
    route_id: str
    no_travel_mi: float
    severe_mi: float
    high_mi: float
    average_risk: float
    travel_time_seconds: int
    payload: dict[str, Any]

    def sort_key(self) -> tuple:
        avg = self.average_risk if self.average_risk is not None else 999.0
        return (
            self.no_travel_mi,
            self.severe_mi,
            self.high_mi,
            avg,
            self.travel_time_seconds,
        )


TIEBREAKERS = (
    ("no_travel_mi", "fewest No Travel miles", lambda s: f"{s.no_travel_mi:.1f} vs"),
    ("severe_mi", "fewest Severe miles", lambda s: f"{s.severe_mi:.1f} mi vs"),
    ("high_mi", "fewest High miles", lambda s: f"{s.high_mi:.1f} mi vs"),
    ("average_risk", "lowest average risk", lambda s: f"{s.average_risk:.2f} vs"),
    ("travel_time_seconds", "shortest travel time", lambda s: ""),
)

EMPTY_TRUCK_LB = 35_000
LB_TO_KG = 0.45359237

RANKING_CRITERIA: tuple[dict[str, str], ...] = (
    {
        "key": "no_travel_mi",
        "label": "No Travel miles",
        "description": (
            "Miles along the route where composite weather risk reached the "
            "no-travel tier (after wind load rules)."
        ),
        "unit": "mi",
    },
    {
        "key": "severe_mi",
        "label": "Severe miles",
        "description": "Miles where composite risk was severe.",
        "unit": "mi",
    },
    {
        "key": "high_mi",
        "label": "High miles",
        "description": "Miles where composite risk was high.",
        "unit": "mi",
    },
    {
        "key": "average_risk",
        "label": "Average risk",
        "description": (
            "Distance-weighted mean of ordinal risk (low=0 … no_travel=4) "
            "over known-weather segments."
        ),
        "unit": "score",
    },
    {
        "key": "travel_time_seconds",
        "label": "Travel time",
        "description": "HERE truck route duration at your departure time and gross weight.",
        "unit": "seconds",
    },
)

RISK_THRESHOLDS = {
    "wind_mph": {"moderate": 25, "high": 35, "severe": 45, "no_travel": 55},
    "rain_inhr": {"moderate": 0.10, "high": 0.25, "severe": 0.50, "no_travel": 1.00},
    "snow_inhr": {"moderate": 0.5, "high": 1.0, "severe": 2.0, "no_travel": 3.0},
    "load_rules": [
        "Wind ≥55 mph → No Travel (any load)",
        "Wind 45–54 mph with load >30,000 lb → No Travel",
        "Wind 35–44 mph with load >40,000 lb → at least Severe",
    ],
    "composite": "Checkpoint risk = worst of wind (after load rules), rain, and snow tiers.",
}

CALCULATION_STEPS = (
    {
        "id": "routes",
        "title": "Truck route alternatives",
        "detail": (
            "HERE Routing v8 returns up to three distinct truck paths for your "
            "origin, destination, departure time, and gross vehicle weight."
        ),
    },
    {
        "id": "checkpoints",
        "title": "Weather checkpoints",
        "detail": (
            "Along each polyline we place checkpoints every N mi (your interval). "
            "ETA at each point is linear in distance: "
            "departure + duration × (distance_mi ÷ route_distance_mi)."
        ),
    },
    {
        "id": "weather",
        "title": "Forecast sample",
        "detail": (
            "Open-Meteo hourly data at coordinates rounded to 0.1° (~7 mi). "
            "We use wind gust when present, else sustained wind; rain = rain + showers; snowfall in in/hr. "
            "The forecast hour is the first timestep with start ≥ checkpoint ETA (UTC, hour floor)."
        ),
    },
    {
        "id": "risk_miles",
        "title": "Risk-weighted miles",
        "detail": (
            "Each checkpoint owns half the road to its neighbors. Those segment "
            "miles are summed by composite risk tier to produce no_travel_mi, severe_mi, etc."
        ),
    },
    {
        "id": "rank",
        "title": "Lexicographic ranking",
        "detail": (
            "Routes are sorted by: fewest No Travel mi → fewest Severe mi → "
            "fewest High mi → lowest average risk → shortest travel time."
        ),
    },
)


def rank_routes(scores: list[RouteScore]) -> tuple[str, str]:
    """Return (recommended_route_id, human-readable reason)."""
    if not scores:
        raise ValueError("no routes to rank")

    sorted_scores = sorted(scores, key=lambda s: s.sort_key())
    winner = sorted_scores[0]
    runner = sorted_scores[1] if len(sorted_scores) > 1 else None

    reason = "Recommended based on weather safety along the corridor."
    if runner:
        reason = _explain_winner(winner, runner)
    return winner.route_id, reason


def _explain_winner(winner: RouteScore, runner: RouteScore) -> str:
    comparisons = [
        ("no_travel_mi", "No Travel miles", winner.no_travel_mi, runner.no_travel_mi),
        ("severe_mi", "Severe miles", winner.severe_mi, runner.severe_mi),
        ("high_mi", "High miles", winner.high_mi, runner.high_mi),
        (
            "average_risk",
            "average risk",
            winner.average_risk or 0,
            runner.average_risk or 0,
        ),
        (
            "travel_time_seconds",
            "travel time",
            winner.travel_time_seconds,
            runner.travel_time_seconds,
        ),
    ]
    for key, label, w_val, r_val in comparisons:
        if abs(w_val - r_val) > (0.05 if "mi" in label or "risk" in label else 30):
            if key == "travel_time_seconds":
                w_min = winner.travel_time_seconds // 60
                r_min = runner.travel_time_seconds // 60
                return (
                    f"Route {winner.route_id} wins on {label}: "
                    f"{w_min} min vs {r_min} min for the next-best option."
                )
            return (
                f"Route {winner.route_id} wins on {label}: "
                f"{w_val:.2f} vs {r_val:.2f} for the next-best option."
            )
    return f"Route {winner.route_id} is tied on safety metrics; selected for shorter travel time."


def _decisive_factor(winner: RouteScore, runner: RouteScore) -> dict[str, Any] | None:
    comparisons = [
        ("no_travel_mi", "No Travel miles", winner.no_travel_mi, runner.no_travel_mi, 0.05),
        ("severe_mi", "Severe miles", winner.severe_mi, runner.severe_mi, 0.05),
        ("high_mi", "High miles", winner.high_mi, runner.high_mi, 0.05),
        (
            "average_risk",
            "average risk",
            winner.average_risk or 0,
            runner.average_risk or 0,
            0.05,
        ),
        (
            "travel_time_seconds",
            "travel time",
            float(winner.travel_time_seconds),
            float(runner.travel_time_seconds),
            30.0,
        ),
    ]
    for key, label, w_val, r_val, eps in comparisons:
        if abs(w_val - r_val) <= eps:
            continue
        entry: dict[str, Any] = {
            "criterion_key": key,
            "criterion_label": label,
            "winner_route_id": winner.route_id,
            "runner_up_route_id": runner.route_id,
            "winner_value": round(w_val, 3)
            if key != "travel_time_seconds"
            else winner.travel_time_seconds,
            "runner_up_value": round(r_val, 3)
            if key != "travel_time_seconds"
            else runner.travel_time_seconds,
        }
        if key == "travel_time_seconds":
            w_min = winner.travel_time_seconds // 60
            r_min = runner.travel_time_seconds // 60
            entry["summary"] = f"{w_min} min vs {r_min} min"
        else:
            entry["summary"] = f"{w_val:.2f} vs {r_val:.2f}"
        return entry
    return None


def build_recommendation_explanation(
    scores: list[RouteScore],
    *,
    load_weight_lb: float,
    checkpoint_interval_mi: int,
) -> dict[str, Any]:
    """Structured transparency payload for how the winner was chosen."""
    sorted_scores = sorted(scores, key=lambda s: s.sort_key())
    winner = sorted_scores[0]
    runner = sorted_scores[1] if len(sorted_scores) > 1 else None
    gross_lb = load_weight_lb + EMPTY_TRUCK_LB
    here_kg = int(round(gross_lb * LB_TO_KG))

    route_ranking: list[dict[str, Any]] = []
    for rank, score in enumerate(sorted_scores, start=1):
        payload = score.payload or {}
        summary = payload.get("summary") or {}
        route_ranking.append(
            {
                "route_id": score.route_id,
                "rank": rank,
                "distance_mi": payload.get("distance_mi"),
                "duration_label": payload.get("duration_label"),
                "checkpoint_count": len(payload.get("checkpoints") or []),
                "no_travel_mi": round(score.no_travel_mi, 2),
                "severe_mi": round(score.severe_mi, 2),
                "high_mi": round(score.high_mi, 2),
                "moderate_mi": summary.get("moderate_mi"),
                "low_mi": summary.get("low_mi"),
                "unknown_mi": summary.get("unknown_mi"),
                "average_risk": round(score.average_risk, 3)
                if score.average_risk is not None and score.average_risk < 900
                else None,
                "average_risk_label": summary.get("average_risk_label"),
                "travel_time_seconds": score.travel_time_seconds,
            }
        )

    decisive = _decisive_factor(winner, runner) if runner else None

    return {
        "winner_route_id": winner.route_id,
        "runner_up_route_id": runner.route_id if runner else None,
        "decisive_factor": decisive,
        "route_ranking": route_ranking,
        "ranking_criteria": list(RANKING_CRITERIA),
        "thresholds": RISK_THRESHOLDS,
        "calculations": [
            {
                **step,
                "detail": step["detail"].replace("N mi", f"{checkpoint_interval_mi} mi"),
            }
            for step in CALCULATION_STEPS
        ],
        "inputs": {
            "load_weight_lb": load_weight_lb,
            "empty_truck_lb": EMPTY_TRUCK_LB,
            "gross_vehicle_weight_lb": gross_lb,
            "here_vehicle_weight_kg": here_kg,
            "checkpoint_interval_mi": checkpoint_interval_mi,
            "routing_source": "HERE Routing API v8 (transportMode=truck)",
            "weather_source": "Open-Meteo hourly forecast (0.1° grid cache)",
        },
    }