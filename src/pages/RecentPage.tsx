import { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Trash2 } from 'lucide-react';
import { useToolbox } from '../context/ToolboxContext';
import { TOOL_BY_SLUG } from '../data/tools';
import { Breadcrumb } from '../components/ui/Breadcrumb';
import { ToolGrid } from '../components/toolbox/ToolGrid';
import { EmptyState } from '../components/ui/EmptyState';
import { updatePageMeta } from '../utils/seo';

export default function RecentPage() {
  const { recentTools, clearRecentTools } = useToolbox();

  useEffect(() => {
    updatePageMeta(
      'Recently Used Tools – QUANG TOOLBOX',
      'Return to the online tools you opened recently. History is stored locally and can be cleared anytime.'
    );
  }, []);

  const tools = useMemo(
    () => recentTools.map((entry) => TOOL_BY_SLUG[entry.slug]).filter(Boolean),
    [recentTools]
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      <div className="space-y-3">
        <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'Recently Used' }]} />
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Recently Used
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Your local browsing history across QUANG TOOLBOX.
            </p>
          </div>
          {tools.length > 0 && (
            <button
              type="button"
              onClick={clearRecentTools}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 dark:hover:bg-rose-950/30 dark:hover:text-rose-300 cursor-pointer self-start"
            >
              <Trash2 className="w-4 h-4" /> Clear History
            </button>
          )}
        </div>
      </div>

      {tools.length > 0 ? (
        <ToolGrid tools={tools} />
      ) : (
        <EmptyState
          icon={Clock}
          title="No recent activity"
          description="Tools you open will automatically appear here for quick access."
          action={
            <Link
              to="/all-tools"
              className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 dark:bg-blue-600 text-white"
            >
              Explore All Tools
            </Link>
          }
        />
      )}
    </div>
  );
}
