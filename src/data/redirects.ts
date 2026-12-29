import type { CategoryId } from '../types/toolbox';

/**
 * Legacy category slug -> canonical category slug mapping.
 * Preserves all 23 old bookmarks and external links via client redirects.
 */
export const LEGACY_CATEGORY_REDIRECTS: Record<string, CategoryId> = {
  security: 'security-tools',
  programming: 'programming-tools',
  text: 'text-tools',
  finance: 'finance-tools',
  date: 'date-time-tools',
  image: 'image-tools',
  'amazon-kdp': 'amazon-kdp-tools',
  pdf: 'pdf-tools',
  create: 'create-tools',
  barcode: 'barcode-qr-tools',
  network: 'network-tools',
  color: 'color-tools',
  puzzles: 'puzzles-games',
  misc: 'puzzles-games',
  // Consolidated suite categories
  invoices: 'finance-tools',
  edit: 'pdf-tools',
  organize: 'pdf-tools',
  'optimize-repair': 'pdf-tools',
  'security-privacy': 'pdf-tools',
  'view-check': 'pdf-tools',
  'convert-from-pdf': 'pdf-tools',
  'convert-images': 'image-tools',
  desktop: 'pdf-tools',
  // Network Tools group aliases
  'ip-tools': 'network-tools',
  'dns-tools': 'network-tools',
  'network-diagnostics': 'network-tools',
  'ssl-tools': 'network-tools',
  'http-tools': 'network-tools',
  'url-tools': 'network-tools',
};

/**
 * All 11 merged duplicate tool slugs -> canonical tool slug.
 * Also used to migrate localStorage Favorites, Recent, Usage Counts, and Pinned Frequent.
 */
export const LEGACY_TOOL_REDIRECTS: Record<string, string> = {
  'doc-to-pdf': 'word-to-pdf',
  'docx-to-pdf': 'word-to-pdf',
  'ppt-to-pdf': 'powerpoint-to-pdf',
  'pptx-to-pdf': 'powerpoint-to-pdf',
  'xls-to-pdf': 'excel-to-pdf',
  'xlsx-to-pdf': 'excel-to-pdf',
  'pub-to-pdf': 'publisher-to-pdf',
  'pdf-to-docx': 'pdf-to-word',
  'pdf-to-pptx': 'pdf-to-powerpoint',
  'pdf-to-xlsx': 'pdf-to-excel',
  'pdf-to-pdfa-export': 'pdf-to-pdfa',
};

/**
 * Optional subcategory tab preset for legacy suite category URLs.
 */
export const LEGACY_CATEGORY_SUBCATEGORY_PRESET: Record<string, string> = {
  invoices: 'invoices-e-invoices',
  edit: 'edit-pdf',
  organize: 'organize-pdf',
  'optimize-repair': 'compress-optimize',
  'security-privacy': 'protect-privacy',
  'view-check': 'view-inspect',
  'convert-from-pdf': 'convert-from-pdf',
  'convert-images': 'image-conversion',
  desktop: 'desktop-workspace',
  misc: 'random-games',
  'ip-tools': 'ip-address-tools',
  'dns-tools': 'dns-domain-tools',
  'network-diagnostics': 'network-diagnostics',
  'ssl-tools': 'ssl-security-tools',
  'http-tools': 'http-api-tools',
  'url-tools': 'url-browser-tools',
};

export function resolveToolSlug(slug: string): string {
  return LEGACY_TOOL_REDIRECTS[slug] ?? slug;
}

export function resolveCategorySlug(slug: string): { slug: string; subcategory?: string } {
  const target = LEGACY_CATEGORY_REDIRECTS[slug];
  if (!target) return { slug };
  return {
    slug: target,
    subcategory: LEGACY_CATEGORY_SUBCATEGORY_PRESET[slug],
  };
}
