// Centralized, editable Amazon KDP technical specifications & compliance reference module.
// Always verify figures against official Amazon KDP Help documentation before final commercial upload.

export const KDP_SPEC_META = {
  lastVerified: '2025-02-15',
  sources: [
    {
      title: 'Trim Size, Bleed, and Margins (Paperback)',
      url: 'https://kdp.amazon.com/en_US/help/topic/G201857950',
    },
    {
      title: 'Cover Specifications & Spine Calculations',
      url: 'https://kdp.amazon.com/en_US/help/topic/G201953020',
    },
    {
      title: 'Hardcover Trim Sizes & Cover Guidelines',
      url: 'https://kdp.amazon.com/en_US/help/topic/GHTDKBP3KV77P997',
    },
    {
      title: 'Print File Setup & Image Resolution (300 DPI)',
      url: 'https://kdp.amazon.com/en_US/help/topic/G202145400',
    },
  ],
};

export type KdpBookFormat = 'paperback' | 'hardcover';

export type KdpPaperTypeId = 'bw-white' | 'bw-cream' | 'standard-color' | 'premium-color' | 'custom';

export interface KdpTrimPreset {
  id: string;
  label: string;
  widthIn: number;
  heightIn: number;
  formats: KdpBookFormat[];
  popular?: boolean;
  notes?: string;
}

export const KDP_TRIM_SIZES: KdpTrimPreset[] = [
  { id: '5x8', label: '5" × 8" (Digest)', widthIn: 5.0, heightIn: 8.0, formats: ['paperback'], notes: 'Compact fiction & journals' },
  { id: '5.25x8', label: '5.25" × 8"', widthIn: 5.25, heightIn: 8.0, formats: ['paperback'] },
  { id: '5.5x8.5', label: '5.5" × 8.5" (Trade)', widthIn: 5.5, heightIn: 8.5, formats: ['paperback', 'hardcover'], popular: true, notes: 'Planners & memoirs' },
  { id: '6x9', label: '6" × 9" (US Trade Standard)', widthIn: 6.0, heightIn: 9.0, formats: ['paperback', 'hardcover'], popular: true, notes: 'Most popular KDP trim' },
  { id: '6.14x9.21', label: '6.14" × 9.21" (Royal)', widthIn: 6.14, heightIn: 9.21, formats: ['paperback', 'hardcover'] },
  { id: '6.69x9.61', label: '6.69" × 9.61"', widthIn: 6.69, heightIn: 9.61, formats: ['paperback'] },
  { id: '7x10', label: '7" × 10" (Executive)', widthIn: 7.0, heightIn: 10.0, formats: ['paperback', 'hardcover'], popular: true, notes: 'Workbooks & journals' },
  { id: '7.44x9.69', label: '7.44" × 9.69" (Crown Quarto)', widthIn: 7.44, heightIn: 9.69, formats: ['paperback'] },
  { id: '7.5x9.25', label: '7.5" × 9.25"', widthIn: 7.5, heightIn: 9.25, formats: ['paperback'] },
  { id: '8x10', label: '8" × 10"', widthIn: 8.0, heightIn: 10.0, formats: ['paperback'], popular: true },
  { id: '8.25x6', label: '8.25" × 6" (Landscape)', widthIn: 8.25, heightIn: 6.0, formats: ['paperback'] },
  { id: '8.25x8.25', label: '8.25" × 8.25" (Square)', widthIn: 8.25, heightIn: 8.25, formats: ['paperback'] },
  { id: '8.25x11', label: '8.25" × 11" (Hardcover Large)', widthIn: 8.25, heightIn: 11.0, formats: ['hardcover'] },
  { id: '8.5x8.5', label: '8.5" × 8.5" (Square Coloring)', widthIn: 8.5, heightIn: 8.5, formats: ['paperback'], popular: true, notes: 'Mandala & kids coloring books' },
  { id: '8.5x11', label: '8.5" × 11" (US Letter)', widthIn: 8.5, heightIn: 11.0, formats: ['paperback'], popular: true, notes: 'Activity, coloring & puzzle books' },
  { id: '8.27x11.69', label: '8.27" × 11.69" (A4)', widthIn: 8.27, heightIn: 11.69, formats: ['paperback'], notes: 'International notebooks & manuals' },
];

export interface KdpPaperSpec {
  id: KdpPaperTypeId;
  label: string;
  thicknessPerPageIn: number;
  minPagesPaperback: number;
  maxPagesPaperback: number;
  minPagesHardcover: number;
  maxPagesHardcover: number;
  spineTextMinPages: number;
  notes: string;
}

export const KDP_PAPER_TYPES: Record<KdpPaperTypeId, KdpPaperSpec> = {
  'bw-white': {
    id: 'bw-white',
    label: 'Black & White (White Paper)',
    thicknessPerPageIn: 0.002252,
    minPagesPaperback: 24,
    maxPagesPaperback: 828,
    minPagesHardcover: 75,
    maxPagesHardcover: 550,
    spineTextMinPages: 79,
    notes: 'Most common for low-content, coloring, puzzle, and non-fiction books.',
  },
  'bw-cream': {
    id: 'bw-cream',
    label: 'Black & White (Cream Paper)',
    thicknessPerPageIn: 0.0025,
    minPagesPaperback: 24,
    maxPagesPaperback: 776,
    minPagesHardcover: 75,
    maxPagesHardcover: 550,
    spineTextMinPages: 79,
    notes: 'Thicker warm stock typically chosen for fiction and novels.',
  },
  'standard-color': {
    id: 'standard-color',
    label: 'Standard Color (White Paper)',
    thicknessPerPageIn: 0.002252,
    minPagesPaperback: 72,
    maxPagesPaperback: 600,
    minPagesHardcover: 75,
    maxPagesHardcover: 550,
    spineTextMinPages: 79,
    notes: 'Lower-cost color printing (paperback minimum 72 pages).',
  },
  'premium-color': {
    id: 'premium-color',
    label: 'Premium Color (White Paper)',
    thicknessPerPageIn: 0.002347,
    minPagesPaperback: 24,
    maxPagesPaperback: 828,
    minPagesHardcover: 75,
    maxPagesHardcover: 550,
    spineTextMinPages: 79,
    notes: 'Heavyweight coated white stock for vivid full-color art and photo books.',
  },
  custom: {
    id: 'custom',
    label: 'Custom Paper Caliper (User Specified)',
    thicknessPerPageIn: 0.002252,
    minPagesPaperback: 24,
    maxPagesPaperback: 828,
    minPagesHardcover: 75,
    maxPagesHardcover: 550,
    spineTextMinPages: 79,
    notes: 'Specify an exact thickness-per-page value from KDP or another print-on-demand spec.',
  },
};

export interface KdpMarginTier {
  minPages: number;
  maxPages: number;
  insideIn: number;
}

// Official KDP minimum inside (gutter) margin schedule
export const KDP_INSIDE_MARGIN_TIERS: KdpMarginTier[] = [
  { minPages: 24, maxPages: 150, insideIn: 0.375 },
  { minPages: 151, maxPages: 300, insideIn: 0.5 },
  { minPages: 301, maxPages: 500, insideIn: 0.625 },
  { minPages: 501, maxPages: 700, insideIn: 0.75 },
  { minPages: 701, maxPages: 828, insideIn: 0.875 },
];

export const KDP_CONSTANTS = {
  bleedExtensionIn: 0.125, // Added to top, bottom, and outside edges for full-bleed interiors & paperback covers
  noBleedMinOutsideIn: 0.25,
  bleedMinOutsideIn: 0.375, // From trim edge (0.25" safe area inside + 0.125" bleed outside)
  minTopBottomNoBleedIn: 0.25,
  hardcoverWrapAndOverhangWidthPerSideIn: 0.591, // Approx case-laminate wrap + board overhang per side; vary by template
  hardcoverWrapAndOverhangHeightTotalIn: 1.417, // Approx top+bottom board + wrap allowance; always verify with downloaded KDP hardcover calculator
  barcodeWidthIn: 2.0,
  barcodeHeightIn: 1.2,
  barcodeSafeOffsetIn: 0.25,
  minRecommendedDpi: 300,
  maxKeywordSlots: 7,
  maxKeywordCharsPerSlot: 50,
  maxDescriptionChars: 4000,
  maxTitleChars: 200,
};

export function inToMm(inches: number): number {
  return inches * 25.4;
}

export function mmToIn(mm: number): number {
  return mm / 25.4;
}

export function inToCm(inches: number): number {
  return inches * 2.54;
}

export function cmToIn(cm: number): number {
  return cm / 2.54;
}

export function inToPt(inches: number): number {
  return inches * 72;
}

export function ptToIn(pt: number): number {
  return pt / 72;
}

export function calcMinimumMargins(pageCount: number, bleed: boolean) {
  const safePages = Math.max(24, Math.min(828, Math.round(pageCount)));
  const tier =
    KDP_INSIDE_MARGIN_TIERS.find((t) => safePages >= t.minPages && safePages <= t.maxPages) ??
    KDP_INSIDE_MARGIN_TIERS[KDP_INSIDE_MARGIN_TIERS.length - 1];
  const outsideIn = bleed ? KDP_CONSTANTS.bleedMinOutsideIn : KDP_CONSTANTS.noBleedMinOutsideIn;
  const topIn = bleed ? KDP_CONSTANTS.bleedMinOutsideIn : KDP_CONSTANTS.minTopBottomNoBleedIn;
  const bottomIn = bleed ? KDP_CONSTANTS.bleedMinOutsideIn : KDP_CONSTANTS.minTopBottomNoBleedIn;
  return {
    insideIn: tier.insideIn,
    outsideIn,
    topIn,
    bottomIn,
    bleedIn: bleed ? KDP_CONSTANTS.bleedExtensionIn : 0,
  };
}

export function calcSpineWidth(
  pageCount: number,
  paperType: KdpPaperTypeId,
  customThicknessPerPageIn?: number,
  format: KdpBookFormat = 'paperback',
  hardcoverBoardAllowanceIn = 0.09 // Optional hardcover board/hinge variance user can adjust
) {
  const spec = KDP_PAPER_TYPES[paperType];
  const perPage =
    paperType === 'custom' && customThicknessPerPageIn && customThicknessPerPageIn > 0
      ? customThicknessPerPageIn
      : spec.thicknessPerPageIn;
  const minPages = format === 'hardcover' ? spec.minPagesHardcover : spec.minPagesPaperback;
  const maxPages = format === 'hardcover' ? spec.maxPagesHardcover : spec.maxPagesPaperback;
  const interiorBlockIn = pageCount * perPage;
  const spineWidthIn = format === 'hardcover' ? interiorBlockIn + hardcoverBoardAllowanceIn : interiorBlockIn;
  const spineTextAllowed = pageCount >= spec.spineTextMinPages;
  const warnings: string[] = [];
  if (pageCount < minPages || pageCount > maxPages) {
    warnings.push(
      `${spec.label} (${format}) supports ${minPages}–${maxPages} pages; ${pageCount} pages is outside the supported range.`
    );
  }
  if (!spineTextAllowed) {
    warnings.push(
      `KDP does not permit spine text below ${spec.spineTextMinPages} pages due to manufacturing tolerance.`
    );
  }
  return {
    perPageIn: perPage,
    interiorBlockIn,
    spineWidthIn,
    spineTextAllowed,
    minPages,
    maxPages,
    warnings,
  };
}

export function calcCoverDimensions(params: {
  trimWidthIn: number;
  trimHeightIn: number;
  pageCount: number;
  paperType: KdpPaperTypeId;
  customThicknessPerPageIn?: number;
  format: KdpBookFormat;
}) {
  const spine = calcSpineWidth(
    params.pageCount,
    params.paperType,
    params.customThicknessPerPageIn,
    params.format
  );

  if (params.format === 'hardcover') {
    const wrapSide = KDP_CONSTANTS.hardcoverWrapAndOverhangWidthPerSideIn;
    const wrapHeight = KDP_CONSTANTS.hardcoverWrapAndOverhangHeightTotalIn;
    const fullWidthIn = wrapSide * 2 + params.trimWidthIn * 2 + spine.spineWidthIn;
    const fullHeightIn = params.trimHeightIn + wrapHeight;
    return {
      ...spine,
      bleedOrWrapSideIn: wrapSide,
      bleedOrWrapTopBottomIn: wrapHeight / 2,
      fullWidthIn,
      fullHeightIn,
      fullWidthPx300: Math.round(fullWidthIn * 300),
      fullHeightPx300: Math.round(fullHeightIn * 300),
    };
  }

  const bleed = KDP_CONSTANTS.bleedExtensionIn;
  const fullWidthIn = bleed * 2 + params.trimWidthIn * 2 + spine.spineWidthIn;
  const fullHeightIn = params.trimHeightIn + bleed * 2;
  return {
    ...spine,
    bleedOrWrapSideIn: bleed,
    bleedOrWrapTopBottomIn: bleed,
    fullWidthIn,
    fullHeightIn,
    fullWidthPx300: Math.round(fullWidthIn * 300),
    fullHeightPx300: Math.round(fullHeightIn * 300),
  };
}
