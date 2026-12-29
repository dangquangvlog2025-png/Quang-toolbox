import { Link } from 'react-router-dom';
import { CATEGORY_MAP } from '../../data/categories';
import type { ToolDefinition } from '../../types/toolbox';
import { FavoriteButton } from '../ui/FavoriteButton';
import { ToolIcon } from '../ui/ToolIcon';

interface ToolCardProps {
  tool: ToolDefinition;
  compact?: boolean;
}

export function ToolCard({ tool, compact = false }: ToolCardProps) {
  const category = CATEGORY_MAP[tool.category];
  const metaLabel = tool.subcategory
    ? `${category.name} · ${tool.subcategory}`
    : category.name;

  return (
    <Link
      to={`/tool/${tool.slug}`}
      title={tool.description}
      className={`group relative flex flex-col h-full rounded-[10px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-600 hover:shadow-md dark:hover:shadow-black/30 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
        compact ? 'p-4' : 'p-4 sm:p-5'
      }`}
    >
      <div className="flex items-start justify-between gap-2.5 mb-3">
        <div
          className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105 ${category.accentBg} ${category.accentText}`}
        >
          <ToolIcon icon={tool.icon} size="card" />
        </div>
        <FavoriteButton slug={tool.slug} className="!w-8 !h-8 shrink-0" />
      </div>

      <h3 className="font-display text-[15px] font-semibold text-slate-900 dark:text-slate-100 group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors leading-snug mb-1">
        {tool.name}
      </h3>
      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 leading-snug mb-2">
        {metaLabel}
      </p>
      <p className="text-[13px] text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2 mt-auto">
        {tool.description}
      </p>
    </Link>
  );
}
