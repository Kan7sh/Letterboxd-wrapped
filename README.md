# Reel Year

A private, browser-first annual film recap built from a Letterboxd diary export or manual entries. The approved setup uses a React + TypeScript frontend and a separate Django API. No database or Azure resources are provisioned.

## Run locally

### Frontend

```powershell
cd frontend
npm install
npm run dev
```

### API (optional, retrieval remains disabled)

```powershell
cd backend
python -m venv .venv
# Windows: .venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
python manage.py runserver 8000
```

The API health check is `GET /api/health/`. `POST /api/diary/preview/` accepts a JSON body such as `{"username":"demo_user","year":2025}` and returns sample diary entries using the future response shape. This endpoint is a local mock only: it does not fetch or contact Letterboxd. Username retrieval and ownership-verification endpoints deliberately fail closed; no challenges are issued, and the app does not use logins, cookies, private endpoints, or scraping.

The preview response has `source`, `profile`, `entries`, and `notice` fields. Each entry contains `title`, `watched_at` (`YYYY-MM-DD`), `rating`, `runtime_minutes`, `release_year`, and `poster_url` (currently `null`). Replace the fixture response only with an authorized data source; keep image URLs limited to assets you are permitted to use.

## Use your own diary

Export your Letterboxd data and select the `diary.csv` file. The CSV is read in the browser only; entries are normalized and analyzed locally. Alternatively add films manually. Runtime totals only include entries with a known runtime and are labeled as incomplete when some are missing. Data is not persisted by the app.

## Validation

```powershell
cd frontend
npm test
npm run build
cd ..\backend
python manage.py test config.tests
```

The app is not affiliated with Letterboxd. Review all generated code and deployment settings before production use.
