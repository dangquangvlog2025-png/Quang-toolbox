import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pin, PinOff, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { TOOL_BY_SLUG, TOOLS } from '../../data/tools';
import { CATEGORY_MAP } from '../../data/categories';
import { useToolbox } from '../../context/ToolboxContext';
import { ToolIcon } from '../ui/ToolIcon';
import { FavoriteButton } from '../ui/FavoriteButton';

export function FrequentlyUsedSection() {
  const {
    pinnedFrequent,
    usageCounts,
    togglePinFrequent,
    isPinnedFrequent,
    resetFrequentDefaults,
  } = useToolbox();
  const [customizing, setCustomizing] = useState(false);

  const frequentTools = useMemo(() => {
    const seen = new Set<string>();
    const combined = [];

    for (const slug of pinnedFrequent) {
      const tool = TOOL_BY_SLUG[slug];
      if (tool && !seen.has(tool.slug)) {
        seen.add(tool.slug);
        combined.push(tool);
      }
    }

    const mostUsed = Object.entries(usageCounts)
      .filter(([slug, count]) => count > 0 && !seen.has(slug) && TOOL_BY_SLUG[slug])
      .sort((a, b) => b[1] - a[1])
      .map(([slug]) => TOOL_BY_SLUG[slug]);

    for (const tool of mostUsed) {
      if (combined.length >= 9) break;
      if (!seen.has(tool.slug)) {
        seen.add(tool.slug);
        combined.push(tool);
      }
    }

    return combined.slice(0, 9);
  }, [pinnedFrequent, usageCounts]);

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Frequently Used
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Your top pinned and most opened tools, capped at 9 quick shortcuts.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCustomizing((c) => !c)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            {customizing ? 'Done' : 'Customize'}
          </button>
          {customizing && (
            <button
              type="button"
              onClick={resetFrequentDefaults}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 min-[440px]:grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-3.5">
        {frequentTools.map((tool) => {
          const cat = CATEGORY_MAP[tool.category];
          const pinned = isPinnedFrequent(tool.slug);
          return (
            <div
              key={tool.slug}
              className="group relative flex items-center gap-3 p-3.5 pr-10 rounded-[10px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-600 hover:shadow-md dark:hover:shadow-black/30 transition-all duration-150"
            >
              <div className="absolute top-2 right-2 flex items-center gap-0.5">
                {customizing && (
                  <button
                    type="button"
                    onClick={() => togglePinFrequent(tool.slug)}
                    title={pinned ? 'Unpin from Frequently Used' : 'Pin to Frequently Used'}
                    aria-label={pinned ? 'Unpin from Frequently Used' : 'Pin to Frequently Used'}
                    className={`w-7 h-7 rounded-md inline-flex items-center justify-center cursor-pointer transition-colors ${
                      pinned
                        ? 'text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50'
                        : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {pinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                  </button>
                )}
                <FavoriteButton slug={tool.slug} className="!w-7 !h-7" />
              </div>

              <Link
                to={tool.route}
                title={tool.description}
                className="flex items-center gap-3 min-w-0 flex-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-md"
              >
                <div
                  className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105 ${cat.accentBg} ${cat.accentText}`}
                >
                  <ToolIcon icon={tool.icon} size="card" />
                </div>
                <div className="min-w-0">
                  <span className="block font-display text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors leading-snug">
                    {tool.name}
                  </span>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {cat.name}
                  </span>
                </div>
              </Link>
            </div>
          );
        })}
      </div>

      {customizing && (
        <div className="p-4 rounded-[10px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
          <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Pin or unpin tools to customize your Frequently Used bar ({pinnedFrequent.length} pinned):
          </p>
          <div className="flex flex-wrap gap-2 max-h-44 overflow-y-auto">
            {TOOLS.map((tool) => {
              const pinned = isPinnedFrequent(tool.slug);
              return (
                <button
                  key={tool.slug}
                  type="button"
                  onClick={() => togglePinFrequent(tool.slug)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md border cursor-pointer transition-colors ${
                    pinned
                      ? 'bg-slate-900 dark:bg-blue-600 text-white border-transparent'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  <Pin className="w-3 h-3" />
                  {tool.name}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
