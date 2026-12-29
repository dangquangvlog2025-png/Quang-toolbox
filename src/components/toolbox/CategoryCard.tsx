import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import type { ToolCategory } from '../../types/toolbox';
import { ToolIcon } from '../ui/ToolIcon';

interface CategoryCardProps {
  category: ToolCategory;
  count: number;
}

export function CategoryCard({ category, count }: CategoryCardProps) {
  return (
    <Link
      to={`/category/${category.slug}`}
      className="group flex flex-col h-full p-5 rounded-[10px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-600 hover:shadow-md dark:hover:shadow-black/30 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
    >
      <div className="flex items-center justify-between gap-3 mb-3">
        <div
          className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105 ${category.accentBg} ${category.accentText}`}
        >
          <ToolIcon icon={category.icon} size="category" />
        </div>
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
          {count} {count === 1 ? 'tool' : 'tools'}
        </span>
      </div>

      <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors mb-1.5">
        {category.name}
      </h3>
      <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2 mb-4">
        {category.description}
      </p>
      <span className="mt-auto inline-flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300 group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors">
        Explore category
        <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}
