"""Media player entity exposing Freebox Delta player state and control."""

from __future__ import annotations

from homeassistant.components.media_player import (
    MediaPlayerDeviceClass,
    MediaPlayerEntity,
    MediaPlayerEntityFeature,
    MediaPlayerState,
)
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .const import APP_CATALOG, PACKAGE_NAMES
from .coordinator import FreeboxConfigEntry, FreeboxDeltaCoordinator
from .entity import FreeboxDeltaEntity

# Controls that go through the authenticated Server API (no remote code needed).
_SERVER_FEATURES = (
    MediaPlayerEntityFeature.SELECT_SOURCE | MediaPlayerEntityFeature.PLAY_MEDIA
)
_VOLUME_API_FEATURES = (
    MediaPlayerEntityFeature.VOLUME_SET | MediaPlayerEntityFeature.VOLUME_MUTE
)
# Controls that need the network remote (/pub/remote_control): key presses.
_REMOTE_FEATURES = (
    MediaPlayerEntityFeature.TURN_ON
    | MediaPlayerEntityFeature.TURN_OFF
    | MediaPlayerEntityFeature.VOLUME_STEP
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
    # Declare a TV so Home Assistant's HomeKit bridge exposes this as a
    # TelevisionMediaPlayer accessory (Apple remote widget + inputs), instead
    # of a plain on/off MediaPlayer switch.
    _attr_device_class = MediaPlayerDeviceClass.TV
    _attr_source_list = list(APP_CATALOG)
    _attr_media_image_remotely_accessible = False

    def __init__(self, coordinator: FreeboxDeltaCoordinator) -> None:
        super().__init__(coordinator)
        self._attr_unique_id = f"{coordinator.entry.unique_id}-media_player"

    @property
    def supported_features(self) -> MediaPlayerEntityFeature:
        features = _SERVER_FEATURES
        data = self.coordinator.data
        if data is not None and data.volume.volume is not None:
            features |= _VOLUME_API_FEATURES
        if self._has_remote:
            features |= _REMOTE_FEATURES
        return features

    @property
    def state(self) -> MediaPlayerState | None:
        data = self.coordinator.data
        if data is None or not data.state.reachable:
            return None
        if not data.state.power_on:
            return MediaPlayerState.OFF
        if data.state.is_watching_tv:
            return MediaPlayerState.PLAYING
        return MediaPlayerState.ON

    @property
    def source(self) -> str | None:
        data = self.coordinator.data
        if data is None:
            return None
        return PACKAGE_NAMES.get(data.state.foreground_package or "")

    @property
    def media_title(self) -> str | None:
        data = self.coordinator.data
        return data.state.channel_name if data else None

    @property
    def media_channel(self) -> str | None:
        data = self.coordinator.data
        if data and data.state.channel_number is not None:
            return str(data.state.channel_number)
        return None

    @property
    def media_image_url(self) -> str | None:
        data = self.coordinator.data
        if data and data.state.is_watching_tv and data.state.channel_uuid:
            return self.coordinator.client.channel_logo_url(data.state.channel_uuid)
        return None

    @property
    def volume_level(self) -> float | None:
        data = self.coordinator.data
        return data.volume.volume_level if data else None

    @property
    def is_volume_muted(self) -> bool | None:
        data = self.coordinator.data
        return data.volume.muted if data else None

    @property
    def extra_state_attributes(self) -> dict[str, str | int | None]:
        data = self.coordinator.data
        if data is None:
            return {}
        return {
            "foreground_app": data.state.foreground_package,
            "channel_number": data.state.channel_number,
            "channel_uuid": data.state.channel_uuid,
            "power_state": data.state.power_state,
        }

    # -- Control -----------------------------------------------------------

    async def _press(self, key: str, **kwargs) -> None:
        await self._async_send_key(key, **kwargs)
        await self.coordinator.async_request_refresh()

    async def async_turn_on(self) -> None:
        data = self.coordinator.data
        if data is None or not data.state.power_on:
            await self._press("power")

    async def async_turn_off(self) -> None:
        data = self.coordinator.data
        if data is None or data.state.power_on:
            await self._press("power")

    async def async_volume_up(self) -> None:
        await self._press("vol_inc")

    async def async_volume_down(self) -> None:
        await self._press("vol_dec")

    async def async_set_volume_level(self, volume: float) -> None:
        await self.coordinator.client.set_volume(
            self.coordinator.player_id,
            self.coordinator.player_api_version,
            round(volume * 100),
        )
        await self.coordinator.async_request_refresh()

    async def async_mute_volume(self, mute: bool) -> None:
        await self.coordinator.client.set_mute(
            self.coordinator.player_id, self.coordinator.player_api_version, mute
        )
        await self.coordinator.async_request_refresh()

    async def async_media_next_track(self) -> None:
        await self._press("prog_inc")

    async def async_media_previous_track(self) -> None:
        await self._press("prog_dec")

    async def async_media_play(self) -> None:
        await self._press("play")

    async def async_media_pause(self) -> None:
        await self._press("play")

    async def async_select_source(self, source: str) -> None:
        package = APP_CATALOG.get(source)
        if package is None:
            raise ServiceValidationError(f"Unknown app source: {source}")
        await self.coordinator.client.open_app(
            self.coordinator.player_id, self.coordinator.player_api_version, package
        )
        await self.coordinator.async_request_refresh()

    async def async_play_media(
        self, media_type: str, media_id: str, **kwargs
    ) -> None:
        """Zap to a channel by number or name, launch an app, or open a URL."""
        media_id = media_id.strip()
        if media_type in ("app", "application"):
            await self.coordinator.client.open_app(
                self.coordinator.player_id,
                self.coordinator.player_api_version,
                APP_CATALOG.get(media_id, media_id),
            )
        elif media_id.startswith(("app:", "tv://", "http://", "https://")):
            await self.coordinator.client.open_url(
                self.coordinator.player_id,
                self.coordinator.player_api_version,
                media_id,
            )
        else:
            number = self._resolve_channel(media_id)
            if number is None:
                raise ServiceValidationError(
                    f"Unknown channel: {media_id!r}. Use a number or an exact name."
                )
            await self.coordinator.client.open_channel(
                self.coordinator.player_id,
                self.coordinator.player_api_version,
                number,
            )
        await self.coordinator.async_request_refresh()

    def _resolve_channel(self, value: str) -> int | None:
        """Turn a channel number string or a channel name into a number."""
        if value.isdigit():
            return int(value)
        return self.coordinator.channel_number_map.get(value.strip().lower())
