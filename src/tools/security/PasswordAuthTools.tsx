import { useState, useEffect, useCallback, useRef } from 'react';
import bcrypt from 'bcryptjs';
import QRCode from 'qrcode';
import { CheckCircle2, Download, Eye, EyeOff, RefreshCw, XCircle } from 'lucide-react';
import {
  base32Encode,
  buildOtpAuthUri,
  generatePassphrase,
  generatePin,
  generateRandomString,
  generateTotp,
  pbkdf2Hash,
  randomBytes,
  type TotpAlgorithm,
} from '../../utils/securityCrypto';
import { downloadDataUrl, downloadTextFile } from '../../utils/browser';
import { CopyButton } from '../../components/ui/CopyButton';
import {
  SecActions,
  SecError,
  SecKvTable,
  SecPrivacyNote,
  SecStatGrid,
  SecWarning,
  secInputClass,
  secLabelClass,
  secMonoTextareaClass,
} from '../../components/security/SecurityPrimitives';

function entropyStrengthLabel(bits: number): { label: string; color: string; pct: number } {
  if (bits < 40) return { label: 'Weak', color: 'bg-rose-500', pct: 25 };
  if (bits < 60) return { label: 'Fair', color: 'bg-amber-500', pct: 50 };
  if (bits < 80) return { label: 'Good', color: 'bg-blue-500', pct: 72 };
  if (bits < 105) return { label: 'Strong', color: 'bg-emerald-500', pct: 88 };
  return { label: 'Very Strong', color: 'bg-emerald-600', pct: 100 };
}

// 8. Passphrase Generator
export function PassphraseGeneratorTool() {
  const [wordCount, setWordCount] = useState(5);
  const [separator, setSeparator] = useState('-');
  const [capitalize, setCapitalize] = useState(true);
  const [includeNumber, setIncludeNumber] = useState(true);
  const [includeSymbol, setIncludeSymbol] = useState(false);
  const [result, setResult] = useState({ value: '', entropyBits: 0 });

  const run = useCallback(() => {
    setResult(generatePassphrase({ wordCount, separator, capitalize, includeNumber, includeSymbol }));
  }, [wordCount, separator, capitalize, includeNumber, includeSymbol]);

  useEffect(() => {
    run();
  }, [run]);

  const strength = entropyStrengthLabel(result.entropyBits);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
        <div className="flex-1 min-w-0 px-4 py-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 font-mono text-base sm:text-lg text-slate-900 dark:text-slate-100 break-all select-all">
          {result.value || '—'}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={run}
            className="inline-flex items-center gap-1.5 px-4 py-3 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium hover:bg-slate-800 dark:hover:bg-blue-500 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-4 h-4" />
            Generate
          </button>
          <CopyButton text={result.value} className="py-3" />
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-500 dark:text-slate-400">Estimated strength</span>
          <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
            {strength.label} (~{result.entropyBits} bits)
          </span>
        </div>
        <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div className={`h-full transition-all ${strength.color}`} style={{ width: `${strength.pct}%` }} />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
            <label htmlFor="pp-words">Words</label>
            <span className="font-mono tabular-nums">{wordCount}</span>
          </div>
          <input
            id="pp-words"
            type="range"
            min={3}
            max={12}
            value={wordCount}
            onChange={(e) => setWordCount(Number(e.target.value))}
            className="w-full accent-slate-900 dark:accent-blue-500"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="pp-sep" className={secLabelClass}>Separator</label>
          <select id="pp-sep" value={separator} onChange={(e) => setSeparator(e.target.value)} className={secInputClass}>
            <option value="-">Hyphen (-)</option>
            <option value="_">Underscore (_)</option>
            <option value=".">Period (.)</option>
            <option value=" ">Space</option>
            <option value="">None</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          { label: 'Capitalize words', checked: capitalize, onChange: setCapitalize },
          { label: 'Add random number', checked: includeNumber, onChange: setIncludeNumber },
          { label: 'Add random symbol', checked: includeSymbol, onChange: setIncludeSymbol },
        ].map((o) => (
          <label key={o.label} className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer">
            <input type="checkbox" checked={o.checked} onChange={(e) => o.onChange(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
            <span className="text-sm text-slate-700 dark:text-slate-200">{o.label}</span>
          </label>
        ))}
      </div>

      <SecPrivacyNote>
        Uses rejection-sampled Web Crypto randomness (no modulo bias) over a curated 600-word Diceware-style dictionary strictly in your browser.
      </SecPrivacyNote>
    </div>
  );
}

// 9. Random String Generator
export function RandomStringGeneratorTool() {
  const [length, setLength] = useState(32);
  const [count, setCount] = useState(3);
  const [useUpper, setUseUpper] = useState(true);
  const [useLower, setUseLower] = useState(true);
  const [useNumbers, setUseNumbers] = useState(true);
  const [useSymbols, setUseSymbols] = useState(false);
  const [excludeAmbiguous, setExcludeAmbiguous] = useState(true);
  const [customCharset, setCustomCharset] = useState('');
  const [error, setError] = useState('');
  const [items, setItems] = useState<string[]>([]);
  const [entropyBits, setEntropyBits] = useState(0);

  const run = useCallback(() => {
    setError('');
    try {
      const safeCount = Math.min(100, Math.max(1, count));
      const list: string[] = [];
      let ent = 0;
      for (let i = 0; i < safeCount; i++) {
        const res = generateRandomString({ length, useUpper, useLower, useNumbers, useSymbols, excludeAmbiguous, customCharset });
        list.push(res.value);
        ent = res.entropyBits;
      }
      setItems(list);
      setEntropyBits(ent);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to generate strings.');
      setItems([]);
      setEntropyBits(0);
    }
  }, [length, count, useUpper, useLower, useNumbers, useSymbols, excludeAmbiguous, customCharset]);

  useEffect(() => {
    run();
  }, [run]);

  const output = items.join('\n');

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="rs-len" className={secLabelClass}>Length (1–512)</label>
          <input id="rs-len" type="number" min={1} max={512} value={length} onChange={(e) => setLength(Math.min(512, Math.max(1, Number(e.target.value) || 1)))} className={`${secInputClass} font-mono tabular-nums`} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="rs-cnt" className={secLabelClass}>Quantity (1–100)</label>
          <input id="rs-cnt" type="number" min={1} max={100} value={count} onChange={(e) => setCount(Math.min(100, Math.max(1, Number(e.target.value) || 1)))} className={`${secInputClass} font-mono tabular-nums`} />
        </div>
        <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
          <label htmlFor="rs-custom" className={secLabelClass}>Custom charset (optional)</label>
          <input id="rs-custom" type="text" value={customCharset} onChange={(e) => setCustomCharset(e.target.value)} placeholder="Overrides toggles below" className={`${secInputClass} font-mono`} />
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        {[
          { label: 'Uppercase', checked: useUpper, onChange: setUseUpper },
          { label: 'Lowercase', checked: useLower, onChange: setUseLower },
          { label: 'Numbers', checked: useNumbers, onChange: setUseNumbers },
          { label: 'Symbols', checked: useSymbols, onChange: setUseSymbols },
          { label: 'No 0/O/1/l/I', checked: excludeAmbiguous, onChange: setExcludeAmbiguous },
        ].map((o) => (
          <label key={o.label} className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer text-xs sm:text-sm">
            <input type="checkbox" disabled={Boolean(customCharset.trim())} checked={o.checked} onChange={(e) => o.onChange(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
            <span className="text-slate-700 dark:text-slate-200">{o.label}</span>
          </label>
        ))}
      </div>

      <SecError message={error} />
      <SecActions
        onRun={run}
        runLabel="Generate Strings"
        copyText={output}
        copyLabel="Copy All"
        downloadFilename="random-strings.txt"
        downloadContent={output}
      />

      <textarea readOnly value={output} rows={Math.min(12, Math.max(4, items.length + 1))} aria-label="Generated random strings" className={secMonoTextareaClass} />

      <SecPrivacyNote>
        Generated locally with Web Crypto CSPRNG (~{entropyBits} bits of entropy per string). Strings are never stored or transmitted.
      </SecPrivacyNote>
    </div>
  );
}

// 10. PIN Generator
export function PinGeneratorTool() {
  const [length, setLength] = useState(6);
  const [count, setCount] = useState(5);
  const [allowRepeats, setAllowRepeats] = useState(true);
  const [avoidSequences, setAvoidSequences] = useState(true);
  const [error, setError] = useState('');
  const [pins, setPins] = useState<string[]>([]);

  const run = useCallback(() => {
    setError('');
    try {
      const safeCount = Math.min(50, Math.max(1, count));
      setPins(Array.from({ length: safeCount }, () => generatePin(length, allowRepeats, avoidSequences)));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to generate PINs.');
      setPins([]);
    }
  }, [length, count, allowRepeats, avoidSequences]);

  useEffect(() => {
    run();
  }, [run]);

  const output = pins.join('\n');

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
        <div className="space-y-1.5">
          <label htmlFor="pin-len" className={secLabelClass}>PIN Digits (3–16)</label>
          <input id="pin-len" type="number" min={3} max={16} value={length} onChange={(e) => setLength(Math.min(16, Math.max(3, Number(e.target.value) || 4)))} className={`${secInputClass} font-mono tabular-nums`} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="pin-cnt" className={secLabelClass}>Quantity (1–50)</label>
          <input id="pin-cnt" type="number" min={1} max={50} value={count} onChange={(e) => setCount(Math.min(50, Math.max(1, Number(e.target.value) || 1)))} className={`${secInputClass} font-mono tabular-nums`} />
        </div>
        <label className="flex items-center gap-2 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer text-sm">
          <input type="checkbox" checked={allowRepeats} onChange={(e) => setAllowRepeats(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
          <span>Allow repeated digits</span>
        </label>
        <label className="flex items-center gap-2 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer text-sm">
          <input type="checkbox" checked={avoidSequences} onChange={(e) => setAvoidSequences(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
          <span>Avoid 1234 / 1111</span>
        </label>
      </div>

      <SecError message={error} />
      <SecActions
        onRun={run}
        runLabel="Generate PINs"
        copyText={output}
        copyLabel="Copy All"
        downloadFilename="pins.txt"
        downloadContent={output}
      />

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
        {pins.map((pin, idx) => (
          <div key={idx} className="px-3 py-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-mono text-center text-base font-semibold tracking-widest text-slate-900 dark:text-white select-all tabular-nums">
            {pin}
          </div>
        ))}
      </div>

      <SecPrivacyNote>
        Generated locally using Web Crypto randomness. Short PINs are suitable only with strict rate limiting (e.g., banking/2FA hardware tokens).
      </SecPrivacyNote>
    </div>
  );
}

// 11. Password Hash Generator (PBKDF2)
export function PasswordHashGeneratorTool() {
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [algorithm, setAlgorithm] = useState<'SHA-256' | 'SHA-512'>('SHA-256');
  const [iterations, setIterations] = useState(210000);
  const [saltHex, setSaltHex] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<Awaited<ReturnType<typeof pbkdf2Hash>> | null>(null);

  const run = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await pbkdf2Hash(password, {
        algorithm,
        iterations,
        saltHex: saltHex.trim() || undefined,
      });
      setResult(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to derive password hash.');
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <label htmlFor="pb-pw" className={secLabelClass}>Password</label>
        <div className="relative">
          <input
            id="pb-pw"
            type={visible ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="off"
            placeholder="Enter password to hash with PBKDF2..."
            className={`${secInputClass} font-mono pr-11`}
          />
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? 'Hide password' : 'Show password'}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="pb-alg" className={secLabelClass}>HMAC Hash</label>
          <select id="pb-alg" value={algorithm} onChange={(e) => setAlgorithm(e.target.value as 'SHA-256' | 'SHA-512')} className={secInputClass}>
            <option value="SHA-256">PBKDF2-HMAC-SHA-256</option>
            <option value="SHA-512">PBKDF2-HMAC-SHA-512</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="pb-iter" className={secLabelClass}>Iterations (1,000–1,000,000)</label>
          <input id="pb-iter" type="number" min={1000} max={1000000} step={10000} value={iterations} onChange={(e) => setIterations(Number(e.target.value) || 210000)} className={`${secInputClass} font-mono tabular-nums`} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="pb-salt" className={secLabelClass}>Custom salt hex (optional)</label>
          <input id="pb-salt" type="text" value={saltHex} onChange={(e) => setSaltHex(e.target.value)} placeholder="Auto random 16 bytes" className={`${secInputClass} font-mono`} />
        </div>
      </div>

      <SecActions
        onRun={() => void run()}
        runLabel={loading ? 'Deriving...' : 'Generate PBKDF2 Hash'}
        loading={loading}
        copyText={result?.mcf}
        copyLabel="Copy Formatted"
        downloadFilename="pbkdf2-hash.txt"
        downloadContent={result ? `${result.mcf}\n\nSalt (hex): ${result.saltHex}\nHash (hex): ${result.hashHex}\nHash (base64): ${result.hashBase64}` : undefined}
        onClear={() => { setPassword(''); setSaltHex(''); setResult(null); setError(''); }}
      />
      <SecError message={error} />

      {result && (
        <SecKvTable
          rows={[
            { label: 'Formatted Output', value: result.mcf, mono: true },
            { label: 'Algorithm', value: `PBKDF2-${result.algorithm}`, mono: true },
            { label: 'Iterations', value: result.iterations.toLocaleString(), mono: true },
            { label: 'Salt (hex)', value: result.saltHex, mono: true },
            { label: 'Derived Key (hex)', value: result.hashHex, mono: true },
            { label: 'Derived Key (base64)', value: result.hashBase64, mono: true },
          ]}
        />
      )}

      <SecPrivacyNote>
        Uses native Web Crypto PBKDF2 (slow, salted key derivation designed for passwords — unlike MD5 or SHA-1). OWASP recommends ≥600,000 iterations for SHA-256 or ≥210,000 for SHA-512 in production.
      </SecPrivacyNote>
    </div>
  );
}

// 12. Bcrypt Hash Generator
export function BcryptHashGeneratorTool() {
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [rounds, setRounds] = useState(10);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [hash, setHash] = useState('');
  const [elapsedMs, setElapsedMs] = useState<number | null>(null);

  const run = async () => {
    setError('');
    if (!password) {
      setError('Enter a password to hash with Bcrypt.');
      return;
    }
    if (new TextEncoder().encode(password).length > 72) {
      setError('Note: Bcrypt silently truncates passwords longer than 72 UTF-8 bytes. Shorten or pre-hash with care.');
    }
    setLoading(true);
    try {
      const start = performance.now();
      const salt = await bcrypt.genSalt(rounds);
      const out = await bcrypt.hash(password, salt);
      setElapsedMs(Math.round(performance.now() - start));
      setHash(out);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Bcrypt hashing failed.');
      setHash('');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <label htmlFor="bc-pw" className={secLabelClass}>Password</label>
        <div className="relative">
          <input
            id="bc-pw"
            type={visible ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="off"
            placeholder="Enter password to hash..."
            className={`${secInputClass} font-mono pr-11`}
          />
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? 'Hide password' : 'Show password'}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
          <label htmlFor="bc-rounds">Cost factor (salt rounds)</label>
          <span className="font-mono tabular-nums">{rounds} ({(2 ** rounds).toLocaleString()} rounds)</span>
        </div>
        <input id="bc-rounds" type="range" min={4} max={12} value={rounds} onChange={(e) => setRounds(Number(e.target.value))} className="w-full accent-slate-900 dark:accent-blue-500" />
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Cost 10–12 is standard. Higher cost factors run slower inside the browser CPU to resist brute-force guessing.
        </p>
      </div>

      <SecActions
        onRun={() => void run()}
        runLabel={loading ? 'Hashing...' : 'Generate Bcrypt Hash'}
        loading={loading}
        copyText={hash}
        copyLabel="Copy Hash"
        downloadFilename="bcrypt-hash.txt"
        downloadContent={hash}
        onClear={() => { setPassword(''); setHash(''); setError(''); setElapsedMs(null); }}
      />
      <SecError message={error} />

      {hash && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Bcrypt Hash ($2a$ / $2b$ compatible)</span>
            {elapsedMs !== null && <span className="font-mono tabular-nums">{elapsedMs} ms</span>}
          </div>
          <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm text-slate-900 dark:text-slate-100 break-all select-all">
            {hash}
          </div>
        </div>
      )}

      <SecPrivacyNote>
        Computed 100% locally via bcryptjs in your browser. Neither the password nor the resulting hash is ever sent over the network or saved.
      </SecPrivacyNote>
    </div>
  );
}

// 13. Bcrypt Hash Checker
export function BcryptHashCheckerTool() {
  const [password, setPassword] = useState('');
  const [hash, setHash] = useState('');
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [verdict, setVerdict] = useState<{ match: boolean; rounds: number } | null>(null);

  const run = async () => {
    setError('');
    setVerdict(null);
    const cleanHash = hash.trim();
    if (!password) {
      setError('Enter the plain text password to verify.');
      return;
    }
    if (!/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(cleanHash)) {
      setError('Invalid Bcrypt hash format. Expected a 60-character string starting with $2a$, $2b$, or $2y$.');
      return;
    }
    setLoading(true);
    try {
      const match = await bcrypt.compare(password, cleanHash);
      const rounds = bcrypt.getRounds(cleanHash);
      setVerdict({ match, rounds });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to compare against this Bcrypt hash.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <label htmlFor="bcc-pw" className={secLabelClass}>Plain text password</label>
        <div className="relative">
          <input
            id="bcc-pw"
            type={visible ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="off"
            placeholder="Enter password to test..."
            className={`${secInputClass} font-mono pr-11`}
          />
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? 'Hide password' : 'Show password'}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="bcc-hash" className={secLabelClass}>Bcrypt hash</label>
        <input
          id="bcc-hash"
          type="text"
          value={hash}
          onChange={(e) => setHash(e.target.value)}
          placeholder="$2b$10$..."
          className={`${secInputClass} font-mono`}
        />
      </div>

      <SecActions
        onRun={() => void run()}
        runLabel={loading ? 'Verifying...' : 'Verify Password'}
        loading={loading}
        onClear={() => { setPassword(''); setHash(''); setVerdict(null); setError(''); }}
      />
      <SecError message={error} />

      {verdict && (
        <div
          className={`flex items-start gap-3 p-4 rounded-xl border text-sm ${
            verdict.match
              ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
              : 'border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200'
          }`}
        >
          {verdict.match ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          )}
          <div>
            <div className="font-semibold">{verdict.match ? 'Password matches hash' : 'Password does NOT match hash'}</div>
            <div className="text-xs opacity-80 mt-0.5 font-mono">Detected cost factor: {verdict.rounds}</div>
          </div>
        </div>
      )}

      <SecPrivacyNote>
        Verified strictly in your browser using bcryptjs. Your password and hash are never transmitted.
      </SecPrivacyNote>
    </div>
  );
}

// 14. TOTP Generator (RFC 6238)
export function TotpGeneratorTool() {
  const [secret, setSecret] = useState('JBSWY3DPEHPK3PXP');
  const [digits, setDigits] = useState(6);
  const [period, setPeriod] = useState(30);
  const [algorithm, setAlgorithm] = useState<TotpAlgorithm>('SHA-1');
  const [code, setCode] = useState('');
  const [remaining, setRemaining] = useState(30);
  const [counter, setCounter] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const tick = async () => {
      try {
        const res = await generateTotp(secret, { digits, period, algorithm });
        if (!active) return;
        setCode(res.code);
        setRemaining(res.remainingSeconds);
        setCounter(res.counter);
        setError('');
      } catch (e) {
        if (!active) return;
        setError(e instanceof Error ? e.message : 'Invalid TOTP configuration.');
        setCode('');
      }
    };
    void tick();
    const id = setInterval(() => void tick(), 1000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [secret, digits, period, algorithm]);

  const randomizeSecret = () => {
    setSecret(base32Encode(randomBytes(20)));
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-3 items-end">
        <div className="space-y-1.5">
          <label htmlFor="totp-sec" className={secLabelClass}>Base32 Secret Key</label>
          <input id="totp-sec" type="text" value={secret} onChange={(e) => setSecret(e.target.value)} placeholder="JBSWY3DPEHPK3PXP" className={`${secInputClass} font-mono uppercase`} />
        </div>
        <button
          type="button"
          onClick={randomizeSecret}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
        >
          <RefreshCw className="w-4 h-4" />
          New Random Secret
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="totp-alg" className={secLabelClass}>Algorithm</label>
          <select id="totp-alg" value={algorithm} onChange={(e) => setAlgorithm(e.target.value as TotpAlgorithm)} className={secInputClass}>
            <option value="SHA-1">SHA-1 (standard)</option>
            <option value="SHA-256">SHA-256</option>
            <option value="SHA-512">SHA-512</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="totp-dig" className={secLabelClass}>Digits</label>
          <select id="totp-dig" value={digits} onChange={(e) => setDigits(Number(e.target.value))} className={secInputClass}>
            <option value={6}>6 digits</option>
            <option value={7}>7 digits</option>
            <option value={8}>8 digits</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="totp-per" className={secLabelClass}>Time Step (seconds)</label>
          <input id="totp-per" type="number" min={10} max={300} value={period} onChange={(e) => setPeriod(Math.min(300, Math.max(10, Number(e.target.value) || 30)))} className={`${secInputClass} font-mono tabular-nums`} />
        </div>
      </div>

      <SecError message={error} />

      {code && (
        <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-center space-y-4">
          <div className="font-mono text-4xl sm:text-5xl font-bold tracking-[0.2em] text-slate-900 dark:text-white tabular-nums select-all">
            {code.length === 6 ? `${code.slice(0, 3)} ${code.slice(3)}` : code}
          </div>
          <div className="max-w-sm mx-auto space-y-1.5">
            <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-500 ${remaining <= 5 ? 'bg-rose-500' : 'bg-blue-600'}`}
                style={{ width: `${(remaining / period) * 100}%` }}
              />
            </div>
            <div className="flex justify-between text-xs text-slate-500 font-mono tabular-nums">
              <span>Refreshes in {remaining}s</span>
              <span>Counter #{counter}</span>
            </div>
          </div>
          <div className="flex justify-center">
            <CopyButton text={code} label="Copy Code" variant="primary" />
          </div>
        </div>
      )}

      <SecStatGrid
        stats={[
          { label: 'Standard', value: 'RFC 6238' },
          { label: 'Algorithm', value: algorithm },
          { label: 'Digits', value: digits },
          { label: 'Period', value: `${period}s` },
        ]}
      />

      <SecPrivacyNote>
        Note: Replace the sample secret before using for real accounts. TOTP codes are calculated locally using Web Crypto HMAC and rely on your device clock being accurate.
      </SecPrivacyNote>
    </div>
  );
}

// 15. TOTP QR Generator
export function TotpQrGeneratorTool() {
  const [issuer, setIssuer] = useState('QUANG TOOLBOX');
  const [account, setAccount] = useState('user@example.com');
  const [secret, setSecret] = useState(() => base32Encode(randomBytes(20)));
  const [algorithm, setAlgorithm] = useState<TotpAlgorithm>('SHA-1');
  const [digits, setDigits] = useState(6);
  const [period, setPeriod] = useState(30);
  const [uri, setUri] = useState('');
  const [svg, setSvg] = useState('');
  const [error, setError] = useState('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    try {
      const nextUri = buildOtpAuthUri({ issuer, account, secret, algorithm, digits, period });
      setUri(nextUri);
      setError('');
      if (canvasRef.current) {
        QRCode.toCanvas(
          canvasRef.current,
          nextUri,
          { width: 240, margin: 2, errorCorrectionLevel: 'M' },
          (err) => {
            if (err && !cancelled) setError('Unable to render QR code.');
          }
        );
      }
      QRCode.toString(nextUri, { type: 'svg', width: 240, margin: 2 })
        .then((s) => { if (!cancelled) setSvg(s); })
        .catch(() => {});
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Invalid TOTP parameters.');
      setUri('');
      setSvg('');
    }
    return () => { cancelled = true; };
  }, [issuer, account, secret, algorithm, digits, period]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="tqr-iss" className={secLabelClass}>Issuer / Service</label>
            <input id="tqr-iss" type="text" value={issuer} onChange={(e) => setIssuer(e.target.value)} className={secInputClass} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="tqr-acc" className={secLabelClass}>Account Name / Email</label>
            <input id="tqr-acc" type="text" value={account} onChange={(e) => setAccount(e.target.value)} className={secInputClass} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 items-end">
          <div className="space-y-1.5">
            <label htmlFor="tqr-sec" className={secLabelClass}>Base32 Secret Key</label>
            <input id="tqr-sec" type="text" value={secret} onChange={(e) => setSecret(e.target.value)} className={`${secInputClass} font-mono uppercase`} />
          </div>
          <button
            type="button"
            onClick={() => setSecret(base32Encode(randomBytes(20)))}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-4 h-4" />
            Random Secret
          </button>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="tqr-alg" className={secLabelClass}>Algorithm</label>
            <select id="tqr-alg" value={algorithm} onChange={(e) => setAlgorithm(e.target.value as TotpAlgorithm)} className={secInputClass}>
              <option value="SHA-1">SHA-1</option>
              <option value="SHA-256">SHA-256</option>
              <option value="SHA-512">SHA-512</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="tqr-dig" className={secLabelClass}>Digits</label>
            <select id="tqr-dig" value={digits} onChange={(e) => setDigits(Number(e.target.value))} className={secInputClass}>
              <option value={6}>6</option>
              <option value={7}>7</option>
              <option value={8}>8</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="tqr-per" className={secLabelClass}>Period (s)</label>
            <input id="tqr-per" type="number" min={10} max={300} value={period} onChange={(e) => setPeriod(Math.min(300, Math.max(10, Number(e.target.value) || 30)))} className={`${secInputClass} font-mono tabular-nums`} />
          </div>
        </div>

        <SecError message={error} />

        {uri && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className={secLabelClass}>Provisioning URI (otpauth://)</span>
              <CopyButton text={uri} label="Copy URI" />
            </div>
            <textarea readOnly rows={3} value={uri} className={secMonoTextareaClass} />
          </div>
        )}

        <SecWarning>
          Anyone who scans this QR code or copies the secret can generate your 2FA codes. Only generate and scan secrets in a private environment.
        </SecWarning>
      </div>

      <div className="lg:col-span-5 flex flex-col items-center gap-4">
        <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white flex items-center justify-center w-full min-h-[280px]">
          <canvas ref={canvasRef} className={error ? 'hidden' : 'max-w-full h-auto'} />
          {error && <p className="text-sm text-rose-600">{error}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!uri || !!error}
            onClick={() => canvasRef.current && downloadDataUrl('totp-qr.png', canvasRef.current.toDataURL('image/png'))}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            PNG
          </button>
          <button
            type="button"
            disabled={!svg || !!error}
            onClick={() => downloadTextFile('totp-qr.svg', svg, 'image/svg+xml;charset=utf-8')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-medium disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            SVG
          </button>
        </div>
      </div>
    </div>
  );
}
