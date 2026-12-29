[🇫🇷 Version française](README.fr.md) | 🇬🇧 English version

---

# 🧭 GeoChallenge Tracker

> *Full-stack geocaching challenge tracker: FastAPI and MongoDB REST API with geospatial queries, GPX/ZIP import pipeline, rule engine evaluating challenge conditions, and a Vue.js frontend with interactive maps.*

![Python](https://img.shields.io/badge/Python-3.14+-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![Vue.js](https://img.shields.io/badge/Vue.js-3-4FC08D?logo=vuedotjs&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?logo=mongodb&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-ready-2496ED?logo=docker&logoColor=white)
[![CI](https://github.com/MarvinLeRouge/GeoChallenge-Tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/MarvinLeRouge/GeoChallenge-Tracker/actions)
[![Backend coverage](https://img.shields.io/codecov/c/github/MarvinLeRouge/GeoChallenge-Tracker?flag=backend&label=backend&logo=codecov)](https://app.codecov.io/gh/MarvinLeRouge/GeoChallenge-Tracker)
[![Frontend coverage](https://img.shields.io/codecov/c/github/MarvinLeRouge/GeoChallenge-Tracker?flag=frontend&label=frontend&logo=codecov)](https://app.codecov.io/gh/MarvinLeRouge/GeoChallenge-Tracker)
[![Quality](https://img.shields.io/endpoint?url=https%3A%2F%2Fradar.marvinlerouge.dev%2Fapi%2Fusers%2Fmarvinlerouge%2Frepositories%2Fgeochallenge-tracker%2Fbadge)](https://radar.marvinlerouge.dev/u/marvinlerouge/geochallenge-tracker)
[![License](https://img.shields.io/github/license/MarvinLeRouge/GeoChallenge-Tracker?cacheSeconds=3600)](LICENSE)

## Concept

GeoChallenge Tracker is a comprehensive web application designed for geocaching enthusiasts. It allows tracking custom challenges, importing finds from GPX files, visualizing progress on maps, and getting completion statistics for challenges.

The application enables passionate geocachers to:
- Define and track their custom challenges
- Import their finds in GPX format
- Visualize their progress on maps (OpenStreetMap)
- Get completion projections through statistics
- Track classic challenges such as the D/T matrix and calendar challenges
- Identify target caches to reach their goals

---

## 🏗️ Architecture

FastAPI + MongoDB backend (hexagonal layering), Vue 3 + TypeScript frontend. See [docs/architecture.md](docs/architecture.md) for the overview, [docs/architecture/backend_architecture.md](docs/architecture/backend_architecture.md) and [docs/architecture/frontend_architecture.md](docs/architecture/frontend_architecture.md) for implementation details, and [docs/adr/](docs/adr/) for architecture decision records.

---

## 📸 Screenshots

### Caches search

#### By radius
[![Map](docs/screenshots/caches-radius.png)](docs/screenshots/caches-radius.png)

#### By Bbox
[![Map](docs/screenshots/caches-bbox-1.png)](docs/screenshots/caches-bbox-1.png)

#### By Bbox zoomed
[![Map](docs/screenshots/caches-bbox-2.png)](docs/screenshots/caches-bbox-2.png)

### Challenges

#### Matrix unfiltered
[![Matrix unfiltered](docs/screenshots/matrix-any.png)](docs/screenshots/matrix-any.png)

#### Matrix filtered
[![Matrix filtered](docs/screenshots/matrix-wherigo.png)](docs/screenshots/matrix-wherigo.png)

#### Calendar unfiltered
[![Calendar unfiltered](docs/screenshots/calendar-any.png)](docs/screenshots/calendar-any.png)

#### Calendar filtered
[![Calendar filtered](docs/screenshots/calendar-mystery.png)](docs/screenshots/calendar-mystery.png)

---

## 🧱 Technologies Used

### Backend
- **FastAPI** - Modern, fast Python web framework
- **MongoDB** - NoSQL database for data storage
- **PyMongo** (async API) - Python driver for MongoDB
- **JWT** - JSON Web Token authentication
- **Pydantic** - Data validation and configuration management
- **Python-Multipart** - Multipart form data handling for uploads
- **argon2-cffi + bcrypt** - Password hashing (argon2id for new hashes, bcrypt kept to verify legacy ones)
- **argon2-cffi** - Argon2id implementation used for password hashing
- **bcrypt** - Kept only to verify legacy hashes, re-hashed to argon2id on login

### Frontend
- **Vue.js 3** - JavaScript framework for user interfaces
- **TypeScript** - Typed superset of JavaScript
- **Vue Router** - Official router for Vue.js
- **Pinia** - State management solution for Vue.js
- **Tailwind CSS** - Utility-first CSS framework
- **Flowbite** - Open-source UI components based on Tailwind
- **Flowbite Vue** - Vue.js components based on Flowbite
- **Leaflet** - JavaScript library for interactive maps
- **Leaflet Draw** - Interactive drawing tools for Leaflet maps
- **Heroicons Vue** - Elegant SVG icons
- **Lucide Vue** - Lightweight SVG icons
- **Vite** - Development environment

### DevOps & Deployment
- **Docker** - Containerization platform
- **Docker Compose** - Tool to define and run multi-container applications
- **Traefik** - Reverse proxy with path-based routing, in dev and prod (TLS via Let's Encrypt in prod)
- **Nginx** - Serves the production frontend build and the map tile cache
- **MongoDB Atlas** - Cloud MongoDB service (externally hosted)

### Testing
- **Pytest** - Testing framework for Python (backend)
- **pytest-cov** - Coverage reporting for pytest
- **Vitest** - Unit testing framework (frontend)
- **Playwright** - End-to-end tests (Firefox, API stubbed), run in CI
- **Codecov** - Coverage tracking and reporting
- **pip-audit / npm audit** - Dependency vulnerability scans in CI

---

## 🎯 Features

### Authentication & User Management
- Registration system with password validation
- Secure JWT-based authentication
- Email verification with confirmation codes
- Resend verification email
- User profile management

### Cache Management
- Import GPX/ZIP files from cgeo and Pocket Queries
- Advanced cache search with multiple filters (type, difficulty, terrain, attributes, dates, etc.)
- Geographic search (within bounding box or radius around a point)
- Visualization of caches on interactive map
- Retrieval of caches by GC code or by identifier
- **Choropleth map**: found caches per administrative zone (regions → departments drill-down)
- **Per-type breakdown map**: choropleth map where clicking a zone shows found-cache counts broken down by all 13 cache types (including zeros), in a fixed canonical order

### Challenge System
- Automatic synchronization of user challenges
- Tracking of challenge status (pending, accepted, dismissed, completed)
- Bulk update of challenges
- Detailed information for each challenge
- Evaluation and persistence of targets for challenges

### Classic Challenges
- D/T matrix verification (9x9 difficulty/terrain combinations)
- Calendar challenge verification (365/366 days)
- Support for type and size filters
- Interactive visualization of results

### Progress Tracking
- Real-time evaluation of progress
- History of progress snapshots
- Automatic calculation of first progress for new challenges
- Visualization of progress evolution

### Target Identification
- Evaluation and persistence of targets for each challenge
- Paginated list of targets with sorting options
- Search for targets near a specific point
- Deletion of targets for a specific challenge

### Challenge Task Management
- Visualization of tasks for a challenge
- Replacement of all tasks while preserving order
- Validation of tasks without persistence

### Maintenance and Tools
- Analysis and cleanup of orphaned records
- Full database backup
- Restore from backup file
- Backfill of elevation data for caches (admin only)

---

## 📡 API Routes

### Authentication (`/auth`)
- `POST /auth/register` - Register a new user
- `POST /auth/login` - Login a user
- `POST /auth/refresh` - Refresh access token
- `GET /auth/verify-email` - Verify email by code
- `POST /auth/verify-email` - Verify email via POST
- `POST /auth/resend-verification` - Resend verification code

### Base (`/`)
- `GET /cache_types` - Retrieve all cache types
- `GET /cache_sizes` - Retrieve all cache sizes
- `GET /health` - API health check (database and email connectivity)
- `GET /version` - API version, environment, build date
- `GET /info` - General API information

### Caches (`/caches`)
- `POST /caches/upload-gpx` - Import caches from GPX/ZIP file
- `POST /caches/by-filter` - Search caches by filters
- `GET /caches/within-bbox` - Caches within bounding box
- `GET /caches/within-radius` - Caches around a point (radius)
- `GET /caches/{gc}` - Retrieve a cache by GC code
- `GET /caches/by-id/{id}` - Retrieve a cache by MongoDB identifier

### Administrative zones (`/zones`, `/geo`)
- `GET /zones?country=FR&level=1` - Zones with found-cache counts for the current user
- `GET /zones/{code}?level=1` - Zone detail with count and top 10 found caches
- `GET /zones/{code}/type-stats?level=1` - Per-type found-cache counts for a zone (all 13 types, zeros included)
- `GET /geo/FR/regions.geojson` - GeoJSON FeatureCollection of French regions
- `GET /geo/FR/departements.geojson` - GeoJSON FeatureCollection of French departments

### Challenges (`/challenges`)
- `POST /challenges/refresh-from-caches` - Recreate challenges from caches

### My challenges (`/my/challenges`)
- `POST /my/challenges/sync` - Synchronize missing UserChallenges
- `GET /my/challenges` - List UserChallenges
- `PATCH /my/challenges` - Bulk update multiple UserChallenges
- `GET /my/challenges/{uc_id}` - Detail of a UserChallenge
- `PATCH /my/challenges/{uc_id}` - Update a UserChallenge
- `GET /my/challenges/basics/calendar` - Calendar challenge verification
- `GET /my/challenges/basics/matrix` - D/T matrix challenge verification

### My challenge tasks (`/my/challenges/{uc_id}/tasks`)
- `GET /my/challenges/{uc_id}/tasks` - List tasks of a UserChallenge
- `PUT /my/challenges/{uc_id}/tasks` - Replace tasks of a UserChallenge
- `POST /my/challenges/{uc_id}/tasks/validate` - Validate tasks without persistence

### My profile (`/my/profile`)
- `PUT /my/profile/location` - Set location
- `GET /my/profile/location` - Get location
- `GET /my/profile` - Get user profile
- `GET /my/profile/stats` - Get user statistics (found count, challenge count, etc.)
- `POST /my/profile/found-caches/sync` - Sync found caches from a text/GPX/JSON file

### My targets (`/my`)
- `POST /my/challenges/{uc_id}/targets/evaluate` - Evaluate targets for a UserChallenge
- `GET /my/challenges/{uc_id}/targets` - List targets for a UserChallenge
- `GET /my/challenges/{uc_id}/targets/nearby` - List nearby targets for a UserChallenge
- `GET /my/targets` - List of all targets
- `GET /my/targets/nearby` - List nearby targets for all challenges
- `DELETE /my/challenges/{uc_id}/targets` - Delete targets for a UserChallenge

### My progress (`/my/challenges`)
- `GET /my/challenges/{uc_id}/progress` - Retrieve latest snapshot and history
- `POST /my/challenges/{uc_id}/progress/evaluate` - Evaluate and save snapshot
- `POST /my/challenges/new/progress` - Evaluate first progress

### Cache elevation (`/caches_elevation`)
- `POST /caches_elevation/caches/elevation/backfill` - Backfill missing elevation (admin)

### Maintenance (`/maintenance`, admin only)
- `GET /maintenance/db_cleanup` - Analyze database for orphans
- `DELETE /maintenance/db_cleanup` - Execute orphan cleanup
- `GET /maintenance/db_cleanup/backups` - List cleanup backup files
- `GET /maintenance/backups/{filepath:path}` - Download backup file
- `POST /maintenance/db_full_backup` - Create full backup
- `POST /maintenance/db_full_restore/{filename}` - Restore from backup
- `GET /maintenance/db_backups` - List all backup files
- `POST /maintenance/upload-gpx` - Re-import cache attributes from a GPX file
- `GET /maintenance/users/{user_id}/stats` - Get stats for a specific user
- `POST /maintenance/users/{user_id}/found-caches/sync` - Sync found caches for a specific user

---

## 🐳 Installation & Launch

> MongoDB **must be accessible from the outside** (e.g., MongoDB Atlas)

### 📁 Prerequisites
- Docker & Docker Compose installed
- Node.js (for frontend development)
- A running Traefik instance attached to the external `traefik-public` Docker network, with a `web` entrypoint on port 80 (see [ADR-0004](docs/adr/0004-traefik-reverse-proxy-with-harmonized-dev-prod-routing.md))
- `127.0.0.1 gc-tracker.marvinlerouge.local` in `/etc/hosts`
- A `.env` file at the project root, created from `.env.example`

### ▶️ Development mode launch

```bash
# Build and launch services
docker compose up --build

# Frontend: http://gc-tracker.marvinlerouge.local
# API: http://gc-tracker.marvinlerouge.local/api (Swagger UI at /api/docs)
# Maildev (dev emails): http://localhost:1080
```

### 🔧 Configuration

Copy `.env.example` to `.env` at the project root and fill in every value: the backend refuses to start if a required variable is missing (database, JWT, admin account, SMTP, elevation provider, upload limits). The values you must replace with your own are:

```env
MONGODB_USER=your_mongodb_username
MONGODB_PASSWORD=your_mongodb_password
MONGODB_URI_TPL=mongodb+srv://[[MONGODB_USER]]:[[MONGODB_PASSWORD]]@cluster0.yourcluster.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0
MONGODB_DB=your_database_name
JWT_SECRET_KEY=your_jwt_secret_key
```

### 🧪 Running tests

```bash
# Backend unit tests
cd backend
uv sync
uv run pytest tests/unit/ --cov=app --cov-report=term-missing -q

# Frontend unit tests (Vitest)
npx vitest run frontend/tests/unit

# Frontend end-to-end tests (Playwright, Firefox, API stubbed; once: npx playwright install firefox)
npm run test:e2e
```

Backend integration tests (`backend/tests/integration/`) refuse any non-local MongoDB: in CI they run against a disposable `mongo:7` service, see [`backend/tests/utils/README.md`](backend/tests/utils/README.md) to run them locally. CI runs all four suites on every PR.

---

## 🔨 Build & Deployment

### Build with commit date

The `scripts/build.sh` script automatically updates the build date in `.env` using the last Git commit date.

```bash
# Update BUILD_DATE in .env (run from the repository root)
./scripts/build.sh

# Then start the application
docker compose up
```

**Note**: The build date is displayed in the `/api/version` endpoint:

```bash
curl http://gc-tracker.marvinlerouge.local/api/version

# Response:
{
  "version": "x.y.z",
  "environment": "development",
  "build_date": "YYYY-MM-DDTHH:MM:SS+00:00"
}
```

### Recommended workflow

1. Develop and test your changes
2. Commit your changes
3. Run `./build.sh` to update the build date
4. Test the application
5. Push to GitHub

---

## 🗺️ Roadmap

Priority synthesis from the full roadmap (see [`docs/roadmap.md`](docs/roadmap.md) for details, context, and implementation notes per item).

### 🔴 Critical
- ✅ Password reset flow (`/auth/forgot-password`, `/auth/reset-password`, FEAT-005)
- Asynchronous GPX import (Celery + Redis, current import is synchronous and can time out on large files)
- ✅ Progress page (`/my/challenges/:id/progress`: completion chart, per-task missing counts, FEAT-006)
- Targets page (frontend): the global `/my/targets` view has shipped, only the per-challenge view is still a placeholder
- Structured logging (replace `print()` calls, add request correlation IDs)
- Dev/prod environment separation (single `.env` used for both today)
- HTTPS in production (certificate renewal and HSTS not documented/verified)

### 🟠 High
- GPX validation before full in-memory processing
- Cache search by filter (frontend): API ready, page still a placeholder
- "Challenge completed" email notification
- Challenge GPX export
- Docker Compose healthcheck on the `backend` service in dev (prod already has one)

### 🟡 Normal
- Finalize UserChallenges synchronization logic (full vs. delta)
- Validate bulk PATCH challenges behavior
- Streaming support for large GPX files
- Automatic progress evaluation after a successful import
- Map marker clustering (done on the search pages, `MapDemo.vue` and server-side clustering remain)
- Dedicated map view for challenge targets
- Advanced user statistics (evolution charts, milestone projections)
- Full-text cache search (working, relevance scoring remains)
- Challenge integration tests
- Automate `BUILD_DATE` injection in CI

### 🟢 Nice-to-have
- Achievable challenge suggestions
- Finds heatmap
- In-app notifications
- Prometheus metrics
- Centralized production logs

---

## ✅ Recently completed

### 🔒 Security hardening

Full OWASP Top 10:2025 / ASVS 5.0 audit pass, all findings resolved (4 critical, 7 medium, 4 minor) - see `git log` for the individual PRs.

- ✅ **Critical** - Rate limiting / brute-force protection on `/auth/login`, `/auth/register`, `/auth/resend-verification`
- ✅ **Critical** - Refresh token revocation (no logout endpoint invalidates the 7-day refresh token server-side)
- ✅ **Critical** - Dependency vulnerability scanning in CI (`pip-audit` / `npm audit`)
- ✅ **Critical** - `now()` returned naive local time instead of UTC, mistreated as UTC by JWT encoding
- ✅ Verification code sent via a GET query param ends up in access logs and can leak via the `Referer` header
- ✅ Missing security headers (Content-Security-Policy, HSTS, Referrer-Policy, Permissions-Policy)
- ✅ No cap on cumulative decompressed size for ZIP/GPX import (zip-bomb risk)
- ✅ Email verification codes stored in plaintext in the database
- ✅ No security event logging for failed login attempts
- ✅ A malformed JWT `sub` claim triggers a generic 500 instead of a clean 401
- ✅ `MaxBodySizeMiddleware` is bypassable via chunked transfer-encoding
- ✅ Access token TTL was hardcoded instead of following the configured `jwt_expiration_minutes`
- ✅ Password hashing used bcrypt only; migrated to argon2id, with transparent re-hashing of legacy accounts on login
- ✅ `cleanup_old_logs` used `print()` instead of the configured logger
- ✅ A destructive full-database restore (`drop_existing=True`) needed nothing beyond a valid admin JWT (single-use confirmation key, same pattern as `db_cleanup`)

### 🎨 Frontend design audit

Dark mode, plus 5 consistency/accessibility findings, all resolved - visual conventions (color roles, typography, components) are documented in [`docs/design-system.md`](docs/design-system.md).

- ✅ **Critical** - dark mode implemented end-to-end (backend preference, frontend theme store, `dark:` variants across every page)
- ✅ Calendar day details were only visible on hover (`title` attribute) - day cells are now focusable buttons revealing detail on click/tap too
- ✅ Multi-color stat tiles (green/blue/purple/indigo) without a consistent color meaning - each color now carries a fixed, documented role reused across every page
- ✅ Repeated identical card wrappers across sections with no visual hierarchy - secondary/reference sections now use a lighter treatment than primary/actionable ones
- ✅ Leftover debug `console.log` calls in production code
- ✅ Inconsistent loading feedback (spinner vs. plain text) between pages - unified into a single shared `LoadingIndicator` component

### 📧 Email delivery migration (Brevo)

Production was already configured to send via Brevo rather than the `mailhog` test catcher; the leftover dead service and a stray duplicate `MAIL_FROM` were cleaned up and real delivery was confirmed end-to-end.

- ✅ Confirmed production sends via Brevo (`SMTP_HOST=smtp-relay.brevo.com`, port/username/password all set)
- ✅ Removed the now-unused `mailhog` service from `docker-compose.prod.yml`
- ✅ Confirmed the sender address (`MAIL_FROM`) matches a verified Brevo domain
- ✅ Sent a real test email in production (`POST /maintenance/test-email`) - delivered, outside spam
- Brevo account architecture (shared vs. dedicated across projects) remains a cross-project decision, tracked outside this repo

---

## 🤝 Contribution

Contributions are welcome! See [CONTRIBUTING.md](CONTRIBUTING.md) for local setup, branch naming, commit convention, and code style.

---

## 📋 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
