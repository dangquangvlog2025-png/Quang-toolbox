# Programming Tools Expansion — M1 Audit & Architecture Report

**Project:** QUANG TOOLBOX  
**Milestone:** M1 — Existing Tool Audit, Duplicate Check & Expansion Architecture  
**Target Category:** `programming-tools` (`Programming Tools`)

---

## 1. Preserved Existing Tools in `programming-tools` (3 Tools)

All three pre-existing Programming Tools were audited directly from source and registry metadata. Their IDs, slugs, routes, saved state behavior, and existing features will be preserved completely intact:

| ID | Name | Slug & Route | Component Source | Audit Findings |
|---:|------|--------------|------------------|----------------|
| 8 | NPM Package Review | `npm-package-review`<br>`/tool/npm-package-review` | `src/tools/programming/NpmPackageReview.tsx` | Queries live `registry.npmjs.org` and `api.npmjs.org/downloads/point/last-week`. Displays latest version, weekly downloads, license, dependency count, deprecation alerts, repo links, and direct dependency table. Marked `external-api` in registry. |
| 9 | JSON Formatter | `json-formatter`<br>`/tool/json-formatter` | `src/tools/programming/JsonFormatter.tsx` | Beautifies (2 or 4 spaces), minifies, and validates JSON locally. Reports exact error line/column, line/char/byte metrics, Copy, Download (`formatted.json`), and Reset. |
| 11 | Html Editor / Viewer | `html-editor-viewer`<br>`/tool/html-editor-viewer` | `src/tools/text/HtmlEditorViewer.tsx` | Split / Code / Preview modes with strict `<iframe sandbox="" srcDoc={code}>` isolation disabling scripts, forms, and navigation. Includes Copy HTML and Reset. |

---

## 2. Duplicate Audit Across Existing Categories (317 Global Tools Audited)

A full registry check across all 15 categories (`TOOL_REGISTRY.length = 317`, `max id = 328`) found **9 proposed tools from Section 3** that **already exist as canonical tools** in other categories. Per the Master Prompt duplicate-prevention rules, we will **NOT** duplicate them in `programming-tools`. Instead, we preserve each canonical tool in its home category and connect them through `RELATED_TOOL_SLUGS`:

| Proposed Tool # | Proposed Name | Existing Canonical Tool(s) | Existing ID(s) | Canonical Category | Resolution |
|---:|---|---|---:|---|---|
| 17 | CSS Gradient Generator | `css-gradient-generator` (& `gradient-generator`) | 317 (& 316) | `color-tools` | Keep canonical in `color-tools`; link from CSS & Web tools; replace slot with unique tool. |
| 26 | URL Encoder / Decoder | `url-encoder-decoder` | 217 | `network-tools` | Keep canonical in `network-tools`; link via related tools; replace slot with unique tool. |
| 27 | URL Parser | `url-parser` | 216 | `network-tools` | Keep canonical in `network-tools`; link via related tools; replace slot with unique tool. |
| 28 | Base64 Encoder / Decoder | `encode-base64`, `decode-base64`, `base64url-encoder`, `base64url-decoder` | 6, 7, 233, 234 | `security-tools` | Keep canonical in `security-tools`; link via related tools; replace slot with unique tool. |
| 29 | JWT Decoder | `jwt-decoder` (& `jwt-inspector`, `jwt-encoder`) | 243 (& 244, 242) | `security-tools` | Keep canonical in `security-tools`; link via related tools; replace slot with unique tool. |
| 30 | UUID Generator | `guid-generator` (& `uuid-validator`, `ulid-generator`) | 2 (& 251, 252) | `security-tools` | Keep canonical in `security-tools`; link via related tools; replace slot with unique tool. |
| 31 | Unix Timestamp Converter | `unix-timestamp-now` | 20 | `date-time-tools` | Keep canonical in `date-time-tools`; link via related tools; replace slot with unique tool. |
| 33 | Lorem Ipsum Generator | `lorem-ipsum-generator` | 12 | `text-tools` | Keep canonical in `text-tools`; link via related tools; replace slot with unique tool. |
| 35 | REST API Tester | `rest-api-tester` (& `http-request-tester`) | 213 (& 212) | `network-tools` | Keep canonical in `network-tools`; reuse `/api/network/http-request` SSRF-safe proxy helper; replace slot with unique tool. |

*Note on Tool 10 (Markdown Editor & Previewer):* `markdown-to-pdf` (`id: 92` in `convert-to-pdf`) only converts uploaded `.md` files into PDF output. Interactive Markdown editing, safe live HTML previewing, and Markdown/HTML export (`markdown-editor-previewer`) is distinct and has no existing overlap.

---

## 3. Target Architecture — Exact 40 Unique Canonical Tools (`programming-tools`)

- **Preserved Tools:** `3` (`id: 8, 9, 11`)
- **Non-Overlapping Proposed Tools:** `28`
- **Unique Replacement Developer Tools:** `9` (replacing the 9 overlapped slots with zero global duplication)
- **New Category Total:** **`40` unique canonical tools** (`IDs 329–365` for the 37 new additions)
- **New Global Registry Total:** `317 + 37 = 354` unique tools

### Subcategory Structure (6 Non-Empty Subcategories)

1. **`code-formatting-validation` — Code Formatters & Validators (10)**
   - `json-formatter` (id 9 — Preserved)
   - `javascript-formatter` (id 329)
   - `css-formatter` (id 330)
   - `html-formatter` (id 331)
   - `xml-formatter-validator` (id 332)
   - `yaml-formatter-validator` (id 333)
   - `sql-formatter` (id 334)
   - `sql-query-validator` (id 335)
   - `json-schema-validator` (id 336 — Replacement #1)
   - `env-config-validator` (id 337 — Replacement #2)

2. **`data-converters` — Data Converters & Markdown (8)**
   - `markdown-editor-previewer` (id 338)
   - `json-to-xml` (id 339)
   - `xml-to-json` (id 340)
   - `json-to-csv` (id 341)
   - `csv-to-json` (id 342 — Replacement #3)
   - `yaml-json-converter` (id 343 — Replacement #4)
   - `typescript-interface-generator` (id 344 — Replacement #5)
   - `json-path-tester` (id 345 — Replacement #6)

3. **`web-css-tools` — Web, CSS & Minifiers (10)**
   - `html-editor-viewer` (id 11 — Preserved)
   - `javascript-minifier` (id 346)
   - `css-minifier` (id 347)
   - `html-minifier` (id 348)
   - `flexbox-playground` (id 349)
   - `css-grid-generator` (id 350)
   - `box-shadow-generator` (id 351)
   - `border-radius-generator` (id 352)
   - `css-specificity-calculator` (id 353 — Replacement #7)
   - `html-entity-encoder-decoder` (id 354)

4. **`developer-utilities` — Sandboxes, Regex & Utilities (6)**
   - `javascript-playground` (id 355)
   - `regex-tester` (id 356)
   - `regex-generator` (id 357)
   - `cron-expression-parser` (id 358)
   - `diff-checker` (id 359)
   - `js-ast-complexity-analyzer` (id 360 — Replacement #8)

5. **`api-requests` — API & GraphQL Tools (3)**
   - `graphql-query-tester` (id 361)
   - `api-response-formatter` (id 362)
   - `curl-command-converter` (id 363 — Replacement #9)

6. **`package-management` — Package Management (3)**
   - `npm-package-review` (id 8 — Preserved)
   - `npm-dependency-analyzer` (id 364)
   - `package-json-validator` (id 365)

---

## 4. Security Architecture Checklist

- **JavaScript Playground (`javascript-playground`):** User scripts run exclusively inside a sandboxed `<iframe sandbox="allow-scripts">` with an opaque `null` origin and a Content Security Policy blocking `connect-src`, `frame-src`, `form-action`, and `object-src`. Communication uses bounded `postMessage` channels, and an execution watchdog automatically tears down and resets timed-out workers/frames. Parent DOM, cookies, storage, and app tokens remain unreachable.
- **HTML & Markdown Previews:** `html-editor-viewer` continues using `<iframe sandbox="">`. `markdown-editor-previewer` sanitizes rendered HTML by stripping script/object/iframe/style tags, inline `on*` event attributes, and dangerous URI schemes (`javascript:`, `vbscript:`, `data:text/html`).
- **Regex Tester:** Evaluates patterns through static catastrophic-backtracking heuristics and bounded match extraction caps (`2,000` matches max) to keep the browser responsive.
- **API & GraphQL Requests:** Direct browser `fetch()` works with public CORS-enabled endpoints and reports CORS failures transparently. Optional server-proxy execution routes strictly through the existing `/api/network/http-request` endpoint protected by `assertPublicUrlDns` (blocking loopback, private CIDR, link-local, metadata IPs), allowlisted HTTP methods, header filtering, 256 KB request cap, 512 KB response cap, 7s timeout, and rate limiting. Authorization headers are kept strictly in ephemeral component state and never written to `localStorage`.
