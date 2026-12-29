import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Star } from 'lucide-react';
import { getToolsByCategory } from '../data/tools';
import { CATEGORY_MAP } from '../data/categories';
import { FavoriteButton } from '../components/ui/FavoriteButton';
import { SearchBar } from '../components/ui/SearchBar';
import { Breadcrumb } from '../components/ui/Breadcrumb';
import { ToolIcon } from '../components/ui/ToolIcon';
import { useToolbox } from '../context/ToolboxContext';
import { updatePageMeta } from '../utils/seo';

const SUITE_GROUPS = [
  { label: 'Organize PDF', category: 'pdf-tools' as const, subcategoryId: 'organize-pdf' },
  { label: 'Edit PDF', category: 'pdf-tools' as const, subcategoryId: 'edit-pdf' },
  { label: 'Compress & Optimize', category: 'pdf-tools' as const, subcategoryId: 'compress-optimize' },
  { label: 'Protect & Privacy', category: 'pdf-tools' as const, subcategoryId: 'protect-privacy' },
  { label: 'View & Inspect', category: 'pdf-tools' as const, subcategoryId: 'view-inspect' },
  { label: 'Convert from PDF', category: 'pdf-tools' as const, subcategoryId: 'convert-from-pdf' },
  { label: 'Desktop Workspace', category: 'pdf-tools' as const, subcategoryId: 'desktop-workspace' },
  { label: 'Invoices & E-Invoices', category: 'finance-tools' as const, subcategoryId: 'invoices-e-invoices' },
  { label: 'Image Conversion', category: 'image-tools' as const, subcategoryId: 'image-conversion' },
  { label: 'Image Processing', category: 'image-tools' as const, subcategoryId: 'image-processing' },
];

export default function SuiteDashboardPage() {
  const [activeTab, setActiveTab] = useState<string>('all');
  const [query, setQuery] = useState('');
  const { favorites } = useToolbox();

  useEffect(() => {
    updatePageMeta(
      'PDF, E-Invoice & Image Utility Suite – QUANG TOOLBOX',
      'Explore all client-side PDF, electronic invoice, image conversion, and desktop-equivalent utilities.'
    );
  }, []);

  const allGroups = useMemo(() => {
    return SUITE_GROUPS.map((g) => ({
      ...g,
      cat: CATEGORY_MAP[g.category],
      tools: getToolsByCategory(g.category).filter((t) => t.subcategoryId === g.subcategoryId),
    })).filter((g) => g.tools.length > 0);
  }, []);

  const totalTools = useMemo(
    () => allGroups.reduce((sum, g) => sum + g.tools.length, 0),
    [allGroups]
  );

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allGroups
      .map((g) => {
        let tools = g.tools;
        if (activeTab === 'favorites') {
          tools = tools.filter((t) => favorites.includes(t.slug));
        } else if (activeTab !== 'all' && activeTab !== g.label) {
          tools = [];
        }
        if (q) {
          tools = tools.filter(
            (t) =>
              t.name.toLowerCase().includes(q) ||
              t.description.toLowerCase().includes(q) ||
              (t.aliases || []).some((a) => a.toLowerCase().includes(q)) ||
              t.keywords.some((kw) => kw.toLowerCase().includes(q))
          );
        }
        return { ...g, tools };
      })
      .filter((g) => g.tools.length > 0);
  }, [allGroups, activeTab, query, favorites]);

  const visibleCount = grouped.reduce((sum, g) => sum + g.tools.length, 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      <div className="space-y-4">
        <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'PDF & Invoice Suite' }]} />
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              PDF, E-Invoice &amp; Image Utility Suite
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 max-w-2xl tabular-nums">
              {totalTools} client-side tools organized by workflow across PDF Tools, Finance Tools, and Image Tools.
            </p>
          </div>
          <div className="w-full md:w-72">
            <SearchBar
              value={query}
              onChange={setQuery}
              placeholder="Search suite tools..."
              size="sm"
            />
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setActiveTab('all')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            activeTab === 'all'
              ? 'bg-slate-900 dark:bg-blue-600 text-white'
              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
          }`}
        >
          All ({totalTools})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('favorites')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            activeTab === 'favorites'
              ? 'bg-amber-500 text-white'
              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
          }`}
        >
          <Star className="w-3.5 h-3.5" />
          Favorites
        </button>
        {allGroups.map((g) => (
          <button
            key={g.label}
            type="button"
            onClick={() => setActiveTab(g.label)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === g.label
                ? 'bg-slate-900 dark:bg-blue-600 text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {g.label} ({g.tools.length})
          </button>
        ))}
      </div>

      {grouped.length === 0 ? (
        <div className="py-16 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            No matching tools found
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Try clearing your search or switching back to the All tab.
          </p>
        </div>
      ) : (
        <div className="space-y-10">
          {grouped.map((g) => (
            <section key={g.label} className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${g.cat.accentBg} ${g.cat.accentText}`}>
                    <ToolIcon icon={g.cat.icon} size="sm" />
                  </div>
                  <div>
                    <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white leading-tight">
                      {g.label}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {g.cat.name} · {g.tools.length} {g.tools.length === 1 ? 'tool' : 'tools'}
                    </p>
                  </div>
                </div>
                <Link
                  to={`/category/${g.cat.slug}?group=${encodeURIComponent(g.subcategoryId)}`}
                  className="text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0"
                >
                  Open section →
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                {g.tools.map((tool) => (
                  <Link
                    key={tool.slug}
                    to={tool.route}
                    className="group relative flex items-start gap-3 p-4 pr-10 rounded-[10px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-blue-500 hover:shadow-md dark:hover:shadow-black/30 transition-all duration-150"
                  >
                    <div className="absolute top-2.5 right-2.5">
                      <FavoriteButton slug={tool.slug} />
                    </div>
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${g.cat.accentBg} ${g.cat.accentText} group-hover:scale-105 transition-transform`}>
                      <ToolIcon icon={tool.icon} size="card" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-blue-400 leading-snug">
                        {tool.name}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                        {tool.description}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          ))}
          <p className="text-xs text-slate-400 dark:text-slate-500 text-right tabular-nums">
            Showing {visibleCount} of {totalTools} suite tools
          </p>
        </div>
      )}
    </div>
  );
}
