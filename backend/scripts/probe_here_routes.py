"""Probe HERE for how many distinct truck routes we get per OD pair."""
from __future__ import annotations

import os
import sys
from datetime import datetime, timezone
from pathlib import Path

# repo root .env
root = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
os.chdir(Path(__file__).resolve().parents[1])

from dotenv import load_dotenv

load_dotenv(root / ".env")

from trips.services.here_client import HereClient, LatLng

PAIRS = [
    ("Chicago, IL", 41.8781, -87.6298, "Indianapolis, IN", 39.7684, -86.1581),
    ("Dallas, TX", 32.7767, -96.797, "Houston, TX", 29.7604, -95.3698),
    ("Denver, CO", 39.7392, -104.9903, "Salt Lake City, UT", 40.7608, -111.891),
    ("Los Angeles, CA", 34.0522, -118.2437, "San Francisco, CA", 37.7749, -122.4194),
    ("New York, NY", 40.7128, -74.006, "Boston, MA", 42.3601, -71.0589),
    ("Atlanta, GA", 33.749, -84.388, "Miami, FL", 25.7617, -80.1918),
    ("Seattle, WA", 47.6062, -122.3321, "Portland, OR", 45.5152, -122.6784),
    ("Memphis, TN", 35.1495, -90.049, "Nashville, TN", 36.1627, -86.7816),
    ("Detroit, MI", 42.3314, -83.0458, "Cleveland, OH", 41.4993, -81.6944),
    ("Phoenix, AZ", 33.4484, -112.074, "Las Vegas, NV", 36.1699, -115.1398),
    ("Kansas City, MO", 39.0997, -94.5786, "St. Louis, MO", 38.627, -90.1994),
    ("Buffalo, NY", 42.8864, -78.8784, "Pittsburgh, PA", 40.4406, -79.9959),
    ("Sacramento, CA", 38.5816, -121.4944, "Reno, NV", 39.5296, -119.8138),
    ("Chicago, IL", 41.8781, -87.6298, "Detroit, MI", 42.3314, -83.0458),
    ("Minneapolis, MN", 44.9778, -93.265, "Chicago, IL", 41.8781, -87.6298),
]

dep = datetime(2026, 12, 22, 18, 0, tzinfo=timezone.utc)
load = 32_000


def main() -> None:
    key = os.environ.get("HERE_API_KEY", "")
    if not key:
        raise SystemExit("HERE_API_KEY not set (repo root .env)")
    client = HereClient(api_key=key)
    print(f"departure={dep.isoformat()} load_lb={load}\n")
    print(f"{'OD':<45} {'HERE alt=2':>10} {'after via':>10}")
    print("-" * 68)
    three_here: list[str] = []
    three_via: list[str] = []
    for label_o, lat_o, lng_o, label_d, lat_d, lng_d in PAIRS:
        o = LatLng(lat_o, lng_o, label_o)
        d = LatLng(lat_d, lng_d, label_d)
        primary = client._fetch_routes(o, d, dep, load, alternatives=2)
        full = client.fetch_three_distinct_routes(o, d, dep, load)
        od = f"{label_o.split(',')[0]} → {label_d.split(',')[0]}"
        print(f"{od:<45} {len(primary):>10} {len(full):>10}")
        if len(primary) >= 3:
            three_here.append(od)
        if len(full) >= 3:
            three_via.append(od)
        elif len(primary) >= 2 and len(full) < len(primary):
            print(f"  WARNING dedup collapsed {od}: HERE={len(primary)} app={len(full)}")


    print("\nHERE returned 3+ in one call (alternatives=2):")
    for x in three_here:
        print(f"  - {x}")
    if not three_here:
        print("  (none in this sample)")

    print("\nfetch_three_distinct_routes returned 3:")
    for x in three_via:
        print(f"  - {x}")
    if not three_via:
        print("  (none — via fallback did not diversify enough)")


if __name__ == "__main__":
    main()