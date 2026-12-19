"""Orchestrates routing, weather, risk, and ranking for trip planning."""

from __future__ import annotations

import logging
from datetime import datetime, timezone

from trips.domain.geometry import (
    bounding_box,
    corridor_heatmap_cells,
    sample_checkpoints,
    simplify_polyline,
)
from trips.domain.ranking import RouteScore, build_recommendation_explanation, rank_routes
from trips.domain.risk import (
    RISK_LABELS,
    RiskLevel,
    average_risk_score,
    checkpoint_composite_risk,
    risk_miles_for_checkpoints,
)
from trips.services.here_client import HereClient, HereClientError
from trips.services.open_meteo import OpenMeteoClient, round_cell

logger = logging.getLogger(__name__)

VALID_INTERVALS = {10, 25, 50}


class TripPlanner:
    def __init__(self):
        self.here = HereClient()
        self.weather = OpenMeteoClient()

    def plan(
        self,
        origin: dict,
        destination: dict,
        departure_at: datetime,
        load_weight_lb: float,
        checkpoint_interval_mi: int,
        include_heatmap: bool = True,
    ) -> dict:
        if checkpoint_interval_mi not in VALID_INTERVALS:
            raise ValueError("checkpoint_interval_mi must be 10, 25, or 50")
        if load_weight_lb < 0 or load_weight_lb > 80_000:
            raise ValueError("load_weight_lb out of range")

        if departure_at.tzinfo is None:
            departure_at = departure_at.replace(tzinfo=timezone.utc)

        o = self.here.resolve_place(origin)
        d = self.here.resolve_place(destination)
        routes = self.here.fetch_three_distinct_routes(
            o, d, departure_at, load_weight_lb
        )
        if not routes:
            raise HereClientError("No truck routes returned")

        all_points: list[tuple[float, float, datetime]] = []
        route_checkpoints_meta: list[list] = []

        for route in routes:
            cps = sample_checkpoints(
                route.coords,
                float(checkpoint_interval_mi),
                departure_at,
                float(route.duration_seconds),
                route.distance_mi,
            )
            route_checkpoints_meta.append(cps)
            for cp in cps:
                all_points.append((cp.lat, cp.lng, cp.eta))

        weather_by_point = self.weather.fetch_bulk(all_points)
        heatmap_cells = {round_cell(p[0], p[1]) for p in all_points}

        scored: list[RouteScore] = []
        route_payloads: list[dict] = []

        for route, cps in zip(routes, route_checkpoints_meta):
            dists_mi = [cp.distance_mi for cp in cps]
            levels: list[RiskLevel | None] = []
            checkpoint_payloads = []

            for cp in cps:
                hour_key = cp.eta.astimezone(timezone.utc).replace(
                    minute=0, second=0, microsecond=0
                ).isoformat()
                cell = round_cell(cp.lat, cp.lng)
                w = weather_by_point.get((cell[0], cell[1], hour_key))
                if not w:
                    w = self.weather.fetch_for_eta(cp.lat, cp.lng, cp.eta)

                wind_use = w.wind_gust_mph if w.wind_gust_mph is not None else w.wind_mph
                wind_is_gust = w.wind_gust_mph is not None

                if w.status in ("beyond_horizon", "missing_data"):
                    level = None
                    components = {
                        "status": w.status,
                        "level": "unknown",
                        "wind_mph": wind_use,
                        "rain_inhr": w.rain_inhr,
                        "snow_inhr": w.snow_inhr,
                    }
                else:
                    level, components = checkpoint_composite_risk(
                        wind_use,
                        w.rain_inhr,
                        w.snow_inhr,
                        load_weight_lb,
                        wind_is_gust=wind_is_gust,
                    )

                levels.append(level)
                checkpoint_payloads.append(
                    {
                        "lat": cp.lat,
                        "lng": cp.lng,
                        "distance_mi": round(cp.distance_mi, 2),
                        "eta": cp.eta.isoformat(),
                        "risk": components.get("level", "unknown"),
                        "weather_status": components.get("status", w.status),
                        "wind_mph": components.get("wind_mph"),
                        "wind_is_gust": wind_is_gust,
                        "rain_inhr": components.get("rain_inhr"),
                        "snow_inhr": components.get("snow_inhr"),
                        "components": {
                            "wind": components.get("wind"),
                            "rain": components.get("rain"),
                            "snow": components.get("snow"),
                        },
                    }
                )

            miles = risk_miles_for_checkpoints(dists_mi, levels)
            avg = average_risk_score(dists_mi, levels)

            payload = {
                "id": route.route_id,
                "distance_mi": round(route.distance_mi, 1),
                "duration_seconds": route.duration_seconds,
                "duration_label": _format_duration(route.duration_seconds),
                "polyline": [
                    [lat, lng] for lat, lng in simplify_polyline(route.coords, 500)
                ],
                "checkpoints": checkpoint_payloads,
                "summary": {
                    "no_travel_mi": round(miles["no_travel_mi"], 1),
                    "severe_mi": round(miles["severe_mi"], 1),
                    "high_mi": round(miles["high_mi"], 1),
                    "moderate_mi": round(miles["moderate_mi"], 1),
                    "low_mi": round(miles["low_mi"], 1),
                    "unknown_mi": round(miles["unknown_mi"], 1),
                    "average_risk": round(avg, 3) if avg is not None else None,
                    "average_risk_label": _avg_label(avg),
                },
            }
            route_payloads.append(payload)
            scored.append(
                RouteScore(
                    route_id=route.route_id,
                    no_travel_mi=miles["no_travel_mi"],
                    severe_mi=miles["severe_mi"],
                    high_mi=miles["high_mi"],
                    average_risk=avg if avg is not None else 999.0,
                    travel_time_seconds=route.duration_seconds,
                    payload=payload,
                )
            )

        recommended_id, reason = rank_routes(scored)
        explanation = build_recommendation_explanation(
            scored,
            load_weight_lb=load_weight_lb,
            checkpoint_interval_mi=checkpoint_interval_mi,
        )
        bbox = bounding_box(r.coords for r in routes)

        heatmap = None
        if include_heatmap:
            rec_coords = next(
                (r.coords for r in routes if r.route_id == recommended_id),
                routes[0].coords,
            )
            corridor = corridor_heatmap_cells(rec_coords)
            all_heat_cells = set(heatmap_cells) | corridor
            heatmap = self.weather.build_corridor_heatmap(all_heat_cells, departure_at)

        return {
            "origin": {"lat": o.lat, "lng": o.lng, "label": o.label},
            "destination": {"lat": d.lat, "lng": d.lng, "label": d.label},
            "departure_at": departure_at.isoformat(),
            "load_weight_lb": load_weight_lb,
            "checkpoint_interval_mi": checkpoint_interval_mi,
            "routes": route_payloads,
            "recommended_route_id": recommended_id,
            "recommendation_reason": reason,
            "recommendation_explanation": explanation,
            "corridor_bbox": bbox,
            "heatmap": heatmap,
        }


def _format_duration(seconds: int) -> str:
    h, rem = divmod(seconds, 3600)
    m = rem // 60
    if h:
        return f"{h}h {m}m"
    return f"{m}m"


def _avg_label(avg: float | None) -> str:
    if avg is None:
        return "unknown"
    rounded = int(round(avg))
    rounded = max(0, min(4, rounded))
    return RISK_LABELS[RiskLevel(rounded)]