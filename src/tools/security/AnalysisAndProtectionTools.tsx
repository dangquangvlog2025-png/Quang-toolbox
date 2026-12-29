import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert, Upload } from 'lucide-react';
import {
  analyzeSecurityHeaders,
  computeSriHash,
  evaluateCsp,
  jwtInspect,
  maskEmailAddress,
  maskPiiText,
} from '../../utils/securityCrypto';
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

// 33. JWT Inspector
export function JwtInspectorTool() {
  const [token, setToken] = useState('');
  const [result, setResult] = useState<ReturnType<typeof jwtInspect> | null>(null);
  const [error, setError] = useState('');

  const run = () => {
    setError('');
    try {
      setResult(jwtInspect(token));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to inspect JWT.');
      setResult(null);
    }
  };

  const severityBadge = (sev: 'critical' | 'warning' | 'info' | 'pass') => {
    if (sev === 'critical') return 'border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200';
    if (sev === 'warning') return 'border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200';
    if (sev === 'pass') return 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200';
    return 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-slate-800 dark:text-slate-200';
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <label htmlFor="jwti-in" className={secLabelClass}>JWT Token to Audit</label>
        <textarea id="jwti-in" rows={4} value={token} onChange={(e) => setToken(e.target.value)} placeholder="Paste JWT token for local security risk inspection..." className={secMonoTextareaClass} />
      </div>

      <SecActions
        onRun={run}
        runLabel="Inspect Security Risks"
        copyText={result ? JSON.stringify({ riskLevel: result.riskLevel, findings: result.findings, header: result.decoded.header, payload: result.decoded.payload }, null, 2) : undefined}
        onClear={() => { setToken(''); setResult(null); setError(''); }}
      />
      <SecError message={error} />

      {result && (
        <div className="space-y-4">
          <SecStatGrid
            stats={[
              { label: 'Heuristic Risk', value: result.riskLevel },
              { label: 'Algorithm', value: String(result.decoded.header.alg || 'none') },
              { label: 'Expired?', value: result.decoded.isExpired === null ? 'No exp' : result.decoded.isExpired ? 'Yes' : 'No' },
              { label: 'Claims Count', value: Object.keys(result.decoded.payload).length },
            ]}
          />

          <div className="space-y-2.5">
            {result.findings.map((f, idx) => (
              <div key={idx} className={`flex items-start gap-2.5 p-3.5 rounded-lg border text-sm ${severityBadge(f.severity)}`}>
                {f.severity === 'critical' ? <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" /> : f.severity === 'warning' ? <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" /> : f.severity === 'pass' ? <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" /> : <Info className="w-4 h-4 shrink-0 mt-0.5" />}
                <div>
                  <div className="font-semibold">{f.title}</div>
                  <div className="text-xs opacity-90 mt-0.5">{f.detail}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <SecPrivacyNote>
        Inspected locally in your browser. Heuristic risk checks do not replace cryptographic signature validation or a full security audit.
      </SecPrivacyNote>
    </div>
  );
}

// 34. Security Headers Checker (client-side raw header auditor)
const SAMPLE_HEADERS = `HTTP/2 200
Strict-Transport-Security: max-age=31536000; includeSubDomains
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'`;

export function SecurityHeadersCheckerTool() {
  const [raw, setRaw] = useState(SAMPLE_HEADERS);
  const [result, setResult] = useState<ReturnType<typeof analyzeSecurityHeaders> | null>(null);
  const [error, setError] = useState('');

  const run = () => {
    setError('');
    try {
      setResult(analyzeSecurityHeaders(raw));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to parse headers.');
      setResult(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="text-xs text-slate-600 dark:text-slate-400">
        Paste raw HTTP response headers to audit privately inside your browser (ideal for internal/staging services). Need to fetch live headers from a public URL?{' '}
        <Link to="/tool/http-headers-checker" className="underline font-medium text-slate-800 dark:text-slate-200">
          Open Live HTTP Headers Checker
        </Link>.
      </div>

      <div className="space-y-1.5">
        <label htmlFor="sh-in" className={secLabelClass}>Raw HTTP Response Headers</label>
        <textarea id="sh-in" rows={7} value={raw} onChange={(e) => setRaw(e.target.value)} className={secMonoTextareaClass} />
      </div>

      <SecActions
        onRun={run}
        runLabel="Audit Security Headers"
        copyText={result ? JSON.stringify(result, null, 2) : undefined}
        onClear={() => { setRaw(''); setResult(null); setError(''); }}
      />
      <SecError message={error} />

      {result && (
        <div className="space-y-4">
          <SecStatGrid
            stats={[
              { label: 'Grade', value: result.grade },
              { label: 'Score', value: `${result.score}/100` },
              { label: 'Headers Parsed', value: Object.keys(result.parsed).length },
              { label: 'Missing', value: result.items.filter((i) => i.status === 'missing').length },
            ]}
          />
          <div className="space-y-2.5">
            {result.items.map((item) => (
              <div key={item.header} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-sm font-semibold text-slate-900 dark:text-white">{item.header}</span>
                  <span className={`px-2 py-0.5 rounded text-xs font-semibold uppercase ${item.status === 'pass' ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300' : item.status === 'warning' ? 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300' : 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300'}`}>
                    {item.status}
                  </span>
                </div>
                {item.value && <div className="font-mono text-xs text-slate-600 dark:text-slate-400 break-all">{item.value}</div>}
                <p className="text-xs text-slate-600 dark:text-slate-400">{item.recommendation}</p>
                {item.status !== 'pass' && (
                  <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <code className="text-xs font-mono text-slate-800 dark:text-slate-200 break-all">{item.snippet}</code>
                    <CopyButton text={item.snippet} label="Copy" />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <SecPrivacyNote>Automated header grading is guidance only — not a penetration test or security certification.</SecPrivacyNote>
    </div>
  );
}

// 35. CSP Generator
export function CspGeneratorTool() {
  const [defaultSrc, setDefaultSrc] = useState("'self'");
  const [scriptSrc, setScriptSrc] = useState("'self'");
  const [styleSrc, setStyleSrc] = useState("'self' 'unsafe-inline'");
  const [imgSrc, setImgSrc] = useState("'self' data: https:");
  const [fontSrc, setFontSrc] = useState("'self' https://fonts.gstatic.com");
  const [connectSrc, setConnectSrc] = useState("'self'");
  const [objectSrc, setObjectSrc] = useState("'none'");
  const [baseUri, setBaseUri] = useState("'self'");
  const [frameAncestors, setFrameAncestors] = useState("'none'");
  const [upgradeInsecure, setUpgradeInsecure] = useState(true);

  const policy = useMemo(() => {
    const parts: string[] = [];
    if (defaultSrc.trim()) parts.push(`default-src ${defaultSrc.trim()}`);
    if (scriptSrc.trim()) parts.push(`script-src ${scriptSrc.trim()}`);
    if (styleSrc.trim()) parts.push(`style-src ${styleSrc.trim()}`);
    if (imgSrc.trim()) parts.push(`img-src ${imgSrc.trim()}`);
    if (fontSrc.trim()) parts.push(`font-src ${fontSrc.trim()}`);
    if (connectSrc.trim()) parts.push(`connect-src ${connectSrc.trim()}`);
    if (objectSrc.trim()) parts.push(`object-src ${objectSrc.trim()}`);
    if (baseUri.trim()) parts.push(`base-uri ${baseUri.trim()}`);
    if (frameAncestors.trim()) parts.push(`frame-ancestors ${frameAncestors.trim()}`);
    if (upgradeInsecure) parts.push('upgrade-insecure-requests');
    return parts.join('; ');
  }, [defaultSrc, scriptSrc, styleSrc, imgSrc, fontSrc, connectSrc, objectSrc, baseUri, frameAncestors, upgradeInsecure]);

  const headerLine = `Content-Security-Policy: ${policy}`;
  const metaTag = `<meta http-equiv="Content-Security-Policy" content="${policy}" />`;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {[
          { label: 'default-src', val: defaultSrc, set: setDefaultSrc },
          { label: 'script-src', val: scriptSrc, set: setScriptSrc },
          { label: 'style-src', val: styleSrc, set: setStyleSrc },
          { label: 'img-src', val: imgSrc, set: setImgSrc },
          { label: 'font-src', val: fontSrc, set: setFontSrc },
          { label: 'connect-src', val: connectSrc, set: setConnectSrc },
          { label: 'object-src', val: objectSrc, set: setObjectSrc },
          { label: 'base-uri', val: baseUri, set: setBaseUri },
          { label: 'frame-ancestors', val: frameAncestors, set: setFrameAncestors },
        ].map((f) => (
          <div key={f.label} className="space-y-1.5">
            <label htmlFor={`csp-${f.label}`} className="block text-xs font-mono font-medium text-slate-700 dark:text-slate-300">{f.label}</label>
            <input id={`csp-${f.label}`} type="text" value={f.val} onChange={(e) => f.set(e.target.value)} className={`${secInputClass} font-mono text-xs`} />
          </div>
        ))}
      </div>

      <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
        <input type="checkbox" checked={upgradeInsecure} onChange={(e) => setUpgradeInsecure(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
        Include <code className="font-mono text-xs">upgrade-insecure-requests</code>
      </label>

      <div className="space-y-3">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className={secLabelClass}>HTTP Response Header</span>
            <CopyButton text={headerLine} label="Copy Header" />
          </div>
          <textarea readOnly rows={3} value={headerLine} className={secMonoTextareaClass} />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className={secLabelClass}>HTML Meta Tag (note: frame-ancestors is ignored in meta tags)</span>
            <CopyButton text={metaTag} label="Copy Meta" />
          </div>
          <textarea readOnly rows={3} value={metaTag} className={secMonoTextareaClass} />
        </div>
      </div>

      <SecPrivacyNote>
        Test policies in <code className="font-mono text-xs">Content-Security-Policy-Report-Only</code> mode before enforcing in production.
      </SecPrivacyNote>
    </div>
  );
}

// 36. CSP Evaluator
export function CspEvaluatorTool() {
  const [policy, setPolicy] = useState("default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.example.com; img-src 'self' data:");
  const [result, setResult] = useState<ReturnType<typeof evaluateCsp> | null>(null);
  const [error, setError] = useState('');

  const run = () => {
    setError('');
    try {
      setResult(evaluateCsp(policy));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to evaluate CSP.');
      setResult(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <label htmlFor="cspe-in" className={secLabelClass}>Content-Security-Policy String</label>
        <textarea id="cspe-in" rows={4} value={policy} onChange={(e) => setPolicy(e.target.value)} className={secMonoTextareaClass} />
      </div>

      <SecActions
        onRun={run}
        runLabel="Evaluate Policy"
        copyText={result ? JSON.stringify(result, null, 2) : undefined}
        onClear={() => { setPolicy(''); setResult(null); setError(''); }}
      />
      <SecError message={error} />

      {result && (
        <div className="space-y-4">
          <SecStatGrid
            stats={[
              { label: 'Policy Score', value: `${result.score}/100` },
              { label: 'Directives', value: Object.keys(result.directives).length },
              { label: 'High Risks', value: result.findings.filter((f) => f.severity === 'high').length },
              { label: 'Medium/Low', value: result.findings.filter((f) => f.severity === 'medium' || f.severity === 'low').length },
            ]}
          />
          <div className="space-y-2.5">
            {result.findings.map((f, idx) => (
              <div key={idx} className={`p-3.5 rounded-lg border text-sm ${f.severity === 'high' ? 'border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200' : f.severity === 'medium' ? 'border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200' : f.severity === 'pass' ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200' : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-slate-800 dark:text-slate-200'}`}>
                <span className="font-mono font-semibold mr-2">[{f.directive}]</span>
                <span>{f.message}</span>
              </div>
            ))}
          </div>
          <SecWarning>
            Automated CSP checks flag common misconfigurations (unsafe-inline, unsafe-eval, wildcards, missing directives) but do not constitute formal security certification.
          </SecWarning>
        </div>
      )}
    </div>
  );
}

// 37. SRI Hash Generator
export function SriHashGeneratorTool() {
  const [algorithm, setAlgorithm] = useState<'SHA-256' | 'SHA-384' | 'SHA-512'>('SHA-384');
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('');
  const [result, setResult] = useState<Awaited<ReturnType<typeof computeSriHash>> | null>(null);
  const [error, setError] = useState('');

  const runFromText = async () => {
    setError('');
    try {
      if (!text) {
        setError('Paste script/CSS content or upload a local file.');
        return;
      }
      setFileName('');
      setResult(await computeSriHash(new TextEncoder().encode(text), algorithm));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'SRI generation failed.');
    }
  };

  const handleFile = async (file: File | undefined) => {
    setError('');
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) {
      setError('Please select a file smaller than 50 MB.');
      return;
    }
    try {
      const buf = await file.arrayBuffer();
      setFileName(file.name);
      setResult(await computeSriHash(new Uint8Array(buf), algorithm));
    } catch {
      setError('Unable to read file.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_200px] gap-4 items-end">
        <label className="flex flex-col items-center justify-center gap-1.5 px-4 py-5 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 hover:border-slate-500 cursor-pointer">
          <Upload className="w-5 h-5 text-slate-500" />
          <span className="text-sm font-medium text-slate-800 dark:text-slate-200">{fileName || 'Upload JS / CSS file'}</span>
          <input type="file" className="sr-only" onChange={(e) => { void handleFile(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        <div className="space-y-1.5">
          <label htmlFor="sri-alg" className={secLabelClass}>Hash Algorithm</label>
          <select id="sri-alg" value={algorithm} onChange={(e) => setAlgorithm(e.target.value as 'SHA-256' | 'SHA-384' | 'SHA-512')} className={secInputClass}>
            <option value="SHA-384">SHA-384 (recommended)</option>
            <option value="SHA-256">SHA-256</option>
            <option value="SHA-512">SHA-512</option>
          </select>
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="sri-txt" className={secLabelClass}>Or paste JavaScript / CSS content</label>
        <textarea id="sri-txt" rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder="console.log('hello');" className={secMonoTextareaClass} />
      </div>

      <SecActions
        onRun={() => void runFromText()}
        runLabel="Generate SRI Integrity"
        copyText={result?.integrity}
        copyLabel="Copy Integrity"
        onClear={() => { setText(''); setFileName(''); setResult(null); setError(''); }}
      />
      <SecError message={error} />

      {result && (
        <SecKvTable
          rows={[
            { label: 'Integrity Attribute', value: result.integrity, mono: true },
            { label: 'Script Tag Example', value: result.tagScript, mono: true },
            { label: 'Stylesheet Tag Example', value: result.tagStyle, mono: true },
          ]}
        />
      )}

      <SecPrivacyNote>Subresource Integrity hashes are generated locally in your browser via Web Crypto API.</SecPrivacyNote>
    </div>
  );
}

// 38. PII Data Masker
export function PiiDataMaskerTool() {
  const [input, setInput] = useState(
    'Contact: alice.nguyen@example.com, Phone: +84 912 345 678, Card: 4532 0151 1283 0366, ID: 001095012345, IP: 192.168.14.22'
  );
  const [emails, setEmails] = useState(true);
  const [phones, setPhones] = useState(true);
  const [creditCards, setCreditCards] = useState(true);
  const [nationalIds, setNationalIds] = useState(true);
  const [ipv4, setIpv4] = useState(true);
  const [customPattern, setCustomPattern] = useState('');

  const { masked, counts, error } = useMemo(() => {
    try {
      const r = maskPiiText(input, { emails, phones, creditCards, nationalIds, ipv4, customPattern });
      return { ...r, error: '' };
    } catch (e) {
      return { masked: '', counts: {} as Record<string, number>, error: e instanceof Error ? e.message : 'Masking failed.' };
    }
  }, [input, emails, phones, creditCards, nationalIds, ipv4, customPattern]);

  const totalMatches = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <label htmlFor="pii-in" className={secLabelClass}>Input Text (logs, support tickets, exports)</label>
        <textarea id="pii-in" rows={5} value={input} onChange={(e) => setInput(e.target.value)} className={secMonoTextareaClass} />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        {[
          { label: 'Emails', checked: emails, set: setEmails },
          { label: 'Phone Numbers', checked: phones, set: setPhones },
          { label: 'Card Numbers', checked: creditCards, set: setCreditCards },
          { label: 'IDs / SSN / CCCD', checked: nationalIds, set: setNationalIds },
          { label: 'IPv4 Addresses', checked: ipv4, set: setIpv4 },
        ].map((o) => (
          <label key={o.label} className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer text-xs sm:text-sm">
            <input type="checkbox" checked={o.checked} onChange={(e) => o.set(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
            <span>{o.label}</span>
          </label>
        ))}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="pii-rx" className={secLabelClass}>Custom Regex Rule (optional)</label>
        <input id="pii-rx" type="text" value={customPattern} onChange={(e) => setCustomPattern(e.target.value)} placeholder="e.g. ORD-\d{6}" className={`${secInputClass} font-mono`} />
      </div>

      <SecError message={error} />
      <SecActions
        copyText={masked}
        copyLabel="Copy Masked Text"
        downloadFilename="masked-output.txt"
        downloadContent={masked}
        onClear={() => { setInput(''); setCustomPattern(''); }}
      />

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span className={secLabelClass}>Sanitized Output</span>
          <span className="font-mono tabular-nums">{totalMatches} pattern(s) masked</span>
        </div>
        <textarea readOnly rows={5} value={masked} className={secMonoTextareaClass} />
      </div>

      <SecPrivacyNote>
        Masking happens strictly inside your browser. Always manually review sensitive documents before sharing — regex masking may miss unstructured names or addresses.
      </SecPrivacyNote>
    </div>
  );
}

// 39. Email Masker
export function EmailMaskerTool() {
  const [input, setInput] = useState('nguyen.van.an@company.vn\nalice@example.com\nsupport@quangtoolbox.org');
  const [keepStart, setKeepStart] = useState(2);
  const [keepEnd, setKeepEnd] = useState(1);
  const [maskDomain, setMaskDomain] = useState(false);
  const [maskChar, setMaskChar] = useState('*');

  const output = useMemo(
    () =>
      input
        .split(/\r?\n/)
        .map((line) => (line.trim() ? maskEmailAddress(line, { keepStart, keepEnd, maskDomain, maskChar }) : ''))
        .join('\n'),
    [input, keepStart, keepEnd, maskDomain, maskChar]
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-end">
        <div className="space-y-1.5">
          <label htmlFor="em-start" className={secLabelClass}>Keep Start Chars</label>
          <input id="em-start" type="number" min={0} max={8} value={keepStart} onChange={(e) => setKeepStart(Number(e.target.value) || 0)} className={`${secInputClass} font-mono tabular-nums`} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="em-end" className={secLabelClass}>Keep End Chars</label>
          <input id="em-end" type="number" min={0} max={8} value={keepEnd} onChange={(e) => setKeepEnd(Number(e.target.value) || 0)} className={`${secInputClass} font-mono tabular-nums`} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="em-ch" className={secLabelClass}>Mask Character</label>
          <select id="em-ch" value={maskChar} onChange={(e) => setMaskChar(e.target.value)} className={secInputClass}>
            <option value="*">Asterisk (*)</option>
            <option value="•">Bullet (•)</option>
            <option value="x">Letter (x)</option>
          </select>
        </div>
        <label className="flex items-center gap-2 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer text-sm">
          <input type="checkbox" checked={maskDomain} onChange={(e) => setMaskDomain(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
          <span>Mask domain</span>
        </label>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="em-in" className={secLabelClass}>Email Addresses (one per line)</label>
          <textarea id="em-in" rows={6} value={input} onChange={(e) => setInput(e.target.value)} className={secMonoTextareaClass} />
        </div>
        <div className="space-y-1.5">
          <span className={secLabelClass}>Masked Output</span>
          <textarea readOnly rows={6} value={output} className={secMonoTextareaClass} />
        </div>
      </div>

      <SecActions
        copyText={output}
        copyLabel="Copy Masked Emails"
        downloadFilename="masked-emails.txt"
        downloadContent={output}
        onClear={() => setInput('')}
      />

      <SecPrivacyNote>Bulk email masking runs entirely offline in your browser — no addresses leave your device.</SecPrivacyNote>
    </div>
  );
}
