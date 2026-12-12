"""Shared base entity for the Freebox Delta Player integration."""

from __future__ import annotations

from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import (
    CONF_REMOTE_CODE,
    CONF_REMOTE_HOST,
    DOMAIN,
)
from .coordinator import FreeboxDeltaCoordinator


class FreeboxDeltaEntity(CoordinatorEntity[FreeboxDeltaCoordinator]):
    """Common device/availability wiring for all entities."""

    _attr_has_entity_name = True

    def __init__(self, coordinator: FreeboxDeltaCoordinator) -> None:
        super().__init__(coordinator)
        entry = coordinator.entry
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, entry.unique_id or entry.entry_id)},
            manufacturer="Free",
            name=entry.title,
            model="Freebox Player Delta (Devialet)",
        )

    @property
    def _remote_host(self) -> str:
        entry = self.coordinator.entry
        return entry.options.get(
            CONF_REMOTE_HOST, entry.data.get(CONF_REMOTE_HOST, "")
        )

    @property
    def _remote_code(self) -> str:
        entry = self.coordinator.entry
        return entry.options.get(
            CONF_REMOTE_CODE, entry.data.get(CONF_REMOTE_CODE, "")
        )

    @property
    def _has_remote(self) -> bool:
        return bool(self._remote_host and self._remote_code)

    @property
    def available(self) -> bool:
        return super().available and self.coordinator.data is not None

    async def _async_send_key(self, key: str, **kwargs) -> None:
        """Send one network-remote key, refusing if no remote is configured."""
        if not self._has_remote:
            raise ServiceValidationError(
                "No network remote configured. Set the player IP and remote "
                "code in the integration options first."
            )
        await self.coordinator.client.send_key(
            self._remote_host, self._remote_code, key, **kwargs
        )
