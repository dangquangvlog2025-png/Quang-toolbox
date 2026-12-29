import { useState, useMemo } from 'react';
import { Eye, EyeOff, CheckCircle2, AlertCircle, ShieldCheck } from 'lucide-react';

interface StrengthResult {
  score: number; // 0-100
  label: 'Empty' | 'Weak' | 'Medium' | 'Strong' | 'Very Strong';
  barColor: string;
  textColor: string;
  entropy: number;
  tips: string[];
  checks: { label: string; pass: boolean }[];
}

function analyzePassword(pw: string): StrengthResult {
  if (!pw) {
    return {
      score: 0,
      label: 'Empty',
      barColor: 'bg-slate-200 dark:bg-slate-700',
      textColor: 'text-slate-500',
      entropy: 0,
      tips: ['Enter a password above to evaluate its strength locally.'],
      checks: [
        { label: 'At least 12 characters', pass: false },
        { label: 'Contains uppercase letters', pass: false },
        { label: 'Contains lowercase letters', pass: false },
        { label: 'Contains numbers', pass: false },
        { label: 'Contains special symbols', pass: false },
      ],
    };
  }

  const hasLower = /[a-z]/.test(pw);
  const hasUpper = /[A-Z]/.test(pw);
  const hasNum = /\d/.test(pw);
  const hasSym = /[^a-zA-Z0-9]/.test(pw);
  const hasRepeat = /(.)\1\1/.test(pw);
  const hasCommon = /(password|123456|qwerty|admin|letmein|welcome|iloveyou|abc123)/i.test(pw);
  const hasSeq = /(0123|1234|2345|3456|4567|5678|6789|abcd|bcde|cdef|qwer|asdf)/i.test(pw);

  let pool = 0;
  if (hasLower) pool += 26;
  if (hasUpper) pool += 26;
  if (hasNum) pool += 10;
  if (hasSym) pool += 32;
  const entropy = pool > 0 ? Math.round(pw.length * Math.log2(pool)) : 0;

  let score = Math.min(60, entropy * 0.75);
  if (pw.length >= 12) score += 15;
  if (pw.length >= 16) score += 10;
  const variety = [hasLower, hasUpper, hasNum, hasSym].filter(Boolean).length;
  score += variety * 4;
  if (hasRepeat) score -= 12;
  if (hasCommon) score -= 35;
  if (hasSeq) score -= 12;
  score = Math.max(5, Math.min(100, Math.round(score)));

  const tips: string[] = [];
  if (pw.length < 12) tips.push('Increase length to at least 12–16 characters.');
  if (!hasUpper) tips.push('Add uppercase letters (A–Z).');
  if (!hasLower) tips.push('Add lowercase letters (a–z).');
  if (!hasNum) tips.push('Include at least one number (0–9).');
  if (!hasSym) tips.push('Add special characters such as !, @, #, or %.');
  if (hasCommon) tips.push('Avoid commonly leaked words or patterns like "password" or "123456".');
  if (hasRepeat) tips.push('Avoid repeating the same character three or more times in a row.');
  if (hasSeq) tips.push('Break up sequential keyboard or numeric runs.');
  if (tips.length === 0) tips.push('Excellent password diversity and length. Store it securely in a password manager.');

  let label: StrengthResult['label'] = 'Weak';
  let barColor = 'bg-rose-500';
  let textColor = 'text-rose-600 dark:text-rose-400';

  if (score >= 82) {
    label = 'Very Strong';
    barColor = 'bg-emerald-600';
    textColor = 'text-emerald-600 dark:text-emerald-400';
  } else if (score >= 62) {
    label = 'Strong';
    barColor = 'bg-sky-600';
    textColor = 'text-sky-600 dark:text-sky-400';
  } else if (score >= 38) {
    label = 'Medium';
    barColor = 'bg-amber-500';
    textColor = 'text-amber-600 dark:text-amber-400';
  }

  return {
    score,
    label,
    barColor,
    textColor,
    entropy,
    tips,
    checks: [
      { label: 'At least 12 characters', pass: pw.length >= 12 },
      { label: 'Contains uppercase letters', pass: hasUpper },
      { label: 'Contains lowercase letters', pass: hasLower },
      { label: 'Contains numbers', pass: hasNum },
      { label: 'Contains special symbols', pass: hasSym },
    ],
  };
}

export default function PasswordStrengthChecker() {
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);

  const result = useMemo(() => analyzePassword(password), [password]);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <label htmlFor="pw-check" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
          Enter password to test
        </label>
        <div className="relative">
          <input
            id="pw-check"
            type={visible ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Type a password..."
            autoComplete="off"
            className="w-full pl-4 pr-12 py-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-base focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-slate-900 dark:focus:border-blue-500"
          />
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? 'Hide password' : 'Show password'}
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm">
          <span className="text-slate-600 dark:text-slate-400">
            Strength:{' '}
            <strong className={`font-semibold ${result.textColor}`}>{result.label}</strong>
          </span>
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {password.length} chars · {result.entropy} bits entropy · {result.score}/100
          </span>
        </div>
        <div className="h-2.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${result.barColor}`}
            style={{ width: `${result.score}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
        <div className="space-y-2.5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Criteria checklist</h3>
          <ul className="space-y-2">
            {result.checks.map((item) => (
              <li key={item.label} className="flex items-center gap-2 text-sm">
                {item.pass ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-slate-400 dark:text-slate-600 shrink-0" />
                )}
                <span className={item.pass ? 'text-slate-900 dark:text-slate-100' : 'text-slate-500 dark:text-slate-400'}>
                  {item.label}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-2.5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Suggestions</h3>
          <ul className="space-y-1.5 text-sm text-slate-600 dark:text-slate-400 list-disc list-inside">
            {result.tips.map((tip, idx) => (
              <li key={idx}>{tip}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
        <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
        <span>Privacy guarantee: passwords are analyzed strictly in your browser and never transmitted to any server.</span>
      </div>
    </div>
  );
}
