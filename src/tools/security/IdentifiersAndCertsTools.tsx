import { useState, useCallback, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, XCircle } from 'lucide-react';
import {
  decodeUlidTimestamp,
  generateUlid,
  inspectPublicKey,
  parsePemBlocks,
  validateUuid,
  type PemBlockSummary,
  type PublicKeyInfo,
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

// 40. UUID Validator
export function UuidValidatorTool() {
  const [input, setInput] = useState('550e8400-e29b-41d4-a716-446655440000\n018f2b1c-8c1a-7c3d-8f01-123456789abc\ninvalid-uuid-value');

  const results = input
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => validateUuid(line));

  const validCount = results.filter((r) => r.valid).length;

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <label htmlFor="uv-in" className={secLabelClass}>UUID(s) to validate (one per line — supports hyphens, compact hex, braces, urn:uuid:)</label>
        <textarea id="uv-in" rows={4} value={input} onChange={(e) => setInput(e.target.value)} className={secMonoTextareaClass} />
      </div>

      <SecActions
        copyText={results.filter((r) => r.valid).map((r) => r.canonical).join('\n')}
        copyLabel="Copy Valid Canonical"
        onClear={() => setInput('')}
      />

      {results.length > 0 && (
        <div className="space-y-2.5">
          <div className="text-xs font-mono text-slate-500">
            {validCount} of {results.length} valid UUID(s)
          </div>
          {results.map((r, idx) => (
            <div key={idx} className={`p-3.5 rounded-xl border text-xs sm:text-sm space-y-1 ${r.valid ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/20' : 'border-rose-200 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/20'}`}>
              <div className="flex items-center gap-2 font-mono font-semibold text-slate-900 dark:text-white break-all">
                {r.valid ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> : <XCircle className="w-4 h-4 text-rose-600 shrink-0" />}
                {r.input}
              </div>
              {r.valid ? (
                <div className="text-xs text-slate-600 dark:text-slate-300 font-mono pl-6">
                  Canonical: {r.canonical} · Version: {r.version} · Variant: {r.variant}
                </div>
              ) : (
                <div className="text-xs text-rose-700 dark:text-rose-300 pl-6">{r.reason}</div>
              )}
            </div>
          ))}
        </div>
      )}

      <SecPrivacyNote>
        Need to generate UUID v4 identifiers?{' '}
        <Link to="/tool/guid-generator" className="underline font-medium text-slate-700 dark:text-slate-200">Open GUID / UUID Generator</Link>.
      </SecPrivacyNote>
    </div>
  );
}

// 41. ULID Generator
export function UlidGeneratorTool() {
  const [count, setCount] = useState(5);
  const [monotonic, setMonotonic] = useState(true);
  const [lowercase, setLowercase] = useState(false);
  const [ulids, setUlids] = useState<string[]>([]);
  const [inspectInput, setInspectInput] = useState('');

  const run = useCallback(() => {
    const safeCount = Math.min(100, Math.max(1, count));
    const list = Array.from({ length: safeCount }, () => {
      const id = generateUlid({ monotonic });
      return lowercase ? id.toLowerCase() : id;
    });
    setUlids(list);
  }, [count, monotonic, lowercase]);

  useEffect(() => {
    run();
  }, [run]);

  const output = ulids.join('\n');
  const decodedDate = inspectInput.trim() ? decodeUlidTimestamp(inspectInput) : null;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
        <div className="space-y-1.5">
          <label htmlFor="ulid-cnt" className={secLabelClass}>Quantity (1–100)</label>
          <input id="ulid-cnt" type="number" min={1} max={100} value={count} onChange={(e) => setCount(Math.min(100, Math.max(1, Number(e.target.value) || 1)))} className={`${secInputClass} font-mono tabular-nums`} />
        </div>
        <label className="flex items-center gap-2 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer text-sm">
          <input type="checkbox" checked={monotonic} onChange={(e) => setMonotonic(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
          <span>Monotonic sort order</span>
        </label>
        <label className="flex items-center gap-2 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer text-sm">
          <input type="checkbox" checked={lowercase} onChange={(e) => setLowercase(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
          <span>Lowercase output</span>
        </label>
      </div>

      <SecActions
        onRun={run}
        runLabel="Generate ULIDs"
        copyText={output}
        copyLabel="Copy All"
        downloadFilename="ulids.txt"
        downloadContent={output}
      />

      <textarea readOnly rows={Math.min(12, Math.max(5, ulids.length + 1))} value={output} className={secMonoTextareaClass} />

      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
        <label htmlFor="ulid-dec" className={secLabelClass}>Decode Timestamp from any ULID</label>
        <input id="ulid-dec" type="text" value={inspectInput} onChange={(e) => setInspectInput(e.target.value)} placeholder="Paste a 26-character ULID..." className={`${secInputClass} font-mono`} />
        {inspectInput.trim() && (
          <div className="text-xs font-mono text-slate-600 dark:text-slate-300">
            {decodedDate ? `Embedded UTC timestamp: ${decodedDate.toISOString()} (${decodedDate.getTime()} ms)` : 'Invalid ULID format (must be 26 Crockford Base32 chars starting with 0–7).'}
          </div>
        )}
      </div>

      <SecPrivacyNote>
        ULIDs combine a 48-bit millisecond timestamp with 80 bits of Web Crypto CSPRNG randomness in Crockford Base32.
      </SecPrivacyNote>
    </div>
  );
}

// 42. PEM Decoder (multi-block: CERT, PUBLIC KEY, CSR, private-key warning)
export function PemDecoderTool() {
  const [pem, setPem] = useState('');
  const [blocks, setBlocks] = useState<PemBlockSummary[] | null>(null);
  const [error, setError] = useState('');

  const run = async (source?: string) => {
    setError('');
    try {
      setBlocks(await parsePemBlocks(source ?? pem));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to decode PEM data.');
      setBlocks(null);
    }
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 1024 * 1024) {
      setError('PEM file must be smaller than 1 MB.');
      return;
    }
    const text = await file.text();
    setPem(text);
    await run(text);
  };

  return (
    <div className="space-y-5">
      <div className="text-xs text-slate-600 dark:text-slate-400">
        Decodes multi-block PEM bundles (<code className="font-mono">CERTIFICATE</code>, <code className="font-mono">PUBLIC KEY</code>, <code className="font-mono">CERTIFICATE REQUEST</code>). For dedicated single X.509 certificate inspection, see{' '}
        <Link to="/tool/ssl-certificate-decoder" className="underline font-medium text-slate-800 dark:text-slate-200">SSL Certificate Decoder</Link>.
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="pem-in" className={secLabelClass}>PEM Content (processed locally)</label>
          <label className="px-2.5 py-1 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
            Upload .pem / .crt / .csr
            <input type="file" accept=".pem,.crt,.cer,.csr,.pub,.txt" className="sr-only" onChange={(e) => { void handleFile(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
        </div>
        <textarea id="pem-in" rows={7} value={pem} onChange={(e) => setPem(e.target.value)} placeholder={'-----BEGIN CERTIFICATE-----\n...\n-----END CERTIFICATE-----'} className={secMonoTextareaClass} />
      </div>

      <SecActions
        onRun={() => void run()}
        runLabel="Decode PEM Blocks"
        copyText={blocks ? JSON.stringify(blocks, null, 2) : undefined}
        onClear={() => { setPem(''); setBlocks(null); setError(''); }}
      />
      <SecError message={error} />

      {blocks && (
        <div className="space-y-4">
          {blocks.map((b) => (
            <div key={b.index} className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Block #{b.index}: {b.label}
              </div>
              {b.isPrivateKey && (
                <SecWarning>
                  Private key material detected in Block #{b.index}. Sensitive ASN.1 details are withheld for your safety.
                </SecWarning>
              )}
              <SecKvTable
                rows={[
                  ...b.details.map((d) => ({ label: d.label, value: d.value, mono: true })),
                  { label: 'SHA-256 Fingerprint', value: b.sha256Fingerprint, mono: true },
                ]}
              />
            </div>
          ))}
        </div>
      )}

      <SecPrivacyNote>Decoded strictly in browser memory with Web Crypto ASN.1 parsing — never uploaded or stored.</SecPrivacyNote>
    </div>
  );
}

// 43. Public Key Inspector
export function PublicKeyInspectorTool() {
  const [pem, setPem] = useState('');
  const [info, setInfo] = useState<PublicKeyInfo | null>(null);
  const [error, setError] = useState('');

  const run = async (source?: string) => {
    setError('');
    try {
      setInfo(await inspectPublicKey(source ?? pem));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to inspect public key.');
      setInfo(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <label htmlFor="pk-in" className={secLabelClass}>Public Key PEM (SPKI or PKCS#1 RSA)</label>
        <textarea id="pk-in" rows={7} value={pem} onChange={(e) => setPem(e.target.value)} placeholder={'-----BEGIN PUBLIC KEY-----\nMIIBIjAN...\n-----END PUBLIC KEY-----'} className={secMonoTextareaClass} />
      </div>

      <SecActions
        onRun={() => void run()}
        runLabel="Inspect Public Key"
        copyText={info ? JSON.stringify(info, null, 2) : undefined}
        onClear={() => { setPem(''); setInfo(null); setError(''); }}
      />
      <SecError message={error} />

      {info && (
        <SecKvTable
          rows={[
            { label: 'Format', value: info.format, mono: true },
            { label: 'Algorithm', value: info.algorithm, mono: true },
            { label: 'Key Size / Curve', value: info.curveOrBits, mono: true },
            ...(info.exponent ? [{ label: 'RSA Exponent', value: info.exponent, mono: true }] : []),
            { label: 'DER Size', value: `${info.derBytes} bytes`, mono: true },
            { label: 'SHA-256 Fingerprint', value: info.sha256Fingerprint, mono: true },
            { label: 'SHA-1 Fingerprint (legacy)', value: info.sha1Fingerprint, mono: true },
          ]}
        />
      )}

      <SecPrivacyNote>
        Inspected locally in your browser. This tool refuses private keys and never sends key material anywhere.
      </SecPrivacyNote>
    </div>
  );
}
