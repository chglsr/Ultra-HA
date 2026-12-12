"""Constants for the Freebox Delta Player integration."""

from __future__ import annotations

from typing import Final

DOMAIN: Final = "freebox_delta_player"

# Identity sent to the Freebox during app authorization (pairing).
APP_ID: Final = "fr.freebox.delta.player.ha"
APP_NAME: Final = "Freebox Delta Player (HA)"
APP_VERSION: Final = "1.0.0"

# Default host of the Freebox Server local API.
DEFAULT_HOST: Final = "mafreebox.freebox.fr"

# Config / options entry keys.
CONF_HOST: Final = "host"
CONF_APP_TOKEN: Final = "app_token"
CONF_PLAYER_ID: Final = "player_id"
CONF_PLAYER_API_VERSION: Final = "player_api_version"
CONF_REMOTE_HOST: Final = "remote_host"
CONF_REMOTE_CODE: Final = "remote_code"
CONF_SCAN_INTERVAL: Final = "scan_interval"

# Default polling interval (seconds) for the status coordinator.
DEFAULT_SCAN_INTERVAL: Final = 10
MIN_SCAN_INTERVAL: Final = 2

# Freebox player power states, as returned by the status endpoint.
POWER_STATE_RUNNING: Final = "running"
POWER_STATE_STANDBY: Final = "standby"

# Foreground app packages we recognise.
PACKAGE_TV: Final = "fr.freebox.tv"
PACKAGE_HOME: Final = "fr.freebox.home"

# Network remote-control keys accepted by /pub/remote_control.
# Reference: Freebox Player network remote control HTTP API.
REMOTE_KEYS: Final = frozenset(
    {
        "red",
        "green",
        "blue",
        "yellow",
        "power",
        "list",
        "tv",
        "0",
        "1",
        "2",
        "3",
        "4",
        "5",
        "6",
        "7",
        "8",
        "9",
        "back",
        "swap",
        "info",
        "epg",
        "mail",
        "media",
        "help",
        "options",
        "pip",
        "vol_inc",
        "vol_dec",
        "ok",
        "up",
        "right",
        "down",
        "left",
        "prog_inc",
        "prog_dec",
        "mute",
        "home",
        "rec",
        "bwd",
        "prev",
        "play",
        "fwd",
        "next",
    }
)
