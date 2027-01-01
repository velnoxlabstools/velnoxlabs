export interface CurrencyMeta {
  code: string;
  symbol: string;
  decimals: number;
  label: string;
  scale: number;
}

export const CURRENCIES: CurrencyMeta[] = [
  { code: 'USD', symbol: '$', decimals: 2, label: 'USD ($)', scale: 1 },
  { code: 'EUR', symbol: '€', decimals: 2, label: 'EUR (€)', scale: 1 },
  { code: 'GBP', symbol: '£', decimals: 2, label: 'GBP (£)', scale: 1 },
  { code: 'CAD', symbol: 'CA$', decimals: 2, label: 'CAD (CA$)', scale: 1 },
  { code: 'AUD', symbol: 'A$', decimals: 2, label: 'AUD (A$)', scale: 1 },
  { code: 'NZD', symbol: 'NZ$', decimals: 2, label: 'NZD (NZ$)', scale: 1 },
  { code: 'CHF', symbol: 'CHF', decimals: 2, label: 'CHF', scale: 1 },
  { code: 'INR', symbol: '₹', decimals: 2, label: 'INR (₹)', scale: 80 },
  { code: 'JPY', symbol: '¥', decimals: 0, label: 'JPY (¥)', scale: 150 },
  { code: 'KRW', symbol: '₩', decimals: 0, label: 'KRW (₩)', scale: 1300 },
  { code: 'CNY', symbol: '¥', decimals: 2, label: 'CNY (¥)', scale: 7 },
  { code: 'BRL', symbol: 'R$', decimals: 2, label: 'BRL (R$)', scale: 5 },
  { code: 'MXN', symbol: 'MX$', decimals: 2, label: 'MXN (MX$)', scale: 18 },
  { code: 'SGD', symbol: 'S$', decimals: 2, label: 'SGD (S$)', scale: 1 },
  { code: 'RUB', symbol: '₽', decimals: 2, label: 'RUB (₽)', scale: 90 },
];

export type FreqUnit = 'week' | 'month' | 'year';

export function getCurrencyMeta(code: string): CurrencyMeta {
  return CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0];
}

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

export function formatMoney(amount: number, currencyCode: string, locale: string): string {
  const meta = getCurrencyMeta(currencyCode);
  const safe = Number.isFinite(amount) ? amount : 0;
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: meta.code,
      minimumFractionDigits: meta.decimals,
      maximumFractionDigits: meta.decimals,
    }).format(safe);
  } catch {
    return `${meta.symbol}${safe.toFixed(meta.decimals)}`;
  }
}

export interface ItemUseInput {
  price: number;
  maintenanceAnnual: number;
  resaleValue: number;
  lifespanYears: number;
  usesPerPeriod: number;
  freqUnit: FreqUnit;
  targetCostPerUse: number;
}

export interface ItemUseResult {
  valid: boolean;
  netTotalCost: number;
  totalUses: number;
  costPerUse: number;
  costPerYear: number;
  costPerMonth: number;
  costPerDay: number;
  breakEvenUses: number | null;
  breakEvenMonths: number | null;
  verdict: 'ultra' | 'great' | 'moderate' | 'occasional';
}

export function calcPricePerUse(input: ItemUseInput, currencyCode: string): ItemUseResult {
  const years = Math.max(0, input.lifespanYears);
  const freqFactor = input.freqUnit === 'week' ? 52 : input.freqUnit === 'month' ? 12 : 1;
  const usesPerYear = Math.max(0, input.usesPerPeriod) * freqFactor;
  const totalUses = years * usesPerYear;
  const netTotalCost = Math.max(
    0,
    Math.max(0, input.price) +
      Math.max(0, input.maintenanceAnnual) * years -
      Math.max(0, input.resaleValue)
  );

  if (input.price <= 0 || years <= 0 || totalUses <= 0) {
    return {
      valid: false,
      netTotalCost: 0,
      totalUses: 0,
      costPerUse: 0,
      costPerYear: 0,
      costPerMonth: 0,
      costPerDay: 0,
      breakEvenUses: null,
      breakEvenMonths: null,
      verdict: 'moderate',
    };
  }

  const costPerUse = netTotalCost / totalUses;
  const costPerYear = netTotalCost / years;
  const costPerMonth = costPerYear / 12;
  const costPerDay = costPerYear / 365;

  const scale = getCurrencyMeta(currencyCode).scale;
  const normalizedCpu = costPerUse / scale;
  const verdict: ItemUseResult['verdict'] =
    normalizedCpu < 0.5
      ? 'ultra'
      : normalizedCpu < 2
        ? 'great'
        : normalizedCpu < 10
          ? 'moderate'
          : 'occasional';

  const target = Math.max(0, input.targetCostPerUse);
  const breakEvenUses = target > 0 ? Math.ceil(netTotalCost / target) : null;
  const breakEvenMonths =
    breakEvenUses && usesPerYear > 0 ? Math.ceil((breakEvenUses / usesPerYear) * 12) : null;

  return {
    valid: true,
    netTotalCost,
    totalUses,
    costPerUse,
    costPerYear,
    costPerMonth,
    costPerDay,
    breakEvenUses,
    breakEvenMonths,
    verdict,
  };
}

export function getScaledPresets(currencyCode: string) {
  const s = getCurrencyMeta(currencyCode).scale;
  const r = (n: number) => Math.round(n * s);
  return {
    quality: {
      price: r(220),
      maintenanceAnnual: r(0),
      resaleValue: r(0),
      lifespanYears: 4,
      usesPerPeriod: 4,
      freqUnit: 'week' as FreqUnit,
      targetCostPerUse: r(1) || 1,
    },
    budget: {
      price: r(75),
      maintenanceAnnual: r(0),
      resaleValue: r(0),
      lifespanYears: 1,
      usesPerPeriod: 4,
      freqUnit: 'week' as FreqUnit,
      targetCostPerUse: r(1) || 1,
    },
    laptop: {
      price: r(1200),
      maintenanceAnnual: r(40),
      resaleValue: r(250),
      lifespanYears: 5,
      usesPerPeriod: 6,
      freqUnit: 'week' as FreqUnit,
      targetCostPerUse: r(1) || 1,
    },
    coffee: {
      price: r(180),
      maintenanceAnnual: r(25),
      resaleValue: r(0),
      lifespanYears: 4,
      usesPerPeriod: 7,
      freqUnit: 'week' as FreqUnit,
      targetCostPerUse: r(1) || 1,
    },
  };
}
