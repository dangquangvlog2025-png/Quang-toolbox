# QUANG TOOLBOX – Security Tools Expansion Report

## 1. Executive Summary
- **Category Expanded**: `security-tools` (**7 → 43 tools**, **+36 new tools** added incrementally with zero deletions or breaking changes).
- **Platform Total**: **207 → 243 canonical tools** across 15 categories (**243/243** unique IDs, slugs, Lucide icons, and verified lazy loaders).
- **Execution Model**: **100% client-side** for all 36 new tools (native Web Crypto API `crypto.subtle` / `crypto.getRandomValues`, `bcryptjs`, and existing `qrcode` package). Zero secrets, passwords, keys, certificates, files, or JWT tokens are uploaded to any server or stored in `localStorage`.
- **Verification**: **14/14** automated cryptographic & validation test suites passed (NIST SHA-256/384/512, RFC 4231 HMAC, RFC 6238 TOTP, AES-256-GCM, RSA-OAEP, Bcrypt, PBKDF2, JWT, Vietnamese Unicode codecs, UUID/ULID, SRI, CSP, Security Headers, PII/Email masking, PEM/Public Key inspection).

## 2. Preserved Existing Tools (7, IDs 1–7)
All 7 original Security Tools remain untouched in routing, IDs, slugs, and functionality (with security warning refinements on MD5 & SHA-1):
1. `password-generator` (ID 1) — preserved (uses Web Crypto randomness).
2. `guid-generator` (ID 2) — preserved (uses `crypto.randomUUID()` / `crypto.getRandomValues()`).
3. `password-strength-checker` (ID 3) — preserved (local analysis + privacy note).
4. `md5-generator` (ID 4) — preserved + **added MD5 deprecation warning** (never use for passwords/security) & TXT download button.
5. `sha1-generator` (ID 5) — preserved + **clarified SHA-1 password-hashing warning** & TXT download button.
6. `encode-base64` (ID 6) — preserved (UTF-8 & Vietnamese safe).
7. `decode-base64` (ID 7) — preserved (UTF-8 fatal decode).

## 3. New Security Tools Added (36, IDs 219–254)
Organized into **8 Level-2 subcategories** in `src/data/registry.ts`:

### A. Password & Authentication (8 new + 2 existing = 10)
| ID | Tool Name | Slug | Implementation |
| --- | --- | --- | --- |
| 219 | Passphrase Generator | `passphrase-generator` | Rejection-sampled Web Crypto Diceware-style generator |
| 220 | Random String Generator | `random-string-generator` | CSPRNG strings, custom charsets, ambiguous exclusion, TXT export |
| 221 | PIN Generator | `pin-generator` | CSPRNG numeric PINs, unique digits & sequence avoidance |
| 222 | Password Hash Generator | `password-hash-generator` | Web Crypto PBKDF2-HMAC-SHA-256 / SHA-512 with random salt |
| 223 | Bcrypt Hash Generator | `bcrypt-hash-generator` | Local `bcryptjs` ($2a$/$2b$) with configurable cost 4–12 |
| 224 | Bcrypt Hash Checker | `bcrypt-hash-checker` | Offline `bcryptjs.compare` + detected cost factor |
| 225 | TOTP Generator | `totp-generator` | RFC 6238 live code generator (SHA-1/256/512, 6–8 digits, custom step) |
| 226 | TOTP QR Generator | `totp-qr-generator` | `otpauth://` provisioning URI + QR PNG/SVG export (reuses `qrcode`) |

### B. Cryptographic Hashing (6 new + 2 existing = 8)
| ID | Tool Name | Slug | Implementation |
| --- | --- | --- | --- |
| 227 | SHA-256 Generator | `sha256-generator` | Web Crypto SHA-256 text digest + copy/TXT download |
| 228 | SHA-384 Generator | `sha384-generator` | Web Crypto SHA-384 text digest + copy/TXT download |
| 229 | SHA-512 Generator | `sha512-generator` | Web Crypto SHA-512 text digest + copy/TXT download |
| 230 | SHA-256 File Hash | `sha256-file-hash` | Local file checksum (SHA-256/384/512, up to 200 MB) + expected verify |
| 231 | Hash Checker | `hash-checker` | Constant-time-style comparison + algorithm length detection |
| 232 | HMAC Generator | `hmac-generator` | Web Crypto HMAC-SHA-1/256/384/512 (hex or Base64) |

### C. Encoding & Decoding (5 new + 2 existing = 7)
| ID | Tool Name | Slug | Implementation |
| --- | --- | --- | --- |
| 233 | Base64 URL Encoder | `base64url-encoder` | RFC 4648 §5 unpadded URL-safe Base64 (UTF-8 safe) |
| 234 | Base64 URL Decoder | `base64url-decoder` | Strict Base64URL validator & UTF-8 decoder |
| 235 | Hex Encoder / Decoder | `hex-encoder-decoder` | UTF-8 ↔ Hex with uppercase, spacing, `0x` stripping |
| 236 | Binary Encoder / Decoder | `binary-encoder-decoder` | UTF-8 ↔ 8-bit binary with validation |
| 237 | ROT13 Encoder / Decoder | `rot13-encoder-decoder` | ROT1–ROT25 letter shift (explicit "not encryption" warning) |

### D. Encryption & JWT (6 new)
| ID | Tool Name | Slug | Implementation |
| --- | --- | --- | --- |
| 238 | AES Encryption | `aes-encryption` | Authenticated AES-256-GCM + PBKDF2-SHA-256, unique random salt & IV |
| 239 | AES Decryption | `aes-decryption` | Authenticated decryption rejecting wrong key or tampered payload |
| 240 | RSA Key Generator | `rsa-key-generator` | Web Crypto RSA-OAEP SHA-256 (2048/3072/4096-bit) SPKI/PKCS#8 PEM |
| 241 | RSA Encryption / Decryption | `rsa-encrypt-decrypt` | RSA-OAEP SHA-256 with clear payload-size guidance |
| 242 | JWT Encoder | `jwt-encoder` | Local Web Crypto HS256/HS384/HS512 signing |
| 243 | JWT Decoder | `jwt-decoder` | Offline header/payload/exp decoding + optional local HS* verification |

### E. Security Analysis (5 new)
| ID | Tool Name | Slug | Implementation |
| --- | --- | --- | --- |
| 244 | JWT Inspector | `jwt-inspector` | Flags `alg:none`, expiry, long lifetimes, sensitive payload keys, missing `iss`/`aud` |
| 245 | Security Headers Checker | `security-headers-checker` | Offline raw response header auditor (CSP, HSTS, XFO, nosniff, Referrer, Permissions, COOP) with cross-link to live `http-headers-checker` |
| 246 | CSP Generator | `csp-generator` | Interactive CSP header & meta tag builder |
| 247 | CSP Evaluator | `csp-evaluator` | Flags `unsafe-inline`, `unsafe-eval`, wildcards, `data:`, missing directives |
| 248 | SRI Hash Generator | `sri-hash-generator` | Text & file SHA-256/384/512 `integrity="..."` attributes + script/link tags |

### F. Data Protection (2 new)
| ID | Tool Name | Slug | Implementation |
| --- | --- | --- | --- |
| 249 | PII Data Masker | `pii-data-masker` | Redacts emails, phones, cards, SSN/CCCD-like IDs, IPv4, and custom regex rules |
| 250 | Email Masker | `email-masker` | Bulk email masking with configurable prefix/suffix/char/domain toggle |

### G. Tokens & Identifiers (2 new + 1 existing = 3)
| ID | Tool Name | Slug | Implementation |
| --- | --- | --- | --- |
| 251 | UUID Validator | `uuid-validator` | Bulk RFC 4122 / RFC 9562 validation, canonical normalization, version/variant |
| 252 | ULID Generator | `ulid-generator` | Crockford Base32 bulk generator, monotonic ordering, timestamp decoder |

### H. Certificates & Keys (2 new)
| ID | Tool Name | Slug | Implementation |
| --- | --- | --- | --- |
| 253 | PEM Decoder | `pem-decoder` | Multi-block PEM ASN.1 parser (`CERTIFICATE`, `PUBLIC KEY`, `CSR`), redacts `PRIVATE KEY` blocks, cross-links to `ssl-certificate-decoder` |
| 254 | Public Key Inspector | `public-key-inspector` | SPKI/PKCS#1 algorithm, curve/modulus bits, exponent, SHA-256/SHA-1 fingerprints (rejects private keys) |

## 4. Overlap & Duplication Resolution
- **Standard Base64 (`encode-base64`/`decode-base64`) vs Base64URL (`base64url-encoder`/`base64url-decoder`)**: Distinct RFC 4648 §5 unpadded URL-safe tools with mutual cross-links.
- **Live URL `http-headers-checker` (Network Tools, ID 205) vs `security-headers-checker` (Security Tools, ID 245)**: The Network tool performs a live server-side HTTP fetch; the Security tool audits pasted raw headers **100% client-side** (safe for internal/staging apps) with a direct cross-link.
- **X.509 `ssl-certificate-decoder` (Network Tools, ID 204) vs `pem-decoder` (Security Tools, ID 253)**: `pem-decoder` handles multi-block PEM bundles including public keys, CSRs, and private-key redaction warnings, with a cross-link to the single-certificate X.509 decoder.

## 5. Files Created & Modified
- **Created**:
  - `src/utils/securityCrypto.ts`
  - `src/components/security/SecurityPrimitives.tsx`
  - `src/tools/security/PasswordAuthTools.tsx`
  - `src/tools/security/HashAndEncodingTools.tsx`
  - `src/tools/security/EncryptionAndJwtTools.tsx`
  - `src/tools/security/AnalysisAndProtectionTools.tsx`
  - `src/tools/security/IdentifiersAndCertsTools.tsx`
  - `src/data/securityTools.ts`
  - `SECURITY_TOOLS_IMPLEMENTATION_REPORT.md`
- **Modified**:
  - `src/tools/security/Md5Generator.tsx` (added deprecation warning + TXT download)
  - `src/tools/security/Sha1Generator.tsx` (clarified password-hashing warning + TXT download)
  - `src/data/tools.ts` (included `SECURITY_TOOLS`)
  - `src/data/categories.ts` (updated `security-tools` description)
  - `src/data/registry.ts` (mapped all 43 tools into 8 subcategories + priority & related links)
  - `package.json` / `package-lock.json` (added `bcryptjs` and `@types/bcryptjs`)

## 6. Security & Privacy Verification
- Zero `Math.random()` calls in security modules (all randomness uses `crypto.getRandomValues` with rejection sampling).
- Zero `dangerouslySetInnerHTML`, `innerHTML`, `document.write`, `window.open`, `eval(`, `child_process`, or `localStorage` usage across `src/tools/security/`, `src/utils/securityCrypto.ts`, and `src/components/security/`.
- Private keys are withheld from display in `PEM Decoder` and rejected in `Public Key Inspector`.
- Explicit warnings distinguish hashing vs encryption, encoding vs encryption, unverified JWT decoding vs signature verification, and deprecated MD5/SHA-1 algorithms.

## 7. Known Browser Limitations
- Web Crypto API requires a secure context (`https://` or `localhost`).
- Bcrypt at higher cost factors (12+) runs on the browser CPU and may take a second or more.
- RSA-OAEP SHA-256 directly encrypts short messages only (190 bytes for 2048-bit, 446 bytes for 4096-bit).
- Client-side file hashing is capped at 200 MB (50 MB for SRI) to avoid exhausting browser memory.
- Automated CSP, header, JWT, and PII checks provide practical guidance and do not constitute formal security certification.
