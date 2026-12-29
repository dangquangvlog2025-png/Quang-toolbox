import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CornerDownLeft, Search, X } from 'lucide-react';
import { searchTools, TOOL_BY_SLUG, TOOL_REGISTRY } from '../../data/tools';
import { CATEGORY_MAP } from '../../data/categories';
import { useToolbox } from '../../context/ToolboxContext';
import { ToolIcon } from './ToolIcon';

interface CommandSearchModalProps {
  open: boolean;
  onClose: () => void;
}

const QUICK_EXAMPLES = ['DNS', 'SSL', 'Subnet', 'IP', 'PDF Merge', 'DOCX', 'QR'];

const PROCESSING_BADGE: Record<string, string> = {
  'server-side': 'Server API',
  'external-api': 'External API',
  hybrid: 'Hybrid',
};

export function CommandSearchModal({ open, onClose }: CommandSearchModalProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { recentTools, favorites } = useToolbox();

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      const t = setTimeout(() => inputRef.current?.focus(), 20);
      return () => clearTimeout(t);
    }
  }, [open]);

  const results = useMemo(() => {
    if (query.trim()) {
      return searchTools(query).slice(0, 12);
    }
    const seen = new Set<string>();
    const defaults = [];
    for (const r of recentTools.slice(0, 3)) {
      const t = TOOL_BY_SLUG[r.slug];
      if (t && !seen.has(t.slug)) {
        seen.add(t.slug);
        defaults.push(t);
      }
    }
    for (const slug of favorites.slice(0, 3)) {
      const t = TOOL_BY_SLUG[slug];
      if (t && !seen.has(t.slug)) {
        seen.add(t.slug);
        defaults.push(t);
      }
    }
    for (const t of TOOL_REGISTRY) {
      if (defaults.length >= 8) break;
      if (!seen.has(t.slug)) {
        seen.add(t.slug);
        defaults.push(t);
      }
    }
    return defaults;
  }, [query, recentTools, favorites]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => (results.length ? (i + 1) % results.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => (results.length ? (i - 1 + results.length) % results.length : 0));
      } else if (e.key === 'Enter' && results[activeIndex]) {
        e.preventDefault();
        navigate(results[activeIndex].route);
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, results, activeIndex, navigate, onClose]);

  if (!open) return null;

  const openTool = (route: string) => {
    navigate(route);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4 bg-slate-950/50 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Global tool search"
    >
      <div className="w-full max-w-2xl rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl dark:shadow-black/60 overflow-hidden">
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-5 h-5 text-slate-400 shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tools, aliases, formats (DNS, SSL, IP, DOCX, PDF to JPG, QR)..."
            aria-label="Search tools"
            className="flex-1 bg-transparent text-sm sm:text-base text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-2 py-1 text-[11px] font-mono text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 rounded cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Esc
          </button>
        </div>

        {!query.trim() && (
          <div className="flex items-center gap-1.5 px-4 py-2.5 border-b border-slate-100 dark:border-slate-800/80 overflow-x-auto text-xs">
            <span className="text-slate-400 shrink-0 mr-1">Try:</span>
            {QUICK_EXAMPLES.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => setQuery(ex)}
                className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                {ex}
              </button>
            ))}
          </div>
        )}

        <div className="max-h-[56vh] overflow-y-auto">
          {results.length > 0 ? (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {results.map((tool, idx) => {
                const cat = CATEGORY_MAP[tool.categoryId];
                const isActive = idx === activeIndex;
                return (
                  <li key={tool.slug}>
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => openTool(tool.route)}
                      className={`w-full text-left flex items-start gap-3 px-4 py-3 transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-slate-100/90 dark:bg-slate-800/80'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${cat.accentBg} ${cat.accentText}`}
                      >
                        <ToolIcon icon={tool.icon} size="card" className="!w-4 !h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {tool.name}
                          </span>
                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                            {cat.name} · {tool.subcategory}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-1 mt-0.5">
                          {tool.description}
                        </p>
                        <div className="flex items-center gap-2 mt-1 text-[10px] font-mono text-slate-400 dark:text-slate-500">
                          <span>{tool.route}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-sans capitalize">
                            {tool.status === 'partial' ? 'Partial format support' : 'Active'}
                          </span>
                          {PROCESSING_BADGE[tool.processingType] && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-sans">{PROCESSING_BADGE[tool.processingType]}</span>
                            </>
                          )}
                        </div>
                      </div>
                      {isActive ? (
                        <CornerDownLeft className="w-4 h-4 text-slate-500 shrink-0 mt-2" aria-hidden="true" />
                      ) : (
                        <ArrowRight className="w-4 h-4 text-slate-300 dark:text-slate-600 shrink-0 mt-2" aria-hidden="true" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="px-4 py-10 text-center space-y-1">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No matching tools for &ldquo;{query}&rdquo;
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Try searching by format (DOCX, PDF, JPG, HEIC), task (Merge, Hash, QR), or category.
              </p>
            </div>
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <span>↑↓ Navigate</span>
            <span>↵ Open tool</span>
            <span>Esc Close</span>
          </div>
          <span className="tabular-nums">
            {query.trim() ? `${results.length} shown` : `${TOOL_REGISTRY.length} tools indexed`}
          </span>
        </div>
      </div>
    </div>
  );
}
