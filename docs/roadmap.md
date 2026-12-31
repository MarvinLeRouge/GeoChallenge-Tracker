[🇫🇷 Version française](roadmap.fr.md) | 🇬🇧 English version

---

# Product Roadmap: GeoChallenge Tracker

**Created:** 2026-03-20
**Last updated:** 2026-09-02 (factual verification against the code: SMTP health check, marker clustering, full-text search)
**Type:** Functional roadmap, what remains to be built
**Sources:** README, existing code

> This document lists missing, incomplete, or planned features.
> It does not cover bug fixes or technical debt (tracked separately, outside the repository).

---

## Table of contents

- [Legend](#legend)
- [Current project state](#current-project-state)
- [Epic 1: Authentication & user accounts](#epic-1-authentication--user-accounts)
- [Epic 2: Cache import & management](#epic-2-cache-import--management)
- [Epic 3: Challenges & progress](#epic-3-challenges--progress)
- [Epic 4: Visualization & map](#epic-4-visualization--map)
- [Epic 5: Notifications & communication](#epic-5-notifications--communication)
- [Epic 6: Statistics & exports](#epic-6-statistics--exports)
- [Epic 7: Quality, tests & observability](#epic-7-quality-tests--observability)
- [Epic 8: Infrastructure & deployment](#epic-8-infrastructure--deployment)
- [Epic 9: Geographic data & administrative zones](#epic-9-geographic-data--administrative-zones)
- [Priority synthesis](#priority-synthesis)
- [Section 10 - Maintenance](#section-10---maintenance)

---

## Legend

| Symbol | Meaning |
|--------|---------|
| ✅ | Implemented and functional |
| 🔧 | Partially implemented / to complete |
| ❌ | Not implemented |
| 🔴 | Critical priority |
| 🟠 | High priority |
| 🟡 | Normal priority |
| 🟢 | Nice-to-have |

**Complexity:** `S` (< 1 day) · `M` (1-3 days) · `L` (3-7 days) · `XL` (> 1 week)

---

## Current project state

### What works today

| Domain | Feature | State |
|--------|---------|-------|
| Auth | Register, Login, Refresh token | ✅ |
| Auth | Email verification by code | ✅ |
| Auth | Resend verification code | ✅ |
| Caches | Synchronous GPX / ZIP import | ✅ |
| Caches | Search by bbox, radius, advanced filters | ✅ |
| Caches | Retrieval by GC code or MongoDB ID | ✅ |
| Challenges | Create challenges from caches | ✅ |
| My challenges | Paginated listing, detail, single patch | ✅ |
| My challenges | Calendar challenge (365-day check) | ✅ |
| My challenges | D/T matrix (9x9 check) | ✅ |
| Targets | Evaluation, listing, nearby search, deletion (API) | ✅ |
| Targets | Global `/my/targets` page (frontend) | ✅ |
| Progress | Evaluation, history, first snapshot | ✅ |
| Tasks | Listing, replacement, validation without persistence | ✅ |
| Profile | Read/write profile + location | ✅ |
| Stats | Basic user statistics | ✅ |
| Maintenance | Orphan analysis, DB backup / restore | ✅ |
| Meta | `/health`, `/version`, `/info` (with real SMTP check) | ✅ |
| Map | Cache visualization (MapDemo) | ✅ |
| Map | Marker clustering (WithinBbox, WithinRadius, Targets) | ✅ |
| Caches | Full-text search (`$text` via `POST /caches/by-filter`) | ✅ |

### What is started but incomplete

| Domain | Feature | State | Reference |
|--------|---------|-------|-----------|
| My challenges | Sync UserChallenges | 🔧 BACKLOG | `my_challenges.py:46` |
| My challenges | Batch PATCH challenges | 🔧 BACKLOG | `my_challenges.py:109` |
| Auth | Reset password | ✅ Done (FEAT-005) | `auth.py` |
| Cache search | Search by filter (frontend) | ❌ `_NotImplemented` | `router/index.ts` |
| Progress | Progress page (frontend) | ✅ Done (FEAT-006) | `Progress.vue` |
| Targets | Per-challenge targets page (frontend) | ❌ `_NotImplemented` | `router/index.ts` |

---

## Epic 1: Authentication & user accounts

### 1.1 Password reset ✅ 🔴 `M`

**Done (FEAT-005):** routes, one-time hashed token (1 hour), forgot/reset pages, and refresh tokens issued before the reset are refused (`users.password_changed_at`).

**Context:** Email verification is in place, but no password reset route exists. A user who forgets their password cannot recover their account.

**To build:**

| Step | Backend | Frontend |
|------|---------|----------|
| Reset request | `POST /auth/forgot-password`: generates a token, sends an email | Form with an email field |
| Confirmation | `POST /auth/reset-password`: verifies the token, hashes the new password | Form with token + new password |
| Invalidation | The token is single-use, TTL 1h | - |

**Dependencies:** working email service (`aiosmtplib` already in place), `users.reset_token` + `users.reset_token_expires_at` to add to the `User` model.

---

### 1.2 Complete UserChallenges synchronization 🔧 🟠 `M`

**Context:** The `POST /my/challenges/sync` route is marked `TODO: [BACKLOG]` in the code. Synchronization creates missing `UserChallenge` entries for a user, but its exact behavior (full sync vs. delta) is not finalized.

**To validate / build:**
- Define the sync logic: full (recreates everything) or delta (adds only missing entries)
- Finalize the route and mark it `DONE`
- Add integration tests covering the "first sync" and "incremental sync" cases

---

### 1.3 Batch PATCH challenges 🔧 🟡 `S`

**Context:** `PATCH /my/challenges` (bulk update) is declared but not verified. Used by the frontend to change the status of several challenges at once.

**To validate:** behavior with nonexistent IDs, returned result (list of updated vs. errors), tests.

---

### 1.4 Logout with server-side invalidation ✅ 🟡 `M`

**Done (2026-08-01):** `POST /auth/logout` revokes the refresh token via its `jti` (MongoDB collection `revoked_refresh_tokens`, TTL index for automatic cleanup). `/auth/refresh` rejects revoked tokens. The frontend calls the route before clearing storage, on a best-effort basis. `refresh_token` cookie widened from `path=/auth/refresh` to `path=/auth` to reach the new endpoint.

---

## Epic 2: Cache import & management

### 2.1 Asynchronous GPX import (background task) ❌ 🔴 `XL`

**Context:** GPX/ZIP import is currently synchronous. For a Pocket Query file (typically 500-1000 caches), the request can exceed 30 seconds and time out. Celery files are already present in the project (`DETAIL_celery_gpx.md`), the architecture decision has been made.

**To build:**

| Component | Description |
|-----------|-------------|
| Celery worker | Separate Docker service, consumes a Redis queue |
| `import_gpx` task | Moves the current import logic into a Celery task |
| Upload route | `POST /caches/upload-gpx` returns a `job_id` immediately (HTTP 202) |
| Status route | `GET /caches/import-jobs/{job_id}` returns `pending / processing / done / failed` + stats |
| Frontend | Progress tracking component (polling or SSE) on the `ImportGpx.vue` page |

**Dependencies:** Redis (new Docker service), Celery (`celery[redis]` to add to dependencies).

---

### 2.2 GPX validation before full processing ❌ 🟠 `S`

**Context:** The GPX parser currently reads the entire file into memory before detecting a possible invalid format. On a corrupted 50 MB file, this needlessly consumes RAM.

**To build:**
- Read only the first 4 KB of the file to validate the XML header / `<gpx>` tag
- Return HTTP 400 immediately if invalid, without full processing
- Test with invalid files (JSON, binary, truncated GPX)

---

### 2.3 "Search by filter" page (frontend) ❌ 🟠 `L`

**Context:** The frontend route `/caches/by-filter` points to `_NotImplemented.vue`. The API route `POST /caches/by-filter` is functional.

**To build:**
- Filter form (type, size, difficulty, terrain, attributes, placement/found dates)
- Paginated results table
- Link to a cache's detail page
- Dedicated `useCacheFilter` composable

---

### 2.4 Streaming support for large GPX files 🟡 `M`

**Context:** Even with asynchronous processing (2.1), handling a GPX file with several thousand caches as a single list can saturate RAM. Chunked processing avoids this problem.

**To build:** iterative parser (SAX/iterparse) instead of loading everything into memory in the GPX import service.

---

## Epic 3: Challenges & progress

### 3.1 "Progress" page (frontend) ✅ 🔴 `L`

**Done (FEAT-006):** `Progress.vue` on `/my/challenges/:ucId/progress` (linked from the challenge details): global bar, SVG chart of the last 50 evaluations with an accessible data table, per-task table (found / missing / % / estimated end), "Evaluate now" button. `useProgress` composable, no new endpoint.

**Context:** The `/my/challenges/:id/progress` route points to `_NotImplemented.vue`. The progress API routes (`GET`, `POST /evaluate`, `POST /new/progress`) are functional.

**To build:**
- Chart of completion rate over time (% over time)
- Latest snapshot with detail (how many cells filled, how many missing)
- "Evaluate now" button -> calls `POST /evaluate`
- Dedicated `useProgress` composable

---

### 3.2 "Targets" page (frontend) 🔧 🔴 `L`

**Global view (done):** `/my/targets` (`Targets.vue`) is fully functional: Leaflet map, "nearby" mode with center selection, "Search nearby" button, target evaluation and display.

**Per-challenge view (remaining):** `/my/challenges/:id/targets` still points to `_NotImplemented.vue`. The targets API routes are complete (`GET /targets/nearby`, `DELETE /my/challenges/{uc_id}/targets`, etc.).

**To build (per-challenge view):**
- Paginated list of target caches for this specific challenge (sortable by score, distance, difficulty...)
- Reuse the existing map component from `Targets.vue`
- "Delete targets" button -> calls `DELETE /my/challenges/{uc_id}/targets`

---

### 3.3 Automatic progress evaluation 🟡 `M`

**Context:** Progress evaluation is currently triggered manually. In a natural flow, it should be recalculated automatically after each GPX import.

**To build:** trigger `POST /my/challenges/{uc_id}/progress/evaluate` (or a batch version) automatically at the end of a successful GPX import, for all of the user's active challenges.

---

### 3.4 Achievable challenge suggestions 🟢 `L`

**Context:** Feature described in the README ("Get completion projections") but absent from the code.

**To build:**
- Endpoint `GET /my/challenges/suggestions`: analyzes found and not-found caches, computes the potential completion % for each not-yet-active challenge
- Suggestion criterion: challenges achievable at >= 70% with the user's current caches
- Frontend display as "Recommended challenges" cards

---

## Epic 4: Visualization & map

### 4.1 Marker clustering on the map 🔧 🟡 `M`

**Done:** `Leaflet.markercluster` is integrated client-side in `WithinBbox.vue`, `WithinRadius.vue`, and `Targets.vue` (`L.markerClusterGroup`), with progressive ungrouping on zoom.

**Remaining:**
- Integrate clustering into `MapDemo.vue`, which still displays every cache as an individual marker
- Adapt the API: add an optional `cluster=true` parameter to `GET /caches/within-bbox` to return server-side cluster centroids (MongoDB `$geoNear` + `$group`), useful for very large volumes where client-side clustering alone is no longer enough

---

### 4.2 Finds heatmap 🟢 `M`

**Context:** Feature mentioned in the README ("Visualize progress on maps").

**To build:**
- Integrate `Leaflet.heat` in the frontend
- Endpoint `GET /my/found-caches/heatmap` -> returns a list of `[lat, lng, intensity]`
- Intensity = number of caches found in an area (MongoDB aggregation)
- Dedicated page or tab in the stats view

---

### 4.3 Map of a challenge's targets 🟡 `S`

**Context:** The Targets page (3.2) will list targets in a table, but a complementary map view would be useful for planning a geographic route.

**To build:** "Map" tab on the Targets page, reusing the existing map component with targets as the data source.

---

## Epic 5: Notifications & communication

### 5.1 Password reset email ✅ 🔴 `S`

**Done (FEAT-005):** `send_password_reset_email` in `app/core/email.py`.

Depends on [1.1](#11-password-reset--🔴-m). Email template to create in the existing email service.

---

### 5.2 "Challenge completed" notification email ❌ 🟠 `S`

**Context:** Not implemented. When a progress evaluation reaches 100%, no email is sent.

**To build:**
- Detect reaching 100% in `POST /my/challenges/{uc_id}/progress/evaluate`
- Send a congratulations email via `aiosmtplib`
- HTML notification template (use the existing email template system)

---

### 5.3 In-app notification system ❌ 🟢 `L`

**Context:** Planned feature, not started.

**To build:**
- `notifications` MongoDB collection (`user_id`, `type`, `payload`, `read_at`, `created_at`)
- `GET /my/notifications` (paginated, with `unread_only` filter)
- `PATCH /my/notifications/{id}/read`
- Bell icon in the frontend header with a counter badge
- Optional: WebSocket for real-time notifications

---

### 5.4 Email health check (real SMTP) ✅ 🟡 `S`

**Done (2026-03-21):** `check_email()` in `core/meta.py` opens a real SMTP connection (with STARTTLS if the port is 587) and sends a `NOOP` to verify the server responds, without sending an email. Returns `"ok"` or the error message.

---

## Epic 6: Statistics & exports

### 6.1 GPX export of a challenge ❌ 🟠 `M`

**Context:** A geocacher wants to load a challenge's targets into their GPS application. Feature mentioned in `TODO_GC_TRACKER.md`.

**To build:**
- Route `GET /my/challenges/{uc_id}/export-gpx`
- Generate a valid GPX file containing the challenge's target caches
- Use `gpxpy` for generation (standard library for this domain)
- Frontend: "Export GPX" button on the Targets page / challenge detail

---

### 6.2 Advanced user statistics 🔧 🟡 `L`

**Context:** The `/user-stats` route exists and returns basic statistics. The README mentions completion projections, evolution charts, and heatmaps.

**To complete:**

| Metric | State | Notes |
|--------|-------|-------|
| Total caches found | ✅ | |
| Breakdown by type/size | ✅ probable | To verify |
| Evolution over time (chart) | ❌ | Aggregation by month/week |
| D/T matrix completion % | ✅ via matrix challenge | |
| Projection "how many caches from the next milestone" | ❌ | Backend calculation |
| Countries/regions visited | ❌ | Aggregation on `caches.country` |

**Frontend:** `MyStats.vue` page exists, to be enriched with charts (Chart.js or D3).

---

### 6.3 Full-text search on caches 🔧 🟡 `S`

**Done:** the text index declared in `seed_indexes.py` (`title` + `description`) is used via the `q` parameter of `POST /caches/by-filter`, which uses the MongoDB `$text` operator.

**Remaining:**
- Relevance scoring with `$meta: "textScore"` (the current sort does not prioritize the most relevant results)
- Frontend: text search field in the filter form (2.3)

---

## Epic 7: Quality, tests & observability

### 7.1 Backend API tests ✅ 🔴 `L`

**Done (2026-08-03):** routes are tested via the API, with integration tests (`backend/tests/integration/`, e.g. `test_authenticated.py`) and unit tests that spin up the real FastAPI routes with mocked dependencies (`backend/tests/unit/test_maintenance_*.py`, etc.), `pytest` + `httpx.AsyncClient` stack. 1291 backend tests in total (`pytest tests/unit -q`).

---

### 7.2 Coverage >= 60% ✅ `M`

**Done and largely exceeded (2026-08-03):** Codecov integrated into CI (backend + frontend, `codecov.yml`), with real blocking thresholds (`project target: 90%`, `patch target: 95%`, `informational: false`), well beyond the initial 60% goal. Badge in the README.

---

### 7.3 Challenge integration tests 🟡 `M`

Cover full flows:
- Sync -> evaluation -> progress
- Target evaluation -> listing -> GPX export
- Calendar / Matrix: "completed" and "not completed" cases

---

### 7.4 Structured logging ❌ 🔴 `M`

**Context:** Current logging uses `print()` in several files. There are no correlation IDs, no JSON format, no HTTP request logging middleware.

**To build:**
- Replace all `print()` calls with `logging.getLogger(__name__)` or adopt `structlog`
- FastAPI middleware that logs each request with: method, path, status code, duration, user_id
- JSON format in production, readable format in development
- Correlation ID (`X-Request-ID`) propagated through all logs of a request

---

### 7.5 Rate limiting on sensitive routes ✅ 🟠 `S`

**Done (2026-08-01):** `slowapi` integrated. `POST /auth/login` (10/min), `POST /auth/register` (5/min), `POST /auth/resend-verification` (3/min). HTTP 429 with a `Retry-After` header.

---

### 7.6 Prometheus metrics ❌ 🟢 `S`

**Context:** No instrumentation metrics are exposed.

**To build:**
- Integrate `prometheus_fastapi_instrumentator`
- Expose `/metrics` (Prometheus endpoint)
- Metrics: response time per route, error rate, request count

---

### 7.7 Frontend tests (Vitest + Playwright) 🔧 🟠 `L`

**Vitest (done, 2026-08-03):** 419 unit/component tests (`npx vitest run frontend/tests/unit`, composables like `useCalendarData`/`useMatrixData`, components like the `Calendar.vue`/`Matrix.vue`/`List.vue` pages), running in CI with coverage upload to Codecov.

**Playwright (started, not yet automated):** two e2e specs exist (`frontend/tests/e2e/login-map-center.spec.ts`, `smoke.spec.ts`) but do not run in CI (no Playwright step in `.github/workflows/ci.yml`).

**Remaining:**
- Integrate Playwright execution into GitHub Actions CI
- Expand the e2e specs (login -> GPX import -> challenge display flow)

---

## Epic 8: Infrastructure & deployment

### 8.1 Dev / prod config separation ❌ 🔴 `M`

**Context (corrected 2026-09-02):** dev and prod already use physically separate env files, not one shared `.env`: dev reads the root `.env` (see `.env.example`), while prod reads `shared/env/app.env` and `shared/env/secrets.env` on the deploy host (outside the repo, populated manually, see [`docs/operations.md`](operations.md)). What's still actually missing is behavioral, not structural: of the three settings this item cares about, only `CORS_ORIGINS` is wired to real code (`settings.cors_origins`). `DEBUG` and `LOG_LEVEL`, while documented in `.env.example`, are not read anywhere in the backend (see `DOC-5` in the ["Discovered during the documentation pass"](roadmap-corrections.md#discovered-during-the-documentation-pass-2026-09) section of `roadmap-corrections.md` for the detailed bug report on that gap).

**To build:**
- Either wire `DEBUG` and `LOG_LEVEL` to actual behavior (e.g. FastAPI reload/docs exposure, log verbosity) or remove them from `.env.example` if they will never be used (see DOC-5).
- Verify and document that prod's `CORS_ORIGINS` (in `shared/env/app.env`, not in this repo) is actually restricted to the production domain rather than left at the dev default.
- `docker-compose.override.yml` for development-only overrides, if still wanted on top of the existing separate prod env files.

---

### 8.2 Docker Compose healthchecks 🔧 `M`

**Prod (done):** `docker-compose.prod.yml` has a healthcheck on `backend` (`curl -f http://localhost:8000/health`) and on `tiles`.

**Dev (partial):** `docker-compose.yml` has a healthcheck on `tiles` only; `backend` does not have one yet in dev.

**To build (dev):**
```yaml
# docker-compose.yml
backend:
  healthcheck:
    test: ["CMD", "curl", "-f", "http://localhost:8000/health"]
    interval: 30s
    timeout: 10s
    retries: 3
    start_period: 10s
```
MongoDB being external (Atlas) in both environments, no local `mongo` service to add: the backend `/health` already checks the Atlas connection (see Epic 5.4).

---

### 8.3 CI/CD: automated tests before merge ✅ 🟠 `M`

**Done (2026-08-03):** CI (`.github/workflows/ci.yml`) runs `pytest tests/unit/ --cov=app` (backend) and `npm run test:unit` (frontend), both with coverage upload to Codecov, whose thresholds (`project: 90%`, `patch: 95%`) are blocking (`informational: false`).

---

### 8.4 HTTPS in production ✅ 🟡 `M`

**Done (2026-03-30, PR #25; harmonized 2026-06-24, PR #61):** production runs behind Traefik, which terminates TLS via Let's Encrypt (Cloudflare DNS challenge) on the `websecure` entrypoint for all three services (backend, frontend, tiles), see [ADR 0004](adr/0004-traefik-reverse-proxy-with-harmonized-dev-prod-routing.md) and [`docs/operations.md`](operations.md). The Nginx-based approach originally sketched here (manual `return 301` redirect, Certbot) was superseded before it was built; certificate issuance and renewal are handled by Traefik itself, not documented as a separate manual process.

---

### 8.5 HTTP security headers ✅ 🟡 `S`

**Done (2026-08-01):** `X-Content-Type-Options`, `X-Frame-Options`, `Content-Security-Policy`, `Referrer-Policy`, `Strict-Transport-Security`, `Permissions-Policy` headers added via a shared Nginx snippet (`include`d in each `location`, to work around the fact that a `location` block with its own `add_header` does not inherit those of the parent `server`). Verified under real conditions (headers observed on responses).

---

### 8.6 Automate `build_date` via GitHub Actions 🟡 `S`

**Context:** The README documents a `TODO (Phase 4)`: automate the `BUILD_DATE` update in CI on a production deployment.

**To build:**
- Step in `build-push.yml` that injects `BUILD_DATE=$(git log -1 --format=%cI)` as a Docker `build-arg`
- Remove the manual `build.sh` script, or keep it for local dev only

---

### 8.7 Centralized production logs ❌ 🟢 `L`

**To build:**
- Configure the Docker log driver to send to Loki or a centralized file
- Loki + Grafana stack (lightweight, self-hostable) or a cloud equivalent
- Dashboards: error rate, response time, ongoing GPX imports

---

### 8.8 Frontend npm dependency vulnerabilities (`npm audit`) ✅ 🟠 `L`

**Discovered (2026-10-07):** while fixing an unrelated backend `pip-audit` issue (PR #181), editing the shared `.github/workflows/ci.yml` triggered the `frontend-security` CI job (that file is watched by both the `backend` and `frontend` path filters), which had not actually run on a recent `main` commit. It failed with **22 known vulnerabilities (6 moderate, 14 high, 2 critical)**. Confirmed via a clean worktree (`npm ci && npm audit --audit-level=critical` against `main` directly) that this is 100% pre-existing on `main`, unrelated to PR #181 - that PR's CI workflow edit was reverted to keep it backend-only and unblock it, deferring this fix.

**Findings (`npm audit`, 2026-10-07):**
- ✅ **Critical (fixed 2026-10-13):** `tinypool` (transitive via `vitest` 2.1.0-4.1.10's `@vitest/mocker`/`@vitest/coverage-v8`) - prototype pollution gadget leading to RCE ([GHSA-5gmw-xhrv-c9v3](https://github.com/advisories/GHSA-5gmw-xhrv-c9v3), [GHSA-85c8-ppgw-ccpr](https://github.com/advisories/GHSA-85c8-ppgw-ccpr)). Fixed by bumping `vitest`/`@vitest/coverage-v8` to `5.0.4`. That major bump requires Node `^22.12.0` at minimum, so the frontend CI jobs and `frontend/Dockerfile` were also bumped from Node 20 to 22; the scoped `frontend-security` CI exception for this finding was removed (back to a plain `npm audit --audit-level=critical`). No test/lint/typecheck/build regression; one `vitest.config.ts` coverage-exclude addition needed (`frontend/src/**/*.md` - vitest 5's v8 provider tries to parse every file matched by `coverage.include`, including non-code assets like the composables README).
- ✅ **High (fixed 2026-10-13):** `braces`/`chokidar`/`tailwindcss` chain - stack-exhaustion DoS ([GHSA-vfj7-8cjw-p6xm](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm)). Fixed by bumping `tailwindcss` to `4.3.3`, using the official `@tailwindcss/upgrade` codemod (migrated `tailwind.config.ts` into CSS-based `@theme`/`@plugin`/`@source`/`@custom-variant` directives in `frontend/src/assets/css/tailwind.css`, switched `postcss.config.cjs` to `@tailwindcss/postcss`, renamed ~20 deprecated utility classes across templates). `npm audit` now reports **0 vulnerabilities**. Caught and fixed two related staleness issues along the way: `frontend/Dockerfile` still `COPY`-ed the now-deleted `tailwind.config.ts` (broke the dev image build), and the dev Docker Compose `frontend` service has an anonymous `node_modules` volume that isn't recreated by a plain `--build` - needed `--force-recreate -V` to pick up the new dependency tree.
- ✅ **High (fixed 2026-10-13):** `nanoid`/`flowbite-vue` chain - integer overflow / infinite loop ([GHSA-28wg-ghj8-5hjv](https://github.com/advisories/GHSA-28wg-ghj8-5hjv) and others). The planned downgrade to `flowbite-vue@0.0.7` turned out to be unnecessary: a feature-usage audit found `flowbite-vue` is never actually imported anywhere in `frontend/src/` or `frontend/tests/` - only `flowbite` (the non-Vue core package) is used, via the Tailwind plugin. Removed `flowbite-vue` entirely instead of downgrading it, eliminating the vulnerable `nanoid` chain with zero feature risk.
- ✅ **High (fixed 2026-10-13):** `axios` (1.0.0-1.19.0) - prototype pollution, ReDoS, header injection, SSRF bypass (11 advisories, see raw log). Fixed via `npm audit fix`.
- ✅ **High (fixed 2026-10-13):** `@vue/server-renderer`/`vue` (3.2.13-3.5.41) - XSS via missing CR in attribute-name blacklist ([GHSA-g2v6-rqmx-r4w6](https://github.com/advisories/GHSA-g2v6-rqmx-r4w6)). Fixed via `npm audit fix`.
- ✅ **High (fixed 2026-10-13):** `source-map-js`, `js-yaml`, `brace-expansion`, `browserslist` - DoS via event-loop blocking / uncontrolled CPU use / stack exhaustion. Fixed via `npm audit fix`.
- ✅ **Moderate (fixed 2026-10-13):** `@humanfs/node`, `baseline-browser-mapping`, `dompurify` (XSS via `IN_PLACE` hook removal). Fixed via `npm audit fix`.
- **New, found during the `npm audit fix` pass:** `postcss-selector-parser` (moderate - quadratic-complexity DoS) is now only fixable via `eslint-plugin-vue@10.11.1` (currently `^9.33.0`) - **breaking change** (major version). Needs a dedicated review like the other breaking items below.
- ✅ Side note found while investigating, fixed as a side effect of the tinypool fix above: `flowbite-vue@0.2.3` was logging an `EBADENGINE` warning in CI (`required: node >=22.12.0`, CI ran Node 20) - resolved once CI moved to Node 22 for the vitest 5 bump.

**To build:**
- ✅ Pass 1 done (2026-10-13): `npm audit fix` for all non-breaking fixes (axios, vue/server-renderer, source-map-js, js-yaml, brace-expansion, browserslist, most moderates). 407/407 frontend tests, lint, typecheck, and build all green afterward.
- ✅ `eslint-plugin-vue` 9→10 done (2026-10-13), see above.
- ✅ `flowbite-vue` removed (2026-10-13, unused), see above.
- ✅ `tailwindcss` 3→4 done (2026-10-13), see above. **Item 8.8 is now fully resolved - `npm audit` reports 0 vulnerabilities.**
- Re-run `npm audit --audit-level=critical` (the CI gate) after each pass to confirm.

---

## Epic 9: Geographic data & administrative zones

### 9.1 Multi-country normalization framework for administrative zones 🔧 🟡 `XL`

**State (2026-09-15):** implementation complete for France (metropolitan) and Italy, split
across two repos - `geo_data` (normalization pipeline, `feat/geo-data-normalization`, merged)
and this repo's consumer side (spatial index, upload validation, FR non-regression check,
`feat/geo-data-normalization`, merged). Production still runs on the legacy `seed_zones.py`
data until the VPS upload steps from the plan
(`docs/superpowers/plans/2026-09-14-geo-data-normalization-plan.md`, "VPS actions") are run -
those are handed to the user, no SSH access from here. The 5 FR overseas regions
(Guadeloupe, Martinique, Guyane, La Réunion, Mayotte) are out of scope for this migration and
lose geometry coverage once the new export is uploaded (documents retained, not deleted).

**Context:** Seeding of administrative zones (`administrative_zones`) currently covers only France, via a dedicated pipeline (`scripts/seed_zones.py` + `config/geo_sources.yml`) that consumes raw INSEE source files (`code` property = bare region/department number, no country prefix). Exploring new countries (Germany, Spain, United Kingdom) shows that the external sources under consideration (`geoBoundaries`, `geonames`) are not uniform across countries:

- **Germany:** `geoBoundaries` provides a `shapeISO` field directly usable (`DE-BW`, etc.)
- **Spain:** `shapeISO` is broken in `geoBoundaries` (same `"ESP"` value across all 19 regions) - requires a name-based join with `geonames` codes
- **United Kingdom:** `geoBoundaries`'s ADM1 level has only 4 entities (nations), too coarse to serve as a "region" level - the ADM2 level (~185 counties/unitary authorities) is more relevant
- **France:** INSEE source files already retrieved in the meantime, INSEE-specific structure, to be folded into this new pipeline or not (see scope below)

The normalized output format expected by the zone upload endpoint (`geo_admin_service.py::upload_zone_level`) is fixed by `~/projets/geo_json/CONTRACT.md` (`code` country-prefixed, `feature_code` bare, `nom`, `parent_code`, `bbox`).

**Design sketched during brainstorming (to be refined at implementation time):**
- A single normalization wrapper, country-agnostic, that handles `bbox` computation (Shapely), `code` prefixing, geometric resolution of `parent_code`, and writing the `CONTRACT.md` format
- A declarative per-country profile (source file paths, name aliases for joins, etc.) that selects a *handler*
- Handlers reused across countries rather than one handler per country: `geoboundaries_direct` (DE), `geonames_join` (ES), `admin2_as_region` (GB), and potentially `insee_source` (FR) if migration is decided
- Common handler interface: return `(feature_code, nom, geometry, parent_feature_code)` tuples per level - the wrapper handles the rest identically regardless of the handler

**Elements to cover during preparation (before implementation):**
- Handling the different sources (`geoBoundaries`, `geonames`, INSEE)
- Zone code normalization (country prefixing, name-based join cases with an alias table)
- Syncing normalized files with external server-side folders (deployment)
- Scope decision: migrate France to this framework (`insee_source` handler) or leave it on `seed_zones.py` indefinitely

**Point of attention identified during design:** `geo_admin_service.py::upload_zone_level` (line 139) currently reads `feature_code` from `props["code"]` instead of `props["feature_code"]`, which would produce double-prefixed zone codes (`FR-FR-84`) for any file that actually conforms to `CONTRACT.md`. Masked by the current test fixture (`_feature()` in `test_geo_admin_service.py`, which sets the same value for both `code` and `feature_code`). Not addressed here (bugs tracked outside the repo), but blocking for this feature - must be fixed before any real upload of normalized files.

**Dependencies:** `CONTRACT.md` (`~/projets/geo_json/`), `download_geoboundaries.py` / `download_geonames.py` scripts (`~/projets/geo_data/`).

---

## Priority synthesis

### 🔴 Critical, to address first

| # | Feature | Epic | Size |
|---|---------|------|------|
| 1 | ~~Password reset~~ ✅ | 1.1 | M |
| 2 | Asynchronous GPX import | 2.1 | XL |
| 3 | ~~Progress page (frontend)~~ ✅ | 3.1 | L |
| 4 | Targets page (frontend) (🔧 global view done, per-challenge view remaining) | 3.2 | L |
| 5 | ~~Backend API tests~~ ✅ done | 7.1 | L |
| 6 | Structured logging | 7.4 | M |
| 7 | Dev/prod config separation | 8.1 | M |
| 8 | ~~HTTPS in production~~ ✅ done | 8.4 | M |

### 🟠 High, next sprint

| # | Feature | Epic | Size |
|---|---------|------|------|
| 9 | GPX validation before processing | 2.2 | S |
| 10 | Search by filter page (frontend) | 2.3 | L |
| 11 | Challenge completed notification email | 5.2 | S |
| 12 | GPX export of a challenge | 6.1 | M |
| 13 | ~~Coverage >= 60%~~ ✅ done (90%/95% in CI) | 7.2 | M |
| 14 | ~~Auth rate limiting~~ ✅ done | 7.5 | S |
| 15 | Frontend tests (Vitest + Playwright) (🔧 Vitest done, Playwright not in CI) | 7.7 | L |
| 16 | Docker Compose healthchecks (🔧 prod done, dev partial) | 8.2 | M |
| 17 | ~~CI/CD: tests before merge~~ ✅ done | 8.3 | M |
| 18 | ~~Frontend npm dependency vulnerabilities (`npm audit`, 2 critical)~~ ✅ done | 8.8 | L |

### 🟡 Normal, mid-term backlog

| # | Feature | Epic | Size |
|---|---------|------|------|
| 19 | Sync UserChallenges (finalize) | 1.2 | M |
| 20 | Batch PATCH challenges (validate) | 1.3 | S |
| 21 | GPX streaming support | 2.4 | M |
| 22 | Auto evaluation after import | 3.3 | M |
| 23 | Map clustering (🔧 client done, MapDemo + server clustering remaining) | 4.1 | M |
| 24 | Targets map | 4.3 | S |
| 25 | ~~Real SMTP health check~~ ✅ done | 5.4 | S |
| 26 | Advanced statistics | 6.2 | L |
| 27 | Full-text cache search (🔧 search functional, relevance scoring remaining) | 6.3 | S |
| 28 | Challenge integration tests | 7.3 | M |
| 29 | ~~HTTP security headers~~ ✅ done | 8.5 | S |
| 30 | Automate build_date in CI | 8.6 | S |
| 31 | ~~Multi-country normalization framework (admin zones)~~ 🔧 code merged, VPS upload pending | 9.1 | XL |

### 🟢 Nice-to-have, long-term

| # | Feature | Epic | Size |
|---|---------|------|------|
| 32 | ~~Logout with server-side invalidation~~ ✅ done | 1.4 | M |
| 33 | Challenge suggestions | 3.4 | L |
| 34 | Finds heatmap | 4.2 | M |
| 35 | In-app notifications | 5.3 | L |
| 36 | Prometheus metrics | 7.6 | S |
| 37 | Centralized production logs | 8.7 | L |

---

## Section 10 - Maintenance

- [x] FIX-001 - Bump backend pins flagged by pip-audit (dnspython, pymongo, black, msgpack)
- [x] CHORE-001 - Replace passlib with argon2-cffi and bcrypt
- [x] CHORE-002 - Migrate backend packaging to uv and upgrade dependencies
- [x] CI-001 - Run backend integration tests in CI against a disposable MongoDB
- [x] FIX-002 - Return the standard error envelope on oversized uploads, calibrate the upload size test
- [x] CHORE-003 - Move the backend to Python 3.14
- [x] CHORE-004 - Configure Dependabot (uv, npm, docker, github-actions)
- [x] CHORE-005 - Keep Dependabot off deliberate upgrades (Python, Node, TypeScript majors)
- [x] CHORE-006 - Replace the deprecated lucide-vue-next with @lucide/vue
- [x] FIX-003 - Repair stale backend integration tests marked xfail
- [x] FIX-004 - Read the backend error envelope (error.message) in frontend error handling
- [x] FIX-005 - Copy every index option (partial, collation, text) when duplicating the test database
- [x] FIX-006 - Stop double-wrapping the GPX validation error message
- [x] CHORE-007 - Add a secret-scanning hook to pre-commit (portfolio standard)
- [x] FIX-007 - Cap the password length on register and login (argon2 hashes inputs of any size)
- [x] FIX-008 - Return 401 instead of 500 on login when the stored password hash is missing or empty
- [x] CHORE-008 - Plan the migration from motor (end of life since 2026-05-14) to the PyMongo async API
- [x] CI-002 - Run the Playwright e2e tests in CI
- [x] CHORE-009 - Replace the deprecated FastAPI `root_path` with the server root path (Docker CMD, compose, Traefik)
- [ ] CHORE-010 - Handle slowapi's use of `asyncio.iscoroutinefunction` before Python 3.16 (upstream fix or replacement)
- [x] CHORE-011 - Migrate class-based Pydantic `Config` to `ConfigDict` (app/domain/models/meta.py)
- [x] REFACTOR-001 - Remove the dead optional `dateutil` branch in the GPX data normalizer
- [x] REFACTOR-002 - Merge the duplicate upload reader in caches.py
- [x] REFACTOR-003 - Delete the 11 unused domain model modules (never imported, flagged by vulture in the Engineering-Radar dead-code criterion)
- [x] REFACTOR-004 - Delete the remaining dead backend symbols (target preview DTOs, SuccessResponse, TokenPair, RefreshTokenRequest, unused D/T matrix constants, logger alias)
- [x] REFACTOR-005 - Delete the dead `_current_user_id` and `find_nested_array_orphans` helpers, the unused `PatchTaskItem` model and the never-read `evaluated_in_ms` progress field, prefix the Sentry callback parameters required only by their signature (`_hint`, `_crumb`)
- [x] REFACTOR-006 - Delete the never-filled `metrics` task field and the never-emitted `NOT_AUTHENTICATED` error code (backend enum and frontend message)
- [x] REFACTOR-007 - Delete the uncalled `bulk_update_status` service method and its `validate_bulk_operation` validator (no route used them, and they passed a status where the validator expected an operation)
- [x] REFACTOR-008 - Bring every frontend function to a cyclomatic complexity of 10 or less (cache popup renderer, register and GPX import error mapping, shared paginated cache search for the bbox and radius pages, map recenter, target plotting, zone tooltip)
- [x] CI-003 - Let the changelog bot PR trigger CI (dispatched CI run on the bot branch, no PAT needed)
- [x] FIX-009 - Point the Swagger token URL at the /api-prefixed login route (Authorize returned 405)
- [x] CHORE-012 - Migrate from motor to the PyMongo async API before 2027-05-14 (plan in ADR 0010)
- [x] FIX-010 - Recenter the map on the user location without a pixel-rounded pan (flaky e2e map-center test)
- [x] FIX-011 - Allow the inline dark-theme script of `index.html` in the prod CSP by its hash (it was blocked, so dark-mode users saw a light flash)
- [x] CHORE-013 - Load prod config only through env_file, drop `--env-file` interpolation from the deploy
- [x] FIX-012 - Export the image variables once in the deploy script (the final `docker compose ps` failed without them)
- [x] FIX-013 - Give the prod compose image variables a `:latest` default so manual compose commands on the VPS work again
- [x] CHORE-014 - Align the Node runtime on 26 LTS (CI, frontend image, engines, @types/node, docs)
- [x] CI-004 - Pin every GitHub Action to its current major by commit SHA, changelog workflow on Node 26, align the Dependabot config (single actions group)
- [x] CI-005 - Rename the deploy workflow to build-push-deploy.yml, two explicit jobs (Build & push, Deploy), no functional change
- [x] CI-006 - Run one deploy at a time (concurrency group), so close merges no longer remove each other's containers
- [x] CHORE-015 - Update the frontend toolchain: TypeScript 6.0, Vite 8, Vue Router 5, @eslint/js 10, drop the esbuild override
- [x] CHORE-016 - Hold leaflet.markercluster majors in Dependabot (2.0 types target Leaflet 2, still beta)
- [x] CHORE-017 - Drop curl from the backend image (4 HIGH CVEs, only used by the healthcheck), the prod healthcheck now calls `/health` with Python
- [x] DOCS-001 - Add the Engineering-Radar quality badge (self-assessed global score) to the READMEs, linked to the public report
- [x] CHORE-018 - Standard pull request template and PR title rule in CONTRIBUTING
- [x] CHORE-019 - Dependabot waits 7 days before proposing a newly published version (`cooldown` on every ecosystem), against malicious or unstable releases pulled in on day one; security updates are not delayed
- [x] FIX-020 - Type the compact search aggregation pipeline (`_compact_lookups_and_project` return type, bbox pipeline), so mypy 2.5 no longer infers `list[object]` and the Dependabot update can pass
- [x] DOCS-004 - Align the README introduction with the other portfolio projects (language menu, title, tagline, stack and quality badges, Concept)
- [x] DOCS-005 - Align the README sections with the other portfolio projects (names, order, one pictogram per section)
- [x] FIX-021 - Patch the vulnerable dev dependencies `glob`, `minimatch` and `semver` (lockfile update, `js-beautify` 2.1.0 accepts the fixed `glob` 15)
- [x] CHORE-020 - Replace flowbite with `@tailwindcss/forms` (only its form field styles were used, and flowbite 5 loses the field colors and the focus ring without one of its themes)

## Section 11 - Localization

- [x] FEAT-001 - Give every backend error a stable error code (`AppError` / `ErrorCode`) so the frontend can localize it
- [x] FEAT-002 - Show every user-facing message in French: translate backend errors in the frontend from `error.code` (and validation `type`), backend message as fallback

## Section 12 - Tests

- [x] TEST-001 - Close per-file coverage gaps (files below 80% while the global gate passes) and load the `main.ts` entry point from `index.html`

## Section 13 - Observability

- [x] FEAT-003 - Report unhandled backend and frontend errors to Sentry (stack traces only, frontend events relayed through the backend), and log the traceback of every 500
- [x] FEAT-004 - Write backend logs as JSON lines on stderr (structlog), one line per request without query string, in place of the uvicorn access log

## Section 14 - Accounts

- [x] FEAT-005 - Password reset: emailed one-time link (hashed token, 1 hour), forgot and reset password pages, sessions issued before the reset can no longer be refreshed
- [x] FIX-015 - Put the "request a new link" and "back to login" links of the password reset pages on their own line (the reset page link wrapped next to the button)
- [x] FIX-016 - Reject status changes on a completed user challenge (the API accepted them although the UI offers no action, `current_status` was never read)
- [x] FIX-017 - Forward only the fields present in the PATCH body of a user challenge (a missing field reached the service as `None` and was unset: saving notes dropped the status, changing the status dropped the notes), and reject an explicit null status
- [x] FIX-018 - Reject an empty status string on a user challenge patch (`""` is falsy and slipped past the validity check), document the status rules (null, empty, unknown)
- [x] FIX-019 - Remove the dead map click handler of the radius search page: MapBase emits no `click`, so the listener got the native browser event, without `latlng`, and crashed when a click reached it in pick mode (reported by Sentry)

## Section 15 - Challenges

- [x] FEAT-006 - Progress page: completion chart over time, per-task found and missing counts, evaluate now button (`useProgress`)
