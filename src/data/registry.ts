import type {
  CategoryId,
  ProcessingType,
  ToolDefinition,
  ToolRegistryEntry,
  ToolSubcategory,
} from '../types/toolbox';

interface SubcategoryAssignment {
  id: string;
  name: string;
}

/**
 * Canonical Level-2 Subcategory mapping for all 243 tools (zero empty subcategories).
 * Single authoritative taxonomy map consumed by Registry V2.
 */
const SUBCATEGORY_BY_SLUG: Record<string, SubcategoryAssignment> = {
  // ===== 1. PDF TOOLS (72) =====
  // Organize PDF (17)
  'merge-pdf': { id: 'organize-pdf', name: 'Organize PDF' },
  'split-pdf': { id: 'organize-pdf', name: 'Organize PDF' },
  'pdf-duplicator': { id: 'organize-pdf', name: 'Organize PDF' },
  'assemble-pdf': { id: 'organize-pdf', name: 'Organize PDF' },
  'pdf-workflow': { id: 'organize-pdf', name: 'Organize PDF' },
  'rearrange-pdf-pages': { id: 'organize-pdf', name: 'Organize PDF' },
  'remove-pdf-pages': { id: 'organize-pdf', name: 'Organize PDF' },
  'extract-pdf-pages': { id: 'organize-pdf', name: 'Organize PDF' },
  'rotate-pdf-pages': { id: 'organize-pdf', name: 'Organize PDF' },
  'pages-per-sheet': { id: 'organize-pdf', name: 'Organize PDF' },
  'print-pdf': { id: 'organize-pdf', name: 'Organize PDF' },
  'create-booklet': { id: 'organize-pdf', name: 'Organize PDF' },
  'print-pdf-as-poster': { id: 'organize-pdf', name: 'Organize PDF' },
  'halve-pdf-pages': { id: 'organize-pdf', name: 'Organize PDF' },
  'bookmark-pdf': { id: 'organize-pdf', name: 'Organize PDF' },
  'extract-pdf-images': { id: 'organize-pdf', name: 'Organize PDF' },
  'copy-from-pdf': { id: 'organize-pdf', name: 'Organize PDF' },

  // Edit PDF (14)
  'edit-pdf': { id: 'edit-pdf', name: 'Edit PDF' },
  'sign-pdf': { id: 'edit-pdf', name: 'Edit PDF' },
  'straighten-scans': { id: 'edit-pdf', name: 'Edit PDF' },
  'annotate-pdf': { id: 'edit-pdf', name: 'Edit PDF' },
  'fill-out-pdf': { id: 'edit-pdf', name: 'Edit PDF' },
  'make-pdf-fillable': { id: 'edit-pdf', name: 'Edit PDF' },
  'add-watermark': { id: 'edit-pdf', name: 'Edit PDF' },
  'add-page-numbers': { id: 'edit-pdf', name: 'Edit PDF' },
  'add-header-footer': { id: 'edit-pdf', name: 'Edit PDF' },
  'pdf-overlay': { id: 'edit-pdf', name: 'Edit PDF' },
  'crop-pdf': { id: 'edit-pdf', name: 'Edit PDF' },
  'change-pdf-page-size': { id: 'edit-pdf', name: 'Edit PDF' },
  'change-pdf-info': { id: 'edit-pdf', name: 'Edit PDF' },
  'pdf-info': { id: 'edit-pdf', name: 'Edit PDF' },

  // Compress & Optimize (11)
  'compress-pdf': { id: 'compress-optimize', name: 'Compress & Optimize' },
  'web-optimize-pdf': { id: 'compress-optimize', name: 'Compress & Optimize' },
  'pdf-to-grayscale': { id: 'compress-optimize', name: 'Compress & Optimize' },
  'invert-pdf-colors': { id: 'compress-optimize', name: 'Compress & Optimize' },
  'adjust-pdf-colors': { id: 'compress-optimize', name: 'Compress & Optimize' },
  'pdf-to-cmyk': { id: 'compress-optimize', name: 'Compress & Optimize' },
  'pdf-ocr': { id: 'compress-optimize', name: 'Compress & Optimize' },
  'repair-pdf': { id: 'compress-optimize', name: 'Compress & Optimize' },
  'rasterize-pdf': { id: 'compress-optimize', name: 'Compress & Optimize' },
  'flatten-pdf': { id: 'compress-optimize', name: 'Compress & Optimize' },
  'pdf-to-pdfa': { id: 'compress-optimize', name: 'Compress & Optimize' },

  // Protect & Privacy (4)
  'protect-pdf': { id: 'protect-privacy', name: 'Protect & Privacy' },
  'unlock-pdf': { id: 'protect-privacy', name: 'Protect & Privacy' },
  'redact-pdf': { id: 'protect-privacy', name: 'Protect & Privacy' },
  'remove-pdf-metadata': { id: 'protect-privacy', name: 'Protect & Privacy' },

  // Convert from PDF (17)
  'pdf-converter': { id: 'convert-from-pdf', name: 'Convert from PDF' },
  'pdf-to-images': { id: 'convert-from-pdf', name: 'Convert from PDF' },
  'pdf-to-word': { id: 'convert-from-pdf', name: 'Convert from PDF' },
  'pdf-to-powerpoint': { id: 'convert-from-pdf', name: 'Convert from PDF' },
  'pdf-to-excel': { id: 'convert-from-pdf', name: 'Convert from PDF' },
  'pdf-to-jpg': { id: 'convert-from-pdf', name: 'Convert from PDF' },
  'pdf-to-png': { id: 'convert-from-pdf', name: 'Convert from PDF' },
  'pdf-to-svg': { id: 'convert-from-pdf', name: 'Convert from PDF' },
  'pdf-to-tiff': { id: 'convert-from-pdf', name: 'Convert from PDF' },
  'pdf-to-odt': { id: 'convert-from-pdf', name: 'Convert from PDF' },
  'pdf-to-ods': { id: 'convert-from-pdf', name: 'Convert from PDF' },
  'pdf-to-odp': { id: 'convert-from-pdf', name: 'Convert from PDF' },
  'pdf-to-text': { id: 'convert-from-pdf', name: 'Convert from PDF' },
  'pdf-to-rtf': { id: 'convert-from-pdf', name: 'Convert from PDF' },
  'pdf-to-epub': { id: 'convert-from-pdf', name: 'Convert from PDF' },
  'pdf-to-html': { id: 'convert-from-pdf', name: 'Convert from PDF' },
  'pdf-to-markdown': { id: 'convert-from-pdf', name: 'Convert from PDF' },

  // View & Inspect (6)
  'view-as-pdf': { id: 'view-inspect', name: 'View & Inspect' },
  'compare-pdfs': { id: 'view-inspect', name: 'View & Inspect' },
  'search-in-pdfs': { id: 'view-inspect', name: 'View & Inspect' },
  'check-pdfa': { id: 'view-inspect', name: 'View & Inspect' },
  'verify-pdf-signatures': { id: 'view-inspect', name: 'View & Inspect' },
  'set-pdf-viewer-preferences': { id: 'view-inspect', name: 'View & Inspect' },

  // Desktop Workspace (3)
  'pdf24-creator': { id: 'desktop-workspace', name: 'Desktop Workspace' },
  'pdf-printer': { id: 'desktop-workspace', name: 'Desktop Workspace' },
  'pdf-reader': { id: 'desktop-workspace', name: 'Desktop Workspace' },

  // ===== 2. CONVERT TO PDF (24) =====
  'convert-to-pdf': { id: 'office-documents', name: 'Microsoft Office' },
  'word-to-pdf': { id: 'microsoft-word', name: 'Microsoft Word' },
  'publisher-to-pdf': { id: 'other-formats', name: 'Other Formats' },
  'excel-to-pdf': { id: 'excel-spreadsheets', name: 'Excel & Spreadsheets' },
  'powerpoint-to-pdf': { id: 'powerpoint-presentations', name: 'PowerPoint & Presentations' },
  'images-to-pdf': { id: 'images-to-pdf', name: 'Images' },
  'jpg-to-pdf': { id: 'images-to-pdf', name: 'Images' },
  'png-to-pdf': { id: 'images-to-pdf', name: 'Images' },
  'webp-to-pdf': { id: 'images-to-pdf', name: 'Images' },
  'heic-to-pdf': { id: 'images-to-pdf', name: 'Images' },
  'svg-to-pdf': { id: 'images-to-pdf', name: 'Images' },
  'tiff-to-pdf': { id: 'images-to-pdf', name: 'Images' },
  'odt-to-pdf': { id: 'opendocument', name: 'OpenDocument' },
  'odg-to-pdf': { id: 'opendocument', name: 'OpenDocument' },
  'ods-to-pdf': { id: 'opendocument', name: 'OpenDocument' },
  'odp-to-pdf': { id: 'opendocument', name: 'OpenDocument' },
  'text-to-pdf': { id: 'text-ebook', name: 'Text & E-Books' },
  'rtf-to-pdf': { id: 'text-ebook', name: 'Text & E-Books' },
  'epub-to-pdf': { id: 'text-ebook', name: 'Text & E-Books' },
  'markdown-to-pdf': { id: 'text-ebook', name: 'Text & E-Books' },
  'udf-to-pdf': { id: 'other-formats', name: 'Other Formats' },
  'ofd-to-pdf': { id: 'other-formats', name: 'Other Formats' },
  'xps-to-pdf': { id: 'other-formats', name: 'Other Formats' },
  'eml-to-pdf': { id: 'other-formats', name: 'Other Formats' },

  // ===== 3. CREATE TOOLS (8) =====
  'create-pdf': { id: 'create-documents', name: 'Create Documents' },
  'write-pdf': { id: 'create-documents', name: 'Create Documents' },
  'camera-to-pdf': { id: 'create-documents', name: 'Create Documents' },
  'webpage-to-pdf': { id: 'create-documents', name: 'Create Documents' },
  'create-photo-collage': { id: 'creative-design', name: 'Creative Design' },
  'create-card': { id: 'creative-design', name: 'Creative Design' },
  'create-pdf-form': { id: 'pdf-forms', name: 'PDF Forms' },
  'create-pdf-job-application': { id: 'cv-job-applications', name: 'CV & Job Applications' },

  // ===== 4. IMAGE TOOLS (10) =====
  'pixelate-image-effect': { id: 'image-effects', name: 'Image Effects' },
  'compress-images': { id: 'image-processing', name: 'Image Processing' },
  'png-to-jpg': { id: 'image-conversion', name: 'Image Conversion' },
  'jpg-to-png': { id: 'image-conversion', name: 'Image Conversion' },
  'heic-to-jpg': { id: 'image-conversion', name: 'Image Conversion' },
  'heic-to-png': { id: 'image-conversion', name: 'Image Conversion' },
  'webp-to-jpg': { id: 'image-conversion', name: 'Image Conversion' },
  'webp-to-png': { id: 'image-conversion', name: 'Image Conversion' },
  'svg-to-jpg': { id: 'image-conversion', name: 'Image Conversion' },
  'svg-to-png': { id: 'image-conversion', name: 'Image Conversion' },

  // ===== 5. SECURITY TOOLS (43 across 8 subcategories) =====
  // Password & Authentication (10)
  'password-generator': { id: 'password-authentication', name: 'Password & Authentication' },
  'password-strength-checker': { id: 'password-authentication', name: 'Password & Authentication' },
  'passphrase-generator': { id: 'password-authentication', name: 'Password & Authentication' },
  'random-string-generator': { id: 'password-authentication', name: 'Password & Authentication' },
  'pin-generator': { id: 'password-authentication', name: 'Password & Authentication' },
  'password-hash-generator': { id: 'password-authentication', name: 'Password & Authentication' },
  'bcrypt-hash-generator': { id: 'password-authentication', name: 'Password & Authentication' },
  'bcrypt-hash-checker': { id: 'password-authentication', name: 'Password & Authentication' },
  'totp-generator': { id: 'password-authentication', name: 'Password & Authentication' },
  'totp-qr-generator': { id: 'password-authentication', name: 'Password & Authentication' },

  // Cryptographic Hashing (8)
  'md5-generator': { id: 'cryptographic-hashing', name: 'Cryptographic Hashing' },
  'sha1-generator': { id: 'cryptographic-hashing', name: 'Cryptographic Hashing' },
  'sha256-generator': { id: 'cryptographic-hashing', name: 'Cryptographic Hashing' },
  'sha384-generator': { id: 'cryptographic-hashing', name: 'Cryptographic Hashing' },
  'sha512-generator': { id: 'cryptographic-hashing', name: 'Cryptographic Hashing' },
  'sha256-file-hash': { id: 'cryptographic-hashing', name: 'Cryptographic Hashing' },
  'hash-checker': { id: 'cryptographic-hashing', name: 'Cryptographic Hashing' },
  'hmac-generator': { id: 'cryptographic-hashing', name: 'Cryptographic Hashing' },

  // Encoding & Decoding (7)
  'encode-base64': { id: 'encoding-decoding', name: 'Encoding & Decoding' },
  'decode-base64': { id: 'encoding-decoding', name: 'Encoding & Decoding' },
  'base64url-encoder': { id: 'encoding-decoding', name: 'Encoding & Decoding' },
  'base64url-decoder': { id: 'encoding-decoding', name: 'Encoding & Decoding' },
  'hex-encoder-decoder': { id: 'encoding-decoding', name: 'Encoding & Decoding' },
  'binary-encoder-decoder': { id: 'encoding-decoding', name: 'Encoding & Decoding' },
  'rot13-encoder-decoder': { id: 'encoding-decoding', name: 'Encoding & Decoding' },

  // Encryption & JWT (6)
  'aes-encryption': { id: 'encryption-jwt', name: 'Encryption & JWT' },
  'aes-decryption': { id: 'encryption-jwt', name: 'Encryption & JWT' },
  'rsa-key-generator': { id: 'encryption-jwt', name: 'Encryption & JWT' },
  'rsa-encrypt-decrypt': { id: 'encryption-jwt', name: 'Encryption & JWT' },
  'jwt-encoder': { id: 'encryption-jwt', name: 'Encryption & JWT' },
  'jwt-decoder': { id: 'encryption-jwt', name: 'Encryption & JWT' },

  // Security Analysis (5)
  'jwt-inspector': { id: 'security-analysis', name: 'Security Analysis' },
  'security-headers-checker': { id: 'security-analysis', name: 'Security Analysis' },
  'csp-generator': { id: 'security-analysis', name: 'Security Analysis' },
  'csp-evaluator': { id: 'security-analysis', name: 'Security Analysis' },
  'sri-hash-generator': { id: 'security-analysis', name: 'Security Analysis' },

  // Data Protection (2)
  'pii-data-masker': { id: 'data-protection', name: 'Data Protection' },
  'email-masker': { id: 'data-protection', name: 'Data Protection' },

  // Tokens & Identifiers (3)
  'guid-generator': { id: 'tokens-identifiers', name: 'Tokens & Identifiers' },
  'uuid-validator': { id: 'tokens-identifiers', name: 'Tokens & Identifiers' },
  'ulid-generator': { id: 'tokens-identifiers', name: 'Tokens & Identifiers' },

  // Certificates & Keys (2)
  'pem-decoder': { id: 'certificates-keys', name: 'Certificates & Keys' },
  'public-key-inspector': { id: 'certificates-keys', name: 'Certificates & Keys' },

  // ===== 6. PROGRAMMING TOOLS (40 across 6 subcategories) =====
  // Code Formatters & Validators (10)
  'json-formatter': { id: 'code-formatting-validation', name: 'Code Formatters & Validators' },
  'javascript-formatter': { id: 'code-formatting-validation', name: 'Code Formatters & Validators' },
  'css-formatter': { id: 'code-formatting-validation', name: 'Code Formatters & Validators' },
  'html-formatter': { id: 'code-formatting-validation', name: 'Code Formatters & Validators' },
  'xml-formatter-validator': { id: 'code-formatting-validation', name: 'Code Formatters & Validators' },
  'yaml-formatter-validator': { id: 'code-formatting-validation', name: 'Code Formatters & Validators' },
  'sql-formatter': { id: 'code-formatting-validation', name: 'Code Formatters & Validators' },
  'sql-query-validator': { id: 'code-formatting-validation', name: 'Code Formatters & Validators' },
  'json-schema-validator': { id: 'code-formatting-validation', name: 'Code Formatters & Validators' },
  'env-config-validator': { id: 'code-formatting-validation', name: 'Code Formatters & Validators' },

  // Data Converters & Markdown (8)
  'markdown-editor-previewer': { id: 'data-converters', name: 'Data Converters & Markdown' },
  'json-to-xml': { id: 'data-converters', name: 'Data Converters & Markdown' },
  'xml-to-json': { id: 'data-converters', name: 'Data Converters & Markdown' },
  'json-to-csv': { id: 'data-converters', name: 'Data Converters & Markdown' },
  'csv-to-json': { id: 'data-converters', name: 'Data Converters & Markdown' },
  'yaml-json-converter': { id: 'data-converters', name: 'Data Converters & Markdown' },
  'typescript-interface-generator': { id: 'data-converters', name: 'Data Converters & Markdown' },
  'json-path-tester': { id: 'data-converters', name: 'Data Converters & Markdown' },

  // Web, CSS & Minifiers (10)
  'html-editor-viewer': { id: 'web-css-tools', name: 'Web, CSS & Minifiers' },
  'javascript-minifier': { id: 'web-css-tools', name: 'Web, CSS & Minifiers' },
  'css-minifier': { id: 'web-css-tools', name: 'Web, CSS & Minifiers' },
  'html-minifier': { id: 'web-css-tools', name: 'Web, CSS & Minifiers' },
  'flexbox-playground': { id: 'web-css-tools', name: 'Web, CSS & Minifiers' },
  'css-grid-generator': { id: 'web-css-tools', name: 'Web, CSS & Minifiers' },
  'box-shadow-generator': { id: 'web-css-tools', name: 'Web, CSS & Minifiers' },
  'border-radius-generator': { id: 'web-css-tools', name: 'Web, CSS & Minifiers' },
  'css-specificity-calculator': { id: 'web-css-tools', name: 'Web, CSS & Minifiers' },
  'html-entity-encoder-decoder': { id: 'web-css-tools', name: 'Web, CSS & Minifiers' },

  // Sandboxes, Regex & Utilities (6)
  'javascript-playground': { id: 'developer-utilities', name: 'Sandboxes, Regex & Utilities' },
  'regex-tester': { id: 'developer-utilities', name: 'Sandboxes, Regex & Utilities' },
  'regex-generator': { id: 'developer-utilities', name: 'Sandboxes, Regex & Utilities' },
  'cron-expression-parser': { id: 'developer-utilities', name: 'Sandboxes, Regex & Utilities' },
  'diff-checker': { id: 'developer-utilities', name: 'Sandboxes, Regex & Utilities' },
  'js-ast-complexity-analyzer': { id: 'developer-utilities', name: 'Sandboxes, Regex & Utilities' },

  // API & GraphQL Tools (3)
  'graphql-query-tester': { id: 'api-requests', name: 'API & GraphQL Tools' },
  'api-response-formatter': { id: 'api-requests', name: 'API & GraphQL Tools' },
  'curl-command-converter': { id: 'api-requests', name: 'API & GraphQL Tools' },

  // Package Management (3)
  'npm-package-review': { id: 'package-management', name: 'Package Management' },
  'npm-dependency-analyzer': { id: 'package-management', name: 'Package Management' },
  'package-json-validator': { id: 'package-management', name: 'Package Management' },

  // ===== 7. TEXT TOOLS (35 across 6 subcategories) =====
  // Text Conversion (7)
  'convert-case': { id: 'text-conversion', name: 'Text Conversion' },
  'number-to-words': { id: 'text-conversion', name: 'Text Conversion' },
  'morse-code-translator': { id: 'text-conversion', name: 'Text Conversion' },
  'nato-phonetic-converter': { id: 'text-conversion', name: 'Text Conversion' },
  'slug-url-generator': { id: 'text-conversion', name: 'Text Conversion' },
  'ascii-unicode-converter': { id: 'text-conversion', name: 'Text Conversion' },
  'vietnamese-diacritics-remover': { id: 'text-conversion', name: 'Text Conversion' },

  // Text Cleaning (5)
  'remove-duplicate-lines': { id: 'text-cleaning', name: 'Text Cleaning' },
  'remove-extra-spaces': { id: 'text-cleaning', name: 'Text Cleaning' },
  'remove-line-breaks': { id: 'text-cleaning', name: 'Text Cleaning' },
  'remove-special-characters': { id: 'text-cleaning', name: 'Text Cleaning' },
  'text-trimmer': { id: 'text-cleaning', name: 'Text Cleaning' },

  // Text Editing (6)
  'sort-text-lines': { id: 'text-editing', name: 'Text Editing' },
  'reverse-text': { id: 'text-editing', name: 'Text Editing' },
  'reverse-words': { id: 'text-editing', name: 'Text Editing' },
  'text-repeater': { id: 'text-editing', name: 'Text Editing' },
  'find-and-replace': { id: 'text-editing', name: 'Text Editing' },
  'list-prefix-suffix-tool': { id: 'text-editing', name: 'Text Editing' },

  // Text Analysis (8)
  'word-counter': { id: 'text-analysis', name: 'Text Analysis' },
  'character-frequency-counter': { id: 'text-analysis', name: 'Text Analysis' },
  'keyword-density-checker': { id: 'text-analysis', name: 'Text Analysis' },
  'reading-time-calculator': { id: 'text-analysis', name: 'Text Analysis' },
  'text-statistics-analyzer': { id: 'text-analysis', name: 'Text Analysis' },
  'sentence-counter': { id: 'text-analysis', name: 'Text Analysis' },
  'paragraph-counter': { id: 'text-analysis', name: 'Text Analysis' },
  'readability-score-checker': { id: 'text-analysis', name: 'Text Analysis' },

  // Writing Assistant (6)
  'text-summarizer': { id: 'writing-assistant', name: 'Writing Assistant' },
  'paragraph-generator': { id: 'writing-assistant', name: 'Writing Assistant' },
  'sentence-rewriter': { id: 'writing-assistant', name: 'Writing Assistant' },
  'text-expander': { id: 'writing-assistant', name: 'Writing Assistant' },
  'text-simplifier': { id: 'writing-assistant', name: 'Writing Assistant' },
  'grammar-punctuation-checker': { id: 'writing-assistant', name: 'Writing Assistant' },

  // Text Utilities (3)
  'lorem-ipsum-generator': { id: 'text-utilities', name: 'Text Utilities' },
  'unicode-inspector': { id: 'text-utilities', name: 'Text Utilities' },
  'text-to-table-formatter': { id: 'text-utilities', name: 'Text Utilities' },

  // ===== 8. FINANCE TOOLS (10) =====
  'compound-interest-calculator': { id: 'financial-calculators', name: 'Financial Calculators' },
  'random-stock-picker': { id: 'random-stock-selection', name: 'Random Stock Selection' },
  'monkey-stock-picker': { id: 'random-stock-selection', name: 'Random Stock Selection' },
  'random-crypto-picker': { id: 'cryptocurrency-utilities', name: 'Cryptocurrency Utilities' },
  'create-invoice': { id: 'invoices-e-invoices', name: 'Invoices & E-Invoices' },
  'create-invoice-visually': { id: 'invoices-e-invoices', name: 'Invoices & E-Invoices' },
  'create-electronic-invoice': { id: 'invoices-e-invoices', name: 'Invoices & E-Invoices' },
  'pdf-invoice-to-einvoice': { id: 'invoices-e-invoices', name: 'Invoices & E-Invoices' },
  'xml-einvoice-to-pdf': { id: 'invoices-e-invoices', name: 'Invoices & E-Invoices' },
  'validate-einvoice': { id: 'invoices-e-invoices', name: 'Invoices & E-Invoices' },

  // ===== 9. UNIT CONVERTERS (10) =====
  'length-converter': { id: 'length-area', name: 'Length & Area' },
  'area-converter': { id: 'length-area', name: 'Length & Area' },
  'mass-converter': { id: 'mass-volume', name: 'Mass & Volume' },
  'volume-converter': { id: 'mass-volume', name: 'Mass & Volume' },
  'temperature-converter': { id: 'temperature', name: 'Temperature' },
  'time-converter': { id: 'time-angle', name: 'Time & Angle' },
  'angle-converter': { id: 'time-angle', name: 'Time & Angle' },
  'speed-converter': { id: 'speed-voltage', name: 'Speed & Voltage' },
  'voltage-converter': { id: 'speed-voltage', name: 'Speed & Voltage' },
  'digital-converter': { id: 'digital-storage', name: 'Digital Storage' },

  // ===== 10. DATE & TIME TOOLS (5) =====
  'world-clock': { id: 'world-time', name: 'World Time' },
  'unix-timestamp-now': { id: 'timestamp', name: 'Timestamp' },
  'how-many-days-to-date': { id: 'date-difference', name: 'Date Difference' },
  'days-to-next-christmas': { id: 'date-difference', name: 'Date Difference' },
  'age-calculator': { id: 'age-birthday', name: 'Age & Birthday' },

  // ===== 11. BARCODE & QR TOOLS (2) =====
  'barcode-generator': { id: 'barcode-generator', name: 'Barcode Generator' },
  'qr-code-generator': { id: 'qr-code-generator', name: 'QR Code Generator' },

  // ===== 12. COLOR TOOLS (25 across 6 subcategories) =====
  // Color Conversion (8)
  'rgb-to-hex': { id: 'color-conversion', name: 'Color Conversion' },
  'hex-to-rgb': { id: 'color-conversion', name: 'Color Conversion' },
  'hex-to-hsl': { id: 'color-conversion', name: 'Color Conversion' },
  'rgb-to-hsl': { id: 'color-conversion', name: 'Color Conversion' },
  'hsl-to-rgb': { id: 'color-conversion', name: 'Color Conversion' },
  'cmyk-to-rgb': { id: 'color-conversion', name: 'Color Conversion' },
  'rgb-to-cmyk': { id: 'color-conversion', name: 'Color Conversion' },
  'color-format-converter': { id: 'color-conversion', name: 'Color Conversion' },

  // Color Selection (3)
  'color-picker': { id: 'color-selection', name: 'Color Selection' },
  'color-name-finder': { id: 'color-selection', name: 'Color Selection' },
  'random-color-generator': { id: 'color-selection', name: 'Color Selection' },

  // Palette & Extraction (3)
  'color-palette-generator': { id: 'palette-extraction', name: 'Palette & Extraction' },
  'image-color-extractor': { id: 'palette-extraction', name: 'Palette & Extraction' },
  'website-color-extractor': { id: 'palette-extraction', name: 'Palette & Extraction' },

  // Gradients & Shades (4)
  'gradient-generator': { id: 'gradients-shades', name: 'Gradients & Shades' },
  'css-gradient-generator': { id: 'gradients-shades', name: 'Gradients & Shades' },
  'color-shades-generator': { id: 'gradients-shades', name: 'Gradients & Shades' },
  'color-tint-shade-generator': { id: 'gradients-shades', name: 'Gradients & Shades' },

  // Color Harmony (4)
  'complementary-color-generator': { id: 'color-harmony', name: 'Color Harmony' },
  'analogous-color-generator': { id: 'color-harmony', name: 'Color Harmony' },
  'triadic-color-generator': { id: 'color-harmony', name: 'Color Harmony' },
  'color-harmony-generator': { id: 'color-harmony', name: 'Color Harmony' },

  // Accessibility & Contrast (3)
  'contrast-checker': { id: 'accessibility-contrast', name: 'Accessibility & Contrast' },
  'wcag-color-contrast-checker': { id: 'accessibility-contrast', name: 'Accessibility & Contrast' },
  'color-blindness-simulator': { id: 'accessibility-contrast', name: 'Accessibility & Contrast' },

  // ===== 13. AMAZON KDP TOOLS (29 across 6 subcategories) =====
  // KDP Calculators (5)
  'amazon-kdp-royalty-calculator': { id: 'kdp-calculators', name: 'KDP Calculators' },
  'kdp-trim-size-calculator': { id: 'kdp-calculators', name: 'KDP Calculators' },
  'kdp-margin-bleed-calculator': { id: 'kdp-calculators', name: 'KDP Calculators' },
  'kdp-cover-size-calculator': { id: 'kdp-calculators', name: 'KDP Calculators' },
  'kdp-spine-width-calculator': { id: 'kdp-calculators', name: 'KDP Calculators' },

  // Book Design & Formatting (7)
  'kdp-cover-template-generator': { id: 'book-design-formatting', name: 'Book Design & Formatting' },
  'kdp-interior-pdf-builder': { id: 'book-design-formatting', name: 'Book Design & Formatting' },
  'kdp-pdf-preflight-checker': { id: 'book-design-formatting', name: 'Book Design & Formatting' },
  'kdp-image-dpi-checker': { id: 'book-design-formatting', name: 'Book Design & Formatting' },
  'kdp-pdf-page-numbering': { id: 'book-design-formatting', name: 'Book Design & Formatting' },
  'kdp-pdf-merge-split': { id: 'book-design-formatting', name: 'Book Design & Formatting' },
  'kdp-book-previewer': { id: 'book-design-formatting', name: 'Book Design & Formatting' },

  // Low Content Books (3)
  'kdp-lined-paper-generator': { id: 'low-content-books', name: 'Low Content Books' },
  'kdp-dot-grid-generator': { id: 'low-content-books', name: 'Low Content Books' },
  'kdp-planner-journal-generator': { id: 'low-content-books', name: 'Low Content Books' },

  // Coloring Book Creation (3)
  'mandala-creator': { id: 'coloring-book-creation', name: 'Coloring Book Creation' },
  'kdp-coloring-page-creator': { id: 'coloring-book-creation', name: 'Coloring Book Creation' },
  'kdp-coloring-book-interior-builder': { id: 'coloring-book-creation', name: 'Coloring Book Creation' },

  // Puzzle Book Creation (6)
  'picture-dot-to-dot': { id: 'puzzle-book-creation', name: 'Puzzle Book Creation' },
  'kdp-word-search-generator': { id: 'puzzle-book-creation', name: 'Puzzle Book Creation' },
  'kdp-sudoku-generator': { id: 'puzzle-book-creation', name: 'Puzzle Book Creation' },
  'maze-generator': { id: 'puzzle-book-creation', name: 'Puzzle Book Creation' },
  'crossword-puzzle-generator': { id: 'puzzle-book-creation', name: 'Puzzle Book Creation' },
  'activity-book-generator': { id: 'puzzle-book-creation', name: 'Puzzle Book Creation' },

  // Publishing & SEO (5)
  'kdp-book-cover-designer': { id: 'publishing-seo', name: 'Publishing & SEO' },
  'kdp-metadata-generator': { id: 'publishing-seo', name: 'Publishing & SEO' },
  'kdp-book-description-formatter': { id: 'publishing-seo', name: 'Publishing & SEO' },
  'kdp-keyword-organizer': { id: 'publishing-seo', name: 'Publishing & SEO' },
  'kdp-publishing-checklist': { id: 'publishing-seo', name: 'Publishing & SEO' },

  // ===== 14. PUZZLES & GAMES (32 across 8 subcategories) =====
  // Random Games (5)
  'random-word-clue-generator': { id: 'random-games', name: 'Random Games' },
  'flip-coin': { id: 'random-games', name: 'Random Games' },
  'roll-dice': { id: 'random-games', name: 'Random Games' },
  'random-team-generator': { id: 'random-games', name: 'Random Games' },
  'random-name-picker': { id: 'random-games', name: 'Random Games' },

  // Word Puzzles (5)
  'word-tile-puzzle': { id: 'word-puzzles', name: 'Word Puzzles' },
  'anagram-generator': { id: 'word-puzzles', name: 'Word Puzzles' },
  'word-scramble-generator': { id: 'word-puzzles', name: 'Word Puzzles' },
  'cryptogram-puzzle-generator': { id: 'word-puzzles', name: 'Word Puzzles' },
  'hangman-game': { id: 'word-puzzles', name: 'Word Puzzles' },

  // Sudoku & Number Puzzles (4)
  'sudoku-generator': { id: 'sudoku-number-puzzles', name: 'Sudoku & Number Puzzles' },
  'math-puzzle-generator': { id: 'sudoku-number-puzzles', name: 'Sudoku & Number Puzzles' },
  'number-sequence-puzzle': { id: 'sudoku-number-puzzles', name: 'Sudoku & Number Puzzles' },
  'game-2048': { id: 'sudoku-number-puzzles', name: 'Sudoku & Number Puzzles' },

  // Logic Puzzles (7)
  'nonogram-generator': { id: 'logic-puzzles', name: 'Logic Puzzles' },
  'kakuro-generator': { id: 'logic-puzzles', name: 'Logic Puzzles' },
  'kenken-generator': { id: 'logic-puzzles', name: 'Logic Puzzles' },
  'futoshiki-generator': { id: 'logic-puzzles', name: 'Logic Puzzles' },
  'hidato-generator': { id: 'logic-puzzles', name: 'Logic Puzzles' },
  'slitherlink-generator': { id: 'logic-puzzles', name: 'Logic Puzzles' },
  'hashi-puzzle-generator': { id: 'logic-puzzles', name: 'Logic Puzzles' },

  // Visual Puzzles (2)
  'jigsaw-puzzle-maker': { id: 'visual-puzzles', name: 'Visual Puzzles' },
  'spot-the-difference-creator': { id: 'visual-puzzles', name: 'Visual Puzzles' },

  // Board Games (3)
  'tic-tac-toe': { id: 'board-games', name: 'Board Games' },
  'connect-four': { id: 'board-games', name: 'Board Games' },
  'checkers-game': { id: 'board-games', name: 'Board Games' },

  // Educational Games (2)
  'trivia-quiz-maker': { id: 'educational-games', name: 'Educational Games' },
  'matching-pairs-memory-game': { id: 'educational-games', name: 'Educational Games' },

  // Puzzle Book Generators (4)
  'word-search-generator': { id: 'puzzle-book-generators', name: 'Puzzle Book Generators' },
  'crossword-generator': { id: 'puzzle-book-generators', name: 'Puzzle Book Generators' },
  'maze-puzzle-generator': { id: 'puzzle-book-generators', name: 'Puzzle Book Generators' },
  'bingo-card-generator': { id: 'puzzle-book-generators', name: 'Puzzle Book Generators' },

  // ===== 15. NETWORK TOOLS (40) =====
  // IP Address Tools (6)
  'what-is-my-ip': { id: 'ip-address-tools', name: 'IP Address Tools' },
  'ip-lookup': { id: 'ip-address-tools', name: 'IP Address Tools' },
  'ipv4-to-ipv6-converter': { id: 'ip-address-tools', name: 'IP Address Tools' },
  'ip-calculator': { id: 'ip-address-tools', name: 'IP Address Tools' },
  'subnet-calculator': { id: 'ip-address-tools', name: 'IP Address Tools' },
  'mac-address-lookup': { id: 'ip-address-tools', name: 'IP Address Tools' },

  // DNS & Domain Tools (9)
  'dns-lookup': { id: 'dns-domain-tools', name: 'DNS & Domain Tools' },
  'dns-propagation-checker': { id: 'dns-domain-tools', name: 'DNS & Domain Tools' },
  'reverse-dns-lookup': { id: 'dns-domain-tools', name: 'DNS & Domain Tools' },
  'mx-lookup': { id: 'dns-domain-tools', name: 'DNS & Domain Tools' },
  'spf-lookup': { id: 'dns-domain-tools', name: 'DNS & Domain Tools' },
  'dkim-lookup': { id: 'dns-domain-tools', name: 'DNS & Domain Tools' },
  'dmarc-lookup': { id: 'dns-domain-tools', name: 'DNS & Domain Tools' },
  'whois-lookup': { id: 'dns-domain-tools', name: 'DNS & Domain Tools' },
  'domain-age-checker': { id: 'dns-domain-tools', name: 'DNS & Domain Tools' },

  // Network Diagnostics (9)
  'ping-test': { id: 'network-diagnostics', name: 'Network Diagnostics' },
  'traceroute': { id: 'network-diagnostics', name: 'Network Diagnostics' },
  'dns-speed-test': { id: 'network-diagnostics', name: 'Network Diagnostics' },
  'port-checker': { id: 'network-diagnostics', name: 'Network Diagnostics' },
  'open-port-scanner': { id: 'network-diagnostics', name: 'Network Diagnostics' },
  'network-speed-test': { id: 'network-diagnostics', name: 'Network Diagnostics' },
  'ipv6-compatibility-test': { id: 'network-diagnostics', name: 'Network Diagnostics' },
  'website-uptime-checker': { id: 'network-diagnostics', name: 'Network Diagnostics' },
  'website-response-time': { id: 'network-diagnostics', name: 'Network Diagnostics' },

  // SSL & Security Tools (8)
  'ssl-checker': { id: 'ssl-security-tools', name: 'SSL & Security Tools' },
  'ssl-certificate-decoder': { id: 'ssl-security-tools', name: 'SSL & Security Tools' },
  'http-headers-checker': { id: 'ssl-security-tools', name: 'SSL & Security Tools' },
  'ip-blacklist-checker': { id: 'ssl-security-tools', name: 'SSL & Security Tools' },
  'proxy-checker': { id: 'ssl-security-tools', name: 'SSL & Security Tools' },
  'vpn-leak-test': { id: 'ssl-security-tools', name: 'SSL & Security Tools' },
  'webrtc-leak-test': { id: 'ssl-security-tools', name: 'SSL & Security Tools' },
  'cors-checker': { id: 'ssl-security-tools', name: 'SSL & Security Tools' },

  // HTTP & API Tools (5)
  'http-status-checker': { id: 'http-api-tools', name: 'HTTP & API Tools' },
  'http-request-tester': { id: 'http-api-tools', name: 'HTTP & API Tools' },
  'rest-api-tester': { id: 'http-api-tools', name: 'HTTP & API Tools' },
  'websocket-tester': { id: 'http-api-tools', name: 'HTTP & API Tools' },
  'redirect-checker': { id: 'http-api-tools', name: 'HTTP & API Tools' },

  // URL & Browser Tools (3)
  'url-parser': { id: 'url-browser-tools', name: 'URL & Browser Tools' },
  'url-encoder-decoder': { id: 'url-browser-tools', name: 'URL & Browser Tools' },
  'user-agent-parser': { id: 'url-browser-tools', name: 'URL & Browser Tools' },
};

const EXTERNAL_API_SLUGS = new Set([
  'what-is-my-ip',
  'npm-package-review',
  'graphql-query-tester',
  'npm-dependency-analyzer',
  'paragraph-generator',
  'sentence-rewriter',
  'text-expander',
  'text-simplifier',
]);

/**
 * Curated priority order so the most widely used tools surface first on Home & Category pages.
 */
const PRIORITY_ORDER: string[] = [
  // PDF Tools top picks
  'merge-pdf',
  'split-pdf',
  'compress-pdf',
  'edit-pdf',
  'sign-pdf',
  'pdf-to-images',
  'pdf-to-word',
  'pdf-to-excel',
  'pdf-to-powerpoint',
  'protect-pdf',
  'unlock-pdf',
  'pdf-converter',
  // Convert to PDF top picks
  'convert-to-pdf',
  'word-to-pdf',
  'excel-to-pdf',
  'powerpoint-to-pdf',
  'images-to-pdf',
  'jpg-to-pdf',
  'png-to-pdf',
  'heic-to-pdf',
  // Image top picks
  'compress-images',
  'png-to-jpg',
  'jpg-to-png',
  'heic-to-jpg',
  'webp-to-jpg',
  'pixelate-image-effect',
  // Unit converter top picks
  'length-converter',
  'temperature-converter',
  'mass-converter',
  'area-converter',
  'volume-converter',
  'digital-converter',
  // Network Tools top picks
  'what-is-my-ip',
  'ip-lookup',
  'dns-lookup',
  'ssl-checker',
  'ping-test',
  'subnet-calculator',
  'http-headers-checker',
  'whois-lookup',
  'url-parser',
  'rest-api-tester',
  // Security Tools top picks
  'password-generator',
  'passphrase-generator',
  'bcrypt-hash-generator',
  'totp-generator',
  'sha256-generator',
  'aes-encryption',
  'jwt-decoder',
  'jwt-inspector',
  'security-headers-checker',
  'sri-hash-generator',
  // Amazon KDP Studio top picks
  'amazon-kdp-royalty-calculator',
  'kdp-cover-size-calculator',
  'kdp-interior-pdf-builder',
  'kdp-pdf-preflight-checker',
  'kdp-book-cover-designer',
  'kdp-coloring-book-interior-builder',
  'activity-book-generator',
  'kdp-publishing-checklist',
  // Puzzles & Games Studio top picks
  'sudoku-generator',
  'crossword-generator',
  'word-search-generator',
  'maze-puzzle-generator',
  'game-2048',
  'tic-tac-toe',
  'connect-four',
  'checkers-game',
  'bingo-card-generator',
  'trivia-quiz-maker',
  // Color Tools Studio top picks
  'color-picker',
  'color-format-converter',
  'color-palette-generator',
  'image-color-extractor',
  'website-color-extractor',
  'wcag-color-contrast-checker',
  'contrast-checker',
  'css-gradient-generator',
  'color-harmony-generator',
  'color-blindness-simulator',
  // Programming Tools Studio top picks
  'json-formatter',
  'javascript-formatter',
  'regex-tester',
  'diff-checker',
  'javascript-playground',
  'markdown-editor-previewer',
  'sql-formatter',
  'yaml-formatter-validator',
  'graphql-query-tester',
  'npm-package-review',
  // Text Tools Studio top picks
  'convert-case',
  'word-counter',
  'remove-duplicate-lines',
  'find-and-replace',
  'text-summarizer',
  'grammar-punctuation-checker',
  'keyword-density-checker',
  'number-to-words',
  'unicode-inspector',
  'lorem-ipsum-generator',
];

const RELATED_TOOL_SLUGS: Record<string, string[]> = {
  'merge-pdf': ['split-pdf', 'assemble-pdf', 'compress-pdf', 'rearrange-pdf-pages'],
  'split-pdf': ['merge-pdf', 'extract-pdf-pages', 'remove-pdf-pages', 'halve-pdf-pages'],
  'compress-pdf': ['web-optimize-pdf', 'pdf-to-grayscale', 'merge-pdf', 'repair-pdf'],
  'edit-pdf': ['annotate-pdf', 'sign-pdf', 'add-watermark', 'fill-out-pdf'],
  'sign-pdf': ['edit-pdf', 'verify-pdf-signatures', 'protect-pdf', 'flatten-pdf'],
  'protect-pdf': ['unlock-pdf', 'redact-pdf', 'remove-pdf-metadata', 'password-generator'],
  'unlock-pdf': ['protect-pdf', 'remove-pdf-metadata', 'pdf-info', 'view-as-pdf'],
  'word-to-pdf': ['pdf-to-word', 'convert-to-pdf', 'excel-to-pdf', 'powerpoint-to-pdf'],
  'pdf-to-word': ['word-to-pdf', 'pdf-to-text', 'pdf-to-rtf', 'pdf-converter'],
  'excel-to-pdf': ['pdf-to-excel', 'word-to-pdf', 'powerpoint-to-pdf', 'convert-to-pdf'],
  'pdf-to-excel': ['excel-to-pdf', 'pdf-to-ods', 'pdf-to-word', 'pdf-converter'],
  'powerpoint-to-pdf': ['pdf-to-powerpoint', 'word-to-pdf', 'excel-to-pdf', 'convert-to-pdf'],
  'pdf-to-powerpoint': ['powerpoint-to-pdf', 'pdf-to-odp', 'pdf-to-images', 'pdf-converter'],
  'images-to-pdf': ['jpg-to-pdf', 'png-to-pdf', 'heic-to-pdf', 'pdf-to-images'],
  'pdf-to-images': ['pdf-to-jpg', 'pdf-to-png', 'extract-pdf-images', 'images-to-pdf'],
  'pdf-to-jpg': ['pdf-to-png', 'pdf-to-images', 'jpg-to-pdf', 'compress-images'],
  'qr-code-generator': ['barcode-generator', 'color-picker', 'create-card'],
  'barcode-generator': ['qr-code-generator', 'amazon-kdp-royalty-calculator', 'create-card'],
  'password-generator': ['passphrase-generator', 'password-strength-checker', 'random-string-generator', 'protect-pdf'],
  'password-strength-checker': ['password-generator', 'passphrase-generator', 'bcrypt-hash-generator', 'password-hash-generator'],
  'passphrase-generator': ['password-generator', 'password-strength-checker', 'pin-generator'],
  'bcrypt-hash-generator': ['bcrypt-hash-checker', 'password-hash-generator', 'password-strength-checker'],
  'bcrypt-hash-checker': ['bcrypt-hash-generator', 'password-hash-generator'],
  'totp-generator': ['totp-qr-generator', 'password-generator', 'random-string-generator'],
  'totp-qr-generator': ['totp-generator', 'qr-code-generator'],
  'sha256-generator': ['sha384-generator', 'sha512-generator', 'sha256-file-hash', 'hash-checker', 'hmac-generator'],
  'sha256-file-hash': ['sha256-generator', 'hash-checker', 'sri-hash-generator'],
  'hmac-generator': ['sha256-generator', 'jwt-encoder', 'hash-checker'],
  'encode-base64': ['decode-base64', 'base64url-encoder', 'hex-encoder-decoder'],
  'decode-base64': ['encode-base64', 'base64url-decoder', 'hex-encoder-decoder'],
  'base64url-encoder': ['base64url-decoder', 'encode-base64', 'jwt-encoder'],
  'base64url-decoder': ['base64url-encoder', 'decode-base64', 'jwt-decoder'],
  'aes-encryption': ['aes-decryption', 'rsa-key-generator', 'password-generator'],
  'aes-decryption': ['aes-encryption', 'hash-checker'],
  'rsa-key-generator': ['rsa-encrypt-decrypt', 'public-key-inspector', 'pem-decoder'],
  'rsa-encrypt-decrypt': ['rsa-key-generator', 'aes-encryption', 'public-key-inspector'],
  'jwt-encoder': ['jwt-decoder', 'jwt-inspector', 'hmac-generator', 'base64url-encoder'],
  'jwt-decoder': ['jwt-inspector', 'jwt-encoder', 'base64url-decoder'],
  'jwt-inspector': ['jwt-decoder', 'jwt-encoder', 'security-headers-checker'],
  'security-headers-checker': ['http-headers-checker', 'csp-generator', 'csp-evaluator', 'sri-hash-generator'],
  'csp-generator': ['csp-evaluator', 'security-headers-checker', 'sri-hash-generator'],
  'csp-evaluator': ['csp-generator', 'security-headers-checker'],
  'pii-data-masker': ['email-masker', 'redact-pdf'],
  'email-masker': ['pii-data-masker'],
  'guid-generator': ['uuid-validator', 'ulid-generator', 'random-string-generator'],
  'uuid-validator': ['guid-generator', 'ulid-generator'],
  'ulid-generator': ['guid-generator', 'uuid-validator'],
  'pem-decoder': ['public-key-inspector', 'ssl-certificate-decoder', 'ssl-checker'],
  'public-key-inspector': ['pem-decoder', 'rsa-key-generator', 'ssl-certificate-decoder'],
  'create-invoice': ['create-invoice-visually', 'create-electronic-invoice', 'validate-einvoice'],
  'create-electronic-invoice': ['xml-einvoice-to-pdf', 'pdf-invoice-to-einvoice', 'validate-einvoice'],
  'what-is-my-ip': ['ip-lookup', 'vpn-leak-test', 'webrtc-leak-test', 'proxy-checker'],
  'ip-lookup': ['what-is-my-ip', 'reverse-dns-lookup', 'ip-blacklist-checker', 'whois-lookup'],
  'subnet-calculator': ['ip-calculator', 'ipv4-to-ipv6-converter', 'ip-lookup'],
  'dns-lookup': ['dns-propagation-checker', 'dns-speed-test', 'mx-lookup', 'whois-lookup'],
  'spf-lookup': ['dkim-lookup', 'dmarc-lookup', 'mx-lookup', 'dns-lookup'],
  'dkim-lookup': ['spf-lookup', 'dmarc-lookup', 'mx-lookup', 'dns-lookup'],
  'dmarc-lookup': ['spf-lookup', 'dkim-lookup', 'mx-lookup', 'dns-lookup'],
  'whois-lookup': ['domain-age-checker', 'dns-lookup', 'ssl-checker'],
  'ping-test': ['traceroute', 'port-checker', 'website-response-time', 'website-uptime-checker'],
  'port-checker': ['open-port-scanner', 'ping-test', 'ssl-checker'],
  'ssl-checker': ['ssl-certificate-decoder', 'pem-decoder', 'http-headers-checker', 'redirect-checker'],
  'ssl-certificate-decoder': ['pem-decoder', 'public-key-inspector', 'ssl-checker'],
  'http-headers-checker': ['security-headers-checker', 'cors-checker', 'http-status-checker', 'ssl-checker'],
  'http-request-tester': ['rest-api-tester', 'http-status-checker', 'cors-checker', 'websocket-tester'],
  'rest-api-tester': ['http-request-tester', 'cors-checker', 'json-formatter', 'websocket-tester'],
  'url-parser': ['url-encoder-decoder', 'redirect-checker', 'http-status-checker'],
  // KDP Ecosystem Cross-Workflow Related Links
  'mandala-creator': ['kdp-coloring-book-interior-builder', 'kdp-coloring-page-creator', 'kdp-pdf-preflight-checker'],
  'kdp-coloring-page-creator': ['kdp-coloring-book-interior-builder', 'mandala-creator', 'kdp-image-dpi-checker'],
  'kdp-coloring-book-interior-builder': ['mandala-creator', 'kdp-coloring-page-creator', 'kdp-pdf-preflight-checker', 'kdp-book-previewer'],
  'picture-dot-to-dot': ['activity-book-generator', 'kdp-coloring-page-creator', 'kdp-pdf-preflight-checker'],
  'kdp-word-search-generator': ['activity-book-generator', 'crossword-puzzle-generator', 'kdp-pdf-preflight-checker'],
  'kdp-sudoku-generator': ['activity-book-generator', 'maze-generator', 'kdp-pdf-preflight-checker'],
  'maze-generator': ['activity-book-generator', 'kdp-sudoku-generator', 'kdp-pdf-preflight-checker'],
  'crossword-puzzle-generator': ['activity-book-generator', 'kdp-word-search-generator', 'kdp-pdf-preflight-checker'],
  'activity-book-generator': ['picture-dot-to-dot', 'kdp-word-search-generator', 'kdp-sudoku-generator', 'kdp-pdf-preflight-checker'],
  'kdp-lined-paper-generator': ['kdp-interior-pdf-builder', 'kdp-dot-grid-generator', 'kdp-planner-journal-generator'],
  'kdp-dot-grid-generator': ['kdp-interior-pdf-builder', 'kdp-lined-paper-generator', 'kdp-planner-journal-generator'],
  'kdp-planner-journal-generator': ['kdp-interior-pdf-builder', 'kdp-lined-paper-generator', 'kdp-dot-grid-generator'],
  'kdp-trim-size-calculator': ['kdp-margin-bleed-calculator', 'kdp-interior-pdf-builder', 'kdp-cover-size-calculator'],
  'kdp-margin-bleed-calculator': ['kdp-trim-size-calculator', 'kdp-interior-pdf-builder', 'kdp-pdf-preflight-checker'],
  'kdp-spine-width-calculator': ['kdp-cover-size-calculator', 'kdp-cover-template-generator', 'kdp-book-cover-designer'],
  'kdp-cover-size-calculator': ['kdp-cover-template-generator', 'kdp-spine-width-calculator', 'kdp-book-cover-designer'],
  'kdp-cover-template-generator': ['kdp-book-cover-designer', 'kdp-cover-size-calculator', 'kdp-book-previewer'],
  'kdp-book-cover-designer': ['kdp-book-previewer', 'kdp-cover-template-generator', 'kdp-publishing-checklist'],
  'kdp-interior-pdf-builder': ['kdp-pdf-preflight-checker', 'kdp-pdf-page-numbering', 'kdp-book-previewer'],
  'kdp-pdf-preflight-checker': ['kdp-publishing-checklist', 'kdp-book-previewer', 'kdp-interior-pdf-builder'],
  'amazon-kdp-royalty-calculator': ['kdp-publishing-checklist', 'kdp-metadata-generator', 'kdp-cover-size-calculator'],
  'kdp-publishing-checklist': ['kdp-pdf-preflight-checker', 'kdp-book-cover-designer', 'amazon-kdp-royalty-calculator', 'kdp-metadata-generator'],
  // Puzzles & Games Studio Related Links
  'crossword-generator': ['word-search-generator', 'cryptogram-puzzle-generator', 'anagram-generator', 'kdp-interior-pdf-builder'],
  'anagram-generator': ['word-scramble-generator', 'word-tile-puzzle', 'crossword-generator'],
  'word-scramble-generator': ['word-tile-puzzle', 'anagram-generator', 'cryptogram-puzzle-generator'],
  'cryptogram-puzzle-generator': ['crossword-generator', 'word-scramble-generator', 'hangman-game'],
  'hangman-game': ['word-scramble-generator', 'random-word-clue-generator', 'trivia-quiz-maker'],
  'maze-puzzle-generator': ['hidato-generator', 'slitherlink-generator', 'kdp-interior-pdf-builder'],
  'kakuro-generator': ['kenken-generator', 'sudoku-generator', 'futoshiki-generator'],
  'kenken-generator': ['kakuro-generator', 'futoshiki-generator', 'math-puzzle-generator'],
  'futoshiki-generator': ['kenken-generator', 'sudoku-generator', 'kakuro-generator'],
  'hidato-generator': ['slitherlink-generator', 'hashi-puzzle-generator', 'maze-puzzle-generator'],
  'slitherlink-generator': ['hashi-puzzle-generator', 'hidato-generator', 'nonogram-generator'],
  'hashi-puzzle-generator': ['slitherlink-generator', 'hidato-generator', 'nonogram-generator'],
  'math-puzzle-generator': ['number-sequence-puzzle', 'kenken-generator', 'kakuro-generator'],
  'number-sequence-puzzle': ['math-puzzle-generator', 'game-2048', 'sudoku-generator'],
  'game-2048': ['number-sequence-puzzle', 'tic-tac-toe', 'connect-four'],
  'jigsaw-puzzle-maker': ['spot-the-difference-creator', 'matching-pairs-memory-game'],
  'spot-the-difference-creator': ['jigsaw-puzzle-maker', 'matching-pairs-memory-game'],
  'tic-tac-toe': ['connect-four', 'checkers-game', 'game-2048'],
  'connect-four': ['tic-tac-toe', 'checkers-game', 'game-2048'],
  'checkers-game': ['connect-four', 'tic-tac-toe'],
  'bingo-card-generator': ['random-name-picker', 'random-team-generator', 'kdp-interior-pdf-builder'],
  'random-team-generator': ['random-name-picker', 'bingo-card-generator', 'trivia-quiz-maker'],
  'random-name-picker': ['random-team-generator', 'bingo-card-generator', 'flip-coin', 'roll-dice'],
  'trivia-quiz-maker': ['hangman-game', 'random-team-generator', 'matching-pairs-memory-game'],
  'matching-pairs-memory-game': ['jigsaw-puzzle-maker', 'spot-the-difference-creator', 'trivia-quiz-maker'],
  // Color Tools Suite Related Links
  'color-picker': ['color-format-converter', 'color-palette-generator', 'color-name-finder', 'wcag-color-contrast-checker'],
  'rgb-to-hex': ['hex-to-rgb', 'color-format-converter', 'rgb-to-hsl', 'rgb-to-cmyk'],
  'hex-to-rgb': ['rgb-to-hex', 'hex-to-hsl', 'color-format-converter', 'color-name-finder'],
  'hex-to-hsl': ['hex-to-rgb', 'rgb-to-hsl', 'hsl-to-rgb', 'color-format-converter'],
  'rgb-to-hsl': ['hsl-to-rgb', 'hex-to-hsl', 'rgb-to-hex', 'color-format-converter'],
  'hsl-to-rgb': ['rgb-to-hsl', 'hex-to-hsl', 'rgb-to-hex', 'color-format-converter'],
  'cmyk-to-rgb': ['rgb-to-cmyk', 'color-format-converter', 'color-picker'],
  'rgb-to-cmyk': ['cmyk-to-rgb', 'color-format-converter', 'rgb-to-hex'],
  'color-format-converter': ['color-picker', 'hex-to-rgb', 'rgb-to-cmyk', 'wcag-color-contrast-checker'],
  'color-palette-generator': ['color-harmony-generator', 'image-color-extractor', 'color-shades-generator', 'wcag-color-contrast-checker'],
  'image-color-extractor': ['color-palette-generator', 'website-color-extractor', 'color-blindness-simulator'],
  'website-color-extractor': ['image-color-extractor', 'color-palette-generator', 'wcag-color-contrast-checker'],
  'gradient-generator': ['css-gradient-generator', 'color-shades-generator', 'color-palette-generator'],
  'css-gradient-generator': ['gradient-generator', 'color-shades-generator', 'color-format-converter'],
  'color-shades-generator': ['color-tint-shade-generator', 'color-palette-generator', 'gradient-generator'],
  'color-tint-shade-generator': ['color-shades-generator', 'color-palette-generator', 'contrast-checker'],
  'complementary-color-generator': ['color-harmony-generator', 'analogous-color-generator', 'triadic-color-generator', 'contrast-checker'],
  'analogous-color-generator': ['color-harmony-generator', 'complementary-color-generator', 'triadic-color-generator'],
  'triadic-color-generator': ['color-harmony-generator', 'complementary-color-generator', 'analogous-color-generator'],
  'color-harmony-generator': ['color-palette-generator', 'complementary-color-generator', 'analogous-color-generator', 'triadic-color-generator'],
  'contrast-checker': ['wcag-color-contrast-checker', 'color-blindness-simulator', 'color-picker'],
  'wcag-color-contrast-checker': ['contrast-checker', 'color-blindness-simulator', 'color-palette-generator'],
  'color-blindness-simulator': ['wcag-color-contrast-checker', 'contrast-checker', 'image-color-extractor'],
  'color-name-finder': ['color-picker', 'color-format-converter', 'random-color-generator'],
  'random-color-generator': ['color-palette-generator', 'color-name-finder', 'color-harmony-generator'],
  // Programming Tools Suite Related Links (includes canonical cross-category links)
  'json-formatter': ['json-schema-validator', 'json-path-tester', 'yaml-json-converter', 'typescript-interface-generator'],
  'javascript-formatter': ['javascript-minifier', 'javascript-playground', 'js-ast-complexity-analyzer', 'diff-checker'],
  'css-formatter': ['css-minifier', 'css-specificity-calculator', 'css-gradient-generator', 'flexbox-playground'],
  'html-formatter': ['html-minifier', 'html-editor-viewer', 'html-entity-encoder-decoder', 'xml-formatter-validator'],
  'xml-formatter-validator': ['xml-to-json', 'json-to-xml', 'html-formatter'],
  'yaml-formatter-validator': ['yaml-json-converter', 'json-formatter', 'env-config-validator'],
  'sql-formatter': ['sql-query-validator', 'json-to-csv', 'diff-checker'],
  'sql-query-validator': ['sql-formatter', 'json-schema-validator'],
  'json-schema-validator': ['json-formatter', 'typescript-interface-generator', 'json-path-tester'],
  'env-config-validator': ['yaml-formatter-validator', 'diff-checker', 'guid-generator'],
  'markdown-editor-previewer': ['html-editor-viewer', 'markdown-to-pdf', 'lorem-ipsum-generator'],
  'json-to-xml': ['xml-to-json', 'xml-formatter-validator', 'json-formatter'],
  'xml-to-json': ['json-to-xml', 'xml-formatter-validator', 'json-formatter'],
  'json-to-csv': ['csv-to-json', 'json-formatter', 'json-path-tester'],
  'csv-to-json': ['json-to-csv', 'json-formatter', 'typescript-interface-generator'],
  'yaml-json-converter': ['yaml-formatter-validator', 'json-formatter', 'env-config-validator'],
  'typescript-interface-generator': ['json-schema-validator', 'json-formatter', 'csv-to-json'],
  'json-path-tester': ['json-formatter', 'json-schema-validator', 'api-response-formatter'],
  'html-editor-viewer': ['html-formatter', 'html-minifier', 'markdown-editor-previewer', 'css-gradient-generator'],
  'javascript-minifier': ['javascript-formatter', 'css-minifier', 'html-minifier'],
  'css-minifier': ['css-formatter', 'javascript-minifier', 'css-specificity-calculator'],
  'html-minifier': ['html-formatter', 'html-editor-viewer', 'css-minifier'],
  'flexbox-playground': ['css-grid-generator', 'box-shadow-generator', 'css-gradient-generator'],
  'css-grid-generator': ['flexbox-playground', 'border-radius-generator', 'css-formatter'],
  'box-shadow-generator': ['border-radius-generator', 'css-gradient-generator', 'flexbox-playground'],
  'border-radius-generator': ['box-shadow-generator', 'css-grid-generator', 'css-gradient-generator'],
  'css-specificity-calculator': ['css-formatter', 'css-minifier', 'flexbox-playground'],
  'html-entity-encoder-decoder': ['html-formatter', 'url-encoder-decoder', 'encode-base64'],
  'javascript-playground': ['javascript-formatter', 'js-ast-complexity-analyzer', 'regex-tester'],
  'regex-tester': ['regex-generator', 'diff-checker', 'javascript-playground'],
  'regex-generator': ['regex-tester', 'cron-expression-parser'],
  'cron-expression-parser': ['unix-timestamp-now', 'regex-generator'],
  'diff-checker': ['json-formatter', 'env-config-validator', 'javascript-formatter'],
  'js-ast-complexity-analyzer': ['javascript-formatter', 'javascript-playground', 'package-json-validator'],
  'graphql-query-tester': ['rest-api-tester', 'api-response-formatter', 'curl-command-converter', 'jwt-decoder'],
  'api-response-formatter': ['json-formatter', 'json-path-tester', 'rest-api-tester', 'jwt-decoder'],
  'curl-command-converter': ['rest-api-tester', 'graphql-query-tester', 'url-parser', 'url-encoder-decoder'],
  'npm-package-review': ['npm-dependency-analyzer', 'package-json-validator', 'js-ast-complexity-analyzer'],
  'npm-dependency-analyzer': ['npm-package-review', 'package-json-validator'],
  'package-json-validator': ['npm-dependency-analyzer', 'npm-package-review', 'json-formatter'],
  // Text Tools Studio Related Links (includes canonical cross-category links)
  'convert-case': ['slug-url-generator', 'vietnamese-diacritics-remover', 'word-counter', 'find-and-replace'],
  'number-to-words': ['convert-case', 'word-counter', 'create-invoice'],
  'lorem-ipsum-generator': ['word-counter', 'paragraph-generator', 'markdown-editor-previewer'],
  'word-counter': ['text-statistics-analyzer', 'reading-time-calculator', 'keyword-density-checker', 'readability-score-checker'],
  'remove-duplicate-lines': ['sort-text-lines', 'text-trimmer', 'remove-extra-spaces', 'diff-checker'],
  'remove-extra-spaces': ['remove-line-breaks', 'text-trimmer', 'remove-duplicate-lines'],
  'remove-line-breaks': ['remove-extra-spaces', 'text-trimmer', 'paragraph-counter'],
  'remove-special-characters': ['vietnamese-diacritics-remover', 'slug-url-generator', 'text-trimmer'],
  'text-trimmer': ['remove-extra-spaces', 'remove-duplicate-lines', 'list-prefix-suffix-tool'],
  'sort-text-lines': ['remove-duplicate-lines', 'list-prefix-suffix-tool', 'diff-checker'],
  'reverse-text': ['reverse-words', 'unicode-inspector', 'rot13-encoder-decoder'],
  'reverse-words': ['reverse-text', 'sort-text-lines', 'convert-case'],
  'text-repeater': ['list-prefix-suffix-tool', 'lorem-ipsum-generator', 'text-expander'],
  'find-and-replace': ['diff-checker', 'regex-tester', 'remove-extra-spaces', 'convert-case'],
  'list-prefix-suffix-tool': ['sort-text-lines', 'text-to-table-formatter', 'remove-duplicate-lines'],
  'character-frequency-counter': ['text-statistics-analyzer', 'keyword-density-checker', 'unicode-inspector'],
  'keyword-density-checker': ['word-counter', 'text-statistics-analyzer', 'readability-score-checker'],
  'reading-time-calculator': ['word-counter', 'text-statistics-analyzer', 'sentence-counter'],
  'text-statistics-analyzer': ['word-counter', 'readability-score-checker', 'character-frequency-counter', 'keyword-density-checker'],
  'sentence-counter': ['paragraph-counter', 'readability-score-checker', 'text-statistics-analyzer'],
  'paragraph-counter': ['sentence-counter', 'text-statistics-analyzer', 'remove-line-breaks'],
  'readability-score-checker': ['text-simplifier', 'text-statistics-analyzer', 'sentence-counter'],
  'morse-code-translator': ['nato-phonetic-converter', 'binary-encoder-decoder', 'hex-encoder-decoder'],
  'nato-phonetic-converter': ['morse-code-translator', 'rot13-encoder-decoder', 'convert-case'],
  'unicode-inspector': ['ascii-unicode-converter', 'vietnamese-diacritics-remover', 'binary-encoder-decoder', 'hex-encoder-decoder'],
  'slug-url-generator': ['vietnamese-diacritics-remover', 'convert-case', 'url-encoder-decoder'],
  'ascii-unicode-converter': ['unicode-inspector', 'html-entity-encoder-decoder', 'hex-encoder-decoder'],
  'vietnamese-diacritics-remover': ['slug-url-generator', 'convert-case', 'unicode-inspector'],
  'text-summarizer': ['text-simplifier', 'keyword-density-checker', 'reading-time-calculator'],
  'paragraph-generator': ['text-expander', 'sentence-rewriter', 'lorem-ipsum-generator'],
  'sentence-rewriter': ['grammar-punctuation-checker', 'text-simplifier', 'text-expander'],
  'text-expander': ['paragraph-generator', 'sentence-rewriter', 'text-summarizer'],
  'text-simplifier': ['readability-score-checker', 'text-summarizer', 'sentence-rewriter'],
  'grammar-punctuation-checker': ['sentence-rewriter', 'readability-score-checker', 'diff-checker'],
  'text-to-table-formatter': ['csv-to-json', 'json-to-csv', 'list-prefix-suffix-tool'],
};

function inferOutputFormats(tool: ToolDefinition): string[] {
  if (tool.outputFormats && tool.outputFormats.length > 0) return tool.outputFormats;
  const s = tool.slug;
  if (tool.category === 'convert-to-pdf' || s.endsWith('-to-pdf') || s === 'create-pdf' || s === 'write-pdf') return ['PDF'];
  if (s === 'pdf-to-word') return ['DOCX'];
  if (s === 'pdf-to-powerpoint') return ['PPTX'];
  if (s === 'pdf-to-excel') return ['XLSX'];
  if (s === 'pdf-to-jpg' || s === 'png-to-jpg' || s === 'heic-to-jpg' || s === 'webp-to-jpg' || s === 'svg-to-jpg') return ['JPG'];
  if (s === 'pdf-to-png' || s === 'jpg-to-png' || s === 'heic-to-png' || s === 'webp-to-png' || s === 'svg-to-png') return ['PNG'];
  if (s === 'pdf-to-images') return ['PNG', 'JPG', 'ZIP'];
  if (s === 'pdf-to-svg') return ['SVG'];
  if (s === 'pdf-to-tiff') return ['TIFF'];
  if (s === 'pdf-to-odt') return ['ODT'];
  if (s === 'pdf-to-ods') return ['ODS'];
  if (s === 'pdf-to-odp') return ['ODP'];
  if (s === 'pdf-to-text' || s === 'copy-from-pdf') return ['TXT'];
  if (s === 'pdf-to-rtf') return ['RTF'];
  if (s === 'pdf-to-epub') return ['EPUB'];
  if (s === 'pdf-to-html') return ['HTML'];
  if (s === 'pdf-to-markdown') return ['MD'];
  if (s === 'create-electronic-invoice' || s === 'pdf-invoice-to-einvoice') return ['XML'];
  if (s === 'protect-pdf') return ['PDF.ENC'];
  if (s === 'barcode-generator' || s === 'qr-code-generator' || s === 'mandala-creator' || s === 'picture-dot-to-dot') return ['PNG', 'SVG'];
  if (s === 'compress-images') return ['JPG', 'PNG', 'WEBP'];
  if (s === 'pixelate-image-effect') return ['PNG', 'JPG'];
  if (tool.category === 'puzzles-games' && s.includes('generator')) return ['PDF', 'PNG'];
  if (tool.category === 'pdf-tools' && !s.includes('info') && !s.includes('view') && !s.includes('search') && !s.includes('check') && !s.includes('verify') && !s.includes('compare')) return ['PDF'];
  return [];
}

function inferProcessingType(tool: ToolDefinition): ProcessingType {
  if (tool.processingType) return tool.processingType;
  return EXTERNAL_API_SLUGS.has(tool.slug) ? 'external-api' : 'client-side';
}

export function buildToolRegistry(rawTools: ToolDefinition[]): ToolRegistryEntry[] {
  const idBySlug = new Map(rawTools.map((t) => [t.slug, t.id]));
  const priorityIndex = new Map(PRIORITY_ORDER.map((s, idx) => [s, idx]));

  const entries: ToolRegistryEntry[] = rawTools.map((tool, index) => {
    const sub = SUBCATEGORY_BY_SLUG[tool.slug] || {
      id: (tool.subcategory || 'general').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
      name: tool.subcategory || 'General',
    };
    const explicitRelated = (RELATED_TOOL_SLUGS[tool.slug] || [])
      .map((slug) => idBySlug.get(slug))
      .filter((id): id is number => typeof id === 'number');

    const orderRank = priorityIndex.has(tool.slug)
      ? priorityIndex.get(tool.slug)!
      : 1000 + index;

    return {
      ...tool,
      categoryId: tool.category,
      subcategory: sub.name,
      subcategoryId: sub.id,
      route: `/tool/${tool.slug}`,
      processingType: inferProcessingType(tool),
      outputFormats: inferOutputFormats(tool),
      displayOrder: tool.displayOrder ?? orderRank,
      relatedToolIds: tool.relatedToolIds ?? explicitRelated,
    };
  });

  // Sort deterministically by displayOrder within global view, preserving id uniqueness
  entries.sort((a, b) => a.displayOrder - b.displayOrder || a.id - b.id);
  return entries;
}

export function buildSubcategories(entries: ToolRegistryEntry[]): ToolSubcategory[] {
  const map = new Map<string, ToolSubcategory>();
  for (const t of entries) {
    const key = `${t.categoryId}::${t.subcategoryId}`;
    const existing = map.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      map.set(key, {
        id: t.subcategoryId,
        name: t.subcategory,
        categoryId: t.categoryId,
        count: 1,
      });
    }
  }
  return Array.from(map.values());
}

export function getSubcategoriesForCategory(
  subcategories: ToolSubcategory[],
  categoryId: CategoryId
): ToolSubcategory[] {
  return subcategories.filter((s) => s.categoryId === categoryId);
}
