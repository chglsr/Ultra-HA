"""Data update coordinator polling the Freebox Delta player status."""

from __future__ import annotations

import logging
from dataclasses import dataclass
from datetime import timedelta

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ConfigEntryAuthFailed
from homeassistant.helpers import issue_registry as ir
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed

from .api import (
    FreeboxAuthError,
    FreeboxConnectionError,
    FreeboxDeltaClient,
    FreeboxError,
    FreeboxPermissionError,
    PlayerState,
    VolumeState,
)
from .const import (
    APP_ID,
    APP_NAME,
    APP_VERSION,
    CONF_APP_TOKEN,
    CONF_HOST,
    CONF_PLAYER_API_VERSION,
    CONF_PLAYER_ID,
    CONF_PLAYER_MODEL,
    CONF_PLAYER_NAME,
    CONF_REMOTE_HOST,
    CONF_SCAN_INTERVAL,
    DEFAULT_SCAN_INTERVAL,
    DOMAIN,
)

_LOGGER = logging.getLogger(__name__)

type FreeboxConfigEntry = ConfigEntry["FreeboxDeltaCoordinator"]


@dataclass(slots=True)
class PlayerData:
    """Everything the entities read each cycle."""

    state: PlayerState
    volume: VolumeState


class FreeboxDeltaCoordinator(DataUpdateCoordinator[PlayerData]):
    """Poll the player status/volume and expose it to the entities."""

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
        self.player_name: str = data.get(CONF_PLAYER_NAME, entry.title)
        self.model: str | None = data.get(CONF_PLAYER_MODEL)
        self.client = FreeboxDeltaClient(
            async_get_clientsession(hass),
            self.host,
            app_token=data[CONF_APP_TOKEN],
            app_id=APP_ID,
            app_name=APP_NAME,
            app_version=APP_VERSION,
        )
        # Discovered/configured network info for the device page and the remote.
        self.player_ip: str | None = (
            options.get(CONF_REMOTE_HOST) or data.get(CONF_REMOTE_HOST) or None
        )
        self.player_mac: str | None = None
        self.channel_number_map: dict[str, int] = {}
        self.recordings_count: int | None = None
        self._pvr_ok = True
        self._enriched = False
        self._player_confirmed = False

    async def _async_enrich(self) -> None:
        """One-off: discover the player IP/MAC and cache the channel map."""
        if self._enriched:
            return
        self._enriched = True
        try:
            ip, mac = await self.client.discover_player_network(self.player_name)
            if ip and not self.player_ip:
                self.player_ip = ip
            if mac:
                self.player_mac = mac
        except FreeboxError as err:  # best-effort, never fatal
            _LOGGER.debug("Player network discovery failed: %s", err)
        try:
            self.channel_number_map = await self.client.get_channel_number_map()
        except FreeboxError as err:
            _LOGGER.debug("Channel map fetch failed: %s", err)

    async def _async_ensure_player(self) -> None:
        """Confirm the real player id/version once (needs the Player right).

        Lets setup complete with a placeholder player: as soon as the user
        grants "Contrôle du Freebox Player", this picks up the real player
        without any re-pairing. In-memory only; no entry rewrite.
        """
        if self._player_confirmed:
            return
        try:
            players = await self.client.list_players()
        except FreeboxPermissionError:
            raise  # handled upstream -> Repair issue, retry until the right is granted
        except FreeboxError as err:
            # The right is present but we could not enumerate players. The
            # configured player (id 1 / v7 on a Delta) normally still works,
            # so don't block setup on this; try again next cycle.
            _LOGGER.debug("Could not list players (%s); keeping configured player", err)
            return
        if players:
            chosen = next(
                (p for p in players if p.player_id == self.player_id), players[0]
            )
            self.player_id = chosen.player_id
            self.player_api_version = chosen.api_version
            if chosen.device_name:
                self.player_name = chosen.device_name
            if chosen.stb_type:
                self.model = chosen.stb_type
        self._player_confirmed = True

    async def _async_update_data(self) -> PlayerData:
        try:
            await self._async_ensure_player()
            state = await self.client.get_player_status(
                self.player_id, self.player_api_version
            )
            try:
                volume = await self.client.get_volume(
                    self.player_id, self.player_api_version
                )
            except FreeboxError:
                volume = VolumeState()  # volume endpoint not always available
        except FreeboxAuthError as err:
            # Token invalid/expired -> ask the user to re-pair (reauth flow).
            raise ConfigEntryAuthFailed(str(err)) from err
        except FreeboxPermissionError as err:
            self._async_raise_permission_issue()
            raise UpdateFailed(f"Missing the Player right: {err}") from err
        except FreeboxConnectionError as err:
            raise UpdateFailed(f"Cannot reach the Freebox: {err}") from err
        except FreeboxError as err:
            raise UpdateFailed(str(err)) from err

        # If we got here, the Player right is present: clear any prior issue.
        ir.async_delete_issue(self.hass, DOMAIN, f"player_permission_{self.entry.entry_id}")
        await self._async_enrich()
        await self._async_update_recordings()
        return PlayerData(state=state, volume=volume)

    def _async_raise_permission_issue(self) -> None:
        ir.async_create_issue(
            self.hass,
            DOMAIN,
            f"player_permission_{self.entry.entry_id}",
            is_fixable=False,
            severity=ir.IssueSeverity.ERROR,
            translation_key="player_permission",
            translation_placeholders={"name": self.entry.title},
        )

    async def _async_update_recordings(self) -> None:
        """Best-effort PVR recordings count; stops trying after the first failure."""
        if not self._pvr_ok:
            return
        try:
            self.recordings_count = await self.client.get_recordings_count()
        except FreeboxError:
            self._pvr_ok = False
            self.recordings_count = None
