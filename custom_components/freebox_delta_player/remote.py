"""Remote entity for sending raw key presses to the Freebox Delta player."""

from __future__ import annotations

import asyncio
from collections.abc import Iterable
from typing import Any

from homeassistant.components.remote import ATTR_DELAY_SECS, ATTR_NUM_REPEATS, RemoteEntity
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .const import REMOTE_KEYS
from .coordinator import FreeboxConfigEntry
from .entity import FreeboxDeltaEntity

DEFAULT_DELAY = 0.4


async def async_setup_entry(
    hass: HomeAssistant,
    entry: FreeboxConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Set up the remote entity from a config entry."""
    async_add_entities([FreeboxDeltaRemote(entry.runtime_data)])


class FreeboxDeltaRemote(FreeboxDeltaEntity, RemoteEntity):
    """Expose ``remote.send_command`` with the Freebox network remote keys."""

    _attr_name = "Remote"

    def __init__(self, coordinator) -> None:
        super().__init__(coordinator)
        self._attr_unique_id = f"{coordinator.entry.unique_id}-remote"

    @property
    def is_on(self) -> bool:
        data = self.coordinator.data
        return bool(data and data.state.power_on)

    async def async_turn_on(self, **kwargs: Any) -> None:
        if not self.is_on:
            await self._press("power")

    async def async_turn_off(self, **kwargs: Any) -> None:
        if self.is_on:
            await self._press("power")

    async def _press(self, key: str, *, long_press: bool = False) -> None:
        await self._async_send_key(key, long_press=long_press)

    async def async_send_command(self, command: Iterable[str], **kwargs: Any) -> None:
        if not self._has_remote:
            raise ServiceValidationError(
                "No network remote configured. Set the player IP and remote "
                "code in the integration options first."
            )
        num_repeats = kwargs.get(ATTR_NUM_REPEATS, 1)
        delay = kwargs.get(ATTR_DELAY_SECS, DEFAULT_DELAY)

        commands = list(command)
        unknown = [c for c in commands if c not in REMOTE_KEYS]
        if unknown:
            raise ServiceValidationError(
                f"Unknown remote key(s): {', '.join(unknown)}. "
                f"Valid keys: {', '.join(sorted(REMOTE_KEYS))}"
            )

        for _ in range(num_repeats):
            for key in commands:
                await self._press(key)
                await asyncio.sleep(delay)
        await self.coordinator.async_request_refresh()
