"""Diagnostics support (the 'Download diagnostics' button on the device page)."""

from __future__ import annotations

from typing import Any

from homeassistant.components.diagnostics import async_redact_data
from homeassistant.core import HomeAssistant

from .const import CONF_APP_TOKEN, CONF_REMOTE_CODE
from .coordinator import FreeboxConfigEntry

TO_REDACT = {CONF_APP_TOKEN, CONF_REMOTE_CODE, "mac", "player_mac"}


async def async_get_config_entry_diagnostics(
    hass: HomeAssistant, entry: FreeboxConfigEntry
) -> dict[str, Any]:
    """Return diagnostics for a config entry."""
    coordinator = entry.runtime_data
    data = coordinator.data
    snapshot: dict[str, Any] = {}
    if data is not None:
        snapshot = {
            "state": {
                "reachable": data.state.reachable,
                "power_state": data.state.power_state,
                "foreground_package": data.state.foreground_package,
                "channel_name": data.state.channel_name,
                "channel_number": data.state.channel_number,
                "playback_state": data.state.playback_state,
            },
            "volume": {"volume": data.volume.volume, "muted": data.volume.muted},
        }

    return {
        "entry_data": async_redact_data(dict(entry.data), TO_REDACT),
        "entry_options": async_redact_data(dict(entry.options), TO_REDACT),
        "runtime": {
            "player_id": coordinator.player_id,
            "player_api_version": coordinator.player_api_version,
            "model": coordinator.model,
            "player_ip": coordinator.player_ip,
            "player_mac": bool(coordinator.player_mac),
            "channel_map_size": len(coordinator.channel_number_map),
            "last_update_success": coordinator.last_update_success,
        },
        "snapshot": snapshot,
    }
