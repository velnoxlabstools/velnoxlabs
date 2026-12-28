export type DocKind = 'quotation' | 'estimate' | 'proposal';

export type DiscountType = 'percent' | 'fixed';

export type DepositType = 'none' | 'percent' | 'fixed';

export interface CurrencyMeta {
  code: string;
  symbol: string;
  decimals: number;
  label: string;
}

export const CURRENCIES: CurrencyMeta[] = [
  { code: 'USD', symbol: '$', decimals: 2, label: 'USD ($)' },
  { code: 'EUR', symbol: '€', decimals: 2, label: 'EUR (€)' },
  { code: 'GBP', symbol: '£', decimals: 2, label: 'GBP (£)' },
  { code: 'CAD', symbol: 'CA$', decimals: 2, label: 'CAD (CA$)' },
  { code: 'AUD', symbol: 'A$', decimals: 2, label: 'AUD (A$)' },
  { code: 'NZD', symbol: 'NZ$', decimals: 2, label: 'NZD (NZ$)' },
  { code: 'CHF', symbol: 'CHF', decimals: 2, label: 'CHF' },
  { code: 'INR', symbol: '₹', decimals: 2, label: 'INR (₹)' },
  { code: 'JPY', symbol: '¥', decimals: 0, label: 'JPY (¥)' },
  { code: 'KRW', symbol: '₩', decimals: 0, label: 'KRW (₩)' },
  { code: 'CNY', symbol: '¥', decimals: 2, label: 'CNY (¥)' },
  { code: 'BRL', symbol: 'R$', decimals: 2, label: 'BRL (R$)' },
  { code: 'MXN', symbol: 'MX$', decimals: 2, label: 'MXN (MX$)' },
  { code: 'SGD', symbol: 'S$', decimals: 2, label: 'SGD (S$)' },
  { code: 'RUB', symbol: '₽', decimals: 2, label: 'RUB (₽)' },
];

export function getDefaultCurrencyForLocale(locale: string): string {
  const map: Record<string, string> = {
    en: 'USD',
    es: 'EUR',
    de: 'EUR',
    fr: 'EUR',
    it: 'EUR',
    pt: 'BRL',
    ru: 'RUB',
    ja: 'JPY',
    ko: 'KRW',
    zh: 'CNY',
  };
  return map[locale] ?? 'USD';
}

export const TAX_LABELS = ['Tax', 'VAT', 'GST', 'Sales Tax', 'HST'] as const;

export const DOC_KIND_PREFIX: Record<DocKind, string> = {
  quotation: 'QT',
  estimate: 'EST',
  proposal: 'PROP',
};

export interface QuoteParty {
  name: string;
  contact: string;
  address: string;
  email: string;
  phone: string;
  taxId: string;
}

export interface QuoteLineItem {
  id: string;
  sku: string;
  description: string;
  qty: string;
  unit: string;
  unitPrice: string;
  taxRate: string;
}

export interface QuoteDocument {
  docKind: DocKind;
  quoteNumber: string;
  issueDate: string;
  validUntil: string;
  referenceNo: string;
  projectTitle: string;
  scopeSummary: string;
  currency: string;
  taxLabel: string;
  from: QuoteParty;
  client: QuoteParty;
  items: QuoteLineItem[];
  discountType: DiscountType;
  discountValue: string;
  shippingCost: string;
  taxOnShipping: boolean;
  shippingTaxRate: string;
  depositType: DepositType;
  depositValue: string;
  terms: string;
  notes: string;
  preparedBy: string;
  acceptedBy: string;
}

export interface ComputedQuoteLine {
  id: string;
  qty: number;
  unitPrice: number;
  taxRate: number;
  lineSubtotal: number;
  lineTax: number;
  lineTotal: number;
}

export interface QuoteTotals {
  lines: ComputedQuoteLine[];
  subtotal: number;
  discountAmount: number;
  taxableSubtotal: number;
  lineTaxTotal: number;
  shippingCost: number;
  shippingTax: number;
  totalTax: number;
  grandTotal: number;
  depositAmount: number;
  balanceDue: number;
  totalUnits: number;
}

export function getCurrencyMeta(code: string): CurrencyMeta {
  return CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0];
}

export function roundMoney(value: number, currencyCode: string): number {
  const { decimals } = getCurrencyMeta(currencyCode);
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function formatMoney(value: number, currencyCode: string, locale = 'en'): string {
  const meta = getCurrencyMeta(currencyCode);
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: meta.code,
      minimumFractionDigits: meta.decimals,
      maximumFractionDigits: meta.decimals,
    }).format(Number.isFinite(value) ? value : 0);
  } catch {
    return `${meta.symbol}${roundMoney(value, meta.code).toFixed(meta.decimals)}`;
  }
}

function parseNonNeg(raw: string): number {
  const cleaned = String(raw ?? '').trim();
  if (!cleaned) return 0;
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n < 0) return 0;
  return n;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function calculateQuoteTotals(doc: QuoteDocument): QuoteTotals {
  const rawLines = doc.items.map((item) => {
    const qty = parseNonNeg(item.qty);
    const unitPrice = parseNonNeg(item.unitPrice);
    const taxRate = clamp(parseNonNeg(item.taxRate), 0, 100);
    const lineSubtotal = roundMoney(qty * unitPrice, doc.currency);
    return { id: item.id, qty, unitPrice, taxRate, lineSubtotal };
  });

  const subtotal = roundMoney(
    rawLines.reduce((acc, l) => acc + l.lineSubtotal, 0),
    doc.currency
  );
  const totalUnits = rawLines.reduce((acc, l) => acc + l.qty, 0);

  const rawDiscount = parseNonNeg(doc.discountValue);
  const discountAmount =
    doc.discountType === 'percent'
      ? roundMoney(subtotal * (clamp(rawDiscount, 0, 100) / 100), doc.currency)
      : roundMoney(Math.min(subtotal, rawDiscount), doc.currency);

  const taxableSubtotal = roundMoney(Math.max(0, subtotal - discountAmount), doc.currency);
  const discountFactor = subtotal > 0 ? taxableSubtotal / subtotal : 0;

  const lines: ComputedQuoteLine[] = rawLines.map((l) => {
    const effectiveBase = l.lineSubtotal * discountFactor;
    const lineTax = roundMoney(effectiveBase * (l.taxRate / 100), doc.currency);
    const lineTotal = roundMoney(effectiveBase + lineTax, doc.currency);
    return {
      ...l,
      lineTax,
      lineTotal,
    };
  });

  const lineTaxTotal = roundMoney(
    lines.reduce((acc, l) => acc + l.lineTax, 0),
    doc.currency
  );

  const shippingCost = roundMoney(parseNonNeg(doc.shippingCost), doc.currency);
  const shippingTaxRate = clamp(parseNonNeg(doc.shippingTaxRate), 0, 100);
  const shippingTax = doc.taxOnShipping
    ? roundMoney(shippingCost * (shippingTaxRate / 100), doc.currency)
    : 0;

  const totalTax = roundMoney(lineTaxTotal + shippingTax, doc.currency);
  const grandTotal = roundMoney(taxableSubtotal + totalTax + shippingCost, doc.currency);

  const rawDeposit = parseNonNeg(doc.depositValue);
  const depositAmount =
    doc.depositType === 'percent'
      ? roundMoney(grandTotal * (clamp(rawDeposit, 0, 100) / 100), doc.currency)
      : doc.depositType === 'fixed'
        ? roundMoney(Math.min(grandTotal, rawDeposit), doc.currency)
        : 0;

  const balanceDue = roundMoney(Math.max(0, grandTotal - depositAmount), doc.currency);

  return {
    lines,
    subtotal,
    discountAmount,
    taxableSubtotal,
    lineTaxTotal,
    shippingCost,
    shippingTax,
    totalTax,
    grandTotal,
    depositAmount,
    balanceDue,
    totalUnits,
  };
}

export function isValidLogoDataUrl(url: string): boolean {
  if (!url) return false;
  return /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(url);
}

export function generateQuoteNumber(kind: DocKind = 'quotation', date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${DOC_KIND_PREFIX[kind]}-${y}${m}${d}-101`;
}

export function swapQuotePrefix(currentNumber: string, nextKind: DocKind): string {
  const trimmed = currentNumber.trim();
  const match = /^(QT|EST|PROP)-(.+)$/.exec(trimmed);
  if (!match) return currentNumber;
  return `${DOC_KIND_PREFIX[nextKind]}-${match[2]}`;
}

function escapeCsvCell(value: string | number): string {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  const str = String(value);
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export interface QuoteCsvLabels {
  docType: string;
  docTypeValue: string;
  quoteNumber: string;
  issueDate: string;
  validUntil: string;
  projectTitle: string;
  from: string;
  client: string;
  currency: string;
  sku: string;
  description: string;
  qty: string;
  unit: string;
  unitPrice: string;
  taxPct: string;
  lineSubtotal: string;
  lineTax: string;
  subtotal: string;
  discount: string;
  tax: string;
  shipping: string;
  grandTotal: string;
  depositDue: string;
  balanceDue: string;
}

export function buildQuoteCsv(
  doc: QuoteDocument,
  totals: QuoteTotals,
  labels: QuoteCsvLabels
): string {
  const metaRows: Array<Array<string | number>> = [
    [labels.docType, labels.docTypeValue],
    [labels.quoteNumber, doc.quoteNumber],
    [labels.issueDate, doc.issueDate],
    [labels.validUntil, doc.validUntil],
    [labels.projectTitle, doc.projectTitle],
    [labels.from, doc.from.name],
    [labels.client, doc.client.name],
    [labels.currency, doc.currency],
    [],
    [
      labels.sku,
      labels.description,
      labels.qty,
      labels.unit,
      labels.unitPrice,
      labels.taxPct,
      labels.lineSubtotal,
      labels.lineTax,
    ],
  ];

  doc.items.forEach((item, idx) => {
    const comp = totals.lines[idx];
    metaRows.push([
      item.sku,
      item.description,
      comp.qty,
      item.unit,
      comp.unitPrice,
      comp.taxRate,
      comp.lineSubtotal,
      comp.lineTax,
    ]);
  });

  metaRows.push([]);
  metaRows.push(['', '', '', '', '', '', labels.subtotal, totals.subtotal]);
  if (totals.discountAmount > 0) {
    metaRows.push(['', '', '', '', '', '', labels.discount, -totals.discountAmount]);
  }
  metaRows.push(['', '', '', '', '', '', `${labels.tax} (${doc.taxLabel})`, totals.totalTax]);
  if (totals.shippingCost > 0) {
    metaRows.push(['', '', '', '', '', '', labels.shipping, totals.shippingCost]);
  }
  metaRows.push(['', '', '', '', '', '', labels.grandTotal, totals.grandTotal]);
  if (totals.depositAmount > 0) {
    metaRows.push(['', '', '', '', '', '', labels.depositDue, totals.depositAmount]);
    metaRows.push(['', '', '', '', '', '', labels.balanceDue, totals.balanceDue]);
  }

  // Prepend UTF-8 BOM so Microsoft Excel renders currencies & international scripts properly
  return `\uFEFF${metaRows.map((r) => r.map(escapeCsvCell).join(',')).join('\r\n')}\r\n`;
}

export function makeSampleQuote(defaultCurrency = 'USD'): QuoteDocument {
  const today = new Date();
  const isoToday = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const valid = new Date(today.getTime() + 30 * 86400_000);
  const isoValid = `${valid.getFullYear()}-${String(valid.getMonth() + 1).padStart(2, '0')}-${String(valid.getDate()).padStart(2, '0')}`;

  return {
    docKind: 'quotation',
    quoteNumber: generateQuoteNumber('quotation', today),
    issueDate: isoToday,
    validUntil: isoValid,
    referenceNo: 'RFP-1042',
    projectTitle: 'Website Redesign & Storefront Launch',
    scopeSummary:
      'Responsive UI/UX redesign, storefront build, mobile checkout QA, and 30 days of post-launch support. Final invoice issued after written acceptance.',
    currency: defaultCurrency,
    taxLabel: 'Tax',
    from: {
      name: 'Northstar Digital Studio',
      contact: 'Alex Rivera',
      address: '210 Harbor Avenue, Floor 4\nAustin, TX 78701, USA',
      email: 'quotes@example.com',
      phone: '+1 (512) 555-0134',
      taxId: 'TAX-ID 00-1234567',
    },
    client: {
      name: 'Brightleaf Coffee Roasters',
      contact: 'Morgan Chen',
      address: '95 Orchard Street\nDenver, CO 80202, USA',
      email: 'projects@example.org',
      phone: '+1 (303) 555-0176',
      taxId: '',
    },
    items: [
      {
        id: 'qi-1',
        sku: 'UX-01',
        description: 'Discovery, Wireframes & Visual Design System',
        qty: '1',
        unit: 'project',
        unitPrice: '1200',
        taxRate: '8',
      },
      {
        id: 'qi-2',
        sku: 'DEV-02',
        description: 'Frontend Development & Responsive Page Build',
        qty: '24',
        unit: 'hr',
        unitPrice: '85',
        taxRate: '8',
      },
      {
        id: 'qi-3',
        sku: 'QA-03',
        description: 'Cross-Device QA, SEO Setup & Launch Handover',
        qty: '6',
        unit: 'hr',
        unitPrice: '70',
        taxRate: '8',
      },
    ],
    discountType: 'percent',
    discountValue: '5',
    shippingCost: '0',
    taxOnShipping: false,
    shippingTaxRate: '8',
    depositType: 'percent',
    depositValue: '30',
    terms:
      'Quote valid for 30 days from issue date. A 30% deposit reserves the project schedule; the remaining balance is due upon final delivery and approval.',
    notes:
      'Out-of-scope additions or third-party licenses will be quoted separately for approval before billing.',
    preparedBy: 'Alex Rivera, Project Lead',
    acceptedBy: '',
  };
}

export function makeEmptyQuote(defaultCurrency = 'USD'): QuoteDocument {
  const today = new Date();
  const isoToday = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  return {
    docKind: 'quotation',
    quoteNumber: generateQuoteNumber('quotation', today),
    issueDate: isoToday,
    validUntil: '',
    referenceNo: '',
    projectTitle: '',
    scopeSummary: '',
    currency: defaultCurrency,
    taxLabel: 'Tax',
    from: { name: '', contact: '', address: '', email: '', phone: '', taxId: '' },
    client: { name: '', contact: '', address: '', email: '', phone: '', taxId: '' },
    items: [
      {
        id: 'qi-empty-1',
        sku: '',
        description: '',
        qty: '1',
        unit: 'pcs',
        unitPrice: '0',
        taxRate: '0',
      },
    ],
    discountType: 'percent',
    discountValue: '0',
    shippingCost: '0',
    taxOnShipping: false,
    shippingTaxRate: '0',
    depositType: 'none',
    depositValue: '0',
    terms: '',
    notes: '',
    preparedBy: '',
    acceptedBy: '',
  };
}
