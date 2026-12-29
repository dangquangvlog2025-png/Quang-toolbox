import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { CATEGORIES, getRelatedCategories } from '../data/categories';
import { getSubcategoriesWithMeta, getToolsByCategory, getRelatedTools } from '../data/tools';
import { resolveCategorySlug } from '../data/redirects';
import { Breadcrumb } from '../components/ui/Breadcrumb';
import { SearchBar } from '../components/ui/SearchBar';
import { ToolIcon } from '../components/ui/ToolIcon';
import { ToolGrid } from '../components/toolbox/ToolGrid';
import { CategoryCard } from '../components/toolbox/CategoryCard';
import { EmptyState } from '../components/ui/EmptyState';
import { KdpStudioWorkflowBar } from '../components/kdp/KdpStudioWorkflowBar';
import { updatePageMeta } from '../utils/seo';
import type { ProcessingType } from '../types/toolbox';

const MODE_LABELS: Record<ProcessingType, string> = {
  'client-side': 'Client-side',
  'server-side': 'Server API',
  'external-api': 'External API',
  hybrid: 'Hybrid',
};

export default function CategoryPage() {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const [localQuery, setLocalQuery] = useState('');

  const resolved = slug ? resolveCategorySlug(slug) : undefined;
  const shouldRedirect = Boolean(slug && resolved && resolved.slug !== slug);
  const category = useMemo(
    () => (resolved ? CATEGORIES.find((c) => c.slug === resolved.slug) : undefined),
    [resolved]
  );

  const selectedSub = searchParams.get('group') || 'all';
  const selectedMode = searchParams.get('mode') || 'all';

  useEffect(() => {
    if (!category || shouldRedirect) return;
    updatePageMeta(
      `${category.name} – QUANG TOOLBOX`,
      `${category.description} Free online tools in your browser.`
    );
  }, [category, shouldRedirect]);

  useEffect(() => {
    setLocalQuery('');
  }, [slug]);

  const baseTools = useMemo(
    () => (category ? getToolsByCategory(category.id) : []),
    [category]
  );

  const subcategories = useMemo(
    () => (category ? getSubcategoriesWithMeta(category.id) : []),
    [category]
  );

  const availableModes = useMemo(() => {
    const counts = new Map<ProcessingType, number>();
    for (const tool of baseTools) {
      counts.set(tool.processingType, (counts.get(tool.processingType) || 0) + 1);
    }
    return Array.from(counts.entries()).map(([mode, count]) => ({
      mode,
      label: MODE_LABELS[mode],
      count,
    }));
  }, [baseTools]);

  const filteredTools = useMemo(() => {
    const q = localQuery.trim().toLowerCase();
    return baseTools.filter((tool) => {
      if (
        selectedSub !== 'all' &&
        tool.subcategoryId !== selectedSub &&
        tool.subcategory.toLowerCase() !== selectedSub.toLowerCase()
      ) {
        return false;
      }
      if (selectedMode !== 'all' && tool.processingType !== selectedMode) {
        return false;
      }
      if (!q) return true;
      return (
        tool.name.toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q) ||
        tool.subcategory.toLowerCase().includes(q) ||
        tool.processingType.toLowerCase().includes(q) ||
        (tool.aliases || []).some((a) => a.toLowerCase().includes(q)) ||
        (tool.acceptedFormats || []).some((f) => f.toLowerCase().includes(q)) ||
        tool.outputFormats.some((f) => f.toLowerCase().includes(q)) ||
        tool.keywords.some((kw) => kw.toLowerCase().includes(q))
      );
    });
  }, [baseTools, selectedSub, selectedMode, localQuery]);

  const relatedTools = useMemo(() => {
    if (!baseTools[0]) return [];
    const baseSlugs = new Set(baseTools.map((t) => t.slug));
    const relatedCats = category ? getRelatedCategories(category) : [];
    const pool = relatedCats.flatMap((c) => getToolsByCategory(c.id));
    if (pool.length >= 4) return pool.slice(0, 4);
    return getRelatedTools(baseTools[0], 4).filter((t) => !baseSlugs.has(t.slug));
  }, [baseTools, category]);

  if (shouldRedirect && resolved) {
    const qs = resolved.subcategory ? `?group=${encodeURIComponent(resolved.subcategory)}` : '';
    return <Navigate to={`/category/${resolved.slug}${qs}`} replace />;
  }

  if (!category) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <EmptyState
          title="Category not found"
          description={`The requested category does not exist. Explore all ${CATEGORIES.length} tool categories instead.`}
          action={
            <Link
              to="/"
              className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 dark:bg-blue-600 text-white"
            >
              Back to Home
            </Link>
          }
        />
      </div>
    );
  }

  const related = getRelatedCategories(category);
  const showSidebar = subcategories.length > 1;

  const handleSelectSub = (subId: string) => {
    const next = new URLSearchParams(searchParams);
    if (subId === 'all') next.delete('group');
    else next.set('group', subId);
    setSearchParams(next, { replace: true });
  };

  const handleSelectMode = (mode: string) => {
    const next = new URLSearchParams(searchParams);
    if (mode === 'all') next.delete('mode');
    else next.set('mode', mode);
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      <div className="space-y-5">
        <Breadcrumb
          items={[
            { label: 'Home', to: '/' },
            { label: 'All Tools', to: '/all-tools' },
            { label: category.name },
          ]}
        />

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="flex items-start gap-4">
            <div
              className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${category.accentBg} ${category.accentText}`}
            >
              <ToolIcon icon={category.icon} size="category" />
            </div>
            <div>
              <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                {category.name}
              </h1>
              <p className="mt-1.5 text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-2xl tabular-nums">
                {category.description} · {filteredTools.length} of {baseTools.length}{' '}
                {baseTools.length === 1 ? 'tool' : 'tools'}
                {subcategories.length > 1 ? ` · ${subcategories.length} groups` : ''}
              </p>
            </div>
          </div>

          {baseTools.length > 2 && (
            <div className="w-full md:w-72 shrink-0">
              <SearchBar
                value={localQuery}
                onChange={setLocalQuery}
                placeholder={`Filter ${category.name}...`}
                size="sm"
              />
            </div>
          )}
        </div>
      </div>

      {category.slug === 'amazon-kdp-tools' && <KdpStudioWorkflowBar />}

      {/* Mobile horizontal subcategory & mode scroll tabs */}
      {showSidebar && (
        <div className="lg:hidden space-y-2 pb-2 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2 overflow-x-auto">
            <button
              type="button"
              onClick={() => handleSelectSub('all')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border whitespace-nowrap shrink-0 cursor-pointer transition-colors tabular-nums ${
                selectedSub === 'all'
                  ? 'bg-slate-900 dark:bg-blue-600 text-white border-transparent'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              All ({baseTools.length})
            </button>
            {subcategories.map((sub) => {
              const active =
                selectedSub === sub.id || selectedSub.toLowerCase() === sub.name.toLowerCase();
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => handleSelectSub(sub.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border whitespace-nowrap shrink-0 cursor-pointer transition-colors tabular-nums ${
                    active
                      ? 'bg-slate-900 dark:bg-blue-600 text-white border-transparent'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {sub.name} ({sub.count})
                </button>
              );
            })}
          </div>
          {availableModes.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto">
              <button
                type="button"
                onClick={() => handleSelectMode('all')}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  selectedMode === 'all'
                    ? 'bg-slate-200/80 dark:bg-slate-800 text-slate-900 dark:text-white border-slate-300 dark:border-slate-600'
                    : 'bg-transparent text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-800'
                }`}
              >
                All modes
              </button>
              {availableModes.map((m) => (
                <button
                  key={m.mode}
                  type="button"
                  onClick={() => handleSelectMode(m.mode)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md border whitespace-nowrap shrink-0 cursor-pointer transition-colors tabular-nums ${
                    selectedMode === m.mode
                      ? 'bg-slate-200/80 dark:bg-slate-800 text-slate-900 dark:text-white border-slate-300 dark:border-slate-600'
                      : 'bg-transparent text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {m.label} ({m.count})
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Desktop Left Subcategory Sidebar + Main Grid */}
      <div className={showSidebar ? 'flex flex-col lg:flex-row gap-8 items-start' : ''}>
        {showSidebar && (
          <aside className="hidden lg:block w-60 shrink-0 sticky top-20 space-y-1">
            <p className="px-3 pb-2 text-xs font-semibold text-slate-400 dark:text-slate-500">
              Subcategories
            </p>
            <button
              type="button"
              onClick={() => handleSelectSub('all')}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm transition-colors cursor-pointer text-left ${
                selectedSub === 'all'
                  ? 'bg-slate-900 dark:bg-blue-600 text-white font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span className="truncate">All tools</span>
              <span
                className={`text-xs tabular-nums shrink-0 ${
                  selectedSub === 'all' ? 'text-white/80' : 'text-slate-400'
                }`}
              >
                {baseTools.length}
              </span>
            </button>
            {subcategories.map((sub) => {
              const active =
                selectedSub === sub.id || selectedSub.toLowerCase() === sub.name.toLowerCase();
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => handleSelectSub(sub.id)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm transition-colors cursor-pointer text-left ${
                    active
                      ? 'bg-slate-900 dark:bg-blue-600 text-white font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <span className="truncate">{sub.name}</span>
                  <span
                    className={`text-xs tabular-nums shrink-0 ${
                      active ? 'text-white/80' : 'text-slate-400'
                    }`}
                  >
                    {sub.count}
                  </span>
                </button>
              );
            })}

            {availableModes.length > 1 && (
              <div className="pt-4 mt-4 border-t border-slate-200 dark:border-slate-800 space-y-1">
                <p className="px-3 pb-1 text-xs font-semibold text-slate-400 dark:text-slate-500">
                  Run Mode
                </p>
                <button
                  type="button"
                  onClick={() => handleSelectMode('all')}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer text-left ${
                    selectedMode === 'all'
                      ? 'bg-slate-200/80 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <span>All modes</span>
                  <span className="tabular-nums opacity-70">{baseTools.length}</span>
                </button>
                {availableModes.map((m) => (
                  <button
                    key={m.mode}
                    type="button"
                    onClick={() => handleSelectMode(m.mode)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer text-left ${
                      selectedMode === m.mode
                        ? 'bg-slate-200/80 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <span>{m.label}</span>
                    <span className="tabular-nums opacity-70">{m.count}</span>
                  </button>
                ))}
              </div>
            )}
          </aside>
        )}

        <div className="flex-1 min-w-0 w-full">
          {filteredTools.length > 0 ? (
            <ToolGrid
              tools={filteredTools}
              className={showSidebar ? 'lg:grid-cols-2 xl:grid-cols-3' : ''}
            />
          ) : (
            <EmptyState
              title="No tools match your filter"
              description="Try clearing your search term or switching back to All tools in this category."
              action={
                <button
                  type="button"
                  onClick={() => {
                    setLocalQuery('');
                    const next = new URLSearchParams(searchParams);
                    next.delete('group');
                    next.delete('mode');
                    setSearchParams(next, { replace: true });
                  }}
                  className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 dark:bg-blue-600 text-white cursor-pointer"
                >
                  Reset filter
                </button>
              }
            />
          )}
        </div>
      </div>

      {relatedTools.length > 0 && (
        <section className="pt-8 border-t border-slate-200 dark:border-slate-800 space-y-5">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Related Tools
          </h2>
          <ToolGrid tools={relatedTools} compact />
        </section>
      )}

      {related.length > 0 && (
        <section className="pt-8 border-t border-slate-200 dark:border-slate-800 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Related Categories
            </h2>
            <Link
              to="/all-tools"
              className="inline-flex items-center gap-1 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            >
              All Tools <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {related.map((rel) => (
              <CategoryCard key={rel.id} category={rel} count={getToolsByCategory(rel.id).length} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
