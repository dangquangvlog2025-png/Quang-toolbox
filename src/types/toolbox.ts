import type { LucideIcon } from 'lucide-react';
import type { ComponentType } from 'react';

export type CategoryId =
  | 'security-tools'
  | 'programming-tools'
  | 'text-tools'
  | 'finance-tools'
  | 'date-time-tools'
  | 'image-tools'
  | 'amazon-kdp-tools'
  | 'pdf-tools'
  | 'convert-to-pdf'
  | 'create-tools'
  | 'barcode-qr-tools'
  | 'network-tools'
  | 'color-tools'
  | 'unit-converters'
  | 'puzzles-games';

export type ToolStatus = 'active' | 'partial' | 'ui-only' | 'deprecated' | 'broken';

export type ProcessingType = 'client-side' | 'server-side' | 'hybrid' | 'external-api';

export type QaStatus =
  | 'fully-tested'
  | 'working-unverified'
  | 'partial'
  | 'ui-only'
  | 'broken';

export interface ToolCategory {
  id: CategoryId;
  name: string;
  slug: string;
  description: string;
  icon: LucideIcon;
  accentBg: string;
  accentText: string;
  displayOrder: number;
  relatedCategories: CategoryId[];
}

export interface ToolSubcategory {
  id: string;
  name: string;
  categoryId: CategoryId;
  count: number;
}

export interface ToolFaqItem {
  q: string;
  a: string;
}

export interface ToolDefinition {
  id: number;
  name: string;
  slug: string;
  category: CategoryId;
  categoryId?: CategoryId;
  subcategory?: string;
  subcategoryId?: string;
  description: string;
  icon: LucideIcon;
  aliases?: string[];
  keywords: string[];
  instructions: string[];
  acceptedFormats?: string[];
  outputFormats?: string[];
  faq?: ToolFaqItem[];
  badgeText?: string;
  badgeColor?: string;
  status: ToolStatus;
  processingType?: ProcessingType;
  displayOrder?: number;
  relatedToolIds?: number[];
  loader: () => Promise<{ default: ComponentType }>;
}

/**
 * Normalized Registry V2 record returned by TOOL_REGISTRY (single source of truth).
 */
export interface ToolRegistryEntry extends ToolDefinition {
  categoryId: CategoryId;
  subcategory: string;
  subcategoryId: string;
  route: string;
  processingType: ProcessingType;
  outputFormats: string[];
  displayOrder: number;
  relatedToolIds: number[];
}

export interface RecentToolEntry {
  slug: string;
  openedAt: number;
}
