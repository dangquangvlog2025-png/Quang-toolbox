import { useState } from 'react';
import { CheckCircle2, Eye, EyeOff, ShieldAlert, XCircle } from 'lucide-react';
import {
  aesGcmDecrypt,
  aesGcmEncrypt,
  generateRsaKeyPair,
  jwtDecode,
  jwtEncode,
  jwtVerifyHmac,
  rsaOaepDecrypt,
  rsaOaepEncrypt,
  type JwtHmacAlg,
} from '../../utils/securityCrypto';
import { CopyButton } from '../../components/ui/CopyButton';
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

// 27. AES Encryption (AES-256-GCM + PBKDF2)
export function AesEncryptionTool() {
  const [plaintext, setPlaintext] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [iterations, setIterations] = useState(210000);
  const [format, setFormat] = useState<'compact' | 'json'>('compact');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ json: string; compact: string } | null>(null);

  const run = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await aesGcmEncrypt(plaintext, password, iterations);
      setResult({ json: res.json, compact: res.compact });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Encryption failed.');
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  const output = result ? (format === 'compact' ? result.compact : result.json) : '';

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <label htmlFor="aes-enc-pt" className={secLabelClass}>Plaintext message</label>
        <textarea id="aes-enc-pt" rows={5} value={plaintext} onChange={(e) => setPlaintext(e.target.value)} placeholder="Enter sensitive text to encrypt locally..." className={secMonoTextareaClass} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="aes-enc-pw" className={secLabelClass}>Passphrase</label>
          <div className="relative">
            <input id="aes-enc-pw" type={visible ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="off" placeholder="Use a strong passphrase..." className={`${secInputClass} font-mono pr-11`} />
            <button type="button" onClick={() => setVisible((v) => !v)} aria-label={visible ? 'Hide passphrase' : 'Show passphrase'} className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 cursor-pointer">
              {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="aes-enc-it" className={secLabelClass}>PBKDF2 Iterations</label>
          <input id="aes-enc-it" type="number" min={10000} max={1000000} step={10000} value={iterations} onChange={(e) => setIterations(Number(e.target.value) || 210000)} className={`${secInputClass} font-mono tabular-nums`} />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          {(['compact', 'json'] as const).map((f) => (
            <button key={f} type="button" onClick={() => setFormat(f)} className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${format === f ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}>
              {f === 'compact' ? 'Compact Base64URL' : 'JSON Envelope'}
            </button>
          ))}
        </div>
        <SecActions
          onRun={() => void run()}
          runLabel={loading ? 'Encrypting...' : 'Encrypt (AES-256-GCM)'}
          loading={loading}
          copyText={output}
          copyLabel="Copy Ciphertext"
          downloadFilename={format === 'json' ? 'encrypted.aes.json' : 'encrypted.aes.txt'}
          downloadContent={output}
          onClear={() => { setPlaintext(''); setPassword(''); setResult(null); setError(''); }}
        />
      </div>

      <SecError message={error} />

      {output && (
        <div className="space-y-1.5">
          <span className={secLabelClass}>Encrypted Payload (includes random salt &amp; IV + authentication tag)</span>
          <textarea readOnly rows={format === 'json' ? 9 : 5} value={output} className={secMonoTextareaClass} />
        </div>
      )}

      <SecPrivacyNote>
        Uses authenticated AES-256-GCM with a unique random 16-byte salt and 12-byte IV on every run. Losing your passphrase makes recovery impossible.
      </SecPrivacyNote>
    </div>
  );
}

// 28. AES Decryption (AES-256-GCM)
export function AesDecryptionTool() {
  const [payload, setPayload] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [plaintext, setPlaintext] = useState('');

  const run = async () => {
    setError('');
    setLoading(true);
    try {
      const pt = await aesGcmDecrypt(payload, password);
      setPlaintext(pt);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Decryption failed.');
      setPlaintext('');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <label htmlFor="aes-dec-in" className={secLabelClass}>Encrypted AES-256-GCM payload (compact or JSON envelope)</label>
        <textarea id="aes-dec-in" rows={5} value={payload} onChange={(e) => setPayload(e.target.value)} placeholder="Paste encrypted output from AES Encryption..." className={secMonoTextareaClass} />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="aes-dec-pw" className={secLabelClass}>Passphrase</label>
        <div className="relative">
          <input id="aes-dec-pw" type={visible ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="off" placeholder="Enter decryption passphrase..." className={`${secInputClass} font-mono pr-11`} />
          <button type="button" onClick={() => setVisible((v) => !v)} aria-label={visible ? 'Hide passphrase' : 'Show passphrase'} className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 cursor-pointer">
            {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <SecActions
        onRun={() => void run()}
        runLabel={loading ? 'Decrypting...' : 'Decrypt Payload'}
        loading={loading}
        copyText={plaintext}
        copyLabel="Copy Plaintext"
        downloadFilename="decrypted.txt"
        downloadContent={plaintext}
        onClear={() => { setPayload(''); setPassword(''); setPlaintext(''); setError(''); }}
      />
      <SecError message={error} />

      {plaintext !== '' && !error && (
        <div className="space-y-1.5">
          <span className={secLabelClass}>Verified Decrypted Plaintext</span>
          <textarea readOnly rows={5} value={plaintext} className={secMonoTextareaClass} />
        </div>
      )}

      <SecPrivacyNote>
        AES-GCM verifies data authenticity automatically — wrong passphrases or modified bytes are rejected immediately.
      </SecPrivacyNote>
    </div>
  );
}

// 29. RSA Key Generator
export function RsaKeyGeneratorTool() {
  const [bits, setBits] = useState<2048 | 3072 | 4096>(2048);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [pair, setPair] = useState<Awaited<ReturnType<typeof generateRsaKeyPair>> | null>(null);

  const run = async () => {
    setError('');
    setLoading(true);
    try {
      setPair(await generateRsaKeyPair(bits));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Key pair generation failed.');
      setPair(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-1.5 w-48">
          <label htmlFor="rsa-bits" className={secLabelClass}>Key Size (Modulus)</label>
          <select id="rsa-bits" value={bits} onChange={(e) => setBits(Number(e.target.value) as 2048 | 3072 | 4096)} className={secInputClass}>
            <option value={2048}>2048-bit (Fast &amp; standard)</option>
            <option value={3072}>3072-bit (High security)</option>
            <option value={4096}>4096-bit (Slower generation)</option>
          </select>
        </div>
        <SecActions
          onRun={() => void run()}
          runLabel={loading ? 'Generating keys...' : 'Generate RSA Key Pair'}
          loading={loading}
          onClear={() => { setPair(null); setError(''); }}
        />
      </div>

      <SecError message={error} />

      {pair && (
        <div className="space-y-4">
          <SecKvTable
            rows={[
              { label: 'Algorithm', value: `RSA-OAEP (SHA-256), ${pair.modulusLength}-bit`, mono: true },
              { label: 'Max Direct Encrypt Payload', value: `${pair.maxOaepSha256Bytes} bytes`, mono: true },
              { label: 'Public Key SHA-256 Fingerprint', value: pair.fingerprint256, mono: true },
            ]}
          />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className={secLabelClass}>Public Key (SPKI PEM)</span>
                <CopyButton text={pair.publicKeyPem} label="Copy Public" />
              </div>
              <textarea readOnly rows={9} value={pair.publicKeyPem} className={secMonoTextareaClass} />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className={secLabelClass}>Private Key (PKCS#8 PEM)</span>
                <CopyButton text={pair.privateKeyPem} label="Copy Private" />
              </div>
              <textarea readOnly rows={9} value={pair.privateKeyPem} className={secMonoTextareaClass} />
            </div>
          </div>
          <SecWarning>
            Keep the <strong>Private Key</strong> strictly confidential. Share only the Public Key. Keys are generated locally inside Web Crypto and never leave your device.
          </SecWarning>
        </div>
      )}
    </div>
  );
}

// 30. RSA Encryption / Decryption
export function RsaEncryptDecryptTool() {
  const [mode, setMode] = useState<'encrypt' | 'decrypt'>('encrypt');
  const [keyPem, setKeyPem] = useState('');
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const run = async () => {
    setError('');
    setLoading(true);
    try {
      const res = mode === 'encrypt'
        ? await rsaOaepEncrypt(keyPem, input)
        : await rsaOaepDecrypt(keyPem, input);
      setOutput(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'RSA operation failed.');
      setOutput('');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
        {(['encrypt', 'decrypt'] as const).map((m) => (
          <button key={m} type="button" onClick={() => { setMode(m); setOutput(''); setError(''); }} className={`px-4 py-1.5 text-xs font-medium rounded-md cursor-pointer ${mode === m ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}>
            {m === 'encrypt' ? 'Encrypt (Public Key)' : 'Decrypt (Private Key)'}
          </button>
        ))}
      </div>

      <SecWarning>
        RSA-OAEP (SHA-256) can only encrypt short payloads directly — e.g., <strong>190 bytes</strong> for a 2048-bit key or <strong>446 bytes</strong> for a 4096-bit key. For larger data, encrypt the payload with AES-256-GCM and wrap the AES key with RSA.
      </SecWarning>

      <div className="space-y-1.5">
        <label htmlFor="rsa-key" className={secLabelClass}>{mode === 'encrypt' ? 'Public Key (-----BEGIN PUBLIC KEY-----)' : 'Private Key (-----BEGIN PRIVATE KEY-----)'}</label>
        <textarea id="rsa-key" rows={6} value={keyPem} onChange={(e) => setKeyPem(e.target.value)} className={secMonoTextareaClass} />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="rsa-in" className={secLabelClass}>{mode === 'encrypt' ? 'Short Plaintext Message' : 'Base64 Ciphertext'}</label>
        <textarea id="rsa-in" rows={4} value={input} onChange={(e) => setInput(e.target.value)} className={secMonoTextareaClass} />
      </div>

      <SecActions
        onRun={() => void run()}
        runLabel={loading ? 'Processing...' : mode === 'encrypt' ? 'Encrypt with RSA-OAEP' : 'Decrypt with RSA-OAEP'}
        loading={loading}
        copyText={output}
        downloadFilename={mode === 'encrypt' ? 'rsa-cipher.txt' : 'rsa-plain.txt'}
        downloadContent={output}
        onClear={() => { setInput(''); setOutput(''); setError(''); }}
      />
      <SecError message={error} />

      {output && (
        <div className="space-y-1.5">
          <span className={secLabelClass}>{mode === 'encrypt' ? 'Base64 Ciphertext' : 'Decrypted Plaintext'}</span>
          <textarea readOnly rows={4} value={output} className={secMonoTextareaClass} />
        </div>
      )}

      <SecPrivacyNote>All RSA operations run 100% locally via Web Crypto API. Private keys are never uploaded or stored.</SecPrivacyNote>
    </div>
  );
}

// 31. JWT Encoder
export function JwtEncoderTool() {
  const [alg, setAlg] = useState<JwtHmacAlg>('HS256');
  const [payload, setPayload] = useState(() =>
    JSON.stringify(
      {
        sub: '1234567890',
        name: 'Quang User',
        role: 'developer',
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600,
      },
      null,
      2
    )
  );
  const [extraHeader, setExtraHeader] = useState('');
  const [secret, setSecret] = useState('');
  const [visible, setVisible] = useState(false);
  const [token, setToken] = useState('');
  const [error, setError] = useState('');

  const run = async () => {
    setError('');
    try {
      const jwt = await jwtEncode(payload, secret, alg, extraHeader);
      setToken(jwt);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to sign JWT.');
      setToken('');
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="space-y-1.5 lg:col-span-2">
          <label htmlFor="jwte-pl" className={secLabelClass}>Payload Claims (JSON object)</label>
          <textarea id="jwte-pl" rows={7} value={payload} onChange={(e) => setPayload(e.target.value)} className={secMonoTextareaClass} />
        </div>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="jwte-alg" className={secLabelClass}>HMAC Algorithm</label>
            <select id="jwte-alg" value={alg} onChange={(e) => setAlg(e.target.value as JwtHmacAlg)} className={secInputClass}>
              <option value="HS256">HS256 (HMAC-SHA256)</option>
              <option value="HS384">HS384 (HMAC-SHA384)</option>
              <option value="HS512">HS512 (HMAC-SHA512)</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="jwte-hdr" className={secLabelClass}>Extra Header JSON (optional)</label>
            <textarea id="jwte-hdr" rows={3} value={extraHeader} onChange={(e) => setExtraHeader(e.target.value)} placeholder='{"kid": "key-1"}' className={secMonoTextareaClass} />
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="jwte-sec" className={secLabelClass}>Signing Secret (never transmitted)</label>
        <div className="relative">
          <input id="jwte-sec" type={visible ? 'text' : 'password'} value={secret} onChange={(e) => setSecret(e.target.value)} autoComplete="off" placeholder="Enter a strong random secret (256+ bits recommended)..." className={`${secInputClass} font-mono pr-11`} />
          <button type="button" onClick={() => setVisible((v) => !v)} aria-label={visible ? 'Hide secret' : 'Show secret'} className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 cursor-pointer">
            {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <SecActions
        onRun={() => void run()}
        runLabel="Sign & Encode JWT"
        copyText={token}
        copyLabel="Copy JWT"
        downloadFilename="token.jwt.txt"
        downloadContent={token}
        onClear={() => { setToken(''); setSecret(''); setError(''); }}
      />
      <SecError message={error} />

      {token && (
        <div className="space-y-1.5">
          <span className={secLabelClass}>Signed JWT Token</span>
          <textarea readOnly rows={4} value={token} className={secMonoTextareaClass} />
        </div>
      )}

      <SecPrivacyNote>
        Signed locally with Web Crypto HMAC. Remember: JWT (JWS) payloads are Base64URL-encoded, NOT encrypted — do not place secrets or passwords in claims.
      </SecPrivacyNote>
    </div>
  );
}

// 32. JWT Decoder
export function JwtDecoderTool() {
  const [token, setToken] = useState('');
  const [secret, setSecret] = useState('');
  const [decoded, setDecoded] = useState<ReturnType<typeof jwtDecode> | null>(null);
  const [verifyResult, setVerifyResult] = useState<{ valid: boolean; reason: string } | null>(null);
  const [error, setError] = useState('');

  const runDecode = () => {
    setError('');
    setVerifyResult(null);
    try {
      setDecoded(jwtDecode(token));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to decode JWT.');
      setDecoded(null);
    }
  };

  const runVerify = async () => {
    setError('');
    try {
      const dec = jwtDecode(token);
      setDecoded(dec);
      const res = await jwtVerifyHmac(token, secret);
      setVerifyResult(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Verification failed.');
      setVerifyResult(null);
    }
  };

  return (
    <div className="space-y-5">
      <SecWarning>
        Decoding only reads the Base64URL header and payload — it does <strong>NOT</strong> prove authenticity. Use optional HMAC signature verification below (or server-side JWKS verification for RS/ES tokens) before trusting claims.
      </SecWarning>

      <div className="space-y-1.5">
        <label htmlFor="jwtd-in" className={secLabelClass}>JWT Token</label>
        <textarea id="jwtd-in" rows={4} value={token} onChange={(e) => setToken(e.target.value)} placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." className={secMonoTextareaClass} />
      </div>

      <SecActions
        onRun={runDecode}
        runLabel="Decode JWT"
        copyText={decoded ? JSON.stringify({ header: decoded.header, payload: decoded.payload }, null, 2) : undefined}
        copyLabel="Copy JSON"
        onClear={() => { setToken(''); setSecret(''); setDecoded(null); setVerifyResult(null); setError(''); }}
      />
      <SecError message={error} />

      {decoded && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <span className={secLabelClass}>Header (Unverified)</span>
              <pre className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-mono text-xs overflow-x-auto">
                {JSON.stringify(decoded.header, null, 2)}
              </pre>
            </div>
            <div className="space-y-1.5">
              <span className={secLabelClass}>Payload Claims (Unverified)</span>
              <pre className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-mono text-xs overflow-x-auto">
                {JSON.stringify(decoded.payload, null, 2)}
              </pre>
            </div>
          </div>

          <SecKvTable
            rows={[
              { label: 'Signature Status', value: <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-medium"><ShieldAlert className="w-4 h-4" /> Not yet verified</span> },
              { label: 'Algorithm (header.alg)', value: String(decoded.header.alg || 'none'), mono: true },
              { label: 'Issued At (iat)', value: decoded.issuedAt || '—', mono: true },
              { label: 'Not Before (nbf)', value: decoded.notBefore || '—', mono: true },
              { label: 'Expires At (exp)', value: decoded.expiresAt ? `${decoded.expiresAt} ${decoded.isExpired ? '(Expired)' : '(Active)'}` : '—', mono: true },
            ]}
          />

          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="text-sm font-medium text-slate-800 dark:text-slate-200">Optional: Verify HMAC Signature Locally (HS256 / HS384 / HS512)</div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input type="password" value={secret} onChange={(e) => setSecret(e.target.value)} autoComplete="off" placeholder="Enter HMAC secret key..." className={`${secInputClass} font-mono`} />
              <button type="button" onClick={() => void runVerify()} className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium hover:bg-slate-800 dark:hover:bg-blue-500 cursor-pointer whitespace-nowrap">
                Verify Signature
              </button>
            </div>
            {verifyResult && (
              <div className={`flex items-center gap-2 text-sm font-medium ${verifyResult.valid ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {verifyResult.valid ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                {verifyResult.reason}
              </div>
            )}
          </div>
        </div>
      )}

      <SecPrivacyNote>Tokens are decoded strictly in your browser and never sent to any external server.</SecPrivacyNote>
    </div>
  );
}
