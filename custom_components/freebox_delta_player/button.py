"""Dedicated buttons for common Freebox remote keys."""

from __future__ import annotations

from homeassistant.components.button import ButtonEntity
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .const import BUTTON_KEYS
from .coordinator import FreeboxConfigEntry, FreeboxDeltaCoordinator
from .entity import FreeboxDeltaEntity


async def async_setup_entry(
    hass: HomeAssistant,
    entry: FreeboxConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Set up the key buttons from a config entry."""
    coordinator = entry.runtime_data
    async_add_entities(
        FreeboxKeyButton(coordinator, key, name, icon)
        for key, name, icon in BUTTON_KEYS
    )


class FreeboxKeyButton(FreeboxDeltaEntity, ButtonEntity):
    """A button that sends one remote key when pressed."""

    def __init__(
        self,
        coordinator: FreeboxDeltaCoordinator,
        key: str,
        name: str,
        icon: str,
    ) -> None:
        super().__init__(coordinator)
        self._key = key
        self._attr_name = name
        self._attr_icon = icon
        self._attr_unique_id = f"{coordinator.entry.unique_id}-button-{key}"

    async def async_press(self) -> None:
        await self._async_send_key(self._key)
        await self.coordinator.async_request_refresh()
