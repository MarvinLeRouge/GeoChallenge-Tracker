# backend/app/api/routes/auth.py
# Authentication and user management routes:
# - Registration, login, token refresh
# - Email verification and code resend
# - Password reset (emailed one-time token)
# - Uses JWT and sends confirmation emails

from __future__ import annotations

import datetime as dt
from typing import Annotated, Any

import jwt
from fastapi import (
    APIRouter,
    BackgroundTasks,
    Body,
    Cookie,
    Depends,
    Query,
    Request,
    Response,
    status,
)
from jwt import PyJWTError as JWTError
from pydantic import BaseModel, Field
from pymongo.asynchronous.collection import AsyncCollection
from pymongo.collation import Collation

from app.api.dto.user_profile import VerifyEmailBody
from app.core.bson_utils import PyObjectId
from app.core.email import send_password_reset_email, send_verification_email
from app.core.errors import AppError, ErrorCode
from app.core.logging_config import get_security_logger
from app.core.rate_limit import (
    FORGOT_PASSWORD_RATE_LIMIT,
    LOGIN_RATE_LIMIT,
    REGISTER_RATE_LIMIT,
    RESEND_VERIFICATION_RATE_LIMIT,
    RESET_PASSWORD_RATE_LIMIT,
    rate_limited,
)
from app.core.security import (
    PASSWORD_ERROR_CODES,
    create_access_token,
    create_refresh_token,
    hash_password,
    issued_before_password_change,
    needs_rehash,
    validate_password_strength,
    verify_password,
)
from app.core.settings import get_settings
from app.core.token_revocation import is_refresh_token_revoked, revoke_refresh_token
from app.core.utils import now
from app.db.mongodb import get_collection
from app.domain.models.user import (
    PASSWORD_MAX_LENGTH,
    ForgotPasswordRequest,
    ResendVerificationRequest,
    ResetPasswordRequest,
    TokenResponse,
    UserInRegister,
    UserOut,
)

settings = get_settings()
security_logger = get_security_logger()

router = APIRouter(prefix="/auth", tags=["Auth"])

# Case-insensitive collation (case-insensitive, accent-sensitive)
COLLATION_CI = Collation(locale="en", strength=2)


def create_verification_code() -> str:
    """Creates a random, unique verification code."""
    import secrets

    return secrets.token_urlsafe(24)


def hash_verification_code(code: str) -> str:
    """Hashes a verification code for storage.

    Description:
        Verification codes are high-entropy random tokens (not user-chosen secrets),
        so a fast cryptographic hash (SHA-256) is appropriate here, unlike password
        hashing. Storing only the hash means a stolen `users` collection dump can't
        be used to activate unverified accounts before the code naturally expires.

    Args:
        code (str): Plaintext verification code.

    Returns:
        str: Hex-encoded SHA-256 digest.
    """
    import hashlib

    return hashlib.sha256(code.encode("utf-8")).hexdigest()


async def users_coll() -> AsyncCollection:
    """Returns the MongoDB `users` collection."""
    return await get_collection("users")


class MessageOut(BaseModel):
    message: str = Field(..., examples=["OK"])


# DONE: [BACKLOG] Route /auth/register (POST) verified
@router.post(
    "/register",
    response_model=UserOut,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new user",
    description=(
        "Creates a user account with a unique email and username.\n\n"
        "- Validates password strength\n"
        "- Hashes the password\n"
        "- Sends a verification email with a code (valid 24h)\n"
        "- Returns the public information of the created account"
    ),
)
@rate_limited(REGISTER_RATE_LIMIT)
async def register(
    request: Request,
    response: Response,
    payload: Annotated[
        UserInRegister,
        Body(..., description="Registration data: username, email, and password."),
    ],
    users: Annotated[AsyncCollection, Depends(users_coll)],
    background_tasks: BackgroundTasks,
):
    """Registers a user.

    Description:
        Creates a new user after validating password strength and uniqueness (email/username).
        Generates a verification code and sends an email. The account is created unverified.

    Args:
        payload (UserInRegister): Registration data (username, email, password).
        users (AsyncCollection): MongoDB users collection.

    Returns:
        UserOut: Public user data (id, username, email, role).
    """

    username = (payload.username or "").strip()
    email = (payload.email or "").strip()

    is_valid, error_msg = validate_password_strength(payload.password)
    if not is_valid:
        raise AppError(400, PASSWORD_ERROR_CODES[error_msg], error_msg)

    # Case-insensitive uniqueness check (without *_lower fields)
    existing = await users.find_one(
        {"$or": [{"username": username}, {"email": email}]},
        collation=COLLATION_CI,
        projection={"_id": 1},
    )
    if existing:
        raise AppError(
            status_code=409,
            code=ErrorCode.USERNAME_OR_EMAIL_TAKEN,
            detail="Username or email already used",
        )

    verification_code = create_verification_code()
    doc = {
        "username": username,
        "email": email,
        "role": "user",
        "is_active": True,
        "is_verified": False,
        "preferences": {"language": "fr", "dark_mode": False},
        "password_hash": hash_password(payload.password),
        "verification_code": hash_verification_code(verification_code),
        "verification_expires_at": now() + dt.timedelta(hours=24),
        "created_at": now(),
        "updated_at": None,
    }
    res = await users.insert_one(doc)

    if background_tasks:
        background_tasks.add_task(
            send_verification_email,
            to_email=email,
            username=username,
            code=verification_code,
        )

    created = await users.find_one(
        {"_id": res.inserted_id}, {"_id": 1, "email": 1, "username": 1, "role": 1}
    )

    if created is None:
        raise AppError(
            status_code=500,
            code=ErrorCode.USER_CREATION_FAILED,
            detail="Failed to retrieve created user",
        )

    return {
        "_id": created["_id"],
        "email": created["email"],
        "username": created["username"],
        "role": created.get("role", "user"),
    }


def _extract_form_credentials(form: Any) -> tuple[str, str]:
    """Extract (identifier, password) from a parsed form payload.

    Args:
        form: Parsed form data (from `request.form()`).

    Returns:
        tuple[str, str]: `(ident, password)`, possibly empty if missing.
    """
    # Safe extraction with type checking
    raw_ident = form.get("username") or form.get("identifier") or ""
    raw_password = form.get("password") or ""

    # Ensure we have strings, not UploadFile objects
    ident = raw_ident.strip() if isinstance(raw_ident, str) else ""
    password = raw_password if isinstance(raw_password, str) else ""
    return ident, password


async def _extract_json_credentials(request: Request) -> tuple[str, str]:
    """Extract (identifier, password) from a JSON login request body.

    Args:
        request (Request): The current request.

    Returns:
        tuple[str, str]: `(ident, password)`, possibly empty if missing.
    """
    try:
        body = await request.json()
    except Exception:
        body = {}
    ident = (body.get("identifier") or body.get("username") or body.get("email") or "").strip()
    password = body.get("password") or ""
    return ident, password


async def _extract_login_credentials(request: Request) -> tuple[str, str]:
    """Extract (identifier, password) from a form or JSON login request.

    Description:
        Accepts `application/x-www-form-urlencoded`, `multipart/form-data`, and JSON.

    Args:
        request (Request): The current request.

    Returns:
        tuple[str, str]: `(ident, password)`, possibly empty if missing.
    """
    ctype = request.headers.get("content-type", "")

    if "application/x-www-form-urlencoded" in ctype or "multipart/form-data" in ctype:
        form = await request.form()
        return _extract_form_credentials(form)

    return await _extract_json_credentials(request)


def _password_matches(password: str, stored_hash: str | None) -> bool:
    """Check a login password against the stored hash, never raising.

    Description:
        An oversized password can never match (register caps it), so it is rejected
        before hashing. A missing, empty or unrecognized stored hash counts as a
        mismatch, so login answers 401 instead of failing with a 500.
    """
    if len(password) > PASSWORD_MAX_LENGTH or not stored_hash:
        return False
    try:
        return verify_password(password, stored_hash)
    except ValueError:
        return False


async def _authenticate_user(
    users: AsyncCollection, ident: str, password: str, request: Request
) -> dict[str, Any]:
    """Authenticate a user by identifier and password, raising on failure.

    Args:
        users (AsyncCollection): Users collection.
        ident (str): Username or email.
        password (str): Plain password.
        request (Request): The current request (for logging the client IP).

    Returns:
        dict: The authenticated user document.

    Raises:
        HTTPException: 401 if credentials are invalid.
    """
    user = await users.find_one(
        {"$or": [{"email": ident}, {"username": ident}]},
        collation=COLLATION_CI,
    )
    if user is None or not _password_matches(password, user.get("password_hash")):
        security_logger.warning(
            "Failed login attempt (invalid credentials): identifier=%r ip=%s",
            ident,
            request.client.host if request.client else "unknown",
        )
        raise AppError(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code=ErrorCode.INVALID_CREDENTIALS,
            detail="Invalid credentials",
        )
    return user


async def _rehash_password_if_needed(
    users: AsyncCollection, user: dict[str, Any], password: str
) -> None:
    """Transparently migrate a legacy password hash to the current scheme.

    Description:
        The plain password was just confirmed correct, so this is a safe place to
        migrate legacy (bcrypt) hashes to the current scheme (argon2id).

    Args:
        users (AsyncCollection): Users collection.
        user (dict): The authenticated user document.
        password (str): Plain password (already verified).
    """
    if needs_rehash(user.get("password_hash", "")):
        await users.update_one(
            {"_id": user["_id"]}, {"$set": {"password_hash": hash_password(password)}}
        )


def _ensure_user_verified(user: dict[str, Any], ident: str, request: Request) -> None:
    """Raise if the authenticated user hasn't verified their account.

    Args:
        user (dict): The authenticated user document.
        ident (str): Username or email (for logging).
        request (Request): The current request (for logging the client IP).

    Raises:
        HTTPException: 401 if the account isn't verified.
    """
    if not user.get("is_verified", False):
        security_logger.info(
            "Login attempt on unverified account: identifier=%r ip=%s",
            ident,
            request.client.host if request.client else "unknown",
        )
        raise AppError(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code=ErrorCode.UNVERIFIED_USER,
            detail="Unverified user",
        )


def _set_refresh_token_cookie(response: Response, refresh_token: str) -> None:
    """Set the refresh-token HttpOnly cookie on the response.

    Args:
        response (Response): The current response.
        refresh_token (str): The refresh token value.
    """
    response.set_cookie(
        key="refresh_token",
        value=refresh_token,
        httponly=True,
        secure=settings.environment == "production",
        samesite="lax",
        max_age=7 * 24 * 3600,
        # Scoped to /auth (not just /auth/refresh) so it also reaches /auth/logout.
        path="/auth",
    )


# DONE: [BACKLOG] Route /auth/login (POST) verified
@router.post(
    "/login",
    response_model=TokenResponse,
    summary="Log in a user",
    description=(
        "Authenticates via OAuth2 form **or** JSON (username/email + password).\n\n"
        "- Returns an access token in the JSON response\n"
        "- Sets the refresh token in an HttpOnly cookie (7 days)\n"
        "- The account must be verified\n"
        "- 401 if credentials are invalid or account is unverified"
    ),
)
@rate_limited(LOGIN_RATE_LIMIT)
async def login(
    request: Request,
    response: Response,
    users: Annotated[AsyncCollection, Depends(users_coll)],
):
    """Logs in a user.

    Description:
        Authenticates the user with an identifier (username/email) and password, then generates an access token
        and a JWT refresh token. Accepts `application/x-www-form-urlencoded`, `multipart/form-data`, and JSON.

    Args:
        request (Request): HTTP request (JSON or form support).
        users (AsyncCollection): MongoDB users collection.

    Returns:
        TokenResponse: Contains access_token and token_type (the refresh token is set as an HttpOnly cookie).
    """
    ident, password = await _extract_login_credentials(request)

    if not ident or not password:
        raise AppError(
            status_code=422, code=ErrorCode.MISSING_CREDENTIALS, detail="Missing credentials"
        )

    user = await _authenticate_user(users, ident, password, request)

    # The plain password was just confirmed correct above, so this is a safe place to
    # transparently migrate legacy (bcrypt) hashes to the current scheme (argon2id).
    await _rehash_password_if_needed(users, user, password)

    _ensure_user_verified(user, ident, request)

    sub = str(user["_id"])
    access_token = create_access_token(data={"sub": sub})
    refresh_token = create_refresh_token(data={"sub": sub})
    _set_refresh_token_cookie(response, refresh_token)
    return {"access_token": access_token, "token_type": "bearer"}


# DONE: [BACKLOG] Route /auth/refresh (POST) verified
@router.post(
    "/refresh",
    response_model=TokenResponse,
    summary="Renew the access token",
    description=(
        "Generates a new access token from the refresh token (HttpOnly cookie).\n\n"
        "- Validates the refresh token\n"
        "- Checks that the user is active\n"
        "- Returns a new access token"
    ),
)
async def refresh_token(
    users: Annotated[AsyncCollection, Depends(users_coll)],
    refresh_token: Annotated[str | None, Cookie()] = None,
):
    """Refreshes the access token.

    Description:
        Reads the refresh token from the HttpOnly cookie, checks the user’s existence and status,
        then generates a new access token.

    Args:
        users (AsyncCollection): MongoDB users collection.
        refresh_token (str | None): Refresh token read from the HttpOnly cookie.

    Returns:
        TokenResponse: New access token.
    """
    if not refresh_token:
        raise AppError(status_code=401, code=ErrorCode.NO_REFRESH_TOKEN, detail="No refresh token")
    try:
        data = jwt.decode(
            refresh_token,
            settings.jwt_secret_key,
            algorithms=[settings.jwt_algorithm],
        )
        sub = data.get("sub")
        if not sub:
            raise AppError(
                status_code=401,
                code=ErrorCode.INVALID_REFRESH_TOKEN,
                detail="Invalid refresh token",
            )
        jti = data.get("jti")
        if jti and await is_refresh_token_revoked(jti):
            raise AppError(
                status_code=401,
                code=ErrorCode.INVALID_REFRESH_TOKEN,
                detail="Invalid refresh token",
            )
    except JWTError as e:
        raise AppError(
            status_code=401, code=ErrorCode.INVALID_REFRESH_TOKEN, detail="Invalid refresh token"
        ) from e

    user = await users.find_one(
        {"_id": PyObjectId(sub)}, {"_id": 1, "is_active": 1, "password_changed_at": 1}
    )
    if (
        not user
        or not user.get("is_active", True)
        or issued_before_password_change(data.get("iat"), user.get("password_changed_at"))
    ):
        raise AppError(
            status_code=401, code=ErrorCode.INVALID_REFRESH_TOKEN, detail="Invalid refresh token"
        )

    access_token = create_access_token(data={"sub": str(user["_id"])})
    return {"access_token": access_token, "token_type": "bearer"}


@router.post(
    "/logout",
    response_model=MessageOut,
    summary="Log out the current user",
    description=(
        "Revokes the refresh token server-side (if present and valid) and clears the cookie.\n\n"
        "- Idempotent: always returns success, even without an active session\n"
        "- Does not require a valid access token"
    ),
)
async def logout(
    response: Response,
    refresh_token: Annotated[str | None, Cookie()] = None,
):
    """Logs out the user.

    Description:
        Adds the refresh token's `jti` to the server-side denylist (until its natural
        expiration) if the cookie is present and decodable, then clears the cookie.
        Always succeeds, regardless of whether a session existed.

    Args:
        response (Response): HTTP response (used to clear the cookie).
        refresh_token (str | None): Refresh token read from the HttpOnly cookie.

    Returns:
        MessageOut: Confirmation message.
    """
    if refresh_token:
        try:
            data = jwt.decode(
                refresh_token,
                settings.jwt_secret_key,
                algorithms=[settings.jwt_algorithm],
            )
            jti = data.get("jti")
            exp = data.get("exp")
            if jti and exp:
                await revoke_refresh_token(jti, dt.datetime.fromtimestamp(exp, tz=dt.UTC))
        except JWTError:
            pass  # Nothing to revoke if the token is invalid or already expired

    response.delete_cookie(
        key="refresh_token",
        path="/auth",
        httponly=True,
        secure=settings.environment == "production",
        samesite="lax",
    )
    return {"message": "Logged out"}


# DONE: [BACKLOG] Route /auth/verify-email (GET) verified
@router.get(
    "/verify-email",
    response_model=MessageOut,
    summary="Verify email by code",
    description=(
        "Verifies a confirmation code received by email.\n\n"
        "- Activates the user if the code is valid and not expired\n"
        "- Removes the code and its expiration\n"
        "- Returns a confirmation message\n\n"
        "Kept for compatibility (e.g. manual/curl use); the frontend uses the POST "
        "variant instead, since a code in a query param ends up in access logs."
    ),
)
async def verify_email(
    code: Annotated[
        str, Query(..., description="Verification code received by email, valid for 24h.")
    ],
    users: Annotated[AsyncCollection, Depends(users_coll)],
):
    """Verifies email.

    Description:
        Checks that the provided code matches a pending, non-expired verification,
        then permanently activates the user.

    Args:
        code (str): Verification code sent by email.
        users (AsyncCollection): MongoDB users collection.

    Returns:
        MessageOut: Message confirming verification.
    """
    now_ts = now()
    user = await users.find_one(
        {
            "verification_code": hash_verification_code(code),
            "verification_expires_at": {"$gte": now_ts},
        },
        projection={"_id": 1},
    )
    if not user:
        raise AppError(
            status_code=400,
            code=ErrorCode.VERIFICATION_CODE_INVALID,
            detail="Invalid or expired verification code",
        )

    await users.update_one(
        {"_id": user["_id"]},
        {
            "$set": {"is_verified": True, "updated_at": now_ts},
            "$unset": {"verification_code": "", "verification_expires_at": ""},
        },
    )
    return {"message": "Email verified"}


# DONE: [BACKLOG] Route /auth/verify-email (POST) verified
@router.post(
    "/verify-email",
    response_model=MessageOut,
    summary="Verify email via POST",
    description="POST alternative to submit the verification code in a JSON body.",
)
async def verify_email_post(
    body: Annotated[
        VerifyEmailBody, Body(..., description="Object containing the verification code.")
    ],
    users: Annotated[AsyncCollection, Depends(users_coll)],
):
    """Verifies email (POST).

    Description:
        Same as the GET version but receives the code in a JSON body.

    Args:
        body (VerifyEmailBody): Object containing the verification code.
        users (AsyncCollection): MongoDB users collection.

    Returns:
        MessageOut: Message confirming verification.
    """
    return await verify_email(code=body.code, users=users)


# DONE: [BACKLOG] Route /auth/resend-verification (POST) verified
@router.post(
    "/resend-verification",
    response_model=MessageOut,
    summary="Resend the verification code",
    description=(
        "Regenerates and resends a verification email if the account exists and is not yet activated.\n\n"
        "- Does not reveal whether the account actually exists\n"
        "- Updates the code expiration (24h)"
    ),
)
@rate_limited(RESEND_VERIFICATION_RATE_LIMIT)
async def resend_verification(
    request: Request,
    response: Response,
    body: Annotated[
        ResendVerificationRequest,
        Body(..., description="Identifier (username or email) of the user."),
    ],
    users: Annotated[AsyncCollection, Depends(users_coll)],
    background_tasks: BackgroundTasks,
):
    """Resends a verification email.

    Description:
        Generates and sends a new verification code for the identified user (username/email),
        if their account is not yet verified.

    Args:
        body (ResendVerificationRequest): Identifier (username or email).
        users (AsyncCollection): MongoDB users collection.

    Returns:
        MessageOut: Confirmation message (without revealing whether the account exists).
    """
    ident = (body.identifier or "").strip()
    user = await users.find_one(
        {"$or": [{"email": ident}, {"username": ident}]},
        collation=COLLATION_CI,
        projection={"_id": 1, "email": 1, "is_verified": 1},
    )
    if user and not user.get("is_verified", False):
        code = create_verification_code()
        await users.update_one(
            {"_id": user["_id"]},
            {
                "$set": {
                    "verification_code": hash_verification_code(code),
                    "verification_expires_at": now() + dt.timedelta(hours=24),
                    "updated_at": now(),
                }
            },
        )
        if background_tasks:
            background_tasks.add_task(
                send_verification_email,
                to_email=user["email"],
                username=user.get("username", ""),
                code=code,
            )

    return {"message": "If the account exists and is not verified, a new email was sent."}


RESET_TOKEN_TTL = dt.timedelta(hours=1)
# A pending link is kept, not replaced, for this long: limits mailbox spam and link invalidation.
RESET_REQUEST_COOLDOWN = dt.timedelta(minutes=1)


def _reset_requested_recently(expires_at: dt.datetime | None) -> bool:
    """Tells whether a reset link was issued less than RESET_REQUEST_COOLDOWN ago."""
    if expires_at is None:
        return False
    return expires_at - RESET_TOKEN_TTL > now() - RESET_REQUEST_COOLDOWN


@router.post(
    "/forgot-password",
    response_model=MessageOut,
    summary="Request a password reset link",
    description=(
        "Emails a one-time password reset link (valid 1 hour) if an active account uses this email.\n\n"
        "- Always answers the same message, whether or not the account exists\n"
        "- A new request replaces any previous link"
    ),
)
@rate_limited(FORGOT_PASSWORD_RATE_LIMIT)
async def forgot_password(
    request: Request,
    response: Response,
    body: Annotated[ForgotPasswordRequest, Body(..., description="Email of the account.")],
    users: Annotated[AsyncCollection, Depends(users_coll)],
    background_tasks: BackgroundTasks,
):
    """Starts a password reset.

    Description:
        Looks up an active account by email (case-insensitive), stores the SHA-256 hash
        of a new random token with a 1-hour expiry, and emails the plaintext token
        in a link. The answer never reveals whether the account exists.

    Args:
        body (ForgotPasswordRequest): Account email.
        users (AsyncCollection): MongoDB users collection.
        background_tasks (BackgroundTasks): Runs the email sending after the response.

    Returns:
        MessageOut: Generic confirmation message.
    """
    user = await users.find_one(
        {"email": body.email, "is_active": {"$ne": False}},
        collation=COLLATION_CI,
        projection={"_id": 1, "email": 1, "username": 1, "reset_token_expires_at": 1},
    )
    if user and not _reset_requested_recently(user.get("reset_token_expires_at")):
        token = create_verification_code()
        await users.update_one(
            {"_id": user["_id"]},
            {
                "$set": {
                    "reset_token": hash_verification_code(token),
                    "reset_token_expires_at": now() + RESET_TOKEN_TTL,
                    "updated_at": now(),
                }
            },
        )
        background_tasks.add_task(
            send_password_reset_email,
            to_email=user["email"],
            username=user.get("username", ""),
            token=token,
        )
    return {"message": "If an account exists for this email, a reset link was sent."}


@router.post(
    "/reset-password",
    response_model=MessageOut,
    summary="Set a new password with a reset token",
    description=(
        "Sets a new password from the one-time token received by email.\n\n"
        "- 400 `PASSWORD_*` if the new password does not meet the password policy\n"
        "- 400 `RESET_TOKEN_INVALID` if the token is unknown, expired or already used\n"
        "- Every session (access and refresh token) issued before the reset stops working\n"
        "- Also marks the email as verified, since the link proves control of the mailbox"
    ),
)
@rate_limited(RESET_PASSWORD_RATE_LIMIT)
async def reset_password(
    request: Request,
    response: Response,
    body: Annotated[ResetPasswordRequest, Body(..., description="Reset token and new password.")],
    users: Annotated[AsyncCollection, Depends(users_coll)],
):
    """Completes a password reset.

    Description:
        Checks the password policy, then finds the user by the token hash among
        non-expired reset requests and, in one atomic update, stores the new argon2id
        hash, consumes the token, marks the email verified and records
        `password_changed_at` so older sessions stop working.

    Args:
        body (ResetPasswordRequest): Token and new password.
        users (AsyncCollection): MongoDB users collection.

    Returns:
        MessageOut: Confirmation message.
    """
    is_valid, error_msg = validate_password_strength(body.new_password)
    if not is_valid:
        raise AppError(400, PASSWORD_ERROR_CODES[error_msg], error_msg)

    now_ts = now()
    # Single atomic update: two concurrent requests with the same token cannot both win.
    user = await users.find_one_and_update(
        {
            "reset_token": hash_verification_code(body.token),
            "reset_token_expires_at": {"$gte": now_ts},
        },
        {
            "$set": {
                "password_hash": hash_password(body.new_password),
                "password_changed_at": now_ts,
                # Following the emailed link proves control of the mailbox.
                "is_verified": True,
                "updated_at": now_ts,
            },
            "$unset": {
                "reset_token": "",
                "reset_token_expires_at": "",
                "verification_code": "",
                "verification_expires_at": "",
            },
        },
        projection={"_id": 1},
    )
    if not user:
        raise AppError(
            status_code=400,
            code=ErrorCode.RESET_TOKEN_INVALID,
            detail="Invalid or expired reset token",
        )

    security_logger.info("Password reset completed: user_id=%s", user["_id"])
    return {"message": "Password updated"}
