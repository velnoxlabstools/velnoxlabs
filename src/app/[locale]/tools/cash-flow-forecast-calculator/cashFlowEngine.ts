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

export type ForecastMode = 'monthly' | 'weekly';
export type ScenarioId = 'agency' | 'ecommerce' | 'saas' | 'retail';

export interface ScenarioPreset {
  id: ScenarioId;
  openingCash: string;
  startingInflow: string;
  growthPct: string;
  fixedOut: string;
  variablePct: string;
  otherOut: string;
}

export const SCENARIO_PRESETS: ScenarioPreset[] = [
  {
    id: 'agency',
    openingCash: '25000',
    startingInflow: '18000',
    growthPct: '3',
    fixedOut: '11000',
    variablePct: '15',
    otherOut: '2200',
  },
  {
    id: 'ecommerce',
    openingCash: '15000',
    startingInflow: '24000',
    growthPct: '5',
    fixedOut: '5500',
    variablePct: '58',
    otherOut: '2000',
  },
  {
    id: 'saas',
    openingCash: '60000',
    startingInflow: '14000',
    growthPct: '8',
    fixedOut: '18000',
    variablePct: '18',
    otherOut: '1500',
  },
  {
    id: 'retail',
    openingCash: '20000',
    startingInflow: '30000',
    growthPct: '2',
    fixedOut: '9500',
    variablePct: '52',
    otherOut: '3000',
  },
];

export interface ForecastPeriodInput {
  id: string;
  label: string;
  inflow: string;
  fixedOut: string;
  variableOut: string;
  otherOut: string;
}

export interface ForecastPeriodResult {
  id: string;
  label: string;
  opening: number;
  inflow: number;
  fixedOut: number;
  variableOut: number;
  otherOut: number;
  totalOut: number;
  netCash: number;
  ending: number;
}

export interface ForecastSummary {
  rows: ForecastPeriodResult[];
  openingCash: number;
  endingCash: number;
  totalInflows: number;
  totalOutflows: number;
  netCashFlow: number;
  avgNetPerPeriod: number;
  lowestBalance: number;
  lowestPeriodLabel: string;
  highestBalance: number;
  deficitCount: number;
  firstDeficitLabel: string | null;
  estimatedRunwayPeriods: number | null;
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

export function formatCompactMoney(value: number, currencyCode: string, locale = 'en'): string {
  const meta = getCurrencyMeta(currencyCode);
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: meta.code,
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(Number.isFinite(value) ? value : 0);
  } catch {
    return `${meta.symbol}${Math.round(value)}`;
  }
}

function parseNonNeg(raw: string | number): number {
  const n = typeof raw === 'number' ? raw : Number(String(raw ?? '').trim());
  if (!Number.isFinite(n) || n < 0) return 0;
  return n;
}

function parseSigned(raw: string | number): number {
  const n = typeof raw === 'number' ? raw : Number(String(raw ?? '').trim());
  if (!Number.isFinite(n)) return 0;
  return n;
}

export function buildPeriodLabels(mode: ForecastMode, weekPrefix = 'W', locale = 'en'): string[] {
  if (mode === 'weekly') {
    return Array.from({ length: 13 }, (_, i) => `${weekPrefix}${i + 1}`);
  }
  const now = new Date();
  const labels: string[] = [];
  for (let i = 0; i < 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    try {
      labels.push(new Intl.DateTimeFormat(locale, { month: 'short', year: '2-digit' }).format(d));
    } catch {
      labels.push(`M${i + 1}`);
    }
  }
  return labels;
}

export function generateBaselinePeriods(opts: {
  mode: ForecastMode;
  startingInflow: string | number;
  growthPct: string | number;
  fixedOut: string | number;
  variablePct: string | number;
  otherOut: string | number;
  weekPrefix?: string;
  locale?: string;
}): ForecastPeriodInput[] {
  const labels = buildPeriodLabels(opts.mode, opts.weekPrefix ?? 'W', opts.locale ?? 'en');
  const scale = opts.mode === 'weekly' ? 1 / 4.333 : 1;
  const startIn = parseNonNeg(opts.startingInflow) * scale;
  const growth = Math.max(-50, Math.min(200, parseSigned(opts.growthPct))) / 100;
  const periodGrowth = opts.mode === 'weekly' ? Math.pow(1 + growth, 1 / 4.333) - 1 : growth;
  const fixed = parseNonNeg(opts.fixedOut) * scale;
  const varPct = Math.max(0, Math.min(200, parseNonNeg(opts.variablePct))) / 100;
  const other = parseNonNeg(opts.otherOut) * scale;

  return labels.map((label, idx) => {
    const inflow = Math.round(startIn * Math.pow(1 + periodGrowth, idx));
    const varOut = Math.round(inflow * varPct);
    return {
      id: `${opts.mode}-${idx + 1}`,
      label,
      inflow: String(inflow),
      fixedOut: String(Math.round(fixed)),
      variableOut: String(varOut),
      otherOut: String(Math.round(other)),
    };
  });
}

export function calculateCashFlow(
  openingCashRaw: string | number,
  periods: ForecastPeriodInput[]
): ForecastSummary {
  const openingCash = parseSigned(openingCashRaw);
  let running = openingCash;
  let totalInflows = 0;
  let totalOutflows = 0;
  let lowestBalance = openingCash;
  let lowestPeriodLabel = periods[0]?.label ?? '—';
  let highestBalance = openingCash;
  let deficitCount = 0;
  let firstDeficitLabel: string | null = null;

  const rows: ForecastPeriodResult[] = periods.map((p, idx) => {
    const opening = running;
    const inflow = parseNonNeg(p.inflow);
    const fixedOut = parseNonNeg(p.fixedOut);
    const variableOut = parseNonNeg(p.variableOut);
    const otherOut = parseNonNeg(p.otherOut);
    const totalOut = fixedOut + variableOut + otherOut;
    const netCash = inflow - totalOut;
    const ending = opening + netCash;

    running = ending;
    totalInflows += inflow;
    totalOutflows += totalOut;

    if (ending < lowestBalance || (idx === 0 && ending <= openingCash)) {
      lowestBalance = ending;
      lowestPeriodLabel = p.label;
    }
    if (ending > highestBalance) highestBalance = ending;
    if (ending < 0) {
      deficitCount += 1;
      if (firstDeficitLabel === null) firstDeficitLabel = p.label;
    }

    return {
      id: p.id,
      label: p.label,
      opening,
      inflow,
      fixedOut,
      variableOut,
      otherOut,
      totalOut,
      netCash,
      ending,
    };
  });

  const netCashFlow = totalInflows - totalOutflows;
  const avgNetPerPeriod = rows.length > 0 ? netCashFlow / rows.length : 0;
  const estimatedRunwayPeriods =
    avgNetPerPeriod < -0.01 ? Math.max(0, openingCash / Math.abs(avgNetPerPeriod)) : null;

  return {
    rows,
    openingCash,
    endingCash: running,
    totalInflows,
    totalOutflows,
    netCashFlow,
    avgNetPerPeriod,
    lowestBalance,
    lowestPeriodLabel,
    highestBalance,
    deficitCount,
    firstDeficitLabel,
    estimatedRunwayPeriods,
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

export function buildCashFlowCsv(headers: string[], rows: Array<Array<string | number>>): string {
  return `\uFEFF${[headers, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\r\n')}\r\n`;
}
