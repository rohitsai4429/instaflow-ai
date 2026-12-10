import base64
import hashlib
import logging
import secrets
from datetime import datetime, timedelta
from urllib.parse import urlencode

import httpx
from cryptography.fernet import Fernet, InvalidToken
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import RedirectResponse
from sqlalchemy.orm import Session

from .auth import get_current_user
from .config import settings
from .database import get_db
from .models import BufferConnection, BufferOAuthState, User
from .schemas import BufferScheduleRequest


logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/integrations/buffer", tags=["Buffer"])
BUFFER_AUTH_URL = "https://auth.buffer.com/auth"
BUFFER_TOKEN_URL = "https://auth.buffer.com/token"
BUFFER_API_URL = "https://api.buffer.com"


def _cipher() -> Fernet:
    key = settings.buffer_token_encryption_key
    if not key:
        raise HTTPException(
            status_code=503,
            detail="Buffer token encryption is not configured on the server.",
        )
    try:
        return Fernet(key.encode("ascii"))
    except (ValueError, UnicodeEncodeError):
        raise HTTPException(
            status_code=503,
            detail="Buffer token encryption key is invalid.",
        )


def _encrypted(value: str) -> str:
    return _cipher().encrypt(value.encode("utf-8")).decode("ascii")


def _decrypted(value: str) -> str:
    try:
        return _cipher().decrypt(value.encode("ascii")).decode("utf-8")
    except (InvalidToken, UnicodeEncodeError, UnicodeDecodeError):
        logger.error("Stored Buffer credential could not be decrypted")
        raise HTTPException(
            status_code=503,
            detail="Stored Buffer credentials cannot be decrypted. Check BUFFER_TOKEN_ENCRYPTION_KEY.",
        )


def _require_oauth_config() -> tuple[str, str]:
    if not settings.buffer_client_id or not settings.buffer_redirect_uri:
        raise HTTPException(
            status_code=503,
            detail="Buffer OAuth is not configured. Set BUFFER_CLIENT_ID and BUFFER_REDIRECT_URI.",
        )
    if not settings.buffer_redirect_uri.startswith("https://"):
        raise HTTPException(
            status_code=503,
            detail="BUFFER_REDIRECT_URI must be an HTTPS URL.",
        )
    return settings.buffer_client_id, settings.buffer_redirect_uri


def _connection_for_user(db: Session, user: User) -> BufferConnection:
    connection = db.query(BufferConnection).filter(BufferConnection.user_id == user.id).first()
    if not connection:
        raise HTTPException(status_code=409, detail="Connect a Buffer account first.")
    return connection


def _require_owner_auth() -> None:
    if not settings.owner_email:
        raise HTTPException(
            status_code=503,
            detail="Buffer integration is disabled while owner authentication is turned off.",
        )


async def _exchange_token(data: dict[str, str]) -> dict:
    client_id, _ = _require_oauth_config()
    payload = {"client_id": client_id, **data}
    if settings.buffer_client_secret:
        payload["client_secret"] = settings.buffer_client_secret
    try:
        async with httpx.AsyncClient(timeout=20) as client:
            response = await client.post(BUFFER_TOKEN_URL, data=payload)
            response.raise_for_status()
            tokens = response.json()
    except httpx.HTTPStatusError as error:
        logger.warning("Buffer token endpoint returned HTTP %s", error.response.status_code)
        raise HTTPException(status_code=502, detail="Buffer token exchange failed.")
    except httpx.RequestError as error:
        logger.warning("Buffer token endpoint request failed (%s)", type(error).__name__)
        raise HTTPException(status_code=502, detail="Could not reach Buffer's token endpoint.")
    except ValueError:
        raise HTTPException(status_code=502, detail="Buffer returned an invalid token response.")

    if not isinstance(tokens, dict) or not isinstance(tokens.get("access_token"), str):
        raise HTTPException(status_code=502, detail="Buffer returned an invalid token response.")
    return tokens


async def _graphql(access_token: str, query: str, variables: dict | None = None) -> dict:
    try:
        async with httpx.AsyncClient(timeout=25) as client:
            response = await client.post(
                BUFFER_API_URL,
                headers={"Authorization": f"Bearer {access_token}"},
                json={"query": query, "variables": variables or {}},
            )
            response.raise_for_status()
            result = response.json()
    except httpx.HTTPStatusError as error:
        logger.warning("Buffer API returned HTTP %s", error.response.status_code)
        raise HTTPException(status_code=502, detail="Buffer API request failed.")
    except httpx.RequestError as error:
        logger.warning("Buffer API request failed (%s)", type(error).__name__)
        raise HTTPException(status_code=502, detail="Could not reach Buffer's API.")
    except ValueError:
        raise HTTPException(status_code=502, detail="Buffer returned an invalid API response.")

    if not isinstance(result, dict):
        raise HTTPException(status_code=502, detail="Buffer returned an invalid API response.")
    errors = result.get("errors")
    if errors:
        first_error = errors[0] if isinstance(errors, list) and errors else {}
        message = first_error.get("message") if isinstance(first_error, dict) else None
        logger.warning("Buffer GraphQL request returned an error: %s", message or "unknown error")
        raise HTTPException(status_code=502, detail="Buffer could not complete the requested operation.")
    data = result.get("data")
    if not isinstance(data, dict):
        raise HTTPException(status_code=502, detail="Buffer returned an incomplete API response.")
    return data


async def _access_token(db: Session, connection: BufferConnection) -> str:
    now = datetime.utcnow()
    if connection.token_expires_at and connection.token_expires_at <= now + timedelta(seconds=60):
        if not connection.refresh_token_encrypted:
            raise HTTPException(
                status_code=401,
                detail="Buffer access expired. Disconnect and reconnect your Buffer account.",
            )
        tokens = await _exchange_token({
            "grant_type": "refresh_token",
            "refresh_token": _decrypted(connection.refresh_token_encrypted),
        })
        rotated_refresh_token = tokens.get("refresh_token")
        if not isinstance(rotated_refresh_token, str):
            raise HTTPException(
                status_code=502,
                detail="Buffer did not return a replacement refresh token.",
            )
        connection.access_token_encrypted = _encrypted(tokens["access_token"])
        connection.refresh_token_encrypted = _encrypted(rotated_refresh_token)
        expires_in = tokens.get("expires_in")
        if isinstance(expires_in, int) and expires_in > 0:
            connection.token_expires_at = now + timedelta(seconds=expires_in)
        else:
            connection.token_expires_at = None
        db.commit()
        db.refresh(connection)
    return _decrypted(connection.access_token_encrypted)


@router.post("/oauth/start")
def start_oauth(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    _require_owner_auth()
    client_id, redirect_uri = _require_oauth_config()
    cipher = _cipher()
    now = datetime.utcnow()
    db.query(BufferOAuthState).filter(BufferOAuthState.expires_at <= now).delete()

    state = secrets.token_urlsafe(32)
    verifier = secrets.token_urlsafe(64)
    challenge = base64.urlsafe_b64encode(
        hashlib.sha256(verifier.encode("ascii")).digest()
    ).decode("ascii").rstrip("=")
    db.add(BufferOAuthState(
        user_id=user.id,
        state_hash=hashlib.sha256(state.encode("ascii")).hexdigest(),
        code_verifier_encrypted=cipher.encrypt(verifier.encode("ascii")).decode("ascii"),
        expires_at=now + timedelta(minutes=10),
    ))
    db.commit()

    query = urlencode({
        "client_id": client_id,
        "redirect_uri": redirect_uri,
        "response_type": "code",
        "scope": settings.buffer_scopes,
        "state": state,
        "code_challenge": challenge,
        "code_challenge_method": "S256",
        "prompt": "consent",
    })
    return {"authorization_url": f"{BUFFER_AUTH_URL}?{query}"}


@router.get("/oauth/callback")
async def oauth_callback(
    state: str | None = None,
    code: str | None = None,
    error: str | None = None,
    db: Session = Depends(get_db),
):
    _require_owner_auth()
    if not state:
        raise HTTPException(status_code=400, detail="Buffer OAuth state is missing.")
    state_hash = hashlib.sha256(state.encode("utf-8")).hexdigest()
    oauth_state = db.query(BufferOAuthState).filter(BufferOAuthState.state_hash == state_hash).first()
    if not oauth_state:
        raise HTTPException(status_code=400, detail="Buffer OAuth state is invalid or expired.")

    user_id = oauth_state.user_id
    expires_at = oauth_state.expires_at
    try:
        verifier = _decrypted(oauth_state.code_verifier_encrypted)
    finally:
        db.delete(oauth_state)
        db.commit()
    if expires_at <= datetime.utcnow():
        raise HTTPException(status_code=400, detail="Buffer OAuth state is invalid or expired.")
    if error:
        if error == "access_denied":
            return RedirectResponse(
                f"{settings.frontend_url.rstrip('/')}/workspace/settings?buffer=denied",
                status_code=303,
            )
        raise HTTPException(status_code=400, detail="Buffer authorization was not completed.")
    if not code:
        raise HTTPException(status_code=400, detail="Buffer did not return an authorization code.")

    _, redirect_uri = _require_oauth_config()
    tokens = await _exchange_token({
        "grant_type": "authorization_code",
        "code": code,
        "redirect_uri": redirect_uri,
        "code_verifier": verifier,
    })
    account_data = await _graphql(
        tokens["access_token"],
        "query BufferAccount { account { id email } }",
    )
    account = account_data.get("account")
    if not isinstance(account, dict) or not isinstance(account.get("id"), str):
        raise HTTPException(status_code=502, detail="Buffer did not return an account.")

    connection = db.query(BufferConnection).filter(BufferConnection.user_id == user_id).first()
    if not connection:
        connection = BufferConnection(user_id=user_id, buffer_account_id=account["id"])
        db.add(connection)
    connection.buffer_account_id = account["id"]
    connection.account_email = account.get("email")
    connection.access_token_encrypted = _encrypted(tokens["access_token"])
    refresh_token = tokens.get("refresh_token")
    connection.refresh_token_encrypted = _encrypted(refresh_token) if isinstance(refresh_token, str) else None
    expires_in = tokens.get("expires_in")
    connection.token_expires_at = (
        datetime.utcnow() + timedelta(seconds=expires_in)
        if isinstance(expires_in, int) and expires_in > 0
        else None
    )
    connection.scopes = str(tokens.get("scope", ""))
    db.commit()

    return RedirectResponse(
        f"{settings.frontend_url.rstrip('/')}/workspace/settings?buffer=connected",
        status_code=303,
    )


@router.get("/status")
def buffer_status(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    if not settings.owner_email:
        return {"connected": False, "disabled": True}
    connection = db.query(BufferConnection).filter(BufferConnection.user_id == user.id).first()
    if not connection:
        return {"connected": False}
    return {
        "connected": True,
        "account_email": connection.account_email,
        "scopes": connection.scopes.split(),
        "token_expires_at": connection.token_expires_at,
    }


@router.delete("/connection")
def disconnect_buffer(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    _require_owner_auth()
    connection = db.query(BufferConnection).filter(BufferConnection.user_id == user.id).first()
    if connection:
        db.delete(connection)
        db.commit()
    return {"connected": False}


@router.get("/organizations")
async def buffer_organizations(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    _require_owner_auth()
    connection = _connection_for_user(db, user)
    token = await _access_token(db, connection)
    data = await _graphql(
        token,
        "query BufferOrganizations { account { organizations { id name } } }",
    )
    account = data.get("account")
    if not isinstance(account, dict) or not isinstance(account.get("organizations"), list):
        raise HTTPException(status_code=502, detail="Buffer did not return organizations.")
    return account["organizations"]


@router.get("/channels")
async def buffer_channels(
    organization_id: str = Query(min_length=1, max_length=255),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    _require_owner_auth()
    connection = _connection_for_user(db, user)
    token = await _access_token(db, connection)
    data = await _graphql(
        token,
        "query BufferChannels($input: ChannelsInput!) { channels(input: $input) { id name service } }",
        {"input": {"organizationId": organization_id}},
    )
    channels = data.get("channels")
    if not isinstance(channels, list):
        raise HTTPException(status_code=502, detail="Buffer did not return channels.")
    return channels


@router.post("/posts")
async def schedule_buffer_post(
    payload: BufferScheduleRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    _require_owner_auth()
    if payload.due_at.tzinfo is None:
        raise HTTPException(status_code=422, detail="A timezone-aware publishing time is required.")
    if payload.due_at <= datetime.now(payload.due_at.tzinfo):
        raise HTTPException(status_code=422, detail="Choose a publishing time in the future.")
    if payload.media_url.scheme != "https":
        raise HTTPException(status_code=422, detail="Buffer media URLs must use HTTPS.")

    connection = _connection_for_user(db, user)
    token = await _access_token(db, connection)
    media = {payload.media_type: {"url": str(payload.media_url)}}
    data = await _graphql(
        token,
        """
        mutation ScheduleBufferPost($input: CreatePostInput!) {
          createPost(input: $input) {
            ... on PostActionSuccess {
              post { id text dueAt }
            }
            ... on MutationError {
              message
            }
          }
        }
        """,
        {
            "input": {
                "channelId": payload.channel_id,
                "text": payload.text,
                "dueAt": payload.due_at.isoformat(),
                "schedulingType": "automatic",
                "mode": "addToQueue",
                "assets": [media],
            },
        },
    )
    result = data.get("createPost")
    if not isinstance(result, dict) or result.get("__typename") != "PostActionSuccess":
        message = result.get("message") if isinstance(result, dict) else None
        raise HTTPException(
            status_code=502,
            detail=message if isinstance(message, str) else "Buffer could not schedule this post.",
        )
    post = result.get("post")
    if not isinstance(post, dict):
        raise HTTPException(status_code=502, detail="Buffer did not return the scheduled post.")
    return {"id": post.get("id"), "text": post.get("text"), "due_at": post.get("dueAt")}
