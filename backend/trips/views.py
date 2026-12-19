import logging

from django.conf import settings
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from trips.serializers import PlanTripSerializer
from trips.services.here_client import HereClient, HereClientError
from trips.services.trip_planner import TripPlanner

logger = logging.getLogger(__name__)


class HealthView(APIView):
    authentication_classes = []
    permission_classes = []

    def get(self, request):
        return Response({"status": "ok", "service": "spotter-weather-routing"})


class AutosuggestView(APIView):
    authentication_classes = []
    permission_classes = []

    def get(self, request):
        q = request.query_params.get("q", "")
        at = request.query_params.get("at")
        at_lat, at_lng = None, None
        if at and "," in at:
            try:
                lat_s, lng_s = at.split(",", 1)
                at_lat, at_lng = float(lat_s), float(lng_s)
            except ValueError:
                pass
        if not settings.HERE_API_KEY:
            return Response({"items": _mock_suggestions(q)})
        try:
            client = HereClient()
            items = client.autosuggest(q, at_lat=at_lat, at_lng=at_lng)
            return Response({"items": items})
        except HereClientError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)


class GeocodeResolveView(APIView):
    authentication_classes = []
    permission_classes = []

    def get(self, request):
        q = request.query_params.get("q", "").strip()
        if len(q) < 2:
            return Response({"error": "q required"}, status=status.HTTP_400_BAD_REQUEST)
        if not settings.HERE_API_KEY:
            mocks = _mock_suggestions(q)
            if mocks:
                return Response(mocks[0])
            return Response({"error": "not found"}, status=status.HTTP_404_NOT_FOUND)
        try:
            client = HereClient()
            loc = client.geocode(q)
            return Response(
                {"id": q, "label": loc.label, "lat": loc.lat, "lng": loc.lng}
            )
        except HereClientError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_400_BAD_REQUEST)


class PlanTripView(APIView):
    authentication_classes = []
    permission_classes = []

    def post(self, request):
        serializer = PlanTripSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        if not settings.HERE_API_KEY:
            return Response(_mock_plan_response(data))

        try:
            planner = TripPlanner()
            result = planner.plan(
                origin=data["origin"],
                destination=data["destination"],
                departure_at=data["departure_at"],
                load_weight_lb=data["load_weight_lb"],
                checkpoint_interval_mi=int(data["checkpoint_interval_mi"]),
                include_heatmap=data.get("include_heatmap", True),
            )
            return Response(result)
        except (HereClientError, ValueError) as exc:
            return Response({"error": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except Exception as exc:
            logger.exception("trip plan failed")
            return Response(
                {
                    "error": (
                        "Trip planning failed. If this persists, try again in a moment "
                        "(weather provider may be temporarily unavailable)."
                    ),
                    "detail": str(exc),
                },
                status=status.HTTP_502_BAD_GATEWAY,
            )


def _mock_suggestions(q: str) -> list:
    if not q:
        return []
    return [
        {
            "id": "mock-chicago",
            "label": f"Chicago, IL — {q}",
            "lat": 41.8781,
            "lng": -87.6298,
        },
        {
            "id": "mock-indy",
            "label": f"Indianapolis, IN — {q}",
            "lat": 39.7684,
            "lng": -86.1581,
        },
    ]


def _mock_plan_response(data: dict) -> dict:
    """Minimal mock for local UI dev without HERE key."""
    from datetime import timedelta

    dep = data["departure_at"]
    routes = []
    for idx, (dist, dur) in enumerate([(180, 10800), (195, 11400), (205, 12000)], start=0):
        rid = chr(ord("A") + idx)
        routes.append(
            {
                "id": rid,
                "distance_mi": dist,
                "duration_seconds": dur,
                "duration_label": f"{dur // 3600}h {(dur % 3600) // 60}m",
                "polyline": _mock_polyline(idx),
                "checkpoints": [
                    {
                        "lat": 41.5 + idx * 0.2,
                        "lng": -87.0 + idx * 0.1,
                        "distance_mi": 50,
                        "eta": (dep + timedelta(hours=1)).isoformat(),
                        "risk": "moderate" if idx == 0 else "low",
                        "weather_status": "ok",
                        "wind_mph": 22 + idx * 5,
                        "wind_is_gust": True,
                        "rain_inhr": 0.05,
                        "snow_inhr": 0.0,
                        "components": {"wind": "low", "rain": "low", "snow": "low"},
                    }
                ],
                "summary": {
                    "no_travel_mi": 0,
                    "severe_mi": 5 if idx == 1 else 0,
                    "high_mi": 10 if idx == 2 else 2,
                    "moderate_mi": 20,
                    "low_mi": 140,
                    "unknown_mi": 0,
                    "average_risk": 0.8 + idx * 0.2,
                    "average_risk_label": "moderate",
                },
            }
        )
    from trips.domain.ranking import RouteScore, build_recommendation_explanation, rank_routes

    scored = [
        RouteScore(
            route_id=r["id"],
            no_travel_mi=r["summary"]["no_travel_mi"],
            severe_mi=r["summary"]["severe_mi"],
            high_mi=r["summary"]["high_mi"],
            average_risk=r["summary"]["average_risk"] or 999.0,
            travel_time_seconds=r["duration_seconds"],
            payload=r,
        )
        for r in routes
    ]
    recommended_id, reason = rank_routes(scored)
    explanation = build_recommendation_explanation(
        scored,
        load_weight_lb=data["load_weight_lb"],
        checkpoint_interval_mi=data["checkpoint_interval_mi"],
    )

    return {
        "origin": {"lat": 41.8781, "lng": -87.6298, "label": "Chicago, IL"},
        "destination": {"lat": 39.7684, "lng": -86.1581, "label": "Indianapolis, IN"},
        "departure_at": dep.isoformat(),
        "load_weight_lb": data["load_weight_lb"],
        "checkpoint_interval_mi": data["checkpoint_interval_mi"],
        "routes": routes,
        "recommended_route_id": recommended_id,
        "recommendation_reason": reason,
        "recommendation_explanation": explanation,
        "corridor_bbox": [-88.2, 39.5, -86.0, 42.0],
        "heatmap": {
            "lat_min": 39.5,
            "lat_max": 42.0,
            "lng_min": -88.2,
            "lng_max": -86.0,
            "step": 0.5,
            "time_slices": [
                {
                    "hour_offset": h,
                    "valid_at": (dep + timedelta(hours=h)).isoformat(),
                    "points": [
                        {"lat": 40.5, "lng": -87.2, "weight": 0.2 + h * 0.01},
                        {"lat": 41.0, "lng": -87.0, "weight": 0.15},
                    ],
                }
                for h in range(0, 49, 6)
            ],
        },
        "mock": True,
    }


def _mock_polyline(route_idx: int) -> list[list[float]]:
    base = [
        [41.8781, -87.6298],
        [41.5, -87.3],
        [40.8, -86.9],
        [39.7684, -86.1581],
    ]
    return [[p[0] + route_idx * 0.05, p[1] + route_idx * 0.03] for p in base]