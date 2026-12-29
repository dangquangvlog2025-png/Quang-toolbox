import { useState } from 'react';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { Plus, Trash2, Download, ArrowUp, ArrowDown } from 'lucide-react';
import { downloadBlob } from '../../utils/browser';

type FieldType = 'text' | 'checkbox' | 'radio' | 'dropdown' | 'date' | 'signature';
type PageSizeId = 'a4' | 'letter';

interface FormFieldItem {
  id: string;
  type: FieldType;
  label: string;
  xPct: number;
  yPct: number;
  wPct: number;
  hPt: number;
  required: boolean;
  defaultValue: string;
  options: string;
}

const PAGE_SIZES: Record<PageSizeId, { label: string; w: number; h: number }> = {
  a4: { label: 'A4 (595 × 842 pt)', w: 595.28, h: 841.89 },
  letter: { label: 'US Letter (612 × 792 pt)', w: 612, h: 792 },
};

const INITIAL_FIELDS: FormFieldItem[] = [
  { id: 'f1', type: 'text', label: 'Full Name', xPct: 8, yPct: 16, wPct: 40, hPt: 24, required: true, defaultValue: '', options: '' },
  { id: 'f2', type: 'date', label: 'Date of Birth', xPct: 52, yPct: 16, wPct: 40, hPt: 24, required: false, defaultValue: '', options: '' },
  { id: 'f3', type: 'text', label: 'Email Address', xPct: 8, yPct: 26, wPct: 84, hPt: 24, required: true, defaultValue: '', options: '' },
  { id: 'f4', type: 'dropdown', label: 'Department', xPct: 8, yPct: 36, wPct: 40, hPt: 24, required: false, defaultValue: 'Engineering', options: 'Engineering, Design, Operations, Sales' },
  { id: 'f5', type: 'radio', label: 'Preferred Contact', xPct: 52, yPct: 36, wPct: 40, hPt: 24, required: false, defaultValue: 'Email', options: 'Email, Phone' },
  { id: 'f6', type: 'checkbox', label: 'I confirm the details above are accurate', xPct: 8, yPct: 50, wPct: 84, hPt: 18, required: true, defaultValue: '', options: '' },
  { id: 'f7', type: 'signature', label: 'Applicant Signature', xPct: 8, yPct: 62, wPct: 45, hPt: 46, required: true, defaultValue: '', options: '' },
];

export default function CreatePdfForm() {
  const [title, setTitle] = useState('Registration Form');
  const [subtitle, setSubtitle] = useState('Fillable PDF Form — complete fields in any standard PDF viewer');
  const [pageSize, setPageSize] = useState<PageSizeId>('a4');
  const [fields, setFields] = useState<FormFieldItem[]>(INITIAL_FIELDS);
  const [selectedId, setSelectedId] = useState<string | null>(INITIAL_FIELDS[0].id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const selected = fields.find((f) => f.id === selectedId) || null;

  const addField = (type: FieldType) => {
    const id = `f-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const yPct = Math.min(86, 16 + fields.length * 9);
    const defaults: Record<FieldType, Partial<FormFieldItem>> = {
      text: { label: 'Text Field', wPct: 42, hPt: 24, options: '' },
      date: { label: 'Date (YYYY-MM-DD)', wPct: 38, hPt: 24, options: '' },
      checkbox: { label: 'Checkbox option', wPct: 70, hPt: 18, options: '' },
      radio: { label: 'Choose one', wPct: 44, hPt: 24, options: 'Option A, Option B' },
      dropdown: { label: 'Select option', wPct: 42, hPt: 24, options: 'Choice 1, Choice 2, Choice 3' },
      signature: { label: 'Signature', wPct: 45, hPt: 46, options: '' },
    };
    const next: FormFieldItem = {
      id,
      type,
      label: defaults[type].label || 'Field',
      xPct: 8,
      yPct,
      wPct: defaults[type].wPct || 42,
      hPt: defaults[type].hPt || 24,
      required: false,
      defaultValue: '',
      options: defaults[type].options || '',
    };
    setFields((prev) => [...prev, next]);
    setSelectedId(id);
  };

  const updateField = (id: string, patch: Partial<FormFieldItem>) => {
    setFields((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  };

  const removeField = (id: string) => {
    setFields((prev) => prev.filter((f) => f.id !== id));
    if (selectedId === id) setSelectedId(null);
  };

  const moveField = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= fields.length) return;
    setFields((prev) => {
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const sanitizePdfText = (s: string) => s.replace(/[^\x20-\x7E]/g, '?');

  const exportPdfForm = async () => {
    setBusy(true);
    setError('');
    try {
      const pdfDoc = await PDFDocument.create();
      const { w: pageW, h: pageH } = PAGE_SIZES[pageSize];
      const page = pdfDoc.addPage([pageW, pageH]);
      const form = pdfDoc.getForm();
      const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

      // Header
      page.drawRectangle({
        x: 0,
        y: pageH - 86,
        width: pageW,
        height: 86,
        color: rgb(0.06, 0.09, 0.16),
      });
      page.drawText(sanitizePdfText(title || 'Untitled Form'), {
        x: pageW * 0.08,
        y: pageH - 42,
        size: 20,
        font: fontBold,
        color: rgb(1, 1, 1),
      });
      if (subtitle.trim()) {
        page.drawText(sanitizePdfText(subtitle), {
          x: pageW * 0.08,
          y: pageH - 64,
          size: 10,
          font: fontRegular,
          color: rgb(0.8, 0.85, 0.92),
        });
      }

      const usedNames = new Set<string>();
      const uniqueName = (raw: string, fallback: string) => {
        const base = sanitizePdfText(raw).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || fallback;
        let name = base;
        let n = 2;
        while (usedNames.has(name)) {
          name = `${base}_${n++}`;
        }
        usedNames.add(name);
        return name;
      };

      for (let i = 0; i < fields.length; i++) {
        const f = fields[i];
        const fx = (f.xPct / 100) * pageW;
        const fw = Math.max(40, (f.wPct / 100) * pageW);
        const topY = pageH - (f.yPct / 100) * pageH;
        const fieldName = uniqueName(f.label, `field_${i + 1}`);
        const labelStr = sanitizePdfText(f.label + (f.required ? ' *' : ''));

        if (f.type === 'checkbox') {
          const cb = form.createCheckBox(fieldName);
          cb.addToPage(page, {
            x: fx,
            y: topY - 16,
            width: 15,
            height: 15,
            borderWidth: 1,
            borderColor: rgb(0.39, 0.45, 0.55),
            backgroundColor: rgb(0.98, 0.99, 1),
          });
          page.drawText(labelStr, {
            x: fx + 22,
            y: topY - 12,
            size: 10.5,
            font: fontRegular,
            color: rgb(0.12, 0.16, 0.23),
          });
        } else if (f.type === 'text' || f.type === 'date') {
          page.drawText(labelStr, {
            x: fx,
            y: topY,
            size: 10,
            font: fontBold,
            color: rgb(0.12, 0.16, 0.23),
          });
          const tf = form.createTextField(fieldName);
          if (f.defaultValue.trim()) {
            tf.setText(sanitizePdfText(f.defaultValue));
          } else if (f.type === 'date') {
            tf.setText('YYYY-MM-DD');
          }
          tf.addToPage(page, {
            x: fx,
            y: topY - 6 - f.hPt,
            width: fw,
            height: f.hPt,
            borderWidth: 1,
            borderColor: rgb(0.58, 0.64, 0.72),
            backgroundColor: rgb(0.97, 0.98, 1),
          });
        } else if (f.type === 'dropdown') {
          page.drawText(labelStr, {
            x: fx,
            y: topY,
            size: 10,
            font: fontBold,
            color: rgb(0.12, 0.16, 0.23),
          });
          const opts = f.options
            .split(',')
            .map((s) => sanitizePdfText(s.trim()))
            .filter(Boolean);
          const dd = form.createDropdown(fieldName);
          dd.addOptions(opts.length > 0 ? opts : ['Option 1', 'Option 2']);
          if (f.defaultValue && opts.includes(sanitizePdfText(f.defaultValue))) {
            dd.select(sanitizePdfText(f.defaultValue));
          }
          dd.addToPage(page, {
            x: fx,
            y: topY - 6 - f.hPt,
            width: fw,
            height: f.hPt,
            borderWidth: 1,
            borderColor: rgb(0.58, 0.64, 0.72),
            backgroundColor: rgb(0.97, 0.98, 1),
          });
        } else if (f.type === 'radio') {
          page.drawText(labelStr, {
            x: fx,
            y: topY,
            size: 10,
            font: fontBold,
            color: rgb(0.12, 0.16, 0.23),
          });
          const opts = f.options
            .split(',')
            .map((s) => sanitizePdfText(s.trim()))
            .filter(Boolean);
          const safeOpts = opts.length > 0 ? opts : ['Yes', 'No'];
          const rg = form.createRadioGroup(fieldName);
          let rx = fx;
          safeOpts.forEach((opt) => {
            rg.addOptionToPage(opt, page, {
              x: rx,
              y: topY - 22,
              width: 14,
              height: 14,
              borderWidth: 1,
              borderColor: rgb(0.39, 0.45, 0.55),
            });
            page.drawText(opt, {
              x: rx + 19,
              y: topY - 19,
              size: 10,
              font: fontRegular,
              color: rgb(0.2, 0.25, 0.33),
            });
            rx += Math.max(70, opt.length * 6.5 + 32);
          });
        } else if (f.type === 'signature') {
          page.drawText(labelStr, {
            x: fx,
            y: topY,
            size: 10,
            font: fontBold,
            color: rgb(0.12, 0.16, 0.23),
          });
          const sigBoxY = topY - 6 - f.hPt;
          page.drawRectangle({
            x: fx,
            y: sigBoxY,
            width: fw,
            height: f.hPt,
            color: rgb(0.98, 0.99, 1),
            borderColor: rgb(0.58, 0.64, 0.72),
            borderWidth: 1,
          });
          const tf = form.createTextField(fieldName);
          tf.addToPage(page, {
            x: fx + 4,
            y: sigBoxY + 4,
            width: fw - 8,
            height: f.hPt - 16,
            borderWidth: 0,
            backgroundColor: rgb(0.98, 0.99, 1),
          });
          page.drawText('Type name or sign after printing', {
            x: fx + 6,
            y: sigBoxY + 5,
            size: 7.5,
            font: fontRegular,
            color: rgb(0.45, 0.51, 0.6),
          });
        }
      }

      form.updateFieldAppearances(fontRegular);
      const outBytes = await pdfDoc.save();
      downloadBlob(
        `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'fillable-form'}.pdf`,
        new Blob([outBytes.buffer as ArrayBuffer], { type: 'application/pdf' })
      );
    } catch {
      setError('Could not generate the fillable PDF form. Check field values and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400 sm:col-span-2">
              Form Title
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
            </label>
            <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400 sm:col-span-2">
              Subtitle
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
            </label>
            <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400 sm:col-span-2">
              Page Size
              <select
                value={pageSize}
                onChange={(e) => setPageSize(e.target.value as PageSizeId)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              >
                {Object.entries(PAGE_SIZES).map(([id, ps]) => (
                  <option key={id} value={id}>
                    {ps.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              Add Interactive Field
            </span>
            <div className="flex flex-wrap gap-1.5">
              {(['text', 'date', 'checkbox', 'radio', 'dropdown', 'signature'] as FieldType[]).map(
                (t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => addField(t)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium capitalize hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> {t}
                  </button>
                )
              )}
            </div>
          </div>

          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {fields.map((f, idx) => (
              <div
                key={f.id}
                onClick={() => setSelectedId(f.id)}
                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                  selectedId === f.id
                    ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                    {f.label || 'Untitled'}
                  </div>
                  <div className="text-[11px] text-slate-500 capitalize tabular-nums">
                    {f.type} · X {f.xPct}% · Y {f.yPct}%
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveField(idx, -1)}
                    className="p-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === fields.length - 1}
                    onClick={() => moveField(idx, 1)}
                    className="p-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeField(f.id)}
                    className="p-1 rounded border border-rose-200 dark:border-rose-900 text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {selected && (
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                Edit Selected Field ({selected.type})
              </div>
              <label className="block space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                Label
                <input
                  type="text"
                  value={selected.label}
                  onChange={(e) => updateField(selected.id, { label: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                />
              </label>

              <div className="grid grid-cols-3 gap-2">
                <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                  X ({selected.xPct}%)
                  <input
                    type="range"
                    min={4}
                    max={80}
                    value={selected.xPct}
                    onChange={(e) => updateField(selected.id, { xPct: Number(e.target.value) })}
                    className="w-full accent-slate-900 dark:accent-blue-500"
                  />
                </label>
                <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                  Y ({selected.yPct}%)
                  <input
                    type="range"
                    min={12}
                    max={92}
                    value={selected.yPct}
                    onChange={(e) => updateField(selected.id, { yPct: Number(e.target.value) })}
                    className="w-full accent-slate-900 dark:accent-blue-500"
                  />
                </label>
                <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                  Width ({selected.wPct}%)
                  <input
                    type="range"
                    min={16}
                    max={90}
                    value={selected.wPct}
                    onChange={(e) => updateField(selected.id, { wPct: Number(e.target.value) })}
                    className="w-full accent-slate-900 dark:accent-blue-500"
                  />
                </label>
              </div>

              {(selected.type === 'dropdown' || selected.type === 'radio') && (
                <label className="block space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                  Options (comma-separated)
                  <input
                    type="text"
                    value={selected.options}
                    onChange={(e) => updateField(selected.id, { options: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </label>
              )}

              {(selected.type === 'text' || selected.type === 'dropdown') && (
                <label className="block space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                  Default Value
                  <input
                    type="text"
                    value={selected.defaultValue}
                    onChange={(e) => updateField(selected.id, { defaultValue: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </label>
              )}

              <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selected.required}
                  onChange={(e) => updateField(selected.id, { required: e.target.checked })}
                />
                Mark required (*)
              </label>
            </div>
          )}

          {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Note: PDF standard AcroForm labels use basic Latin characters. For Vietnamese printable forms, consider the PDF Job Application builder.
          </p>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-950 flex justify-center">
            <div className="relative w-full max-w-[520px] aspect-[210/297] bg-white rounded-md shadow-md overflow-hidden border border-slate-200 text-slate-900">
              <div className="bg-slate-900 text-white px-[8%] py-[3.8%]">
                <div className="text-base sm:text-lg font-bold leading-tight truncate">
                  {title || 'Untitled Form'}
                </div>
                {subtitle && (
                  <div className="text-[10px] text-slate-300 truncate mt-0.5">{subtitle}</div>
                )}
              </div>

              {fields.map((f) => {
                const isSel = selectedId === f.id;
                const opts = f.options
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean);
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setSelectedId(f.id)}
                    style={{
                      left: `${f.xPct}%`,
                      top: `${f.yPct}%`,
                      width: `${f.wPct}%`,
                    }}
                    className={`absolute text-left cursor-pointer rounded p-0.5 transition-all ${
                      isSel ? 'ring-2 ring-blue-500 ring-offset-1 z-10' : 'hover:ring-1 hover:ring-slate-300'
                    }`}
                  >
                    {f.type === 'checkbox' ? (
                      <div className="flex items-center gap-1.5 text-[9px] sm:text-[10px] text-slate-800">
                        <span className="w-3 h-3 rounded-[2px] border border-slate-400 bg-slate-50 shrink-0" />
                        <span className="truncate">
                          {f.label}
                          {f.required ? ' *' : ''}
                        </span>
                      </div>
                    ) : (
                      <div className="space-y-0.5">
                        <div className="text-[9px] font-semibold text-slate-800 truncate">
                          {f.label}
                          {f.required ? ' *' : ''}
                        </div>
                        {f.type === 'radio' ? (
                          <div className="flex flex-wrap gap-2 text-[8.5px] text-slate-600 pt-0.5">
                            {(opts.length > 0 ? opts : ['Yes', 'No']).slice(0, 3).map((o) => (
                              <span key={o} className="inline-flex items-center gap-1">
                                <span className="w-2.5 h-2.5 rounded-full border border-slate-400" />
                                {o}
                              </span>
                            ))}
                          </div>
                        ) : f.type === 'signature' ? (
                          <div className="h-9 border border-slate-400 rounded-[2px] bg-slate-50 flex items-end px-1.5 pb-1 text-[7.5px] text-slate-400">
                            Signature field
                          </div>
                        ) : (
                          <div className="h-5 border border-slate-400 rounded-[2px] bg-slate-50 px-1.5 flex items-center justify-between text-[8.5px] text-slate-500">
                            <span className="truncate">
                              {f.defaultValue || (f.type === 'date' ? 'YYYY-MM-DD' : f.type === 'dropdown' ? opts[0] || 'Select...' : '')}
                            </span>
                            {f.type === 'dropdown' && <span>▾</span>}
                          </div>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={busy || fields.length === 0}
              onClick={exportPdfForm}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              {busy ? 'Generating Form...' : 'Download Fillable PDF'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
