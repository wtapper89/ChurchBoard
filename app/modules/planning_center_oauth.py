"""Server-side Planning Center Services OAuth credentials."""
import os
import time

import httpx

OAUTH_ROOT = "https://api.planningcenteronline.com/oauth"
MANAGED_ORIGIN = "https://auth.churchboard.online"
MANAGED_CLIENT_ID = os.getenv(
    "CHURCHBOARD_PCO_CLIENT_ID",
    "1caa86f16a171bb156168ca201e07d38f4ac6b8836562071644cafa8e03d1289",
).strip()
USER_AGENT = "ChurchBoard (https://github.com/wtapper89/ChurchBoard)"


def auth_mode(settings):
    return settings.get("auth_mode") or (
        "pat" if settings.get("application_id") and settings.get("secret") else "oauth"
    )


async def exchange_token(settings, **grant):
    managed = settings.get("oauth_managed")
    credentials = dict(grant)
    if not managed:
        credentials["client_id"] = settings["oauth_client_id"]
        if settings.get("oauth_client_secret"):
            credentials["client_secret"] = settings["oauth_client_secret"]
    try:
        async with httpx.AsyncClient(timeout=12, headers={"User-Agent": USER_AGENT}) as client:
            if managed:
                response = await client.post(MANAGED_ORIGIN + "/", json=credentials)
            else:
                response = await client.post(f"{OAUTH_ROOT}/token", data=credentials)
            response.raise_for_status()
            token = response.json()
        access, refresh = token["access_token"], token["refresh_token"]
        expires = int(token["expires_in"])
        if not access or not refresh or expires <= 0:
            raise ValueError
    except (httpx.HTTPError, ValueError, KeyError, TypeError):
        raise RuntimeError("Planning Center authorization failed. Check the OAuth app settings or reconnect in Setup.") from None
    return {"access_token": access, "refresh_token": refresh, "expires_at": time.time() + expires}


async def revoke_token(settings, refresh):
    async with httpx.AsyncClient(timeout=12, headers={"User-Agent": USER_AGENT}) as client:
        if settings.get("oauth_managed"):
            response = await client.post(MANAGED_ORIGIN + "/", json={"grant_type": "revoke", "refresh_token": refresh})
        else:
            params = {"token": refresh, "token_type_hint": "refresh_token", "client_id": settings.get("oauth_client_id")}
            if settings.get("oauth_client_secret"):
                params["client_secret"] = settings["oauth_client_secret"]
            response = await client.post(f"{OAUTH_ROOT}/revoke", data=params)
        response.raise_for_status()


async def access_token(store):
    # All requests through this store share a lock because refresh rotates tokens.
    async with store.planning_center_oauth_lock:
        settings = store.load()["settings"]["planning_center"]
        token = settings.get("oauth_token") or {}
        if not settings.get("enabled") or auth_mode(settings) != "oauth" or not token.get("refresh_token"):
            raise RuntimeError("Connect Planning Center in Setup first.")
        if token.get("access_token") and token.get("expires_at", 0) > time.time() + 60:
            return token["access_token"]
        updated = await exchange_token(settings, grant_type="refresh_token", refresh_token=token["refresh_token"])
        data = store.load()
        current = data["settings"]["planning_center"]
        if current.get("oauth_token") != token or auth_mode(current) != "oauth" or not current.get("enabled"):
            raise RuntimeError("Planning Center settings changed. Try again.")
        current["oauth_token"] = updated
        store.save(data)
        return updated["access_token"]
