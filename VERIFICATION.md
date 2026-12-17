# Manual verification (pre-submission)

Run backend (`python manage.py runserver`) and frontend (`npm run dev`). Set `HERE_API_KEY` in `.env` and `VITE_MAPTILER_KEY` in `frontend/.env.local`.

| # | Check | Pass |
|---|--------|------|
| 1 | Map tiles visible **before** planning (continental US) | |
| 2 | Type **Dallas** in origin — dropdown shows HERE suggestions | |
| 3 | Select **Houston** destination — labels update; no forced Chicago/Indy | |
| 4 | Plan trip — network payload uses selected lat/lng (not Chicago defaults) | |
| 5 | Three routes draw; map fits corridor; O/D pins visible | |
| 6 | Checkpoint click shows weather popup | |
| 7 | Heatmap slider 0–48h changes corridor colors | |
| 8 | Toggle Wind / Rain / Snow layers changes heatmap | |
| 9 | `pytest -q` in `backend/` passes | |

Record steps 1–8 in Loom for Spotter submission.