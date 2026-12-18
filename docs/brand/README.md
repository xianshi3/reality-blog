# Reality Blog — Brand identity

Brand kit for **Reality Blog**, a personal technology journal. The mark is a constructed geometric
`R` in a rounded-square app tile: a warm-paper stem and 45° leg, with the bowl drawn as a circular
ring in glacier blue. The ring is the **lens**: a quiet nod to "reality" as what we observe, and to
the blog's habit of looking closely at technology and the world. The rounded tile follows the site's
soft, glass-card surfaces; the geometry inside stays flat, sharp and editorial.

Every asset is rendered through the Sigilgen MCP `render_scene` tool as an editable `.scene.json`
document. Every SVG is flat vector geometry and every PNG is a 1024 px preview unless noted.

## The mark

- **Tile**: 512-square rounded square, corner radius 132 (26%), filled with Deep Ink `#181A20`.
- **R**: stem, ring bowl and diagonal leg built on a strict grid. The stem is 60.6 units wide and
  288 tall; the bowl is a ring of outer radius 111.8 and weight 60.6; the leg is a 75°-horizontal-
  cut parallelogram at 45°. The whole glyph is centred on the tile's measured ink, leaving a 112-unit
  breathing margin on every side.
- **Inversion**: on dark surfaces the tile flips to Warm Paper with the glyph in Deep Ink and the
  lens ring in Mist Blue.
- **Lens blue**: Glacier `#9DB3C8` on the ink tile; Mist `#4D637B` in the inverted tile and in the
  light-surface wordmark. Blue is reserved for the lens, the `BLOG` wordmark and small accent nodes —
  never for large surfaces.

## Wordmark

`REALITY` is set in **Space Grotesk Bold** (compiled from Sigilgen's brain outlines) and `BLOG` in
**Space Grotesk Medium**, coloured Mist Blue on light surfaces and Glacier on dark. Space Grotesk is
the same family the site uses for its display titles (`--font-title`), so the logo and the running
site share one voice. The horizontal lockup places the rounded tile to the left of the wordmark,
with ink alignment measured on painted outlines rather than layout boxes.

Poster labels and the OG caption use **IBM Plex Mono Regular** in tracked uppercase for the
engineering-notebook tone.

## Files

| File | Use |
| --- | --- |
| `icon.svg` / `icon.png` | Primary app tile on light surfaces: ink tile, paper R, glacier lens bowl |
| `icon-dark.svg` / `icon-dark.png` | Inverted app tile for dark surfaces: paper tile, ink R, mist lens bowl (used by `public/brand/icon-dark.svg`) |
| `icon-maskable.svg` / `icon-maskable.png` | Full-bleed ink square with the R inside the maskable safe zone |
| `mark.svg` / `mark.png` | Standalone R for dark surfaces (paper stem and leg, glacier bowl) |
| `mark-light.svg` / `mark-light.png` | Standalone R for light surfaces (ink stem and leg, mist bowl) |
| `logo-light.svg` / `logo-light.png` | Horizontal lockup for light surfaces: tile + `REALITY` in ink + `BLOG` in mist |
| `logo-dark.svg` / `logo-dark.png` | Horizontal lockup for dark surfaces: paper tile + paper `REALITY` + glacier `BLOG` |
| `poster-light.svg` / `poster-light.png` | Square brand poster on warm paper (1024 px) |
| `poster-dark.svg` / `poster-dark.png` | Inverted square brand poster on deep ink (1024 px) |
| `og.svg` / `og.png` | Open Graph card, 1200 × 630, cropped from the 1200-square `og.scene.json` |
| `*.scene.json` | Editable Sigilgen scene documents for every asset |

## Colours

| Role | Hex | Site token | Where |
| --- | --- | --- | --- |
| Deep Ink | `#181A20` | near `--text-1` / dark base | Tile, wordmark, poster fields |
| Warm Paper | `#F4F1EA` | near `--bg-base` | R on the tile, light-surface fields and type |
| Mist Blue | `#4D637B` | `--accent` (light) | Bowl on paper, `BLOG` on light, nodes |
| Glacier | `#9DB3C8` | cool tint of `--accent` | Lens bowl on ink, `BLOG` on dark |

Light poster field `#F4F2EE`; dark field `#0B0C0F`; annotation `#6B7580` / `#8B99A8`.

## Where it is wired in the site

- **Navbar** — `/icon.svg` tile at 36 px next to the dynamic site title, swapping to
  `/brand/icon-dark.svg` in dark mode; custom uploaded logos are shown as-is, and an empty
  `site_logo` falls back to the icon.
- **Footer, login, admin sidebar** — the same mark replaces the old terminal `>_` glyph, with the
  `icon-dark.svg` variant swapped in under `.dark`.
- **App metadata** — `src/app/icon.svg` (served at `/icon.svg`), `src/app/favicon.ico` (16–256 px
  multi-size), `src/app/apple-icon.png` (180 px opaque for iOS), `src/app/opengraph-image.png`
  (1200 × 630), and `src/app/manifest.ts` icons under `/brand/`.
- **Public brand assets** — `public/brand/icon-192.png`, `icon-512.png`,
  `icon-maskable-512.png`, plus tight-cropped `logo-light.svg` and `logo-dark.svg`
  (viewBox `33 414 958 196`). `public/avatar.png` is the same R mark in a deep-ink circle, replacing
  the old purple avatar.
- **READMEs** — both `README.md` and `README_EN.md` show a theme-aware poster at the top (light /
  dark) and link to this kit; badge accents now use Mist Blue `#4d637b` instead of the old indigo.

## Regenerating

Every asset is an editable scene. Render a scene through `render_scene` with an `outputDir` (and
`previewSize: 1024`) to rewrite its `.svg`, `.scene.json` and `.png` in place. Notes:

- `icon` and `icon-maskable` use `size: 512`; the rest use `size: 1024`, except `og` which uses
  `size: 1200` and is cropped to the center band (`viewBox="0 285 1200 630"`) for the 1200 × 630 card.
- The public lockups are tight crops of the light/dark logos: `viewBox="33 414 958 196"`.
- `favicon.ico` is rebuilt from `icon.png` at 16, 24, 32, 48, 64, 128 and 256 px.
- The site's `/icon.svg`, `/opengraph-image.png` and `/apple-icon.png` are copies/conversions of the
  kit assets above.
