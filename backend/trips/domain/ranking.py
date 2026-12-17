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