"""
Tests d'intégration pour les endpoints auth

Organisation par tags Swagger :
- Auth : /auth/*

Ces tests vérifient :
- Que l'authentification fonctionne
- Que la validation des mots de passe fonctionne
- Que la vérification email fonctionne
- Que le refresh token fonctionne correctement
"""

import asyncio
import datetime as dt

import jwt
import pytest
from bson import ObjectId

from app.api.routes.auth import hash_verification_code
from app.core.rate_limit import limiter
from app.core.security import create_refresh_token, hash_password
from app.core.settings import get_settings
from app.core.token_revocation import revoke_refresh_token

settings = get_settings()

# =============================================================================
# TAG: AUTH - Authentication Endpoints
# =============================================================================


class TestAuthEndpoints:
    """Tests des endpoints d'authentification."""

    @pytest.mark.asyncio
    async def test_login_with_test_admin(self, client, seeded_admin):
        """Test que l'admin de test peut se logger."""
        response = await client.post(
            "/auth/login", data={"username": "testadmin", "password": "Test123!"}
        )

        assert response.status_code == 200
        data = response.json()
        assert "access_token" in data
        assert data["token_type"] == "bearer"

    @pytest.mark.asyncio
    async def test_login_with_invalid_credentials(self, client):
        """Test que des credentials invalides échouent."""
        response = await client.post(
            "/auth/login", data={"username": "testadmin", "password": "WrongPassword"}
        )

        assert response.status_code == 401
        data = response.json()
        assert "error" in data
        assert data["error"]["code"] == "INVALID_CREDENTIALS"
        assert "message" in data["error"]

    @pytest.mark.asyncio
    async def test_login_unverified_user(self, client, test_db):
        """Test qu'un utilisateur non vérifié ne peut pas se logger."""
        import uuid
        from datetime import UTC, datetime

        unique_id = str(uuid.uuid4())[:8]

        # Créer un utilisateur non vérifié
        await test_db.users.insert_one(
            {
                "username": f"unverified_{unique_id}",
                "email": f"unverified_{unique_id}@example.com",
                "password_hash": hash_password("Test123!"),
                "is_verified": False,
                "is_active": True,
                "role": "user",
                "created_at": datetime.now(UTC).replace(tzinfo=None),
            }
        )

        response = await client.post(
            "/auth/login",
            data={"username": f"unverified_{unique_id}", "password": "Test123!"},
        )

        assert response.status_code == 401
        data = response.json()
        assert "error" in data
        assert "unverified" in data["error"].get("message", "").lower()

    @pytest.mark.asyncio
    async def test_register_new_user(self, client):
        """Test qu'on peut enregistrer un nouvel utilisateur."""
        import uuid

        unique_id = str(uuid.uuid4())[:8]

        user_data = {
            "username": f"newuser_{unique_id}",
            "email": f"newuser_{unique_id}@example.com",
            "password": "NewUser123!",
        }

        response = await client.post("/auth/register", json=user_data)

        assert response.status_code == 201
        data = response.json()
        assert "email" in data
        assert data["email"] == user_data["email"]

    @pytest.mark.asyncio
    async def test_register_weak_password(self, client):
        """Test qu'un mot de passe faible est rejeté."""
        import uuid

        unique_id = str(uuid.uuid4())[:8]

        # Mot de passe trop court (< 8 caractères)
        user_data = {
            "username": f"newuser_{unique_id}",
            "email": f"newuser_{unique_id}@example.com",
            "password": "weak",  # Trop court  # gitleaks:allow
        }

        response = await client.post("/auth/register", json=user_data)

        assert response.status_code == 422
        data = response.json()
        assert "error" in data or "detail" in data

    @pytest.mark.asyncio
    async def test_register_duplicate_email(self, client):
        """Test qu'on ne peut pas créer deux users avec le même email."""
        import uuid

        unique_id = str(uuid.uuid4())[:8]

        user_data = {
            "username": f"user_{unique_id}",
            "email": f"dup_{unique_id}@example.com",
            "password": "Test123!",
        }

        # Première inscription
        response1 = await client.post("/auth/register", json=user_data)
        assert response1.status_code == 201

        # Doublon
        response2 = await client.post("/auth/register", json=user_data)
        assert response2.status_code == 409


# =============================================================================
# TAG: AUTH - Email Verification Tests
# =============================================================================


class TestAuthEmailVerification:
    """Tests des endpoints de vérification d'email."""

    @pytest.mark.asyncio
    async def test_verify_email_with_valid_code(self, client, test_db):
        """Test que la vérification d'email fonctionne avec un code valide."""
        import uuid
        from datetime import UTC, datetime, timedelta

        unique_id = str(uuid.uuid4())[:8]
        verification_code = "ABC123XYZ"  # Code simple

        # Créer un utilisateur non vérifié avec un code de vérification
        # Le backend cherche: {"verification_code": hash_verification_code(code), "verification_expires_at": {"$gte": now_ts}}
        # (le code est haché en base, jamais stocké en clair - cf point #8 du plan sécurité)
        await test_db.users.insert_one(
            {
                "username": f"verifyuser_{unique_id}",
                "email": f"verify_{unique_id}@example.com",
                "password_hash": hash_password("Test123!"),
                "is_verified": False,
                "is_active": True,
                "role": "user",
                "verification_code": hash_verification_code(verification_code),
                "verification_expires_at": datetime.now(UTC).replace(tzinfo=None)
                + timedelta(hours=24),
                "created_at": datetime.now(UTC).replace(tzinfo=None),
            }
        )

        # Vérifier l'email avec le code
        response = await client.get(f"/auth/verify-email?code={verification_code}")
        data = response.json()

        assert response.status_code == 200
        assert "message" in data or "success" in data

        # Vérifier que l'utilisateur est maintenant vérifié
        user = await test_db.users.find_one({"username": f"verifyuser_{unique_id}"})
        assert user is not None
        assert user.get("is_verified") is True

    @pytest.mark.asyncio
    async def test_verify_email_with_invalid_code(self, client):
        """Test que la vérification d'email échoue avec un code invalide."""
        response = await client.get("/auth/verify-email?code=invalid_code_12345")

        assert response.status_code in [400, 404]
        data = response.json()
        assert "error" in data or "success" in data

    @pytest.mark.asyncio
    async def test_verify_email_post_method(self, client, test_db):
        """Test que la vérification d'email fonctionne via POST."""
        import uuid
        from datetime import UTC, datetime, timedelta

        unique_id = str(uuid.uuid4())[:8]
        verification_code = "POST123XYZ"

        # Créer un utilisateur non vérifié avec un code de vérification (haché en base)
        await test_db.users.insert_one(
            {
                "username": f"verifyuser_{unique_id}",
                "email": f"verify_{unique_id}@example.com",
                "password_hash": hash_password("Test123!"),
                "is_verified": False,
                "is_active": True,
                "role": "user",
                "verification_code": hash_verification_code(verification_code),
                "verification_expires_at": datetime.now(UTC).replace(tzinfo=None)
                + timedelta(hours=24),
                "created_at": datetime.now(UTC).replace(tzinfo=None),
            }
        )

        # Vérifier l'email avec le code via POST
        response = await client.post("/auth/verify-email", json={"code": verification_code})

        assert response.status_code == 200
        data = response.json()
        assert "message" in data or "success" in data

    @pytest.mark.asyncio
    async def test_resend_verification_email(self, client, test_db):
        """Test qu'on peut renvoyer un email de vérification."""
        import uuid
        from datetime import UTC, datetime

        unique_id = str(uuid.uuid4())[:8]

        # Créer un utilisateur non vérifié
        await test_db.users.insert_one(
            {
                "username": f"resenduser_{unique_id}",
                "email": f"resend_{unique_id}@example.com",
                "password_hash": hash_password("Test123!"),
                "is_verified": False,
                "is_active": True,
                "role": "user",
                "created_at": datetime.now(UTC).replace(tzinfo=None),
            }
        )

        # Demander le renvoi de l'email de vérification
        # Le backend attend "identifier" (username ou email)
        response = await client.post(
            "/auth/resend-verification",
            json={"identifier": f"resenduser_{unique_id}"},
        )

        # 200 (succès) ou 500 (email non configuré)
        assert response.status_code in [200, 500]

        if response.status_code == 200:
            data = response.json()
            assert "message" in data or "success" in data

    @pytest.mark.asyncio
    async def test_resend_verification_nonexistent_user(self, client):
        """Test que le renvoi pour un user inexistant ne révèle pas l'erreur."""
        response = await client.post(
            "/auth/resend-verification",
            json={"identifier": "nonexistent_user_12345"},
        )

        # Pour des raisons de sécurité, ne pas révéler si le user existe
        # 200 (message générique), 422 (validation), ou 500 (email non configuré)
        assert response.status_code in [200, 422, 500]
        if response.status_code == 200:
            data = response.json()
            assert "message" in data or "success" in data


# =============================================================================
# TAG: AUTH - Refresh Token Tests
# =============================================================================


class TestAuthRefreshToken:
    """Tests des endpoints de refresh token."""

    @pytest.mark.asyncio
    async def test_refresh_token_valid(self, client, seeded_admin):
        """Test qu'un refresh token valide génère un nouvel access token."""
        # D'abord, se connecter pour obtenir un refresh token
        login_response = await client.post(
            "/auth/login", data={"username": "testadmin", "password": "Test123!"}
        )
        assert login_response.status_code == 200
        # The refresh token travels in an HttpOnly cookie, not in the JSON body
        assert "refresh_token" not in login_response.json()
        assert login_response.cookies.get("refresh_token")

        # The client's cookie jar sends it back, as a browser would
        response = await client.post("/auth/refresh")

        assert response.status_code == 200
        body = response.json()
        assert "access_token" in body
        assert body["token_type"] == "bearer"

    @pytest.mark.asyncio
    async def test_refresh_token_invalid_signature(self, client):
        """Test qu'un refresh token falsifié est rejeté."""
        fake_token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.abc.def"
        response = await client.post("/auth/refresh", json={"refresh_token": fake_token})

        assert response.status_code == 401
        data = response.json()
        assert "error" in data

    @pytest.mark.asyncio
    async def test_refresh_token_expired(self, client, seeded_admin):
        """Test qu'un refresh token expiré est rejeté."""
        # Créer un token expiré pour l'admin de test
        expired_token = create_refresh_token(
            data={"sub": str(ObjectId("507f1f77bcf86cd799439011"))},
            expires_delta=dt.timedelta(days=-30),  # Déjà expiré
        )

        response = await client.post("/auth/refresh", json={"refresh_token": expired_token})

        assert response.status_code == 401
        data = response.json()
        assert "error" in data

    @pytest.mark.asyncio
    async def test_refresh_token_invalid_user(self, client):
        """Test qu'un refresh token pour un user inexistant est rejeté."""
        # Créer un token pour un ObjectId qui n'existe pas
        invalid_user_token = create_refresh_token(
            data={"sub": str(ObjectId("507f1f77bcf86cd799439999"))},
            expires_delta=dt.timedelta(days=7),
        )

        response = await client.post("/auth/refresh", json={"refresh_token": invalid_user_token})

        assert response.status_code == 401
        data = response.json()
        assert "error" in data

    @pytest.mark.asyncio
    async def test_refresh_token_inactive_user(self, client, test_db):
        """Test qu'un refresh token pour un user inactif est rejeté."""
        import uuid
        from datetime import UTC, datetime

        unique_id = str(uuid.uuid4())[:8]

        # Créer un utilisateur inactif (sans _id en dur, MongoDB le génère)
        result = await test_db.users.insert_one(
            {
                "username": f"inactive_user_{unique_id}",
                "email": f"inactive_{unique_id}@example.com",
                "password_hash": hash_password("Test123!"),
                "is_verified": True,
                "is_active": False,  # Inactif
                "role": "user",
                "created_at": datetime.now(UTC).replace(tzinfo=None),
            }
        )

        # Récupérer l'_id généré automatiquement
        user_id = str(result.inserted_id)

        # Créer un token pour cet utilisateur
        inactive_token = create_refresh_token(
            data={"sub": user_id},
            expires_delta=dt.timedelta(days=7),
        )

        response = await client.post("/auth/refresh", json={"refresh_token": inactive_token})

        assert response.status_code == 401
        data = response.json()
        assert "error" in data

    @pytest.mark.asyncio
    async def test_refresh_token_revoked(self, client, seeded_admin):
        """Test qu'un refresh token révoqué (denylist par jti) est rejeté."""
        token = create_refresh_token(
            data={"sub": str(ObjectId("507f1f77bcf86cd799439011"))},
            expires_delta=dt.timedelta(days=7),
        )
        payload = jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
        await revoke_refresh_token(
            payload["jti"], dt.datetime.fromtimestamp(payload["exp"], tz=dt.UTC)
        )

        client.cookies.set("refresh_token", token)
        response = await client.post("/auth/refresh")

        assert response.status_code == 401
        data = response.json()
        assert "error" in data


# =============================================================================
# TAG: AUTH - Logout Tests
# =============================================================================


class TestAuthLogout:
    """Tests de l'endpoint de déconnexion."""

    @pytest.mark.asyncio
    async def test_logout_clears_cookie_and_revokes_token(self, client, seeded_admin):
        """Test que le logout supprime le cookie et révoque le refresh token côté serveur."""
        login_response = await client.post(
            "/auth/login", data={"username": "testadmin", "password": "Test123!"}
        )
        assert login_response.status_code == 200
        refresh_cookie = client.cookies.get("refresh_token")
        assert refresh_cookie

        logout_response = await client.post("/auth/logout")
        assert logout_response.status_code == 200
        assert logout_response.json()["message"] == "Logged out"
        assert client.cookies.get("refresh_token") is None

        # Replaying the (now revoked) refresh token must be rejected
        client.cookies.set("refresh_token", refresh_cookie)
        replay_response = await client.post("/auth/refresh")
        assert replay_response.status_code == 401

    @pytest.mark.asyncio
    async def test_logout_without_session_is_idempotent(self, client):
        """Test que le logout réussit même sans session active (pas de cookie)."""
        response = await client.post("/auth/logout")

        assert response.status_code == 200
        assert response.json()["message"] == "Logged out"

    @pytest.mark.asyncio
    async def test_logout_with_invalid_cookie_is_idempotent(self, client):
        """Test que le logout réussit même avec un cookie invalide (rien à révoquer)."""
        client.cookies.set("refresh_token", "not-a-valid-jwt")
        response = await client.post("/auth/logout")

        assert response.status_code == 200
        assert response.json()["message"] == "Logged out"


# =============================================================================
# TAG: AUTH - Password reset
# =============================================================================


def _naive_utc_now() -> dt.datetime:
    return dt.datetime.now(dt.UTC).replace(tzinfo=None)


async def _insert_reset_user(test_db, *, token: str | None = None, expires_in_hours: float = 1):
    import uuid

    unique_id = str(uuid.uuid4())[:8]
    doc = {
        "username": f"resetuser_{unique_id}",
        "email": f"reset_{unique_id}@example.com",
        "password_hash": hash_password("OldPass123!"),
        "is_verified": True,
        "is_active": True,
        "role": "user",
        "created_at": _naive_utc_now(),
    }
    if token is not None:
        doc["reset_token"] = hash_verification_code(token)
        doc["reset_token_expires_at"] = _naive_utc_now() + dt.timedelta(hours=expires_in_hours)
    result = await test_db.users.insert_one(doc)
    return result.inserted_id, doc


class TestAuthPasswordReset:
    """Password reset: request by email, one-time token, new password."""

    @pytest.fixture(autouse=True)
    def _reset_rate_limits(self):
        limiter.reset()

    @pytest.mark.asyncio
    async def test_forgot_password_sends_a_link_and_stores_only_the_hash(
        self, client, test_db, mock_send_password_reset_email
    ):
        user_id, doc = await _insert_reset_user(test_db)

        response = await client.post("/auth/forgot-password", json={"email": doc["email"].upper()})

        assert response.status_code == 200
        mock_send_password_reset_email.assert_awaited_once()
        sent_token = mock_send_password_reset_email.await_args.kwargs["token"]
        stored = await test_db.users.find_one({"_id": user_id})
        assert stored["reset_token"] == hash_verification_code(sent_token)
        assert stored["reset_token"] != sent_token
        assert stored["reset_token_expires_at"] > _naive_utc_now() + dt.timedelta(minutes=55)

    @pytest.mark.asyncio
    async def test_forgot_password_does_not_reveal_unknown_accounts(
        self, client, test_db, mock_send_password_reset_email
    ):
        _, doc = await _insert_reset_user(test_db)
        known = await client.post("/auth/forgot-password", json={"email": doc["email"]})
        unknown = await client.post(
            "/auth/forgot-password", json={"email": "nobody_reset@example.com"}
        )

        assert unknown.status_code == known.status_code == 200
        assert unknown.json() == known.json()
        assert mock_send_password_reset_email.await_count == 1

    @pytest.mark.asyncio
    async def test_forgot_password_ignores_inactive_accounts(
        self, client, test_db, mock_send_password_reset_email
    ):
        user_id, doc = await _insert_reset_user(test_db)
        await test_db.users.update_one({"_id": user_id}, {"$set": {"is_active": False}})

        response = await client.post("/auth/forgot-password", json={"email": doc["email"]})

        assert response.status_code == 200
        mock_send_password_reset_email.assert_not_awaited()

    @pytest.mark.asyncio
    async def test_reset_password_sets_the_new_password_once(self, client, test_db):
        user_id, doc = await _insert_reset_user(test_db, token="reset-token-ok")

        response = await client.post(
            "/auth/reset-password",
            json={"token": "reset-token-ok", "new_password": "NewPass456!"},
        )

        assert response.status_code == 200
        stored = await test_db.users.find_one({"_id": user_id})
        assert "reset_token" not in stored
        assert "reset_token_expires_at" not in stored
        assert stored["password_changed_at"] is not None
        login = await client.post(
            "/auth/login", data={"username": doc["username"], "password": "NewPass456!"}
        )
        assert login.status_code == 200
        reused = await client.post(
            "/auth/reset-password",
            json={"token": "reset-token-ok", "new_password": "Other789!"},
        )
        assert reused.status_code == 400
        assert reused.json()["error"]["code"] == "RESET_TOKEN_INVALID"

    @pytest.mark.asyncio
    async def test_reset_password_rejects_an_expired_token(self, client, test_db):
        await _insert_reset_user(test_db, token="reset-token-old", expires_in_hours=-1)

        response = await client.post(
            "/auth/reset-password",
            json={"token": "reset-token-old", "new_password": "NewPass456!"},
        )

        assert response.status_code == 400
        assert response.json()["error"]["code"] == "RESET_TOKEN_INVALID"

    @pytest.mark.asyncio
    async def test_reset_password_rejects_an_unknown_token(self, client):
        response = await client.post(
            "/auth/reset-password",
            json={"token": "no-such-token", "new_password": "NewPass456!"},
        )

        assert response.status_code == 400
        assert response.json()["error"]["code"] == "RESET_TOKEN_INVALID"

    @pytest.mark.asyncio
    async def test_reset_password_enforces_the_password_policy(self, client, test_db):
        user_id, _ = await _insert_reset_user(test_db, token="reset-token-weak")

        response = await client.post(
            "/auth/reset-password",
            json={"token": "reset-token-weak", "new_password": "weakpassword"},
        )

        assert response.status_code == 400
        assert response.json()["error"]["code"].startswith("PASSWORD_")
        stored = await test_db.users.find_one({"_id": user_id})
        assert stored["reset_token"] == hash_verification_code("reset-token-weak")

    @pytest.mark.asyncio
    async def test_reset_password_logs_out_existing_sessions(self, client, test_db):
        user_id, _ = await _insert_reset_user(test_db, token="reset-token-sessions")
        old_refresh = create_refresh_token(
            data={"sub": str(user_id)},
            # Issued before the reset: iat strictly earlier than password_changed_at.
            expires_delta=dt.timedelta(days=7),
        )
        # JWT iat has a one-second resolution: make the reset land in a later second.
        await asyncio.sleep(1.1)

        reset = await client.post(
            "/auth/reset-password",
            json={"token": "reset-token-sessions", "new_password": "NewPass456!"},
        )
        assert reset.status_code == 200

        client.cookies.set("refresh_token", old_refresh, path="/auth")
        response = await client.post("/auth/refresh")

        assert response.status_code == 401
        assert response.json()["error"]["code"] == "INVALID_REFRESH_TOKEN"

    @pytest.mark.asyncio
    async def test_refresh_still_works_for_a_token_issued_after_the_reset(self, client, test_db):
        user_id, doc = await _insert_reset_user(test_db, token="reset-token-after")
        reset = await client.post(
            "/auth/reset-password",
            json={"token": "reset-token-after", "new_password": "NewPass456!"},
        )
        assert reset.status_code == 200

        login = await client.post(
            "/auth/login", data={"username": doc["username"], "password": "NewPass456!"}
        )
        assert login.status_code == 200
        response = await client.post("/auth/refresh")

        assert response.status_code == 200
