import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeftRight, CheckCircle2, Upload, XCircle } from 'lucide-react';
import {
  base64UrlDecodeText,
  base64UrlEncodeText,
  binaryDecodeText,
  binaryEncodeText,
  bytesToHex,
  detectHashAlgorithm,
  hashBytes,
  hashText,
  hexDecodeText,
  hexEncodeText,
  hmacText,
  rotN,
  timingSafeEqualStrings,
  type DigestAlgorithm,
} from '../../utils/securityCrypto';
import {
  SecActions,
  SecError,
  SecKvTable,
  SecPrivacyNote,
  SecWarning,
  secInputClass,
  secLabelClass,
  secMonoTextareaClass,
} from '../../components/security/SecurityPrimitives';

// Shared helper for SHA-256 / SHA-384 / SHA-512
function ShaHashTool({
  algorithm,
  bits,
  filename,
  note,
}: {
  algorithm: 'SHA-256' | 'SHA-384' | 'SHA-512';
  bits: number;
  filename: string;
  note: string;
}) {
  const [input, setInput] = useState('');
  const [uppercase, setUppercase] = useState(false);
  const [hash, setHash] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    if (!input) {
      setHash('');
      setError('');
      return;
    }
    hashText(input, algorithm, uppercase)
      .then((h) => { if (active) { setHash(h); setError(''); } })
      .catch((e) => { if (active) setError(e instanceof Error ? e.message : 'Hashing failed.'); });
    return () => { active = false; };
  }, [input, algorithm, uppercase]);

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <label htmlFor={`hash-${algorithm}`} className={secLabelClass}>Input text (UTF-8 &amp; Vietnamese supported)</label>
        <textarea
          id={`hash-${algorithm}`}
          rows={5}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={`Enter text to compute its ${algorithm} digest...`}
          className={secMonoTextareaClass}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
          <input type="checkbox" checked={uppercase} onChange={(e) => setUppercase(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
          Uppercase hex
        </label>
        <SecActions
          copyText={hash}
          copyLabel="Copy Hash"
          downloadFilename={filename}
          downloadContent={hash}
          onClear={() => { setInput(''); setHash(''); setError(''); }}
        />
      </div>

      <SecError message={error} />

      <div className="space-y-1.5">
        <span className={secLabelClass}>{algorithm} Digest ({bits}-bit)</span>
        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs sm:text-sm text-slate-900 dark:text-slate-100 break-all min-h-[54px] flex items-center select-all">
          {hash || <span className="text-slate-400">Your {algorithm} digest will appear here...</span>}
        </div>
      </div>

      <SecPrivacyNote>{note}</SecPrivacyNote>
    </div>
  );
}

// 16. SHA-256 Generator
export function Sha256GeneratorTool() {
  return (
    <ShaHashTool
      algorithm="SHA-256"
      bits={256}
      filename="sha256-hash.txt"
      note="Computed locally with Web Crypto API. Hashing is one-way (not encryption) — for password storage, use Bcrypt or PBKDF2 with salt."
    />
  );
}

// 17. SHA-384 Generator
export function Sha384GeneratorTool() {
  return (
    <ShaHashTool
      algorithm="SHA-384"
      bits={384}
      filename="sha384-hash.txt"
      note="Computed locally with Web Crypto API. SHA-384 is widely used for TLS certificates, SRI integrity tags, and JWT ES384/HS384."
    />
  );
}

// 18. SHA-512 Generator
export function Sha512GeneratorTool() {
  return (
    <ShaHashTool
      algorithm="SHA-512"
      bits={512}
      filename="sha512-hash.txt"
      note="Computed locally with Web Crypto API. For password storage, prefer a slow salted KDF (Bcrypt, PBKDF2, or Argon2) over raw SHA-512."
    />
  );
}

// 19. SHA-256 File Hash
export function Sha256FileHashTool() {
  const [algorithm, setAlgorithm] = useState<'SHA-256' | 'SHA-384' | 'SHA-512'>('SHA-256');
  const [fileInfo, setFileInfo] = useState<{ name: string; size: number; type: string; bytes: Uint8Array } | null>(null);
  const [uppercase, setUppercase] = useState(false);
  const [expected, setExpected] = useState('');
  const [hash, setHash] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!fileInfo) {
      setHash('');
      return;
    }
    let active = true;
    setLoading(true);
    hashBytes(fileInfo.bytes, algorithm)
      .then((digest) => { if (active) setHash(bytesToHex(digest, uppercase)); })
      .catch((e) => { if (active) setError(e instanceof Error ? e.message : 'Failed to hash file.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [fileInfo, algorithm, uppercase]);

  const handleFile = async (file: File | undefined) => {
    setError('');
    if (!file) return;
    if (file.size > 200 * 1024 * 1024) {
      setError('Files over 200 MB may exceed browser memory limits. Please choose a smaller file.');
      return;
    }
    try {
      const buf = await file.arrayBuffer();
      setFileInfo({ name: file.name, size: file.size, type: file.type || 'application/octet-stream', bytes: new Uint8Array(buf) });
    } catch {
      setError('Unable to read the selected file.');
    }
  };

  const matchStatus = useMemo(() => {
    const clean = expected.trim().toLowerCase();
    if (!clean || !hash) return null;
    return timingSafeEqualStrings(clean, hash.toLowerCase());
  }, [expected, hash]);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_200px] gap-4 items-end">
        <label className="flex flex-col items-center justify-center gap-2 px-4 py-7 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 hover:border-slate-500 dark:hover:border-blue-500 cursor-pointer transition-colors">
          <Upload className="w-6 h-6 text-slate-500" />
          <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
            {fileInfo ? fileInfo.name : 'Choose a local file to checksum'}
          </span>
          <span className="text-xs text-slate-500">Processed entirely in browser memory (max 200 MB)</span>
          <input type="file" className="sr-only" onChange={(e) => { void handleFile(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        <div className="space-y-2">
          <label htmlFor="fh-alg" className={secLabelClass}>Algorithm</label>
          <select id="fh-alg" value={algorithm} onChange={(e) => setAlgorithm(e.target.value as 'SHA-256' | 'SHA-384' | 'SHA-512')} className={secInputClass}>
            <option value="SHA-256">SHA-256</option>
            <option value="SHA-384">SHA-384</option>
            <option value="SHA-512">SHA-512</option>
          </select>
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <input type="checkbox" checked={uppercase} onChange={(e) => setUppercase(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
            Uppercase hex
          </label>
        </div>
      </div>

      <SecError message={error} />

      {fileInfo && (
        <div className="space-y-4">
          <SecKvTable
            rows={[
              { label: 'File Name', value: fileInfo.name },
              { label: 'Size', value: `${fileInfo.size.toLocaleString()} bytes`, mono: true },
              { label: `${algorithm} Checksum`, value: loading ? 'Computing...' : hash, mono: true },
            ]}
          />
          <SecActions
            copyText={hash}
            copyLabel="Copy Checksum"
            downloadFilename={`${fileInfo.name}.${algorithm.toLowerCase().replace('-', '')}.txt`}
            downloadContent={`${hash}  ${fileInfo.name}`}
            onClear={() => { setFileInfo(null); setHash(''); setExpected(''); setError(''); }}
          />
          <div className="space-y-1.5">
            <label htmlFor="fh-exp" className={secLabelClass}>Verify against expected checksum (optional)</label>
            <input id="fh-exp" type="text" value={expected} onChange={(e) => setExpected(e.target.value)} placeholder="Paste expected digest to verify file integrity..." className={`${secInputClass} font-mono`} />
          </div>
          {matchStatus !== null && (
            <div className={`flex items-center gap-2.5 p-3.5 rounded-lg border text-sm font-medium ${matchStatus ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200' : 'border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200'}`}>
              {matchStatus ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
              {matchStatus ? 'Checksum matches exactly.' : 'Checksum does NOT match!'}
            </div>
          )}
        </div>
      )}

      <SecPrivacyNote>
        Your file is read locally via FileReader/ArrayBuffer and hashed with Web Crypto API — zero bytes are uploaded.
      </SecPrivacyNote>
    </div>
  );
}

// 20. Hash Checker
export function HashCheckerTool() {
  const [hashA, setHashA] = useState('');
  const [hashB, setHashB] = useState('');
  const [ignoreCase, setIgnoreCase] = useState(true);

  const cleanA = hashA.trim();
  const cleanB = hashB.trim();
  const hasBoth = Boolean(cleanA && cleanB);
  const normA = ignoreCase ? cleanA.toLowerCase() : cleanA;
  const normB = ignoreCase ? cleanB.toLowerCase() : cleanB;
  const isMatch = hasBoth ? timingSafeEqualStrings(normA, normB) : false;

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="hc-a" className={secLabelClass}>Hash A (computed)</label>
          {cleanA && <span className="text-xs font-mono text-slate-500">{detectHashAlgorithm(cleanA)}</span>}
        </div>
        <textarea id="hc-a" rows={3} value={hashA} onChange={(e) => setHashA(e.target.value)} placeholder="Paste first hash or checksum..." className={secMonoTextareaClass} />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="hc-b" className={secLabelClass}>Hash B (expected)</label>
          {cleanB && <span className="text-xs font-mono text-slate-500">{detectHashAlgorithm(cleanB)}</span>}
        </div>
        <textarea id="hc-b" rows={3} value={hashB} onChange={(e) => setHashB(e.target.value)} placeholder="Paste second hash or checksum..." className={secMonoTextareaClass} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
          <input type="checkbox" checked={ignoreCase} onChange={(e) => setIgnoreCase(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
          Case-insensitive hex comparison
        </label>
        <SecActions onClear={() => { setHashA(''); setHashB(''); }} />
      </div>

      {hasBoth && (
        <div className={`flex items-start gap-3 p-4 rounded-xl border text-sm ${isMatch ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200' : 'border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200'}`}>
          {isMatch ? <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" /> : <XCircle className="w-5 h-5 shrink-0 mt-0.5" />}
          <div>
            <div className="font-semibold">{isMatch ? 'Hashes Match' : 'Hashes Do Not Match'}</div>
            <div className="text-xs opacity-85 mt-0.5 font-mono">
              Lengths: {cleanA.length} chars vs {cleanB.length} chars · Detected: {detectHashAlgorithm(cleanA)}
            </div>
          </div>
        </div>
      )}

      <SecPrivacyNote>
        Uses constant-time-style byte comparison locally in your browser. Nothing is stored or uploaded.
      </SecPrivacyNote>
    </div>
  );
}

// 21. HMAC Generator
export function HmacGeneratorTool() {
  const [message, setMessage] = useState('');
  const [secret, setSecret] = useState('');
  const [algorithm, setAlgorithm] = useState<DigestAlgorithm>('SHA-256');
  const [encoding, setEncoding] = useState<'hex' | 'base64'>('hex');
  const [uppercase, setUppercase] = useState(false);
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    if (!message && !secret) {
      setOutput('');
      setError('');
      return;
    }
    if (!secret) {
      setOutput('');
      setError('Enter a secret key to generate an HMAC signature.');
      return;
    }
    hmacText(message, secret, algorithm, encoding, uppercase)
      .then((res) => { if (active) { setOutput(res); setError(''); } })
      .catch((e) => { if (active) { setError(e instanceof Error ? e.message : 'HMAC failed.'); setOutput(''); } });
    return () => { active = false; };
  }, [message, secret, algorithm, encoding, uppercase]);

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <label htmlFor="hmac-msg" className={secLabelClass}>Message</label>
        <textarea id="hmac-msg" rows={4} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Enter payload or webhook body..." className={secMonoTextareaClass} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="hmac-key" className={secLabelClass}>Secret Key</label>
          <input id="hmac-key" type="text" value={secret} onChange={(e) => setSecret(e.target.value)} placeholder="Your shared HMAC secret..." autoComplete="off" className={`${secInputClass} font-mono`} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="hmac-alg" className={secLabelClass}>Algorithm</label>
          <select id="hmac-alg" value={algorithm} onChange={(e) => setAlgorithm(e.target.value as DigestAlgorithm)} className={secInputClass}>
            <option value="SHA-256">HMAC-SHA-256</option>
            <option value="SHA-384">HMAC-SHA-384</option>
            <option value="SHA-512">HMAC-SHA-512</option>
            <option value="SHA-1">HMAC-SHA-1 (legacy)</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="hmac-enc" className={secLabelClass}>Output Format</label>
          <select id="hmac-enc" value={encoding} onChange={(e) => setEncoding(e.target.value as 'hex' | 'base64')} className={secInputClass}>
            <option value="hex">Hex</option>
            <option value="base64">Base64</option>
          </select>
        </div>
      </div>

      {encoding === 'hex' && (
        <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
          <input type="checkbox" checked={uppercase} onChange={(e) => setUppercase(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
          Uppercase hex
        </label>
      )}

      <SecError message={error} />
      <SecActions
        copyText={output}
        copyLabel="Copy HMAC"
        downloadFilename={`hmac-${algorithm.toLowerCase()}.txt`}
        downloadContent={output}
        onClear={() => { setMessage(''); setSecret(''); setOutput(''); setError(''); }}
      />

      <div className="space-y-1.5">
        <span className={secLabelClass}>HMAC Signature</span>
        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs sm:text-sm break-all min-h-[54px] flex items-center select-all">
          {output || <span className="text-slate-400">Your HMAC signature will appear here...</span>}
        </div>
      </div>

      <SecPrivacyNote>
        Computed locally using Web Crypto HMAC. Secret keys are never logged, stored, or transmitted.
      </SecPrivacyNote>
    </div>
  );
}

// 22. Base64 URL Encoder
export function Base64UrlEncoderTool() {
  const [input, setInput] = useState('');
  const output = useMemo(() => (input ? base64UrlEncodeText(input) : ''), [input]);

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <label htmlFor="b64u-enc" className={secLabelClass}>Plain text (UTF-8 &amp; Vietnamese supported)</label>
        <textarea id="b64u-enc" rows={5} value={input} onChange={(e) => setInput(e.target.value)} placeholder="Enter text or JSON payload for JWT/OAuth/URL-safe Base64URL..." className={secMonoTextareaClass} />
      </div>

      <SecActions
        copyText={output}
        copyLabel="Copy Base64URL"
        downloadFilename="base64url-encoded.txt"
        downloadContent={output}
        onClear={() => setInput('')}
      />

      <div className="space-y-1.5">
        <span className={secLabelClass}>RFC 4648 §5 Base64URL Output (uses - and _, no padding =)</span>
        <textarea readOnly rows={5} value={output} className={secMonoTextareaClass} />
      </div>

      <SecPrivacyNote>
        Encoding is NOT encryption — anyone can decode Base64URL back to plain text. Need standard Base64 with padding?{' '}
        <Link to="/tool/encode-base64" className="underline font-medium text-slate-700 dark:text-slate-200">Open Base64 Encoder</Link>.
      </SecPrivacyNote>
    </div>
  );
}

// 23. Base64 URL Decoder
export function Base64UrlDecoderTool() {
  const [input, setInput] = useState('');
  const { result, error } = useMemo(() => {
    if (!input.trim()) return { result: '', error: '' };
    try {
      return { result: base64UrlDecodeText(input), error: '' };
    } catch (e) {
      return { result: '', error: e instanceof Error ? e.message : 'Invalid Base64URL string.' };
    }
  }, [input]);

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <label htmlFor="b64u-dec" className={secLabelClass}>Base64URL String</label>
        <textarea id="b64u-dec" rows={5} value={input} onChange={(e) => setInput(e.target.value)} placeholder="Paste Base64URL string (e.g. JWT segment)..." className={secMonoTextareaClass} />
      </div>

      <SecError message={error} />
      <SecActions
        copyText={result}
        copyLabel="Copy Decoded"
        downloadFilename="base64url-decoded.txt"
        downloadContent={result}
        onClear={() => setInput('')}
      />

      <div className="space-y-1.5">
        <span className={secLabelClass}>Decoded UTF-8 Text</span>
        <textarea readOnly rows={5} value={result} className={secMonoTextareaClass} />
      </div>

      <SecPrivacyNote>
        Decoded strictly in your browser with UTF-8 validation. Need standard Base64?{' '}
        <Link to="/tool/decode-base64" className="underline font-medium text-slate-700 dark:text-slate-200">Open Base64 Decoder</Link>.
      </SecPrivacyNote>
    </div>
  );
}

// 24. Hex Encoder / Decoder
export function HexCodecTool() {
  const [mode, setMode] = useState<'encode' | 'decode'>('encode');
  const [input, setInput] = useState('');
  const [uppercase, setUppercase] = useState(false);
  const [spaced, setSpaced] = useState(false);

  const { output, error } = useMemo(() => {
    if (!input) return { output: '', error: '' };
    try {
      return mode === 'encode'
        ? { output: hexEncodeText(input, { uppercase, separator: spaced ? ' ' : '' }), error: '' }
        : { output: hexDecodeText(input), error: '' };
    } catch (e) {
      return { output: '', error: e instanceof Error ? e.message : 'Conversion failed.' };
    }
  }, [input, mode, uppercase, spaced]);

  const swap = () => {
    setMode((m) => (m === 'encode' ? 'decode' : 'encode'));
    setInput(output);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          {(['encode', 'decode'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`px-4 py-1.5 text-xs font-medium rounded-md cursor-pointer ${mode === m ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}
            >
              {m === 'encode' ? 'Text → Hex' : 'Hex → Text'}
            </button>
          ))}
        </div>
        <button type="button" onClick={swap} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
          <ArrowLeftRight className="w-3.5 h-3.5" /> Swap
        </button>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="hex-in" className={secLabelClass}>{mode === 'encode' ? 'UTF-8 Input Text' : 'Hex String (spaces, colons, 0x allowed)'}</label>
        <textarea id="hex-in" rows={5} value={input} onChange={(e) => setInput(e.target.value)} className={secMonoTextareaClass} />
      </div>

      {mode === 'encode' && (
        <div className="flex flex-wrap gap-5">
          <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={uppercase} onChange={(e) => setUppercase(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
            Uppercase (A–F)
          </label>
          <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={spaced} onChange={(e) => setSpaced(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
            Space-separated bytes
          </label>
        </div>
      )}

      <SecError message={error} />
      <SecActions copyText={output} downloadFilename={`hex-${mode}.txt`} downloadContent={output} onClear={() => setInput('')} />

      <div className="space-y-1.5">
        <span className={secLabelClass}>{mode === 'encode' ? 'Hex Output' : 'Decoded UTF-8 Text'}</span>
        <textarea readOnly rows={5} value={output} className={secMonoTextareaClass} />
      </div>

      <SecPrivacyNote>Hexadecimal encoding is reversible representation, not encryption. UTF-8 and Vietnamese characters are fully supported.</SecPrivacyNote>
    </div>
  );
}

// 25. Binary Encoder / Decoder
export function BinaryCodecTool() {
  const [mode, setMode] = useState<'encode' | 'decode'>('encode');
  const [input, setInput] = useState('');
  const [spaced, setSpaced] = useState(true);

  const { output, error } = useMemo(() => {
    if (!input) return { output: '', error: '' };
    try {
      return mode === 'encode'
        ? { output: binaryEncodeText(input, spaced), error: '' }
        : { output: binaryDecodeText(input), error: '' };
    } catch (e) {
      return { output: '', error: e instanceof Error ? e.message : 'Conversion failed.' };
    }
  }, [input, mode, spaced]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          {(['encode', 'decode'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`px-4 py-1.5 text-xs font-medium rounded-md cursor-pointer ${mode === m ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}
            >
              {m === 'encode' ? 'Text → Binary' : 'Binary → Text'}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => { setMode((m) => (m === 'encode' ? 'decode' : 'encode')); setInput(output); }} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
          <ArrowLeftRight className="w-3.5 h-3.5" /> Swap
        </button>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="bin-in" className={secLabelClass}>{mode === 'encode' ? 'UTF-8 Input Text' : '8-bit Binary String (0 and 1)'}</label>
        <textarea id="bin-in" rows={5} value={input} onChange={(e) => setInput(e.target.value)} className={secMonoTextareaClass} />
      </div>

      {mode === 'encode' && (
        <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
          <input type="checkbox" checked={spaced} onChange={(e) => setSpaced(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
          Space between bytes (8-bit groups)
        </label>
      )}

      <SecError message={error} />
      <SecActions copyText={output} downloadFilename={`binary-${mode}.txt`} downloadContent={output} onClear={() => setInput('')} />

      <div className="space-y-1.5">
        <span className={secLabelClass}>{mode === 'encode' ? 'Binary Output' : 'Decoded UTF-8 Text'}</span>
        <textarea readOnly rows={5} value={output} className={secMonoTextareaClass} />
      </div>

      <SecPrivacyNote>Converted locally byte-by-byte in UTF-8 (multi-byte Vietnamese and emoji characters supported).</SecPrivacyNote>
    </div>
  );
}

// 26. ROT13 Encoder / Decoder
export function Rot13CodecTool() {
  const [input, setInput] = useState('');
  const [shift, setShift] = useState(13);
  const output = useMemo(() => (input ? rotN(input, shift) : ''), [input, shift]);

  return (
    <div className="space-y-5">
      <SecWarning>
        <strong>Not encryption:</strong> ROT13 and Caesar ciphers offer zero real security and are only meant for obfuscating spoilers, puzzles, or educational demos.
      </SecWarning>

      <div className="grid grid-cols-1 sm:grid-cols-[1fr_200px] gap-4 items-end">
        <div className="space-y-1.5">
          <label htmlFor="rot-in" className={secLabelClass}>Input Text (A–Z rotated, Unicode/Vietnamese preserved)</label>
          <textarea id="rot-in" rows={5} value={input} onChange={(e) => setInput(e.target.value)} placeholder="Hello World! Xin chào..." className={secMonoTextareaClass} />
        </div>
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
            <label htmlFor="rot-shift">Shift</label>
            <span className="font-mono">ROT{shift}</span>
          </div>
          <input id="rot-shift" type="range" min={1} max={25} value={shift} onChange={(e) => setShift(Number(e.target.value))} className="w-full accent-slate-900 dark:accent-blue-500" />
          <button type="button" onClick={() => setShift(13)} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
            Reset to ROT13
          </button>
        </div>
      </div>

      <SecActions copyText={output} downloadFilename={`rot${shift}.txt`} downloadContent={output} onClear={() => setInput('')} />

      <div className="space-y-1.5">
        <span className={secLabelClass}>ROT{shift} Output (apply ROT{26 - shift} to reverse)</span>
        <textarea readOnly rows={5} value={output} className={secMonoTextareaClass} />
      </div>
    </div>
  );
}
