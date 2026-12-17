🇫🇷 Version française | [🇬🇧 English version](../../../CONTRIBUTING.md)

---

# Contribuer à GeoChallenge Tracker

Merci de l'intérêt que vous portez au projet. Ce document couvre les prérequis, le workflow et les conventions à respecter lors de la soumission de modifications.

---

## Prérequis

- **Docker & Docker Compose** : pour exécuter la stack complète en local
- **Python 3.14+** (géré par uv depuis `backend/.python-version`) : pour le développement backend sans Docker
- **Node.js 26 LTS** : pour le développement frontend sans Docker
- **Git**
- **[gitleaks](https://github.com/gitleaks/gitleaks)** : le hook pre-commit analyse les modifications indexées à la recherche de secrets et refuse de committer s'il est absent

---

## Setup local

### Stack complète (Docker)

```bash
git clone https://github.com/MarvinLeRouge/GeoChallenge-Tracker.git
cd GeoChallenge-Tracker
cp .env.example .env  # remplir les valeurs requises
docker compose up --build
```

- Frontend : `http://localhost:5173`
- Backend : `http://localhost:8000`
- Doc API : `http://localhost:8000/docs`

### Backend seul

```bash
cd backend
uv sync
uv run uvicorn app.main:app --reload --port 8000
```

### Frontend seul

Le frontend n'a pas de `package.json` séparé : il partage celui de la racine du dépôt, Vite ayant sa `root` pointée sur `frontend/`. Lancer ces commandes depuis la racine du dépôt :

```bash
npm install
npm run dev
```

---

## Lancer les tests

```bash
cd backend
uv run pytest tests/unit/ --cov=app --cov-report=term-missing -q
```

Seuils de couverture (`codecov.yml`, bloquants) : projet 90 % (±1 %), patch 95 % (±5 %).

---

## Workflow

1. **Forker** le dépôt
2. **Créer une branche** depuis `main` en respectant la convention de nommage ci-dessous
3. **Committer** les modifications en respectant la convention de commit ci-dessous
4. **Ouvrir une Pull Request** vers `main` avec une description claire de ce qui a été modifié et pourquoi
5. Attendre que la CI passe avant de demander une revue

---

## Nommage des branches

| Type | Pattern | Exemple |
|------|---------|---------|
| Fonctionnalité | `feat/description-courte` | `feat/gpx-auto-evaluate` |
| Correction | `fix/description-courte` | `fix/auth-redirect-loop` |
| Tests | `test/description-courte` | `test/progress-service` |
| Documentation | `docs/description-courte` | `docs/api-routes` |
| Chore / CI | `chore/description-courte` | `chore/codecov` |
| Refactoring | `refactor/description-courte` | `refactor/targets-pipeline` |

Utiliser le kebab-case en minuscules, sans caractères spéciaux.

---

## Convention de commit

Ce projet suit la spécification [Conventional Commits](https://www.conventionalcommits.org/).

```
<type>(<scope optionnel>): <résumé court>

Modified files:
- chemin/vers/fichier.ext : ce qui a été fait
```

**Types :** `feat`, `fix`, `chore`, `docs`, `refactor`, `test`, `style`, `perf`, `ci`

**Résumé :** mode impératif, minuscules, sans point final.

**Exemples :**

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

- Titre : `type(scope): summary (TYPE-NNN)`, le résumé Conventional Commits suivi de l'ID de tâche de la roadmap, 72 caractères maximum.
- Description : les sections de `.github/pull_request_template.md`, dans l'ordre : `Summary`, `After merge` (seulement s'il y a des étapes manuelles), `Test plan`.
- Une tâche par pull request.

## Style de code

- **Backend :** vérifié par `ruff` (lint + format) et `mypy` (typage). Exécuter `ruff check backend/ && ruff format --check backend/ && mypy backend/` avant de pousser
- **Frontend :** vérifié par ESLint et TypeScript. Exécuter `npm run lint && npm run typecheck` avant de pousser
- **Secrets :** le hook pre-commit lance `gitleaks` sur les modifications indexées. Un faux positif connu (fixture de test) peut être marqué d'un commentaire `# gitleaks:allow` en fin de ligne

La CI rejettera toute PR qui ne passe pas ces vérifications.

---

## Code de conduite

Toute interaction dans le cadre du projet, y compris sur tout canal de communication utilisé par les contributeurs, est régie par le [code de conduite](CODE_OF_CONDUCT.fr.md).

---

## Licence

En contribuant, vous acceptez que vos contributions soient publiées sous la [licence MIT](../../../LICENSE).
