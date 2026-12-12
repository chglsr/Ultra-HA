"""Data update coordinator polling the Freebox Delta player status."""

from __future__ import annotations

import logging
from datetime import timedelta

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed

from .api import (
    FreeboxAuthError,
    FreeboxConnectionError,
    FreeboxDeltaClient,
    FreeboxError,
    PlayerState,
)
from .const import (
    APP_ID,
    APP_NAME,
    APP_VERSION,
    CONF_APP_TOKEN,
    CONF_HOST,
    CONF_PLAYER_API_VERSION,
    CONF_PLAYER_ID,
    CONF_SCAN_INTERVAL,
    DEFAULT_SCAN_INTERVAL,
    DOMAIN,
)

_LOGGER = logging.getLogger(__name__)

type FreeboxConfigEntry = ConfigEntry["FreeboxDeltaCoordinator"]


class FreeboxDeltaCoordinator(DataUpdateCoordinator[PlayerState]):
    """Poll the player status and expose it to the entities."""

    def __init__(self, hass: HomeAssistant, entry: FreeboxConfigEntry) -> None:
        self.entry = entry
        data = entry.data
        options = entry.options
        scan = options.get(
            CONF_SCAN_INTERVAL, data.get(CONF_SCAN_INTERVAL, DEFAULT_SCAN_INTERVAL)
        )
        super().__init__(
            hass,
            _LOGGER,
            name=DOMAIN,
            update_interval=timedelta(seconds=scan),
        )
        self.host: str = data[CONF_HOST]
        self.player_id: int = int(data[CONF_PLAYER_ID])
        self.player_api_version: str = str(data[CONF_PLAYER_API_VERSION])
        self.client = FreeboxDeltaClient(
            async_get_clientsession(hass),
            self.host,
            app_token=data[CONF_APP_TOKEN],
            app_id=APP_ID,
            app_name=APP_NAME,
            app_version=APP_VERSION,
        )

    async def _async_update_data(self) -> PlayerState:
        try:
            return await self.client.get_player_status(
                self.player_id, self.player_api_version
            )
        except FreeboxAuthError as err:
            # Token/permission problem: surface as a reauth-worthy failure.
            raise UpdateFailed(f"Authentication failed: {err}") from err
        except FreeboxConnectionError as err:
            raise UpdateFailed(f"Cannot reach the Freebox: {err}") from err
        except FreeboxError as err:
            raise UpdateFailed(str(err)) from err
