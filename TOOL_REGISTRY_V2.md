# QUANG TOOLBOX – TOOL REGISTRY V2

Generated from live `src/data/tools.ts` + `src/data/registry.ts` (2026-12-27).

- **Total Canonical Tools:** 168
- **Total Categories:** 15
- **Total Subcategories:** 59 (zero empty)
- **Unique Lucide Icons:** 168 / 168
- **Processing Breakdown:** 166 client-side · 2 external-api

## 1. PDF Tools (`/category/pdf-tools`) — 72 tools, 7 subcategories

### Organize PDF (`organize-pdf`, 17)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 36 | Merge PDF | `merge-pdf` | `/tool/merge-pdf` | — → PDF | client-side | active | Working (Import OK) |
| 52 | Split PDF | `split-pdf` | `/tool/split-pdf` | — → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 35 | PDF Duplicator | `pdf-duplicator` | `/tool/pdf-duplicator` | — → PDF | client-side | active | Working (Import OK) |
| 115 | Assemble PDF | `assemble-pdf` | `/tool/assemble-pdf` | PDF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 116 | PDF Workflow | `pdf-workflow` | `/tool/pdf-workflow` | PDF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 117 | Rearrange PDF pages | `rearrange-pdf-pages` | `/tool/rearrange-pdf-pages` | PDF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 118 | Remove PDF pages | `remove-pdf-pages` | `/tool/remove-pdf-pages` | PDF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 119 | Extract PDF pages | `extract-pdf-pages` | `/tool/extract-pdf-pages` | PDF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 120 | Rotate PDF pages | `rotate-pdf-pages` | `/tool/rotate-pdf-pages` | PDF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 121 | Pages per sheet | `pages-per-sheet` | `/tool/pages-per-sheet` | PDF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 122 | Print PDF | `print-pdf` | `/tool/print-pdf` | PDF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 123 | Create booklet | `create-booklet` | `/tool/create-booklet` | PDF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 124 | Print PDF as poster | `print-pdf-as-poster` | `/tool/print-pdf-as-poster` | PDF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 125 | Halve PDF pages | `halve-pdf-pages` | `/tool/halve-pdf-pages` | PDF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 126 | Bookmark PDF | `bookmark-pdf` | `/tool/bookmark-pdf` | PDF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 127 | Extract PDF images | `extract-pdf-images` | `/tool/extract-pdf-images` | PDF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 128 | Copy from PDF | `copy-from-pdf` | `/tool/copy-from-pdf` | PDF → TXT | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |

### Compress & Optimize (`compress-optimize`, 11)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 53 | Compress PDF | `compress-pdf` | `/tool/compress-pdf` | — → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 129 | PDF to grayscale | `pdf-to-grayscale` | `/tool/pdf-to-grayscale` | PDF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 130 | Invert PDF colors | `invert-pdf-colors` | `/tool/invert-pdf-colors` | PDF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 131 | Adjust PDF colors | `adjust-pdf-colors` | `/tool/adjust-pdf-colors` | PDF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 132 | PDF to CMYK | `pdf-to-cmyk` | `/tool/pdf-to-cmyk` | PDF → PDF | client-side | partial | Partial (Format Notice) |
| 133 | Web optimize PDF | `web-optimize-pdf` | `/tool/web-optimize-pdf` | PDF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 134 | PDF OCR | `pdf-ocr` | `/tool/pdf-ocr` | PDF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 135 | Repair PDF | `repair-pdf` | `/tool/repair-pdf` | PDF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 136 | Rasterize PDF | `rasterize-pdf` | `/tool/rasterize-pdf` | PDF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 137 | Flatten PDF | `flatten-pdf` | `/tool/flatten-pdf` | PDF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 138 | PDF to PDF/A | `pdf-to-pdfa` | `/tool/pdf-to-pdfa` | PDF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |

### Edit PDF (`edit-pdf`, 14)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 54 | Edit PDF | `edit-pdf` | `/tool/edit-pdf` | — → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 55 | Sign PDF | `sign-pdf` | `/tool/sign-pdf` | — → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 58 | Straighten Scans | `straighten-scans` | `/tool/straighten-scans` | — → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 104 | Annotate PDF | `annotate-pdf` | `/tool/annotate-pdf` | PDF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 105 | Fill out PDF | `fill-out-pdf` | `/tool/fill-out-pdf` | PDF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 106 | Make PDF fillable | `make-pdf-fillable` | `/tool/make-pdf-fillable` | PDF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 107 | Add watermark | `add-watermark` | `/tool/add-watermark` | PDF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 108 | Add page numbers | `add-page-numbers` | `/tool/add-page-numbers` | PDF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 109 | Add header and footer | `add-header-footer` | `/tool/add-header-footer` | PDF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 110 | PDF Overlay | `pdf-overlay` | `/tool/pdf-overlay` | PDF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 111 | Crop PDF | `crop-pdf` | `/tool/crop-pdf` | PDF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 112 | Change PDF page size | `change-pdf-page-size` | `/tool/change-pdf-page-size` | PDF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 113 | Change PDF document information | `change-pdf-info` | `/tool/change-pdf-info` | PDF → — | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 114 | PDF info | `pdf-info` | `/tool/pdf-info` | PDF → — | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |

### Convert from PDF (`convert-from-pdf`, 17)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 57 | PDF to Images | `pdf-to-images` | `/tool/pdf-to-images` | — → PNG, JPG, ZIP | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 149 | PDF to Word | `pdf-to-word` | `/tool/pdf-to-word` | PDF → DOCX | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 151 | PDF to Excel | `pdf-to-excel` | `/tool/pdf-to-excel` | PDF → XLSX | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 150 | PDF to PowerPoint | `pdf-to-powerpoint` | `/tool/pdf-to-powerpoint` | PDF → PPTX | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 56 | PDF Converter | `pdf-converter` | `/tool/pdf-converter` | — → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 152 | PDF to JPG | `pdf-to-jpg` | `/tool/pdf-to-jpg` | PDF → JPG | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 153 | PDF to PNG | `pdf-to-png` | `/tool/pdf-to-png` | PDF → PNG | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 154 | PDF to SVG | `pdf-to-svg` | `/tool/pdf-to-svg` | PDF → SVG | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 155 | PDF to TIFF | `pdf-to-tiff` | `/tool/pdf-to-tiff` | PDF → TIFF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 159 | PDF to ODT | `pdf-to-odt` | `/tool/pdf-to-odt` | PDF → ODT | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 160 | PDF to ODS | `pdf-to-ods` | `/tool/pdf-to-ods` | PDF → ODS | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 161 | PDF to ODP | `pdf-to-odp` | `/tool/pdf-to-odp` | PDF → ODP | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 162 | PDF to Text | `pdf-to-text` | `/tool/pdf-to-text` | PDF → TXT | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 163 | PDF to RTF | `pdf-to-rtf` | `/tool/pdf-to-rtf` | PDF → RTF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 164 | PDF to EPUB | `pdf-to-epub` | `/tool/pdf-to-epub` | PDF → EPUB | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 165 | PDF to HTML | `pdf-to-html` | `/tool/pdf-to-html` | PDF → HTML | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 166 | PDF to Markdown | `pdf-to-markdown` | `/tool/pdf-to-markdown` | PDF → MD | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |

### Protect & Privacy (`protect-privacy`, 4)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 139 | Protect PDF | `protect-pdf` | `/tool/protect-pdf` | PDF → PDF.ENC | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 140 | Unlock PDF | `unlock-pdf` | `/tool/unlock-pdf` | PDF, ENC → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 141 | Redact PDF | `redact-pdf` | `/tool/redact-pdf` | PDF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 142 | Remove PDF metadata | `remove-pdf-metadata` | `/tool/remove-pdf-metadata` | PDF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |

### View & Inspect (`view-inspect`, 6)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 143 | View as PDF | `view-as-pdf` | `/tool/view-as-pdf` | PDF → — | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 144 | Compare PDFs | `compare-pdfs` | `/tool/compare-pdfs` | PDF → — | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 145 | Search in PDFs | `search-in-pdfs` | `/tool/search-in-pdfs` | PDF → — | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 146 | Check PDF/A | `check-pdfa` | `/tool/check-pdfa` | PDF → — | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 147 | Verify PDF signatures | `verify-pdf-signatures` | `/tool/verify-pdf-signatures` | PDF → — | client-side | partial | Partial (Format Notice) |
| 148 | Set PDF viewer preferences | `set-pdf-viewer-preferences` | `/tool/set-pdf-viewer-preferences` | PDF → — | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |

### Desktop Workspace (`desktop-workspace`, 3)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 177 | PDF24 Creator | `pdf24-creator` | `/tool/pdf24-creator` | — → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 178 | PDF Printer | `pdf-printer` | `/tool/pdf-printer` | — → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 179 | PDF Reader | `pdf-reader` | `/tool/pdf-reader` | PDF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |

## 2. Convert to PDF (`/category/convert-to-pdf`) — 24 tools, 8 subcategories

### Microsoft Office (`office-documents`, 1)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 68 | Convert to PDF | `convert-to-pdf` | `/tool/convert-to-pdf` | PDF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |

### Microsoft Word (`microsoft-word`, 1)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 69 | Word to PDF | `word-to-pdf` | `/tool/word-to-pdf` | DOCX, DOC → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |

### Excel & Spreadsheets (`excel-spreadsheets`, 1)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 71 | Excel to PDF | `excel-to-pdf` | `/tool/excel-to-pdf` | XLSX, XLS → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |

### PowerPoint & Presentations (`powerpoint-presentations`, 1)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 70 | PowerPoint to PDF | `powerpoint-to-pdf` | `/tool/powerpoint-to-pdf` | PPTX, PPT → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |

### Images (`images-to-pdf`, 7)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 63 | Images to PDF | `images-to-pdf` | `/tool/images-to-pdf` | — → PDF | client-side | active | Working (Import OK) |
| 73 | JPG to PDF | `jpg-to-pdf` | `/tool/jpg-to-pdf` | JPG, JPEG → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 74 | PNG to PDF | `png-to-pdf` | `/tool/png-to-pdf` | PNG → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 76 | HEIC to PDF | `heic-to-pdf` | `/tool/heic-to-pdf` | HEIC, HEIF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 75 | WEBP to PDF | `webp-to-pdf` | `/tool/webp-to-pdf` | WEBP → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 77 | SVG to PDF | `svg-to-pdf` | `/tool/svg-to-pdf` | SVG → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 78 | TIFF to PDF | `tiff-to-pdf` | `/tool/tiff-to-pdf` | TIFF, TIF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |

### Other Formats (`other-formats`, 5)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 72 | Publisher to PDF | `publisher-to-pdf` | `/tool/publisher-to-pdf` | PUB → PDF | client-side | partial | Partial (Format Notice) |
| 94 | UDF to PDF | `udf-to-pdf` | `/tool/udf-to-pdf` | UDF → PDF | client-side | partial | Partial (Format Notice) |
| 95 | OFD to PDF | `ofd-to-pdf` | `/tool/ofd-to-pdf` | OFD → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 96 | XPS to PDF | `xps-to-pdf` | `/tool/xps-to-pdf` | XPS, OXPS → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 97 | EML to PDF | `eml-to-pdf` | `/tool/eml-to-pdf` | EML → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |

### OpenDocument (`opendocument`, 4)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 85 | ODT to PDF | `odt-to-pdf` | `/tool/odt-to-pdf` | ODT → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 86 | ODG to PDF | `odg-to-pdf` | `/tool/odg-to-pdf` | ODG → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 87 | ODS to PDF | `ods-to-pdf` | `/tool/ods-to-pdf` | ODS → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 88 | ODP to PDF | `odp-to-pdf` | `/tool/odp-to-pdf` | ODP → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |

### Text & E-Books (`text-ebook`, 4)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 89 | Text to PDF | `text-to-pdf` | `/tool/text-to-pdf` | TXT, LOG, CSV → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 90 | RTF to PDF | `rtf-to-pdf` | `/tool/rtf-to-pdf` | RTF → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 91 | EPUB to PDF | `epub-to-pdf` | `/tool/epub-to-pdf` | EPUB → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 92 | Markdown to PDF | `markdown-to-pdf` | `/tool/markdown-to-pdf` | MD, MARKDOWN → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |

## 3. Create Tools (`/category/create-tools`) — 8 tools, 4 subcategories

### Create Documents (`create-documents`, 4)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 59 | Create PDF | `create-pdf` | `/tool/create-pdf` | — → PDF | client-side | active | Working (Import OK) |
| 60 | Write PDF | `write-pdf` | `/tool/write-pdf` | — → PDF | client-side | active | Working (Import OK) |
| 61 | Create PDF with a Camera | `camera-to-pdf` | `/tool/camera-to-pdf` | — → PDF | client-side | active | Working (Import OK) |
| 62 | Webpage to PDF | `webpage-to-pdf` | `/tool/webpage-to-pdf` | — → PDF | client-side | active | Working (Import OK) |

### Creative Design (`creative-design`, 2)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 64 | Create Photo Collage | `create-photo-collage` | `/tool/create-photo-collage` | — → — | client-side | active | Working (Import OK) |
| 65 | Create Card | `create-card` | `/tool/create-card` | — → — | client-side | active | Working (Import OK) |

### PDF Forms (`pdf-forms`, 1)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 66 | Create PDF Form | `create-pdf-form` | `/tool/create-pdf-form` | — → — | client-side | active | Working (Import OK) |

### CV & Job Applications (`cv-job-applications`, 1)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 67 | Create PDF Job Application | `create-pdf-job-application` | `/tool/create-pdf-job-application` | — → — | client-side | active | Working (Import OK) |

## 4. Image Tools (`/category/image-tools`) — 10 tools, 3 subcategories

### Image Processing (`image-processing`, 1)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 168 | Compress images | `compress-images` | `/tool/compress-images` | JPG, PNG, WEBP → JPG, PNG, WEBP | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |

### Image Conversion (`image-conversion`, 8)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 169 | PNG to JPG | `png-to-jpg` | `/tool/png-to-jpg` | PNG → JPG | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 170 | JPG to PNG | `jpg-to-png` | `/tool/jpg-to-png` | JPG, JPEG → PNG | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 171 | HEIC to JPG | `heic-to-jpg` | `/tool/heic-to-jpg` | HEIC, HEIF → JPG | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 173 | WEBP to JPG | `webp-to-jpg` | `/tool/webp-to-jpg` | WEBP → JPG | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 172 | HEIC to PNG | `heic-to-png` | `/tool/heic-to-png` | HEIC, HEIF → PNG | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 174 | WEBP to PNG | `webp-to-png` | `/tool/webp-to-png` | WEBP → PNG | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 175 | SVG to JPG | `svg-to-jpg` | `/tool/svg-to-jpg` | SVG → JPG | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 176 | SVG to PNG | `svg-to-png` | `/tool/svg-to-png` | SVG → PNG | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |

### Image Effects (`image-effects`, 1)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 24 | Pixelate Image Effect | `pixelate-image-effect` | `/tool/pixelate-image-effect` | — → PNG, JPG | client-side | active | Working (Import OK) |

## 5. Security Tools (`/category/security-tools`) — 7 tools, 4 subcategories

### Password Tools (`password-tools`, 2)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 1 | Password Generator | `password-generator` | `/tool/password-generator` | — → — | client-side | active | Working (Import OK) |
| 3 | Password Strength Checker | `password-strength-checker` | `/tool/password-strength-checker` | — → — | client-side | active | Working (Import OK) |

### Security Utilities (`security-utilities`, 1)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 2 | GUID Generator | `guid-generator` | `/tool/guid-generator` | — → — | client-side | active | Working (Import OK) |

### Hash Generators (`hash-generators`, 2)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 4 | MD5 Generator | `md5-generator` | `/tool/md5-generator` | — → — | client-side | active | Working (Import OK) |
| 5 | SHA-1 Generator | `sha1-generator` | `/tool/sha1-generator` | — → — | client-side | active | Working (Import OK) |

### Encoding & Decoding (`encoding-decoding`, 2)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 6 | Encode to Base64 | `encode-base64` | `/tool/encode-base64` | — → — | client-side | active | Working (Import OK) |
| 7 | Decode from Base64 | `decode-base64` | `/tool/decode-base64` | — → — | client-side | active | Working (Import OK) |

## 6. Programming Tools (`/category/programming-tools`) — 3 tools, 3 subcategories

### Package Inspection (`package-inspection`, 1)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 8 | NPM Package Review | `npm-package-review` | `/tool/npm-package-review` | — → — | external-api | active | External API (HTTP 200) |

### Code Formatting (`code-formatting`, 1)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 9 | JSON Formatter | `json-formatter` | `/tool/json-formatter` | — → — | client-side | active | Working (Import OK) |

### HTML Development (`html-development`, 1)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 11 | Html Editor / Viewer | `html-editor-viewer` | `/tool/html-editor-viewer` | — → — | client-side | active | Working (Import OK) |

## 7. Text Tools (`/category/text-tools`) — 4 tools, 4 subcategories

### Text Conversion (`text-conversion`, 1)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 10 | Convert Case | `convert-case` | `/tool/convert-case` | — → — | client-side | active | Working (Import OK) |

### Text Generation (`text-generation`, 1)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 12 | Lorem Ipsum Generator | `lorem-ipsum-generator` | `/tool/lorem-ipsum-generator` | — → — | client-side | active | Working (Import OK) |

### Text Analysis (`text-analysis`, 1)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 13 | Word Counter | `word-counter` | `/tool/word-counter` | — → — | client-side | active | Working (Import OK) |

### Number Formatting (`number-formatting`, 1)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 15 | Number to Words | `number-to-words` | `/tool/number-to-words` | — → — | client-side | active | Working (Import OK) |

## 8. Finance Tools (`/category/finance-tools`) — 10 tools, 4 subcategories

### Financial Calculators (`financial-calculators`, 1)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 14 | Compound Interest Calculator | `compound-interest-calculator` | `/tool/compound-interest-calculator` | — → — | client-side | active | Working (Import OK) |

### Random Stock Selection (`random-stock-selection`, 2)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 16 | Random Stock Picker | `random-stock-picker` | `/tool/random-stock-picker` | — → — | client-side | active | Working (Import OK) |
| 17 | Monkey Stock Picker | `monkey-stock-picker` | `/tool/monkey-stock-picker` | — → — | client-side | active | Working (Import OK) |

### Cryptocurrency Utilities (`cryptocurrency-utilities`, 1)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 18 | Random Crypto Picker | `random-crypto-picker` | `/tool/random-crypto-picker` | — → — | client-side | active | Working (Import OK) |

### Invoices & E-Invoices (`invoices-e-invoices`, 6)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 98 | Create invoice | `create-invoice` | `/tool/create-invoice` | — → — | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 99 | Create invoice visually | `create-invoice-visually` | `/tool/create-invoice-visually` | — → — | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 100 | Create electronic invoice | `create-electronic-invoice` | `/tool/create-electronic-invoice` | — → XML | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 101 | PDF invoice to e-invoice | `pdf-invoice-to-einvoice` | `/tool/pdf-invoice-to-einvoice` | PDF → XML | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 102 | XML e-invoice to PDF | `xml-einvoice-to-pdf` | `/tool/xml-einvoice-to-pdf` | XML → PDF | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |
| 103 | Validate e-invoice | `validate-einvoice` | `/tool/validate-einvoice` | XML → — | client-side | active | Working (Vite PDF.js Worker / Browser Verified Build) |

## 9. Unit Converters (`/category/unit-converters`) — 10 tools, 6 subcategories

### Length & Area (`length-area`, 2)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 42 | Length Converter | `length-converter` | `/tool/length-converter` | — → — | client-side | active | Working (Import OK) |
| 43 | Area Converter | `area-converter` | `/tool/area-converter` | — → — | client-side | active | Working (Import OK) |

### Temperature (`temperature`, 1)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 46 | Temperature Converter | `temperature-converter` | `/tool/temperature-converter` | — → — | client-side | active | Working (Import OK) |

### Mass & Volume (`mass-volume`, 2)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 44 | Mass Converter | `mass-converter` | `/tool/mass-converter` | — → — | client-side | active | Working (Import OK) |
| 45 | Volume Converter | `volume-converter` | `/tool/volume-converter` | — → — | client-side | active | Working (Import OK) |

### Digital Storage (`digital-storage`, 1)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 51 | Digital Converter | `digital-converter` | `/tool/digital-converter` | — → — | client-side | active | Working (Import OK) |

### Time & Angle (`time-angle`, 2)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 47 | Time Converter | `time-converter` | `/tool/time-converter` | — → — | client-side | active | Working (Import OK) |
| 48 | Angle Converter | `angle-converter` | `/tool/angle-converter` | — → — | client-side | active | Working (Import OK) |

### Speed & Voltage (`speed-voltage`, 2)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 49 | Speed Converter | `speed-converter` | `/tool/speed-converter` | — → — | client-side | active | Working (Import OK) |
| 50 | Voltage Converter | `voltage-converter` | `/tool/voltage-converter` | — → — | client-side | active | Working (Import OK) |

## 10. Date & Time Tools (`/category/date-time-tools`) — 5 tools, 4 subcategories

### World Time (`world-time`, 1)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 19 | World Clock | `world-clock` | `/tool/world-clock` | — → — | client-side | active | Working (Import OK) |

### Timestamp (`timestamp`, 1)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 20 | Unix Timestamp Now | `unix-timestamp-now` | `/tool/unix-timestamp-now` | — → — | client-side | active | Working (Import OK) |

### Date Difference (`date-difference`, 2)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 21 | How Many Days to This Date | `how-many-days-to-date` | `/tool/how-many-days-to-date` | — → — | client-side | active | Working (Import OK) |
| 23 | How Many Days to Next Christmas | `days-to-next-christmas` | `/tool/days-to-next-christmas` | — → — | client-side | active | Working (Import OK) |

### Age & Birthday (`age-birthday`, 1)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 22 | Age Calculator | `age-calculator` | `/tool/age-calculator` | — → — | client-side | active | Working (Import OK) |

## 11. Barcode & QR Tools (`/category/barcode-qr-tools`) — 2 tools, 2 subcategories

### Barcode Generator (`barcode-generator`, 1)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 37 | Barcode Generator | `barcode-generator` | `/tool/barcode-generator` | — → PNG, SVG | client-side | active | Working (Import OK) |

### QR Code Generator (`qr-code-generator`, 1)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 38 | QR Code Generator | `qr-code-generator` | `/tool/qr-code-generator` | — → PNG, SVG | client-side | active | Working (Import OK) |

## 12. Color Tools (`/category/color-tools`) — 2 tools, 2 subcategories

### Color Selection (`color-selection`, 1)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 40 | Color Picker | `color-picker` | `/tool/color-picker` | — → — | client-side | active | Working (Import OK) |

### Color Conversion (`color-conversion`, 1)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 41 | RGB to HEX | `rgb-to-hex` | `/tool/rgb-to-hex` | — → — | client-side | active | Working (Import OK) |

## 13. Amazon KDP Tools (`/category/amazon-kdp-tools`) — 3 tools, 3 subcategories

### Coloring Book Creation (`coloring-book-creation`, 1)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 25 | Mandala Creator | `mandala-creator` | `/tool/mandala-creator` | — → PNG, SVG | client-side | active | Working (Import OK) |

### KDP Calculators (`kdp-calculators`, 1)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 26 | Amazon KDP Royalty Calculator | `amazon-kdp-royalty-calculator` | `/tool/amazon-kdp-royalty-calculator` | — → — | client-side | active | Working (Import OK) |

### Puzzle Book Creation (`puzzle-book-creation`, 1)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 27 | Picture Dot To Dot | `picture-dot-to-dot` | `/tool/picture-dot-to-dot` | — → PNG, SVG | client-side | active | Working (Import OK) |

## 14. Puzzles & Games (`/category/puzzles-games`) — 7 tools, 4 subcategories

### Random Games (`random-games`, 3)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 28 | Random Word and Clue Generator | `random-word-clue-generator` | `/tool/random-word-clue-generator` | — → PDF, PNG | client-side | active | Working (Import OK) |
| 29 | Flip Coin | `flip-coin` | `/tool/flip-coin` | — → — | client-side | active | Working (Import OK) |
| 30 | Roll Dice | `roll-dice` | `/tool/roll-dice` | — → — | client-side | active | Working (Import OK) |

### Sudoku (`sudoku`, 1)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 31 | Sudoku Generator | `sudoku-generator` | `/tool/sudoku-generator` | — → PDF, PNG | client-side | active | Working (Import OK) |

### Word Puzzles (`word-puzzles`, 2)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 32 | Word Search Generator | `word-search-generator` | `/tool/word-search-generator` | — → PDF, PNG | client-side | active | Working (Import OK) |
| 34 | Word Tile Puzzle | `word-tile-puzzle` | `/tool/word-tile-puzzle` | — → — | client-side | active | Working (Import OK) |

### Logic Puzzles (`logic-puzzles`, 1)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 33 | Nonogram Generator | `nonogram-generator` | `/tool/nonogram-generator` | — → PDF, PNG | client-side | active | Working (Import OK) |

## 15. Network Tools (`/category/network-tools`) — 1 tools, 1 subcategories

### IP & Network Information (`ip-network-information`, 1)

| ID | Name | Slug | Route | Formats (In → Out) | Processing | Status | QA Check |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 39 | What Is My IP Address | `what-is-my-ip` | `/tool/what-is-my-ip` | — → — | external-api | active | External API (HTTP 200) |
