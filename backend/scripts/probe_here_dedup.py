"""Debug polyline dedup for OD pairs where HERE returns 3."""
import os
import sys
from datetime import datetime, timezone
from pathlib import Path

root = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from dotenv import load_dotenv

load_dotenv(root / ".env")
from trips.services.here_client import HereClient, LatLng

dep = datetime(2026, 12, 22, 18, 0, tzinfo=timezone.utc)
key = os.environ["HERE_API_KEY"]
client = HereClient(api_key=key)

cases = [
    ("Dallas → Houston", LatLng(32.7767, -96.797), LatLng(29.7604, -95.3698)),
    ("Sacramento → Reno", LatLng(38.5816, -121.4944), LatLng(39.5296, -119.8138)),
    ("Chicago → Indianapolis", LatLng(41.8781, -87.6298), LatLng(39.7684, -86.1581)),
]

for name, o, d in cases:
    primary = client._fetch_routes(o, d, dep, 32000, alternatives=2)
    print(f"\n=== {name} | HERE count={len(primary)} ===")
    keys = []
    for i, r in enumerate(primary):
        k80 = r.polyline[:80]
        k200 = r.polyline[:200]
        keys.append(k80)
        print(
            f"  route {i}: dist={r.distance_mi:.1f}mi dur={r.duration_seconds}s "
            f"poly_len={len(r.polyline)} key80_unique={keys.count(k80)==1}"
        )
        print(f"    key80={k80[:40]}...")
    print(f"  unique key80: {len(set(keys))} / {len(keys)}")
    full = client.fetch_three_distinct_routes(o, d, dep, 32000)
    print(f"  fetch_three_distinct_routes: {len(full)}")