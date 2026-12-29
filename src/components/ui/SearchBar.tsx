import { Search, X } from 'lucide-react';

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  size?: 'sm' | 'lg';
  className?: string;
  autoFocus?: boolean;
}

export function SearchBar({
  value,
  onChange,
  placeholder = 'Search for a tool...',
  size = 'sm',
  className = '',
  autoFocus = false,
}: SearchBarProps) {
  const isLg = size === 'lg';

  return (
    <div className={`relative w-full ${className}`}>
      <Search
        className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 ${
          isLg ? 'left-4 w-5 h-5' : 'left-3 w-4 h-4'
        }`}
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoFocus={autoFocus}
        aria-label={placeholder}
        className={`w-full bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 focus:border-slate-900 dark:focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-blue-500/20 transition-all ${
          isLg ? 'pl-12 pr-11 py-3.5 text-base rounded-xl shadow-sm' : 'pl-9 pr-8 py-2 text-sm rounded-lg'
        }`}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className={`absolute top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer p-1 rounded ${
            isLg ? 'right-3' : 'right-2'
          }`}
        >
          <X className={isLg ? 'w-4 h-4' : 'w-3.5 h-3.5'} />
        </button>
      )}
    </div>
  );
}
