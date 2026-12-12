"""Sensors exposing the current channel and foreground app."""

from __future__ import annotations

from homeassistant.components.sensor import SensorEntity
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .const import PACKAGE_NAMES
from .coordinator import FreeboxConfigEntry, FreeboxDeltaCoordinator
from .entity import FreeboxDeltaEntity


async def async_setup_entry(
    hass: HomeAssistant,
    entry: FreeboxConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Set up the sensors from a config entry."""
    coordinator = entry.runtime_data
    async_add_entities(
        [
            FreeboxChannelSensor(coordinator),
            FreeboxAppSensor(coordinator),
            FreeboxRecordingsSensor(coordinator),
        ]
    )


class FreeboxChannelSensor(FreeboxDeltaEntity, SensorEntity):
    """The TV channel currently playing."""

    _attr_translation_key = "current_channel"
    _attr_icon = "mdi:television-classic"

    def __init__(self, coordinator: FreeboxDeltaCoordinator) -> None:
        super().__init__(coordinator)
        self._attr_unique_id = f"{coordinator.entry.unique_id}-current_channel"

    @property
    def native_value(self) -> str | None:
        data = self.coordinator.data
        if data is None or not data.state.is_watching_tv:
            return None
        return data.state.channel_name

    @property
    def extra_state_attributes(self) -> dict[str, int | str | None]:
        data = self.coordinator.data
        if data is None:
            return {}
        return {
            "channel_number": data.state.channel_number,
            "channel_uuid": data.state.channel_uuid,
        }


class FreeboxAppSensor(FreeboxDeltaEntity, SensorEntity):
    """The app currently in the foreground."""

    _attr_translation_key = "current_app"
    _attr_icon = "mdi:apps"

    def __init__(self, coordinator: FreeboxDeltaCoordinator) -> None:
        super().__init__(coordinator)
        self._attr_unique_id = f"{coordinator.entry.unique_id}-current_app"

    @property
    def native_value(self) -> str | None:
        data = self.coordinator.data
        if data is None:
            return None
        package = data.state.foreground_package
        if not package:
            return None
        return PACKAGE_NAMES.get(package, package)

    @property
    def extra_state_attributes(self) -> dict[str, str | None]:
        # Expose the raw package id of the foreground app. Open an app on the
        # Freebox and read this to learn its exact launch id (for app sources).
        data = self.coordinator.data
        if data is None:
            return {}
        return {"package": data.state.foreground_package}


class FreeboxRecordingsSensor(FreeboxDeltaEntity, SensorEntity):
    """Number of finished PVR recordings (best-effort)."""

    _attr_translation_key = "recordings"
    _attr_icon = "mdi:record-rec"
    _attr_native_unit_of_measurement = "recordings"

    def __init__(self, coordinator: FreeboxDeltaCoordinator) -> None:
        super().__init__(coordinator)
        self._attr_unique_id = f"{coordinator.entry.unique_id}-recordings"

    @property
    def native_value(self) -> int | None:
        return self.coordinator.recordings_count
