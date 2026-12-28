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

export interface SingleBreakEvenInput {
  fixedCosts: string | number;
  nonCashFixed: string | number;
  pricePerUnit: string | number;
  variableCostPerUnit: string | number;
  targetProfit: string | number;
  plannedUnits: string | number;
}

export interface SingleBreakEvenResult {
  possible: boolean;
  fixedCosts: number;
  cashFixedCosts: number;
  pricePerUnit: number;
  variableCostPerUnit: number;
  contributionMargin: number;
  cmRatioPercent: number;
  breakEvenUnitsExact: number;
  breakEvenUnitsCeil: number;
  breakEvenRevenue: number;
  cashBreakEvenUnitsCeil: number;
  cashBreakEvenRevenue: number;
  targetProfitUnitsCeil: number;
  targetProfitRevenue: number;
  plannedUnits: number;
  plannedRevenue: number;
  plannedTotalCost: number;
  plannedProfit: number;
  marginOfSafetyUnits: number;
  marginOfSafetyPercent: number;
}

export interface BreakEvenChartPoint {
  units: number;
  revenue: number;
  totalCost: number;
  fixedCost: number;
  profit: number;
}

export interface MixProductInput {
  id: string;
  name: string;
  price: string;
  variableCost: string;
  mixPercent: string;
}

export interface MixProductEvaluated {
  id: string;
  name: string;
  price: number;
  variableCost: number;
  mixPercent: number;
  normalizedShare: number;
  unitCm: number;
  cmRatioPercent: number;
  weightedCm: number;
  breakEvenUnits: number;
  breakEvenRevenue: number;
}

export interface MultiProductResult {
  possible: boolean;
  totalMixPercent: number;
  mixValid: boolean;
  weightedAvgCm: number;
  weightedAvgPrice: number;
  weightedCmRatioPercent: number;
  totalBreakEvenUnitsCeil: number;
  totalBreakEvenRevenue: number;
  products: MixProductEvaluated[];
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

export function calculateSingleBreakEven(input: SingleBreakEvenInput): SingleBreakEvenResult {
  const fixedCosts = parseNonNeg(input.fixedCosts);
  const nonCashFixed = Math.min(fixedCosts, parseNonNeg(input.nonCashFixed));
  const cashFixedCosts = Math.max(0, fixedCosts - nonCashFixed);
  const pricePerUnit = parseNonNeg(input.pricePerUnit);
  const variableCostPerUnit = parseNonNeg(input.variableCostPerUnit);
  const targetProfit = parseNonNeg(input.targetProfit);
  const plannedUnits = parseNonNeg(input.plannedUnits);

  const contributionMargin = pricePerUnit - variableCostPerUnit;
  const cmRatio = pricePerUnit > 0 ? contributionMargin / pricePerUnit : 0;
  const possible = contributionMargin > 0;

  const breakEvenUnitsExact = possible ? fixedCosts / contributionMargin : 0;
  const breakEvenUnitsCeil = possible ? Math.ceil(fixedCosts / contributionMargin - 1e-12) : 0;
  const breakEvenRevenue = possible ? breakEvenUnitsExact * pricePerUnit : 0;

  const cashBreakEvenUnitsCeil = possible
    ? Math.ceil(cashFixedCosts / contributionMargin - 1e-12)
    : 0;
  const cashBreakEvenRevenue = possible ? (cashFixedCosts / contributionMargin) * pricePerUnit : 0;

  const targetProfitUnitsCeil = possible
    ? Math.ceil((fixedCosts + targetProfit) / contributionMargin - 1e-12)
    : 0;
  const targetProfitRevenue = possible
    ? ((fixedCosts + targetProfit) / contributionMargin) * pricePerUnit
    : 0;

  const plannedRevenue = plannedUnits * pricePerUnit;
  const plannedTotalCost = fixedCosts + plannedUnits * variableCostPerUnit;
  const plannedProfit = plannedRevenue - plannedTotalCost;

  const marginOfSafetyUnits = possible ? plannedUnits - breakEvenUnitsExact : 0;
  const marginOfSafetyPercent =
    possible && plannedRevenue > 0
      ? ((plannedRevenue - breakEvenRevenue) / plannedRevenue) * 100
      : 0;

  return {
    possible,
    fixedCosts,
    cashFixedCosts,
    pricePerUnit,
    variableCostPerUnit,
    contributionMargin,
    cmRatioPercent: cmRatio * 100,
    breakEvenUnitsExact,
    breakEvenUnitsCeil,
    breakEvenRevenue,
    cashBreakEvenUnitsCeil,
    cashBreakEvenRevenue,
    targetProfitUnitsCeil,
    targetProfitRevenue,
    plannedUnits,
    plannedRevenue,
    plannedTotalCost,
    plannedProfit,
    marginOfSafetyUnits,
    marginOfSafetyPercent,
  };
}

export function buildBreakEvenSeries(res: SingleBreakEvenResult, steps = 6): BreakEvenChartPoint[] {
  const maxUnits = Math.max(
    res.possible ? Math.ceil(res.breakEvenUnitsExact * 2) : 0,
    Math.ceil(res.plannedUnits * 1.25),
    10
  );
  const points: BreakEvenChartPoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const units = Math.round((maxUnits * i) / steps);
    const revenue = units * res.pricePerUnit;
    const totalCost = res.fixedCosts + units * res.variableCostPerUnit;
    points.push({
      units,
      revenue,
      totalCost,
      fixedCost: res.fixedCosts,
      profit: revenue - totalCost,
    });
  }
  return points;
}

export function calculateMultiProductBreakEven(
  fixedCostsRaw: string | number,
  items: MixProductInput[]
): MultiProductResult {
  const fixedCosts = parseNonNeg(fixedCostsRaw);
  const parsed = items.map((item) => {
    const price = parseNonNeg(item.price);
    const variableCost = parseNonNeg(item.variableCost);
    const mixPercent = parseNonNeg(item.mixPercent);
    return {
      id: item.id,
      name: item.name.trim() || 'Product',
      price,
      variableCost,
      mixPercent,
      unitCm: price - variableCost,
      cmRatioPercent: price > 0 ? ((price - variableCost) / price) * 100 : 0,
    };
  });

  const totalMixPercent = parsed.reduce((acc, p) => acc + p.mixPercent, 0);
  const mixValid = Math.abs(totalMixPercent - 100) < 0.01;
  const denom = totalMixPercent > 0 ? totalMixPercent : 0;

  let weightedAvgCm = 0;
  let weightedAvgPrice = 0;

  const temp = parsed.map((p) => {
    const share = denom > 0 ? p.mixPercent / denom : 0;
    const wCm = p.unitCm * share;
    weightedAvgCm += wCm;
    weightedAvgPrice += p.price * share;
    return { ...p, normalizedShare: share, weightedCm: wCm };
  });

  const possible = denom > 0 && weightedAvgCm > 0;
  const totalBreakEvenUnitsExact = possible ? fixedCosts / weightedAvgCm : 0;
  const totalBreakEvenUnitsCeil = possible ? Math.ceil(fixedCosts / weightedAvgCm - 1e-12) : 0;
  const totalBreakEvenRevenue = possible ? totalBreakEvenUnitsExact * weightedAvgPrice : 0;

  const products: MixProductEvaluated[] = temp.map((p) => {
    const beUnits = possible ? Math.ceil(totalBreakEvenUnitsExact * p.normalizedShare - 1e-12) : 0;
    return {
      id: p.id,
      name: p.name,
      price: p.price,
      variableCost: p.variableCost,
      mixPercent: p.mixPercent,
      normalizedShare: p.normalizedShare,
      unitCm: p.unitCm,
      cmRatioPercent: p.cmRatioPercent,
      weightedCm: p.weightedCm,
      breakEvenUnits: beUnits,
      breakEvenRevenue: possible ? totalBreakEvenUnitsExact * p.normalizedShare * p.price : 0,
    };
  });

  return {
    possible,
    totalMixPercent,
    mixValid,
    weightedAvgCm,
    weightedAvgPrice,
    weightedCmRatioPercent: weightedAvgPrice > 0 ? (weightedAvgCm / weightedAvgPrice) * 100 : 0,
    totalBreakEvenUnitsCeil,
    totalBreakEvenRevenue,
    products,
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

export function buildBreakEvenCsv(headers: string[], rows: Array<Array<string | number>>): string {
  return `\uFEFF${[headers, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\r\n')}\r\n`;
}
