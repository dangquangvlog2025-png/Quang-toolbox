import {
  KDP_PAPER_TYPES,
  calcCoverDimensions,
  type KdpBookFormat,
  type KdpPaperTypeId,
} from '../data/kdpSpecs';

export interface StudioAssetPage {
  id: string;
  sourceTool: string;
  title: string;
  kind: 'coloring' | 'activity' | 'low-content' | 'cover';
  dataUrl: string; // PNG data URL ready for multi-page builders
  answerDataUrl?: string; // Optional answer key page
  createdAt: string;
}

export interface KdpStudioProject {
  bookTitle: string;
  subtitle: string;
  author: string;
  seriesName: string;
  genre?: string;
  description?: string;
  descriptionHtml?: string;
  keywords?: Array<{ phrase: string; category: string }>;
  metadataReady?: boolean;
  keywordsReady?: boolean;
  checklistStates?: Record<string, boolean>;
  format: KdpBookFormat;
  paperType: KdpPaperTypeId;
  trimId: string;
  trimWidthIn: number;
  trimHeightIn: number;
  bleed: boolean;
  pageCount: number;
  insideMarginIn: number;
  outsideMarginIn: number;
  topMarginIn: number;
  bottomMarginIn: number;
  spineWidthIn: number;
  coverFullWidthIn: number;
  coverFullHeightIn: number;
  royaltyVerified?: {
    marketplace: string;
    listPrice: number;
    printingCost: number;
    netRoyalty: number;
    updatedAt: string;
  };
  preflightSummary?: {
    filename: string;
    pages: number;
    trimMatch: boolean;
    errorCount: number;
    warningCount: number;
    checkedAt: string;
  };
  coverReady?: boolean;
  coverUpdatedAt?: string;
}

export interface KdpStudioExportBundle {
  schema: 'quang-kdp-studio-bundle';
  version: 1;
  exportedAt: string;
  project: KdpStudioProject;
  assets: StudioAssetPage[];
  coverArtworkDataUrl?: string;
}

export interface KdpWorkflowStageStatus {
  id: string;
  stepNumber: number;
  label: string;
  toolSlug: string;
  to: string;
  completed: boolean;
  summary: string;
}

export interface KdpStudioWorkflowSummary {
  project: KdpStudioProject;
  stages: KdpWorkflowStageStatus[];
  completedStages: number;
  totalStages: number;
  queuedCounts: {
    coloring: number;
    activity: number;
    lowContent: number;
    total: number;
    hasCoverArtwork: boolean;
    interiorPdfName: string | null;
  };
}

const STORAGE_KEY = 'quang_kdp_studio_project_v1';
const MAX_BUNDLE_JSON_BYTES = 25 * 1024 * 1024;
const MAX_ASSETS = 60;

export const DEFAULT_KDP_STUDIO_PROJECT: KdpStudioProject = {
  bookTitle: 'My Original KDP Book',
  subtitle: '',
  author: '',
  seriesName: '',
  genre: 'Low-Content Journals & Notebooks',
  description: '',
  descriptionHtml: '',
  format: 'paperback',
  paperType: 'bw-white',
  trimId: '6x9',
  trimWidthIn: 6.0,
  trimHeightIn: 9.0,
  bleed: false,
  pageCount: 120,
  insideMarginIn: 0.375,
  outsideMarginIn: 0.25,
  topMarginIn: 0.25,
  bottomMarginIn: 0.25,
  spineWidthIn: 120 * 0.002252,
  coverFullWidthIn: 0.25 + 6.0 * 2 + 120 * 0.002252,
  coverFullHeightIn: 9.25,
};

// Runtime in-memory bus for generated images/PDFs so multi-megabyte assets never hit localStorage quota
interface KdpRuntimeBus {
  assets: StudioAssetPage[];
  coverArtworkDataUrl?: string;
  coverBackDataUrl?: string;
  lastInteriorPdfBytes?: Uint8Array;
  lastInteriorPdfName?: string;
}

const bus: KdpRuntimeBus = {
  assets: [],
};

const listeners = new Set<() => void>();

function notifyListeners(): void {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // Never allow one subscriber error to block others
    }
  });
}

export function subscribeStudioProject(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getStudioProject(): KdpStudioProject {
  if (typeof window === 'undefined') return { ...DEFAULT_KDP_STUDIO_PROJECT };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_KDP_STUDIO_PROJECT };
    return { ...DEFAULT_KDP_STUDIO_PROJECT, ...(JSON.parse(raw) as Partial<KdpStudioProject>) };
  } catch {
    return { ...DEFAULT_KDP_STUDIO_PROJECT };
  }
}

function writeProjectToStorage(next: KdpStudioProject): void {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors silently in restricted environments
    }
  }
}

export function updateStudioProject(patch: Partial<KdpStudioProject>): KdpStudioProject {
  const next = { ...getStudioProject(), ...patch };
  writeProjectToStorage(next);
  notifyListeners();
  return next;
}

export function resetStudioProject(): KdpStudioProject {
  const fresh: KdpStudioProject = { ...DEFAULT_KDP_STUDIO_PROJECT };
  writeProjectToStorage(fresh);
  bus.assets = [];
  bus.coverArtworkDataUrl = undefined;
  bus.coverBackDataUrl = undefined;
  bus.lastInteriorPdfBytes = undefined;
  bus.lastInteriorPdfName = undefined;
  notifyListeners();
  return fresh;
}

export function addStudioAsset(asset: Omit<StudioAssetPage, 'id' | 'createdAt'>): StudioAssetPage {
  const item: StudioAssetPage = {
    ...asset,
    id: `kdp-asset-${Date.now()}-${bus.assets.length + 1}`,
    createdAt: new Date().toISOString(),
  };
  bus.assets = [item, ...bus.assets].slice(0, MAX_ASSETS);
  notifyListeners();
  return item;
}

export function getStudioAssets(kind?: StudioAssetPage['kind']): StudioAssetPage[] {
  if (!kind) return [...bus.assets];
  return bus.assets.filter((a) => a.kind === kind);
}

export function removeStudioAsset(id: string): void {
  bus.assets = bus.assets.filter((a) => a.id !== id);
  notifyListeners();
}

export function clearStudioAssets(kind?: StudioAssetPage['kind']): void {
  bus.assets = kind ? bus.assets.filter((a) => a.kind !== kind) : [];
  notifyListeners();
}

export function setStudioCoverArtwork(frontCoverDataUrl: string, fullCoverDataUrl?: string): void {
  bus.coverArtworkDataUrl = fullCoverDataUrl || frontCoverDataUrl;
  bus.coverBackDataUrl = frontCoverDataUrl;
  updateStudioProject({ coverReady: true, coverUpdatedAt: new Date().toISOString() });
}

export function getStudioCoverArtwork(): string | undefined {
  return bus.coverArtworkDataUrl;
}

export function setStudioInteriorPdf(name: string, bytes: Uint8Array): void {
  bus.lastInteriorPdfName = name;
  bus.lastInteriorPdfBytes = bytes;
  notifyListeners();
}

export function getStudioInteriorPdf(): { name: string; bytes: Uint8Array } | null {
  if (!bus.lastInteriorPdfBytes || !bus.lastInteriorPdfName) return null;
  return { name: bus.lastInteriorPdfName, bytes: bus.lastInteriorPdfBytes };
}

export function exportStudioProjectBundle(): KdpStudioExportBundle {
  return {
    schema: 'quang-kdp-studio-bundle',
    version: 1,
    exportedAt: new Date().toISOString(),
    project: getStudioProject(),
    assets: getStudioAssets(),
    ...(bus.coverArtworkDataUrl ? { coverArtworkDataUrl: bus.coverArtworkDataUrl } : {}),
  };
}

function clampNum(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

function isValidImageDataUrl(val: unknown): val is string {
  return typeof val === 'string' && /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(val);
}

export function importStudioProjectBundle(
  rawJson: string
): { ok: true; project: KdpStudioProject; assetCount: number; hasCover: boolean } | { ok: false; error: string } {
  if (!rawJson || typeof rawJson !== 'string') {
    return { ok: false, error: 'Empty project bundle input.' };
  }
  if (rawJson.length > MAX_BUNDLE_JSON_BYTES) {
    return { ok: false, error: 'Project bundle exceeds the 25 MB maximum import limit.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax in the uploaded KDP project bundle.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Bundle root must be a valid JSON object.' };
  }

  const candidate = parsed as Partial<KdpStudioExportBundle>;
  if (candidate.schema !== 'quang-kdp-studio-bundle' || candidate.version !== 1) {
    return { ok: false, error: 'Unrecognized bundle file. Expected a QUANG KDP Studio v1 JSON export.' };
  }

  if (!candidate.project || typeof candidate.project !== 'object') {
    return { ok: false, error: 'Bundle is missing the required "project" configuration object.' };
  }

  const rawP = candidate.project as Partial<KdpStudioProject>;
  const format: KdpBookFormat = rawP.format === 'hardcover' ? 'hardcover' : 'paperback';
  const paperType: KdpPaperTypeId =
    rawP.paperType && rawP.paperType in KDP_PAPER_TYPES ? rawP.paperType : 'bw-white';
  const trimWidthIn = clampNum(rawP.trimWidthIn, 2, 18, DEFAULT_KDP_STUDIO_PROJECT.trimWidthIn);
  const trimHeightIn = clampNum(rawP.trimHeightIn, 2, 24, DEFAULT_KDP_STUDIO_PROJECT.trimHeightIn);
  const pageCount = Math.round(clampNum(rawP.pageCount, 1, 900, DEFAULT_KDP_STUDIO_PROJECT.pageCount));
  const dims = calcCoverDimensions({ trimWidthIn, trimHeightIn, pageCount, paperType, format });

  const normalizedKeywords = Array.isArray(rawP.keywords)
    ? rawP.keywords
        .filter((k): k is { phrase: string; category: string } => Boolean(k && typeof k === 'object'))
        .slice(0, 7)
        .map((k) => ({
          phrase: typeof k.phrase === 'string' ? k.phrase.slice(0, 100) : '',
          category: typeof k.category === 'string' ? k.category.slice(0, 60) : '',
        }))
    : undefined;

  const normalizedChecklist: Record<string, boolean> | undefined =
    rawP.checklistStates && typeof rawP.checklistStates === 'object'
      ? Object.fromEntries(
          Object.entries(rawP.checklistStates)
            .filter(([k, v]) => typeof k === 'string' && typeof v === 'boolean')
            .slice(0, 50)
        )
      : undefined;

  const nextProject: KdpStudioProject = {
    bookTitle: typeof rawP.bookTitle === 'string' ? rawP.bookTitle.slice(0, 200) : DEFAULT_KDP_STUDIO_PROJECT.bookTitle,
    subtitle: typeof rawP.subtitle === 'string' ? rawP.subtitle.slice(0, 250) : '',
    author: typeof rawP.author === 'string' ? rawP.author.slice(0, 120) : '',
    seriesName: typeof rawP.seriesName === 'string' ? rawP.seriesName.slice(0, 120) : '',
    genre: typeof rawP.genre === 'string' ? rawP.genre.slice(0, 100) : DEFAULT_KDP_STUDIO_PROJECT.genre,
    description: typeof rawP.description === 'string' ? rawP.description.slice(0, 8000) : '',
    descriptionHtml: typeof rawP.descriptionHtml === 'string' ? rawP.descriptionHtml.slice(0, 8000) : '',
    ...(normalizedKeywords ? { keywords: normalizedKeywords } : {}),
    metadataReady: Boolean(rawP.metadataReady),
    keywordsReady: Boolean(rawP.keywordsReady),
    ...(normalizedChecklist ? { checklistStates: normalizedChecklist } : {}),
    format,
    paperType,
    trimId: typeof rawP.trimId === 'string' ? rawP.trimId.slice(0, 32) : `${trimWidthIn}x${trimHeightIn}`,
    trimWidthIn: Number(trimWidthIn.toFixed(3)),
    trimHeightIn: Number(trimHeightIn.toFixed(3)),
    bleed: Boolean(rawP.bleed),
    pageCount,
    insideMarginIn: Number(clampNum(rawP.insideMarginIn, 0.2, 3, DEFAULT_KDP_STUDIO_PROJECT.insideMarginIn).toFixed(3)),
    outsideMarginIn: Number(clampNum(rawP.outsideMarginIn, 0.2, 3, DEFAULT_KDP_STUDIO_PROJECT.outsideMarginIn).toFixed(3)),
    topMarginIn: Number(clampNum(rawP.topMarginIn, 0.2, 3, DEFAULT_KDP_STUDIO_PROJECT.topMarginIn).toFixed(3)),
    bottomMarginIn: Number(clampNum(rawP.bottomMarginIn, 0.2, 3, DEFAULT_KDP_STUDIO_PROJECT.bottomMarginIn).toFixed(3)),
    spineWidthIn: Number(clampNum(rawP.spineWidthIn, 0.01, 5, dims.spineWidthIn).toFixed(4)),
    coverFullWidthIn: Number(clampNum(rawP.coverFullWidthIn, 4, 40, dims.fullWidthIn).toFixed(4)),
    coverFullHeightIn: Number(clampNum(rawP.coverFullHeightIn, 4, 30, dims.fullHeightIn).toFixed(4)),
    ...(rawP.royaltyVerified && typeof rawP.royaltyVerified === 'object'
      ? {
          royaltyVerified: {
            marketplace: String(rawP.royaltyVerified.marketplace || 'amazon.com').slice(0, 40),
            listPrice: clampNum(rawP.royaltyVerified.listPrice, 0, 10000, 9.99),
            printingCost: clampNum(rawP.royaltyVerified.printingCost, 0, 5000, 0),
            netRoyalty: clampNum(rawP.royaltyVerified.netRoyalty, -5000, 10000, 0),
            updatedAt: String(rawP.royaltyVerified.updatedAt || new Date().toISOString()),
          },
        }
      : {}),
    ...(rawP.preflightSummary && typeof rawP.preflightSummary === 'object'
      ? {
          preflightSummary: {
            filename: String(rawP.preflightSummary.filename || 'interior.pdf').slice(0, 160),
            pages: Math.round(clampNum(rawP.preflightSummary.pages, 0, 2000, pageCount)),
            trimMatch: Boolean(rawP.preflightSummary.trimMatch),
            errorCount: Math.round(clampNum(rawP.preflightSummary.errorCount, 0, 500, 0)),
            warningCount: Math.round(clampNum(rawP.preflightSummary.warningCount, 0, 500, 0)),
            checkedAt: String(rawP.preflightSummary.checkedAt || new Date().toISOString()),
          },
        }
      : {}),
    coverReady: Boolean(rawP.coverReady || isValidImageDataUrl(candidate.coverArtworkDataUrl)),
    ...(typeof rawP.coverUpdatedAt === 'string' ? { coverUpdatedAt: rawP.coverUpdatedAt } : {}),
  };

  const validAssets: StudioAssetPage[] = [];
  if (Array.isArray(candidate.assets)) {
    for (const rawAsset of candidate.assets.slice(0, MAX_ASSETS)) {
      if (!rawAsset || typeof rawAsset !== 'object') continue;
      const a = rawAsset as Partial<StudioAssetPage>;
      if (!['coloring', 'activity', 'low-content', 'cover'].includes(String(a.kind))) continue;
      if (!isValidImageDataUrl(a.dataUrl)) continue;
      validAssets.push({
        id: typeof a.id === 'string' ? a.id.slice(0, 80) : `imp-asset-${Date.now()}-${validAssets.length}`,
        sourceTool: typeof a.sourceTool === 'string' ? a.sourceTool.slice(0, 80) : 'Imported Bundle',
        title: typeof a.title === 'string' ? a.title.slice(0, 120) : 'Imported Page',
        kind: a.kind as StudioAssetPage['kind'],
        dataUrl: a.dataUrl,
        ...(isValidImageDataUrl(a.answerDataUrl) ? { answerDataUrl: a.answerDataUrl } : {}),
        createdAt: typeof a.createdAt === 'string' ? a.createdAt : new Date().toISOString(),
      });
    }
  }

  writeProjectToStorage(nextProject);
  bus.assets = validAssets;
  bus.coverArtworkDataUrl = isValidImageDataUrl(candidate.coverArtworkDataUrl)
    ? candidate.coverArtworkDataUrl
    : undefined;
  bus.coverBackDataUrl = bus.coverArtworkDataUrl;
  bus.lastInteriorPdfBytes = undefined;
  bus.lastInteriorPdfName = undefined;
  notifyListeners();

  return {
    ok: true,
    project: nextProject,
    assetCount: validAssets.length,
    hasCover: Boolean(bus.coverArtworkDataUrl),
  };
}

export function getStudioWorkflowSummary(): KdpStudioWorkflowSummary {
  const project = getStudioProject();
  const assets = getStudioAssets();
  const coloring = assets.filter((a) => a.kind === 'coloring').length;
  const activity = assets.filter((a) => a.kind === 'activity').length;
  const lowContent = assets.filter((a) => a.kind === 'low-content').length;
  const hasInteriorPdf = Boolean(bus.lastInteriorPdfName);

  const checklistValues = Object.values(project.checklistStates || {});
  const checklistDone = checklistValues.filter(Boolean).length;

  const stages: KdpWorkflowStageStatus[] = [
    {
      id: 'specs',
      stepNumber: 1,
      label: 'Trim & Margins',
      toolSlug: 'kdp-trim-size-calculator',
      to: '/tool/kdp-trim-size-calculator',
      completed: project.trimWidthIn > 0 && project.trimHeightIn > 0 && project.pageCount >= 24,
      summary: `${project.trimWidthIn}" × ${project.trimHeightIn}" · ${project.pageCount}p`,
    },
    {
      id: 'content',
      stepNumber: 2,
      label: 'Interior Builder',
      toolSlug: 'kdp-interior-pdf-builder',
      to: '/tool/kdp-interior-pdf-builder',
      completed: hasInteriorPdf || assets.length > 0,
      summary: hasInteriorPdf
        ? bus.lastInteriorPdfName!
        : assets.length > 0
        ? `${assets.length} queued page(s)`
        : 'Build or queue pages',
    },
    {
      id: 'preflight',
      stepNumber: 3,
      label: 'PDF Preflight',
      toolSlug: 'kdp-pdf-preflight-checker',
      to: '/tool/kdp-pdf-preflight-checker',
      completed: Boolean(project.preflightSummary && project.preflightSummary.errorCount === 0),
      summary: project.preflightSummary
        ? `${project.preflightSummary.errorCount} err · ${project.preflightSummary.warningCount} warn`
        : 'Not inspected',
    },
    {
      id: 'cover',
      stepNumber: 4,
      label: 'Cover & Preview',
      toolSlug: 'kdp-book-cover-designer',
      to: '/tool/kdp-book-cover-designer',
      completed: Boolean(project.coverReady),
      summary: project.coverReady
        ? `Ready (${project.coverFullWidthIn.toFixed(2)}"×${project.coverFullHeightIn.toFixed(2)}")`
        : `Spine ${project.spineWidthIn.toFixed(3)}"`,
    },
    {
      id: 'metadata',
      stepNumber: 5,
      label: 'Metadata & SEO',
      toolSlug: 'kdp-metadata-generator',
      to: '/tool/kdp-metadata-generator',
      completed: Boolean(project.metadataReady || (project.bookTitle && project.author && project.keywordsReady)),
      summary: project.keywordsReady ? 'Metadata & 7 keywords set' : project.bookTitle || 'Configure listing',
    },
    {
      id: 'launch',
      stepNumber: 6,
      label: 'Royalty & Checklist',
      toolSlug: 'kdp-publishing-checklist',
      to: '/tool/kdp-publishing-checklist',
      completed: Boolean(project.royaltyVerified && checklistDone >= 8),
      summary: project.royaltyVerified
        ? `Net ${project.royaltyVerified.netRoyalty.toFixed(2)} · ${checklistDone}/11 checks`
        : `${checklistDone}/11 checks`,
    },
  ];

  return {
    project,
    stages,
    completedStages: stages.filter((s) => s.completed).length,
    totalStages: stages.length,
    queuedCounts: {
      coloring,
      activity,
      lowContent,
      total: assets.length,
      hasCoverArtwork: Boolean(bus.coverArtworkDataUrl),
      interiorPdfName: bus.lastInteriorPdfName || null,
    },
  };
}
