import { useState, useEffect, useRef, type ChangeEvent } from 'react';
import QRCode from 'qrcode';
import { Download, Upload, X } from 'lucide-react';
import { downloadDataUrl, downloadTextFile } from '../../utils/browser';

type PayloadType = 'text' | 'email' | 'wifi' | 'phone' | 'vcard';

export default function QrCodeGenerator() {
  const [type, setType] = useState<PayloadType>('text');
  const [text, setText] = useState('https://quangtoolbox.example');
  const [emailTo, setEmailTo] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [wifiSsid, setWifiSsid] = useState('');
  const [wifiPass, setWifiPass] = useState('');
  const [wifiEnc, setWifiEnc] = useState<'WPA' | 'WEP' | 'nopass'>('WPA');
  const [phone, setPhone] = useState('');
  const [vcName, setVcName] = useState('');
  const [vcPhone, setVcPhone] = useState('');
  const [vcEmail, setVcEmail] = useState('');
  const [vcOrg, setVcOrg] = useState('');
  const [vcUrl, setVcUrl] = useState('');
  const [size, setSize] = useState(320);
  const [exportScale, setExportScale] = useState<1 | 2 | 4>(2);
  const [fg, setFg] = useState('#0f172a');
  const [bg, setBg] = useState('#ffffff');
  const [logoUrl, setLogoUrl] = useState('');
  const [svgStr, setSvgStr] = useState('');
  const [error, setError] = useState('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const vcardPayload = (() => {
    const clean = (v: string) => v.replace(/[\r\n]+/g, ' ').trim();
    const lines = ['BEGIN:VCARD', 'VERSION:3.0'];
    if (clean(vcName)) {
      lines.push(`FN:${clean(vcName)}`);
      lines.push(`N:${clean(vcName)};;;;`);
    }
    if (clean(vcOrg)) lines.push(`ORG:${clean(vcOrg)}`);
    if (clean(vcPhone)) lines.push(`TEL;TYPE=CELL:${clean(vcPhone)}`);
    if (clean(vcEmail)) lines.push(`EMAIL:${clean(vcEmail)}`);
    if (clean(vcUrl)) lines.push(`URL:${clean(vcUrl)}`);
    lines.push('END:VCARD');
    return vcName.trim() || vcPhone.trim() || vcEmail.trim() ? lines.join('\n') : '';
  })();

  const payload =
    type === 'text'
      ? text
      : type === 'email'
      ? `mailto:${emailTo}${emailSubject ? `?subject=${encodeURIComponent(emailSubject)}` : ''}`
      : type === 'wifi'
      ? `WIFI:T:${wifiEnc};S:${wifiSsid};P:${wifiPass};;`
      : type === 'vcard'
      ? vcardPayload
      : `tel:${phone}`;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!payload.trim() || payload === 'mailto:' || payload === 'tel:') {
      setError('Enter content to generate a QR code.');
      setSvgStr('');
      return;
    }

    let cancelled = false;
    QRCode.toCanvas(
      canvas,
      payload,
      {
        width: size,
        margin: 2,
        errorCorrectionLevel: logoUrl ? 'H' : 'M',
        color: { dark: fg, light: bg },
      },
      (err) => {
        if (cancelled) return;
        if (err) {
          setError('Unable to encode this payload into a QR code.');
          return;
        }
        setError('');
        if (logoUrl) {
          const ctx = canvas.getContext('2d');
          const img = new Image();
          img.onload = () => {
            if (!ctx || cancelled) return;
            const logoSize = Math.floor(size * 0.2);
            const lx = (size - logoSize) / 2;
            const ly = (size - logoSize) / 2;
            ctx.fillStyle = bg;
            ctx.fillRect(lx - 4, ly - 4, logoSize + 8, logoSize + 8);
            ctx.drawImage(img, lx, ly, logoSize, logoSize);
          };
          img.src = logoUrl;
        }
      }
    );

    QRCode.toString(payload, {
      type: 'svg',
      width: size,
      margin: 2,
      errorCorrectionLevel: logoUrl ? 'H' : 'M',
      color: { dark: fg, light: bg },
    })
      .then((s) => {
        if (!cancelled) setSvgStr(s);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [payload, size, fg, bg, logoUrl]);

  const handleLogo = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => setLogoUrl(String(reader.result));
    reader.readAsDataURL(file);
  };

  const handleExportPng = async () => {
    if (!payload.trim() || error) return;
    const outSize = size * exportScale;
    const offscreen = document.createElement('canvas');
    try {
      await QRCode.toCanvas(offscreen, payload, {
        width: outSize,
        margin: 2,
        errorCorrectionLevel: logoUrl ? 'H' : 'M',
        color: { dark: fg, light: bg },
      });
      if (logoUrl) {
        await new Promise<void>((resolve) => {
          const ctx = offscreen.getContext('2d');
          const img = new Image();
          img.onload = () => {
            if (ctx) {
              const logoSize = Math.floor(outSize * 0.2);
              const lx = (outSize - logoSize) / 2;
              const ly = (outSize - logoSize) / 2;
              const pad = Math.round(4 * exportScale);
              ctx.fillStyle = bg;
              ctx.fillRect(lx - pad, ly - pad, logoSize + pad * 2, logoSize + pad * 2);
              ctx.drawImage(img, lx, ly, logoSize, logoSize);
            }
            resolve();
          };
          img.onerror = () => resolve();
          img.src = logoUrl;
        });
      }
      downloadDataUrl(`qr-code-${outSize}px.png`, offscreen.toDataURL('image/png'));
    } catch {
      if (canvasRef.current) {
        downloadDataUrl('qr-code.png', canvasRef.current.toDataURL('image/png'));
      }
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 space-y-5">
        <div className="inline-flex flex-wrap gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          {([
            { id: 'text', label: 'Text / URL' },
            { id: 'email', label: 'Email' },
            { id: 'wifi', label: 'WiFi' },
            { id: 'phone', label: 'Phone' },
            { id: 'vcard', label: 'vCard' },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setType(tab.id)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                type === tab.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {type === 'text' && (
          <textarea
            rows={4}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="https://example.com or any text"
            className="w-full p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
          />
        )}
        {type === 'email' && (
          <div className="space-y-3">
            <input type="email" value={emailTo} onChange={(e) => setEmailTo(e.target.value)} placeholder="recipient@example.com" className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
            <input type="text" value={emailSubject} onChange={(e) => setEmailSubject(e.target.value)} placeholder="Subject (optional)" className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
          </div>
        )}
        {type === 'wifi' && (
          <div className="space-y-3">
            <input type="text" value={wifiSsid} onChange={(e) => setWifiSsid(e.target.value)} placeholder="WiFi Network Name (SSID)" className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
            <input type="text" value={wifiPass} onChange={(e) => setWifiPass(e.target.value)} placeholder="Password" className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
            <select value={wifiEnc} onChange={(e) => setWifiEnc(e.target.value as 'WPA' | 'WEP' | 'nopass')} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm">
              <option value="WPA">WPA / WPA2</option>
              <option value="WEP">WEP</option>
              <option value="nopass">None (Open)</option>
            </select>
          </div>
        )}
        {type === 'phone' && (
          <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+84901234567" className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm" />
        )}
        {type === 'vcard' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input type="text" value={vcName} onChange={(e) => setVcName(e.target.value)} placeholder="Full Name *" className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm sm:col-span-2" />
            <input type="tel" value={vcPhone} onChange={(e) => setVcPhone(e.target.value)} placeholder="Phone Number" className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
            <input type="email" value={vcEmail} onChange={(e) => setVcEmail(e.target.value)} placeholder="Email Address" className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
            <input type="text" value={vcOrg} onChange={(e) => setVcOrg(e.target.value)} placeholder="Organization / Company" className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
            <input type="url" value={vcUrl} onChange={(e) => setVcUrl(e.target.value)} placeholder="Website (https://...)" className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="space-y-1">
            <label htmlFor="qr-size" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Preview ({size}px)
            </label>
            <input id="qr-size" type="range" min={160} max={640} step={20} value={size} onChange={(e) => setSize(Number(e.target.value))} className="w-full accent-slate-900 dark:accent-blue-500" />
          </div>
          <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
            Export Scale
            <select
              value={exportScale}
              onChange={(e) => setExportScale(Number(e.target.value) as 1 | 2 | 4)}
              className="w-full h-9 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs tabular-nums"
            >
              <option value={1}>1× ({size}px)</option>
              <option value={2}>2× ({size * 2}px)</option>
              <option value={4}>4× ({size * 4}px)</option>
            </select>
          </label>
          <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
            Foreground
            <input type="color" value={fg} onChange={(e) => setFg(e.target.value)} className="w-full h-9 rounded cursor-pointer" />
          </label>
          <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
            Background
            <input type="color" value={bg} onChange={(e) => setBg(e.target.value)} className="w-full h-9 rounded cursor-pointer" />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800">
            <Upload className="w-4 h-4" />
            {logoUrl ? 'Change Center Logo' : 'Add Center Logo'}
            <input type="file" accept="image/*" onChange={handleLogo} className="hidden" />
          </label>
          {logoUrl && (
            <button type="button" onClick={() => setLogoUrl('')} className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer">
              <X className="w-3.5 h-3.5" /> Remove Logo
            </button>
          )}
        </div>
      </div>

      <div className="lg:col-span-5 flex flex-col items-center gap-4">
        <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white flex items-center justify-center min-h-[280px] w-full">
          {error ? (
            <p className="text-sm text-rose-600">{error}</p>
          ) : (
            <canvas ref={canvasRef} className="max-w-full h-auto" />
          )}
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={!!error}
            onClick={handleExportPng}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-4 h-4" /> PNG ({exportScale}×)
          </button>
          <button
            type="button"
            disabled={!svgStr || !!error}
            onClick={() => downloadTextFile('qr-code.svg', svgStr, 'image/svg+xml;charset=utf-8')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-medium disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-4 h-4" /> SVG
          </button>
        </div>
      </div>
    </div>
  );
}
