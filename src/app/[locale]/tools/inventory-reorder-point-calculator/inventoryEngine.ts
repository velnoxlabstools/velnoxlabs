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

export type SafetyMethod = 'max_avg' | 'service_level';

export const SERVICE_LEVEL_Z: Record<string, number> = {
  '90': 1.2816,
  '95': 1.6449,
  '98': 2.0537,
  '99': 2.3263,
};

export interface RopInput {
  method: SafetyMethod;
  avgDailyDemand: string | number;
  maxDailyDemand: string | number;
  minDailyDemand: string | number;
  avgLeadTime: string | number;
  maxLeadTime: string | number;
  minLeadTime: string | number;
  demandStdDev: string | number;
  leadTimeStdDev: string | number;
  serviceLevel: string;
  reorderQty: string | number;
  currentStock: string | number;
}

export interface RopResult {
  leadTimeDemand: number;
  safetyStock: number;
  reorderPoint: number;
  minStockLevel: number;
  maxStockLevel: number;
  avgInventory: number;
  daysOfSupply: number | null;
  status: 'critical' | 'reorder' | 'healthy';
  suggestedOrder: number;
}

export interface EoqInput {
  annualDemand: string | number;
  orderingCost: string | number;
  holdingCost: string | number;
  leadTimeDays: string | number;
  safetyStockUnits: string | number;
}

export interface EoqPoint {
  qty: number;
  orderingCost: number;
  holdingCost: number;
  totalCost: number;
}

export interface EoqResult {
  valid: boolean;
  eoqExact: number;
  eoqRounded: number;
  ordersPerYear: number;
  daysBetweenOrders: number;
  annualOrderingCost: number;
  annualHoldingCost: number;
  totalAnnualCost: number;
  eoqReorderLevel: number;
  curve: EoqPoint[];
}

export interface SkuStockInput {
  id: string;
  sku: string;
  onHand: string;
  dailySales: string;
  leadTime: string;
  safetyStock: string;
  reorderQty: string;
}

export interface SkuStockEvaluated {
  id: string;
  sku: string;
  onHand: number;
  dailySales: number;
  leadTime: number;
  safetyStock: number;
  reorderQty: number;
  rop: number;
  daysLeft: number | null;
  status: 'critical' | 'reorder' | 'ok';
  suggestedQty: number;
}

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

export function calculateRop(input: RopInput): RopResult {
  const avgD = parseNonNeg(input.avgDailyDemand);
  const maxD = parseNonNeg(input.maxDailyDemand);
  const minD = parseNonNeg(input.minDailyDemand);
  const avgLT = parseNonNeg(input.avgLeadTime);
  const maxLT = parseNonNeg(input.maxLeadTime);
  const minLT = parseNonNeg(input.minLeadTime);
  const sdD = parseNonNeg(input.demandStdDev);
  const sdLT = parseNonNeg(input.leadTimeStdDev);
  const z = SERVICE_LEVEL_Z[input.serviceLevel] ?? SERVICE_LEVEL_Z['95'];
  const reorderQty = parseNonNeg(input.reorderQty);
  const currentStock = parseNonNeg(input.currentStock);

  const leadTimeDemand = avgD * avgLT;

  const rawSafety =
    input.method === 'max_avg'
      ? maxD * maxLT - avgD * avgLT
      : z * Math.sqrt(avgLT * sdD * sdD + avgD * avgD * sdLT * sdLT);

  const safetyStock = Math.max(0, Math.ceil(rawSafety - 1e-12));
  const reorderPoint = Math.ceil(leadTimeDemand + safetyStock - 1e-12);
  const minStockLevel = safetyStock;
  const maxStockLevel = Math.max(
    reorderPoint,
    Math.ceil(reorderPoint + reorderQty - minD * minLT - 1e-12)
  );
  const avgInventory = safetyStock + reorderQty / 2;
  const daysOfSupply = avgD > 0 ? currentStock / avgD : null;

  let status: RopResult['status'] = 'healthy';
  if (currentStock <= safetyStock) status = 'critical';
  else if (currentStock <= reorderPoint) status = 'reorder';

  const suggestedOrder =
    status === 'healthy' ? 0 : Math.max(reorderQty, Math.ceil(maxStockLevel - currentStock));

  return {
    leadTimeDemand,
    safetyStock,
    reorderPoint,
    minStockLevel,
    maxStockLevel,
    avgInventory,
    daysOfSupply,
    status,
    suggestedOrder,
  };
}

export function calculateEoq(input: EoqInput): EoqResult {
  const D = parseNonNeg(input.annualDemand);
  const S = parseNonNeg(input.orderingCost);
  const H = parseNonNeg(input.holdingCost);
  const lt = parseNonNeg(input.leadTimeDays);
  const safety = parseNonNeg(input.safetyStockUnits);

  const valid = D > 0 && S > 0 && H > 0;
  if (!valid) {
    return {
      valid: false,
      eoqExact: 0,
      eoqRounded: 0,
      ordersPerYear: 0,
      daysBetweenOrders: 0,
      annualOrderingCost: 0,
      annualHoldingCost: 0,
      totalAnnualCost: 0,
      eoqReorderLevel: 0,
      curve: [],
    };
  }

  const eoqExact = Math.sqrt((2 * D * S) / H);
  const eoqRounded = Math.max(1, Math.round(eoqExact));
  const ordersPerYear = D / eoqExact;
  const daysBetweenOrders = 365 / ordersPerYear;
  const annualOrderingCost = (D / eoqExact) * S;
  const annualHoldingCost = (eoqExact / 2) * H;
  const totalAnnualCost = annualOrderingCost + annualHoldingCost;
  const eoqReorderLevel = Math.ceil((D / 365) * lt + safety - 1e-12);

  const curve: EoqPoint[] = [];
  const minQ = Math.max(1, eoqExact * 0.35);
  const maxQ = Math.max(minQ + 1, eoqExact * 2.2);
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const qty = minQ + ((maxQ - minQ) * i) / steps;
    const oc = (D / qty) * S;
    const hc = (qty / 2) * H;
    curve.push({ qty, orderingCost: oc, holdingCost: hc, totalCost: oc + hc });
  }

  return {
    valid: true,
    eoqExact,
    eoqRounded,
    ordersPerYear,
    daysBetweenOrders,
    annualOrderingCost,
    annualHoldingCost,
    totalAnnualCost,
    eoqReorderLevel,
    curve,
  };
}

export function evaluateSkuStock(items: SkuStockInput[]): SkuStockEvaluated[] {
  return items.map((item) => {
    const onHand = parseNonNeg(item.onHand);
    const dailySales = parseNonNeg(item.dailySales);
    const leadTime = parseNonNeg(item.leadTime);
    const safetyStock = parseNonNeg(item.safetyStock);
    const reorderQty = parseNonNeg(item.reorderQty);
    const rop = Math.ceil(dailySales * leadTime + safetyStock - 1e-12);
    const daysLeft = dailySales > 0 ? onHand / dailySales : null;

    let status: SkuStockEvaluated['status'] = 'ok';
    if (onHand <= safetyStock) status = 'critical';
    else if (onHand <= rop) status = 'reorder';

    const suggestedQty =
      status === 'ok' ? 0 : Math.max(reorderQty, Math.ceil(rop - onHand + safetyStock));

    return {
      id: item.id,
      sku: item.sku.trim() || 'SKU',
      onHand,
      dailySales,
      leadTime,
      safetyStock,
      reorderQty,
      rop,
      daysLeft,
      status,
      suggestedQty,
    };
  });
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

export function buildInventoryCsv(headers: string[], rows: Array<Array<string | number>>): string {
  return `\uFEFF${[headers, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\r\n')}\r\n`;
}
