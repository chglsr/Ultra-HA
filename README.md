# Ultra-HA — Freebox Delta Player (Home Assistant)

Custom Home Assistant integration to **monitor and control the Freebox Player
Delta (Devialet)** — modelled on the structure of the Heatzy integration.

It gives you, inside Home Assistant (and therefore HomeKit, via HA's built-in
HomeKit bridge, as a bonus):

- **State feedback**: is the player on or in standby, which app is in the
  foreground, and **which TV channel** is currently playing.
- **Control**: power (TV on/off via HDMI-CEC), volume, channel up/down,
  play/pause, and full remote navigation (arrows, OK, colour keys…).

> Scope: **Freebox Delta player only** for now. The Freebox Ultra player runs
> Android TV and speaks a different protocol (Android TV Remote v2) — see
> [`docs/options.md`](docs/options.md) for how it could be added later.

## How it works

Two interfaces are combined ("hybrid" transport):

| Need | Interface |
|------|-----------|
| Read state (power, channel) | Freebox **Server API** `…/player/{id}/api/v7/status/` (authenticated session) |
| Send key presses | Player **network remote** `http://<player_ip>/pub/remote_control?code=…&key=…` |

State requires a one-time pairing (`app_token`) with the Freebox Server **plus
the “Player” permission granted manually** in Freebox OS. Control requires the
player’s IP and its **network remote-control code**.

## Installation

1. Copy `custom_components/freebox_delta_player/` into your Home Assistant
   `config/custom_components/` folder (or install this repo via HACS as a custom
   repository).
2. Restart Home Assistant.
3. **Settings → Devices & Services → Add Integration → “Freebox Delta Player”.**

### Setup steps during the config flow

1. Enter the Freebox host (default `mafreebox.freebox.fr`). Optionally enter the
   **player IP** and **network remote code** now (or later in the options).
2. An authorization request is sent. **Walk to your Freebox Server and press the
   right arrow (→) on its front screen** to approve the app, then submit.
3. **Grant the “Player” permission**: in Freebox OS go to
   *Settings → Access management → Applications*, and enable the **Player** right
   for “Freebox Delta Player (HA)”. This right is never granted automatically.
   If you skip it, the integration will keep retrying until you do.

### Finding the network remote code

On the player: *Settings → System → Freebox Player information →
“Network remote-control code”* (an 8-character code). The player IP is shown in
the same area, or in your Freebox LAN device list.

## Entities

- `media_player.<name>` — state + power/volume/channel/play controls.
- `remote.<name>` — `remote.send_command` with any Freebox key
  (e.g. `home`, `ok`, `up`, `red`, `vol_inc`, `prog_inc`, `1`…).

Example:

```yaml
service: remote.send_command
target:
  entity_id: remote.freebox_delta_player
data:
  command:
    - home
    - down
    - ok
```

## HomeKit (bonus)

Once the `media_player` entity exists, add it to Home Assistant’s **HomeKit
Bridge** (`homekit:` integration) and it appears in the Apple Home app as a
Television accessory, with the iOS Remote widget for navigation. No HomeBridge
needed.

## Development

```bash
python3 -m venv .venv && . .venv/bin/activate
pip install aiohttp pytest pytest-asyncio
pytest -q
```

The protocol logic lives in `api.py` and is fully unit-tested without network
or Home Assistant. See [`docs/options.md`](docs/options.md) for the roadmap of
possible additions with trade-offs.
