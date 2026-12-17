# Engineering decisions

## ETA → forecast hour

Open-Meteo hourly fields represent conditions over the preceding hour. For a checkpoint ETA, we select the **first hourly timestep whose start is ≥ ETA** (UTC, floored to the hour). This avoids using weather that ends before the truck arrives.

## Risk threshold boundaries

Lower bounds are **inclusive** when tiers meet:

| Variable | Moderate | High | Severe | No Travel |
|----------|----------|------|--------|-----------|
| Wind gust (mph) | ≥25 | ≥35 | ≥45 | ≥55 |
| Rain (in/hr) | ≥0.10 | ≥0.25 | ≥0.50 | >1.00 |
| Snow (in/hr) | ≥0.5 | ≥1.0 | ≥2.0 | >3.0 |

Exactly 1.00 in/hr rain and 3.0 in/hr snow are **Severe**.

## Wind field

Use **wind gusts** when present; otherwise sustained `wind_speed_10m`, surfaced in the UI.

## Load rules

Applied from raw wind speed (mph): ≥55 → No Travel; 45–54 with load >30,000 lb → No Travel; 35–44 with load >40,000 lb → at least Severe.

## Composite checkpoint risk

**Worst-of** wind (after load rules), rain, and snow.

## Route miles per tier

Each checkpoint owns half the distance to its neighbors so risk-weighted miles sum to route length.

## Ranking

1. Fewest No Travel miles (operational guard; worse than Severe)
2. Fewest Severe miles
3. Fewest High miles
4. Lowest distance-weighted average risk
5. Shortest travel time

The API returns `recommendation_reason` citing the first decisive tie-break.

## HERE truck weight

`vehicle[currentWeight]` = (load lb + 35,000 lb empty truck) converted to kg.

## Unknown weather

Beyond 48h forecast or missing values → `unknown` risk styling; never defaulted to Low.

## Weather cache

Requests deduped by coordinates rounded to **0.1°** (~7 mi), cached 15 minutes (locmem locally; Redis optional via `REDIS_URL`).