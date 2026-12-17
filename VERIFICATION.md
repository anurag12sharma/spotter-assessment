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
| 8 | Route **GlassTabs** on right (desktop); mobile stacked glass cards | |
| 9 | `pytest -q` in `backend/` passes | |

Liquid Glass files live in `frontend/src/components/liquid-glass/` — customize via props/classes only (do not edit shaders).

Record steps 1–8 in Loom for Spotter submission.