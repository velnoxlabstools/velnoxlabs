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

export interface UsStateTaxRate {
  code: string;
  name: string;
  stateRate: number;
  avgLocalRate: number;
  combinedAvg: number;
}

// 2026 Tax Foundation State & Local Sales Tax Rates (population-weighted average local rates)
export const US_STATE_SALES_TAX_2026: UsStateTaxRate[] = [
  { code: 'AL', name: 'Alabama', stateRate: 4.0, avgLocalRate: 5.46, combinedAvg: 9.46 },
  { code: 'AK', name: 'Alaska', stateRate: 0.0, avgLocalRate: 1.82, combinedAvg: 1.82 },
  { code: 'AZ', name: 'Arizona', stateRate: 5.6, avgLocalRate: 2.92, combinedAvg: 8.52 },
  { code: 'AR', name: 'Arkansas', stateRate: 6.5, avgLocalRate: 2.96, combinedAvg: 9.46 },
  { code: 'CA', name: 'California', stateRate: 7.25, avgLocalRate: 1.74, combinedAvg: 8.99 },
  { code: 'CO', name: 'Colorado', stateRate: 2.9, avgLocalRate: 4.99, combinedAvg: 7.89 },
  { code: 'CT', name: 'Connecticut', stateRate: 6.35, avgLocalRate: 0.0, combinedAvg: 6.35 },
  { code: 'DE', name: 'Delaware', stateRate: 0.0, avgLocalRate: 0.0, combinedAvg: 0.0 },
  { code: 'DC', name: 'District of Columbia', stateRate: 6.0, avgLocalRate: 0.0, combinedAvg: 6.0 },
  { code: 'FL', name: 'Florida', stateRate: 6.0, avgLocalRate: 0.98, combinedAvg: 6.98 },
  { code: 'GA', name: 'Georgia', stateRate: 4.0, avgLocalRate: 3.49, combinedAvg: 7.49 },
  { code: 'HI', name: 'Hawaii', stateRate: 4.0, avgLocalRate: 0.5, combinedAvg: 4.5 },
  { code: 'ID', name: 'Idaho', stateRate: 6.0, avgLocalRate: 0.03, combinedAvg: 6.03 },
  { code: 'IL', name: 'Illinois', stateRate: 6.25, avgLocalRate: 2.71, combinedAvg: 8.96 },
  { code: 'IN', name: 'Indiana', stateRate: 7.0, avgLocalRate: 0.0, combinedAvg: 7.0 },
  { code: 'IA', name: 'Iowa', stateRate: 6.0, avgLocalRate: 0.94, combinedAvg: 6.94 },
  { code: 'KS', name: 'Kansas', stateRate: 6.5, avgLocalRate: 2.19, combinedAvg: 8.69 },
  { code: 'KY', name: 'Kentucky', stateRate: 6.0, avgLocalRate: 0.0, combinedAvg: 6.0 },
  { code: 'LA', name: 'Louisiana', stateRate: 5.0, avgLocalRate: 5.11, combinedAvg: 10.11 },
  { code: 'ME', name: 'Maine', stateRate: 5.5, avgLocalRate: 0.0, combinedAvg: 5.5 },
  { code: 'MD', name: 'Maryland', stateRate: 6.0, avgLocalRate: 0.0, combinedAvg: 6.0 },
  { code: 'MA', name: 'Massachusetts', stateRate: 6.25, avgLocalRate: 0.0, combinedAvg: 6.25 },
  { code: 'MI', name: 'Michigan', stateRate: 6.0, avgLocalRate: 0.0, combinedAvg: 6.0 },
  { code: 'MN', name: 'Minnesota', stateRate: 6.875, avgLocalRate: 1.26, combinedAvg: 8.14 },
  { code: 'MS', name: 'Mississippi', stateRate: 7.0, avgLocalRate: 0.06, combinedAvg: 7.06 },
  { code: 'MO', name: 'Missouri', stateRate: 4.225, avgLocalRate: 4.22, combinedAvg: 8.44 },
  { code: 'MT', name: 'Montana', stateRate: 0.0, avgLocalRate: 0.0, combinedAvg: 0.0 },
  { code: 'NE', name: 'Nebraska', stateRate: 5.5, avgLocalRate: 1.48, combinedAvg: 6.98 },
  { code: 'NV', name: 'Nevada', stateRate: 6.85, avgLocalRate: 1.39, combinedAvg: 8.24 },
  { code: 'NH', name: 'New Hampshire', stateRate: 0.0, avgLocalRate: 0.0, combinedAvg: 0.0 },
  { code: 'NJ', name: 'New Jersey', stateRate: 6.625, avgLocalRate: -0.02, combinedAvg: 6.6 },
  { code: 'NM', name: 'New Mexico', stateRate: 4.875, avgLocalRate: 2.79, combinedAvg: 7.67 },
  { code: 'NY', name: 'New York', stateRate: 4.0, avgLocalRate: 4.54, combinedAvg: 8.54 },
  { code: 'NC', name: 'North Carolina', stateRate: 4.75, avgLocalRate: 2.25, combinedAvg: 7.0 },
  { code: 'ND', name: 'North Dakota', stateRate: 5.0, avgLocalRate: 2.09, combinedAvg: 7.09 },
  { code: 'OH', name: 'Ohio', stateRate: 5.75, avgLocalRate: 1.54, combinedAvg: 7.29 },
  { code: 'OK', name: 'Oklahoma', stateRate: 4.5, avgLocalRate: 4.56, combinedAvg: 9.06 },
  { code: 'OR', name: 'Oregon', stateRate: 0.0, avgLocalRate: 0.0, combinedAvg: 0.0 },
  { code: 'PA', name: 'Pennsylvania', stateRate: 6.0, avgLocalRate: 0.34, combinedAvg: 6.34 },
  { code: 'RI', name: 'Rhode Island', stateRate: 7.0, avgLocalRate: 0.0, combinedAvg: 7.0 },
  { code: 'SC', name: 'South Carolina', stateRate: 6.0, avgLocalRate: 1.51, combinedAvg: 7.51 },
  { code: 'SD', name: 'South Dakota', stateRate: 4.2, avgLocalRate: 1.91, combinedAvg: 6.11 },
  { code: 'TN', name: 'Tennessee', stateRate: 7.0, avgLocalRate: 2.61, combinedAvg: 9.61 },
  { code: 'TX', name: 'Texas', stateRate: 6.25, avgLocalRate: 1.95, combinedAvg: 8.2 },
  { code: 'UT', name: 'Utah', stateRate: 4.85, avgLocalRate: 2.57, combinedAvg: 7.42 },
  { code: 'VT', name: 'Vermont', stateRate: 6.0, avgLocalRate: 0.43, combinedAvg: 6.43 },
  { code: 'VA', name: 'Virginia', stateRate: 4.3, avgLocalRate: 1.47, combinedAvg: 5.77 },
  { code: 'WA', name: 'Washington', stateRate: 6.5, avgLocalRate: 3.07, combinedAvg: 9.57 },
  { code: 'WV', name: 'West Virginia', stateRate: 6.0, avgLocalRate: 0.59, combinedAvg: 6.59 },
  { code: 'WI', name: 'Wisconsin', stateRate: 5.0, avgLocalRate: 0.72, combinedAvg: 5.72 },
  { code: 'WY', name: 'Wyoming', stateRate: 4.0, avgLocalRate: 1.56, combinedAvg: 5.56 },
];

export const NO_STATE_TAX_CODES = new Set(['AK', 'DE', 'MT', 'NH', 'OR']);

export interface ForwardTaxResult {
  preTax: number;
  stateRatePct: number;
  localRatePct: number;
  combinedRatePct: number;
  stateTax: number;
  localTax: number;
  totalTax: number;
  finalTotal: number;
}

export interface ReverseTaxResult {
  totalPaid: number;
  combinedRatePct: number;
  preTaxPrice: number;
  taxAmount: number;
  stateTaxPortion: number;
  localTaxPortion: number;
  taxShareOfTotalPct: number;
}

export interface RateFromAmountsResult {
  preTax: number;
  finalTotal: number;
  taxAmount: number;
  taxRatePct: number;
  taxShareOfTotalPct: number;
}

function nonNeg(v: number): number {
  return Number.isFinite(v) && v > 0 ? v : 0;
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.min(max, Math.max(min, v));
}

export function calculateForwardSalesTax(
  preTaxRaw: number,
  stateRateRaw: number,
  localRateRaw: number
): ForwardTaxResult {
  const preTax = nonNeg(preTaxRaw);
  const stateRatePct = clamp(stateRateRaw, 0, 50);
  // Allow tiny negative adjustments like NJ Urban Enterprise Zones (-0.02%) up to 50%
  const localRatePct = clamp(localRateRaw, -5, 50);
  const combinedRatePct = Math.max(0, stateRatePct + localRatePct);
  const stateTax = preTax * (stateRatePct / 100);
  const localTax = preTax * (localRatePct / 100);
  const totalTax = Math.max(0, preTax * (combinedRatePct / 100));
  const finalTotal = preTax + totalTax;

  return {
    preTax,
    stateRatePct,
    localRatePct,
    combinedRatePct,
    stateTax,
    localTax,
    totalTax,
    finalTotal,
  };
}

export function calculateReverseSalesTax(
  totalPaidRaw: number,
  stateRateRaw: number,
  localRateRaw: number
): ReverseTaxResult {
  const totalPaid = nonNeg(totalPaidRaw);
  const stateRatePct = clamp(stateRateRaw, 0, 50);
  const localRatePct = clamp(localRateRaw, -5, 50);
  const combinedRatePct = Math.max(0, stateRatePct + localRatePct);
  const divisor = 1 + combinedRatePct / 100;
  const preTaxPrice = divisor > 0 ? totalPaid / divisor : totalPaid;
  const taxAmount = Math.max(0, totalPaid - preTaxPrice);
  const stateTaxPortion = preTaxPrice * (stateRatePct / 100);
  const localTaxPortion = taxAmount - stateTaxPortion;
  const taxShareOfTotalPct = totalPaid > 0 ? (taxAmount / totalPaid) * 100 : 0;

  return {
    totalPaid,
    combinedRatePct,
    preTaxPrice,
    taxAmount,
    stateTaxPortion,
    localTaxPortion,
    taxShareOfTotalPct,
  };
}

export function calculateRateFromAmounts(
  preTaxRaw: number,
  finalTotalRaw: number
): RateFromAmountsResult {
  const preTax = nonNeg(preTaxRaw);
  const finalTotal = nonNeg(finalTotalRaw);
  const taxAmount = finalTotal - preTax;
  const taxRatePct = preTax > 0 ? (taxAmount / preTax) * 100 : 0;
  const taxShareOfTotalPct = finalTotal > 0 ? (taxAmount / finalTotal) * 100 : 0;

  return {
    preTax,
    finalTotal,
    taxAmount,
    taxRatePct,
    taxShareOfTotalPct,
  };
}

export function formatMoney(value: number, currencyCode: string, locale: string): string {
  const meta = CURRENCIES.find((c) => c.code === currencyCode) ?? CURRENCIES[0];
  const safeVal = Number.isFinite(value) ? value : 0;
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: meta.code,
      minimumFractionDigits: meta.decimals,
      maximumFractionDigits: meta.decimals,
    }).format(safeVal);
  } catch {
    return `${meta.symbol}${safeVal.toFixed(meta.decimals)}`;
  }
}

export function csvCell(val: string | number): string {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val.toFixed(2) : '0.00';
  }
  const str = String(val ?? '');
  const guarded = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${guarded.replace(/"/g, '""')}"`;
}

export function buildStatesTableCsv(amount: number, currencyCode: string): string {
  const header = [
    csvCell('State Code'),
    csvCell('State'),
    csvCell('State Rate (%)'),
    csvCell('Avg Local Rate (%)'),
    csvCell('Combined Avg (%)'),
    csvCell(`Tax on ${amount.toFixed(2)} ${currencyCode}`),
    csvCell(`Total (${currencyCode})`),
  ].join(',');
  const rows = US_STATE_SALES_TAX_2026.map((s) => {
    const fwd = calculateForwardSalesTax(amount, s.stateRate, s.avgLocalRate);
    return [
      csvCell(s.code),
      csvCell(s.name),
      csvCell(s.stateRate),
      csvCell(s.avgLocalRate),
      csvCell(s.combinedAvg),
      csvCell(fwd.totalTax),
      csvCell(fwd.finalTotal),
    ].join(',');
  });
  return `\uFEFF${[header, ...rows].join('\r\n')}`;
}
