# Brand assets (device logo)

Home Assistant shows a device/integration logo from its central
[brands repository](https://github.com/home-assistant/brands), **not** from a
custom integration's own files. So shipping an image here does not, by itself,
make the logo appear in Home Assistant — it has to be submitted to that repo.

## When you have the logo

1. Drop the files here as a reference:
   - `icon.png` — square, 256×256 (and optionally `icon@2x.png` 512×512).
   - `logo.png` — the wide "Free" logo (and optionally `logo@2x.png`).
   Use PNG with transparency, trimmed, as the brands repo requires.

2. Submit them to `home-assistant/brands` under:
   ```
   custom_integrations/freebox_delta_player/icon.png
   custom_integrations/freebox_delta_player/logo.png
   ```
   (Use `custom_integrations/` because this is a custom component.)

Once merged, Home Assistant and HACS display the logo on the device page
automatically — no code change needed on our side.
