import { KDP_CONSTANTS } from '../data/kdpSpecs';

export const KDP_GENRE_PRESETS = [
  'Low-Content Journals & Notebooks',
  'Adult Coloring Books',
  'Puzzle & Brain Games',
  'Children’s Activity Books',
  'Planners & Productivity',
  'Non-Fiction How-To & Reference',
  'Fiction / Novel',
] as const;

export type KdpGenrePreset = (typeof KDP_GENRE_PRESETS)[number];

export interface GeneratedMetadataTemplate {
  title: string;
  subtitle: string;
  description: string;
}

const GENRE_IDEAS: Record<string, GeneratedMetadataTemplate> = {
  'Low-Content Journals & Notebooks': {
    title: 'Botanical Field & Study Notebook',
    subtitle: 'Minimalist Lined Journal for Daily Notes, Ideas, and Reflections',
    description:
      'Designed for clear everyday writing, journaling, and organized note-taking with clean crisp lines and balanced print margins.\nIncludes spacious ruled pages ideal for home, studio, or classroom use.',
  },
  'Adult Coloring Books': {
    title: 'Calm Botanical & Geometric Patterns',
    subtitle: 'Single-Sided Mindful Coloring Collection for Relaxation and Focus',
    description:
      'Unwind with original, crisp black-and-white line illustrations designed to reduce marker and pencil bleed-through.\nSingle-sided pages allow easy removal for display or gifting.',
  },
  'Puzzle & Brain Games': {
    title: 'Large Print Brain Teasers Collection',
    subtitle: 'Curated Sudoku, Word Search, and Logic Puzzles with Complete Answer Keys',
    description:
      'Challenge your mind with clean, readable puzzle grids arranged across progressive difficulty tiers.\nFull answer keys at the back of the book make checking solutions effortless.',
  },
  'Children’s Activity Books': {
    title: 'Curious Explorers Activity Workbook',
    subtitle: 'Dot-to-Dot, Mazes, Matching Games, and Early Logic Challenges',
    description:
      'Keep young learners engaged with age-calibrated puzzles, dot-to-dot illustrations, and pattern games crafted for independent play.\nIncludes clear instructions and complete answer keys.',
  },
  'Planners & Productivity': {
    title: 'Focused Weekly & Habit Organizer',
    subtitle: 'Structured Daily Priorities, Habit Tracking, and Goal Review Sheets',
    description:
      'Stay consistent year-round using distraction-free weekly spreads, 31-day habit grids, and milestone review templates printed on clean margins.',
  },
  'Non-Fiction How-To & Reference': {
    title: 'Practical Step-by-Step Field Manual',
    subtitle: 'Clear Frameworks, Checklists, and Real-World Reference Workflows',
    description:
      'A concise, practical handbook organized into actionable sections, troubleshooting checklists, and repeatable workflows readers can apply immediately.',
  },
  'Fiction / Novel': {
    title: 'Lanterns Over Harbor Street',
    subtitle: 'A Standalone Mystery & Suspense Novel',
    description:
      'When an unexpected archive letter resurfaces decades after a coastal storm, two strangers piece together forgotten clues that reshape the harbor town.',
  },
};

export function generateGenreMetadataTemplate(genre: string): GeneratedMetadataTemplate {
  return GENRE_IDEAS[genre] || GENRE_IDEAS['Low-Content Journals & Notebooks'];
}

export function escapeHtmlBasic(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function sanitizeKdpPreviewHtml(raw: string): string {
  // Permit only Amazon KDP-supported attribute-free HTML tags
  const escaped = escapeHtmlBasic(raw);
  return escaped.replace(/&lt;(\/?(?:b|strong|i|em|u|p|br|ul|ol|li|h4|h5|h6))\s*\/?&gt;/gi, '<$1>');
}

export function formatMetadataToKdpHtml(title: string, subtitle: string, summary: string): string {
  const safeTitle = escapeHtmlBasic(title.trim() || 'Untitled Book');
  const safeSubtitle = escapeHtmlBasic(subtitle.trim());
  const paras = summary
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => `<p>${escapeHtmlBasic(line)}</p>`);

  const parts = [`<p><b>${safeTitle}</b>${safeSubtitle ? ` — <i>${safeSubtitle}</i>` : ''}</p>`];
  if (paras.length > 0) {
    parts.push('<h4>About This Book</h4>');
    parts.push(...paras);
  }
  return parts.join('\n');
}

export interface KeywordSlotInput {
  phrase: string;
  category: string;
}

export const PROHIBITED_KDP_TERMS = [
  'bestseller',
  'best seller',
  '#1',
  'free',
  'discount',
  'cheap',
  'amazon',
  'kindle unlimited',
  'award winning',
  'guaranteed',
] as const;

export interface KeywordAnalysisResult {
  warnings: string[];
  duplicates: string[];
  uniqueWordCount: number;
  slotMetrics: Array<{ chars: number; bytes: number; overLimit: boolean }>;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function analyzeKdpKeywords(slots: KeywordSlotInput[]): KeywordAnalysisResult {
  const wordCounts = new Map<string, number>();
  const warnings: string[] = [];
  const encoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;

  const slotMetrics = slots.map((slot, idx) => {
    const clean = slot.phrase.trim();
    const lower = clean.toLowerCase();
    const chars = clean.length;
    const bytes = encoder ? encoder.encode(clean).length : chars;
    const overLimit = chars > KDP_CONSTANTS.maxKeywordCharsPerSlot || bytes > KDP_CONSTANTS.maxKeywordCharsPerSlot;

    if (overLimit) {
      warnings.push(
        `Slot #${idx + 1} uses ${chars} chars (${bytes} bytes), exceeding KDP's ${KDP_CONSTANTS.maxKeywordCharsPerSlot}-character/byte slot cap.`
      );
    }

    for (const term of PROHIBITED_KDP_TERMS) {
      // Exempt hyphenated qualifiers like "stress-free" or "gluten-free" from matching standalone "free"
      if (term === 'free') {
        const hasStandaloneFree = /(?:^|[^a-z0-9-])free(?=$|[^a-z0-9-])/i.test(lower);
        if (hasStandaloneFree) {
          warnings.push(`Slot #${idx + 1} contains potentially prohibited/promotional term "free".`);
        }
      } else {
        const rx = new RegExp(`(?:^|\\W)${escapeRegExp(term)}(?:$|\\W)`, 'i');
        if (rx.test(lower)) {
          warnings.push(`Slot #${idx + 1} contains potentially prohibited/misleading term "${term}".`);
        }
      }
    }

    lower
      .split(/\s+/)
      .filter(Boolean)
      .forEach((w) => {
        wordCounts.set(w, (wordCounts.get(w) || 0) + 1);
      });

    return { chars, bytes, overLimit };
  });

  const duplicates = Array.from(wordCounts.entries())
    .filter(([, count]) => count > 1)
    .map(([w]) => w);

  return {
    warnings,
    duplicates,
    uniqueWordCount: wordCounts.size,
    slotMetrics,
  };
}
