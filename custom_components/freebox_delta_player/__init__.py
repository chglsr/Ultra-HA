"""The Freebox Delta Player integration."""

from __future__ import annotations

import logging
import os

from homeassistant.const import Platform
from homeassistant.core import HomeAssistant

from .const import DOMAIN
from .coordinator import FreeboxConfigEntry, FreeboxDeltaCoordinator

_LOGGER = logging.getLogger(__name__)

PLATFORMS: list[Platform] = [
    Platform.MEDIA_PLAYER,
    Platform.REMOTE,
    Platform.SENSOR,
    Platform.BINARY_SENSOR,
    Platform.BUTTON,
]

# Served URL and on-disk path of the bundled Lovelace remote card.
CARD_URL = f"/{DOMAIN}/freebox-remote-card.js"
CARD_PATH = os.path.join(os.path.dirname(__file__), "lovelace", "freebox-remote-card.js")
_FRONTEND_KEY = f"{DOMAIN}_frontend_registered"


async def _async_register_frontend(hass: HomeAssistant) -> None:
    """Serve the bundled remote card and load it on every dashboard (once).

    The script URL carries the integration version (``?v=x.y.z``) so browsers
    re-download the card after every update instead of serving a stale copy.
    """
    if hass.data.get(_FRONTEND_KEY):
        return
    hass.data[_FRONTEND_KEY] = True
    try:
        from homeassistant.components.http import StaticPathConfig

        await hass.http.async_register_static_paths(
            [StaticPathConfig(CARD_URL, CARD_PATH, cache_headers=False)]
        )
        from homeassistant.components.frontend import add_extra_js_url
        from homeassistant.loader import async_get_integration

        version = "0"
        try:
            integration = await async_get_integration(hass, DOMAIN)
            version = str(integration.version)
        except Exception:  # version is only used for cache-busting
            pass

        add_extra_js_url(hass, f"{CARD_URL}?v={version}")
        _LOGGER.debug("Registered Freebox remote card at %s?v=%s", CARD_URL, version)
    except Exception as err:  # never block setup on a frontend hiccup
        hass.data[_FRONTEND_KEY] = False
        _LOGGER.warning("Could not register the Freebox remote card: %s", err)


async def async_setup_entry(hass: HomeAssistant, entry: FreeboxConfigEntry) -> bool:
    """Set up Freebox Delta Player from a config entry."""
    coordinator = FreeboxDeltaCoordinator(hass, entry)
    await coordinator.async_config_entry_first_refresh()
    entry.runtime_data = coordinator
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    entry.async_on_unload(entry.add_update_listener(_async_update_listener))
    await _async_register_frontend(hass)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: FreeboxConfigEntry) -> bool:
    """Unload a config entry."""
    return await hass.config_entries.async_unload_platforms(entry, PLATFORMS)


async def _async_update_listener(
    hass: HomeAssistant, entry: FreeboxConfigEntry
) -> None:
    """Reload the entry when its options change (e.g. scan interval)."""
    await hass.config_entries.async_reload(entry.entry_id)
