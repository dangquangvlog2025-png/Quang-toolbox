import { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { CATEGORIES } from '../data/categories';
import { TOOLS, getToolsByCategory, searchTools, TOOL_BY_SLUG } from '../data/tools';
import { useToolbox } from '../context/ToolboxContext';
import { HeroSection } from '../components/toolbox/HeroSection';
import { CategoryCard } from '../components/toolbox/CategoryCard';
import { ToolGrid } from '../components/toolbox/ToolGrid';
import { FrequentlyUsedSection } from '../components/toolbox/FrequentlyUsedSection';
import { EmptyState } from '../components/ui/EmptyState';
import { updatePageMeta } from '../utils/seo';

const HOME_PREVIEW_LIMIT = 8;

export default function HomePage() {
  const [heroSearch, setHeroSearch] = useState('');
  const { favorites, recentTools } = useToolbox();

  useEffect(() => {
    updatePageMeta(
      'QUANG TOOLBOX – All Your Tools. One Powerful Toolbox.',
      `Access ${TOOLS.length} online tools across ${CATEGORIES.length} organized categories: PDF tools, Convert to PDF, Create Tools, Image Tools, Security, Programming, Text, Finance, Unit Converters, Date & Time, Barcode & QR, Color, KDP, Puzzles & Games, and Network.`
    );
  }, []);

  const searchResults = useMemo(() => searchTools(heroSearch), [heroSearch]);

  const favoriteTools = useMemo(
    () => favorites.map((slug) => TOOL_BY_SLUG[slug]).filter(Boolean),
    [favorites]
  );

  const recentList = useMemo(
    () => recentTools.map((r) => TOOL_BY_SLUG[r.slug]).filter(Boolean).slice(0, 4),
    [recentTools]
  );

  const isSearching = heroSearch.trim().length > 0;

  return (
    <div>
      <HeroSection
        search={heroSearch}
        onSearchChange={setHeroSearch}
        totalTools={TOOLS.length}
        totalCategories={CATEGORIES.length}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 space-y-14">
        {isSearching ? (
          <section className="space-y-6">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                Search results for &ldquo;{heroSearch}&rdquo;{' '}
                <span className="text-base font-normal text-slate-500 tabular-nums">
                  ({searchResults.length})
                </span>
              </h2>
              <button
                type="button"
                onClick={() => setHeroSearch('')}
                className="text-sm font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
              >
                Clear search
              </button>
            </div>
            {searchResults.length > 0 ? (
              <ToolGrid tools={searchResults} />
            ) : (
              <EmptyState
                title="No matching tools found"
                description="Try another keyword such as DNS, SSL, IP, subnet, DOCX, PDF to JPG, QR, or password."
                action={
                  <button
                    type="button"
                    onClick={() => setHeroSearch('')}
                    className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 dark:bg-blue-600 text-white cursor-pointer"
                  >
                    View all tools
                  </button>
                }
              />
            )}
          </section>
        ) : (
          <>
            <FrequentlyUsedSection />

            {(recentList.length > 0 || favoriteTools.length > 0) && (
              <div className="space-y-10">
                {recentList.length > 0 && (
                  <section className="space-y-4">
                    <div className="flex items-center justify-between gap-4">
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                        Recently Used
                      </h2>
                      <Link
                        to="/recent"
                        className="inline-flex items-center gap-1 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                      >
                        View history <ArrowRight className="w-4 h-4" />
                      </Link>
                    </div>
                    <ToolGrid tools={recentList} />
                  </section>
                )}

                {favoriteTools.length > 0 && (
                  <section className="space-y-4">
                    <div className="flex items-center justify-between gap-4">
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                        Favorite Tools
                      </h2>
                      <Link
                        to="/favorites"
                        className="inline-flex items-center gap-1 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                      >
                        Manage <ArrowRight className="w-4 h-4" />
                      </Link>
                    </div>
                    <ToolGrid tools={favoriteTools.slice(0, 4)} />
                  </section>
                )}
              </div>
            )}

            <section className="space-y-5">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                    Featured Categories
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                    Our most comprehensive toolkits for everyday documents, images, and finance.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5 sm:gap-4">
                {CATEGORIES.filter((c) =>
                  ['pdf-tools', 'network-tools', 'convert-to-pdf', 'image-tools', 'finance-tools'].includes(c.id)
                ).map((cat) => (
                  <CategoryCard
                    key={cat.id}
                    category={cat}
                    count={getToolsByCategory(cat.id).length}
                  />
                ))}
              </div>
            </section>

            <section className="space-y-5">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                    All Categories
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                    {CATEGORIES.length} organized categories covering {TOOLS.length} browser utilities.
                  </p>
                </div>
                <Link
                  to="/all-tools"
                  className="hidden sm:inline-flex items-center gap-1 text-sm font-semibold text-slate-800 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-400 whitespace-nowrap"
                >
                  All Tools <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
              <div className="grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5 sm:gap-4">
                {CATEGORIES.map((cat) => (
                  <CategoryCard
                    key={cat.id}
                    category={cat}
                    count={getToolsByCategory(cat.id).length}
                  />
                ))}
              </div>
            </section>

            {/* Desktop Category Sidebar + Scannable Category Sections */}
            <div className="pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row gap-8 items-start">
              <aside className="hidden lg:block w-56 shrink-0 sticky top-20 space-y-1">
                <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Categories
                </p>
                {CATEGORIES.map((cat) => {
                  const Icon = cat.icon;
                  const count = getToolsByCategory(cat.id).length;
                  return (
                    <a
                      key={cat.id}
                      href={`#section-${cat.slug}`}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white transition-colors"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{cat.name}</span>
                      </span>
                      <span className="text-xs text-slate-400 tabular-nums shrink-0">{count}</span>
                    </a>
                  );
                })}
              </aside>

              {/* Mobile horizontal anchor bar */}
              <div className="lg:hidden w-full flex items-center gap-2 overflow-x-auto pb-2">
                {CATEGORIES.map((cat) => (
                  <a
                    key={cat.id}
                    href={`#section-${cat.slug}`}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0"
                  >
                    {cat.name}
                  </a>
                ))}
              </div>

              <div className="flex-1 min-w-0 w-full space-y-12">
                {CATEGORIES.map((cat) => {
                  const catTools = getToolsByCategory(cat.id);
                  const previewTools = catTools.slice(0, HOME_PREVIEW_LIMIT);
                  const hasMore = catTools.length > HOME_PREVIEW_LIMIT;
                  const Icon = cat.icon;

                  return (
                    <section
                      key={cat.id}
                      id={`section-${cat.slug}`}
                      className="scroll-mt-24 space-y-4"
                    >
                      <div className="flex items-start sm:items-center justify-between gap-4">
                        <div className="flex items-start sm:items-center gap-3">
                          <div
                            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${cat.accentBg} ${cat.accentText}`}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <div>
                            <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white leading-tight">
                              {cat.name}
                            </h2>
                            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                              {catTools.length} {catTools.length === 1 ? 'tool' : 'tools'} · {cat.description}
                            </p>
                          </div>
                        </div>
                        <Link
                          to={`/category/${cat.slug}`}
                          className="inline-flex items-center gap-1 text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 whitespace-nowrap shrink-0"
                        >
                          {hasMore ? `View all (${catTools.length})` : 'Open'} <ArrowRight className="w-4 h-4" />
                        </Link>
                      </div>

                      <ToolGrid
                        tools={previewTools}
                        className="lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
                        compact
                      />
                    </section>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
