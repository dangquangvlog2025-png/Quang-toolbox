import { useEffect, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  RotateCcw,
  Upload,
} from 'lucide-react';
import {
  exportStudioProjectBundle,
  getStudioWorkflowSummary,
  importStudioProjectBundle,
  resetStudioProject,
  subscribeStudioProject,
  type KdpStudioWorkflowSummary,
} from '../../utils/kdpStudioStore';
import { downloadTextFile } from '../../utils/browser';

interface KdpStudioWorkflowBarProps {
  activeSlug?: string;
  compactByDefault?: boolean;
}

export function KdpStudioWorkflowBar({
  activeSlug,
  compactByDefault = false,
}: KdpStudioWorkflowBarProps) {
  const [summary, setSummary] = useState<KdpStudioWorkflowSummary>(() => getStudioWorkflowSummary());
  const [expanded, setExpanded] = useState<boolean>(!compactByDefault);
  const [confirmReset, setConfirmReset] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setSummary(getStudioWorkflowSummary());
    return subscribeStudioProject(() => {
      setSummary(getStudioWorkflowSummary());
    });
  }, []);

  const showNotice = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 5000);
  };

  const handleExportBundle = () => {
    const bundle = exportStudioProjectBundle();
    const safeTitle = (bundle.project.bookTitle || 'kdp-book')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'kdp-book';
    downloadTextFile(
      `${safeTitle}-kdp-studio-bundle.json`,
      JSON.stringify(bundle, null, 2),
      'application/json'
    );
    showNotice(
      'ok',
      `Exported "${bundle.project.bookTitle}" studio bundle (${bundle.assets.length} queued page(s)).`
    );
  };

  const handleImportBundle = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) {
      showNotice('err', 'Project bundle exceeds the 25 MB maximum file size.');
      return;
    }
    try {
      const text = await file.text();
      const result = importStudioProjectBundle(text);
      if (!result.ok) {
        showNotice('err', result.error);
        return;
      }
      setConfirmReset(false);
      showNotice(
        'ok',
        `Loaded "${result.project.bookTitle}" (${result.project.trimWidthIn}"×${result.project.trimHeightIn}", ${result.project.pageCount}p, ${result.assetCount} asset(s)).`
      );
    } catch {
      showNotice('err', 'Failed to read the selected project bundle file.');
    }
  };

  const handleConfirmReset = () => {
    resetStudioProject();
    setConfirmReset(false);
    showNotice('ok', 'Started a clean KDP Studio project with default paperback specs.');
  };

  const { project, stages, completedStages, totalStages, queuedCounts } = summary;

  return (
    <div className="no-print rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/90 p-4 sm:p-5 space-y-3">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-slate-900 dark:bg-blue-600 text-white flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                Active KDP Studio Project
              </span>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                ({completedStages}/{totalStages} workflow stages)
              </span>
            </div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              {project.bookTitle || 'Untitled KDP Book'}
              <span className="ml-2 font-normal font-mono text-xs text-slate-600 dark:text-slate-400">
                {project.format} · {project.trimWidthIn}&quot; × {project.trimHeightIn}&quot; · {project.pageCount}p · Spine {project.spineWidthIn.toFixed(3)}&quot;
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportBundle}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export Project
          </button>

          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
            <Upload className="w-3.5 h-3.5" /> Import Project
            <input type="file" accept=".json,application/json" onChange={handleImportBundle} className="hidden" />
          </label>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          ) : (
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={handleConfirmReset}
                className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium hover:bg-rose-500 cursor-pointer"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-expanded={expanded}
          >
            {expanded ? (
              <>
                Hide Steps <ChevronUp className="w-3.5 h-3.5" />
              </>
            ) : (
              <>
                Workflow ({completedStages}/{totalStages}) <ChevronDown className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`px-3 py-2 rounded-lg border text-xs font-medium ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/60 text-rose-800 dark:text-rose-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {expanded && (
        <div className="space-y-3 pt-1">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {stages.map((stage) => {
              const isCurrent = activeSlug === stage.toolSlug;
              return (
                <Link
                  key={stage.id}
                  to={stage.to}
                  className={`block p-2.5 rounded-lg border transition-colors ${
                    isCurrent
                      ? 'border-blue-600 dark:border-blue-500 bg-blue-50/70 dark:bg-blue-950/40'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[11px] font-mono">
                    <span className={isCurrent ? 'font-bold text-blue-700 dark:text-blue-400' : 'text-slate-400'}>
                      0{stage.stepNumber}
                    </span>
                    {stage.completed && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />}
                  </div>
                  <div className="mt-0.5 text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {stage.label}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {stage.summary}
                  </div>
                </Link>
              );
            })}
          </div>

          {(queuedCounts.total > 0 || queuedCounts.hasCoverArtwork || queuedCounts.interiorPdfName) && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300 pt-1 border-t border-slate-200/80 dark:border-slate-800">
              <span className="font-semibold text-slate-700 dark:text-slate-200">Studio Queue:</span>
              {queuedCounts.coloring > 0 && (
                <Link to="/tool/kdp-coloring-book-interior-builder" className="text-blue-600 dark:text-blue-400 hover:underline">
                  {queuedCounts.coloring} Coloring Page(s) →
                </Link>
              )}
              {queuedCounts.activity > 0 && (
                <Link to="/tool/activity-book-generator" className="text-blue-600 dark:text-blue-400 hover:underline">
                  {queuedCounts.activity} Activity/Puzzle Sheet(s) →
                </Link>
              )}
              {queuedCounts.lowContent > 0 && (
                <Link to="/tool/kdp-interior-pdf-builder" className="text-blue-600 dark:text-blue-400 hover:underline">
                  {queuedCounts.lowContent} Interior Template(s) →
                </Link>
              )}
              {queuedCounts.interiorPdfName && (
                <Link to="/tool/kdp-pdf-preflight-checker" className="text-blue-600 dark:text-blue-400 hover:underline">
                  PDF: {queuedCounts.interiorPdfName} →
                </Link>
              )}
              {queuedCounts.hasCoverArtwork && (
                <Link to="/tool/kdp-book-previewer" className="text-blue-600 dark:text-blue-400 hover:underline">
                  Full Cover Artwork Ready →
                </Link>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
