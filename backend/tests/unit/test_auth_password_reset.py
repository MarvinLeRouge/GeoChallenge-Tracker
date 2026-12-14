"""Tests POST /auth/forgot-password, POST /auth/reset-password, the refresh check
against password_changed_at, and the password reset email."""

import datetime as dt
from unittest.mock import AsyncMock

import pytest
from bson import ObjectId
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient

from app.api.routes import auth as auth_module
from app.core import email as email_module
from app.core.rate_limit import limiter
from app.core.security import create_refresh_token
from app.core.utils import now


def _make_app(mock_users):
    app = FastAPI()
    app.state.limiter = limiter
    app.include_router(auth_module.router)
    app.dependency_overrides[auth_module.users_coll] = lambda: mock_users
    return app


@pytest.fixture(autouse=True)
def _reset_rate_limits():
    limiter.reset()


@pytest.fixture
def mock_send(monkeypatch):
    send = AsyncMock()
    monkeypatch.setattr(auth_module, "send_password_reset_email", send)
    return send


async def _post(app, path, json):
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        return await client.post(path, json=json)


class TestForgotPassword:
    @pytest.mark.asyncio
    async def test_known_active_account_gets_a_hashed_token_and_an_email(self, mock_send):
        user_id = ObjectId()
        mock_users = AsyncMock()
        mock_users.find_one = AsyncMock(
            return_value={"_id": user_id, "email": "ada@example.com", "username": "ada"}
        )

        response = await _post(
            _make_app(mock_users), "/auth/forgot-password", {"email": "Ada@Example.com"}
        )

        assert response.status_code == 200
        query = mock_users.find_one.call_args.args[0]
        # EmailStr lowercases the domain; the case-insensitive collation covers the rest.
        assert query == {"email": "Ada@example.com", "is_active": {"$ne": False}}
        assert mock_users.find_one.call_args.kwargs["collation"] == auth_module.COLLATION_CI
        token = mock_send.call_args.kwargs["token"]
        update = mock_users.update_one.call_args.args[1]["$set"]
        assert update["reset_token"] == auth_module.hash_verification_code(token)
        assert update["reset_token_expires_at"] > now() + dt.timedelta(minutes=55)
        assert mock_send.call_args.kwargs["to_email"] == "ada@example.com"

    @pytest.mark.asyncio
    async def test_unknown_account_gets_the_same_answer_and_no_email(self, mock_send):
        mock_users = AsyncMock()
        mock_users.find_one = AsyncMock(return_value=None)

        response = await _post(
            _make_app(mock_users), "/auth/forgot-password", {"email": "nobody@example.com"}
        )

        assert response.status_code == 200
        assert response.json() == {
            "message": "If an account exists for this email, a reset link was sent."
        }
        mock_send.assert_not_called()
        mock_users.update_one.assert_not_awaited()

    @pytest.mark.asyncio
    async def test_invalid_email_is_rejected(self, mock_send):
        response = await _post(
            _make_app(AsyncMock()), "/auth/forgot-password", {"email": "not-an-email"}
        )

        assert response.status_code == 422


class TestResetPassword:
    @pytest.mark.asyncio
    async def test_valid_token_sets_the_password_and_consumes_the_token_atomically(self):
        mock_users = AsyncMock()
        mock_users.find_one_and_update = AsyncMock(return_value={"_id": ObjectId()})

        response = await _post(
            _make_app(mock_users),
            "/auth/reset-password",
            {"token": "tok", "new_password": "NewPass456!"},
        )

        assert response.status_code == 200
        query, update = mock_users.find_one_and_update.call_args.args
        assert query["reset_token"] == auth_module.hash_verification_code("tok")
        assert "$gte" in query["reset_token_expires_at"]
        assert update["$set"]["password_hash"] != "NewPass456!"
        assert update["$set"]["password_changed_at"] is not None
        assert update["$set"]["is_verified"] is True
        assert {"reset_token", "reset_token_expires_at", "verification_code"} <= set(
            update["$unset"]
        )

    @pytest.mark.asyncio
    async def test_invalid_expired_or_used_token_returns_400(self):
        mock_users = AsyncMock()
        mock_users.find_one_and_update = AsyncMock(return_value=None)

        response = await _post(
            _make_app(mock_users),
            "/auth/reset-password",
            {"token": "bad", "new_password": "NewPass456!"},
        )

        assert response.status_code == 400

    @pytest.mark.asyncio
    async def test_weak_password_is_rejected_before_any_lookup(self):
        mock_users = AsyncMock()

        response = await _post(
            _make_app(mock_users),
            "/auth/reset-password",
            {"token": "tok", "new_password": "weakpassword"},
        )

        assert response.status_code == 400
        mock_users.find_one_and_update.assert_not_awaited()


class TestForgotPasswordCooldown:
    @pytest.mark.asyncio
    async def test_a_link_issued_seconds_ago_is_kept(self, mock_send):
        mock_users = AsyncMock()
        mock_users.find_one = AsyncMock(
            return_value={
                "_id": ObjectId(),
                "email": "ada@example.com",
                "reset_token_expires_at": now() + auth_module.RESET_TOKEN_TTL,
            }
        )

        response = await _post(
            _make_app(mock_users), "/auth/forgot-password", {"email": "ada@example.com"}
        )

        assert response.status_code == 200
        mock_users.update_one.assert_not_awaited()
        mock_send.assert_not_called()

    @pytest.mark.asyncio
    async def test_an_older_link_is_replaced(self, mock_send):
        mock_users = AsyncMock()
        mock_users.find_one = AsyncMock(
            return_value={
                "_id": ObjectId(),
                "email": "ada@example.com",
                "reset_token_expires_at": now() + dt.timedelta(minutes=30),
            }
        )

        await _post(_make_app(mock_users), "/auth/forgot-password", {"email": "ada@example.com"})

        mock_users.update_one.assert_awaited_once()
        mock_send.assert_called_once()


@pytest.mark.parametrize(
    ("iat_offset", "expected"),
    [(-1, True), (0, False), (1, False)],
)
def test_issued_before_password_change_uses_whole_seconds(iat_offset, expected):
    from app.core.security import issued_before_password_change

    changed_at = dt.datetime(2026, 12, 14, 12, 0, 0, 700000)
    changed_second = int(changed_at.replace(tzinfo=dt.UTC).timestamp())

    assert issued_before_password_change(changed_second + iat_offset, changed_at) is expected


def test_no_password_change_never_refuses():
    from app.core.security import issued_before_password_change

    assert issued_before_password_change(None, None) is False


class TestAccessTokenAfterPasswordChange:
    @pytest.mark.asyncio
    async def test_access_token_issued_before_the_reset_is_refused(self, monkeypatch):
        from app.core import security
        from app.core.errors import AppError
        from app.core.security import create_access_token

        user_id = ObjectId()
        token = create_access_token(data={"sub": str(user_id)})
        users = AsyncMock()
        users.find_one = AsyncMock(
            return_value={
                "_id": user_id,
                "username": "ada",
                "email": "ada@example.com",
                "password_changed_at": now() + dt.timedelta(seconds=5),
            }
        )
        monkeypatch.setattr(security, "get_collection", AsyncMock(return_value=users))

        with pytest.raises(AppError) as excinfo:
            await security.get_current_user(token)

        assert excinfo.value.status_code == 401


class TestRefreshAfterPasswordChange:
    async def _refresh(self, monkeypatch, user_doc):
        token = create_refresh_token(data={"sub": str(user_doc["_id"])})
        mock_users = AsyncMock()
        mock_users.find_one = AsyncMock(return_value=user_doc)
        monkeypatch.setattr(auth_module, "is_refresh_token_revoked", AsyncMock(return_value=False))
        async with AsyncClient(
            transport=ASGITransport(app=_make_app(mock_users)), base_url="http://test"
        ) as client:
            client.cookies.set("refresh_token", token)
            return await client.post("/auth/refresh")

    @pytest.mark.asyncio
    async def test_token_issued_before_the_password_change_is_refused(self, monkeypatch):
        changed = now() + dt.timedelta(seconds=5)
        response = await self._refresh(
            monkeypatch, {"_id": ObjectId(), "is_active": True, "password_changed_at": changed}
        )

        assert response.status_code == 401

    @pytest.mark.asyncio
    async def test_token_issued_after_the_password_change_is_accepted(self, monkeypatch):
        changed = now() - dt.timedelta(minutes=5)
        response = await self._refresh(
            monkeypatch, {"_id": ObjectId(), "is_active": True, "password_changed_at": changed}
        )

        assert response.status_code == 200

    @pytest.mark.asyncio
    async def test_token_without_iat_is_refused_once_a_password_changed(self, monkeypatch):
        import jwt

        from app.core.settings import get_settings

        settings = get_settings()
        user_id = ObjectId()
        token = jwt.encode(
            {"sub": str(user_id), "jti": "x", "exp": now() + dt.timedelta(days=1)},
            settings.jwt_secret_key,
            algorithm=settings.jwt_algorithm,
        )
        mock_users = AsyncMock()
        mock_users.find_one = AsyncMock(
            return_value={"_id": user_id, "is_active": True, "password_changed_at": now()}
        )
        monkeypatch.setattr(auth_module, "is_refresh_token_revoked", AsyncMock(return_value=False))
        async with AsyncClient(
            transport=ASGITransport(app=_make_app(mock_users)), base_url="http://test"
        ) as client:
            client.cookies.set("refresh_token", token)
            response = await client.post("/auth/refresh")

        assert response.status_code == 401


class TestPasswordResetEmail:
    @pytest.mark.asyncio
    async def test_sends_the_reset_link(self, monkeypatch):
        send = AsyncMock()
        monkeypatch.setattr(email_module, "send", send)

        await email_module.send_password_reset_email(
            to_email="ada@example.com", username="ada", token="tok123"
        )

        message = send.call_args.args[0]
        assert message["To"] == "ada@example.com"
        body = message.get_content()
        assert "/reset-password?token=tok123" in body
        assert "ada" in body

    @pytest.mark.asyncio
    async def test_smtp_failure_is_logged_not_raised(self, monkeypatch):
        monkeypatch.setattr(email_module, "send", AsyncMock(side_effect=OSError("down")))

        await email_module.send_password_reset_email(
            to_email="ada@example.com", username="ada", token="tok123"
        )
