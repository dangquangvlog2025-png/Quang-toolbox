import { useState, useMemo } from 'react';
import CryptoJS from 'crypto-js';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { CopyButton } from '../../components/ui/CopyButton';
import { SecDownloadButton } from '../../components/security/SecurityPrimitives';

export default function Md5Generator() {
  const [input, setInput] = useState('');
  const [uppercase, setUppercase] = useState(false);

  const hash = useMemo(() => {
    if (!input) return '';
    const digest = CryptoJS.MD5(input).toString(CryptoJS.enc.Hex);
    return uppercase ? digest.toUpperCase() : digest;
  }, [input, uppercase]);

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3 p-4 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-sm text-amber-900 dark:text-amber-200">
        <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <p>
          <strong>Security warning:</strong> MD5 is cryptographically broken and vulnerable to practical collisions. Never use MD5 for passwords, authentication, or security-sensitive applications—use Bcrypt/PBKDF2 for passwords and SHA-256 or SHA-512 for integrity checks.
        </p>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="md5-input" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
          Input text
        </label>
        <textarea
          id="md5-input"
          rows={5}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Enter text to compute its MD5 hash..."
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
          <SecDownloadButton filename="md5-hash.txt" content={hash} disabled={!hash} />
          <CopyButton text={hash} label="Copy Hash" variant="primary" />
        </div>
      </div>

      <div className="space-y-1.5">
        <span className="block text-sm font-medium text-slate-700 dark:text-slate-300">MD5 Hash (128-bit)</span>
        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm text-slate-900 dark:text-slate-100 break-all min-h-[54px] flex items-center">
          {hash || <span className="text-slate-400">Your MD5 hash will appear here...</span>}
        </div>
      </div>
    </div>
  );
}
