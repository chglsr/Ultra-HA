"""Media player entity exposing Freebox Delta player state and control."""

from __future__ import annotations

from homeassistant.components.media_player import (
    MediaPlayerEntity,
    MediaPlayerEntityFeature,
    MediaPlayerState,
)
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .coordinator import FreeboxConfigEntry
from .entity import FreeboxDeltaEntity

# Features that only make sense when a network remote is configured.
_REMOTE_FEATURES = (
    MediaPlayerEntityFeature.TURN_ON
    | MediaPlayerEntityFeature.TURN_OFF
    | MediaPlayerEntityFeature.VOLUME_STEP
    | MediaPlayerEntityFeature.VOLUME_MUTE
    | MediaPlayerEntityFeature.NEXT_TRACK
    | MediaPlayerEntityFeature.PREVIOUS_TRACK
    | MediaPlayerEntityFeature.PLAY
    | MediaPlayerEntityFeature.PAUSE
)


async def async_setup_entry(
    hass: HomeAssistant,
    entry: FreeboxConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Set up the media player from a config entry."""
    async_add_entities([FreeboxDeltaMediaPlayer(entry.runtime_data)])


class FreeboxDeltaMediaPlayer(FreeboxDeltaEntity, MediaPlayerEntity):
    """A Freebox Delta player as a Home Assistant media player."""

    _attr_name = None  # use the device name

    def __init__(self, coordinator) -> None:
        super().__init__(coordinator)
        self._attr_unique_id = f"{coordinator.entry.unique_id}-media_player"

    @property
    def supported_features(self) -> MediaPlayerEntityFeature:
        if self._has_remote:
            return _REMOTE_FEATURES
        return MediaPlayerEntityFeature(0)

    @property
    def state(self) -> MediaPlayerState | None:
        data = self.coordinator.data
        if data is None or not data.reachable:
            return None
        if not data.power_on:
            return MediaPlayerState.OFF
        if data.is_watching_tv:
            return MediaPlayerState.PLAYING
        return MediaPlayerState.ON

    @property
    def media_title(self) -> str | None:
        data = self.coordinator.data
        return data.channel_name if data else None

    @property
    def media_channel(self) -> str | None:
        data = self.coordinator.data
        if data and data.channel_number is not None:
            return str(data.channel_number)
        return None

    @property
    def extra_state_attributes(self) -> dict[str, str | int | None]:
        data = self.coordinator.data
        if data is None:
            return {}
        return {
            "foreground_app": data.foreground_package,
            "channel_number": data.channel_number,
            "channel_uuid": data.channel_uuid,
            "power_state": data.power_state,
        }

    # -- Control -----------------------------------------------------------

    async def _press(self, key: str, **kwargs) -> None:
        await self._async_send_key(key, **kwargs)
        await self.coordinator.async_request_refresh()

    async def async_turn_on(self) -> None:
        data = self.coordinator.data
        if data is None or not data.power_on:
            await self._press("power")

    async def async_turn_off(self) -> None:
        data = self.coordinator.data
        if data is None or data.power_on:
            await self._press("power")

    async def async_volume_up(self) -> None:
        await self._press("vol_inc")

    async def async_volume_down(self) -> None:
        await self._press("vol_dec")

    async def async_mute_volume(self, mute: bool) -> None:
        await self._press("mute")

    async def async_media_next_track(self) -> None:
        await self._press("prog_inc")

    async def async_media_previous_track(self) -> None:
        await self._press("prog_dec")

    async def async_media_play(self) -> None:
        await self._press("play")

    async def async_media_pause(self) -> None:
        await self._press("play")
