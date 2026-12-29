import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import type { RecentToolEntry } from '../types/toolbox';
import { resolveToolSlug } from '../data/redirects';

type Theme = 'light' | 'dark';

export const DEFAULT_FREQUENT_SLUGS = [
  'merge-pdf',
  'split-pdf',
  'compress-pdf',
  'edit-pdf',
  'sign-pdf',
  'create-pdf',
  'pdf-converter',
  'images-to-pdf',
  'pdf-to-images',
];

interface ToolboxContextValue {
  theme: Theme;
  toggleTheme: () => void;
  favorites: string[];
  toggleFavorite: (slug: string) => void;
  isFavorite: (slug: string) => boolean;
  favoritesFirst: boolean;
  setFavoritesFirst: (val: boolean) => void;
  recentTools: RecentToolEntry[];
  recordRecentTool: (slug: string) => void;
  clearRecentTools: () => void;
  usageCounts: Record<string, number>;
  pinnedFrequent: string[];
  togglePinFrequent: (slug: string) => void;
  isPinnedFrequent: (slug: string) => boolean;
  resetFrequentDefaults: () => void;
  globalSearch: string;
  setGlobalSearch: (value: string) => void;
}

const ToolboxContext = createContext<ToolboxContextValue | null>(null);

const FAVORITES_KEY = 'qt-favorites';
const FAVORITES_FIRST_KEY = 'qt-favorites-first';
const RECENT_KEY = 'qt-recent';
const USAGE_KEY = 'qt-usage-counts';
const PINNED_FREQ_KEY = 'qt-pinned-frequent';
const THEME_KEY = 'qt-theme';
const MAX_RECENT = 24;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function migrateSlugArray(list: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of list) {
    if (typeof item !== 'string') continue;
    const canonical = resolveToolSlug(item);
    if (!seen.has(canonical)) {
      seen.add(canonical);
      out.push(canonical);
    }
  }
  return out;
}

function migrateRecentEntries(entries: RecentToolEntry[]): RecentToolEntry[] {
  const latestBySlug = new Map<string, number>();
  for (const entry of entries) {
    if (!entry || typeof entry.slug !== 'string') continue;
    const canonical = resolveToolSlug(entry.slug);
    const prev = latestBySlug.get(canonical) ?? 0;
    const ts = typeof entry.openedAt === 'number' ? entry.openedAt : 0;
    if (ts >= prev) latestBySlug.set(canonical, ts);
  }
  return Array.from(latestBySlug.entries())
    .map(([slug, openedAt]) => ({ slug, openedAt }))
    .sort((a, b) => b.openedAt - a.openedAt)
    .slice(0, MAX_RECENT);
}

function migrateUsageCounts(counts: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [slug, count] of Object.entries(counts || {})) {
    if (typeof count !== 'number' || count <= 0) continue;
    const canonical = resolveToolSlug(slug);
    out[canonical] = (out[canonical] || 0) + count;
  }
  return out;
}

export function ToolboxProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const [favorites, setFavorites] = useState<string[]>(() =>
    migrateSlugArray(readJson<string[]>(FAVORITES_KEY, []))
  );
  const [favoritesFirst, setFavoritesFirst] = useState<boolean>(() =>
    readJson<boolean>(FAVORITES_FIRST_KEY, false)
  );
  const [recentTools, setRecentTools] = useState<RecentToolEntry[]>(() =>
    migrateRecentEntries(readJson<RecentToolEntry[]>(RECENT_KEY, []))
  );
  const [usageCounts, setUsageCounts] = useState<Record<string, number>>(() =>
    migrateUsageCounts(readJson<Record<string, number>>(USAGE_KEY, {}))
  );
  const [pinnedFrequent, setPinnedFrequent] = useState<string[]>(() =>
    migrateSlugArray(readJson<string[]>(PINNED_FREQ_KEY, DEFAULT_FREQUENT_SLUGS))
  );
  const [globalSearch, setGlobalSearch] = useState('');

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
    } catch {
      // ignore
    }
  }, [favorites]);

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_FIRST_KEY, JSON.stringify(favoritesFirst));
    } catch {
      // ignore
    }
  }, [favoritesFirst]);

  useEffect(() => {
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(recentTools));
    } catch {
      // ignore
    }
  }, [recentTools]);

  useEffect(() => {
    try {
      localStorage.setItem(USAGE_KEY, JSON.stringify(usageCounts));
    } catch {
      // ignore
    }
  }, [usageCounts]);

  useEffect(() => {
    try {
      localStorage.setItem(PINNED_FREQ_KEY, JSON.stringify(pinnedFrequent));
    } catch {
      // ignore
    }
  }, [pinnedFrequent]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const toggleFavorite = useCallback((slug: string) => {
    const canonical = resolveToolSlug(slug);
    setFavorites((prev) =>
      prev.includes(canonical) ? prev.filter((item) => item !== canonical) : [...prev, canonical]
    );
  }, []);

  const isFavorite = useCallback((slug: string) => favorites.includes(resolveToolSlug(slug)), [favorites]);

  const togglePinFrequent = useCallback((slug: string) => {
    const canonical = resolveToolSlug(slug);
    setPinnedFrequent((prev) =>
      prev.includes(canonical) ? prev.filter((item) => item !== canonical) : [canonical, ...prev]
    );
  }, []);

  const isPinnedFrequent = useCallback(
    (slug: string) => pinnedFrequent.includes(resolveToolSlug(slug)),
    [pinnedFrequent]
  );

  const resetFrequentDefaults = useCallback(() => {
    setPinnedFrequent(DEFAULT_FREQUENT_SLUGS);
  }, []);

  const recordRecentTool = useCallback((slug: string) => {
    const canonical = resolveToolSlug(slug);
    setRecentTools((prev) => {
      const filtered = prev.filter((entry) => entry.slug !== canonical);
      return [{ slug: canonical, openedAt: Date.now() }, ...filtered].slice(0, MAX_RECENT);
    });
    setUsageCounts((prev) => ({ ...prev, [canonical]: (prev[canonical] || 0) + 1 }));
  }, []);

  const clearRecentTools = useCallback(() => {
    setRecentTools([]);
  }, []);

  return (
    <ToolboxContext.Provider
      value={{
        theme,
        toggleTheme,
        favorites,
        toggleFavorite,
        isFavorite,
        favoritesFirst,
        setFavoritesFirst,
        recentTools,
        recordRecentTool,
        clearRecentTools,
        usageCounts,
        pinnedFrequent,
        togglePinFrequent,
        isPinnedFrequent,
        resetFrequentDefaults,
        globalSearch,
        setGlobalSearch,
      }}
    >
      {children}
    </ToolboxContext.Provider>
  );
}

export function useToolbox() {
  const ctx = useContext(ToolboxContext);
  if (!ctx) throw new Error('useToolbox must be used inside ToolboxProvider');
  return ctx;
}
