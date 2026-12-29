import { useState, useMemo } from 'react';
import { Info } from 'lucide-react';
import { updateStudioProject } from '../../utils/kdpStudioStore';
import { KdpNextStepLink } from '../../components/kdp/KdpPrimitives';

interface RateConfig {
  label: string;
  currency: string;
  symbol: string;
  fixedCostRegular: number;
  perPageRegular: number;
  fixedCostLarge: number;
  perPageLarge: number;
  royaltyThreshold: number;
}

const DEFAULT_RATES: Record<string, RateConfig> = {
  US: { label: 'Amazon.com (US)', currency: 'USD', symbol: '$', fixedCostRegular: 1.0, perPageRegular: 0.012, fixedCostLarge: 1.0, perPageLarge: 0.017, royaltyThreshold: 9.99 },
  UK: { label: 'Amazon.co.uk (UK)', currency: 'GBP', symbol: '£', fixedCostRegular: 0.85, perPageRegular: 0.01, fixedCostLarge: 0.85, perPageLarge: 0.012, royaltyThreshold: 7.99 },
  EU: { label: 'Amazon.de / EU', currency: 'EUR', symbol: '€', fixedCostRegular: 0.75, perPageRegular: 0.012, fixedCostLarge: 0.75, perPageLarge: 0.014, royaltyThreshold: 9.99 },
  JP: { label: 'Amazon.co.jp (JP)', currency: 'JPY', symbol: '¥', fixedCostRegular: 206, perPageRegular: 2.0, fixedCostLarge: 206, perPageLarge: 2.5, royaltyThreshold: 1000 },
};

export default function KdpRoyaltyCalculator() {
  const [market, setMarket] = useState<string>('US');
  const [format, setFormat] = useState<'paperback' | 'hardcover'>('paperback');
  const [inkType, setInkType] = useState<'bw' | 'standard-color' | 'premium-color'>('bw');
  const [trim, setTrim] = useState<'regular' | 'large'>('regular');
  const [pages, setPages] = useState(120);
  const [listPrice, setListPrice] = useState(12.99);

  // User-editable fee schedule so calculations remain transparent and updatable
  const [fixedCost, setFixedCost] = useState(1.0);
  const [perPageCost, setPerPageCost] = useState(0.012);
  const [royaltyRatePct, setRoyaltyRatePct] = useState(60);

  const handleMarketChange = (m: string) => {
    setMarket(m);
    const cfg = DEFAULT_RATES[m];
    if (cfg) {
      const baseFixed = format === 'hardcover' ? cfg.fixedCostRegular * 6 : trim === 'large' ? cfg.fixedCostLarge : cfg.fixedCostRegular;
      const basePage = trim === 'large' ? cfg.perPageLarge : cfg.perPageRegular;
      const inkMult = inkType === 'premium-color' ? 5.2 : inkType === 'standard-color' ? 2.4 : 1;
      setFixedCost(Number(baseFixed.toFixed(2)));
      setPerPageCost(Number((basePage * inkMult).toFixed(4)));
    }
  };

  const applyPreset = (nextFormat: 'paperback' | 'hardcover', nextInk: 'bw' | 'standard-color' | 'premium-color', nextTrim: 'regular' | 'large') => {
    const cfg = DEFAULT_RATES[market];
    const baseFixed = nextFormat === 'hardcover' ? cfg.fixedCostRegular * 5.65 : nextTrim === 'large' ? cfg.fixedCostLarge : cfg.fixedCostRegular;
    const basePage = nextTrim === 'large' ? cfg.perPageLarge : cfg.perPageRegular;
    const inkMult = nextInk === 'premium-color' ? 5.2 : nextInk === 'standard-color' ? 2.4 : 1;
    setFixedCost(Number(baseFixed.toFixed(2)));
    setPerPageCost(Number((basePage * inkMult).toFixed(4)));
  };

  const calc = useMemo(() => {
    const sym = DEFAULT_RATES[market].symbol;
    const safePages = Math.max(24, Number.isFinite(pages) ? Math.round(pages) : 24);
    const safeFixed = Math.max(0, Number.isFinite(fixedCost) ? fixedCost : 0);
    const safePerPage = Math.max(0, Number.isFinite(perPageCost) ? perPageCost : 0);
    const safeList = Math.max(0, Number.isFinite(listPrice) ? listPrice : 0);
    const safePct = Math.max(1, Math.min(100, Number.isFinite(royaltyRatePct) ? royaltyRatePct : 60));
    const printingCost = safeFixed + safePages * safePerPage;
    const rate = safePct / 100;
    const minListPrice = rate > 0 ? printingCost / rate : 0;
    const grossRoyalty = safeList * rate;
    const netRoyalty = grossRoyalty - printingCost;

    return { sym, safePages, printingCost, minListPrice, grossRoyalty, netRoyalty };
  }, [market, pages, fixedCost, perPageCost, royaltyRatePct, listPrice]);

  const fmt = (n: number) => `${calc.sym}${n.toFixed(2)}`;

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3 p-4 rounded-lg border border-blue-200 dark:border-blue-900/60 bg-blue-50 dark:bg-blue-950/30 text-sm text-blue-900 dark:text-blue-200">
        <Info className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
        <p>
          <strong>Estimate notice:</strong> Amazon KDP printing fees vary by trim size, ink, page threshold, and periodic updates. Adjust the configurable fee inputs below to match the latest official KDP rate card for your exact book specifications.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="kdp-market" className="block text-sm font-medium text-slate-700 dark:text-slate-300">Marketplace</label>
          <select
            id="kdp-market"
            value={market}
            onChange={(e) => handleMarketChange(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm"
          >
            {Object.entries(DEFAULT_RATES).map(([code, r]) => (
              <option key={code} value={code}>{r.label}</option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="kdp-format" className="block text-sm font-medium text-slate-700 dark:text-slate-300">Format</label>
          <select
            id="kdp-format"
            value={format}
            onChange={(e) => {
              const f = e.target.value as 'paperback' | 'hardcover';
              setFormat(f);
              applyPreset(f, inkType, trim);
            }}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm"
          >
            <option value="paperback">Paperback</option>
            <option value="hardcover">Hardcover</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="kdp-ink" className="block text-sm font-medium text-slate-700 dark:text-slate-300">Interior Ink & Paper</label>
          <select
            id="kdp-ink"
            value={inkType}
            onChange={(e) => {
              const ink = e.target.value as 'bw' | 'standard-color' | 'premium-color';
              setInkType(ink);
              applyPreset(format, ink, trim);
            }}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm"
          >
            <option value="bw">Black &amp; White</option>
            <option value="standard-color">Standard Color</option>
            <option value="premium-color">Premium Color</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="kdp-trim" className="block text-sm font-medium text-slate-700 dark:text-slate-300">Trim Size Class</label>
          <select
            id="kdp-trim"
            value={trim}
            onChange={(e) => {
              const t = e.target.value as 'regular' | 'large';
              setTrim(t);
              applyPreset(format, inkType, t);
            }}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm"
          >
            <option value="regular">Regular (≤ 6.12" × 9")</option>
            <option value="large">Large (&gt; 6.12" × 9")</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="kdp-pages" className="block text-sm font-medium text-slate-700 dark:text-slate-300">Page Count</label>
          <input
            id="kdp-pages"
            type="number"
            min={24}
            max={828}
            value={pages}
            onChange={(e) => setPages(Number(e.target.value))}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-sm tabular-nums"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="kdp-price" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            List Price ({calc.sym})
          </label>
          <input
            id="kdp-price"
            type="number"
            min={0}
            step={0.01}
            value={listPrice}
            onChange={(e) => setListPrice(Number(e.target.value))}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-sm tabular-nums"
          />
        </div>
      </div>

      <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Configurable Fee Schedule</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1">
            <label htmlFor="kdp-fixed" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Fixed Cost ({calc.sym})
            </label>
            <input id="kdp-fixed" type="number" step={0.01} min={0} value={fixedCost} onChange={(e) => setFixedCost(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm tabular-nums" />
          </div>
          <div className="space-y-1">
            <label htmlFor="kdp-perpage" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Per-Page Cost ({calc.sym})
            </label>
            <input id="kdp-perpage" type="number" step={0.001} min={0} value={perPageCost} onChange={(e) => setPerPageCost(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm tabular-nums" />
          </div>
          <div className="space-y-1">
            <label htmlFor="kdp-rate" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Royalty Rate (%)
            </label>
            <input id="kdp-rate" type="number" step={1} min={1} max={100} value={royaltyRatePct} onChange={(e) => setRoyaltyRatePct(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm tabular-nums" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
          <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Estimated Printing Cost</div>
          <div className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">{fmt(calc.printingCost)}</div>
        </div>
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
          <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Minimum List Price</div>
          <div className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">{fmt(calc.minListPrice)}</div>
        </div>
        <div className={`p-5 rounded-xl text-white ${calc.netRoyalty >= 0 ? 'bg-slate-900 dark:bg-blue-600' : 'bg-rose-700'}`}>
          <div className="text-xs text-slate-200 mb-1">Estimated Net Royalty / Copy</div>
          <div className="font-mono text-2xl font-bold tabular-nums">{fmt(calc.netRoyalty)}</div>
        </div>
      </div>

      <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500 dark:text-slate-400">
            <tr>
              <th className="px-4 py-2.5 text-left font-medium">Calculation Step</th>
              <th className="px-4 py-2.5 text-right font-medium">Value</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
            <tr>
              <td className="px-4 py-2.5 font-sans text-slate-700 dark:text-slate-300">Formula: (List Price × {royaltyRatePct}%) − Printing Cost</td>
              <td className="px-4 py-2.5 text-right text-slate-500">—</td>
            </tr>
            <tr>
              <td className="px-4 py-2.5 font-sans text-slate-700 dark:text-slate-300">Gross Royalty Share ({royaltyRatePct}%)</td>
              <td className="px-4 py-2.5 text-right text-slate-900 dark:text-white">{fmt(calc.grossRoyalty)}</td>
            </tr>
            <tr>
              <td className="px-4 py-2.5 font-sans text-slate-700 dark:text-slate-300">Printing Cost ({fmt(fixedCost)} + {calc.safePages} × {fmt(perPageCost)})</td>
              <td className="px-4 py-2.5 text-right text-slate-900 dark:text-white">−{fmt(calc.printingCost)}</td>
            </tr>
            <tr className="bg-slate-50/70 dark:bg-slate-800/40 font-semibold">
              <td className="px-4 py-2.5 font-sans text-slate-900 dark:text-white">Estimated Net Royalty per Sale</td>
              <td className={`px-4 py-2.5 text-right ${calc.netRoyalty >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {fmt(calc.netRoyalty)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <KdpNextStepLink
        label="Send Pricing Verification to Publishing Checklist"
        to="/tool/kdp-publishing-checklist"
        onSaveBeforeNavigate={() =>
          updateStudioProject({
            format,
            pageCount: calc.safePages,
            royaltyVerified: {
              marketplace: DEFAULT_RATES[market].label,
              listPrice,
              printingCost: calc.printingCost,
              netRoyalty: calc.netRoyalty,
              updatedAt: new Date().toISOString(),
            },
          })
        }
      />
    </div>
  );
}
