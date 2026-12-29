import { useState, useEffect } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { CopyButton } from '../../components/ui/CopyButton';
import { SecDownloadButton } from '../../components/security/SecurityPrimitives';

export default function Sha1Generator() {
  const [input, setInput] = useState('');
  const [uppercase, setUppercase] = useState(false);
  const [hash, setHash] = useState('');

  useEffect(() => {
    let active = true;
    if (!input) {
      setHash('');
      return;
    }
    const enc = new TextEncoder().encode(input);
    crypto.subtle.digest('SHA-1', enc).then((buf) => {
      if (!active) return;
      const hex = Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      setHash(uppercase ? hex.toUpperCase() : hex);
    });
    return () => {
      active = false;
    };
  }, [input, uppercase]);

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3 p-4 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-sm text-amber-900 dark:text-amber-200">
        <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <p>
          <strong>Security warning:</strong> SHA-1 is cryptographically deprecated due to practical collision attacks. Never use SHA-1 as a password hashing algorithm or for certificates/signatures—use Bcrypt/PBKDF2 for passwords and SHA-256 or SHA-512 for integrity checks.
        </p>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="sha1-input" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
          Input text
        </label>
        <textarea
          id="sha1-input"
          rows={5}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Enter text to compute its SHA-1 digest..."
          className="w-full p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-slate-900 dark:focus:border-blue-500"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={uppercase}
            onChange={(e) => setUppercase(e.target.checked)}
            className="w-4 h-4 accent-slate-900 dark:accent-blue-500"
          />
          Uppercase hex
        </label>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setInput('')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Reset
          </button>
          <SecDownloadButton filename="sha1-hash.txt" content={hash} disabled={!hash} />
          <CopyButton text={hash} label="Copy Hash" variant="primary" />
        </div>
      </div>

      <div className="space-y-1.5">
        <span className="block text-sm font-medium text-slate-700 dark:text-slate-300">SHA-1 Digest (160-bit)</span>
        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm text-slate-900 dark:text-slate-100 break-all min-h-[54px] flex items-center">
          {hash || <span className="text-slate-400">Your SHA-1 hash will appear here...</span>}
        </div>
      </div>
    </div>
  );
}
