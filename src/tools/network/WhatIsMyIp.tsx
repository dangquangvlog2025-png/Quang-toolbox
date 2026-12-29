import { useState, useEffect, useCallback } from 'react';
import { Loader2, RefreshCw, ShieldCheck } from 'lucide-react';
import { CopyButton } from '../../components/ui/CopyButton';

interface IpInfo {
  ipv4: string;
  ipv6: string;
  isp: string;
  city: string;
  region: string;
  country: string;
  timezone: string;
}

export default function WhatIsMyIp() {
  const [info, setInfo] = useState<IpInfo>({
    ipv4: '',
    ipv6: '',
    isp: '',
    city: '',
    region: '',
    country: '',
    timezone: '',
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchIp = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [v4Res, v6Res, geoRes] = await Promise.allSettled([
        fetch('https://api.ipify.org?format=json').then((r) => r.json()),
        fetch('https://api64.ipify.org?format=json').then((r) => r.json()),
        fetch('https://ipapi.co/json/').then((r) => (r.ok ? r.json() : null)),
      ]);

      const ipv4 = v4Res.status === 'fulfilled' ? v4Res.value?.ip || '' : '';
      const raw64 = v6Res.status === 'fulfilled' ? v6Res.value?.ip || '' : '';
      const ipv6 = raw64.includes(':') ? raw64 : '';
      const geo = geoRes.status === 'fulfilled' ? geoRes.value : null;

      if (!ipv4 && !ipv6 && !geo?.ip) {
        throw new Error('Could not reach IP lookup services. Please check your connection or ad blocker.');
      }

      setInfo({
        ipv4: ipv4 || (geo?.ip && !geo.ip.includes(':') ? geo.ip : 'Not detected'),
        ipv6: ipv6 || (geo?.ip && geo.ip.includes(':') ? geo.ip : 'Not detected'),
        isp: geo?.org || geo?.asn || 'Unavailable',
        city: geo?.city || 'Unavailable',
        region: geo?.region || '',
        country: geo?.country_name || 'Unavailable',
        timezone: geo?.timezone || 'Unavailable',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to determine public IP.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchIp();
  }, [fetchIp]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm text-slate-500 dark:text-slate-400">Live public network lookup</span>
        <button
          type="button"
          onClick={fetchIp}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          Refresh
        </button>
      </div>

      {error && (
        <div role="alert" className="p-4 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-5 rounded-xl bg-slate-900 dark:bg-blue-600 text-white flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs text-slate-300 dark:text-blue-100 mb-1">Public IPv4 Address</div>
            <div className="font-mono text-2xl font-bold truncate tabular-nums">
              {loading ? 'Detecting...' : info.ipv4 || '—'}
            </div>
          </div>
          {info.ipv4 && info.ipv4 !== 'Not detected' && (
            <CopyButton text={info.ipv4} variant="default" className="!bg-white/10 !text-white !border-white/20 hover:!bg-white/20" />
          )}
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Public IPv6 Address</div>
            <div className="font-mono text-lg font-bold text-slate-900 dark:text-white truncate tabular-nums">
              {loading ? 'Detecting...' : info.ipv6 || '—'}
            </div>
          </div>
          {info.ipv6 && info.ipv6 !== 'Not detected' && <CopyButton text={info.ipv6} />}
        </div>
      </div>

      <dl className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden text-sm">
        {[
          { label: 'ISP / Organization', value: info.isp },
          { label: 'Approximate Location', value: info.city !== 'Unavailable' ? [info.city, info.region, info.country].filter(Boolean).join(', ') : 'Unavailable' },
          { label: 'Time Zone', value: info.timezone },
        ].map((row) => (
          <div key={row.label} className="px-5 py-3.5 flex flex-col sm:flex-row sm:justify-between gap-1 bg-white dark:bg-slate-950">
            <dt className="text-slate-500 dark:text-slate-400">{row.label}</dt>
            <dd className="font-mono text-slate-900 dark:text-white">{loading ? '...' : row.value || '—'}</dd>
          </div>
        ))}
      </dl>

      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
        <span>Privacy note: IP lookup requests are made directly from your browser. QUANG TOOLBOX never logs or stores your IP address.</span>
      </div>
    </div>
  );
}
