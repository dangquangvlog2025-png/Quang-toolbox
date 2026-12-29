import { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Star } from 'lucide-react';
import { useToolbox } from '../context/ToolboxContext';
import { TOOL_BY_SLUG } from '../data/tools';
import { Breadcrumb } from '../components/ui/Breadcrumb';
import { ToolGrid } from '../components/toolbox/ToolGrid';
import { EmptyState } from '../components/ui/EmptyState';
import { updatePageMeta } from '../utils/seo';

export default function FavoritesPage() {
  const { favorites } = useToolbox();

  useEffect(() => {
    updatePageMeta(
      'Favorite Tools – QUANG TOOLBOX',
      'Quickly access your bookmarked favorite online tools saved privately in your browser.'
    );
  }, []);

  const tools = useMemo(
    () => favorites.map((slug) => TOOL_BY_SLUG[slug]).filter(Boolean),
    [favorites]
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      <div className="space-y-3">
        <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'Favorites' }]} />
        <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          Favorite Tools
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Saved locally in your browser so your go-to utilities stay one click away.
        </p>
      </div>

      {tools.length > 0 ? (
        <ToolGrid tools={tools} />
      ) : (
        <EmptyState
          icon={Star}
          title="No favorite tools yet"
          description="Click the star icon on any tool card or tool page to bookmark it here."
          action={
            <Link
              to="/all-tools"
              className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 dark:bg-blue-600 text-white"
            >
              Browse All Tools
            </Link>
          }
        />
      )}
    </div>
  );
}
