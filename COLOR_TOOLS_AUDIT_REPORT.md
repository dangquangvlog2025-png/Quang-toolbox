# QUANG TOOLBOX — Color Tools Audit Report (M1)

## 1. Existing Color Tools Audited
The `color-tools` category currently contains **2 active client-side tools**:

| ID | Name | Slug | Subcategory | Component Path | Persistence |
|---:|---|---|---|---|---|
| 40 | Color Picker | `color-picker` | Color Selection | `/src/tools/color/ColorPickerTool.tsx` | `localStorage` (`qt-color-palette` JSON array of HEX strings) |
| 41 | RGB to HEX | `rgb-to-hex` | Color Conversion | `/src/tools/color/RgbToHex.tsx` | Component state only |

### Findings on Preserved Tools
- **Color Picker (`id: 40`, `slug: color-picker`)**:
  - Uses native `<input type="color">`, calculates RGB & HSL locally, provides `CopyButton` for HEX/RGB/HSL, and persists up to 24 saved HEX swatches in `localStorage` under `qt-color-palette`.
  - Improvement opportunity: preserve `qt-color-palette` backward compatibility completely while adding direct HEX/text input, WCAG/CMYK quick preview, named palette sets (rename/delete/import JSON/export JSON & CSS variables) without breaking any existing swatch data.
- **RGB to HEX (`id: 41`, `slug: rgb-to-hex`)**:
  - Bidirectional conversion between R/G/B (0–255) and 3-digit/6-digit HEX codes with inline validation error display and `CopyButton`.
  - Improvement opportunity: route conversion/validation calls through the shared Color Engine for uniform rounding and validation behavior while keeping its exact UI layout and behavior intact.

## 2. Architecture, Registry & Security Audit
- **Tool Registry & Subcategories**:
  - Tools are registered via `/src/data/tools.ts` (`RAW_TOOLS` -> `buildToolRegistry` -> `TOOL_REGISTRY`, `TOOL_BY_SLUG`, `TOOL_BY_ID`, `SUBCATEGORIES`) and `/src/data/registry.ts` (`SUBCATEGORY_BY_SLUG`, `PRIORITY_ORDER`, `RELATED_TOOL_SLUGS`).
  - Category definition lives in `/src/data/categories.ts` (`id: 'color-tools'`, `slug: 'color-tools'`).
  - Current maximum canonical tool ID across all modules is `305` (`PUZZLE_GAME_TOOLS` ends at `305`). New Color Tools will use canonical IDs `306–328`, keeping zero collisions (`294 + 23 = 317` total registered tools; `2 + 23 = 25` tools in `color-tools`).
- **Duplicate Tool Check**:
  - Searched `src/data/` for `color`, `palette`, `gradient`, `contrast`. Only unrelated domain tools exist (`invert-pdf-colors`, `adjust-pdf-colors`, `kdp-coloring-*`). No duplicate color converters or WCAG tools exist.
- **Server SSRF & Security Infrastructure**:
  - `/server.ts` already mounts Express on port `3000` alongside Vite middlewares, disables `x-powered-by`, enforces `trust proxy`, `nosniff`, and JSON limits.
  - `/server/ssrfGuard.ts` provides `assertPublicUrlDns`, `isPublicIp`, `validatePublicUrl`, `readLimitedBody`, and `createRateLimiter` (blocking `localhost`, RFC1918, `169.254.0.0/16` metadata endpoints, IPv6 private/link-local ranges, embedded credentials, and non-HTTP(S) protocols).
  - Tool #12 (`website-color-extractor`) will add a dedicated `/api/color/extract-website` endpoint using `assertPublicUrlDns`, `redirect: 'manual'` with per-hop re-validation, `AbortSignal.timeout`, strict response byte limits, CSS stylesheet sub-fetch limits, and per-IP rate limiting.

## 3. Target 6 Subcategories in `color-tools` (25 Tools Total)
1. **Color Conversion & Formats** (`color-conversion`): 8 tools (`rgb-to-hex` [preserved], `hex-to-rgb`, `hex-to-hsl`, `rgb-to-hsl`, `hsl-to-rgb`, `cmyk-to-rgb`, `rgb-to-cmyk`, `color-format-converter`)
2. **Color Selection & Discovery** (`color-selection`): 3 tools (`color-picker` [preserved], `color-name-finder`, `random-color-generator`)
3. **Palette & Extraction** (`palette-extraction`): 3 tools (`color-palette-generator`, `image-color-extractor`, `website-color-extractor`)
4. **Gradients & Shades** (`gradients-shades`): 4 tools (`gradient-generator`, `css-gradient-generator`, `color-shades-generator`, `color-tint-shade-generator`)
5. **Color Harmony** (`color-harmony`): 4 tools (`complementary-color-generator`, `analogous-color-generator`, `triadic-color-generator`, `color-harmony-generator`)
6. **Accessibility & Contrast** (`accessibility-contrast`): 3 tools (`contrast-checker`, `wcag-color-contrast-checker`, `color-blindness-simulator`)
