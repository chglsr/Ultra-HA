"""Low-level client for the Freebox Delta Player.

This module talks to two distinct interfaces:

* The **Freebox Server local API** (``mafreebox.freebox.fr``), used to pair the
  app (``app_token``), open an authenticated session, discover the player and
  read its live state (power, foreground app, current channel).
* The **network remote-control HTTP endpoint** of the player
  (``/pub/remote_control``), used to send key presses (power, volume,
  navigation, channels). This endpoint is simple, keyless-session and very
  reliable on classic players such as the Freebox Delta / Devialet.

The module deliberately does NOT import Home Assistant, so the protocol logic
can be unit-tested on its own.
"""

from __future__ import annotations

import hashlib
import hmac
import logging
from dataclasses import dataclass
from typing import Any

import aiohttp

from .const import REMOTE_KEYS

_LOGGER = logging.getLogger(__name__)

# ----------------------------------------------------------------------------
# Errors
# ----------------------------------------------------------------------------


class FreeboxError(Exception):
    """Base error for all Freebox client failures."""


class FreeboxConnectionError(FreeboxError):
    """Raised when the Freebox cannot be reached."""


class FreeboxAuthError(FreeboxError):
    """Raised when authentication/authorization fails or is missing."""


class FreeboxAuthPending(FreeboxError):
    """Raised while the user has not yet approved the app on the box screen."""


class FreeboxAuthDenied(FreeboxError):
    """Raised when the user refused the pairing or it timed out."""


class FreeboxApiError(FreeboxError):
    """Raised when the API returns ``success: false``."""


# ----------------------------------------------------------------------------
# Pure helpers (no I/O — unit tested directly)
# ----------------------------------------------------------------------------


def compute_password(app_token: str, challenge: str) -> str:
    """Return the session password: HMAC-SHA1(app_token, challenge) as hex."""
    return hmac.new(
        app_token.encode("utf-8"), challenge.encode("utf-8"), hashlib.sha1
    ).hexdigest()


def major_api_version(api_version: str | None) -> int:
    """Return the integer major version from a string like ``"8.0"``.

    Falls back to ``6`` (the lowest version this integration supports) when the
    value is missing or unparseable, which keeps path building robust.
    """
    if not api_version:
        return 6
    head = str(api_version).split(".", 1)[0]
    try:
        return max(6, int(head))
    except (TypeError, ValueError):
        return 6


def normalize_player_api_version(api_version: str | None) -> str:
    """Return the player API version formatted for a URL path (e.g. ``"v7"``).

    Accepts ``"7"``, ``"7.0"`` or ``"v7"`` and always returns ``"v<major>"``.
    """
    if not api_version:
        return "v6"
    value = str(api_version).lstrip("vV")
    return f"v{major_api_version(value)}"


@dataclass(slots=True)
class PlayerState:
    """Parsed, HA-friendly snapshot of the player's current state."""

    reachable: bool = False
    power_on: bool = False
    power_state: str | None = None
    foreground_package: str | None = None
    channel_name: str | None = None
    channel_number: int | None = None
    channel_uuid: str | None = None
    playback_state: str | None = None

    @property
    def is_watching_tv(self) -> bool:
        """True when live TV is the foreground app."""
        return self.foreground_package == "fr.freebox.tv"


def parse_player_status(payload: dict[str, Any]) -> PlayerState:
    """Build a :class:`PlayerState` from a raw ``/status/`` API payload.

    Tolerant of both the pre-2023 (``cur_url``) and the current
    (``context.channel``) shapes, and of missing keys.
    """
    result = payload.get("result") if isinstance(payload, dict) else None
    if not isinstance(result, dict):
        return PlayerState(reachable=False)

    power_state = result.get("power_state")
    state = PlayerState(
        reachable=True,
        power_state=power_state,
        power_on=power_state == "running",
    )

    fg = result.get("foreground_app")
    if isinstance(fg, dict):
        state.foreground_package = fg.get("package")

        context = fg.get("context")
        channel = context.get("channel") if isinstance(context, dict) else None
        if isinstance(channel, dict):
            state.channel_name = channel.get("channelName")
            number = channel.get("channelNumber")
            state.channel_number = number if isinstance(number, int) else None
            state.channel_uuid = channel.get("channelUuid")

        # Legacy fallback: parse "tv://?bouquetId=..&channel=7" if present.
        if state.channel_number is None:
            cur_url = fg.get("cur_url")
            if isinstance(cur_url, str) and "channel=" in cur_url:
                tail = cur_url.split("channel=", 1)[1]
                digits = tail.split("&", 1)[0]
                if digits.isdigit():
                    state.channel_number = int(digits)

        player = context.get("player") if isinstance(context, dict) else None
        if isinstance(player, dict):
            state.playback_state = player.get("playbackState")

    return state


def _check_success(payload: dict[str, Any]) -> dict[str, Any]:
    """Return ``payload`` if ``success`` is true, else raise."""
    if not isinstance(payload, dict) or not payload.get("success", False):
        msg = payload.get("msg") if isinstance(payload, dict) else "unknown error"
        error_code = payload.get("error_code") if isinstance(payload, dict) else None
        if error_code in ("auth_required", "invalid_token"):
            raise FreeboxAuthError(msg or error_code)
        raise FreeboxApiError(msg or "Freebox API returned an error")
    return payload


# ----------------------------------------------------------------------------
# Async client
# ----------------------------------------------------------------------------


@dataclass(slots=True)
class PlayerInfo:
    """A player as advertised by the Freebox ``/player/`` list."""

    player_id: int
    device_name: str
    api_version: str
    api_available: bool
    reachable: bool
    stb_type: str | None = None


class FreeboxDeltaClient:
    """Authenticated client for one Freebox Server and its Delta player.

    Construct it with an :class:`aiohttp.ClientSession`. All HTTP calls honour
    that session, which makes the client easy to drive with a fake session in
    tests and lets Home Assistant share its managed session in production.
    """

    def __init__(
        self,
        session: aiohttp.ClientSession,
        host: str,
        app_token: str | None = None,
        *,
        app_id: str,
        app_name: str,
        app_version: str,
        use_https: bool = False,
        request_timeout: float = 10.0,
    ) -> None:
        self._session = session
        self._host = host
        self._app_token = app_token
        self._app_id = app_id
        self._app_name = app_name
        self._app_version = app_version
        self._scheme = "https" if use_https else "http"
        self._timeout = aiohttp.ClientTimeout(total=request_timeout)

        self._api_major: int | None = None
        self._session_token: str | None = None
        self._permissions: dict[str, Any] = {}

    # -- URL helpers -------------------------------------------------------

    def _base(self) -> str:
        return f"{self._scheme}://{self._host}"

    def _api_url(self, path: str) -> str:
        major = self._api_major if self._api_major is not None else 6
        return f"{self._base()}/api/v{major}/{path.lstrip('/')}"

    # -- Core request ------------------------------------------------------

    async def _request(
        self,
        method: str,
        url: str,
        *,
        json: dict[str, Any] | None = None,
        authed: bool = True,
    ) -> dict[str, Any]:
        headers: dict[str, str] = {}
        if authed and self._session_token:
            headers["X-Fbx-App-Auth"] = self._session_token
        try:
            async with self._session.request(
                method, url, json=json, headers=headers, timeout=self._timeout
            ) as resp:
                data = await resp.json(content_type=None)
        except aiohttp.ClientError as err:
            raise FreeboxConnectionError(str(err)) from err
        if not isinstance(data, dict):
            raise FreeboxApiError("Unexpected non-object response")
        return data

    # -- Discovery & auth --------------------------------------------------

    async def fetch_api_version(self) -> int:
        """Query ``/api_version`` and remember the major version."""
        url = f"{self._base()}/api_version"
        data = await self._request("GET", url, authed=False)
        self._api_major = major_api_version(data.get("api_version"))
        return self._api_major

    async def authorize(self) -> str:
        """Start pairing. Returns a ``track_id`` to poll; sets ``app_token``.

        The user must then approve the request on the Freebox screen.
        """
        if self._api_major is None:
            await self.fetch_api_version()
        payload = _check_success(
            await self._request(
                "POST",
                self._api_url("login/authorize/"),
                json={
                    "app_id": self._app_id,
                    "app_name": self._app_name,
                    "app_version": self._app_version,
                    "device_name": self._app_name,
                },
                authed=False,
            )
        )
        result = payload["result"]
        self._app_token = result["app_token"]
        return str(result["track_id"])

    async def authorization_status(self, track_id: str) -> str:
        """Return the pairing status: pending/granted/timeout/denied/unknown."""
        payload = _check_success(
            await self._request(
                "GET",
                self._api_url(f"login/authorize/{track_id}"),
                authed=False,
            )
        )
        return str(payload["result"].get("status", "unknown"))

    async def open_session(self) -> dict[str, Any]:
        """Open an authenticated session and return the granted permissions."""
        if not self._app_token:
            raise FreeboxAuthError("No app_token; pair the app first")
        if self._api_major is None:
            await self.fetch_api_version()

        login = _check_success(
            await self._request("GET", self._api_url("login/"), authed=False)
        )
        challenge = login["result"]["challenge"]
        password = compute_password(self._app_token, challenge)

        payload = _check_success(
            await self._request(
                "POST",
                self._api_url("login/session/"),
                json={"app_id": self._app_id, "password": password},
                authed=False,
            )
        )
        result = payload["result"]
        self._session_token = result["session_token"]
        self._permissions = result.get("permissions", {}) or {}
        return self._permissions

    @property
    def permissions(self) -> dict[str, Any]:
        return self._permissions

    @property
    def has_player_permission(self) -> bool:
        return bool(self._permissions.get("player"))

    async def _ensure_session(self) -> None:
        if self._session_token is None:
            await self.open_session()

    # -- Player API --------------------------------------------------------

    async def list_players(self) -> list[PlayerInfo]:
        await self._ensure_session()
        payload = _check_success(
            await self._request("GET", self._api_url("player/"))
        )
        players: list[PlayerInfo] = []
        for item in payload.get("result", []) or []:
            players.append(
                PlayerInfo(
                    player_id=int(item["id"]),
                    device_name=item.get("device_name", f"Player {item.get('id')}"),
                    api_version=str(item.get("api_version", "6")),
                    api_available=bool(item.get("api_available", False)),
                    reachable=bool(item.get("reachable", False)),
                    stb_type=item.get("stb_type"),
                )
            )
        return players

    async def get_player_status(
        self, player_id: int, player_api_version: str
    ) -> PlayerState:
        """Read and parse the live status of one player.

        Retries once after re-opening the session if the token has expired.
        """
        await self._ensure_session()
        pav = normalize_player_api_version(player_api_version)
        url = self._api_url(f"player/{player_id}/api/{pav}/status/")
        try:
            data = await self._request("GET", url)
            return parse_player_status(_check_success(data))
        except FreeboxAuthError:
            self._session_token = None
            await self._ensure_session()
            data = await self._request("GET", url)
            return parse_player_status(_check_success(data))

    # -- Network remote control (/pub/remote_control) ----------------------

    def remote_url(
        self,
        remote_host: str,
        code: str,
        key: str,
        *,
        long_press: bool = False,
        repeat: int = 0,
    ) -> str:
        """Build a ``/pub/remote_control`` URL for one key press."""
        if key not in REMOTE_KEYS:
            raise ValueError(f"Unknown remote key: {key!r}")
        params = [f"code={code}", f"key={key}"]
        if long_press:
            params.append("long=true")
        if repeat and repeat > 0:
            params.append(f"repeat={int(repeat)}")
        return f"{self._scheme}://{remote_host}/pub/remote_control?" + "&".join(params)

    async def send_key(
        self,
        remote_host: str,
        code: str,
        key: str,
        *,
        long_press: bool = False,
        repeat: int = 0,
    ) -> None:
        """Send one remote key to the player over HTTP."""
        url = self.remote_url(
            remote_host, code, key, long_press=long_press, repeat=repeat
        )
        try:
            async with self._session.get(url, timeout=self._timeout) as resp:
                if resp.status >= 400:
                    raise FreeboxApiError(
                        f"Remote control returned HTTP {resp.status}"
                    )
        except aiohttp.ClientError as err:
            raise FreeboxConnectionError(str(err)) from err
