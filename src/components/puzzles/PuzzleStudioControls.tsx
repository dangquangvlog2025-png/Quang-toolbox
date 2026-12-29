import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Download, FileText, Image as ImageIcon, Send } from 'lucide-react';
import { exportCanvasesToPdf, exportCanvasPng, downloadSvgString, queuePuzzleForKdpStudio } from '../../utils/puzzleExportHelpers';

interface PuzzleStudioActionBarProps {
  sourceTool: string;
  puzzleTitle: string;
  fileSlug: string;
  buildPuzzleCanvas: () => HTMLCanvasElement;
  buildAnswerCanvas?: () => HTMLCanvasElement;
  buildSvgString?: () => string;
  showSolution?: boolean;
  onToggleSolution?: () => void;
}

export function PuzzleStudioActionBar({
  sourceTool,
  puzzleTitle,
  fileSlug,
  buildPuzzleCanvas,
  buildAnswerCanvas,
  buildSvgString,
}: PuzzleStudioActionBarProps) {
  const [queued, setQueued] = useState<string | null>(null);

  const handlePng = () => {
    exportCanvasPng(`${fileSlug}.png`, buildPuzzleCanvas());
  };

  const handleSvg = () => {
    if (!buildSvgString) return;
    downloadSvgString(`${fileSlug}.svg`, buildSvgString());
  };

  const handlePdf = () => {
    const pages = [buildPuzzleCanvas()];
    if (buildAnswerCanvas) pages.push(buildAnswerCanvas());
    exportCanvasesToPdf(`${fileSlug}.pdf`, pages);
  };

  const handleQueueKdp = () => {
    const puzzleCanvas = buildPuzzleCanvas();
    const answerCanvas = buildAnswerCanvas ? buildAnswerCanvas() : undefined;
    queuePuzzleForKdpStudio({
      sourceTool,
      title: puzzleTitle,
      puzzleCanvas,
      answerCanvas,
    });
    setQueued(puzzleTitle);
    setTimeout(() => setQueued(null), 4000);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={handlePng}
        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
      >
        <ImageIcon className="w-3.5 h-3.5" /> Export PNG
      </button>

      {buildSvgString && (
        <button
          type="button"
          onClick={handleSvg}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" /> Export SVG
        </button>
      )}

      <button
        type="button"
        onClick={handlePdf}
        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
      >
        <FileText className="w-3.5 h-3.5" /> Print PDF
      </button>

      <button
        type="button"
        onClick={handleQueueKdp}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-medium hover:bg-slate-800 dark:hover:bg-blue-500 whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Send className="w-3.5 h-3.5" /> Send to KDP Interior
      </button>

      {queued && (
        <Link
          to="/tool/kdp-interior-pdf-builder"
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 text-xs font-medium text-emerald-700 dark:text-emerald-300 whitespace-nowrap shrink-0"
        >
          <CheckCircle2 className="w-3.5 h-3.5" /> Queued! Open KDP Builder →
        </Link>
      )}
    </div>
  );
}
