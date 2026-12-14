# WEDLY — Digital Wedding Invitation Maker Platform

**Tagline:** *Create Your Beautiful Wedding Story*

WEDLY is a **100% free**, production-ready full-stack SaaS web application for designing, customizing, publishing, sharing, and exporting interactive multi-page digital wedding invitations with integrated RSVP management, guest lists, moderated guest wishes, Cloudinary image galleries, and a complete Admin Panel.

> **100% Free Platform Guarantee:** All templates, editor tools, illustrations, unlimited invitations, RSVP management, public sharing, and high-resolution exports (PDF, PNG, JPG, ZIP) are freely accessible to every registered user with zero subscriptions, paywalls, watermarks, or checkout flows.

---

## Table of Contents

1. [Features](#features)
2. [Technology Stack](#technology-stack)
3. [Folder Structure](#folder-structure)
4. [Local Installation](#local-installation)
5. [Environment Setup](#environment-setup)
6. [Database Setup & Migrations](#database-setup--migrations)
7. [Backend & Frontend Run Instructions](#backend--frontend-run-instructions)
8. [Admin Setup](#admin-setup)
9. [Production Deployment (Vercel + Render + Managed MySQL + Cloudinary)](#production-deployment)
10. [Custom Domain, DNS & HTTPS Setup](#custom-domain-dns--https-setup)
11. [Production SEO, Routing & Monitoring](#production-seo-routing--monitoring)
12. [Backup & Recovery Strategy](#backup--recovery-strategy)
13. [Testing](#testing)
14. [Troubleshooting](#troubleshooting)

---

## Features

- **Public Editorial Website & Template Marketplace:** Responsive homepage, 12 cultural & modern categories (Bengali, Traditional, Indian, Islamic, Hindu, Modern, Minimal, Royal, Floral, Luxury, Engagement, Anniversary), 12+ seeded multi-page illustrated templates, search, sorting, favorites, and mobile/desktop preview.
- **Canva-Style Multi-Page Invitation Studio Editor:**
  - Drag/drop, 8-point resize, rotation, alignment snap guides, grid overlay, zoom, fit-to-screen, copy/paste/duplicate, keyboard arrow nudging, and full undo/redo (`Ctrl+Z`, `Ctrl+Shift+Z`).
  - Native **English & Bengali** typography (`Noto Serif Bengali`, `Noto Sans Bengali`, `Hind Siliguri`, `Playfair Display`, `Cormorant Garamond`, `Lato`, `Poppins`).
  - Dynamic SVG wedding illustrations, floral corners, alpana borders, layer manager (lock, hide, rename, reorder z-index), per-page backgrounds, and `react-easy-crop` image cropping via Cloudinary.
  - Debounced autosave with offline local-draft recovery.
- **Public Digital Invitation Experience (`/invite/:slug`):**
  - Animated opening envelope overlay, vertically scrollable & page-flip views, live countdown timer, multi-ceremony schedule (Haldi, Mehendi, Nikah, Subho Bibaho, Reception, Walima), Google Maps directions, `.ics` Add-to-Calendar export, couple photo lightbox, background music toggle, WhatsApp/Facebook/Telegram/Native Share links, and server-rendered Open Graph link previews.
- **RSVP & Guest Management:** Rate-limited RSVP form (`Joyfully Accept`, `Regretfully Decline`, `Maybe`), event-specific attendance, optional RSVP deadlines, guest directory with groups & CSV import/export, moderated guest wishes, and real-time Recharts analytics.
- **Export Engine:** Unlimited high-resolution **PDF** (`Digital`, `A4`, `A5`, `A6`, `Custom`), **PNG** (`1x`–`4x`), **JPG** (`quality` & background), and **ZIP** downloads without watermarks.
- **Admin Studio & CMS:** Role-protected Admin Portal (`/admin/login`, `/admin`, `/admin/templates`, `/admin/users`) for managing users, templates (visual Template Studio), categories, assets, invitations moderation, guest wishes, FAQ/testimonials/website settings, and audit activity logs.

---

## Technology Stack

- **Frontend:** React 18, Vite 7, Tailwind CSS, Framer Motion, Lucide React, Axios, `html-to-image`, `jspdf`, `jszip`, `react-easy-crop`, Vitest + React Testing Library
- **Backend:** Python, FastAPI, SQLAlchemy ORM, Alembic Migrations, Pydantic v2, PyJWT, Bcrypt, Gunicorn + Uvicorn
- **Database:** MySQL 8+ (`mysql+pymysql`) with SQLAlchemy connection pooling (`pool_pre_ping=True`, `pool_size=10`, `max_overflow=20`)
- **Media Storage:** Cloudinary (backend-authenticated uploads, MIME/extension/dimension validation, decompression bomb protection)
- **Authentication:** JWT Bearer tokens + optional Google OAuth 2.0 + optional SMTP password reset

---

## Folder Structure

```text
WEDLY/
├── render.yaml                       # Render deployment Blueprint (Python FastAPI service)
├── README.md
├── backend/
│   ├── alembic/                      # Database schema migrations (0001..0006)
│   ├── app/
│   │   ├── api/
│   │   │   ├── deps.py               # JWT & Admin RBAC dependencies
│   │   │   └── routes/               # auth, users, templates, invitations, public, guests, uploads, dashboard, admin
│   │   ├── core/                     # config.py (env validation), security.py, responses.py, rate_limit.py
│   │   ├── db/                       # session.py, seed.py
│   │   ├── models/                   # SQLAlchemy ORM models
│   │   ├── schemas/                  # Pydantic v2 schemas
│   │   ├── services/                 # cloudinary_service.py, seo_service.py, invitation_service.py
│   │   └── main.py                   # FastAPI entrypoint, security middleware, /health, SSR OG routes
│   ├── scripts/
│   │   ├── init_db.py                # DB connection check, Alembic upgrade head, idempotent seed
│   │   └── backup_restore.py         # mysqldump & portable JSON backup/restore/verification utility
│   ├── tests/                        # Pytest backend API & security test suite
│   ├── alembic.ini
│   ├── Dockerfile                    # Container build for FastAPI + Gunicorn + MySQL client
│   ├── Procfile                      # Production WSGI/ASGI start command
│   ├── requirements.txt
│   └── .env.example
└── frontend/
    ├── public/
    │   ├── favicon.svg               # WEDLY brand favicon
    │   └── robots.txt                # Search crawler allow/disallow directives
    ├── src/
    │   ├── components/               # common, layout, editor, export, invitation, sharing, dashboard, admin
    │   ├── contexts/                 # AuthContext, ToastContext
    │   ├── editor/                   # JSON template & element engine
    │   ├── hooks/                    # useAutoSave, useDebounce, useDocumentMeta, useEditorHistory, usePublicSettings
    │   ├── pages/                    # Home, Templates, Preview, Auth, Dashboard, Editor, PublicInvite, Admin
    │   ├── services/                 # api.js (Axios + client error reporting), exportService.js
    │   └── tests/                    # Vitest + React Testing Library specs
    ├── index.html
    ├── package.json
    ├── tailwind.config.js
    ├── vercel.json                   # Vercel SPA rewrites, security headers, cache & X-Robots-Tag rules
    ├── vite.config.js                # Manual chunk splitting & Vitest configuration
    └── .env.example
```

---

## Local Installation

Prerequisites:
- **Node.js** 18+ and **npm**
- **Python** 3.11+
- **MySQL** 8.0+

Clone the repository and enter the project directory:
```bash
git clone <your-repo-url> WEDLY
cd WEDLY
```

---

## Environment Setup

### Backend (`backend/.env`)
```bash
cd backend
cp .env.example .env
```

Required production keys (also supports `JWT_SECRET_KEY` / `JWT_ALGORITHM` aliases):
```env
APP_NAME=WEDLY
APP_ENV=development
DEBUG=true
STRICT_PRODUCTION_CONFIG=false

SECRET_KEY=replace-with-random-64-char-hex-string
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=1440

DATABASE_URL=mysql+pymysql://wedly_user:STRONG_PASSWORD@localhost:3306/wedly?charset=utf8mb4
AUTO_CREATE_DB=true
AUTO_SEED_DATA=true

FRONTEND_URL=http://localhost:5173
BACKEND_URL=http://localhost:8000
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173

CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

ADMIN_NAME=WEDLY Administrator
ADMIN_EMAIL=admin@yourdomain.com
ADMIN_PASSWORD=ReplaceWithStrongAdminPassword123!
```

### Frontend (`frontend/.env`)
```bash
cd frontend
cp .env.example .env
```

```env
VITE_API_BASE_URL=http://localhost:8000/api
VITE_GOOGLE_CLIENT_ID=
```

> **Security Note:** Never put `CLOUDINARY_API_SECRET`, `SECRET_KEY`, `ADMIN_PASSWORD`, or `DATABASE_URL` in `frontend/.env` or any `VITE_*` variable.

---

## Database Setup & Migrations

1. Create a MySQL 8+ database & dedicated least-privilege user:
   ```sql
   CREATE DATABASE wedly CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER 'wedly_user'@'%' IDENTIFIED BY 'STRONG_PASSWORD';
   GRANT ALL PRIVILEGES ON wedly.* TO 'wedly_user'@'%';
   FLUSH PRIVILEGES;
   ```
2. Run migrations and verify initial seed data cleanly:
   ```bash
   cd backend
   .venv\Scripts\python.exe scripts/init_db.py
   # Or run Alembic directly:
   alembic upgrade head
   ```

---

## Backend & Frontend Run Instructions

### Start Backend (Development)
```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```
- Swagger API Docs (when enabled): `http://127.0.0.1:8000/docs`
- Health Probe: `http://127.0.0.1:8000/health`

### Start Frontend (Development)
```bash
cd frontend
npm install
npm run dev -- --port 5173
```
Visit `http://localhost:5173`.

---

## Admin Setup

1. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `backend/.env` before starting the backend (or running `python scripts/init_db.py`).
2. Start the server; `seed_initial_data()` creates the admin account with bcrypt password hashing if it does not already exist.
3. Sign in at `/admin/login`. Regular registration (`/register`) always creates standard `user` accounts and cannot elevate roles.

---

## Production Deployment

### 1. MySQL Database (Managed MySQL 8+)
Deploy a managed MySQL 8+ instance (e.g., AWS RDS MySQL, Google Cloud SQL MySQL, Azure Database for MySQL, DigitalOcean Managed MySQL, Aiven, or Railway MySQL):
- Enable TLS/SSL connections and automated daily snapshots (7–30 day retention).
- Copy the MySQL connection string into `DATABASE_URL`:
  ```env
  DATABASE_URL=mysql+pymysql://<user>:<password>@<mysql-host>:3306/wedly?charset=utf8mb4
  ```
- Keep `AUTO_CREATE_DB=false` in production and run `alembic upgrade head` cleanly during release startup (configured automatically in `render.yaml` and `backend/Dockerfile`).

### 2. Cloudinary Media Setup
1. Create a Cloudinary account and copy `Cloud Name`, `API Key`, and `API Secret` into backend environment variables (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`).
2. All couple photo uploads, template thumbnails, and custom backgrounds validate `.jpg`/`.jpeg`/`.png`/`.webp` extensions, MIME headers, Pillow decode integrity, max `8000x8000` dimensions, and 5 MB size limits on FastAPI before uploading over TLS to Cloudinary.

### 3. Backend Hosting (Render — via `render.yaml` or `backend/Dockerfile`)
1. Push the repository to GitHub/GitLab (ensure `.env` is ignored; `.gitignore` excludes `.env`).
2. In **Render**, create a **Blueprint** from `render.yaml` (or create a **Web Service** rooted at `backend`):
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `alembic upgrade head && gunicorn -k uvicorn.workers.UvicornWorker app.main:app --bind 0.0.0.0:$PORT --workers 2 --timeout 120 --forwarded-allow-ips='*'`
   - **Health Check Path:** `/health`
3. Configure production environment variables on Render:
   - `APP_ENV=production`
   - `DEBUG=false`
   - `STRICT_PRODUCTION_CONFIG=true`
   - `SECRET_KEY` (64+ char random hex)
   - `DATABASE_URL` (production MySQL URI)
   - `FRONTEND_URL=https://www.yourdomain.com`
   - `BACKEND_URL=https://api.yourdomain.com`
   - `CORS_ORIGINS=https://www.yourdomain.com,https://yourdomain.com`
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD`
   - Optional: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `SMTP_*`

### 4. Frontend Hosting (Vercel — via `frontend/vercel.json`)
1. Import the repository into **Vercel** and set **Root Directory** to `frontend`.
2. Build settings (auto-detected from `frontend/vercel.json`):
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Add Vercel Environment Variables:
   - `VITE_API_BASE_URL=https://api.yourdomain.com/api`
   - `VITE_GOOGLE_CLIENT_ID=<your-google-oauth-client-id>` (if enabled)
4. `frontend/vercel.json` ensures every nested route (`/`, `/templates`, `/templates/:id`, `/login`, `/register`, `/dashboard`, `/dashboard/invitations`, `/dashboard/invitations/:id/edit`, `/invite/:slug`, `/admin`, `/admin/templates`, `/admin/users`) resolves cleanly on browser refresh without 404s, sets security headers, caches `/assets/*`, and applies `X-Robots-Tag: noindex, nofollow` to private routes.

---

## Custom Domain, DNS & HTTPS Setup

Configure your DNS provider (e.g., Cloudflare DNS or registrar DNS):

1. **Frontend Custom Domain (`www.yourdomain.com` & apex `yourdomain.com`) on Vercel:**
   - Add `www.yourdomain.com` and `yourdomain.com` in **Vercel Project → Settings → Domains**.
   - Create DNS records provided by Vercel:
     - Apex `@`: `A` record → `76.76.21.21` (or registrar ALIAS/ANAME if supported)
     - Subdomain `www`: `CNAME` record → `cname.vercel-dns.com`
   - Vercel automatically provisions and renews **Let's Encrypt HTTPS/TLS certificates** and enforces HTTPS redirects.
2. **Backend API Custom Domain (`api.yourdomain.com`) on Render:**
   - Add `api.yourdomain.com` in **Render Service → Settings → Custom Domains**.
   - Create DNS `CNAME` record for `api` → `<your-render-service>.onrender.com`.
   - Render verifies DNS and provisions managed HTTPS/TLS certificates automatically.
3. **Google OAuth Production Origins (if using Google Login):**
   - In Google Cloud Console → **Credentials → OAuth 2.0 Client ID**:
     - Authorized JavaScript origins: `https://www.yourdomain.com`, `https://yourdomain.com`
     - Authorized redirect URIs: `https://www.yourdomain.com`

---

## Production SEO, Routing & Monitoring

- **Health Endpoint (`GET /health`):** Actively probes SQL connectivity (`SELECT 1`) and returns HTTP `200` (`{"status": "ok", "database": "connected", "storage": "..."}`) or HTTP `503` (`{"status": "degraded"}`) with zero leaked secrets. Point UptimeRobot / Better Stack / Render Health Checks to `https://api.yourdomain.com/health`.
- **SEO & Crawling:**
  - `frontend/public/robots.txt` + `GET /robots.txt` disallow `/dashboard`, `/editor`, `/admin`, `/login`, `/register`, and `/api/`.
  - `GET /sitemap.xml` dynamically indexes published templates and published `/invite/:slug` URLs.
  - Private UI pages (`DashboardPage`, `EditorPage`, `AdminPage`, `AdminLoginPage`, `AuthPages`) set `<meta name="robots" content="noindex, nofollow" />` in addition to `X-Robots-Tag` headers in `frontend/vercel.json`.
- **Error Monitoring:** Unhandled API exceptions return sanitized `500 INTERNAL_SERVER_ERROR` JSON responses while logging structured server traces; critical frontend UI/5xx failures report PII-redacted summaries (`emails` and `Bearer` tokens stripped) to `POST /api/public/client-errors`.

---

## Backup & Recovery Strategy

1. **Automated Managed Snapshots:** Enable daily automated MySQL snapshots on your cloud database provider with at least 14–30 days of point-in-time retention.
2. **Logical MySQL Dump (`mysqldump`):**
   ```bash
   # Backup
   python backend/scripts/backup_restore.py backup --native-mysql --output backups/wedly_$(date +%F).sql

   # Direct mysqldump
   mysqldump -h <host> -P 3306 -u wedly_user -p --single-transaction --routines --triggers wedly > wedly_backup.sql

   # Restore into a fresh database
   mysql -h <host> -P 3306 -u wedly_user -p wedly_restored < wedly_backup.sql
   ```
3. **Portable Cross-Database Backup & Restore Test:**
   ```bash
   cd backend
   python scripts/backup_restore.py backup --output backups/wedly_snapshot.json
   python scripts/backup_restore.py restore --input backups/wedly_snapshot.json --target-url "mysql+pymysql://user:pass@staging-host:3306/wedly_staging?charset=utf8mb4"
   ```
4. **Migration Recovery:** Never drop production tables directly; test new Alembic revisions on a staging clone restored from the latest snapshot before running `alembic upgrade head`.
5. **Cloudinary Assets:** Enable Cloudinary backup/auto-moderation settings or periodic Media Library archive exports for user-uploaded assets.

---

## Testing

### Backend Automated Suite (Pytest + FastAPI TestClient)
```bash
cd backend
.\.venv\Scripts\python.exe -m pytest tests -v
```

### Frontend Automated Suite (Vitest + React Testing Library)
```bash
cd frontend
npm test
```

### Frontend Production Build
```bash
cd frontend
npm run build
```

---

## Troubleshooting

- **`SECRET_KEY/JWT_SECRET_KEY must be a strong random secret` on startup:** Set `SECRET_KEY` (32+ random characters) in Render/backend `.env` when `APP_ENV=production` or `DEBUG=false`.
- **CORS error on Vercel → Render requests:** Ensure `CORS_ORIGINS` and `FRONTEND_URL` include the exact `https://` frontend domain without a trailing slash.
- **404 on browser refresh for `/dashboard/invitations` or `/invite/slug`:** Confirm `frontend/vercel.json` is committed in the `frontend` root directory and Vercel Root Directory is set to `frontend`.
- **Image upload returns HTTP `503 CLOUDINARY_NOT_CONFIGURED`:** Populate `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in the backend environment variables.
- **MySQL connection timeouts after idle period:** Ensure `pool_pre_ping=True` and `pool_recycle=3600` (already enabled in `backend/app/db/session.py`).
