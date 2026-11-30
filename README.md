# Emoji Tooltip

A userscript that shows a popup when you select an emoji on a web page, with its image, name, category and Unicode code points. Touch selection works on mobile.

[Install from Greasy Fork](https://greasyfork.org/scripts/557427)

## Features

- Grapheme-based selection: recognizes compound emoji (families, couples, flags) and skin tone variants. Up to 10 at a time, hidden after 15 seconds.
- Noto 2D SVG icons by default; switch to 3D PNG in the userscript menu (32 / 72 / 128 px by device pixel ratio).
- Names and categories come from emojibase-data and follow the browser language, falling back to English.
- Hover an entry for Unicode code points; click it to open its emojiall page in a new tab.
- Emoji inside images and icons don't appear in `Selection.toString()`. Turn on `Image Emoji` in the menu to also read `alt`, `title`, `aria-label` and `data-emoji`.
- Theme: follows the site's `color-scheme` when declared; otherwise uses the luminance of the selected text.

## Settings

Two userscript menu items; reload the page after changing either:

- `Icon: 2D (2D/3D)` — click to switch to the other style
- `Image Emoji: Off` / `Image Emoji: On` — some sites (e.g. YouTube) render emoji as images rather than text; turn this on to recognize those too.

## Data sources

- emojibase-data (`@latest`): names, categories, hexcodes, skin tone variants
- googlefonts/noto-emoji (`main`): 2D SVG (waved-svg for flags) and 3D PNG

Everything is cached in userscript storage, scoped by script version; stale caches are removed on upgrade.

## Development

```bash
pnpm install
pnpm dev     # local development, Vite mounts the GM API
pnpm build   # outputs dist/emoji-tooltip.user.js
```

Chrome 123+ is the baseline (styles use native `light-dark()`). Pushing a `v*` tag builds and publishes a GitHub Release.

## License

MIT
