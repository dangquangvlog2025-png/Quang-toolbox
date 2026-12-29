import { useState, useRef, useEffect } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { ChevronDown, Menu, Search, X } from 'lucide-react';
import { ThemeToggle } from '../ui/ThemeToggle';
import { CommandSearchModal } from '../ui/CommandSearchModal';
import { ToolIcon } from '../ui/ToolIcon';
import { CATEGORIES } from '../../data/categories';
import { getToolsByCategory } from '../../data/tools';

const NAV_ITEMS = [
  { to: '/', label: 'Home', end: true },
  { to: '/all-tools', label: 'All Tools', end: false },
  { to: '/favorites', label: 'Favorites', end: false },
  { to: '/recent', label: 'Recent', end: false },
];

export function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [catMenuOpen, setCatMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const catMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (catMenuRef.current && !catMenuRef.current.contains(e.target as Node)) {
        setCatMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link
            to="/"
            onClick={() => {
              setMobileOpen(false);
              setCatMenuOpen(false);
            }}
            className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            QUANG TOOLBOX
          </Link>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `whitespace-nowrap shrink-0 transition-colors py-1 border-b-2 ${
                  isActive
                    ? 'text-slate-900 dark:text-white border-slate-900 dark:border-blue-500'
                    : 'text-slate-600 dark:text-slate-400 border-transparent hover:text-slate-900 dark:hover:text-white'
                }`
              }
            >
              Home
            </NavLink>

            <NavLink
              to="/all-tools"
              className={({ isActive }) =>
                `whitespace-nowrap shrink-0 transition-colors py-1 border-b-2 ${
                  isActive
                    ? 'text-slate-900 dark:text-white border-slate-900 dark:border-blue-500'
                    : 'text-slate-600 dark:text-slate-400 border-transparent hover:text-slate-900 dark:hover:text-white'
                }`
              }
            >
              All Tools
            </NavLink>

            <div className="relative" ref={catMenuRef}>
              <button
                type="button"
                onClick={() => setCatMenuOpen((o) => !o)}
                aria-expanded={catMenuOpen}
                className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer transition-colors"
              >
                Categories
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${catMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {catMenuOpen && (
                <div className="absolute left-1/2 -translate-x-1/2 mt-3 w-[560px] rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-lg dark:shadow-black/50 p-3 grid grid-cols-3 gap-1.5 z-50">
                  {CATEGORIES.map((cat) => {
                    const count = getToolsByCategory(cat.id).length;
                    return (
                      <Link
                        key={cat.id}
                        to={`/category/${cat.slug}`}
                        onClick={() => setCatMenuOpen(false)}
                        className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
                      >
                        <div className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${cat.accentBg} ${cat.accentText}`}>
                          <ToolIcon icon={cat.icon} size="sm" className="!w-3.5 !h-3.5" />
                        </div>
                        <div className="min-w-0">
                          <span className="block text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                            {cat.name}
                          </span>
                          <span className="block text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                            {count} {count === 1 ? 'tool' : 'tools'}
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

            <NavLink
              to="/favorites"
              className={({ isActive }) =>
                `whitespace-nowrap shrink-0 transition-colors py-1 border-b-2 ${
                  isActive
                    ? 'text-slate-900 dark:text-white border-slate-900 dark:border-blue-500'
                    : 'text-slate-600 dark:text-slate-400 border-transparent hover:text-slate-900 dark:hover:text-white'
                }`
              }
            >
              Favorites
            </NavLink>

            <NavLink
              to="/recent"
              className={({ isActive }) =>
                `whitespace-nowrap shrink-0 transition-colors py-1 border-b-2 ${
                  isActive
                    ? 'text-slate-900 dark:text-white border-slate-900 dark:border-blue-500'
                    : 'text-slate-600 dark:text-slate-400 border-transparent hover:text-slate-900 dark:hover:text-white'
                }`
              }
            >
              Recent
            </NavLink>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Open global tool search"
              className="hidden md:inline-flex items-center justify-between gap-4 w-52 xl:w-56 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-xs text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2 truncate">
                <Search className="w-3.5 h-3.5 shrink-0" />
                <span>Search tools...</span>
              </span>
              <kbd className="font-mono text-[10px] text-slate-400 dark:text-slate-500 shrink-0">Ctrl K</kbd>
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search tools"
              className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>

            <ThemeToggle />

            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
            >
              {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="lg:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-4 space-y-4 max-h-[80vh] overflow-y-auto">
            <nav className="flex flex-col space-y-1">
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <p className="px-3 text-xs font-semibold text-slate-400">
                Categories
              </p>
              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-1">
                {CATEGORIES.map((cat) => {
                  const count = getToolsByCategory(cat.id).length;
                  return (
                    <Link
                      key={cat.id}
                      to={`/category/${cat.slug}`}
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <ToolIcon icon={cat.icon} size="sm" className="text-slate-500" />
                        <span className="truncate">{cat.name}</span>
                      </span>
                      <span className="text-xs text-slate-400 tabular-nums shrink-0">{count}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </header>

      <CommandSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
