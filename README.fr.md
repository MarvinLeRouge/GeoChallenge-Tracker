🇫🇷 Version française | [🇬🇧 English version](README.md)

---

# 🧭 GeoChallenge Tracker

> *Suivi de challenges de géocaching full-stack : API REST FastAPI et MongoDB avec requêtes géospatiales, pipeline d'import GPX/ZIP, moteur de règles évaluant les conditions de challenge, et frontend Vue.js avec cartes interactives.*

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

GeoChallenge Tracker est une application web complète conçue pour les passionnés de géocaching. Elle permet de suivre les challenges personnalisés, d'importer les trouvailles au format GPX, de visualiser la progression sur carte et d'obtenir des statistiques sur la complétion des défis.

L'application permet aux géocacheurs passionnés de :
- Définir et suivre leurs challenges personnalisés
- Importer leurs trouvailles au format GPX
- Visualiser leur avancement sur carte (OpenStreetMap)
- Obtenir des projections de complétion via des statistiques
- Suivre les challenges classiques comme la matrice D/T et le calendrier
- Identifier les caches cibles pour atteindre leurs objectifs

---

## 🏗️ Architecture

Backend FastAPI + MongoDB (architecture en couches hexagonale), frontend Vue 3 + TypeScript. Voir [docs/architecture.fr.md](docs/architecture.fr.md) pour la vue d'ensemble, [docs/architecture/backend_architecture.fr.md](docs/architecture/backend_architecture.fr.md) et [docs/architecture/frontend_architecture.fr.md](docs/architecture/frontend_architecture.fr.md) pour les détails d'implémentation, et [docs/adr/](docs/adr/) pour le registre des décisions d'architecture.

---

## 📸 Copes d'écran

### Recherche de caches

#### Par rayon
[![Carte](docs/screenshots/caches-radius.png)](docs/screenshots/caches-radius.png)

#### Par Bbox
[![Carte](docs/screenshots/caches-bbox-1.png)](docs/screenshots/caches-bbox-1.png)

#### Par Bbox zoomée
[![Carte](docs/screenshots/caches-bbox-2.png)](docs/screenshots/caches-bbox-2.png)

### Challenges

#### Matrice non filtrée
[![Matrice non filtrée](docs/screenshots/matrix-any.png)](docs/screenshots/matrix-any.png)

#### Matrice filtrée
[![Matrice filtrée](docs/screenshots/matrix-wherigo.png)](docs/screenshots/matrix-wherigo.png)

#### Calendrier non filtrée
[![Calendrier non filtrée](docs/screenshots/calendar-any.png)](docs/screenshots/calendar-any.png)

#### Calendrier filtrée
[![Calendrier filtrée](docs/screenshots/calendar-mystery.png)](docs/screenshots/calendar-mystery.png)

---

## 🧱 Technologies utilisées

### Backend
- **FastAPI** - Framework web Python moderne et rapide
- **MongoDB** - Base de données NoSQL pour le stockage des données
- **PyMongo** (API async) - Pilote Python pour MongoDB
- **JWT** - Authentication par jetons web JSON
- **Pydantic** - Validation de données et gestion des paramètres
- **Python-Multipart** - Gestion du multipart form data pour les uploads
- **argon2-cffi + bcrypt** - Hachage des mots de passe (argon2id pour les nouveaux hashes, bcrypt conservé pour vérifier les anciens)
- **argon2-cffi** - Implémentation d'argon2id utilisée pour le hachage des mots de passe
- **bcrypt** - Conservé uniquement pour vérifier les anciens hashes, rehachés en argon2id à la connexion

### Frontend
- **Vue.js 3** - Framework JavaScript pour les interfaces utilisateur
- **TypeScript** - Superset typé de JavaScript
- **Vue Router** - Routeur officiel pour Vue.js
- **Pinia** - Solution de gestion d'état pour Vue.js
- **Tailwind CSS** - Framework CSS utilitaire
- **Flowbite** - Composants UI open-source basés sur Tailwind
- **Flowbite Vue** - Composants Vue.js basés sur Flowbite
- **Leaflet** - Bibliothèque JavaScript pour les cartes interactives
- **Leaflet Draw** - Outils de dessin interactifs pour les cartes Leaflet
- **Heroicons Vue** - Icônes SVG élégantes
- **Lucide Vue** - Icônes SVG légères
- **Vite** - Environnement de développement rapide

### DevOps & Déploiement
- **Docker** - Plateforme de conteneurisation
- **Docker Compose** - Outil pour définir et exécuter des applications multi-conteneurs
- **Traefik** - Reverse proxy avec routage par chemin, en dev et en prod (TLS via Let's Encrypt en prod)
- **Nginx** - Sert le build de production du frontend et le cache de tuiles de la carte
- **MongoDB Atlas** - Service cloud MongoDB (externement hébergé)

### Tests
- **Pytest** - Framework de test pour Python (backend)
- **pytest-cov** - Rapport de couverture pour pytest
- **Vitest** - Framework de tests unitaires (frontend)
- **Playwright** - Tests de bout en bout (Firefox, API simulée), exécutés en CI
- **Codecov** - Suivi et rapport de couverture de code
- **pip-audit / npm audit** - Analyse des vulnérabilités des dépendances en CI

---

## 🎯 Fonctionnalités

### Authentification & Gestion des utilisateurs
- Système d'inscription avec validation de mot de passe
- Authentification sécurisée avec JWT
- Vérification d'email avec codes de confirmation
- Renvoi d'email de vérification
- Gestion du profil utilisateur

### Gestion des caches
- Import de fichiers GPX/ZIP provenant de cgeo et Pocket Queries
- Recherche avancée de caches avec filtres multiples (type, difficulté, terrain, attributs, dates, etc.)
- Recherche géographique (dans une bounding box ou dans un rayon autour d'un point)
- Visualisation des caches sur carte interactive
- Récupération de caches par code GC ou par identifiant
- **Carte choroplèthe** : caches trouvées par zone administrative (drill-down régions → départements)
- **Carte répartition par type** : carte choroplèthe où cliquer sur une zone affiche le nombre de caches trouvées pour chacun des 13 types (y compris les zéros), dans un ordre canonique fixe

### Système de challenges
- Synchronisation automatique des challenges utilisateurs
- Suivi de l'état des challenges (pending, accepted, dismissed, completed)
- Mise à jour par lot des challenges
- Détail des informations pour chaque challenge
- Évaluation et persistance des cibles pour les challenges

### Challenges classiques
- Vérification de la matrice D/T (9x9 combinaisons difficulté/terrain)
- Vérification du challenge calendrier (365/366 jours)
- Support des filtres par type et taille de cache
- Visualisation interactive des résultats

### Suivi de progression
- Évaluation en temps réel de la progression
- Historique des snapshots de progression
- Calcul automatique de la première progression pour les nouveaux challenges
- Visualisation de l'évolution de la progression

### Identification des cibles
- Évaluation et persistance des cibles pour chaque challenge
- Liste paginée des cibles avec tri possible
- Recherche des cibles à proximité d'un point
- Suppression des cibles pour un challenge spécifique

### Gestion des tâches de challenge
- Visualisation des tâches d'un challenge
- Remplacement de l'ensemble des tâches avec maintien de l'ordre
- Validation des tâches sans persistance

### Maintenance et outils
- Analyse et nettoyage des enregistrements orphelins
- Sauvegarde complète de la base de données
- Restauration depuis un fichier de sauvegarde
- Backfill des données d'altitude pour les caches (admin seulement)

---

## 📡 API Routes

### Authentification (`/auth`)
- `POST /auth/register` - Enregistrement d'un nouvel utilisateur
- `POST /auth/login` - Connexion d'un utilisateur
- `POST /auth/refresh` - Renouvellement du token d'accès
- `GET /auth/verify-email` - Vérification d'email par code
- `POST /auth/verify-email` - Vérification d'email via POST
- `POST /auth/resend-verification` - Renvoi du code de vérification

### Base (`/`)
- `GET /cache_types` - Récupération de tous les types de cache
- `GET /cache_sizes` - Récupération de toutes les tailles de cache
- `GET /health` - Vérification de santé de l'API (connectivité base de données et email)
- `GET /version` - Version de l'API, environnement, date de build
- `GET /info` - Informations générales sur l'API

### Caches (`/caches`)
- `POST /caches/upload-gpx` - Import de caches depuis fichier GPX/ZIP
- `POST /caches/by-filter` - Recherche de caches par filtres
- `GET /caches/within-bbox` - Caches dans une bounding box
- `GET /caches/within-radius` - Caches autour d'un point (rayon)
- `GET /caches/{gc}` - Récupération d'une cache par code GC
- `GET /caches/by-id/{id}` - Récupération d'une cache par identifiant MongoDB

### Zones administratives (`/zones`, `/geo`)
- `GET /zones?country=FR&level=1` - Zones avec compteurs de caches trouvées par l'utilisateur
- `GET /zones/{code}?level=1` - Détail d'une zone avec compteur et 10 premières caches
- `GET /zones/{code}/type-stats?level=1` - Compteurs par type pour une zone (13 types, zéros inclus)
- `GET /geo/FR/regions.geojson` - FeatureCollection GeoJSON des régions françaises
- `GET /geo/FR/departements.geojson` - FeatureCollection GeoJSON des départements français

### Challenges (`/challenges`)
- `POST /challenges/refresh-from-caches` - Recréation des challenges à partir des caches

### Mes challenges (`/my/challenges`)
- `POST /my/challenges/sync` - Synchronisation des UserChallenges manquants
- `GET /my/challenges` - Liste des UserChallenges
- `PATCH /my/challenges` - Patch en lot de plusieurs UserChallenges
- `GET /my/challenges/{uc_id}` - Détail d'un UserChallenge
- `PATCH /my/challenges/{uc_id}` - Modification d'un UserChallenge
- `GET /my/challenges/basics/calendar` - Vérification du challenge calendrier
- `GET /my/challenges/basics/matrix` - Vérification du challenge matrice D/T

### Mes tâches de challenge (`/my/challenges/{uc_id}/tasks`)
- `GET /my/challenges/{uc_id}/tasks` - Liste des tâches d'un UserChallenge
- `PUT /my/challenges/{uc_id}/tasks` - Remplacement des tâches d'un UserChallenge
- `POST /my/challenges/{uc_id}/tasks/validate` - Validation des tâches sans persistance

### Mon profil (`/my/profile`)
- `PUT /my/profile/location` - Enregistrement de la localisation
- `GET /my/profile/location` - Récupération de la localisation
- `GET /my/profile` - Récupération du profil utilisateur
- `GET /my/profile/stats` - Statistiques utilisateur (nb trouvailles, challenges, etc.)
- `POST /my/profile/found-caches/sync` - Synchronisation des trouvailles depuis un fichier texte/GPX/JSON

### Mes cibles (`/my`)
- `POST /my/challenges/{uc_id}/targets/evaluate` - Évaluation des cibles d'un UserChallenge
- `GET /my/challenges/{uc_id}/targets` - Liste des cibles d'un UserChallenge
- `GET /my/challenges/{uc_id}/targets/nearby` - Liste des cibles proches d'un UserChallenge
- `GET /my/targets` - Liste de toutes les cibles
- `GET /my/targets/nearby` - Liste des cibles proches de tous les challenges
- `DELETE /my/challenges/{uc_id}/targets` - Suppression des cibles d'un UserChallenge

### Mon avancement (`/my/challenges`)
- `GET /my/challenges/{uc_id}/progress` - Récupération du dernier snapshot et historique
- `POST /my/challenges/{uc_id}/progress/evaluate` - Évaluation et sauvegarde d'un snapshot
- `POST /my/challenges/new/progress` - Évaluation de la première progression

### Élévation des caches (`/caches_elevation`)
- `POST /caches_elevation/caches/elevation/backfill` - Backfill de l'altitude manquante (admin)

### Maintenance (`/maintenance`, réservé admin)
- `GET /maintenance/db_cleanup` - Analyse de la base de données pour orphelins
- `DELETE /maintenance/db_cleanup` - Exécution du nettoyage des orphelins
- `GET /maintenance/db_cleanup/backups` - Liste des sauvegardes de nettoyage
- `GET /maintenance/backups/{filepath:path}` - Téléchargement d'un fichier de sauvegarde
- `POST /maintenance/db_full_backup` - Création d'une sauvegarde complète
- `POST /maintenance/db_full_restore/{filename}` - Restauration depuis une sauvegarde
- `GET /maintenance/db_backups` - Liste de tous les fichiers de sauvegarde
- `POST /maintenance/upload-gpx` - Réimport des attributs des caches à partir d'un fichier GPX
- `GET /maintenance/users/{user_id}/stats` - Statistiques d'un utilisateur spécifique
- `POST /maintenance/users/{user_id}/found-caches/sync` - Synchronisation des trouvailles d'un utilisateur

---

## 🐳 Installation & Lancement

> MongoDB **doit être accessible depuis l'extérieur** (par ex : MongoDB Atlas)

### 📁 Pré-requis
- Docker & Docker Compose installés
- Node.js (pour développement frontend)
- Une instance Traefik en cours d'exécution, rattachée au réseau Docker externe `traefik-public`, avec un entrypoint `web` sur le port 80 (voir [ADR-0004](docs/adr/0004-traefik-reverse-proxy-with-harmonized-dev-prod-routing.md))
- `127.0.0.1 gc-tracker.marvinlerouge.local` dans `/etc/hosts`
- Un fichier `.env` à la racine du projet, créé à partir de `.env.example`

### ▶️ Lancement en mode développement

```bash
# Construire et lancer les services
docker compose up --build

# Frontend : http://gc-tracker.marvinlerouge.local
# API : http://gc-tracker.marvinlerouge.local/api (Swagger UI sur /api/docs)
# Maildev (emails de dev) : http://localhost:1080
```

### 🔧 Configuration

Copiez `.env.example` en `.env` à la racine du projet et renseignez toutes les valeurs : le backend refuse de démarrer s'il manque une variable obligatoire (base de données, JWT, compte admin, SMTP, fournisseur d'altitude, limites d'upload). Les valeurs à remplacer par les vôtres sont :

```env
MONGODB_USER=your_mongodb_username
MONGODB_PASSWORD=your_mongodb_password
MONGODB_URI_TPL=mongodb+srv://[[MONGODB_USER]]:[[MONGODB_PASSWORD]]@cluster0.yourcluster.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0
MONGODB_DB=your_database_name
JWT_SECRET_KEY=your_jwt_secret_key
```

### 🧪 Lancement des tests

```bash
# Tests unitaires backend
cd backend
uv sync
uv run pytest tests/unit/ --cov=app --cov-report=term-missing -q

# Tests unitaires frontend (Vitest)
npx vitest run frontend/tests/unit

# Tests de bout en bout frontend (Playwright, Firefox, API simulée ; une fois : npx playwright install firefox)
npm run test:e2e
```

Les tests d'intégration backend (`backend/tests/integration/`) refusent toute base MongoDB non locale : en CI ils tournent sur un service `mongo:7` jetable, voir [`backend/tests/utils/README.fr.md`](backend/tests/utils/README.fr.md) pour les lancer en local. La CI exécute ces quatre suites sur chaque PR.

---

## 🔨 Build & Déploiement

### Build avec date de commit

Le script `scripts/build.sh` met à jour automatiquement la date de build dans `.env` en utilisant la date du dernier commit Git.

```bash
# Met à jour BUILD_DATE dans .env (à lancer depuis la racine du dépôt)
./scripts/build.sh

# Puis lancer l'application
docker compose up
```

**Note** : La date de build est affichée dans l'endpoint `/api/version` :

```bash
curl http://gc-tracker.marvinlerouge.local/api/version

# Réponse :
{
  "version": "x.y.z",
  "environment": "development",
  "build_date": "YYYY-MM-DDTHH:MM:SS+00:00"
}
```

### Workflow recommandé

1. Développer et tester vos modifications
2. Committer vos changements
3. Lancer `./build.sh` pour mettre à jour la build date
4. Tester l'application
5. Push sur GitHub

---

## 🗺️ Roadmap

Synthèse par priorité issue de la roadmap complète (voir [`docs/roadmap.fr.md`](docs/roadmap.fr.md) pour le détail, le contexte et les notes d'implémentation de chaque point).

### 🔴 Critique
- ✅ Reset de mot de passe (`/auth/forgot-password`, `/auth/reset-password`, FEAT-005)
- Import GPX asynchrone (Celery + Redis, l'import actuel est synchrone et peut timeout sur les gros fichiers)
- ✅ Page Progression (`/my/challenges/:id/progress` : graphique de complétion, manquants par tâche, FEAT-006)
- Page Targets (frontend) : la vue globale `/my/targets` est livrée, seule la vue par challenge reste un placeholder
- Logging structuré (remplacer les `print()`, ajouter des IDs de corrélation de requête)
- Séparation config dev/prod (un seul `.env` utilisé pour les deux aujourd'hui)
- HTTPS en production (renouvellement de certificat et HSTS non documentés/vérifiés)

### 🟠 Haute
- Validation GPX avant traitement complet en mémoire
- Recherche de caches par filtre (frontend) : API prête, page encore un placeholder
- Email de notification "challenge complété"
- Export GPX d'un challenge
- Healthcheck Docker Compose sur le service `backend` en dev (déjà présent en prod)

### 🟡 Normale
- Finaliser la logique de synchronisation UserChallenges (full vs delta)
- Valider le comportement du PATCH en masse des challenges
- Support du streaming pour les gros fichiers GPX
- Évaluation automatique de la progression après un import réussi
- Clustering des marqueurs sur la carte (fait sur les pages de recherche, reste `MapDemo.vue` et le clustering côté serveur)
- Vue carte dédiée pour les cibles d'un challenge
- Statistiques utilisateur avancées (graphiques d'évolution, projections de milestone)
- Recherche full-text sur les caches (fonctionnelle, reste le scoring par pertinence)
- Tests d'intégration challenges
- Automatiser l'injection du `BUILD_DATE` en CI

### 🟢 Nice-to-have
- Suggestions de challenges réalisables
- Heatmap des trouvailles
- Notifications in-app
- Métriques Prometheus
- Logs centralisés en production

---

## ✅ Récemment terminé

### 🔒 Durcissement sécurité

Audit complet selon le référentiel OWASP Top 10:2025 / ASVS 5.0, tous les constats résolus (4 critiques, 7 moyens, 4 mineurs) - voir `git log` pour les PR individuelles.

- ✅ **Critique** - Rate limiting / protection anti brute-force sur `/auth/login`, `/auth/register`, `/auth/resend-verification`
- ✅ **Critique** - Révocation du refresh token (aucun endpoint de logout n'invalide le refresh token de 7 jours côté serveur)
- ✅ **Critique** - Scan de vulnérabilités des dépendances en CI (`pip-audit` / `npm audit`)
- ✅ **Critique** - `now()` retournait l'heure locale naïve au lieu de l'UTC, traitée à tort comme UTC lors de l'encodage JWT
- ✅ Le code de vérification envoyé en paramètre GET se retrouve dans les logs d'accès et peut fuiter via l'en-tête `Referer`
- ✅ En-têtes de sécurité manquants (Content-Security-Policy, HSTS, Referrer-Policy, Permissions-Policy)
- ✅ Pas de plafond sur la taille cumulée décompressée à l'import ZIP/GPX (risque de zip bomb)
- ✅ Codes de vérification email stockés en clair en base
- ✅ Aucun logging des événements de sécurité pour les échecs de login
- ✅ Un claim JWT `sub` malformé déclenche un 500 générique au lieu d'un 401 propre
- ✅ `MaxBodySizeMiddleware` est contournable via le chunked transfer-encoding
- ✅ Le TTL de l'access token était codé en dur au lieu de suivre `jwt_expiration_minutes` en config
- ✅ Le hachage des mots de passe n'utilisait que bcrypt ; migré vers argon2id, avec re-hachage transparent des comptes existants à la connexion
- ✅ `cleanup_old_logs` utilisait `print()` au lieu du logger configuré
- ✅ Une restauration complète destructrice de la base (`drop_existing=True`) ne nécessitait rien de plus qu'un JWT admin valide (clé de confirmation à usage unique, même pattern que `db_cleanup`)

### 🎨 Audit design frontend

Mode sombre, plus 5 constats de cohérence/accessibilité, tous résolus - les conventions visuelles (rôles de couleur, typographie, composants) sont documentées dans [`docs/design-system.md`](docs/design-system.md).

- ✅ **Critique** - mode sombre implémenté de bout en bout (préférence backend, store de thème frontend, variantes `dark:` sur toutes les pages)
- ✅ Le détail des jours du calendrier n'était visible qu'au survol (attribut `title`) - les cellules de jour sont maintenant des boutons focusables révélant le détail au clic/tap aussi
- ✅ Stat-tiles multicolores (vert/bleu/violet/indigo) sans logique de couleur cohérente - chaque couleur porte maintenant un rôle fixe et documenté, réutilisé sur toutes les pages
- ✅ Cartes identiques répétées entre sections sans hiérarchie visuelle - les sections secondaires/de consultation ont maintenant un traitement plus léger que les sections principales/actionnables
- ✅ `console.log` de debug oubliés en code de production
- ✅ Feedback de chargement incohérent (spinner vs texte simple) selon les pages - unifié dans un composant `LoadingIndicator` partagé

### 📧 Migration de l'envoi d'emails (Brevo)

La production était déjà configurée pour envoyer via Brevo plutôt que le `mailhog` de test ; le service mort résiduel et un doublon de `MAIL_FROM` ont été nettoyés, et la délivrabilité réelle a été confirmée de bout en bout.

- ✅ Confirmé : la production envoie via Brevo (`SMTP_HOST=smtp-relay.brevo.com`, port/identifiants renseignés)
- ✅ Service `mailhog` devenu inutile supprimé de `docker-compose.prod.yml`
- ✅ Adresse expéditrice (`MAIL_FROM`) confirmée conforme à un domaine vérifié Brevo
- ✅ Email de test réel envoyé en production (`POST /maintenance/test-email`) - délivré, hors spam
- Le choix d'architecture de compte Brevo (partagé vs dédié entre projets) reste une décision multi-projets, suivie hors de ce repo

---

## 🤝 Contribution

Les contributions sont les bienvenues ! Voir [CONTRIBUTING.fr.md](docs/i18n/fr/CONTRIBUTING.fr.md) pour l'installation locale, la convention de nommage des branches, la convention de commit et le style de code.

---

## 📋 Licence

Ce projet est sous licence MIT - voir le fichier [LICENSE](LICENSE) pour plus de détails.
