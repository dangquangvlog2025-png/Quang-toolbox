import type { LucideIcon } from 'lucide-react';
import { Wrench } from 'lucide-react';

export type ToolIconSize = 'sm' | 'category' | 'card' | 'detail';

interface ToolIconProps {
  icon?: LucideIcon | null;
  size?: ToolIconSize;
  className?: string;
}

const SIZE_CLASSES: Record<ToolIconSize, string> = {
  sm: 'w-4 h-4',
  category: 'w-6 h-6',
  card: 'w-5 h-5',
  detail: 'w-7 h-7',
};

/**
 * Standardized Icon Design System wrapper with safe fallback icon.
 * Category icons: 24px (w-6 h-6), Tool Card icons: 20-24px, Tool Detail icons: 28px+.
 */
export function ToolIcon({ icon, size = 'card', className = '' }: ToolIconProps) {
  const Icon = icon || Wrench;
  return <Icon className={`${SIZE_CLASSES[size]} shrink-0 ${className}`.trim()} aria-hidden="true" />;
}
