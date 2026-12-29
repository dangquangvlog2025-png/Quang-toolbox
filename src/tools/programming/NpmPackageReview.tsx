import { useState, type FormEvent } from 'react';
import { AlertTriangle, ExternalLink, Loader2, Package, Search } from 'lucide-react';

interface NpmMetadata {
  name: string;
  description: string;
  latestVersion: string;
  license: string;
  deprecated?: string;
  repository?: string;
  homepage?: string;
  modified?: string;
  weeklyDownloads: number | null;
  dependencies: Record<string, string>;
}

function normalizeRepoUrl(url?: string): string | undefined {
  if (!url) return undefined;
  let cleaned = url.replace(/^git\+/, '').replace(/\.git$/, '');
  if (cleaned.startsWith('git://')) cleaned = 'https://' + cleaned.slice(6);
  if (cleaned.startsWith('ssh://git@github.com/')) cleaned = 'https://github.com/' + cleaned.slice(19);
  if (cleaned.startsWith('http://') || cleaned.startsWith('https://')) return cleaned;
  return undefined;
}

export default function NpmPackageReview() {
  const [query, setQuery] = useState('react');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState<NpmMetadata | null>(null);

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    const pkg = query.trim().toLowerCase();
    if (!pkg) {
      setError('Enter an NPM package name to inspect.');
      return;
    }

    setLoading(true);
    setError('');
    setData(null);

    try {
      const encoded = encodeURIComponent(pkg).replace('%40', '@');
      const [regRes, dlRes] = await Promise.all([
        fetch(`https://registry.npmjs.org/${encoded}`),
        fetch(`https://api.npmjs.org/downloads/point/last-week/${encoded}`).catch(() => null),
      ]);

      if (!regRes.ok) {
        if (regRes.status === 404) {
          throw new Error(`Package "${pkg}" was not found on the NPM registry.`);
        }
        throw new Error(`NPM registry returned HTTP ${regRes.status}. Please try again.`);
      }

      const reg = await regRes.json();
      const latestTag = reg['dist-tags']?.latest;
      const latestMeta = latestTag ? reg.versions?.[latestTag] : undefined;

      let weeklyDownloads: number | null = null;
      if (dlRes && dlRes.ok) {
        const dlJson = await dlRes.json();
        if (typeof dlJson.downloads === 'number') {
          weeklyDownloads = dlJson.downloads;
        }
      }

      const licenseVal =
        typeof reg.license === 'string'
          ? reg.license
          : typeof latestMeta?.license === 'string'
          ? latestMeta.license
          : latestMeta?.license?.type || 'Not specified';

      const repoRaw =
        typeof reg.repository === 'string'
          ? reg.repository
          : reg.repository?.url || latestMeta?.repository?.url;

      setData({
        name: reg.name || pkg,
        description: reg.description || latestMeta?.description || 'No description provided.',
        latestVersion: latestTag || 'Unknown',
        license: licenseVal,
        deprecated: latestMeta?.deprecated,
        repository: normalizeRepoUrl(repoRaw),
        homepage: typeof reg.homepage === 'string' ? reg.homepage : undefined,
        modified: reg.time?.modified,
        weeklyDownloads,
        dependencies: latestMeta?.dependencies || {},
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch package details.');
    } finally {
      setLoading(false);
    }
  };

  const depEntries = data ? Object.entries(data.dependencies) : [];

  return (
    <div className="space-y-6">
      <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. react, express, axios, lodash"
            aria-label="NPM package name"
            className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-slate-900 dark:focus:border-blue-500"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Package className="w-4 h-4" />}
          Review Package
        </button>
      </form>

      {error && (
        <div className="p-4 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-sm text-rose-700 dark:text-rose-300" role="alert">
          {error}
        </div>
      )}

      {!data && !loading && !error && (
        <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
          Enter any public NPM package name and click Review Package to fetch live registry details.
        </div>
      )}

      {data && (
        <div className="space-y-6">
          {data.deprecated && (
            <div className="flex items-start gap-3 p-4 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-sm text-amber-900 dark:text-amber-200">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <strong>Deprecated package:</strong> {data.deprecated}
              </div>
            </div>
          )}

          <div className="space-y-2 pb-5 border-b border-slate-200 dark:border-slate-800">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">{data.name}</h2>
              <span className="font-mono text-sm font-semibold text-slate-700 dark:text-slate-300">
                v{data.latestVersion}
              </span>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400">{data.description}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
              <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Weekly Downloads</div>
              <div className="font-mono text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                {data.weeklyDownloads !== null ? data.weeklyDownloads.toLocaleString() : 'Unavailable'}
              </div>
            </div>
            <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
              <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">License</div>
              <div className="font-mono text-lg font-semibold text-slate-900 dark:text-white">{data.license}</div>
            </div>
            <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
              <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Dependencies</div>
              <div className="font-mono text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                {depEntries.length}
              </div>
            </div>
            <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
              <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Last Updated</div>
              <div className="font-mono text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                {data.modified ? new Date(data.modified).toLocaleDateString() : 'Unknown'}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            {data.repository && (
              <a
                href={data.repository}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Repository <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            {data.homepage && (
              <a
                href={data.homepage}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Homepage <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            <a
              href={`https://www.npmjs.com/package/${data.name}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              View on NPM <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Direct dependencies ({depEntries.length})
            </h3>
            {depEntries.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">Zero runtime dependencies.</p>
            ) : (
              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-left text-xs text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Package</th>
                      <th className="px-4 py-2.5 font-medium text-right">Version range</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                    {depEntries.map(([dep, ver]) => (
                      <tr key={dep}>
                        <td className="px-4 py-2 text-slate-800 dark:text-slate-200">{dep}</td>
                        <td className="px-4 py-2 text-right text-slate-500 dark:text-slate-400 tabular-nums">{ver}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
