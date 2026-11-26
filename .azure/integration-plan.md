# Integration hand-off

- **Backend:** `backend/`; install `python -m pip install -r requirements.txt`; run `python manage.py runserver 8000`; health `GET /api/health/`.
- **Frontend:** `frontend/`; install `npm install`; dev `npm run dev`; build `npm run build`.
- **Data flow:** diary CSV parsing, validation, normalization, stats, summary copy, and PNG slide generation happen in-browser (`frontend/src/stats.ts`, `frontend/src/App.tsx`). No live diary client, mock data, or data-transfer seam exists.
- **Routes:** `GET /api/health/`; `GET /api/retrieval/status/`; `POST /api/ownership/challenges/` (always disabled); `POST /api/ownership/verify/` (always disabled).
- **Retrieval:** Keep disabled unless the specific public method is verified as authorized. Do not fetch profiles or diary entries. Username alone is never proof; no arbitrary users, credentials, cookies, private endpoints, or circumvention.
- **Database:** none (Django dummy backend); no migrations and NO seed data. No user-data persistence or request-body logging.
- **Types:** frontend types in `frontend/src/types.ts`; no cross-service shared package or import alias.
- **Services:** React frontend (Essential); Django API (Enhancement, currently fail-closed). No Azure provisioning.
