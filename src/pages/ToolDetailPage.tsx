import { Suspense, lazy, useEffect, useMemo } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { TOOL_BY_SLUG, TOOLS } from '../data/tools';
import { resolveToolSlug } from '../data/redirects';
import { useToolbox } from '../context/ToolboxContext';
import { ToolPageLayout } from '../components/toolbox/ToolPageLayout';
import { EmptyState } from '../components/ui/EmptyState';
import { ToolErrorBoundary } from '../components/ui/ToolErrorBoundary';
import { updatePageMeta } from '../utils/seo';

export default function ToolDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { recordRecentTool } = useToolbox();

  const canonicalSlug = slug ? resolveToolSlug(slug) : undefined;
  const shouldRedirect = Boolean(slug && canonicalSlug && canonicalSlug !== slug && TOOL_BY_SLUG[canonicalSlug]);
  const tool = canonicalSlug ? TOOL_BY_SLUG[canonicalSlug] : undefined;

  useEffect(() => {
    if (!tool || shouldRedirect) return;
    recordRecentTool(tool.slug);
    updatePageMeta(`${tool.name} – QUANG TOOLBOX`, tool.description);
  }, [tool, shouldRedirect, recordRecentTool]);

  const LazyToolComponent = useMemo(() => {
    if (!tool || shouldRedirect) return null;
    return lazy(tool.loader);
  }, [tool, shouldRedirect]);

  if (shouldRedirect && canonicalSlug) {
    return <Navigate to={`/tool/${canonicalSlug}`} replace />;
  }

  if (!tool || !LazyToolComponent) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <EmptyState
          title="Tool not found"
          description={`We could not find the requested tool URL. Browse the complete directory of ${TOOLS.length} utilities.`}
          action={
            <Link
              to="/all-tools"
              className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 dark:bg-blue-600 text-white"
            >
              Browse All Tools
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <ToolPageLayout tool={tool}>
      <ToolErrorBoundary toolName={tool.name} resetKey={tool.slug}>
        <Suspense
          fallback={
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin" />
              <span className="text-sm">Loading {tool.name}...</span>
            </div>
          }
        >
          <LazyToolComponent />
        </Suspense>
      </ToolErrorBoundary>
    </ToolPageLayout>
  );
}
