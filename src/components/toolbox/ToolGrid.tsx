import type { ToolDefinition } from '../../types/toolbox';
import { ToolCard } from './ToolCard';

interface ToolGridProps {
  tools: ToolDefinition[];
  className?: string;
  compact?: boolean;
}

export function ToolGrid({ tools, className = '', compact = false }: ToolGridProps) {
  return (
    <div
      className={`grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-4 items-stretch ${className}`}
    >
      {tools.map((tool) => (
        <ToolCard key={tool.slug} tool={tool} compact={compact} />
      ))}
    </div>
  );
}
