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

export interface ProductInput {
  cost: string | number;
  fees: string | number;
  sellingPrice: string | number;
  quantity: string | number;
  taxRate: string | number;
  taxIncluded: boolean;
}

export interface ProductMarginResult {
  cost: number;
  fees: number;
  totalCostPerUnit: number;
  netRevenuePerUnit: number;
  taxPerUnit: number;
  customerPricePerUnit: number;
  profitPerUnit: number;
  marginPercent: number;
  markupPercent: number;
  quantity: number;
  totalRevenue: number;
  totalCost: number;
  totalTax: number;
  totalProfit: number;
  isLoss: boolean;
}

export interface TargetSolveResult {
  valid: boolean;
  netPrice: number;
  customerPrice: number;
  taxAmount: number;
  profitPerUnit: number;
  marginPercent: number;
  markupPercent: number;
  multiplier: number;
}

export interface SkuRow {
  id: string;
  sku: string;
  name: string;
  cost: string;
  fees: string;
  sellingPrice: string;
  qty: string;
}

export interface SkuEvaluation {
  rows: Array<{ row: SkuRow; result: ProductMarginResult }>;
  totalRevenue: number;
  totalCost: number;
  totalProfit: number;
  avgMarginPercent: number;
  avgMarkupPercent: number;
}

export const MARGIN_MARKUP_CHART = [10, 15, 20, 25, 30, 33.33, 40, 50, 60, 66.67, 75, 80] as const;

export function getCurrencyMeta(code: string): CurrencyMeta {
  return CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0];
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
    return `${meta.symbol}${(Number.isFinite(value) ? value : 0).toFixed(meta.decimals)}`;
  }
}

function parseNonNeg(raw: string | number): number {
  const n = typeof raw === 'number' ? raw : Number(String(raw ?? '').trim());
  if (!Number.isFinite(n) || n < 0) return 0;
  return n;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function calculateProductMargin(input: ProductInput): ProductMarginResult {
  const cost = parseNonNeg(input.cost);
  const fees = parseNonNeg(input.fees);
  const sellingPrice = parseNonNeg(input.sellingPrice);
  const quantity = Math.max(0, parseNonNeg(input.quantity) || 0);
  const taxRate = clamp(parseNonNeg(input.taxRate), 0, 100);

  const totalCostPerUnit = cost + fees;
  const taxFactor = taxRate / 100;

  let netRevenuePerUnit: number;
  let taxPerUnit: number;
  let customerPricePerUnit: number;

  if (input.taxIncluded) {
    customerPricePerUnit = sellingPrice;
    netRevenuePerUnit = sellingPrice / (1 + taxFactor);
    taxPerUnit = customerPricePerUnit - netRevenuePerUnit;
  } else {
    netRevenuePerUnit = sellingPrice;
    taxPerUnit = sellingPrice * taxFactor;
    customerPricePerUnit = sellingPrice + taxPerUnit;
  }

  const profitPerUnit = netRevenuePerUnit - totalCostPerUnit;
  const marginPercent = netRevenuePerUnit > 0 ? (profitPerUnit / netRevenuePerUnit) * 100 : 0;
  const markupPercent = totalCostPerUnit > 0 ? (profitPerUnit / totalCostPerUnit) * 100 : 0;

  return {
    cost,
    fees,
    totalCostPerUnit,
    netRevenuePerUnit,
    taxPerUnit,
    customerPricePerUnit,
    profitPerUnit,
    marginPercent,
    markupPercent,
    quantity,
    totalRevenue: netRevenuePerUnit * quantity,
    totalCost: totalCostPerUnit * quantity,
    totalTax: taxPerUnit * quantity,
    totalProfit: profitPerUnit * quantity,
    isLoss: profitPerUnit < -1e-9,
  };
}

export function marginToMarkup(marginPercent: number): number | null {
  if (!Number.isFinite(marginPercent) || marginPercent >= 100) return null;
  const m = marginPercent / 100;
  return (m / (1 - m)) * 100;
}

export function markupToMargin(markupPercent: number): number | null {
  if (!Number.isFinite(markupPercent) || markupPercent <= -100) return null;
  const k = markupPercent / 100;
  return (k / (1 + k)) * 100;
}

export function solveTargetPrice(
  costRaw: string | number,
  mode: 'margin' | 'markup',
  targetPctRaw: string | number,
  taxRateRaw: string | number
): TargetSolveResult {
  const cost = parseNonNeg(costRaw);
  const targetPct = Number(String(targetPctRaw ?? '').trim());
  const taxRate = clamp(parseNonNeg(taxRateRaw), 0, 100);

  if (!Number.isFinite(targetPct) || cost <= 0) {
    return {
      valid: false,
      netPrice: 0,
      customerPrice: 0,
      taxAmount: 0,
      profitPerUnit: 0,
      marginPercent: 0,
      markupPercent: 0,
      multiplier: 0,
    };
  }

  let netPrice = 0;
  if (mode === 'margin') {
    if (targetPct < 0 || targetPct >= 100) {
      return {
        valid: false,
        netPrice: 0,
        customerPrice: 0,
        taxAmount: 0,
        profitPerUnit: 0,
        marginPercent: 0,
        markupPercent: 0,
        multiplier: 0,
      };
    }
    netPrice = cost / (1 - targetPct / 100);
  } else {
    if (targetPct < 0) {
      return {
        valid: false,
        netPrice: 0,
        customerPrice: 0,
        taxAmount: 0,
        profitPerUnit: 0,
        marginPercent: 0,
        markupPercent: 0,
        multiplier: 0,
      };
    }
    netPrice = cost * (1 + targetPct / 100);
  }

  const taxAmount = netPrice * (taxRate / 100);
  const customerPrice = netPrice + taxAmount;
  const profitPerUnit = netPrice - cost;
  const marginPercent = netPrice > 0 ? (profitPerUnit / netPrice) * 100 : 0;
  const markupPercent = cost > 0 ? (profitPerUnit / cost) * 100 : 0;

  return {
    valid: true,
    netPrice,
    customerPrice,
    taxAmount,
    profitPerUnit,
    marginPercent,
    markupPercent,
    multiplier: netPrice / cost,
  };
}

export function evaluateSkuCatalog(
  rows: SkuRow[],
  taxRate: string | number,
  taxIncluded: boolean
): SkuEvaluation {
  let totalRevenue = 0;
  let totalCost = 0;
  let totalProfit = 0;

  const evaluated = rows.map((row) => {
    const result = calculateProductMargin({
      cost: row.cost,
      fees: row.fees,
      sellingPrice: row.sellingPrice,
      quantity: row.qty,
      taxRate,
      taxIncluded,
    });
    totalRevenue += result.totalRevenue;
    totalCost += result.totalCost;
    totalProfit += result.totalProfit;
    return { row, result };
  });

  return {
    rows: evaluated,
    totalRevenue,
    totalCost,
    totalProfit,
    avgMarginPercent: totalRevenue > 0 ? (totalProfit / totalRevenue) * 100 : 0,
    avgMarkupPercent: totalCost > 0 ? (totalProfit / totalCost) * 100 : 0,
  };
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

export function buildMarginCsv(headers: string[], rows: Array<Array<string | number>>): string {
  return `\uFEFF${[headers, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\r\n')}\r\n`;
}
