import { jsPDF } from 'jspdf';
import { sanitizeOutputFilename, type PdfOutputResult } from '../converters/pdfRenderer';

export interface InvoiceLineItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
}

export interface InvoiceData {
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  currency: 'USD' | 'EUR' | 'VND' | 'GBP';
  sellerName: string;
  sellerTaxId: string;
  sellerAddress: string;
  sellerEmail: string;
  buyerName: string;
  buyerTaxId: string;
  buyerAddress: string;
  buyerEmail: string;
  discountPercent: number;
  notes: string;
  bankDetails: string;
  items: InvoiceLineItem[];
}

export interface ValidationIssue {
  code: string;
  severity: 'pass' | 'warning' | 'error';
  message: string;
}

export interface ValidationReport {
  valid: boolean;
  format: string;
  passCount: number;
  warningCount: number;
  errorCount: number;
  issues: ValidationIssue[];
}

export const DEFAULT_INVOICE: InvoiceData = {
  invoiceNumber: 'INV-2026-001',
  issueDate: new Date().toISOString().slice(0, 10),
  dueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
  currency: 'USD',
  sellerName: 'Quang Digital Studio',
  sellerTaxId: 'VN-0312345678',
  sellerAddress: '120 Nguyen Hue Blvd, District 1, Ho Chi Minh City',
  sellerEmail: 'billing@quangstudio.example',
  buyerName: 'Northstar Commerce Ltd.',
  buyerTaxId: 'US-94-1234567',
  buyerAddress: '450 Market St, San Francisco, CA 94105',
  buyerEmail: 'accounts@northstar.example',
  discountPercent: 0,
  notes: 'Thank you for your business. Please reference the invoice number with your payment.',
  bankDetails: 'Bank: Vietcombank · Account: 0123456789 · SWIFT: BFTVVNVX',
  items: [
    { id: 'l1', description: 'UI/UX Design & Component System', quantity: 1, unitPrice: 1200, taxRate: 10 },
    { id: 'l2', description: 'Frontend Engineering Sprint', quantity: 20, unitPrice: 45, taxRate: 10 },
  ],
};

export function calcInvoiceTotals(inv: InvoiceData) {
  let subtotal = 0;
  let taxTotal = 0;
  for (const item of inv.items) {
    const qty = Number.isFinite(item.quantity) ? Math.max(0, item.quantity) : 0;
    const price = Number.isFinite(item.unitPrice) ? Math.max(0, item.unitPrice) : 0;
    const rate = Number.isFinite(item.taxRate) ? Math.max(0, item.taxRate) : 0;
    const lineNet = qty * price;
    subtotal += lineNet;
    taxTotal += lineNet * (rate / 100);
  }
  const discountPct = Number.isFinite(inv.discountPercent) ? Math.max(0, Math.min(100, inv.discountPercent)) : 0;
  const discountAmount = subtotal * (discountPct / 100);
  const netAfterDiscount = Math.max(0, subtotal - discountAmount);
  const taxAfterDiscount = taxTotal * (subtotal > 0 ? netAfterDiscount / subtotal : 1);
  const grandTotal = netAfterDiscount + taxAfterDiscount;
  return { subtotal, discountAmount, netAfterDiscount, taxTotal: taxAfterDiscount, grandTotal };
}

export function formatMoney(val: number, currency: string): string {
  const num = Number.isFinite(val) ? val : 0;
  if (currency === 'VND') {
    return `${Math.round(num).toLocaleString('en-US')} ₫`;
  }
  const sym = currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '$';
  return `${sym}${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function escapeXml(str: string): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function isValidIsoDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/**
 * Generates a real standards-compliant UBL 2.1 (EN 16931 compatible) XML e-invoice.
 */
export function buildUbl21Xml(inv: InvoiceData): string {
  const t = calcInvoiceTotals(inv);
  const cur = escapeXml(inv.currency);
  const linesXml = inv.items
    .map((item, idx) => {
      const qty = Math.max(0, Number(item.quantity) || 0);
      const price = Math.max(0, Number(item.unitPrice) || 0);
      const rate = Math.max(0, Number(item.taxRate) || 0);
      const lineNet = qty * price;
      const lineTax = lineNet * (rate / 100);
      return `  <cac:InvoiceLine>
    <cbc:ID>${idx + 1}</cbc:ID>
    <cbc:InvoicedQuantity unitCode="EA">${qty}</cbc:InvoicedQuantity>
    <cbc:LineExtensionAmount currencyID="${cur}">${lineNet.toFixed(2)}</cbc:LineExtensionAmount>
    <cac:Item>
      <cbc:Name>${escapeXml(item.description || `Item ${idx + 1}`)}</cbc:Name>
      <cac:ClassifiedTaxCategory>
        <cbc:ID>${rate > 0 ? 'S' : 'Z'}</cbc:ID>
        <cbc:Percent>${rate.toFixed(2)}</cbc:Percent>
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:ClassifiedTaxCategory>
    </cac:Item>
    <cac:Price>
      <cbc:PriceAmount currencyID="${cur}">${price.toFixed(2)}</cbc:PriceAmount>
    </cac:Price>
    <cac:TaxTotal>
      <cbc:TaxAmount currencyID="${cur}">${lineTax.toFixed(2)}</cbc:TaxAmount>
    </cac:TaxTotal>
  </cac:InvoiceLine>`;
    })
    .join('\n');

  const avgTaxRate = t.netAfterDiscount > 0 ? (t.taxTotal / t.netAfterDiscount) * 100 : 0;

  return `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
         xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
         xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:CustomizationID>urn:cen.eu:en16931:2017</cbc:CustomizationID>
  <cbc:ID>${escapeXml(inv.invoiceNumber)}</cbc:ID>
  <cbc:IssueDate>${escapeXml(inv.issueDate)}</cbc:IssueDate>
  ${inv.dueDate ? `<cbc:DueDate>${escapeXml(inv.dueDate)}</cbc:DueDate>` : ''}
  <cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>
  ${inv.notes ? `<cbc:Note>${escapeXml(inv.notes)}</cbc:Note>` : ''}
  <cbc:DocumentCurrencyCode>${cur}</cbc:DocumentCurrencyCode>
  <cac:AccountingSupplierParty>
    <cac:Party>
      <cac:PartyName><cbc:Name>${escapeXml(inv.sellerName)}</cbc:Name></cac:PartyName>
      <cac:PostalAddress>
        <cbc:StreetName>${escapeXml(inv.sellerAddress)}</cbc:StreetName>
      </cac:PostalAddress>
      ${inv.sellerTaxId ? `<cac:PartyTaxScheme><cbc:CompanyID>${escapeXml(inv.sellerTaxId)}</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>` : ''}
      ${inv.sellerEmail ? `<cac:Contact><cbc:ElectronicMail>${escapeXml(inv.sellerEmail)}</cbc:ElectronicMail></cac:Contact>` : ''}
    </cac:Party>
  </cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty>
    <cac:Party>
      <cac:PartyName><cbc:Name>${escapeXml(inv.buyerName)}</cbc:Name></cac:PartyName>
      <cac:PostalAddress>
        <cbc:StreetName>${escapeXml(inv.buyerAddress)}</cbc:StreetName>
      </cac:PostalAddress>
      ${inv.buyerTaxId ? `<cac:PartyTaxScheme><cbc:CompanyID>${escapeXml(inv.buyerTaxId)}</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>` : ''}
      ${inv.buyerEmail ? `<cac:Contact><cbc:ElectronicMail>${escapeXml(inv.buyerEmail)}</cbc:ElectronicMail></cac:Contact>` : ''}
    </cac:Party>
  </cac:AccountingCustomerParty>
  ${inv.bankDetails ? `<cac:PaymentMeans><cbc:PaymentMeansCode>30</cbc:PaymentMeansCode><cbc:InstructionNote>${escapeXml(inv.bankDetails)}</cbc:InstructionNote></cac:PaymentMeans>` : ''}
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="${cur}">${t.taxTotal.toFixed(2)}</cbc:TaxAmount>
    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="${cur}">${t.netAfterDiscount.toFixed(2)}</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="${cur}">${t.taxTotal.toFixed(2)}</cbc:TaxAmount>
      <cac:TaxCategory>
        <cbc:ID>${t.taxTotal > 0 ? 'S' : 'Z'}</cbc:ID>
        <cbc:Percent>${avgTaxRate.toFixed(2)}</cbc:Percent>
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:TaxCategory>
    </cac:TaxSubtotal>
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="${cur}">${t.subtotal.toFixed(2)}</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="${cur}">${t.netAfterDiscount.toFixed(2)}</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="${cur}">${t.grandTotal.toFixed(2)}</cbc:TaxInclusiveAmount>
    ${t.discountAmount > 0 ? `<cbc:AllowanceTotalAmount currencyID="${cur}">${t.discountAmount.toFixed(2)}</cbc:AllowanceTotalAmount>` : ''}
    <cbc:PayableAmount currencyID="${cur}">${t.grandTotal.toFixed(2)}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
${linesXml}
</Invoice>`;
}

/**
 * Generates structured EN 16931-aligned JSON e-invoice representation.
 */
export function buildEInvoiceJson(inv: InvoiceData): string {
  const t = calcInvoiceTotals(inv);
  const payload = {
    standard: 'EN16931/UBL-2.1',
    invoiceTypeCode: '380',
    invoiceNumber: inv.invoiceNumber,
    issueDate: inv.issueDate,
    dueDate: inv.dueDate || undefined,
    currency: inv.currency,
    supplier: {
      name: inv.sellerName,
      taxId: inv.sellerTaxId,
      address: inv.sellerAddress,
      email: inv.sellerEmail,
    },
    customer: {
      name: inv.buyerName,
      taxId: inv.buyerTaxId,
      address: inv.buyerAddress,
      email: inv.buyerEmail,
    },
    discountPercent: inv.discountPercent,
    lines: inv.items.map((item, idx) => {
      const qty = Math.max(0, Number(item.quantity) || 0);
      const price = Math.max(0, Number(item.unitPrice) || 0);
      const taxRate = Math.max(0, Number(item.taxRate) || 0);
      const lineNet = Number((qty * price).toFixed(2));
      const lineTax = Number((lineNet * (taxRate / 100)).toFixed(2));
      return {
        id: idx + 1,
        description: item.description,
        quantity: qty,
        unitPrice: price,
        taxRate,
        lineNetAmount: lineNet,
        lineTaxAmount: lineTax,
      };
    }),
    totals: {
      subtotal: Number(t.subtotal.toFixed(2)),
      discountAmount: Number(t.discountAmount.toFixed(2)),
      taxExclusiveAmount: Number(t.netAfterDiscount.toFixed(2)),
      taxAmount: Number(t.taxTotal.toFixed(2)),
      payableAmount: Number(t.grandTotal.toFixed(2)),
    },
    paymentDetails: inv.bankDetails || undefined,
    notes: inv.notes || undefined,
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Generates a standalone escaped, printable HTML invoice file.
 */
export function buildInvoiceHtml(
  inv: InvoiceData,
  opts?: {
    accentColor?: string;
    template?: 'modern' | 'classic' | 'minimal';
    showBankDetails?: boolean;
    showTaxId?: boolean;
    showSignatureLine?: boolean;
  }
): string {
  const accent = /^#[0-9a-fA-F]{3,8}$/.test(opts?.accentColor || '') ? opts!.accentColor! : '#1e3a5f';
  const totals = calcInvoiceTotals(inv);
  const rows = inv.items
    .map((it) => {
      const net = Math.max(0, it.quantity) * Math.max(0, it.unitPrice);
      return `<tr>
        <td>${escapeXml(it.description || 'Item')}</td>
        <td class="r">${it.quantity}</td>
        <td class="r">${escapeXml(formatMoney(it.unitPrice, inv.currency))}</td>
        <td class="r">${it.taxRate}%</td>
        <td class="r b">${escapeXml(formatMoney(net, inv.currency))}</td>
      </tr>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Invoice ${escapeXml(inv.invoiceNumber)}</title>
  <style>
    body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f8fafc;color:#0f172a;margin:0;padding:24px}
    .sheet{max-width:780px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;box-shadow:0 4px 16px rgba(15,23,42,.06)}
    .bar{height:8px;background:${accent}}
    .wrap{padding:36px}
    .top{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;margin-bottom:28px}
    .brand{font-size:22px;font-weight:800;color:${accent}}
    .inv-title{font-size:28px;font-weight:800;color:${opts?.template === 'minimal' ? '#0f172a' : accent};text-align:right;margin:0}
    .muted{color:#64748b;font-size:13px;line-height:1.5}
    .cols{display:grid;grid-template-columns:1fr 1fr;gap:24px;padding:16px 0;border-top:1px solid #e2e8f0;border-bottom:1px solid #e2e8f0;margin-bottom:20px}
    .label{font-size:11px;font-weight:700;letter-spacing:.06em;color:#64748b;text-transform:uppercase;margin-bottom:6px}
    .dates{display:flex;justify-content:space-between;background:#f1f5f9;padding:10px 14px;border-radius:6px;font-size:13px;font-weight:600;margin-bottom:22px}
    table{width:100%;border-collapse:collapse;font-size:13px;margin-bottom:22px}
    th{background:${accent};color:#fff;padding:10px 12px;text-align:left;font-size:12px;text-transform:uppercase;letter-spacing:.03em}
    td{padding:10px 12px;border-bottom:1px solid #e2e8f0}
    .r{text-align:right;font-variant-numeric:tabular-nums}.b{font-weight:700}
    .totals{margin-left:auto;width:300px;font-size:13px;font-variant-numeric:tabular-nums}
    .trow{display:flex;justify-content:space-between;padding:5px 0}
    .grand{background:${accent};color:#fff;padding:10px 12px;border-radius:6px;font-weight:800;font-size:15px;margin-top:8px}
    .foot{margin-top:28px;padding-top:16px;border-top:1px solid #e2e8f0;font-size:12px;color:#475569}
    .sig{margin-top:44px;margin-left:auto;width:220px;border-top:1px solid #94a3b8;text-align:center;padding-top:6px;font-size:12px;color:#64748b}
    @media print{body{background:#fff;padding:0}.sheet{border:none;box-shadow:none}}
  </style>
</head>
<body>
  <div class="sheet">
    ${opts?.template === 'minimal' ? '' : '<div class="bar"></div>'}
    <div class="wrap">
      <div class="top">
        <div>
          <div class="brand">${escapeXml(inv.sellerName || 'Invoice')}</div>
          <div class="muted">${escapeXml(inv.sellerAddress)}</div>
          ${inv.sellerEmail ? `<div class="muted">${escapeXml(inv.sellerEmail)}</div>` : ''}
        </div>
        <div>
          <h1 class="inv-title">INVOICE</h1>
          <div class="muted" style="text-align:right">#${escapeXml(inv.invoiceNumber)}</div>
        </div>
      </div>
      <div class="cols">
        <div>
          <div class="label">From</div>
          <div><strong>${escapeXml(inv.sellerName)}</strong></div>
          ${inv.sellerAddress ? `<div class="muted">${escapeXml(inv.sellerAddress)}</div>` : ''}
          ${opts?.showTaxId !== false && inv.sellerTaxId ? `<div class="muted">Tax ID: ${escapeXml(inv.sellerTaxId)}</div>` : ''}
        </div>
        <div>
          <div class="label">Bill To</div>
          <div><strong>${escapeXml(inv.buyerName)}</strong></div>
          ${inv.buyerAddress ? `<div class="muted">${escapeXml(inv.buyerAddress)}</div>` : ''}
          ${opts?.showTaxId !== false && inv.buyerTaxId ? `<div class="muted">Tax ID: ${escapeXml(inv.buyerTaxId)}</div>` : ''}
        </div>
      </div>
      <div class="dates">
        <span>Issue Date: ${escapeXml(inv.issueDate)}</span>
        ${inv.dueDate ? `<span>Due Date: ${escapeXml(inv.dueDate)}</span>` : ''}
        <span>Currency: ${escapeXml(inv.currency)}</span>
      </div>
      <table>
        <thead><tr><th>Description</th><th class="r">Qty</th><th class="r">Unit Price</th><th class="r">Tax %</th><th class="r">Amount</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="totals">
        <div class="trow"><span>Subtotal</span><span>${escapeXml(formatMoney(totals.subtotal, inv.currency))}</span></div>
        ${totals.discountAmount > 0 ? `<div class="trow"><span>Discount (${inv.discountPercent}%)</span><span>- ${escapeXml(formatMoney(totals.discountAmount, inv.currency))}</span></div>` : ''}
        <div class="trow"><span>Tax Total</span><span>${escapeXml(formatMoney(totals.taxTotal, inv.currency))}</span></div>
        <div class="trow grand"><span>TOTAL DUE</span><span>${escapeXml(formatMoney(totals.grandTotal, inv.currency))}</span></div>
      </div>
      ${(opts?.showBankDetails !== false && inv.bankDetails.trim()) || inv.notes.trim() ? `<div class="foot">
        ${opts?.showBankDetails !== false && inv.bankDetails.trim() ? `<p><strong>Payment Details:</strong> ${escapeXml(inv.bankDetails)}</p>` : ''}
        ${inv.notes.trim() ? `<p><strong>Notes:</strong> ${escapeXml(inv.notes)}</p>` : ''}
      </div>` : ''}
      ${opts?.showSignatureLine ? '<div class="sig">Authorized Signature</div>' : ''}
    </div>
  </div>
</body>
</html>`;
}

function firstText(root: Element | Document, tagLocal: string): string {
  const el = root.getElementsByTagNameNS('*', tagLocal)[0];
  return el?.textContent?.trim() || '';
}

/**
 * Safely parses UBL 2.1 or CII XML e-invoices via DOMParser into InvoiceData.
 */
export function parseEInvoiceXml(xmlText: string): InvoiceData {
  if (!xmlText.trim()) throw new Error('XML input is empty.');
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'application/xml');
  if (doc.querySelector('parsererror')) {
    throw new Error('XML is malformed and could not be parsed. Check closing tags and quotes.');
  }
  const root = doc.documentElement;
  if (!root) throw new Error('Empty XML document.');

  const rootName = root.localName.toLowerCase();
  if (!rootName.includes('invoice') && !rootName.includes('creditnote')) {
    throw new Error(`Unsupported XML root element <${root.tagName}>. Expected UBL Invoice, CreditNote, or CII CrossIndustryInvoice.`);
  }

  const currencyRaw = (firstText(doc, 'DocumentCurrencyCode') || firstText(doc, 'InvoiceCurrencyCode') || 'USD').toUpperCase();
  const currency: InvoiceData['currency'] =
    currencyRaw === 'EUR' || currencyRaw === 'VND' || currencyRaw === 'GBP' ? currencyRaw : 'USD';

  const supplierEl = doc.getElementsByTagNameNS('*', 'AccountingSupplierParty')[0] || doc.getElementsByTagNameNS('*', 'SellerTradeParty')[0];
  const customerEl = doc.getElementsByTagNameNS('*', 'AccountingCustomerParty')[0] || doc.getElementsByTagNameNS('*', 'BuyerTradeParty')[0];

  const lineEls = Array.from(doc.getElementsByTagNameNS('*', 'InvoiceLine'));
  const items: InvoiceLineItem[] = lineEls.map((ln, idx) => {
    const name = firstText(ln, 'Name') || firstText(ln, 'Description') || `Line Item ${idx + 1}`;
    const qty = parseFloat(firstText(ln, 'InvoicedQuantity') || firstText(ln, 'BilledQuantity') || '1');
    const price = parseFloat(firstText(ln, 'PriceAmount') || firstText(ln, 'ChargeAmount') || '0');
    const taxRate = parseFloat(firstText(ln, 'Percent') || firstText(ln, 'RateApplicablePercent') || '0');
    return {
      id: `xml-${idx + 1}`,
      description: name,
      quantity: Number.isFinite(qty) ? qty : 1,
      unitPrice: Number.isFinite(price) ? price : 0,
      taxRate: Number.isFinite(taxRate) ? taxRate : 0,
    };
  });

  if (items.length === 0) {
    const total = parseFloat(firstText(doc, 'PayableAmount') || firstText(doc, 'GrandTotalAmount') || '0');
    if (Number.isFinite(total) && total > 0) {
      items.push({ id: 'xml-1', description: 'Imported invoice total', quantity: 1, unitPrice: total, taxRate: 0 });
    }
  }

  const lineExtTotal = parseFloat(firstText(doc, 'LineExtensionAmount') || '0');
  const allowanceTotal = parseFloat(firstText(doc, 'AllowanceTotalAmount') || '0');
  const discountPercent = lineExtTotal > 0 && allowanceTotal > 0
    ? Math.min(100, Number(((allowanceTotal / lineExtTotal) * 100).toFixed(2)))
    : 0;

  return {
    invoiceNumber: firstText(doc, 'ID') || 'INV-XML',
    issueDate: firstText(doc, 'IssueDate') || new Date().toISOString().slice(0, 10),
    dueDate: firstText(doc, 'DueDate') || '',
    currency,
    sellerName: supplierEl ? firstText(supplierEl, 'Name') || 'Supplier' : 'Supplier',
    sellerTaxId: supplierEl ? firstText(supplierEl, 'CompanyID') : '',
    sellerAddress: supplierEl ? firstText(supplierEl, 'StreetName') || firstText(supplierEl, 'LineOne') : '',
    sellerEmail: supplierEl ? firstText(supplierEl, 'ElectronicMail') : '',
    buyerName: customerEl ? firstText(customerEl, 'Name') || 'Customer' : 'Customer',
    buyerTaxId: customerEl ? firstText(customerEl, 'CompanyID') : '',
    buyerAddress: customerEl ? firstText(customerEl, 'StreetName') || firstText(customerEl, 'LineOne') : '',
    buyerEmail: customerEl ? firstText(customerEl, 'ElectronicMail') : '',
    discountPercent,
    notes: firstText(doc, 'Note') || '',
    bankDetails: firstText(doc, 'InstructionNote') || '',
    items: items.length > 0 ? items : DEFAULT_INVOICE.items,
  };
}

function finalizeReport(format: string, issues: ValidationIssue[]): ValidationReport {
  const passCount = issues.filter((i) => i.severity === 'pass').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  const errorCount = issues.filter((i) => i.severity === 'error').length;
  return { valid: errorCount === 0, format, passCount, warningCount, errorCount, issues };
}

/**
 * Auto-detects XML or JSON e-invoice payloads and runs comprehensive structure,
 * required field, date/ID format, and arithmetic totals validation.
 */
export function validateEInvoice(inputText: string): ValidationReport {
  const trimmed = inputText.trim();
  if (!trimmed) {
    return finalizeReport('Empty', [{ code: 'GEN-00', severity: 'error', message: 'Input is empty. Upload a file or paste XML/JSON e-invoice content.' }]);
  }
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    return validateEInvoiceJson(trimmed);
  }
  return validateEInvoiceXml(trimmed);
}

export function validateEInvoiceJson(jsonText: string): ValidationReport {
  const issues: ValidationIssue[] = [];
  let data: Record<string, unknown>;
  try {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return finalizeReport('JSON', [{ code: 'JSON-01', severity: 'error', message: 'Root JSON value must be an invoice object.' }]);
    }
    data = parsed as Record<string, unknown>;
    issues.push({ code: 'JSON-01', severity: 'pass', message: 'JSON syntax is valid.' });
  } catch (err) {
    return finalizeReport('Malformed JSON', [
      { code: 'JSON-01', severity: 'error', message: err instanceof Error ? `JSON parse error: ${err.message}` : 'Invalid JSON syntax.' },
    ]);
  }

  const invId = String(data.invoiceNumber ?? data.id ?? '').trim();
  issues.push(
    invId && /^[A-Za-z0-9._/-]{2,64}$/.test(invId)
      ? { code: 'BR-02', severity: 'pass', message: `Valid Invoice ID: ${invId}.` }
      : { code: 'BR-02', severity: invId ? 'warning' : 'error', message: invId ? `Invoice ID "${invId}" contains unusual characters.` : 'Missing required invoiceNumber / id field.' }
  );

  const issueDate = String(data.issueDate ?? '').trim();
  issues.push(
    isValidIsoDate(issueDate)
      ? { code: 'BR-03', severity: 'pass', message: `Valid ISO IssueDate: ${issueDate}.` }
      : { code: 'BR-03', severity: issueDate ? 'warning' : 'error', message: issueDate ? `issueDate "${issueDate}" is not a valid YYYY-MM-DD calendar date.` : 'Missing required issueDate.' }
  );

  const dueDate = String(data.dueDate ?? '').trim();
  if (dueDate) {
    if (!isValidIsoDate(dueDate)) {
      issues.push({ code: 'BR-09', severity: 'warning', message: `dueDate "${dueDate}" is not a valid YYYY-MM-DD date.` });
    } else if (isValidIsoDate(issueDate) && dueDate < issueDate) {
      issues.push({ code: 'BR-09', severity: 'warning', message: `dueDate (${dueDate}) is earlier than issueDate (${issueDate}).` });
    } else {
      issues.push({ code: 'BR-09', severity: 'pass', message: `DueDate valid: ${dueDate}.` });
    }
  }

  const currency = String(data.currency ?? '').trim().toUpperCase();
  issues.push(
    /^[A-Z]{3}$/.test(currency)
      ? { code: 'BR-05', severity: 'pass', message: `Valid ISO-4217 currency: ${currency}.` }
      : { code: 'BR-05', severity: 'error', message: 'Missing or invalid 3-letter currency code.' }
  );

  const supplier = (data.supplier ?? {}) as Record<string, unknown>;
  const customer = (data.customer ?? {}) as Record<string, unknown>;
  const sellerName = String(supplier.name ?? data.sellerName ?? '').trim();
  const buyerName = String(customer.name ?? data.buyerName ?? '').trim();
  issues.push(sellerName ? { code: 'BR-06', severity: 'pass', message: `Supplier present: ${sellerName}.` } : { code: 'BR-06', severity: 'error', message: 'Missing supplier/seller name.' });
  issues.push(buyerName ? { code: 'BR-07', severity: 'pass', message: `Customer present: ${buyerName}.` } : { code: 'BR-07', severity: 'error', message: 'Missing customer/buyer name.' });

  const rawLines = Array.isArray(data.lines) ? data.lines : Array.isArray(data.items) ? data.items : [];
  if (rawLines.length === 0) {
    issues.push({ code: 'BR-16', severity: 'error', message: 'Invoice must include at least one item in lines/items array.' });
  } else {
    issues.push({ code: 'BR-16', severity: 'pass', message: `Found ${rawLines.length} line item(s).` });
    let calcSub = 0;
    let calcTax = 0;
    let badLine = false;
    rawLines.forEach((raw, idx) => {
      const ln = raw as Record<string, unknown>;
      const qty = Number(ln.quantity ?? 0);
      const price = Number(ln.unitPrice ?? 0);
      const rate = Number(ln.taxRate ?? 0);
      if (!Number.isFinite(qty) || qty < 0 || !Number.isFinite(price) || price < 0) {
        badLine = true;
        issues.push({ code: `LN-${idx + 1}`, severity: 'error', message: `Line ${idx + 1} has negative or invalid quantity/unitPrice.` });
        return;
      }
      const lineNet = qty * price;
      calcSub += lineNet;
      calcTax += lineNet * (Math.max(0, Number.isFinite(rate) ? rate : 0) / 100);
      if (ln.lineNetAmount !== undefined && Math.abs(Number(ln.lineNetAmount) - lineNet) > 0.05) {
        issues.push({ code: `LN-${idx + 1}`, severity: 'warning', message: `Line ${idx + 1} lineNetAmount (${ln.lineNetAmount}) != qty × price (${lineNet.toFixed(2)}).` });
      }
    });

    const discountPct = Number(data.discountPercent ?? 0);
    const discountAmt = calcSub * (Math.max(0, Math.min(100, Number.isFinite(discountPct) ? discountPct : 0)) / 100);
    const netAfter = Math.max(0, calcSub - discountAmt);
    const taxAfter = calcTax * (calcSub > 0 ? netAfter / calcSub : 1);
    const calcGrand = netAfter + taxAfter;

    const totals = (data.totals ?? {}) as Record<string, unknown>;
    if (!badLine && totals.payableAmount !== undefined) {
      const declaredPayable = Number(totals.payableAmount);
      const diff = Math.abs(declaredPayable - calcGrand);
      issues.push(
        diff <= 0.05
          ? { code: 'BR-CO-15', severity: 'pass', message: `Totals math check passed: calculated ${calcGrand.toFixed(2)} matches declared ${declaredPayable.toFixed(2)}.` }
          : { code: 'BR-CO-15', severity: 'warning', message: `Totals mismatch by ${diff.toFixed(2)}: calculated ${calcGrand.toFixed(2)} vs declared ${declaredPayable.toFixed(2)}.` }
      );
    } else if (!badLine) {
      issues.push({ code: 'BR-15', severity: 'warning', message: `No totals.payableAmount found (calculated total: ${calcGrand.toFixed(2)}).` });
    }
  }

  return finalizeReport('JSON E-Invoice', issues);
}

/**
 * Validates XML e-invoice syntax and core EN 16931 / UBL 2.1 business rules.
 */
export function validateEInvoiceXml(xmlText: string): ValidationReport {
  const issues: ValidationIssue[] = [];
  if (!xmlText.trim()) {
    return finalizeReport('Empty', [{ code: 'XML-00', severity: 'error', message: 'XML input is empty.' }]);
  }
  const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
  const perr = doc.querySelector('parsererror');
  if (perr) {
    return finalizeReport('Malformed XML', [
      { code: 'XML-01', severity: 'error', message: 'Well-formedness error: XML could not be parsed. Check tags, attributes, and encoding.' },
    ]);
  }
  issues.push({ code: 'XML-01', severity: 'pass', message: 'XML is well-formed.' });

  const rootName = doc.documentElement.localName;
  const format = rootName === 'Invoice' ? 'UBL 2.1 Invoice' : rootName === 'CrossIndustryInvoice' ? 'UN/CEFACT CII' : rootName;

  if (rootName !== 'Invoice' && rootName !== 'CrossIndustryInvoice' && rootName !== 'CreditNote') {
    issues.push({ code: 'BR-00', severity: 'error', message: `Root element <${rootName}> is not a standard UBL Invoice / CreditNote / CII document.` });
  } else {
    issues.push({ code: 'BR-00', severity: 'pass', message: `Recognized standard root element: ${format}.` });
  }

  const invId = firstText(doc, 'ID');
  issues.push(
    invId && /^[A-Za-z0-9._/-]{2,64}$/.test(invId)
      ? { code: 'BR-02', severity: 'pass', message: `Valid Invoice ID: ${invId}.` }
      : { code: 'BR-02', severity: invId ? 'warning' : 'error', message: invId ? `Invoice ID "${invId}" has unusual characters.` : 'Missing required Invoice ID (<cbc:ID>).' }
  );

  const issueDate = firstText(doc, 'IssueDate');
  issues.push(
    isValidIsoDate(issueDate)
      ? { code: 'BR-03', severity: 'pass', message: `Valid ISO IssueDate: ${issueDate}.` }
      : { code: 'BR-03', severity: issueDate ? 'warning' : 'error', message: issueDate ? `IssueDate "${issueDate}" is not a valid YYYY-MM-DD calendar date.` : 'Missing IssueDate.' }
  );

  const dueDate = firstText(doc, 'DueDate');
  if (dueDate) {
    if (!isValidIsoDate(dueDate)) {
      issues.push({ code: 'BR-09', severity: 'warning', message: `DueDate "${dueDate}" is not YYYY-MM-DD.` });
    } else if (isValidIsoDate(issueDate) && dueDate < issueDate) {
      issues.push({ code: 'BR-09', severity: 'warning', message: `DueDate (${dueDate}) precedes IssueDate (${issueDate}).` });
    } else {
      issues.push({ code: 'BR-09', severity: 'pass', message: `DueDate valid: ${dueDate}.` });
    }
  }

  const cur = firstText(doc, 'DocumentCurrencyCode') || firstText(doc, 'InvoiceCurrencyCode');
  issues.push(
    /^[A-Z]{3}$/.test(cur)
      ? { code: 'BR-05', severity: 'pass', message: `Valid ISO-4217 currency code: ${cur}.` }
      : { code: 'BR-05', severity: 'error', message: 'Missing or invalid 3-letter ISO-4217 currency code.' }
  );

  const supplier = doc.getElementsByTagNameNS('*', 'AccountingSupplierParty')[0] || doc.getElementsByTagNameNS('*', 'SellerTradeParty')[0];
  const supplierName = supplier ? firstText(supplier, 'Name') : '';
  issues.push(supplierName ? { code: 'BR-06', severity: 'pass', message: `Supplier name present: ${supplierName}.` } : { code: 'BR-06', severity: 'error', message: 'Missing seller / supplier name.' });

  const customer = doc.getElementsByTagNameNS('*', 'AccountingCustomerParty')[0] || doc.getElementsByTagNameNS('*', 'BuyerTradeParty')[0];
  const customerName = customer ? firstText(customer, 'Name') : '';
  issues.push(customerName ? { code: 'BR-07', severity: 'pass', message: `Customer name present: ${customerName}.` } : { code: 'BR-07', severity: 'error', message: 'Missing buyer / customer name.' });

  const lineEls = Array.from(doc.getElementsByTagNameNS('*', 'InvoiceLine'));
  let sumLines = 0;
  if (lineEls.length === 0) {
    issues.push({ code: 'BR-16', severity: 'error', message: 'Invoice must contain at least one InvoiceLine.' });
  } else {
    issues.push({ code: 'BR-16', severity: 'pass', message: `Found ${lineEls.length} invoice line item(s).` });
    lineEls.forEach((ln, idx) => {
      const qty = parseFloat(firstText(ln, 'InvoicedQuantity') || firstText(ln, 'BilledQuantity') || 'NaN');
      const price = parseFloat(firstText(ln, 'PriceAmount') || firstText(ln, 'ChargeAmount') || 'NaN');
      const ext = parseFloat(firstText(ln, 'LineExtensionAmount') || 'NaN');
      if (Number.isFinite(qty) && Number.isFinite(price)) {
        const expected = qty * price;
        sumLines += expected;
        if (Number.isFinite(ext) && Math.abs(ext - expected) > 0.05) {
          issues.push({ code: `LN-${idx + 1}`, severity: 'warning', message: `Line ${idx + 1} LineExtensionAmount (${ext.toFixed(2)}) != qty × price (${expected.toFixed(2)}).` });
        }
      }
    });
  }

  const lineExtHeader = parseFloat(firstText(doc, 'LineExtensionAmount') || 'NaN');
  if (lineEls.length > 0 && Number.isFinite(lineExtHeader) && sumLines > 0) {
    // Compare against LegalMonetaryTotal/LineExtensionAmount if present
    const lmt = doc.getElementsByTagNameNS('*', 'LegalMonetaryTotal')[0];
    const headerExt = lmt ? parseFloat(firstText(lmt, 'LineExtensionAmount') || 'NaN') : NaN;
    if (Number.isFinite(headerExt)) {
      const diff = Math.abs(headerExt - sumLines);
      issues.push(
        diff <= 0.05
          ? { code: 'BR-CO-10', severity: 'pass', message: `Line items sum matches LineExtensionAmount (${headerExt.toFixed(2)}).` }
          : { code: 'BR-CO-10', severity: 'warning', message: `Sum of lines (${sumLines.toFixed(2)}) differs from LineExtensionAmount (${headerExt.toFixed(2)}) by ${diff.toFixed(2)}.` }
      );
    }
  }

  const payableRaw = parseFloat(firstText(doc, 'PayableAmount') || firstText(doc, 'GrandTotalAmount') || 'NaN');
  const taxExclusiveRaw = parseFloat(firstText(doc, 'TaxExclusiveAmount') || 'NaN');
  const taxTotalEl = doc.getElementsByTagNameNS('*', 'Invoice')[0]?.querySelector(':scope > TaxTotal')
    || Array.from(doc.documentElement.children).find((c) => c.localName === 'TaxTotal');
  const taxTotalRaw = parseFloat((taxTotalEl ? firstText(taxTotalEl, 'TaxAmount') : firstText(doc, 'TaxAmount')) || '0');

  if (Number.isFinite(payableRaw) && Number.isFinite(taxExclusiveRaw)) {
    const diff = Math.abs(taxExclusiveRaw + taxTotalRaw - payableRaw);
    issues.push(
      diff <= 0.05
        ? { code: 'BR-CO-15', severity: 'pass', message: `Totals balance: ${taxExclusiveRaw.toFixed(2)} + ${taxTotalRaw.toFixed(2)} = ${payableRaw.toFixed(2)}.` }
        : { code: 'BR-CO-15', severity: 'warning', message: `Totals mismatch by ${diff.toFixed(2)} (TaxExclusive + Tax != PayableAmount).` }
    );
  } else if (!Number.isFinite(payableRaw)) {
    issues.push({ code: 'BR-15', severity: 'warning', message: 'Could not locate PayableAmount to verify balance.' });
  }

  return finalizeReport(format, issues);
}

/**
 * Heuristically extracts invoice fields from plain PDF or pasted text into editable InvoiceData.
 */
export function extractInvoiceFromText(rawText: string): InvoiceData {
  const numMatch = rawText.match(/(?:invoice\s*(?:no|#|number)?|inv[:#\s]|hóa đơn\s*số|số hóa đơn)[:\s#]*([A-Z0-9._/-]{3,28})/i);
  const dates = Array.from(rawText.matchAll(/\b(\d{4}-\d{2}-\d{2})\b/g)).map((m) => m[1]);
  const slashDate = rawText.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/);
  const emailMatch = rawText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
  const taxMatches = Array.from(rawText.matchAll(/(?:tax\s*id|vat|mst|mã số thuế)[:\s#]*([A-Z0-9-]{6,22})/gi)).map((m) => m[1]);
  const totalMatch = rawText.match(/(?:grand\s*total|amount\s*due|total\s*due|payable|tổng\s*cộng|total)[:\s$€£₫]*([0-9][0-9.,]*)/i);
  const sellerMatch = rawText.match(/(?:from|seller|supplier|vendor|bên bán|đơn vị bán)[:\s]+([^\n]{3,60})/i);
  const buyerMatch = rawText.match(/(?:bill\s*to|buyer|customer|client|bên mua|người mua)[:\s]+([^\n]{3,60})/i);

  const currency: InvoiceData['currency'] = /VND|₫/i.test(rawText)
    ? 'VND'
    : /€|EUR/i.test(rawText)
    ? 'EUR'
    : /£|GBP/i.test(rawText)
    ? 'GBP'
    : 'USD';

  const normalizeAmount = (str: string) => {
    const cleaned = str.replace(/[^0-9.,]/g, '');
    if (cleaned.includes(',') && cleaned.includes('.')) {
      return parseFloat(cleaned.replace(/,/g, '')) || 0;
    }
    if (cleaned.includes(',') && cleaned.split(',')[1]?.length === 2) {
      return parseFloat(cleaned.replace(',', '.')) || 0;
    }
    return parseFloat(cleaned.replace(/,/g, '')) || 0;
  };

  const parsedTotal = totalMatch ? normalizeAmount(totalMatch[1]) : 0;
  const isoDate = dates[0] && isValidIsoDate(dates[0])
    ? dates[0]
    : slashDate
    ? `${slashDate[3]}-${slashDate[1].padStart(2, '0')}-${slashDate[2].padStart(2, '0')}`
    : new Date().toISOString().slice(0, 10);
  const dueDate = dates[1] && isValidIsoDate(dates[1]) ? dates[1] : '';

  // Try extracting itemized lines matching: "<desc> <qty> <price>"
  const items: InvoiceLineItem[] = [];
  const lineRegex = /^([A-Za-zÀ-ỹ][A-Za-zÀ-ỹ0-9 &/().,-]{3,42})\s+(\d+(?:\.\d+)?)\s+[$€£₫]?(\d[\d,]*(?:\.\d{1,2})?)/gm;
  let lm: RegExpExecArray | null;
  while ((lm = lineRegex.exec(rawText)) !== null && items.length < 25) {
    const desc = lm[1].trim();
    if (/^(subtotal|total|tax|discount|page|date|invoice)/i.test(desc)) continue;
    const qty = parseFloat(lm[2]);
    const price = normalizeAmount(lm[3]);
    if (qty > 0 && price > 0) {
      items.push({ id: `ext-${items.length + 1}`, description: desc, quantity: qty, unitPrice: price, taxRate: 0 });
    }
  }

  if (items.length === 0) {
    items.push({
      id: 'ext-1',
      description: parsedTotal > 0 ? 'Extracted invoice amount (review & itemize)' : 'Line item description',
      quantity: 1,
      unitPrice: parsedTotal > 0 ? parsedTotal : 100,
      taxRate: 0,
    });
  }

  return {
    ...DEFAULT_INVOICE,
    invoiceNumber: numMatch ? numMatch[1] : 'INV-EXTRACTED-001',
    issueDate: isValidIsoDate(isoDate) ? isoDate : new Date().toISOString().slice(0, 10),
    dueDate,
    currency,
    sellerName: sellerMatch ? sellerMatch[1].trim() : DEFAULT_INVOICE.sellerName,
    sellerTaxId: taxMatches[0] || '',
    sellerEmail: emailMatch[0] || '',
    buyerName: buyerMatch ? buyerMatch[1].trim() : DEFAULT_INVOICE.buyerName,
    buyerTaxId: taxMatches[1] || '',
    buyerEmail: emailMatch[1] || '',
    notes: 'Extracted from uploaded text/PDF. Please verify all fields and totals before exporting final e-invoice XML.',
    items,
  };
}

/**
 * Renders a crisp, multi-page Unicode/Vietnamese-safe A4 invoice PDF via high-DPI Canvas -> jsPDF.
 */
export async function renderInvoiceToPdf(
  inv: InvoiceData,
  opts?: {
    accentColor?: string;
    template?: 'modern' | 'classic' | 'minimal';
    logoDataUrl?: string;
    showBankDetails?: boolean;
    showTaxId?: boolean;
    showSignatureLine?: boolean;
  }
): Promise<PdfOutputResult> {
  const accent = opts?.accentColor || '#1e3a5f';
  const template = opts?.template || 'modern';
  const W = 1240;
  const H = 1754;
  const padX = 76;
  const cw = W - padX * 2;
  const fontBody = '"DM Sans", system-ui, sans-serif';
  const fontHead = '"Plus Jakarta Sans", "DM Sans", system-ui, sans-serif';

  const makePageCanvas = () => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    ctx.textBaseline = 'top';
    return { c, ctx };
  };

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let pageCount = 1;
  let { c: canvas, ctx } = makePageCanvas();

  const flushPage = (addNext = false) => {
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.94), 'JPEG', 0, 0, 210, 297);
    canvas.width = 0;
    canvas.height = 0;
    if (addNext) {
      pdf.addPage();
      pageCount += 1;
      const next = makePageCanvas();
      canvas = next.c;
      ctx = next.ctx;
    }
  };

  if (template === 'modern') {
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, W, 18);
  }

  let y = 78;

  if (opts?.logoDataUrl && opts.logoDataUrl.startsWith('data:image/')) {
    const img = await new Promise<HTMLImageElement | null>((resolve) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => resolve(null);
      el.src = opts.logoDataUrl!;
    });
    if (img) {
      const sc = Math.min(180 / img.width, 72 / img.height);
      ctx.drawImage(img, padX, y, img.width * sc, img.height * sc);
    }
  } else {
    ctx.fillStyle = accent;
    ctx.font = `800 34px ${fontHead}`;
    ctx.fillText(inv.sellerName || 'Invoice', padX, y);
  }

  ctx.textAlign = 'right';
  ctx.fillStyle = template === 'minimal' ? '#0f172a' : accent;
  ctx.font = `800 44px ${fontHead}`;
  ctx.fillText('INVOICE', padX + cw, y - 4);
  ctx.fillStyle = '#475569';
  ctx.font = `600 20px ${fontBody}`;
  ctx.fillText(`#${inv.invoiceNumber || 'DRAFT'}`, padX + cw, y + 52);
  ctx.textAlign = 'left';

  y += 126;

  if (template === 'classic') {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(padX, y - 14, cw, 168);
    ctx.strokeStyle = '#cbd5e1';
    ctx.strokeRect(padX, y - 14, cw, 168);
  }

  const colW = cw * 0.48;
  const sx = padX + (template === 'classic' ? 20 : 0);
  const bx = padX + cw * 0.52;
  ctx.fillStyle = '#64748b';
  ctx.font = `700 14px ${fontHead}`;
  ctx.fillText('FROM', sx, y);
  ctx.fillText('BILL TO', bx, y);

  let sy = y + 26;
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 20px ${fontHead}`;
  ctx.fillText(inv.sellerName || '—', sx, sy);
  ctx.fillText(inv.buyerName || '—', bx, sy);
  sy += 30;

  ctx.fillStyle = '#475569';
  ctx.font = `400 17px ${fontBody}`;
  if (inv.sellerAddress) ctx.fillText(inv.sellerAddress.slice(0, 48), sx, sy);
  if (inv.buyerAddress) ctx.fillText(inv.buyerAddress.slice(0, 48), bx, sy);
  sy += 26;
  if (inv.sellerEmail) ctx.fillText(inv.sellerEmail, sx, sy);
  if (inv.buyerEmail) ctx.fillText(inv.buyerEmail, bx, sy);
  sy += 26;
  if (opts?.showTaxId !== false) {
    if (inv.sellerTaxId) ctx.fillText(`Tax ID: ${inv.sellerTaxId}`, sx, sy);
    if (inv.buyerTaxId) ctx.fillText(`Tax ID: ${inv.buyerTaxId}`, bx, sy);
  }

  y += 186;

  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(padX, y, cw, 56);
  ctx.fillStyle = '#334155';
  ctx.font = `600 17px ${fontBody}`;
  ctx.fillText(`Issue Date: ${inv.issueDate}`, padX + 20, y + 19);
  if (inv.dueDate) ctx.fillText(`Due Date: ${inv.dueDate}`, padX + colW * 0.9, y + 19);
  ctx.textAlign = 'right';
  ctx.fillText(`Currency: ${inv.currency}`, padX + cw - 20, y + 19);
  ctx.textAlign = 'left';
  y += 88;

  const drawTableHeader = () => {
    ctx.fillStyle = accent;
    ctx.fillRect(padX, y, cw, 48);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 16px ${fontHead}`;
    ctx.fillText('DESCRIPTION', padX + 16, y + 15);
    ctx.textAlign = 'right';
    ctx.fillText('QTY', padX + cw * 0.58, y + 15);
    ctx.fillText('UNIT PRICE', padX + cw * 0.74, y + 15);
    ctx.fillText('TAX %', padX + cw * 0.84, y + 15);
    ctx.fillText('AMOUNT', padX + cw - 16, y + 15);
    ctx.textAlign = 'left';
    y += 48;
  };

  drawTableHeader();

  for (let i = 0; i < inv.items.length; i++) {
    if (y > H - 220) {
      flushPage(true);
      y = 78;
      drawTableHeader();
    }
    const it = inv.items[i];
    const lineNet = Math.max(0, it.quantity) * Math.max(0, it.unitPrice);
    ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#f8fafc';
    ctx.fillRect(padX, y, cw, 52);
    ctx.strokeStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(padX, y + 52);
    ctx.lineTo(padX + cw, y + 52);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = `500 18px ${fontBody}`;
    ctx.fillText((it.description || 'Item').slice(0, 48), padX + 16, y + 16);
    ctx.textAlign = 'right';
    ctx.fillText(String(it.quantity), padX + cw * 0.58, y + 16);
    ctx.fillText(formatMoney(it.unitPrice, inv.currency), padX + cw * 0.74, y + 16);
    ctx.fillText(`${it.taxRate}%`, padX + cw * 0.84, y + 16);
    ctx.font = `600 18px ${fontBody}`;
    ctx.fillText(formatMoney(lineNet, inv.currency), padX + cw - 16, y + 16);
    ctx.textAlign = 'left';
    y += 52;
  }

  if (y > H - 380) {
    flushPage(true);
    y = 90;
  }

  y += 32;
  const totals = calcInvoiceTotals(inv);
  const tx = padX + cw * 0.56;
  const rightEdge = padX + cw - 16;

  const drawTotalRow = (label: string, val: string, bold = false, highlight = false) => {
    if (highlight) {
      ctx.fillStyle = accent;
      ctx.fillRect(tx - 16, y - 10, cw - (tx - padX) + 16, 52);
      ctx.fillStyle = '#ffffff';
    } else {
      ctx.fillStyle = bold ? '#0f172a' : '#475569';
    }
    ctx.font = `${bold ? '700' : '500'} ${highlight ? 22 : 18}px ${fontHead}`;
    ctx.fillText(label, tx, y + 4);
    ctx.textAlign = 'right';
    ctx.fillText(val, rightEdge, y + 4);
    ctx.textAlign = 'left';
    y += highlight ? 58 : 34;
  };

  drawTotalRow('Subtotal', formatMoney(totals.subtotal, inv.currency));
  if (totals.discountAmount > 0) {
    drawTotalRow(`Discount (${inv.discountPercent}%)`, `- ${formatMoney(totals.discountAmount, inv.currency)}`);
  }
  drawTotalRow('Tax Total', formatMoney(totals.taxTotal, inv.currency));
  y += 6;
  drawTotalRow('TOTAL DUE', formatMoney(totals.grandTotal, inv.currency), true, true);

  y = Math.max(y + 44, H - 310);
  if (opts?.showBankDetails !== false && inv.bankDetails.trim()) {
    ctx.fillStyle = '#64748b';
    ctx.font = `700 14px ${fontHead}`;
    ctx.fillText('PAYMENT DETAILS', padX, y);
    y += 24;
    ctx.fillStyle = '#334155';
    ctx.font = `400 17px ${fontBody}`;
    ctx.fillText(inv.bankDetails.slice(0, 95), padX, y);
    y += 38;
  }
  if (inv.notes.trim()) {
    ctx.fillStyle = '#64748b';
    ctx.font = `700 14px ${fontHead}`;
    ctx.fillText('NOTES', padX, y);
    y += 24;
    ctx.fillStyle = '#475569';
    ctx.font = `400 17px ${fontBody}`;
    ctx.fillText(inv.notes.slice(0, 95), padX, y);
    y += 50;
  }
  if (opts?.showSignatureLine) {
    ctx.strokeStyle = '#94a3b8';
    ctx.beginPath();
    ctx.moveTo(padX + cw - 280, y + 40);
    ctx.lineTo(padX + cw, y + 40);
    ctx.stroke();
    ctx.fillStyle = '#64748b';
    ctx.font = `500 14px ${fontBody}`;
    ctx.fillText('Authorized Signature', padX + cw - 205, y + 50);
  }

  flushPage(false);
  const blob = pdf.output('blob');
  return {
    blob,
    filename: sanitizeOutputFilename(`invoice-${inv.invoiceNumber || 'draft'}.pdf`),
    pageCount,
    sizeBytes: blob.size,
  };
}
