import { useState, type ChangeEvent } from 'react';
import {
  Download,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Eye,
  FileCode2,
  Upload,
  Copy,
  Check,
  Printer,
} from 'lucide-react';
import {
  buildEInvoiceJson,
  buildInvoiceHtml,
  buildUbl21Xml,
  calcInvoiceTotals,
  DEFAULT_INVOICE,
  extractInvoiceFromText,
  formatMoney,
  parseEInvoiceXml,
  renderInvoiceToPdf,
  validateEInvoice,
  type InvoiceData,
  type ValidationReport,
} from '../../utils/pdf/einvoice';
import { extractPdfPageText, loadPdfDocument, formatBytes } from '../../utils/pdfjs';
import { downloadBlob, downloadTextFile } from '../../utils/browser';
import { FileDropzone } from '../../components/ui/FileDropzone';
import { PdfPreviewModal } from '../../components/converter/PdfPreviewModal';
import type { PdfOutputResult } from '../../utils/converters/pdfRenderer';

function validateBasicFields(inv: InvoiceData): string | null {
  if (!inv.invoiceNumber.trim()) return 'Please enter an Invoice Number before exporting.';
  if (!inv.sellerName.trim()) return 'Please enter a Seller / Supplier name.';
  if (!inv.buyerName.trim()) return 'Please enter a Buyer / Customer name.';
  if (inv.items.length === 0) return 'Add at least one line item before exporting.';
  return null;
}

function InvoiceFormEditor({
  inv,
  setInv,
  compact = false,
}: {
  inv: InvoiceData;
  setInv: (next: InvoiceData) => void;
  compact?: boolean;
}) {
  const totals = calcInvoiceTotals(inv);
  const upd = <K extends keyof InvoiceData>(key: K, val: InvoiceData[K]) =>
    setInv({ ...inv, [key]: val });

  return (
    <div className="space-y-4">
      <div className={`grid grid-cols-2 ${compact ? 'sm:grid-cols-2' : 'sm:grid-cols-4'} gap-3`}>
        <label className="text-xs font-medium text-slate-600 dark:text-slate-400 space-y-1">
          Invoice #
          <input value={inv.invoiceNumber} onChange={(e) => upd('invoiceNumber', e.target.value)} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
        </label>
        <label className="text-xs font-medium text-slate-600 dark:text-slate-400 space-y-1">
          Currency
          <select value={inv.currency} onChange={(e) => upd('currency', e.target.value as InvoiceData['currency'])} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm">
            <option value="USD">USD ($)</option>
            <option value="EUR">EUR (€)</option>
            <option value="VND">VND (₫)</option>
            <option value="GBP">GBP (£)</option>
          </select>
        </label>
        <label className="text-xs font-medium text-slate-600 dark:text-slate-400 space-y-1">
          Issue Date
          <input type="date" value={inv.issueDate} onChange={(e) => upd('issueDate', e.target.value)} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
        </label>
        <label className="text-xs font-medium text-slate-600 dark:text-slate-400 space-y-1">
          Due Date
          <input type="date" value={inv.dueDate} onChange={(e) => upd('dueDate', e.target.value)} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
        </label>
      </div>

      <div className={`grid grid-cols-1 ${compact ? '' : 'md:grid-cols-2'} gap-3`}>
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Seller / Supplier</div>
          <input placeholder="Company Name" value={inv.sellerName} onChange={(e) => upd('sellerName', e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
          <div className="grid grid-cols-2 gap-2">
            <input placeholder="Tax ID / VAT" value={inv.sellerTaxId} onChange={(e) => upd('sellerTaxId', e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            <input placeholder="Email" value={inv.sellerEmail} onChange={(e) => upd('sellerEmail', e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
          </div>
          <input placeholder="Address" value={inv.sellerAddress} onChange={(e) => upd('sellerAddress', e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
        </div>
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Buyer / Customer</div>
          <input placeholder="Company / Name" value={inv.buyerName} onChange={(e) => upd('buyerName', e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
          <div className="grid grid-cols-2 gap-2">
            <input placeholder="Tax ID / VAT" value={inv.buyerTaxId} onChange={(e) => upd('buyerTaxId', e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            <input placeholder="Email" value={inv.buyerEmail} onChange={(e) => upd('buyerEmail', e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
          </div>
          <input placeholder="Address" value={inv.buyerAddress} onChange={(e) => upd('buyerAddress', e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Line Items ({inv.items.length})</span>
          <button
            type="button"
            onClick={() =>
              upd('items', [
                ...inv.items,
                { id: `l-${Date.now()}-${Math.random()}`, description: '', quantity: 1, unitPrice: 0, taxRate: 10 },
              ])
            }
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Line
          </button>
        </div>
        <div className="grid grid-cols-12 gap-1.5 text-[10px] font-semibold uppercase text-slate-400 px-1">
          <span className="col-span-5">Item Description</span>
          <span className="col-span-2">Qty</span>
          <span className="col-span-2">Price</span>
          <span className="col-span-2">Tax %</span>
          <span className="col-span-1" />
        </div>
        <div className="space-y-2">
          {inv.items.map((it) => (
            <div key={it.id} className="grid grid-cols-12 gap-1.5 items-center">
              <input
                placeholder="Description"
                value={it.description}
                onChange={(e) =>
                  upd('items', inv.items.map((x) => (x.id === it.id ? { ...x, description: e.target.value } : x)))
                }
                className="col-span-5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
              <input
                type="number"
                min={0}
                step="any"
                value={it.quantity}
                onChange={(e) =>
                  upd('items', inv.items.map((x) => (x.id === it.id ? { ...x, quantity: Number(e.target.value) } : x)))
                }
                className="col-span-2 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs tabular-nums"
              />
              <input
                type="number"
                min={0}
                step="any"
                value={it.unitPrice}
                onChange={(e) =>
                  upd('items', inv.items.map((x) => (x.id === it.id ? { ...x, unitPrice: Number(e.target.value) } : x)))
                }
                className="col-span-2 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs tabular-nums"
              />
              <input
                type="number"
                min={0}
                max={100}
                step="any"
                value={it.taxRate}
                onChange={(e) =>
                  upd('items', inv.items.map((x) => (x.id === it.id ? { ...x, taxRate: Number(e.target.value) } : x)))
                }
                className="col-span-2 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs tabular-nums"
              />
              <button
                type="button"
                onClick={() => upd('items', inv.items.filter((x) => x.id !== it.id))}
                className="col-span-1 p-1.5 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 flex justify-center cursor-pointer"
                aria-label="Remove line"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-start">
        <label className="text-xs font-medium text-slate-600 dark:text-slate-400 space-y-1">
          Discount (%)
          <input type="number" min={0} max={100} step="any" value={inv.discountPercent} onChange={(e) => upd('discountPercent', Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs tabular-nums" />
        </label>
        <label className="text-xs font-medium text-slate-600 dark:text-slate-400 space-y-1 sm:col-span-2">
          Payment / Bank Details
          <input value={inv.bankDetails} onChange={(e) => upd('bankDetails', e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs" />
        </label>
      </div>
      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 space-y-1">
        Notes
        <textarea rows={2} value={inv.notes} onChange={(e) => upd('notes', e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs" />
      </label>

      <div className="p-3.5 rounded-xl bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3 text-xs tabular-nums">
        <span>Subtotal: {formatMoney(totals.subtotal, inv.currency)}</span>
        {totals.discountAmount > 0 && <span>Discount: -{formatMoney(totals.discountAmount, inv.currency)}</span>}
        <span>Tax: {formatMoney(totals.taxTotal, inv.currency)}</span>
        <span className="text-sm font-bold">Total Due: {formatMoney(totals.grandTotal, inv.currency)}</span>
      </div>
    </div>
  );
}

export function CreateInvoiceTool() {
  const [inv, setInv] = useState<InvoiceData>(DEFAULT_INVOICE);
  const [preview, setPreview] = useState<PdfOutputResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const generate = async (action: 'download' | 'preview') => {
    const err = validateBasicFields(inv);
    if (err) { setError(err); return; }
    setError('');
    setBusy(true);
    try {
      const res = await renderInvoiceToPdf(inv, { template: 'modern' });
      if (action === 'preview') setPreview(res);
      else downloadBlob(res.filename, res.blob);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not render invoice PDF.');
    } finally {
      setBusy(false);
    }
  };

  const downloadHtml = () => {
    const err = validateBasicFields(inv);
    if (err) { setError(err); return; }
    setError('');
    downloadTextFile(`invoice-${inv.invoiceNumber}.html`, buildInvoiceHtml(inv, { template: 'modern' }), 'text/html;charset=utf-8');
  };

  return (
    <div className="space-y-5">
      <InvoiceFormEditor inv={inv} setInv={setInv} />
      {error && <p className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">{error}</p>}
      <div className="flex flex-wrap gap-2 justify-end">
        <button type="button" onClick={downloadHtml} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer">
          <Download className="w-3.5 h-3.5" /> Export HTML
        </button>
        <button type="button" onClick={() => downloadTextFile(`invoice-${inv.invoiceNumber}.json`, buildEInvoiceJson(inv), 'application/json')} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer">
          <Download className="w-3.5 h-3.5" /> Export JSON
        </button>
        <button type="button" disabled={busy} onClick={() => generate('preview')} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer">
          <Eye className="w-3.5 h-3.5" /> Preview PDF
        </button>
        <button type="button" disabled={busy} onClick={() => generate('download')} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium cursor-pointer">
          <Download className="w-4 h-4" /> Download Invoice PDF
        </button>
      </div>
      <PdfPreviewModal result={preview} onClose={() => setPreview(null)} />
    </div>
  );
}

export function CreateInvoiceVisuallyTool() {
  const [inv, setInv] = useState<InvoiceData>(DEFAULT_INVOICE);
  const [template, setTemplate] = useState<'modern' | 'classic' | 'minimal'>('modern');
  const [accent, setAccent] = useState('#1e3a5f');
  const [logoUrl, setLogoUrl] = useState('');
  const [showTaxId, setShowTaxId] = useState(true);
  const [showBank, setShowBank] = useState(true);
  const [showSig, setShowSig] = useState(true);
  const [preview, setPreview] = useState<PdfOutputResult | null>(null);
  const [error, setError] = useState('');
  const totals = calcInvoiceTotals(inv);

  const handleLogo = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f || !f.type.startsWith('image/')) {
      setError('Please select a valid image file (PNG, JPG, or WebP) for the logo.');
      return;
    }
    if (f.size > 5 * 1024 * 1024) {
      setError('Logo image must be under 5 MB.');
      return;
    }
    setError('');
    const r = new FileReader();
    r.onload = () => setLogoUrl(String(r.result));
    r.readAsDataURL(f);
  };

  const exportPdf = async (showPreview = false) => {
    const err = validateBasicFields(inv);
    if (err) { setError(err); return; }
    setError('');
    try {
      const res = await renderInvoiceToPdf(inv, {
        template,
        accentColor: accent,
        logoDataUrl: logoUrl,
        showBankDetails: showBank,
        showTaxId,
        showSignatureLine: showSig,
      });
      if (showPreview) setPreview(res);
      else downloadBlob(res.filename, res.blob);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'PDF generation failed.');
    }
  };

  const exportHtml = () => {
    const err = validateBasicFields(inv);
    if (err) { setError(err); return; }
    setError('');
    const html = buildInvoiceHtml(inv, { template, accentColor: accent, showBankDetails: showBank, showTaxId, showSignatureLine: showSig });
    downloadTextFile(`invoice-${inv.invoiceNumber}.html`, html, 'text/html;charset=utf-8');
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <div className="xl:col-span-6 space-y-4">
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex flex-wrap gap-2 items-center justify-between">
            <div className="inline-flex gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800">
              {(['modern', 'classic', 'minimal'] as const).map((tpl) => (
                <button key={tpl} type="button" onClick={() => setTemplate(tpl)} className={`px-2.5 py-1 text-xs font-medium capitalize rounded cursor-pointer ${template === tpl ? 'bg-white dark:bg-slate-900 shadow-xs' : 'text-slate-600 dark:text-slate-400'}`}>
                  {tpl}
                </button>
              ))}
            </div>
            <input type="color" value={accent} onChange={(e) => setAccent(e.target.value)} className="w-8 h-8 rounded cursor-pointer" title="Brand color" />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> {logoUrl ? 'Change Logo' : 'Upload Logo'}
              <input type="file" accept="image/*" onChange={handleLogo} className="hidden" />
            </label>
            {logoUrl && <button type="button" onClick={() => setLogoUrl('')} className="text-xs text-rose-600 cursor-pointer">Remove logo</button>}
          </div>
          <div className="flex flex-wrap gap-3 text-xs">
            <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={showTaxId} onChange={(e) => setShowTaxId(e.target.checked)} /> Tax ID</label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={showBank} onChange={(e) => setShowBank(e.target.checked)} /> Bank Details</label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={showSig} onChange={(e) => setShowSig(e.target.checked)} /> Signature Line</label>
          </div>
        </div>
        <InvoiceFormEditor inv={inv} setInv={setInv} compact />
        {error && <p className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={exportHtml} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"><Download className="w-3.5 h-3.5" /> HTML</button>
          <button type="button" onClick={() => exportPdf(true)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"><Eye className="w-3.5 h-3.5" /> Preview</button>
          <button type="button" onClick={() => exportPdf(false)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium cursor-pointer"><Download className="w-4 h-4" /> Export PDF</button>
        </div>
      </div>

      <div className="xl:col-span-6 p-4 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 sticky top-20">
        <div className="bg-white text-slate-900 rounded-lg shadow-md overflow-hidden border border-slate-200">
          {template === 'modern' && <div className="h-2.5 w-full" style={{ backgroundColor: accent }} />}
          <div className="p-6 space-y-5 text-xs">
            <div className="flex items-start justify-between gap-4">
              <div>
                {logoUrl ? <img src={logoUrl} alt="Logo" className="max-h-10 w-auto object-contain" /> : <div className="text-lg font-extrabold" style={{ color: accent }}>{inv.sellerName}</div>}
                <div className="text-[11px] text-slate-500 mt-1">{inv.sellerAddress}</div>
              </div>
              <div className="text-right">
                <div className="text-2xl font-extrabold" style={{ color: template === 'minimal' ? '#0f172a' : accent }}>INVOICE</div>
                <div className="text-slate-500 font-mono">#{inv.invoiceNumber}</div>
              </div>
            </div>
            <div className={`grid grid-cols-2 gap-4 py-3 ${template === 'classic' ? 'px-3 bg-slate-50 rounded border border-slate-200' : 'border-y border-slate-100'}`}>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400">From</div>
                <div className="font-semibold">{inv.sellerName}</div>
                {showTaxId && inv.sellerTaxId && <div className="text-slate-500">{inv.sellerTaxId}</div>}
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400">Bill To</div>
                <div className="font-semibold">{inv.buyerName}</div>
                {showTaxId && inv.buyerTaxId && <div className="text-slate-500">{inv.buyerTaxId}</div>}
              </div>
            </div>
            <div className="flex justify-between text-[11px] bg-slate-50 px-3 py-2 rounded text-slate-600">
              <span>Issued: {inv.issueDate}</span>
              {inv.dueDate && <span>Due: {inv.dueDate}</span>}
              <span>{inv.currency}</span>
            </div>
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="text-white" style={{ backgroundColor: accent }}>
                  <th className="px-3 py-2 font-semibold">Item</th>
                  <th className="px-3 py-2 font-semibold text-right">Qty</th>
                  <th className="px-3 py-2 font-semibold text-right">Tax</th>
                  <th className="px-3 py-2 font-semibold text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {inv.items.map((it) => (
                  <tr key={it.id} className="border-b border-slate-100">
                    <td className="px-3 py-2">{it.description || 'Item'}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{it.quantity}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{it.taxRate}%</td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatMoney(it.quantity * it.unitPrice, inv.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex justify-end">
              <div className="w-60 space-y-1 text-right tabular-nums">
                <div className="text-slate-500">Subtotal: {formatMoney(totals.subtotal, inv.currency)}</div>
                {totals.discountAmount > 0 && <div className="text-slate-500">Discount ({inv.discountPercent}%): -{formatMoney(totals.discountAmount, inv.currency)}</div>}
                <div className="text-slate-500">Tax: {formatMoney(totals.taxTotal, inv.currency)}</div>
                <div className="px-3 py-2 rounded font-bold text-white" style={{ backgroundColor: accent }}>
                  Total: {formatMoney(totals.grandTotal, inv.currency)}
                </div>
              </div>
            </div>
            {showBank && inv.bankDetails && <div className="text-[11px] text-slate-500 pt-2 border-t border-slate-100">{inv.bankDetails}</div>}
            {inv.notes && <div className="text-[11px] text-slate-500">{inv.notes}</div>}
            {showSig && <div className="flex justify-end pt-6"><div className="w-40 border-t border-slate-400 text-center pt-1 text-[10px] text-slate-500">Authorized Signature</div></div>}
          </div>
        </div>
      </div>
      <PdfPreviewModal result={preview} onClose={() => setPreview(null)} />
    </div>
  );
}

export function CreateElectronicInvoiceTool() {
  const [inv, setInv] = useState<InvoiceData>(DEFAULT_INVOICE);
  const [format, setFormat] = useState<'xml' | 'json'>('xml');
  const [copied, setCopied] = useState(false);

  const xml = buildUbl21Xml(inv);
  const json = buildEInvoiceJson(inv);
  const activeText = format === 'xml' ? xml : json;

  const copyOut = async () => {
    await navigator.clipboard.writeText(activeText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="space-y-5">
      <InvoiceFormEditor inv={inv} setInv={setInv} />
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
            <button type="button" onClick={() => setFormat('xml')} className={`inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-semibold cursor-pointer ${format === 'xml' ? 'bg-white dark:bg-slate-900 shadow-xs text-slate-900 dark:text-white' : 'text-slate-500'}`}>
              <FileCode2 className="w-3.5 h-3.5" /> UBL 2.1 XML
            </button>
            <button type="button" onClick={() => setFormat('json')} className={`inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-semibold cursor-pointer ${format === 'json' ? 'bg-white dark:bg-slate-900 shadow-xs text-slate-900 dark:text-white' : 'text-slate-500'}`}>
              JSON E-Invoice
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={copyOut} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer">
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            <button type="button" onClick={() => downloadTextFile(`${inv.invoiceNumber}-ubl.xml`, xml, 'application/xml')} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-medium cursor-pointer">
              <Download className="w-3.5 h-3.5" /> Download XML
            </button>
            <button type="button" onClick={() => downloadTextFile(`${inv.invoiceNumber}-einvoice.json`, json, 'application/json')} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer">
              <Download className="w-3.5 h-3.5" /> Download JSON
            </button>
            <button type="button" onClick={async () => { const res = await renderInvoiceToPdf(inv); downloadBlob(res.filename, res.blob); }} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer">
              <Download className="w-3.5 h-3.5" /> PDF Copy
            </button>
          </div>
        </div>
        <pre className="p-4 rounded-xl bg-slate-950 text-slate-100 text-xs font-mono max-h-80 overflow-auto">{activeText}</pre>
      </div>
    </div>
  );
}

export function PdfInvoiceToEInvoiceTool() {
  const [inv, setInv] = useState<InvoiceData | null>(null);
  const [rawText, setRawText] = useState('');
  const [error, setError] = useState('');

  const handleFiles = async (files: File[]) => {
    setError('');
    try {
      const f = files[0];
      if (!f) return;
      let text = '';
      if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) {
        const doc = await loadPdfDocument(await f.arrayBuffer());
        const parts: string[] = [];
        for (let i = 1; i <= doc.numPages; i++) parts.push(await extractPdfPageText(doc, i));
        await doc.cleanup();
        text = parts.join('\n\n');
        if (!text.trim()) {
          setError('No selectable text was found in this PDF (it may be a scanned image). Paste invoice text below to extract fields manually.');
          return;
        }
      } else {
        text = await f.text();
      }
      setRawText(text);
      setInv(extractInvoiceFromText(text));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read invoice file.');
    }
  };

  const parsePasted = () => {
    if (!rawText.trim()) {
      setError('Paste invoice text or upload a PDF/TXT file first.');
      return;
    }
    setError('');
    setInv(extractInvoiceFromText(rawText));
  };

  return (
    <div className="space-y-5">
      <FileDropzone accept=".pdf,application/pdf,.txt,text/plain" label="Upload PDF or TXT invoice to extract e-invoice data" hint="Text is extracted locally into editable UBL 2.1 XML & JSON" onFiles={handleFiles} />
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Or paste raw invoice text</span>
          <button type="button" onClick={parsePasted} className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer">
            Parse Text
          </button>
        </div>
        <textarea rows={4} value={rawText} onChange={(e) => setRawText(e.target.value)} placeholder="Invoice No: INV-1042&#10;Date: 2026-12-01&#10;From: Acme Corp&#10;Bill To: Beta LLC&#10;Consulting Services 2 500&#10;Total: 1000.00 USD" className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono" />
      </div>
      {error && <p className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">{error}</p>}
      {inv && (
        <div className="space-y-4">
          <p className="text-xs text-slate-500">Review and adjust the extracted fields below before downloading your UBL 2.1 XML or JSON e-invoice.</p>
          <InvoiceFormEditor inv={inv} setInv={setInv} />
          <div className="flex flex-wrap justify-between items-center gap-2">
            <span className="text-xs text-slate-500 tabular-nums">{rawText.length} characters parsed</span>
            <div className="flex gap-2">
              <button type="button" onClick={() => downloadTextFile(`${inv.invoiceNumber}-einvoice.json`, buildEInvoiceJson(inv), 'application/json')} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer">
                <Download className="w-3.5 h-3.5" /> Download JSON
              </button>
              <button type="button" onClick={() => downloadTextFile(`${inv.invoiceNumber}-einvoice.xml`, buildUbl21Xml(inv), 'application/xml')} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium cursor-pointer">
                <Download className="w-4 h-4" /> Download UBL 2.1 XML
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function XmlEInvoiceToPdfTool() {
  const [xmlText, setXmlText] = useState(buildUbl21Xml(DEFAULT_INVOICE));
  const [parsed, setParsed] = useState<InvoiceData | null>(null);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<PdfOutputResult | null>(null);

  const handleFiles = async (files: File[]) => {
    try {
      const txt = await files[0].text();
      setXmlText(txt);
      setParsed(parseEInvoiceXml(txt));
      setError('');
    } catch (err) {
      setParsed(null);
      setError(err instanceof Error ? err.message : 'Invalid XML file.');
    }
  };

  const convert = async (action: 'preview' | 'download' | 'html') => {
    setError('');
    try {
      const data = parseEInvoiceXml(xmlText);
      setParsed(data);
      if (action === 'html') {
        downloadTextFile(`invoice-${data.invoiceNumber}.html`, buildInvoiceHtml(data, { template: 'modern' }), 'text/html;charset=utf-8');
        return;
      }
      const res = await renderInvoiceToPdf(data, { template: 'modern' });
      if (action === 'preview') setPreview(res);
      else downloadBlob(res.filename, res.blob);
    } catch (err) {
      setParsed(null);
      setError(err instanceof Error ? err.message : 'Failed to parse XML e-invoice.');
    }
  };

  return (
    <div className="space-y-4">
      <FileDropzone accept=".xml,application/xml,text/xml" label="Upload UBL 2.1 or CII XML e-invoice" hint="Safe XML parsing — renders printable PDF or HTML locally" onFiles={handleFiles} />
      <textarea rows={8} value={xmlText} onChange={(e) => setXmlText(e.target.value)} className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs" />
      {error && <p className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">{error}</p>}
      <div className="flex flex-wrap justify-between items-center gap-2">
        {parsed && <span className="text-xs text-emerald-700 dark:text-emerald-400">Parsed #{parsed.invoiceNumber} · {parsed.items.length} line(s) · {formatMoney(calcInvoiceTotals(parsed).grandTotal, parsed.currency)}</span>}
        <div className="flex flex-wrap gap-2 ml-auto">
          <button type="button" onClick={() => convert('html')} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"><Download className="w-3.5 h-3.5" /> HTML</button>
          <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"><Printer className="w-3.5 h-3.5" /> Print</button>
          <button type="button" onClick={() => convert('preview')} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"><Eye className="w-3.5 h-3.5" /> Preview PDF</button>
          <button type="button" onClick={() => convert('download')} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium cursor-pointer"><Download className="w-4 h-4" /> Convert to PDF</button>
        </div>
      </div>
      <PdfPreviewModal result={preview} onClose={() => setPreview(null)} />
    </div>
  );
}

export function ValidateEInvoiceTool() {
  const [inputText, setInputText] = useState(buildUbl21Xml(DEFAULT_INVOICE));
  const [report, setReport] = useState<ValidationReport | null>(null);

  const handleFiles = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    const txt = await f.text();
    setInputText(txt);
    setReport(validateEInvoice(txt));
  };

  return (
    <div className="space-y-4">
      <FileDropzone accept=".xml,.json,application/xml,text/xml,application/json" label="Upload XML or JSON e-invoice to validate" hint="Auto-detects format; validates syntax, required fields, dates/IDs, and line-item/total math" onFiles={handleFiles} />
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-slate-500">Or load a sample payload:</span>
        <div className="flex gap-2">
          <button type="button" onClick={() => { const s = buildUbl21Xml(DEFAULT_INVOICE); setInputText(s); setReport(validateEInvoice(s)); }} className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 cursor-pointer">Sample XML</button>
          <button type="button" onClick={() => { const s = buildEInvoiceJson(DEFAULT_INVOICE); setInputText(s); setReport(validateEInvoice(s)); }} className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 cursor-pointer">Sample JSON</button>
        </div>
      </div>
      <textarea rows={7} value={inputText} onChange={(e) => setInputText(e.target.value)} className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs" />
      <div className="flex flex-wrap justify-end gap-2">
        {report && (
          <button type="button" onClick={() => downloadTextFile('einvoice-validation-report.json', JSON.stringify(report, null, 2), 'application/json')} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer">
            <Download className="w-3.5 h-3.5" /> Export Report JSON
          </button>
        )}
        <button type="button" onClick={() => setReport(validateEInvoice(inputText))} className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium cursor-pointer">
          Validate E-Invoice
        </button>
      </div>
      {report && (
        <div className="space-y-3">
          <div className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-sm font-semibold ${report.valid ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300' : 'border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/30 text-rose-800 dark:text-rose-300'}`}>
            <span>{report.valid ? 'Valid E-Invoice Structure' : 'Validation Failed'}</span>
            <span className="text-xs font-mono tabular-nums">
              {report.format} · {report.passCount} pass / {report.warningCount} warn / {report.errorCount} err · {formatBytes(new Blob([inputText]).size)}
            </span>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            {report.issues.map((it, idx) => (
              <div key={idx} className="px-4 py-2.5 flex items-center gap-3 text-xs">
                {it.severity === 'pass' ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> : it.severity === 'warning' ? <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" /> : <XCircle className="w-4 h-4 text-rose-600 shrink-0" />}
                <span className="font-mono font-semibold text-slate-500 w-20 shrink-0">{it.code}</span>
                <span className="text-slate-700 dark:text-slate-300">{it.message}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default CreateInvoiceTool;
