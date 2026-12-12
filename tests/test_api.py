"""Unit tests for the Freebox Delta Player client (no network, no HA)."""

from __future__ import annotations

import sys
from pathlib import Path

import pytest

# Make the repo root importable so `custom_components...` resolves.
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from custom_components.freebox_delta_player.api import (  # noqa: E402
    FreeboxApiError,
    FreeboxAuthError,
    FreeboxDeltaClient,
    build_channel_number_map,
    compute_password,
    find_player_network,
    major_api_version,
    normalize_player_api_version,
    parse_player_status,
    parse_volume,
)

APP_KWARGS = {"app_id": "test.app", "app_name": "Test", "app_version": "1.0"}


# ---------------------------------------------------------------------------
# Pure helpers
# ---------------------------------------------------------------------------


def test_compute_password_matches_known_hmac_sha1() -> None:
    import hashlib
    import hmac

    expected = hmac.new(b"token", b"challenge", hashlib.sha1).hexdigest()
    assert compute_password("token", "challenge") == expected
    assert len(compute_password("a", "b")) == 40


@pytest.mark.parametrize(
    ("value", "expected"),
    [("8.0", 8), ("12.3", 12), ("6", 6), ("3.0", 6), (None, 6), ("", 6), ("x", 6)],
)
def test_major_api_version(value, expected) -> None:
    assert major_api_version(value) == expected


@pytest.mark.parametrize(
    ("value", "expected"),
    [("7", "v7"), ("7.0", "v7"), ("v7", "v7"), (None, "v6"), ("v12.0", "v12")],
)
def test_normalize_player_api_version(value, expected) -> None:
    assert normalize_player_api_version(value) == expected


# ---------------------------------------------------------------------------
# Status parsing
# ---------------------------------------------------------------------------


def test_parse_status_standby() -> None:
    state = parse_player_status({"result": {"power_state": "standby"}, "success": True})
    assert state.reachable is True
    assert state.power_on is False
    assert state.power_state == "standby"
    assert state.channel_name is None


def test_parse_status_running_tv_current_format() -> None:
    payload = {
        "result": {
            "power_state": "running",
            "foreground_app": {
                "package": "fr.freebox.tv",
                "context": {
                    "channel": {
                        "channelName": "TF1",
                        "channelNumber": 1,
                        "channelUuid": "uuid-webtv-612",
                    },
                    "player": {"playbackState": "play"},
                },
            },
        }
    }
    state = parse_player_status(payload)
    assert state.power_on is True
    assert state.is_watching_tv is True
    assert state.channel_name == "TF1"
    assert state.channel_number == 1
    assert state.channel_uuid == "uuid-webtv-612"
    assert state.playback_state == "play"


def test_parse_status_legacy_cur_url() -> None:
    payload = {
        "result": {
            "power_state": "running",
            "foreground_app": {
                "package": "fr.freebox.tv",
                "cur_url": "tv://?bouquetId=675&channel=7",
            },
        }
    }
    state = parse_player_status(payload)
    assert state.channel_number == 7
    assert state.channel_name is None


def test_parse_status_garbage_is_unreachable() -> None:
    assert parse_player_status({}).reachable is False
    assert parse_player_status({"result": "nope"}).reachable is False
    assert parse_player_status("x").reachable is False  # type: ignore[arg-type]


# ---------------------------------------------------------------------------
# Remote URL building
# ---------------------------------------------------------------------------


def _client() -> FreeboxDeltaClient:
    return FreeboxDeltaClient(object(), "mafreebox.freebox.fr", "tok", **APP_KWARGS)  # type: ignore[arg-type]


def test_remote_url_basic() -> None:
    url = _client().remote_url("192.168.1.10", "AB12CD34", "power")
    assert url == "http://192.168.1.10/pub/remote_control?code=AB12CD34&key=power"


def test_remote_url_long_and_repeat() -> None:
    url = _client().remote_url(
        "hd1.freebox.fr", "CODE", "vol_inc", long_press=True, repeat=3
    )
    assert "key=vol_inc" in url
    assert "long=true" in url
    assert "repeat=3" in url


def test_remote_url_rejects_unknown_key() -> None:
    with pytest.raises(ValueError):
        _client().remote_url("h", "c", "self_destruct")


# ---------------------------------------------------------------------------
# Client flows against a fake aiohttp session
# ---------------------------------------------------------------------------


class _FakeResponse:
    def __init__(self, payload, status: int = 200) -> None:
        self._payload = payload
        self.status = status

    async def __aenter__(self):
        return self

    async def __aexit__(self, *exc) -> None:
        return None

    async def json(self, content_type=None):
        return self._payload


class _FakeSession:
    """Serves queued responses and records the requests it received."""

    def __init__(self, responses: list) -> None:
        self._responses = list(responses)
        self.requests: list[tuple[str, str, dict | None, dict]] = []

    def request(self, method, url, json=None, headers=None, timeout=None):
        self.requests.append((method, url, json, headers or {}))
        return self._responses.pop(0)

    def get(self, url, timeout=None):
        self.requests.append(("GET", url, None, {}))
        return self._responses.pop(0)


@pytest.mark.asyncio
async def test_authorize_sets_app_token() -> None:
    session = _FakeSession(
        [
            _FakeResponse({"api_version": "8.0"}),
            _FakeResponse(
                {"success": True, "result": {"app_token": "TTT", "track_id": 42}}
            ),
        ]
    )
    client = FreeboxDeltaClient(session, "mafreebox.freebox.fr", **APP_KWARGS)
    track_id = await client.authorize()
    assert track_id == "42"
    # app_token is now stored; opening a session should not need a new one.
    assert client._app_token == "TTT"


@pytest.mark.asyncio
async def test_open_session_computes_password_and_stores_token() -> None:
    challenge = "abcdef"
    session = _FakeSession(
        [
            _FakeResponse({"api_version": "8.0"}),
            _FakeResponse({"success": True, "result": {"challenge": challenge}}),
            _FakeResponse(
                {
                    "success": True,
                    "result": {
                        "session_token": "SESSION",
                        "permissions": {"player": True},
                    },
                }
            ),
        ]
    )
    client = FreeboxDeltaClient(
        session, "mafreebox.freebox.fr", app_token="APPTOK", **APP_KWARGS
    )
    perms = await client.open_session()
    assert perms == {"player": True}
    assert client.has_player_permission is True
    assert client._session_token == "SESSION"
    # The session POST must carry the HMAC password, not the raw token.
    _, _, body, _ = session.requests[-1]
    assert body["password"] == compute_password("APPTOK", challenge)
    assert body["password"] != "APPTOK"


@pytest.mark.asyncio
async def test_get_player_status_sends_auth_header() -> None:
    session = _FakeSession(
        [
            _FakeResponse({"api_version": "8.0"}),
            _FakeResponse({"success": True, "result": {"challenge": "c"}}),
            _FakeResponse(
                {"success": True, "result": {"session_token": "S", "permissions": {}}}
            ),
            _FakeResponse(
                {"success": True, "result": {"power_state": "standby"}}
            ),
        ]
    )
    client = FreeboxDeltaClient(
        session, "mafreebox.freebox.fr", app_token="APPTOK", **APP_KWARGS
    )
    state = await client.get_player_status(1, "v7")
    assert state.power_on is False
    method, url, _, headers = session.requests[-1]
    assert url.endswith("/api/v8/player/1/api/v7/status/")
    assert headers["X-Fbx-App-Auth"] == "S"


@pytest.mark.asyncio
async def test_list_players_parses_and_skips_entries_without_id() -> None:
    session = _FakeSession(
        [
            _FakeResponse({"api_version": "8.0"}),
            _FakeResponse({"success": True, "result": {"challenge": "c"}}),
            _FakeResponse(
                {"success": True, "result": {"session_token": "S", "permissions": {}}}
            ),
            _FakeResponse(
                {
                    "success": True,
                    "result": [
                        {
                            "id": 1,
                            "device_name": "Freebox Player Delta",
                            "api_version": "7.0",
                            "stb_type": "delta",
                        },
                        {"device_name": "No id here"},  # must be skipped, not crash
                    ],
                }
            ),
        ]
    )
    client = FreeboxDeltaClient(
        session, "mafreebox.freebox.fr", app_token="APPTOK", **APP_KWARGS
    )
    players = await client.list_players()
    assert len(players) == 1
    assert players[0].player_id == 1
    assert players[0].device_name == "Freebox Player Delta"
    assert players[0].api_version == "7.0"


@pytest.mark.asyncio
async def test_list_players_single_object_result() -> None:
    session = _FakeSession(
        [
            _FakeResponse({"api_version": "8.0"}),
            _FakeResponse({"success": True, "result": {"challenge": "c"}}),
            _FakeResponse(
                {"success": True, "result": {"session_token": "S", "permissions": {}}}
            ),
            _FakeResponse(
                {"success": True, "result": {"id": 1, "lan_name": "Player"}}
            ),
        ]
    )
    client = FreeboxDeltaClient(
        session, "mafreebox.freebox.fr", app_token="APPTOK", **APP_KWARGS
    )
    players = await client.list_players()
    assert len(players) == 1
    assert players[0].player_id == 1
    assert players[0].device_name == "Player"


@pytest.mark.asyncio
async def test_open_session_without_token_raises() -> None:
    session = _FakeSession([_FakeResponse({"api_version": "8.0"})])
    client = FreeboxDeltaClient(session, "mafreebox.freebox.fr", **APP_KWARGS)
    with pytest.raises(FreeboxAuthError):
        await client.open_session()


def test_parse_volume() -> None:
    v = parse_volume({"success": True, "result": {"volume": 30, "mute": False}})
    assert v.volume == 30
    assert v.muted is False
    assert abs(v.volume_level - 0.30) < 1e-9
    empty = parse_volume({})
    assert empty.volume is None and empty.volume_level is None


def test_build_channel_number_map_both_shapes() -> None:
    as_list = {"result": [{"name": "TF1", "number": 1}, {"name": "M6", "number": 6}]}
    assert build_channel_number_map(as_list) == {"tf1": 1, "m6": 6}
    as_dict = {
        "result": {
            "uuid-1": {"channelName": "France 2", "channelNumber": 2},
            "uuid-x": {"name": "No number"},
        }
    }
    assert build_channel_number_map(as_dict) == {"france 2": 2}
    assert build_channel_number_map({}) == {}


def test_find_player_network() -> None:
    payload = {
        "result": [
            {
                "primary_name": "Freebox Player Delta",
                "l2ident": {"type": "mac_address", "id": "AA:BB:CC:DD:EE:FF"},
                "l3connectivities": [
                    {"af": "ipv6", "addr": "fe80::1", "active": True},
                    {"af": "ipv4", "addr": "192.168.1.20", "active": True},
                ],
            },
            {"primary_name": "Other", "l2ident": {}},
        ]
    }
    assert find_player_network(payload, "freebox player delta") == (
        "192.168.1.20",
        "AA:BB:CC:DD:EE:FF",
    )
    assert find_player_network(payload, "nope") == (None, None)
    assert find_player_network({}, "x") == (None, None)


@pytest.mark.asyncio
async def test_open_and_volume_helpers_build_right_urls() -> None:
    session = _FakeSession(
        [
            _FakeResponse({"api_version": "8.0"}),
            _FakeResponse({"success": True, "result": {"challenge": "c"}}),
            _FakeResponse(
                {"success": True, "result": {"session_token": "S", "permissions": {}}}
            ),
            _FakeResponse({"success": True, "result": {}}),  # open channel
            _FakeResponse({"success": True, "result": {}}),  # open app
            _FakeResponse({"success": True, "result": {}}),  # set volume
        ]
    )
    client = FreeboxDeltaClient(
        session, "mafreebox.freebox.fr", app_token="T", **APP_KWARGS
    )
    await client.open_channel(1, "v7", 6)
    await client.open_app(1, "v7", "com.netflix.ninja")
    await client.set_volume(1, "v7", 42)
    calls = session.requests
    # channel open: POST control/open with tv://?channel=6
    assert calls[3][0] == "POST"
    assert calls[3][1].endswith("/api/v8/player/1/api/v7/control/open")
    assert calls[3][2] == {"url": "tv://?channel=6"}
    assert calls[4][2] == {"url": "app:com.netflix.ninja"}
    # set volume: PUT control/volume clamped into 0..100
    assert calls[5][0] == "PUT"
    assert calls[5][1].endswith("/control/volume")
    assert calls[5][2] == {"volume": 42}


@pytest.mark.asyncio
async def test_api_error_is_raised_on_success_false() -> None:
    session = _FakeSession(
        [
            _FakeResponse({"api_version": "8.0"}),
            _FakeResponse({"success": False, "msg": "nope", "error_code": "ratelimit"}),
        ]
    )
    client = FreeboxDeltaClient(session, "mafreebox.freebox.fr", **APP_KWARGS)
    with pytest.raises(FreeboxApiError):
        await client.authorize()
