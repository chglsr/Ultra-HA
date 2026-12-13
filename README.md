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

## Entities (one device, grouped)

Everything is grouped under a **single device** (“Freebox Delta Player”), exactly
like the Android TV / Apple TV devices:

- `media_player.<name>` — power, **absolute volume + mute**, play/pause,
  channel up/down, current channel + **channel logo** as artwork, and
  **apps as sources** (`select_source`).
- `remote.<name>` — `remote.send_command` with any Freebox key
  (e.g. `home`, `ok`, `up`, `red`, `vol_inc`, `prog_inc`, `1`…).
- `sensor.<name>_current_channel`, `sensor.<name>_current_app`,
  `sensor.<name>_recordings` (best-effort PVR count).
- `binary_sensor.<name>_tv_on` — gives you device-based automation triggers
  (“when the TV turns on”) for free.
- `button.*` — ready-made buttons: Home, OK, Back, arrows, Guide, colours, Rec…

### Zapping by number or name

```yaml
service: media_player.play_media
target:
  entity_id: media_player.freebox_delta_player
data:
  media_content_type: channel
  media_content_id: "6"        # or a name like "M6"
```

### Launch an app

```yaml
service: media_player.select_source
target:
  entity_id: media_player.freebox_delta_player
data:
  source: Netflix
```

## Remote card (Lovelace) — swipeable touchpad

### Bundled card (no extra install)

The integration **ships its own remote card** and registers it on your
dashboards automatically — nothing to install from HACS. It renders a full
visual remote with a **swipeable directional touchpad** (swipe up / down /
left / right, tap the centre for OK), power, volume slider + mute, channel ±,
playback controls, a number pad, colour keys and **app shortcuts with logos**.

Add it to any dashboard: *Edit* → *Add card* → **Manual**, then:

```yaml
type: custom:freebox-remote-card
remote: remote.freebox_player_delta_remote
media_player: media_player.freebox_player_delta
# name: Salon          # optional, overrides the header title
# scale: 0.8           # optional, 0-1 — force a size; omit to auto-fit the screen
```

The card **auto-scales to fit the phone screen** (height of the viewport),
so it stays fully visible without scrolling on mobile. Set `scale:` (e.g.
`0.8`) to pick an exact size yourself. The **free** button acts as the Freebox
**Home / Accueil** key.

After updating the integration, do a **hard refresh** of the browser
(Ctrl/Cmd+Shift+R) so the new card script loads. In YAML-mode Lovelace, also add
the resource `/freebox_delta_player/freebox-remote-card.js` as a `module`
(storage-mode dashboards get it automatically). The card source lives in
[`custom_components/freebox_delta_player/lovelace/`](custom_components/freebox_delta_player/lovelace/).

> Note: this card is a normal dashboard card — it does **not** replace the
> entity’s default more-info dialog (Home Assistant does not allow integrations
> to override that).

### Alternative: Universal Remote Card (HACS)

If you prefer the third-party **Universal Remote Card** (by *Nerwyn*), a
ready-made config is provided in
[`docs/lovelace-remote-card.yaml`](docs/lovelace-remote-card.yaml): install that
card from HACS, then add a *Manual* card with the file’s contents.

## HomeKit — control the Freebox from Apple Home

Add the `media_player` entity to Home Assistant’s **HomeKit Bridge**
(`homekit:` integration) and set its accessory mode to **Television**. It then
appears in the Apple Home app exactly like a real TV accessory.

**Works natively, out of the box** (no extra config):

| In Apple Home / Control Center | Maps to |
|--------------------------------|---------|
| Power on/off + Siri (“turn off the Television”) | `turn_on` / `turn_off` |
| **Inputs** (Free TV, Netflix, YouTube, Prime Video, Disney+, Canal+…) | `select_source` — apps are exposed as sources |
| Volume + / − and mute | `vol_inc` / `vol_dec` / `mute` |
| Play / Pause | `media_play` / `media_pause` |

### Full remote navigation (arrows, OK, Back, Info)

The on-screen Apple remote widget (the D-pad with OK, Back and Info) does **not**
drive the media player directly — Home Assistant instead fires a
`homekit_tv_remote_key_pressed` event. A one-click **blueprint** relays those
keys to the Freebox remote so the whole pad works:

1. **Settings → Automations & Scenes → Blueprints → Import Blueprint**, paste:
   ```
   https://github.com/chglsr/Ultra-HA/blob/main/blueprints/automation/freebox_delta_player/homekit_remote_navigation.yaml
   ```
   (or copy
   [`blueprints/automation/freebox_delta_player/homekit_remote_navigation.yaml`](blueprints/automation/freebox_delta_player/homekit_remote_navigation.yaml)
   into your `config/blueprints/automation/` folder).
2. Create an automation from it and pick your Freebox **media player** and
   **remote** entities.

That’s it — arrows, OK, Back (→ `home`/`back`), Info and the transport keys now
control the player from the iPhone/iPad remote. No HomeBridge needed.

## Reconfigure / recover

- **Options** (gear icon): polling interval, player IP, remote code.
- **Reconfigure**: change the Freebox host, player IP or remote code without
  removing the integration.
- **Re-authorize**: if the token is lost, Home Assistant prompts you to approve
  again on the box.
- **Repair**: if the “Player” permission is missing, a Repair issue appears with
  the exact Freebox OS steps; the integration recovers once it’s granted.

## Brand logo

A device logo (the “Free” logo on the device page) is served by Home Assistant’s
[brands repository](https://github.com/home-assistant/brands), not by a custom
integration. Drop the provided logo into `brands/` here (see `brands/README.md`)
and submit it to `home-assistant/brands` under domain `freebox_delta_player`.

## Development

```bash
python3 -m venv .venv && . .venv/bin/activate
pip install aiohttp pytest pytest-asyncio
pytest -q
```

The protocol logic lives in `api.py` and is fully unit-tested without network
or Home Assistant. See [`docs/options.md`](docs/options.md) for the roadmap of
possible additions with trade-offs.
