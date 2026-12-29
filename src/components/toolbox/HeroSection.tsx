import { useMemo, useRef, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { SearchBar } from '../ui/SearchBar';
import { searchTools } from '../../data/tools';
import { CATEGORY_MAP } from '../../data/categories';

interface HeroSectionProps {
  search: string;
  onSearchChange: (val: string) => void;
  totalTools: number;
  totalCategories: number;
}

export function HeroSection({
  search,
  onSearchChange,
  totalTools,
  totalCategories,
}: HeroSectionProps) {
  const [focused, setFocused] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setFocused(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const suggestions = useMemo(() => {
    if (!search.trim()) return [];
    return searchTools(search).slice(0, 6);
  }, [search]);

  return (
    <section className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 text-center">
        <div className="max-w-3xl mx-auto space-y-5">
          <h1
            className="font-display font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight"
            style={{ fontSize: 'clamp(2rem, 4.3vw, 3.2rem)', textWrap: 'balance' }}
          >
            All Your Tools. One Powerful Toolbox.
          </h1>
          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400 max-w-2xl mx-auto leading-relaxed">
            Discover powerful online tools to convert, calculate, create, edit and simplify your everyday work.
          </p>

          <div
            ref={wrapperRef}
            onFocus={() => setFocused(true)}
            className="relative max-w-2xl mx-auto pt-2 text-left"
          >
            <SearchBar
              value={search}
              onChange={onSearchChange}
              placeholder="Search tools, formats, or keywords (e.g., DOCX, PDF to JPG, QR, Temperature)..."
              size="lg"
            />

            {focused && search.trim().length > 0 && (
              <div className="absolute left-0 right-0 mt-2 z-30 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-lg dark:shadow-black/50 overflow-hidden">
                {suggestions.length > 0 ? (
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                    {suggestions.map((tool) => {
                      const cat = CATEGORY_MAP[tool.category];
                      const Icon = tool.icon;
                      return (
                        <li key={tool.slug}>
                          <Link
                            to={`/tool/${tool.slug}`}
                            onClick={() => setFocused(false)}
                            className="flex items-start gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
                          >
                            <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${cat.accentBg} ${cat.accentText}`}>
                              <Icon className="w-4 h-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-display text-sm font-semibold text-slate-900 dark:text-white truncate">
                                  {tool.name}
                                </span>
                                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 shrink-0">
                                  {cat.name}
                                </span>
                              </div>
                              <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-1 mt-0.5">
                                {tool.description}
                              </p>
                              <span className="block font-mono text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
                                /tool/{tool.slug}
                              </span>
                            </div>
                            <ArrowRight className="w-4 h-4 text-slate-400 shrink-0 mt-2" />
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <div className="px-4 py-5 text-center text-sm text-slate-500 dark:text-slate-400">
                    No tools matched &ldquo;{search}&rdquo;. Try PDF, QR, JSON, DOCX, or Temperature.
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="pt-2 flex items-center justify-center flex-wrap gap-x-4 gap-y-2 text-sm text-slate-500 dark:text-slate-400 tabular-nums">
            <span>
              <strong className="font-semibold text-slate-900 dark:text-slate-100">{totalTools}</strong> Online Tools
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="font-semibold text-slate-900 dark:text-slate-100">{totalCategories}</strong> Categories
            </span>
            <span aria-hidden="true">·</span>
            <span>Runs in Your Browser</span>
          </div>
        </div>
      </div>
    </section>
  );
}
