import { useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Star } from 'lucide-react';
import { CATEGORIES } from '../data/categories';
import { getSubcategoriesWithMeta, TOOLS, searchTools } from '../data/tools';
import type { CategoryId, ProcessingType } from '../types/toolbox';
import { useToolbox } from '../context/ToolboxContext';
import { Breadcrumb } from '../components/ui/Breadcrumb';
import { SearchBar } from '../components/ui/SearchBar';
import { ToolGrid } from '../components/toolbox/ToolGrid';
import { EmptyState } from '../components/ui/EmptyState';
import { updatePageMeta } from '../utils/seo';

const PROCESSING_OPTIONS: Array<{ value: 'all' | ProcessingType; label: string }> = [
  { value: 'all', label: 'All modes' },
  { value: 'client-side', label: 'Client-side' },
  { value: 'server-side', label: 'Server API' },
  { value: 'external-api', label: 'External API' },
  { value: 'hybrid', label: 'Hybrid' },
];

export default function AllToolsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { globalSearch, setGlobalSearch, favorites, favoritesFirst, setFavoritesFirst } = useToolbox();

  const rawCat = searchParams.get('category') || 'all';
  const selectedCat: 'all' | CategoryId =
    rawCat !== 'all' && CATEGORIES.some((c) => c.id === rawCat) ? (rawCat as CategoryId) : 'all';
  const selectedSub = searchParams.get('group') || 'all';
  const rawMode = searchParams.get('mode') || 'all';
  const selectedMode: 'all' | ProcessingType = PROCESSING_OPTIONS.some((o) => o.value === rawMode)
    ? (rawMode as 'all' | ProcessingType)
    : 'all';

  useEffect(() => {
    updatePageMeta(
      `All Tools (${TOOLS.length}) – QUANG TOOLBOX`,
      `Browse and search all ${TOOLS.length} free online utilities across ${CATEGORIES.length} categories including PDF tools, Network tools, document creation, security, programming, text, finance, image, KDP, puzzles, barcode, color, and unit converters.`
    );
  }, []);

  // Hydrate search bar from ?q= when arriving via direct link
  useEffect(() => {
    const urlQ = searchParams.get('q');
    if (urlQ !== null && urlQ !== globalSearch) {
      setGlobalSearch(urlQ);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateParam = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(updates)) {
      if (!v || v === 'all') next.delete(k);
      else next.set(k, v);
    }
    setSearchParams(next, { replace: true });
  };

  const handleSearchChange = (val: string) => {
    setGlobalSearch(val);
    updateParam({ q: val.trim() ? val : null });
  };

  const categoryCounts = useMemo(() => {
    const map = new Map<CategoryId, number>();
    for (const t of TOOLS) {
      map.set(t.categoryId, (map.get(t.categoryId) || 0) + 1);
    }
    return map;
  }, []);

  const subcategories = useMemo(
    () => (selectedCat === 'all' ? [] : getSubcategoriesWithMeta(selectedCat)),
    [selectedCat]
  );

  const filtered = useMemo(() => {
    const bySearch = searchTools(globalSearch);
    const byCat = selectedCat === 'all' ? bySearch : bySearch.filter((t) => t.categoryId === selectedCat);
    const bySub =
      selectedSub === 'all' || selectedCat === 'all'
        ? byCat
        : byCat.filter((t) => t.subcategoryId === selectedSub);
    const byMode =
      selectedMode === 'all' ? bySub : bySub.filter((t) => t.processingType === selectedMode);

    if (!favoritesFirst || favorites.length === 0) return byMode;
    const favSet = new Set(favorites);
    return [...byMode].sort((a, b) => Number(favSet.has(b.slug)) - Number(favSet.has(a.slug)));
  }, [globalSearch, selectedCat, selectedSub, selectedMode, favoritesFirst, favorites]);

  const hasActiveFilters =
    Boolean(globalSearch.trim()) || selectedCat !== 'all' || selectedSub !== 'all' || selectedMode !== 'all';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      <div className="space-y-4">
        <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'All Tools' }]} />
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              All Tools
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 tabular-nums">
              Showing {filtered.length} of {TOOLS.length} tools across {CATEGORIES.length} categories
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full md:w-auto">
            <select
              aria-label="Filter by processing mode"
              value={selectedMode}
              onChange={(e) => updateParam({ mode: e.target.value })}
              className="px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20 cursor-pointer"
            >
              {PROCESSING_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setFavoritesFirst(!favoritesFirst)}
              aria-pressed={favoritesFirst}
              className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                favoritesFirst
                  ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Star className={`w-3.5 h-3.5 ${favoritesFirst ? 'fill-amber-500 text-amber-500' : ''}`} />
              Favorites First
            </button>
            <div className="w-full sm:w-72">
              <SearchBar
                value={globalSearch}
                onChange={handleSearchChange}
                placeholder="Search tools, DNS, SSL, PDF..."
              />
            </div>
          </div>
        </div>
      </div>

      {/* Category filter row */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-2">
          <button
            type="button"
            onClick={() => updateParam({ category: null, group: null })}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 cursor-pointer transition-colors tabular-nums ${
              selectedCat === 'all'
                ? 'bg-slate-900 dark:bg-blue-600 text-white border-transparent'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            All ({TOOLS.length})
          </button>
          {CATEGORIES.map((cat) => {
            const count = categoryCounts.get(cat.id) || 0;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => updateParam({ category: cat.id, group: null })}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 cursor-pointer transition-colors tabular-nums ${
                  selectedCat === cat.id
                    ? 'bg-slate-900 dark:bg-blue-600 text-white border-transparent'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {cat.name} ({count})
              </button>
            );
          })}
        </div>

        {/* Subcategory filter row when a multi-group category is selected */}
        {subcategories.length > 1 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-slate-200 dark:border-slate-800">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 shrink-0 mr-1">
              Group:
            </span>
            <button
              type="button"
              onClick={() => updateParam({ group: null })}
              className={`px-2.5 py-1 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                selectedSub === 'all'
                  ? 'bg-slate-200/80 dark:bg-slate-800 text-slate-900 dark:text-white border-slate-300 dark:border-slate-600'
                  : 'bg-transparent text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800/60'
              }`}
            >
              All groups
            </button>
            {subcategories.map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => updateParam({ group: sub.id })}
                className={`px-2.5 py-1 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 cursor-pointer transition-colors tabular-nums ${
                  selectedSub === sub.id
                    ? 'bg-slate-200/80 dark:bg-slate-800 text-slate-900 dark:text-white border-slate-300 dark:border-slate-600'
                    : 'bg-transparent text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                }`}
              >
                {sub.name} ({sub.count})
              </button>
            ))}
          </div>
        )}
      </div>

      {filtered.length > 0 ? (
        <ToolGrid tools={filtered} />
      ) : (
        <EmptyState
          title="No tools match your filters"
          description="Try clearing your search query or switching back to All categories and modes."
          action={
            hasActiveFilters ? (
              <button
                type="button"
                onClick={() => {
                  setGlobalSearch('');
                  setSearchParams({}, { replace: true });
                }}
                className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 dark:bg-blue-600 text-white cursor-pointer"
              >
                Reset filters
              </button>
            ) : undefined
          }
        />
      )}
    </div>
  );
}
