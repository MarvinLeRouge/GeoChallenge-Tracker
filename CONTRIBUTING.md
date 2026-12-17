[🇫🇷 Version française](docs/i18n/fr/CONTRIBUTING.fr.md) | 🇬🇧 English version

---

# Contributing to GeoChallenge Tracker

Thank you for your interest in contributing. This document covers the prerequisites, workflow, and conventions to follow when submitting changes.

---

## Prerequisites

- **Docker & Docker Compose**: to run the full stack locally
- **Python 3.14+** (managed by uv from `backend/.python-version`): for backend development without Docker
- **Node.js 26 LTS**: for frontend development without Docker
- **Git**
- **[gitleaks](https://github.com/gitleaks/gitleaks)**: the pre-commit hook scans staged changes for secrets and refuses to commit without it

---

## Local setup

### Full stack (Docker)

```bash
git clone https://github.com/MarvinLeRouge/GeoChallenge-Tracker.git
cd GeoChallenge-Tracker
cp .env.example .env  # fill in the required values
docker compose up --build
```

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:8000`
- API docs: `http://localhost:8000/docs`

### Backend only

```bash
cd backend
uv sync
uv run uvicorn app.main:app --reload --port 8000
```

### Frontend only

The frontend has no separate `package.json`; it shares the one at the repository root, with Vite's `root` pointed at `frontend/`. Run these from the repository root:

```bash
npm install
npm run dev
```

---

## Running tests

```bash
cd backend
uv run pytest tests/unit/ --cov=app --cov-report=term-missing -q
```

Coverage thresholds (`codecov.yml`, blocking): project 90% (±1%), patch 95% (±5%).

---

## Workflow

1. **Fork** the repository
2. **Create a branch** from `main` following the naming convention below
3. **Commit** your changes following the commit convention below
4. **Open a Pull Request** against `main` with a clear description of what was changed and why
5. Wait for CI to pass before requesting a review

---

## Branch naming

| Type | Pattern | Example |
|------|---------|---------|
| Feature | `feat/short-description` | `feat/gpx-auto-evaluate` |
| Bug fix | `fix/short-description` | `fix/auth-redirect-loop` |
| Tests | `test/short-description` | `test/progress-service` |
| Documentation | `docs/short-description` | `docs/api-routes` |
| Chore / CI | `chore/short-description` | `chore/codecov` |
| Refactor | `refactor/short-description` | `refactor/targets-pipeline` |

Use lowercase kebab-case. No special characters.

---

## Commit convention

This project follows [Conventional Commits](https://www.conventionalcommits.org/).

```
<type>(<optional scope>): <short summary>

Modified files:
- path/to/file.ext: what was done
```

**Types:** `feat`, `fix`, `chore`, `docs`, `refactor`, `test`, `style`, `perf`, `ci`

**Summary:** imperative mood, lowercase, no trailing period.

**Examples:**

```
feat(targets): add nearby mode with radius filter

Modified files:
- backend/app/api/routes/targets.py: add within-radius query param
- frontend/src/pages/Targets.vue: add radius toggle and circle overlay
```

```
fix(auth): redirect to login on 401 response

Modified files:
- frontend/src/api/http.ts: add Axios interceptor for 401 handling
```

---

## Pull requests

- Title: `type(scope): summary (TYPE-NNN)`, the Conventional Commits summary plus the roadmap task ID, 72 characters at most.
- Description: the sections of `.github/pull_request_template.md`, in order: `Summary`, `After merge` (only when there are manual steps), `Test plan`.
- One task per pull request.

## Code style

- **Backend:** enforced by `ruff` (lint + format) and `mypy` (type checking). Run `ruff check backend/ && ruff format --check backend/ && mypy backend/` before pushing
- **Frontend:** enforced by ESLint and TypeScript. Run `npm run lint && npm run typecheck` before pushing
- **Secrets:** the pre-commit hook runs `gitleaks` on staged changes. A known false positive (test fixture) can be marked with a trailing `# gitleaks:allow` comment

CI will reject any PR that fails these checks.

---

## Code of Conduct

All interactions within the project, including any communication channel used by contributors, are governed by the [Code of Conduct](CODE_OF_CONDUCT.md).

---

## License

By contributing, you agree that your contributions will be licensed under the [MIT License](LICENSE).
