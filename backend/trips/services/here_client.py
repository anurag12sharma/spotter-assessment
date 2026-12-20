"""HERE Geocoding and Truck Routing API client."""

from __future__ import annotations

import hashlib
import logging
from dataclasses import dataclass
from datetime import datetime
from typing import Any
from urllib.parse import urlencode

import requests
from django.conf import settings

from trips.domain.geometry import decode_flexible_polyline

logger = logging.getLogger(__name__)

EMPTY_TRACTOR_TRAILER_LB = 35_000
LB_TO_KG = 0.45359237


@dataclass
class LatLng:
    lat: float
    lng: float
    label: str = ""


@dataclass
class RouteGeometry:
    route_id: str
    coords: list[tuple[float, float]]
    distance_mi: float
    duration_seconds: int
    polyline: str


class HereClientError(Exception):
    pass


def _route_dedup_key(route: "RouteGeometry") -> str:
    """Distinct paths often share the same flexible-polyline prefix; hash full geometry."""
    return hashlib.sha256(route.polyline.encode("utf-8")).hexdigest()


class HereClient:
    def __init__(self, api_key: str | None = None, timeout: int = 30):
        self.api_key = api_key or settings.HERE_API_KEY
        if not self.api_key:
            raise HereClientError("HERE_API_KEY is not configured")
        self.timeout = timeout

    def geocode(self, query: str) -> LatLng:
        url = "https://geocode.search.hereapi.com/v1/geocode"
        params = {"q": query, "apiKey": self.api_key, "limit": 1}
        data = self._get(url, params)
        items = data.get("items") or []
        if not items:
            raise HereClientError(f"Could not geocode: {query}")
        pos = items[0]["position"]
        return LatLng(
            lat=pos["lat"],
            lng=pos["lng"],
            label=items[0].get("title") or query,
        )

    _SUGGEST_TYPES = frozenset(
        {"place", "address", "locality", "administrativeArea", "street", "houseNumber"}
    )

    def autosuggest(
        self,
        query: str,
        limit: int = 8,
        *,
        at_lat: float | None = None,
        at_lng: float | None = None,
    ) -> list[dict]:
        if len(query.strip()) < 2:
            return []
        url = "https://autosuggest.search.hereapi.com/v1/autosuggest"
        params: dict[str, Any] = {
            "q": query,
            "apiKey": self.api_key,
            "limit": limit,
            "in": "countryCode:USA,CAN",
        }
        # HERE requires `at` when using country restriction; default to US center if map not biased.
        if at_lat is not None and at_lng is not None:
            params["at"] = f"{at_lat},{at_lng}"
        else:
            params["at"] = "39.8283,-98.5795"
        data = self._get(url, params)
        results = []
        for item in data.get("items") or []:
            if item.get("resultType") not in self._SUGGEST_TYPES:
                continue
            label = item.get("title") or item.get("address", {}).get("label") or query
            item_id = item.get("id") or label
            pos = item.get("position") if isinstance(item.get("position"), dict) else {}
            lat = pos.get("lat")
            lng = pos.get("lng")
            if lat is None or lng is None:
                resolved = self._lookup_suggestion(item_id)
                if not resolved:
                    continue
                lat, lng = resolved
            results.append(
                {"id": str(item_id), "label": label, "lat": float(lat), "lng": float(lng)}
            )
        return results

    def _lookup_suggestion(self, item_id: str) -> tuple[float, float] | None:
        if not item_id:
            return None
        url = "https://autosuggest.search.hereapi.com/v1/lookup"
        try:
            data = self._get(url, {"id": item_id, "apiKey": self.api_key})
        except HereClientError:
            return None
        pos = data.get("position")
        if isinstance(pos, dict) and "lat" in pos and "lng" in pos:
            return float(pos["lat"]), float(pos["lng"])
        return None

    def resolve_place(self, place: dict) -> LatLng:
        if "lat" in place and "lng" in place:
            return LatLng(
                lat=float(place["lat"]),
                lng=float(place["lng"]),
                label=place.get("label") or "",
            )
        label = place.get("label") or place.get("query") or ""
        if not label:
            raise HereClientError("origin/destination must include coordinates or label")
        return self.geocode(label)

    def truck_routes(
        self,
        origin: LatLng,
        destination: LatLng,
        departure: datetime,
        load_weight_lb: float,
        *,
        via: LatLng | None = None,
        alternatives: int = 2,
    ) -> list[RouteGeometry]:
        routes = self._fetch_routes(
            origin, destination, departure, load_weight_lb, via=via, alternatives=alternatives
        )
        return routes

    def fetch_three_distinct_routes(
        self,
        origin: LatLng,
        destination: LatLng,
        departure: datetime,
        load_weight_lb: float,
    ) -> list[RouteGeometry]:
        collected: list[RouteGeometry] = []
        seen_polylines: set[str] = set()

        primary = self._fetch_routes(
            origin, destination, departure, load_weight_lb, alternatives=2
        )
        for r in primary:
            key = _route_dedup_key(r)
            if key not in seen_polylines:
                seen_polylines.add(key)
                collected.append(r)

        mid_lat = (origin.lat + destination.lat) / 2
        mid_lng = (origin.lng + destination.lng) / 2
        dlat = destination.lat - origin.lat
        dlng = destination.lng - origin.lng
        norm = (dlat**2 + dlng**2) ** 0.5 or 1.0
        offsets = [0.35, -0.35, 0.7, -0.7]
        attempt = 0
        while len(collected) < 3 and attempt < len(offsets):
            off = offsets[attempt]
            attempt += 1
            via = LatLng(
                lat=mid_lat + (-dlng / norm) * off,
                lng=mid_lng + (dlat / norm) * off,
                label="via",
            )
            extra = self._fetch_routes(
                origin,
                destination,
                departure,
                load_weight_lb,
                via=via,
                alternatives=0,
            )
            for r in extra:
                key = _route_dedup_key(r)
                if key not in seen_polylines:
                    seen_polylines.add(key)
                    collected.append(r)
                if len(collected) >= 3:
                    break

        for i, route in enumerate(collected[:3]):
            route.route_id = chr(ord("A") + i)
        return collected[:3]

    def _fetch_routes(
        self,
        origin: LatLng,
        destination: LatLng,
        departure: datetime,
        load_weight_lb: float,
        *,
        via: LatLng | None = None,
        alternatives: int = 2,
    ) -> list[RouteGeometry]:
        total_kg = (load_weight_lb + EMPTY_TRACTOR_TRAILER_LB) * LB_TO_KG
        dep_iso = departure.strftime("%Y-%m-%dT%H:%M:%SZ")
        params: dict[str, Any] = {
            "transportMode": "truck",
            "origin": f"{origin.lat},{origin.lng}",
            "destination": f"{destination.lat},{destination.lng}",
            "return": "polyline,summary",
            "departureTime": dep_iso,
            "alternatives": alternatives,
            # HERE requires integer kg for vehicle weights (decimals return 400 E605001).
            f"vehicle[currentWeight]": int(round(total_kg)),
            "apiKey": self.api_key,
        }
        if via:
            params["via"] = f"{via.lat},{via.lng}"

        url = "https://router.hereapi.com/v8/routes?" + urlencode(params, doseq=True)
        data = self._get(url, params=None)
        routes_out: list[RouteGeometry] = []
        for idx, route in enumerate(data.get("routes") or []):
            sections = route.get("sections") or []
            all_coords: list[tuple[float, float]] = []
            polyline_parts: list[str] = []
            total_length_m = 0
            total_duration_s = 0
            for section in sections:
                summary = section.get("summary") or {}
                total_length_m += summary.get("length") or 0
                total_duration_s += summary.get("duration") or 0
                poly = section.get("polyline")
                if poly:
                    polyline_parts.append(poly)
                    decoded = decode_flexible_polyline(poly)
                    if all_coords and decoded:
                        if all_coords[-1] == decoded[0]:
                            decoded = decoded[1:]
                    all_coords.extend(decoded)

            if not all_coords:
                continue
            distance_mi = total_length_m / 1609.34
            merged_poly = polyline_parts[0] if polyline_parts else ""
            routes_out.append(
                RouteGeometry(
                    route_id=chr(ord("A") + idx),
                    coords=all_coords,
                    distance_mi=distance_mi,
                    duration_seconds=int(total_duration_s),
                    polyline=merged_poly,
                )
            )
        return routes_out

    def _get(self, url: str, params: dict | None) -> dict:
        try:
            if params:
                resp = requests.get(url, params=params, timeout=self.timeout)
            else:
                resp = requests.get(url, timeout=self.timeout)
            if not resp.ok:
                detail = resp.text[:500]
                try:
                    detail = resp.json().get("cause") or resp.json().get("title") or detail
                except ValueError:
                    pass
                raise HereClientError(f"HERE HTTP {resp.status_code}: {detail}")
            return resp.json()
        except requests.RequestException as exc:
            logger.exception("HERE API error")
            raise HereClientError(str(exc)) from exc