import { type ReactNode } from 'react';
import { CATEGORY_MAP } from '../../data/categories';
import { getRelatedTools, TOOL_BY_SLUG } from '../../data/tools';
import type { ToolDefinition } from '../../types/toolbox';
import { Breadcrumb } from '../ui/Breadcrumb';
import { FavoriteButton } from '../ui/FavoriteButton';
import { ToolIcon } from '../ui/ToolIcon';
import { KdpStudioWorkflowBar } from '../kdp/KdpStudioWorkflowBar';
import { ToolGrid } from './ToolGrid';

interface ToolPageLayoutProps {
  tool: ToolDefinition;
  children: ReactNode;
}

const PROCESSING_LABEL: Record<string, string> = {
  'client-side': 'Runs locally in browser',
  'external-api': 'Uses live external API',
  hybrid: 'Hybrid browser + server',
  'server-side': 'Server processing',
};

export function ToolPageLayout({ tool, children }: ToolPageLayoutProps) {
  const category = CATEGORY_MAP[tool.category];
  const entry = TOOL_BY_SLUG[tool.slug];
  const related = getRelatedTools(tool, 4);

  const subLabel = entry?.subcategory || tool.subcategory;
  const subId = entry?.subcategoryId;
  const inFormats = tool.acceptedFormats?.length ? tool.acceptedFormats.join(', ') : '';
  const outFormats = entry?.outputFormats?.length ? entry.outputFormats.join(', ') : '';
  const formatFlow = inFormats && outFormats ? `${inFormats} → ${outFormats}` : inFormats || outFormats;
  const procLabel = PROCESSING_LABEL[entry?.processingType || 'client-side'];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-10">
      <div className="space-y-5 no-print">
        <Breadcrumb
          items={[
            { label: 'Home', to: '/' },
            { label: category.name, to: `/category/${category.slug}` },
            ...(subLabel && subId
              ? [{ label: subLabel, to: `/category/${category.slug}?group=${encodeURIComponent(subId)}` }]
              : []),
            { label: tool.name },
          ]}
        />

        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div
              className={`w-14 h-14 rounded-xl flex items-center justify-center shrink-0 ${category.accentBg} ${category.accentText}`}
            >
              <ToolIcon icon={tool.icon} size="detail" />
            </div>
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                {tool.name}
              </h1>
              <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                <span>{category.name}</span>
                {subLabel && (
                  <>
                    <span aria-hidden="true"> · </span>
                    <span>{subLabel}</span>
                  </>
                )}
                <span aria-hidden="true"> · </span>
                <span>{procLabel}</span>
                {formatFlow && (
                  <>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono">{formatFlow}</span>
                  </>
                )}
                {tool.status === 'partial' && (
                  <>
                    <span aria-hidden="true"> · </span>
                    <span className="text-amber-700 dark:text-amber-400">Partial format support</span>
                  </>
                )}
              </p>
              <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-2xl">
                {tool.description}
              </p>
            </div>
          </div>

          <div className="shrink-0">
            <FavoriteButton slug={tool.slug} showLabel />
          </div>
        </div>
      </div>

      {tool.category === 'amazon-kdp-tools' && (
        <KdpStudioWorkflowBar activeSlug={tool.slug} compactByDefault />
      )}

      <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-7">
        {children}
      </section>

      <section className="no-print border-t border-slate-200 dark:border-slate-800 pt-8 space-y-4">
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
          How to use {tool.name}
        </h2>
        <ol className="space-y-2 text-sm text-slate-600 dark:text-slate-400 list-decimal list-inside max-w-3xl leading-relaxed">
          {tool.instructions.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ol>
      </section>

      {tool.faq && tool.faq.length > 0 && (
        <section className="no-print border-t border-slate-200 dark:border-slate-800 pt-8 space-y-4">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Frequently Asked Questions
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-4xl">
            {tool.faq.map((item, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5"
              >
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {item.q}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {item.a}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="no-print border-t border-slate-200 dark:border-slate-800 pt-8 space-y-5">
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
          Related Tools
        </h2>
        <ToolGrid tools={related} />
      </section>
    </div>
  );
}
