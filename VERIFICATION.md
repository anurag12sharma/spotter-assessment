# Manual verification (pre-submission)

Run backend (`python manage.py runserver`) and frontend (`npm run dev`). Set `HERE_API_KEY` in project `.env` (Vite reads parent via `envDir`) and `VITE_MAPTILER_KEY` there or in `frontend/.env.local`.

| # | Check | Pass |
|---|--------|------|
| 1 | **Full-bleed map** visible behind glass HUD; header + panels float over tiles | |
| 2 | Glass **live** cards show map refraction when panning/zooming | |
| 3 | Type **Dallas** in origin — suggestions list; pick **Houston** destination | |
| 4 | **GlassDateReel** + sliders; Plan — **GlassDialog** progress; toast on success | |
| 5 | Three routes; truck scrubber moves; checkpoints dim/ahead with timeline | |
| 6 | **RangeSlider** 0–max h changes heatmap; play adds map **pitch** (unless reduced motion) | |
| 7 | **GlassTabs** Wind / Rain / Snow change corridor layer | |
| 8 | Route **GlassTabs** on right (desktop); **mobile bottom sheet** (peek → Plan / Routes tabs) | |
| 9 | `pytest -q` in `backend/` passes | |

### Mobile (&lt;1024px width or phone)

| # | Check | Pass |
|---|--------|------|
| M1 | **Collapsed sheet** at bottom — map is usable (pan/zoom); header clears safe area | |
| M2 | Tap sheet → **Plan** tab; Dallas / Houston → plan succeeds; sheet can switch to **Routes** | |
| M3 | **Timeline** sits above the sheet; slider + play work; no horizontal page scroll | |
| M4 | Minimize sheet → peek bar only; route explanation dialog scrolls scorecard if needed | |
| M5 | Map pan/zoom feels responsive (lite mode: static glass, no live refraction on HUD) | |

DevTools: 390×844 and 360×800 before redeploy; physical Safari/Chrome on Firebase URL after deploy.

Liquid Glass files live in `frontend/src/components/liquid-glass/` — customize via props/classes only (do not edit shaders).

Record steps 1–8 in Loom for Spotter submission (desktop layout). Use mobile checks M1–M4 on a phone for responsive sign-off.