"""Binary sensor reporting whether the player (TV) is on."""

from __future__ import annotations

from homeassistant.components.binary_sensor import (
    BinarySensorDeviceClass,
    BinarySensorEntity,
)
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .coordinator import FreeboxConfigEntry, FreeboxDeltaCoordinator
from .entity import FreeboxDeltaEntity


async def async_setup_entry(
    hass: HomeAssistant,
    entry: FreeboxConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Set up the binary sensor from a config entry."""
    async_add_entities([FreeboxPowerBinarySensor(entry.runtime_data)])


class FreeboxPowerBinarySensor(FreeboxDeltaEntity, BinarySensorEntity):
    """On when the player is running (TV on), off in standby."""

    _attr_translation_key = "tv_on"
    _attr_device_class = BinarySensorDeviceClass.RUNNING

    def __init__(self, coordinator: FreeboxDeltaCoordinator) -> None:
        super().__init__(coordinator)
        self._attr_unique_id = f"{coordinator.entry.unique_id}-tv_on"

    @property
    def is_on(self) -> bool | None:
        data = self.coordinator.data
        if data is None or not data.state.reachable:
            return None
        return data.state.power_on
