# Deskfolk theme guide v1

[简体中文](README.md) · [Blossom Lane sample](../examples/themes/blossom) · [Pine Valley](pine) · [Moon Harbor](harbor)

## Install or edit a theme

1. In the desktop app, go to Settings, choose Pine Valley or Moon Harbor, then select **Create sample**.
2. Select **Open folder**. Your current profile owns this folder, typically `%APPDATA%\Deskfolk\themes`. Edit the new `my-pine-…` or `my-harbor-…` folder. To install a shared pack, extract its folder here so the manifest is exactly one level down, for example `themes/blossom/theme.json`.
3. Choose **Refresh** and select your theme. The sun or moon button cycles through the available themes. Switching keeps your position, tasks, journal and coins.
4. To uninstall, select another theme, move the folder out and refresh.

![Language, preview and theme tools](../docs/themes-en.png)

## Manifest and artwork

The app loads [world.css](../src/styles/world.css) and [life.css](../src/styles/life.css) globally in [main.ts](../src/main.ts). Desktop packs customize signs, tools, zoom controls, the pack and dialogue via palette values and PNGs.

Use [this manifest](../examples/themes/blossom/theme.json) as a starting point. Each folder ID has 1–48 lowercase letters, digits, hyphens or underscores and starts with a letter or digit. The IDs `pine` and `harbor` are reserved. Desktop scans up to 50 custom folders.

Save `theme.json` as UTF-8 JSON up to 16 KiB. Set numeric `version` to 1, specify a `name` of up to 24 characters and select `pine` or `harbor` as the base. Optional `nameEn` overrides the display name in English. Missing maps and palette entries inherit from the base. Optional `colors` accepts #RRGGBB entries for `board`, `trim`, `accent`, `coat` and `hat`. A custom player sheet overrides the last two entries.

| File | Coordinates | Anchors |
| --- | --- | --- |
| street.png | 512 × 288 | Studio door (236,100), east–west roads y=124 and 248 |
| lake.png | 1024 × 576 | Piers (812,188) and (832,392), arch (164,456) |
| grove.png | 1536 × 864 | Cabin (156,220), arch (786,136), trails y≈420 |
| cabin.png | 1536 × 864 | Bed (232,385), hearth (746,362), workbench (1200,368), door (768,788) |
| rooms.png | 512 × 288 per quadrant | Guild, carpenter, post office, café in reading order. Counter y=140, exit (256,268) |
| harvest.png | Transparent square, even width 128–2048, up to 8 MiB | Four equal cells in reading order for maple, pine, ore and grass |
| ridge.png | 1024 × 576 | Stairs x≈252 and 772, workshop (504,192) |
| player.png | 128 × 160 | 4 × 4 transparent 32 × 40 frames, feet at (16,38) |

All PNGs are optional. Each map can be up to 8 MiB, 320–4096 pixels wide, at most 2304 pixels tall, with an aspect ratio within 0.02 of 16:9. We recommend 1536 × 864. Paint over the supplied maps to preserve doors, banks, stairs and roads. Leave out labels and actors. Coordinates start at the top left. V1 keeps collision geometry, interactions, residents and 3D meshes in code.

The [player sheet](../examples/themes/blossom/player.png) can be up to 256 KiB. Rows face down, left, right, up. Columns show idle, first step, idle, second step. Settings previews the first row. Use artwork you have permission to share. Desktop packs cannot run scripts. If a pack fails, check filenames, dimensions and JSON, then refresh.

For a bundled theme, add a folder to the repository’s `themes/` directory before building. The browser version uses bundled themes. Run `npm run build` and `npm run test:themes` for desktop regression coverage. Shared translations live in [src/i18n/en.json](../src/i18n/en.json). Life scenes also use [say](../src/i18n/life.ts) for paired dialogue.
