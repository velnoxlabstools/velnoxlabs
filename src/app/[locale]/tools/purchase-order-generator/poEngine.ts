export type DiscountType = 'percent' | 'fixed';

export type PaymentTerms = 'due_on_receipt' | 'net_15' | 'net_30' | 'net_45' | 'net_60' | 'custom';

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

export interface PoParty {
  name: string;
  contact: string;
  address: string;
  email: string;
  phone: string;
  taxId: string;
}

export interface PoLineItem {
  id: string;
  sku: string;
  description: string;
  qty: string;
  unitPrice: string;
  taxRate: string;
}

export interface PoDocument {
  poNumber: string;
  poDate: string;
  deliveryDate: string;
  referenceNo: string;
  paymentTerms: PaymentTerms;
  customTerms: string;
  shippingMethod: string;
  currency: string;
  taxLabel: string;
  buyer: PoParty;
  vendor: PoParty;
  sameAsBuyer: boolean;
  shipTo: {
    name: string;
    address: string;
    phone: string;
  };
  items: PoLineItem[];
  discountType: DiscountType;
  discountValue: string;
  shippingCost: string;
  taxOnShipping: boolean;
  shippingTaxRate: string;
  notes: string;
  authorizedBy: string;
}

export interface ComputedLineItem {
  id: string;
  qty: number;
  unitPrice: number;
  taxRate: number;
  lineSubtotal: number;
  lineTax: number;
  lineTotal: number;
}

export interface PoTotals {
  lines: ComputedLineItem[];
  subtotal: number;
  discountAmount: number;
  taxableSubtotal: number;
  lineTaxTotal: number;
  shippingCost: number;
  shippingTax: number;
  totalTax: number;
  grandTotal: number;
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

export function calculatePoTotals(doc: PoDocument): PoTotals {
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

  const lines: ComputedLineItem[] = rawLines.map((l) => {
    const effectiveBase = l.lineSubtotal * discountFactor;
    const lineTax = roundMoney(effectiveBase * (l.taxRate / 100), doc.currency);
    const lineTotal = roundMoney(l.lineSubtotal + lineTax, doc.currency);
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
    totalUnits,
  };
}

export function isValidLogoDataUrl(url: string): boolean {
  if (!url) return false;
  return /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(url);
}

export function generatePoNumber(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `PO-${y}${m}${d}-101`;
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

export interface PoCsvLabels {
  poNumber: string;
  poDate: string;
  deliveryDate: string;
  buyer: string;
  vendor: string;
  currency: string;
  sku: string;
  description: string;
  qty: string;
  unitPrice: string;
  taxPct: string;
  lineTotal: string;
  subtotal: string;
  discount: string;
  tax: string;
  shipping: string;
  grandTotal: string;
}

export function buildPoCsv(doc: PoDocument, totals: PoTotals, labels: PoCsvLabels): string {
  const metaRows: Array<Array<string | number>> = [
    [labels.poNumber, doc.poNumber],
    [labels.poDate, doc.poDate],
    [labels.deliveryDate, doc.deliveryDate],
    [labels.buyer, doc.buyer.name],
    [labels.vendor, doc.vendor.name],
    [labels.currency, doc.currency],
    [],
    [labels.sku, labels.description, labels.qty, labels.unitPrice, labels.taxPct, labels.lineTotal],
  ];

  doc.items.forEach((item, idx) => {
    const comp = totals.lines[idx];
    metaRows.push([
      item.sku,
      item.description,
      comp.qty,
      comp.unitPrice,
      comp.taxRate,
      comp.lineTotal,
    ]);
  });

  metaRows.push([]);
  metaRows.push(['', '', '', '', labels.subtotal, totals.subtotal]);
  if (totals.discountAmount > 0) {
    metaRows.push(['', '', '', '', labels.discount, -totals.discountAmount]);
  }
  metaRows.push(['', '', '', '', `${labels.tax} (${doc.taxLabel})`, totals.totalTax]);
  if (totals.shippingCost > 0) {
    metaRows.push(['', '', '', '', labels.shipping, totals.shippingCost]);
  }
  metaRows.push(['', '', '', '', labels.grandTotal, totals.grandTotal]);

  // Prepend UTF-8 BOM so Microsoft Excel renders currencies & international text properly
  return `\uFEFF${metaRows.map((r) => r.map(escapeCsvCell).join(',')).join('\r\n')}\r\n`;
}

export function makeSamplePo(defaultCurrency = 'USD'): PoDocument {
  const today = new Date();
  const isoToday = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const due = new Date(today.getTime() + 14 * 86400_000);
  const isoDue = `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, '0')}-${String(due.getDate()).padStart(2, '0')}`;

  return {
    poNumber: generatePoNumber(today),
    poDate: isoToday,
    deliveryDate: isoDue,
    referenceNo: 'REQ-2048',
    paymentTerms: 'net_30',
    customTerms: '',
    shippingMethod: 'Ground Freight',
    currency: defaultCurrency,
    taxLabel: 'Tax',
    buyer: {
      name: 'Northwind Retail Group',
      contact: 'Jordan Lee',
      address: '420 Market Street, Suite 300\nSeattle, WA 98101, USA',
      email: 'procurement@example.com',
      phone: '+1 (206) 555-0142',
      taxId: 'EIN 91-0001234',
    },
    vendor: {
      name: 'Apex Packaging Supplies Ltd.',
      contact: 'Samira Patel',
      address: '88 Industrial Parkway\nPortland, OR 97209, USA',
      email: 'orders@example.org',
      phone: '+1 (503) 555-0198',
      taxId: '',
    },
    sameAsBuyer: true,
    shipTo: {
      name: 'Northwind Central Warehouse',
      address: '420 Market Street, Dock B\nSeattle, WA 98101, USA',
      phone: '+1 (206) 555-0145',
    },
    items: [
      {
        id: 'li-1',
        sku: 'BOX-12X9',
        description: 'Corrugated Shipping Boxes (12×9×6 in, Pack of 50)',
        qty: '20',
        unitPrice: '34.50',
        taxRate: '8',
      },
      {
        id: 'li-2',
        sku: 'TAPE-2IN',
        description: 'Reinforced Kraft Packing Tape (2 in × 110 yd)',
        qty: '40',
        unitPrice: '5.25',
        taxRate: '8',
      },
      {
        id: 'li-3',
        sku: 'LBL-4X6',
        description: 'Direct Thermal Shipping Labels (4×6 in, 500/roll)',
        qty: '15',
        unitPrice: '11.00',
        taxRate: '8',
      },
    ],
    discountType: 'percent',
    discountValue: '5',
    shippingCost: '45.00',
    taxOnShipping: false,
    shippingTaxRate: '8',
    notes:
      'Please include the PO number on all packing slips, delivery receipts, and invoices. Notify procurement before substituting any item.',
    authorizedBy: 'Jordan Lee, Purchasing Manager',
  };
}

export function makeEmptyPo(defaultCurrency = 'USD'): PoDocument {
  const today = new Date();
  const isoToday = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  return {
    poNumber: generatePoNumber(today),
    poDate: isoToday,
    deliveryDate: '',
    referenceNo: '',
    paymentTerms: 'net_30',
    customTerms: '',
    shippingMethod: '',
    currency: defaultCurrency,
    taxLabel: 'Tax',
    buyer: { name: '', contact: '', address: '', email: '', phone: '', taxId: '' },
    vendor: { name: '', contact: '', address: '', email: '', phone: '', taxId: '' },
    sameAsBuyer: true,
    shipTo: { name: '', address: '', phone: '' },
    items: [{ id: 'li-empty-1', sku: '', description: '', qty: '1', unitPrice: '0', taxRate: '0' }],
    discountType: 'percent',
    discountValue: '0',
    shippingCost: '0',
    taxOnShipping: false,
    shippingTaxRate: '0',
    notes: '',
    authorizedBy: '',
  };
}
