"""Shared base entity for the Freebox Delta Player integration."""

from __future__ import annotations

from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers.device_registry import CONNECTION_NETWORK_MAC, DeviceInfo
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
        connections = set()
        if coordinator.player_mac:
            connections.add((CONNECTION_NETWORK_MAC, coordinator.player_mac))
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, entry.unique_id or entry.entry_id)},
            connections=connections,
            manufacturer="Free",
            name=entry.title,
            model=coordinator.model or "Freebox Player Delta (Devialet)",
            sw_version=coordinator.player_api_version,
        )

    @property
    def _remote_host(self) -> str:
        entry = self.coordinator.entry
        configured = entry.options.get(
            CONF_REMOTE_HOST, entry.data.get(CONF_REMOTE_HOST, "")
        )
        # Fall back to the auto-discovered player IP when none was entered.
        return configured or (self.coordinator.player_ip or "")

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
