# QUANG TOOLBOX — Text Tools Audit Report (M1)

**Date:** 2026-12-28  
**Scope:** Audit existing `text-tools` (4 tools), cross-check all 31 proposed new tools (Tools 5–35) against existing `TOOL_REGISTRY` (354 total tools across 14 other categories), verify environment capabilities, and define the canonical 35-tool target map.

---

## 1. Existing `text-tools` Audit (4 Preserved Tools)

| ID | Name | Slug | Current Component | Audit Findings & Action |
|---|---|---|---|---|
| `10` | Convert Case | `convert-case` | `/src/tools/text/ConvertCase.tsx` | Preserved intact. Uses Unicode `\p{L}/gu` for Title & Sentence case; `splitWords()` uses `[a-z0-9][A-Z]`, which can miss Unicode camelCase boundaries (e.g., Vietnamese `chàoThế`). Will upgrade tokenization cleanly via shared `textNormalization.ts` + add file upload/download support without altering existing ID, slug, route, or button labels. |
| `12` | Lorem Ipsum Generator | `lorem-ipsum-generator` | `/src/tools/text/LoremIpsumGenerator.tsx` | Preserved intact. Generates words (up to 200), sentences (up to 200), and paragraphs (up to 50) deterministically with copy and TXT export. Placed in `Text Utilities`. |
| `13` | Word Counter | `word-counter` | `/src/tools/text/WordCounter.tsx` | Preserved intact. Real-time counting for words, characters, no-spaces characters, sentences, paragraphs, and fixed 200 WPM reading time. Placed in `Text Analysis`. |
| `15` | Number to Words | `number-to-words` | `/src/tools/finance/NumberToWords.tsx` | Found under `/src/tools/finance/` (`category: 'text-tools'`). Preserves fractional leading/trailing zeros, handles negatives & Vietnamese `lẻ`/`mốt`/`tư`/`lăm`, but capped at 18 integer digits and lacks separate currency vs decimal modes. Will upgrade via `/src/utils/text/numberToWordsEngine.ts` to support up to 36 integer digits via pure-string chunking + explicit General Number, Exact Decimal, and Currency (USD / VND) modes while preserving existing ID `15`, slug `number-to-words`, route, and default English/Vietnamese behavior. |

---

## 2. Cross-Category Duplicate Audit (Tools 5–35 vs `TOOL_REGISTRY`)

Audited all **354** registered tools across `src/data/tools.ts`, `suiteTools.ts`, `securityTools.ts`, `programmingTools.ts`, `colorTools.ts`, `kdpTools.ts`, `puzzlesTools.ts`, and `networkTools.ts`:

| Proposed # | Proposed Name | Overlapping Canonical Tool | Decision |
|---|---|---|---|
| `#13` | Text Diff Checker | `diff-checker` (`id: 359`, `programming-tools`, `/src/tools/programming/DevUtilitiesSuite.tsx`) | **DO NOT DUPLICATE.** Keep canonical in `programming-tools`; cross-link via `RELATED_TOOL_SLUGS`. |
| `#22` | Text to Binary | `binary-encoder-decoder` (`id: 236`, `security-tools`, `/src/tools/security/HashAndEncodingTools.tsx`) | **DO NOT DUPLICATE.** Canonical tool handles bidirectional UTF-8 Text ↔ Binary; cross-link via `RELATED_TOOL_SLUGS`. |
| `#23` | Binary to Text | `binary-encoder-decoder` (`id: 236`, `security-tools`, `/src/tools/security/HashAndEncodingTools.tsx`) | **DO NOT DUPLICATE.** Covered by `binary-encoder-decoder`; cross-link via `RELATED_TOOL_SLUGS`. |
| `#24` | Text to Hex | `hex-encoder-decoder` (`id: 235`, `security-tools`, `/src/tools/security/HashAndEncodingTools.tsx`) | **DO NOT DUPLICATE.** Canonical tool handles bidirectional UTF-8 Text ↔ Hex; cross-link via `RELATED_TOOL_SLUGS`. |
| `#25` | Hex to Text | `hex-encoder-decoder` (`id: 235`, `security-tools`, `/src/tools/security/HashAndEncodingTools.tsx`) | **DO NOT DUPLICATE.** Covered by `hex-encoder-decoder`; cross-link via `RELATED_TOOL_SLUGS`. |
| `#26` | ROT13 Encoder / Decoder | `rot13-encoder-decoder` (`id: 237`, `security-tools`, `/src/tools/security/HashAndEncodingTools.tsx`) | **DO NOT DUPLICATE.** Keep canonical in `security-tools`; cross-link via `RELATED_TOOL_SLUGS`. |

Other checked tools with **no canonical conflict**:
- `Reading Time Calculator` (`reading-time-calculator`): distinct from `Word Counter` (`word-counter`) — focuses on custom WPM (100–400+), reading vs speaking time, and language presets.
- `Paragraph Generator` / `Text Summarizer` / `Sentence Rewriter` / `Text Expander` / `Text Simplifier` / `Grammar & Punctuation Checker`: genuine AI/writing assistant tools not present anywhere else in the registry.

---

## 3. Canonical 35-Tool Plan (`4` Preserved + `25` Non-Overlapping Section III + `6` Unique Replacements)

Next available registry IDs after `max id = 365`: **`366` – `396`**.

### Replacement Tools for the 6 Overlapped Slots
1. `slug-url-generator` — **Text to Slug Generator** (Group 1: `Text Conversion`)
2. `ascii-unicode-converter` — **Unicode Escape & Normalization Converter** (Group 1: `Text Conversion`)
3. `vietnamese-diacritics-remover` — **Vietnamese Accent & Diacritics Remover** (Group 1: `Text Conversion`)
4. `list-prefix-suffix-tool` — **Add Prefix, Suffix & Line Numbers** (Group 3: `Text Editing`)
5. `readability-score-checker` — **Readability & Grade Level Checker** (Group 4: `Text Analysis`)
6. `text-to-table-formatter` — **Text Columns & Delimiter Formatter** (Group 6: `Text Utilities`)

### Final Distribution Across Required 6 Groups (Total = 35, Zero Empty Groups)
1. **Text Conversion (`text-conversion`) — 7 tools**: `convert-case` (10), `number-to-words` (15), `morse-code-translator` (381), `nato-phonetic-converter` (382), `slug-url-generator` (384), `ascii-unicode-converter` (385), `vietnamese-diacritics-remover` (386)
2. **Text Cleaning (`text-cleaning`) — 5 tools**: `remove-duplicate-lines` (366), `remove-extra-spaces` (367), `remove-line-breaks` (368), `remove-special-characters` (373), `text-trimmer` (374)
3. **Text Editing (`text-editing`) — 6 tools**: `sort-text-lines` (369), `reverse-text` (370), `reverse-words` (371), `text-repeater` (372), `find-and-replace` (375), `list-prefix-suffix-tool` (387)
4. **Text Analysis (`text-analysis`) — 8 tools**: `word-counter` (13), `character-frequency-counter` (376), `keyword-density-checker` (377), `reading-time-calculator` (378), `text-statistics-analyzer` (379), `sentence-counter` (380), `paragraph-counter` (388), `readability-score-checker` (389)
5. **Writing Assistant (`writing-assistant`) — 6 tools**: `text-summarizer` (390), `paragraph-generator` (391), `sentence-rewriter` (392), `text-expander` (393), `text-simplifier` (394), `grammar-punctuation-checker` (395)
6. **Text Utilities (`text-utilities`) — 3 tools**: `lorem-ipsum-generator` (12), `unicode-inspector` (383), `text-to-table-formatter` (396)

*(Check: 7 + 5 + 6 + 8 + 6 + 3 = **35 tools**; 4 existing + 31 new IDs `366..396` = 35 canonical tools.)*

---

## 4. Environment & AI Readiness Check
- Server runtime: Express 4 (`/server.ts`) + `@google/genai ^2.4.0` installed.
- `GEMINI_API_KEY` present in server runtime environment (`metadata.json` includes `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API`).
- Architecture: All Writing Assistant Gemini calls run strictly through server-side `/api/text/ai-assist` (`ai.interactions.create` with `model: 'gemini-helium'`, `store: false`), with rate limiting, error propagation, explicit privacy notice before submission, and deterministic client-side options in `text-summarizer` (extractive) and `grammar-punctuation-checker` (local rule checks).
