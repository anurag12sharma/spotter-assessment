# Loom walkthrough — full script (≈8 minutes)

**Live app:** https://spotter-assessment-518306.web.app/  
**Repo:** https://github.com/anurag12sharma/spotter-assessment  
**Loom:** https://www.loom.com/share/7085dd54db7f4490808db81372953733  
**Target length:** 5–10 minutes (aim for **7–9**; reviewers want UI + logic + deploy, not a feature tour of every pixel).

---

## What reviewers are scoring (keep this in your head)

| Weight | Show them |
|--------|-----------|
| **40%** | Three truck routes, weather at **ETA** checkpoints, thresholds + load rules, ranking / tie-break |
| **40%** | Map, route compare, checkpoint popups, **0–48h** corridor timeline + layers |
| **15%** | Django services, tests, API shape, caching |
| **5%** | README, DECISIONS, **this Loom**, hosted URL |

Your story in one sentence: *“A dispatcher picks origin, destination, departure, and load; we fetch three HERE truck paths, sample Open-Meteo at each checkpoint when the truck arrives, score wind/rain/snow with load-aware rules, rank routes safety-first, and visualize the corridor over the next 48 hours.”*

---

## Before you hit Record (15–20 min once)

### Environment

1. **Machine:** Laptop on power; close Slack/email/notifications.
2. **Browser:** Chrome or Edge, **one window**, zoom **100%**.
3. **Window size:** At least **1440×900** so you get the **desktop layout** (plan panel left, routes right, timeline on map). If your screen is smaller, use **1440×900** browser responsive mode *only if* Liquid Glass still looks acceptable — otherwise record on the widest display you have.
4. **Mic:** Quick Loom test clip; speak at a calm pace (this script is ~1,100 words ≈ 7–8 min).

### Warm up production (important)

1. Open https://spotter-assessment-518306.web.app/
2. Confirm **no** amber bar at the top (“Mock mode — set HERE_API_KEY…”). If you see it, fix Cloud Run secrets before recording.
3. Run **one full plan** (settings below) and wait until it finishes (**30–90 s** first time is normal). This caches Open-Meteo cells so the **recorded** plan feels snappier.
4. Optional: hard refresh, then record the **second** plan — or keep the first result on screen and start recording from the results view, then redo one plan on camera (more natural).

### Demo tour (optional)

- First visit shows **“How it works”** tour (6 cards). For a tight video either:
  - **A)** Dismiss it immediately (“I’ll skip the guided tour”), or  
  - **B)** Record **only** segment 0:00–0:45 using the tour for a polished intro, then dismiss.
- To reset tour: DevTools → Application → Local Storage → delete `spotter.demoTour.v1`.

### IDE tabs to have ready (for backend segment)

Open these **before** recording the code part; alt-tab quickly:

1. `backend/trips/domain/risk.py` (thresholds + load rules)
2. `backend/tests/test_risk.py` (boundary tests)
3. `DECISIONS.md`
4. `README.md` (Live URLs + stack)
5. Optional: https://spotter-assessment-518306.web.app/api/v1/health in a tab

### Trip settings (use the same every time on camera)

Reproducible, matches assessment docs and exercises ranking well:

| Field | Value |
|-------|--------|
| **Origin** | Chicago, IL (pick from autosuggest) |
| **Destination** | Indianapolis, IN |
| **Departure** | **Fix a time** — e.g. tomorrow at **2:00 PM** your local (say the date on camera once). Avoid “now + 2 hours” sliding between takes. |
| **Load** | **32,000 lb** (default slider) |
| **Checkpoint interval** | **25 mi** |
| **Plan** | Click once; let **Planning your trip** dialog run |

Backup trip if Chicago→Indy weather is boring (optional B-roll later): **Dallas → Houston**, same load/interval — calmer, good for UI-only shots.

---

## Recording structure (timeline)

| Time | Section |
|------|---------|
| 0:00–0:45 | Intro + problem |
| 0:45–2:15 | Plan trip (form + waiting dialog) |
| 2:15–4:30 | Results, map, checkpoints, recommendation |
| 4:30–6:00 | Heatmap timeline + layers |
| 6:00–7:30 | Backend, tests, deploy |
| 7:30–8:00 | Close + links |

---

## Script — word for word (adapt numbers to what’s on screen)

### 0:00–0:45 — Intro

**DO:** Show hosted URL in the address bar briefly, then full app with map visible.

**SAY:**

> Hi — this is my Spotter assessment: **weather-aware truck routing**.  
> The goal is what a dispatch tool would do: not “weather at the origin right now,” but **what the truck will hit along each route at the time it gets there** — then pick the safest reasonable path.  
> Stack is **React** on **Firebase Hosting**, **Django REST** on **Cloud Run**, **HERE** for truck routes, **Open-Meteo** for hourly forecasts.  
> Everything you’ll see is live at **spotter-assessment-518306.web.app**.

*(If tour is open: “There’s a short in-app tour; I’ll close it and run a real trip.” → dismiss.)*

---

### 0:45–2:15 — Plan the trip

**DO:**

1. Point at **left panel → Plan Trip**.
2. Type **Chicago** in Origin → pick **Chicago, IL** from list.
3. Type **Indianapolis** in Destination → pick **Indianapolis, IN**.
4. Set **departure** with the date reel (say the date/time aloud).
5. Leave load **32,000 lb**, interval **25 mi**.
6. Click **Plan trip** (submit).

**SAY:**

> I enter origin, destination, **departure time**, **cargo weight in pounds**, and how often to sample the road — **10, 25, or 50 miles**.  
> Weight matters because we send **gross vehicle weight** to HERE — empty tractor-trailer plus load — and because **wind load rules** can bump risk or block travel on heavy freight.  
> When I plan, the backend asks HERE for up to **three distinct truck routes**, places checkpoints along the polyline by **driven distance**, and computes an **ETA** at each stop.

**DO:** While **Planning your trip** modal runs, read the stage labels aloud as they advance:

**SAY:**

> You’ll see the pipeline: truck routes from HERE → checkpoints along each path → **forecast at ETA** from Open-Meteo → risk and **ranking**.  
> First request can take up to about a minute while we batch weather; after that, caching helps.

**DO:** When toast **“Route planned — Recommended: Route X”** appears and routes panel fills, pause half a second.

---

### 2:15–4:30 — Routes, ranking, map

**DO:** Focus **right panel → Your routes**.

**SAY:**

> We get **three route cards**. The green block is the **recommended** route. The headline reason comes from the first **tie-break** that separated it from the runner-up — things like **severe miles**, **high miles**, **average risk**, and only then **travel time**.  
> We also treat **No Travel** miles as worse than severe — that’s documented in DECISIONS.md — because it’s an operational hard stop.

**DO:** On the recommended card, point at **Route X · recommended** badge and the **win summary** (icons for severe/high/time/etc.). Read the **actual** decisive line on screen (e.g. “Less severe weather” / “Fewer high-risk miles”).

**SAY (tailor to UI):**

> Here Route **[winner]** wins on **[criterion you see]** versus Route **[runner-up]**.  
> If a route were **faster** but had more **severe or high-risk miles**, we’d still prefer the safer one — speed is the **last** tie-break, not the first.

**DO:** Click **“How we chose this route”** (Route explanation dialog).

**SAY:**

> The explanation dialog is intentional transparency: trip inputs, gross weight sent to HERE, checkpoint spacing, ranking table for all three routes, threshold reference, and an **example checkpoint** showing wind gust vs rain vs snow tiers and the **worst-of** composite.

**DO:** Scroll to **example checkpoint** and **ranking table**; close dialog.

**DO:** Use **Preview on map** tabs — **Route A / B / C**. Click a **non-winning** route, then back to recommended.

**SAY:**

> Switching routes re-colors the selected polyline by **checkpoint risk** and updates the detail card — drive time, distance, elevated miles, and **watch along route** if there’s a bad checkpoint.

**DO:** On the **map**:

1. Zoom so all three routes visible.
2. Click a **checkpoint dot** on the selected route — popup with ETA, wind (note **gust** label if shown), rain, snow, composite risk.
3. If there’s a **decision / deciding stop** callout on the map (strong weather along winner), point at it.

**SAY:**

> Checkpoints are sampled every **25 miles** along the **route geometry**, not straight-line.  
> Weather is the **first hourly Open-Meteo timestep whose hour starts at or on after** the checkpoint ETA.  
> Missing data or beyond **48 hours** stays **unknown** — gray — we **never** treat that as low risk.

**DO:** Briefly pan/zoom the map (optional: mention glass panels over the basemap).

---

### 4:30–6:00 — Corridor timeline & heatmap

**DO:** Bottom **Timeline** card on the map.

**SAY:**

> Below the map is a **0–48 hour** timeline from departure. The scrubber moves hazard along the **corridor** — not a separate API call per tick; the plan response includes precomputed slices.  
> The blue band is **time on the road**; after you pass arrival, you’re looking at **forecast along the corridor later** — useful context even after the truck would have finished.

**DO:**

1. Drag **Hours from departure** slowly from **0** to about **mid-drive**, then toward **48h**.
2. Tap **Play** once (map may tilt slightly unless reduced-motion).
3. Switch **Colors on the map**: **Hazard** → **Wind** → **Rain** → **Snow**.

**SAY:**

> I can scrub hour-by-hour or press play, and switch layers — composite hazard versus individual fields.  
> This is the corridor heatmap from the assessment brief: same time axis as dispatch planning, tied to **departure time**.

**DO:** Stop play; return layer to **Hazard**; leave recommended route selected.

---

### 6:00–7:30 — Engineering & deploy

**DO:** Alt-tab to IDE / GitHub.

**SAY:**

> On the backend, risk is **pure Python** — no HTTP in the unit tests — in `risk.py`: wind, rain, snow tiers, **load rules**, worst-of composite, distance-weighted **risk miles** and **average risk**, then lexicographic ranking.  
> `test_risk.py` is table-driven on **every threshold boundary** plus load combinations.

**DO:** Show `test_risk.py` parametrized cases briefly; scroll `DECISIONS.md` threshold table.

**SAY:**

> DECISIONS.md is the reviewer cheat sheet: hour-pick rule, inclusivity at boundaries, ranking order, HERE weight formula, unknown weather policy, and **0.1 degree** weather dedupe with cache.  
> API is a single main endpoint — `POST /api/v1/trips/plan` — plus health and autosuggest; OpenAPI via drf-spectacular locally.

**DO:** Show README stack + deploy lines; optional flash health tab:

`https://spotter-assessment-518306.web.app/api/v1/health`

**SAY:**

> Production is **GCP**: container on **Cloud Run**, secrets in **Secret Manager**, frontend on **Firebase Hosting** with `/api` rewritten to Cloud Run. CI on GitHub runs **pytest** and a production **frontend build**.

---

### 7:30–8:00 — Close

**DO:** Return to browser on the planned trip; show header chip with corridor names.

**SAY:**

> That’s the assessment build: three truck routes, ETA-aligned weather, explicit risk and ranking, and a map-first dispatch UI with a 48-hour corridor view.  
> Links: **GitHub** github.com/anurag12sharma/spotter-assessment, **live app** spotter-assessment-518306.web.app, and this walkthrough.  
> Thanks for watching.

**DO:** Stop recording.

---

## Power moments (don’t skip)

1. **Tie-break in plain English** — read the win card + one line from explanation dialog (scores the **40% algorithm** section).
2. **One checkpoint popup** with gust/rain/snow and composite color (proves ETA sampling).
3. **Timeline scrub + one layer change** (scores **40% UI/map**).
4. **test_risk.py + DECISIONS.md** (scores **15% code**).
5. **Cloud Run + Firebase** mention (scores **5% docs/deploy**).

---

## If something goes wrong on camera

| Problem | What to say / do |
|---------|------------------|
| Plan &gt; 90 s | “Open-Meteo is fetching many cells; production caches ~15 minutes per cell.” Keep modal on screen; don’t click again. |
| Plan fails | Read toast; try health URL; if needed, cut to pre-warmed results already on screen and continue from results section. |
| Only 2 routes | “HERE sometimes returns fewer alternates; we add deterministic via points to reach three when possible.” |
| All low risk | “Today’s forecast is mild; the logic still ranks on severe/high/average/time — I’ll open the explanation table.” Open dialog → ranking rows. |
| Tour pops mid-demo | Close it; “That’s the onboarding tour — back to the planned routes.” |

---

## Optional 60-second encore (only if under 5 min)

Run second plan: **Load 45,000 lb**, same corridor, mention **wind load rules** (e.g. 45–54 mph winds → no travel above 30k lb). Only if you have time left in the 10-minute cap.

---

## After upload

1. ~~Paste Loom link into **README.md**~~ — done.  
2. Paste **GitHub + hosted + Loom** into Spotter application form (if not already).  
3. Watch once at 1.25×: audio clear, on-screen text readable, decisive factor legible.

---

## Short teleprompter card (glue phrases)

- “Weather at **arrival**, not at the dock right now.”  
- “**Worst of** wind-after-load, rain, and snow per checkpoint.”  
- “**Safety first** ranking; time is last.”  
- “**Unknown** forecast is not low risk.”  
- “One **`plan`** API returns routes, checkpoints, winner, and heatmap.”

Good luck — you’ve already shipped the hard part (live GCP). This video is showing the thinking you built.