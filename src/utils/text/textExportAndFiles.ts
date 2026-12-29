/**
 * Text File Import Validation & Safe Export Helpers
 */

export const ALLOWED_TEXT_EXTENSIONS = ['.txt', '.md', '.csv', '.log'];
export const MAX_TEXT_FILE_BYTES = 2 * 1024 * 1024; // 2 MB

export interface LoadedTextFile {
  name: string;
  size: number;
  text: string;
  lineEnding: 'CRLF' | 'LF' | 'None';
}

export function detectLineEnding(text: string): 'CRLF' | 'LF' | 'None' {
  if (text.includes('\r\n')) return 'CRLF';
  if (text.includes('\n')) return 'LF';
  return 'None';
}

export function validateTextBuffer(bytes: Uint8Array, filename: string): {
  valid: boolean;
  error?: string;
  text?: string;
} {
  const lower = filename.toLowerCase();
  const hasAllowedExt = ALLOWED_TEXT_EXTENSIONS.some((ext) => lower.endsWith(ext));
  if (!hasAllowedExt) {
    return {
      valid: false,
      error: `Unsupported file type. Allowed extensions: ${ALLOWED_TEXT_EXTENSIONS.join(', ')}.`,
    };
  }
  if (bytes.byteLength > MAX_TEXT_FILE_BYTES) {
    return {
      valid: false,
      error: 'File exceeds the 2 MB size limit for safe browser text processing.',
    };
  }
  // Detect null bytes or binary signatures
  const sampleLen = Math.min(bytes.byteLength, 8192);
  let controlCount = 0;
  for (let i = 0; i < sampleLen; i++) {
    const b = bytes[i];
    if (b === 0) {
      return {
        valid: false,
        error: 'Binary file detected (contains null bytes). Only UTF-8 plain text files are supported.',
      };
    }
    if (b < 32 && b !== 9 && b !== 10 && b !== 13) {
      controlCount++;
    }
  }
  if (sampleLen > 0 && controlCount / sampleLen > 0.1) {
    return {
      valid: false,
      error: 'File appears to contain binary data rather than UTF-8 text.',
    };
  }

  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return { valid: true, text };
  } catch {
    return {
      valid: false,
      error: 'File is not valid UTF-8 text. Please save it with UTF-8 encoding.',
    };
  }
}

export async function readAndValidateTextFile(file: File): Promise<LoadedTextFile> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const checked = validateTextBuffer(buf, file.name);
  if (!checked.valid || checked.text === undefined) {
    throw new Error(checked.error || 'Unable to read text file.');
  }
  return {
    name: file.name,
    size: file.size,
    text: checked.text,
    lineEnding: detectLineEnding(checked.text),
  };
}

export function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function rowsToCsv(headers: string[], rows: (string | number)[][]): string {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const bodyLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  return [headerLine, ...bodyLines].join('\n');
}
