"""Config and options flow for the Freebox Delta Player integration."""

from __future__ import annotations

import logging
from typing import Any

import voluptuous as vol
from homeassistant.config_entries import (
    ConfigFlow,
    ConfigFlowResult,
    OptionsFlow,
)
from homeassistant.core import callback
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.service_info.zeroconf import ZeroconfServiceInfo

from .api import (
    FreeboxConnectionError,
    FreeboxDeltaClient,
    FreeboxError,
    FreeboxPermissionError,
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
    CONF_REMOTE_CODE,
    CONF_REMOTE_HOST,
    CONF_SCAN_INTERVAL,
    DEFAULT_HOST,
    DEFAULT_SCAN_INTERVAL,
    DOMAIN,
    MIN_SCAN_INTERVAL,
)

_LOGGER = logging.getLogger(__name__)


class FreeboxDeltaConfigFlow(ConfigFlow, domain=DOMAIN):
    """Handle the pairing-based setup."""

    VERSION = 1

    def __init__(self) -> None:
        self._host: str = DEFAULT_HOST
        self._remote_host: str = ""
        self._remote_code: str = ""
        self._client: FreeboxDeltaClient | None = None
        self._app_token: str | None = None
        self._track_id: str | None = None
        self._players: list[Any] = []
        self._reauth_entry = None
        self._reconfigure_entry = None
        self._discovered_name = "Freebox"

    async def async_step_user(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Collect connection details, then start pairing."""
        errors: dict[str, str] = {}
        if user_input is not None:
            self._host = user_input[CONF_HOST].strip()
            self._remote_host = user_input.get(CONF_REMOTE_HOST, "").strip()
            self._remote_code = user_input.get(CONF_REMOTE_CODE, "").strip()
            self._client = FreeboxDeltaClient(
                async_get_clientsession(self.hass),
                self._host,
                app_id=APP_ID,
                app_name=APP_NAME,
                app_version=APP_VERSION,
            )
            try:
                self._track_id = await self._client.authorize()
                self._app_token = self._client._app_token  # noqa: SLF001
            except FreeboxConnectionError:
                errors["base"] = "cannot_connect"
            except FreeboxError:
                errors["base"] = "unknown"
            else:
                return await self.async_step_link()

        schema = vol.Schema(
            {
                vol.Required(CONF_HOST, default=self._host): str,
                vol.Optional(CONF_REMOTE_HOST, default=self._remote_host): str,
                vol.Optional(CONF_REMOTE_CODE, default=self._remote_code): str,
            }
        )
        return self.async_show_form(
            step_id="user", data_schema=schema, errors=errors
        )

    async def async_step_zeroconf(
        self, discovery_info: ZeroconfServiceInfo
    ) -> ConfigFlowResult:
        """A Freebox announced itself on the network (mDNS ``_fbx-api``)."""
        props = discovery_info.properties or {}
        uid = props.get("uid")
        if uid:
            await self.async_set_unique_id(f"freebox-{uid}")
            self._abort_if_unique_id_configured()
        # The box is always reachable locally at this name; keep it simple.
        self._host = DEFAULT_HOST
        box = props.get("box_model_name") or props.get("box_model") or "Freebox"
        self.context["title_placeholders"] = {"name": box}
        self._discovered_name = box
        return await self.async_step_discovery_confirm()

    async def async_step_discovery_confirm(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Confirm the discovered Freebox, then start pairing."""
        errors: dict[str, str] = {}
        if user_input is not None:
            self._client = self._new_client()
            try:
                self._track_id = await self._client.authorize()
                self._app_token = self._client._app_token  # noqa: SLF001
            except FreeboxConnectionError:
                errors["base"] = "cannot_connect"
            except FreeboxError:
                errors["base"] = "unknown"
            else:
                return await self.async_step_link()
        return self.async_show_form(
            step_id="discovery_confirm",
            errors=errors,
            description_placeholders={"name": self._discovered_name},
        )

    async def async_step_link(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Wait for the user to approve the app on the box, then finish."""
        assert self._client is not None and self._track_id is not None
        errors: dict[str, str] = {}

        if user_input is not None:
            try:
                status = await self._client.authorization_status(self._track_id)
            except FreeboxError:
                status = "unknown"

            if status == "granted":
                try:
                    await self._client.open_session()
                except FreeboxConnectionError:
                    errors["base"] = "cannot_connect"
                except FreeboxError:
                    errors["base"] = "unknown"
                else:
                    # The token is valid now. For reauth/reconfigure, just
                    # update it — no need to re-list players.
                    if self._reauth_entry is not None:
                        return self.async_update_reload_and_abort(
                            self._reauth_entry,
                            data_updates={CONF_APP_TOKEN: self._app_token},
                        )
                    if self._reconfigure_entry is not None:
                        return self.async_update_reload_and_abort(
                            self._reconfigure_entry,
                            data_updates={
                                CONF_HOST: self._host,
                                CONF_APP_TOKEN: self._app_token,
                                CONF_REMOTE_HOST: self._remote_host,
                                CONF_REMOTE_CODE: self._remote_code,
                            },
                        )
                    # New entry: try to list players, but DO NOT block on the
                    # "Player" right. If it is missing, create the entry anyway
                    # with the stored token; it self-heals once the right is
                    # granted — no re-pairing needed.
                    try:
                        self._players = await self._client.list_players()
                    except FreeboxPermissionError:
                        return await self._create_pending_entry()
                    except FreeboxError:
                        errors["base"] = "unknown"
                    else:
                        if not self._players:
                            return self.async_abort(reason="no_player")
                        if len(self._players) == 1:
                            return await self._create_entry(self._players[0])
                        return await self.async_step_player()
            elif status in ("timeout", "denied", "unknown"):
                return self.async_abort(reason="authorize_failed")
            else:
                errors["base"] = "pairing_pending"

        return self.async_show_form(step_id="link", errors=errors)

    async def async_step_player(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Choose which player to control when several are advertised."""
        if user_input is not None:
            chosen = next(
                p for p in self._players if str(p.player_id) == user_input[CONF_PLAYER_ID]
            )
            return await self._create_entry(chosen)

        options = {
            str(p.player_id): f"{p.device_name} (id {p.player_id})"
            for p in self._players
        }
        schema = vol.Schema({vol.Required(CONF_PLAYER_ID): vol.In(options)})
        return self.async_show_form(step_id="player", data_schema=schema)

    def _new_client(self) -> FreeboxDeltaClient:
        return FreeboxDeltaClient(
            async_get_clientsession(self.hass),
            self._host,
            app_id=APP_ID,
            app_name=APP_NAME,
            app_version=APP_VERSION,
        )

    # -- Reauth: re-pair when the token/permission is lost ------------------

    async def async_step_reauth(
        self, entry_data: dict[str, Any]
    ) -> ConfigFlowResult:
        self._reauth_entry = self._get_reauth_entry()
        self._host = entry_data[CONF_HOST]
        return await self.async_step_reauth_confirm()

    async def async_step_reauth_confirm(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        errors: dict[str, str] = {}
        if user_input is not None:
            self._client = self._new_client()
            try:
                self._track_id = await self._client.authorize()
                self._app_token = self._client._app_token  # noqa: SLF001
            except FreeboxConnectionError:
                errors["base"] = "cannot_connect"
            except FreeboxError:
                errors["base"] = "unknown"
            else:
                return await self.async_step_link()
        return self.async_show_form(step_id="reauth_confirm", errors=errors)

    # -- Reconfigure: change host / player IP / remote code -----------------

    async def async_step_reconfigure(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        entry = self._get_reconfigure_entry()
        errors: dict[str, str] = {}
        if user_input is not None:
            new_host = user_input[CONF_HOST].strip()
            self._remote_host = user_input.get(CONF_REMOTE_HOST, "").strip()
            self._remote_code = user_input.get(CONF_REMOTE_CODE, "").strip()
            if new_host == entry.data[CONF_HOST]:
                # No re-pairing needed, just update the stored settings.
                return self.async_update_reload_and_abort(
                    entry,
                    data_updates={
                        CONF_REMOTE_HOST: self._remote_host,
                        CONF_REMOTE_CODE: self._remote_code,
                    },
                )
            # Host changed -> re-pair against the new box.
            self._host = new_host
            self._reconfigure_entry = entry
            self._client = self._new_client()
            try:
                self._track_id = await self._client.authorize()
                self._app_token = self._client._app_token  # noqa: SLF001
            except FreeboxConnectionError:
                errors["base"] = "cannot_connect"
            except FreeboxError:
                errors["base"] = "unknown"
            else:
                return await self.async_step_link()

        schema = vol.Schema(
            {
                vol.Required(CONF_HOST, default=entry.data[CONF_HOST]): str,
                vol.Optional(
                    CONF_REMOTE_HOST,
                    default=entry.data.get(CONF_REMOTE_HOST, ""),
                ): str,
                vol.Optional(
                    CONF_REMOTE_CODE,
                    default=entry.data.get(CONF_REMOTE_CODE, ""),
                ): str,
            }
        )
        return self.async_show_form(
            step_id="reconfigure", data_schema=schema, errors=errors
        )

    async def _create_pending_entry(self) -> ConfigFlowResult:
        """Create the entry even without the Player right yet.

        The app is paired (token stored), so the integration is set up in a
        retrying state showing a Repair; it recovers on its own as soon as the
        user enables "Contrôle du Freebox Player" — without re-pairing.
        The real player id/version is confirmed by the coordinator afterwards.
        """
        if self.unique_id is None:
            await self.async_set_unique_id(f"{self._host}-player")
        self._abort_if_unique_id_configured()
        return self.async_create_entry(
            title="Freebox Player Delta",
            data={
                CONF_HOST: self._host,
                CONF_APP_TOKEN: self._app_token,
                CONF_PLAYER_ID: 1,
                CONF_PLAYER_API_VERSION: "v7",
                CONF_PLAYER_NAME: "Freebox Player Delta",
                CONF_PLAYER_MODEL: None,
                CONF_REMOTE_HOST: self._remote_host,
                CONF_REMOTE_CODE: self._remote_code,
            },
        )

    async def _create_entry(self, player: Any) -> ConfigFlowResult:
        if self.unique_id is None:
            await self.async_set_unique_id(f"{self._host}-{player.player_id}")
        self._abort_if_unique_id_configured()
        return self.async_create_entry(
            title=player.device_name or "Freebox Delta Player",
            data={
                CONF_HOST: self._host,
                CONF_APP_TOKEN: self._app_token,
                CONF_PLAYER_ID: player.player_id,
                CONF_PLAYER_API_VERSION: player.api_version,
                CONF_PLAYER_NAME: player.device_name,
                CONF_PLAYER_MODEL: player.stb_type,
                CONF_REMOTE_HOST: self._remote_host,
                CONF_REMOTE_CODE: self._remote_code,
            },
        )

    @staticmethod
    @callback
    def async_get_options_flow(config_entry) -> OptionsFlow:
        return FreeboxDeltaOptionsFlow()


class FreeboxDeltaOptionsFlow(OptionsFlow):
    """Let the user tune the polling interval and remote settings."""

    async def async_step_init(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        if user_input is not None:
            return self.async_create_entry(data=user_input)

        data = self.config_entry.data
        options = self.config_entry.options
        schema = vol.Schema(
            {
                vol.Optional(
                    CONF_SCAN_INTERVAL,
                    default=options.get(CONF_SCAN_INTERVAL, DEFAULT_SCAN_INTERVAL),
                ): vol.All(vol.Coerce(int), vol.Range(min=MIN_SCAN_INTERVAL)),
                vol.Optional(
                    CONF_REMOTE_HOST,
                    default=options.get(
                        CONF_REMOTE_HOST, data.get(CONF_REMOTE_HOST, "")
                    ),
                ): str,
                vol.Optional(
                    CONF_REMOTE_CODE,
                    default=options.get(
                        CONF_REMOTE_CODE, data.get(CONF_REMOTE_CODE, "")
                    ),
                ): str,
            }
        )
        return self.async_show_form(step_id="init", data_schema=schema)
