import { Star } from 'lucide-react';
import { useToolbox } from '../../context/ToolboxContext';

interface FavoriteButtonProps {
  slug: string;
  showLabel?: boolean;
  className?: string;
}

export function FavoriteButton({ slug, showLabel = false, className = '' }: FavoriteButtonProps) {
  const { isFavorite, toggleFavorite } = useToolbox();
  const active = isFavorite(slug);

  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleFavorite(slug);
      }}
      aria-label={active ? 'Remove from favorites' : 'Add to favorites'}
      aria-pressed={active}
      title={active ? 'Remove from favorites' : 'Add to favorites'}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
        showLabel
          ? `px-3.5 py-2 text-sm font-medium border whitespace-nowrap shrink-0 ${
              active
                ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300'
                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
            }`
          : `w-8 h-8 ${
              active
                ? 'text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/50'
                : 'text-slate-400 dark:text-slate-500 hover:text-amber-500 dark:hover:text-amber-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`
      } ${className}`}
    >
      <Star className={`w-4 h-4 ${active ? 'fill-current' : ''}`} />
      {showLabel && <span>{active ? 'Favorited' : 'Favorite'}</span>}
    </button>
  );
}
