# Project Plan

**Status**: Awaiting Integration
**Created**: 2026-11-25
**Mode**: NEW

---

## 1. Project Overview

**Goal**: Build a cinematic annual Letterboxd Wrapped experience that turns a verified account holder's own diary or a user-provided Letterboxd export into colorful totals, trends, rankings, streaks, and shareable summary images.

**App Type**: SPA + API

**API Login**: No

**Mode**: NEW

**Deployment Plan**: No deployment plan found

---

## 2. Backend - Django

| Component | Technology |
|-----------|-----------|
| **Language** | Python |
| **Runtime** | CPython |
| **Framework** | Django |
| **Package Manager** | pip |
| **Test Runner** | pytest |
| **Mocking Library** | unittest.mock |
| **Test Command** | python -m pytest |
| **Orchestration** | docker-compose |

The Django API accepts a Letterboxd CSV export or an explicitly authorized public diary source, normalizes records, validates ownership/access policy inputs, and calculates wrapped metrics. Processing is ephemeral: diary rows are held only for the request lifetime and are not persisted. Automated retrieval remains disabled unless a documented public method is verified for the specific account holder and current access terms; username entry alone is never treated as ownership proof.

---

## 3. Frontend - Web App

| Component | Technology |
|-----------|-----------|
| **Language** | TypeScript |
| **Framework** | React + Vite |
| **Package Manager** | npm |
| **Test Runner** | vitest |
| **Mocking Library** | vi.mock |
| **Test Command** | npm test |

The frontend provides the upload/import flow, animated wrapped cards, metric detail views, a copyable summary, and downloadable PNG images.

---

## 4. Services Required

| Azure Service | Role in App | Environment Variable | Default Value (Local) | Classification |
|---------------|------------|---------------------|----------------------|----------------|
| Azure App Service | Hosts the Django API and serves wrapping calculations | `DJANGO_ALLOWED_HOSTS` | `localhost` | Essential |
| Azure Static Web Apps | Hosts and routes the React web application | `VITE_API_BASE_URL` | `http://localhost:8000` | Essential |

No datastore or blob storage is required. The app retains no uploaded exports or generated images; exports and image downloads stay in the user's browser.

---

## 5. Prerequisites

### Run

| Tool | Service(s) | Installed | Version |
|------|------------|-----------|---------|
| Node.js | frontend | ✅ | v22.14.0 |
| npm | frontend | ✅ | npm |
| Python | backend | ✅ | Python 3.13.2 |
| pip | backend | ✅ | pip 26.0.1 |

### Debug

| Tool | Service(s) | Installed | Version |
|------|------------|-----------|---------|
| Chrome | frontend | ✅ | 158.0.8127.37 |
| `ms-python.python` | backend | ✅ | 2026.10.0-win32-x64 |
| `ms-python.debugpy` | backend | ✅ | 2026.6.0-win32-x64 |

---

## 6. Design System & UI

**Component Library**: Fluent UI v9
**Style Direction**: A bold cinematic dashboard inspired by a neon film festival: deep navy surfaces, saturated coral and amber accents, oversized editorial typography, poster-like film cards, and crisp one-line data storytelling.
**Typography**: Segoe UI Variable, system-ui

### Color Palette

| Token | Hex | Usage |
|-------|-----|-------|
| `primary` | `#FF5C5C` | Primary import and generate actions; active year controls |
| `accent`  | `#FFC857` | Ratings, streak highlights, and celebratory wrapped details |
| `surface` | `#111827` | App and wrapped-story backgrounds |
| `text`    | `#F9FAFB` | Headings and primary values |
| `muted`   | `#A7B0C0` | Captions, metadata, and secondary statistics |
| `border`  | `#334155` | Cards, inputs, dividers, and poster frames |

### Pages

| Page | Route | Purpose | Layout |
|------|-------|---------|--------|
| Wrapped | `/` | Show an account holder's annual Letterboxd story and downloadable summary | header, hero, grid, card-grid, actions |
| Data Import | `/import` | Import a Letterboxd export or enter manual fallback data | header, form, two-column(a+b), actions |

### Sample Content

```
Wrapped — watched films:
| Title | Year | Rating | Logged |
| The Brutalist | 2024 | 5 stars | 2025-01-18 |
| Perfect Days | 2023 | 4.5 stars | 2025-03-06 |
| The Wild Robot | 2024 | 4 stars | 2025-07-21 |
| Aftersun | 2022 | 5 stars | 2025-11-02 |
| Anatomy of a Fall | 2023 | 4.5 stars | 2025-12-14 |

Data Import — field: Letterboxd export CSV · field: Username ownership challenge · field: Year: 2025
```

---

## 7. Project Structure

```
letterboxd-wrapped/
├── .azure/
│   └── project-plan.md
├── services/
│   ├── letterboxd-api/
│   │   ├── manage.py
│   │   ├── config/
│   │   ├── wrapped/
│   │   ├── tests/
│   │   └── requirements.txt
│   └── letterboxd-web/
│       ├── package.json
│       ├── vite.config.ts
│       └── src/
│           ├── api/
│           ├── components/
│           ├── pages/
│           └── utils/
├── .env.example
├── docker-compose.yml
└── package.json
```

---

## 8. Route Definitions

| # | Method | Path | Description | Request Body | Response Body | Status Codes |
|---|--------|------|-------------|-------------|--------------|-------------|
| 1 | GET | `/api/health` | Health check | — | `{ status, services }` | 200, 503 |
| 2 | POST | `/api/wrapped/import` | Parse and validate a user-provided Letterboxd export | multipart CSV | `{ year, stats, rankings, streaks }` | 200, 422 |
| 3 | POST | `/api/wrapped/manual` | Calculate wrapped data from manual diary entries | `{ year, entries }` | `{ year, stats, rankings, streaks }` | 200, 422 |
| 4 | POST | `/api/wrapped/public` | Retrieve the verified account holder's own permitted public diary data | `{ username, ownershipProof, year }` | `{ year, stats, rankings, streaks }` | 200, 403, 422, 503 |

---

## 9. Next Steps

1. Run **azure-project-scaffold** to execute this plan
2. Run **azure-project-integrate** to wire the frontend to live data, smoke-test the backend, and create the migrations
3. Run **azure-debug-plan** → **azure-debug-generate** for Docker emulators and VS Code debugging
4. Run the **azure-deploy** agent when ready; it uses **azure-app-onboard** for architecture, cost estimation, IaC generation, provisioning, and health verification
