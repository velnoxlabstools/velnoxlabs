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

export type AdChannelPresetId = 'meta' | 'google' | 'tiktok' | 'dropship';

export interface AdChannelPreset {
  id: AdChannelPresetId;
  adSpend: string;
  revenue: string;
  totalStoreRevenue: string;
  marginPct: string;
  orders: string;
}

export const AD_PRESETS: AdChannelPreset[] = [
  {
    id: 'meta',
    adSpend: '2500',
    revenue: '8500',
    totalStoreRevenue: '12000',
    marginPct: '50',
    orders: '140',
  },
  {
    id: 'google',
    adSpend: '3000',
    revenue: '12600',
    totalStoreRevenue: '16500',
    marginPct: '45',
    orders: '180',
  },
  {
    id: 'tiktok',
    adSpend: '1800',
    revenue: '5400',
    totalStoreRevenue: '8200',
    marginPct: '52',
    orders: '120',
  },
  {
    id: 'dropship',
    adSpend: '1500',
    revenue: '4200',
    totalStoreRevenue: '4500',
    marginPct: '35',
    orders: '95',
  },
];

export interface DirectRoasInput {
  adSpend: string | number;
  revenue: string | number;
  totalStoreRevenue: string | number;
  marginPct: string | number;
  orders: string | number;
}

export interface DirectRoasResult {
  adSpend: number;
  revenue: number;
  totalStoreRevenue: number;
  marginPct: number;
  orders: number;
  roas: number | null;
  roasPct: number | null;
  acosPct: number | null;
  mer: number | null;
  grossProfit: number;
  netProfit: number;
  poas: number | null;
  roiPct: number | null;
  breakEvenRoas: number | null;
  maxAdSpend: number;
  cpa: number | null;
  aov: number | null;
  status: 'profit' | 'breakeven' | 'loss' | 'none';
}

export interface FunnelInput {
  budget: string | number;
  cpm: string | number;
  ctrPct: string | number;
  cvrPct: string | number;
  aov: string | number;
  marginPct: string | number;
}

export interface FunnelResult {
  budget: number;
  cpm: number;
  ctrPct: number;
  cvrPct: number;
  aov: number;
  marginPct: number;
  impressions: number;
  clicks: number;
  cpc: number | null;
  orders: number;
  cpa: number | null;
  revenue: number;
  grossProfit: number;
  netProfit: number;
  roas: number | null;
  poas: number | null;
  breakEvenRoas: number | null;
  roasIfCvrUp: number | null;
}

export interface CampaignRowInput {
  id: string;
  name: string;
  spend: string;
  revenue: string;
  orders: string;
  marginPct: string;
}

export interface CampaignRowEvaluated {
  id: string;
  name: string;
  spend: number;
  revenue: number;
  orders: number;
  marginPct: number;
  grossProfit: number;
  netProfit: number;
  roas: number | null;
  poas: number | null;
  cpa: number | null;
  breakEvenRoas: number | null;
}

export interface CampaignCompareSummary {
  rows: CampaignRowEvaluated[];
  totalSpend: number;
  totalRevenue: number;
  totalOrders: number;
  totalGrossProfit: number;
  totalNetProfit: number;
  blendedRoas: number | null;
  blendedPoas: number | null;
  blendedCpa: number | null;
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

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function calculateDirectRoas(input: DirectRoasInput): DirectRoasResult {
  const adSpend = parseNonNeg(input.adSpend);
  const revenue = parseNonNeg(input.revenue);
  const totalStoreRevenue = parseNonNeg(input.totalStoreRevenue);
  const marginPct = clamp(parseNonNeg(input.marginPct), 0, 100);
  const orders = parseNonNeg(input.orders);

  const roas = adSpend > 0 ? revenue / adSpend : null;
  const roasPct = roas !== null ? roas * 100 : null;
  const acosPct = revenue > 0 ? (adSpend / revenue) * 100 : null;
  const mer = adSpend > 0 && totalStoreRevenue > 0 ? totalStoreRevenue / adSpend : null;

  const grossProfit = revenue * (marginPct / 100);
  const netProfit = grossProfit - adSpend;
  const poas = adSpend > 0 ? grossProfit / adSpend : null;
  const roiPct = adSpend > 0 ? (netProfit / adSpend) * 100 : null;
  const breakEvenRoas = marginPct > 0 ? 100 / marginPct : null;
  const maxAdSpend = grossProfit;

  const cpa = orders > 0 ? adSpend / orders : null;
  const aov = orders > 0 ? revenue / orders : null;

  let status: DirectRoasResult['status'] = 'none';
  if (adSpend > 0) {
    if (netProfit > 0.01) status = 'profit';
    else if (netProfit < -0.01) status = 'loss';
    else status = 'breakeven';
  }

  return {
    adSpend,
    revenue,
    totalStoreRevenue,
    marginPct,
    orders,
    roas,
    roasPct,
    acosPct,
    mer,
    grossProfit,
    netProfit,
    poas,
    roiPct,
    breakEvenRoas,
    maxAdSpend,
    cpa,
    aov,
    status,
  };
}

export function calculateFunnel(input: FunnelInput): FunnelResult {
  const budget = parseNonNeg(input.budget);
  const cpm = parseNonNeg(input.cpm);
  const ctrPct = clamp(parseNonNeg(input.ctrPct), 0, 100);
  const cvrPct = clamp(parseNonNeg(input.cvrPct), 0, 100);
  const aov = parseNonNeg(input.aov);
  const marginPct = clamp(parseNonNeg(input.marginPct), 0, 100);

  const impressions = cpm > 0 ? (budget / cpm) * 1000 : 0;
  const clicks = impressions * (ctrPct / 100);
  const cpc = clicks > 0 ? budget / clicks : null;
  const orders = clicks * (cvrPct / 100);
  const cpa = orders > 0 ? budget / orders : null;
  const revenue = orders * aov;
  const grossProfit = revenue * (marginPct / 100);
  const netProfit = grossProfit - budget;
  const roas = budget > 0 ? revenue / budget : null;
  const poas = budget > 0 ? grossProfit / budget : null;
  const breakEvenRoas = marginPct > 0 ? 100 / marginPct : null;

  const cvrUp = clamp(cvrPct + 0.5, 0, 100);
  const revUp = clicks * (cvrUp / 100) * aov;
  const roasIfCvrUp = budget > 0 ? revUp / budget : null;

  return {
    budget,
    cpm,
    ctrPct,
    cvrPct,
    aov,
    marginPct,
    impressions,
    clicks,
    cpc,
    orders,
    cpa,
    revenue,
    grossProfit,
    netProfit,
    roas,
    poas,
    breakEvenRoas,
    roasIfCvrUp,
  };
}

export function evaluateCampaigns(items: CampaignRowInput[]): CampaignCompareSummary {
  let totalSpend = 0;
  let totalRevenue = 0;
  let totalOrders = 0;
  let totalGrossProfit = 0;

  const rows: CampaignRowEvaluated[] = items.map((item) => {
    const spend = parseNonNeg(item.spend);
    const revenue = parseNonNeg(item.revenue);
    const orders = parseNonNeg(item.orders);
    const marginPct = clamp(parseNonNeg(item.marginPct), 0, 100);
    const grossProfit = revenue * (marginPct / 100);
    const netProfit = grossProfit - spend;

    totalSpend += spend;
    totalRevenue += revenue;
    totalOrders += orders;
    totalGrossProfit += grossProfit;

    return {
      id: item.id,
      name: item.name.trim() || 'Campaign',
      spend,
      revenue,
      orders,
      marginPct,
      grossProfit,
      netProfit,
      roas: spend > 0 ? revenue / spend : null,
      poas: spend > 0 ? grossProfit / spend : null,
      cpa: orders > 0 ? spend / orders : null,
      breakEvenRoas: marginPct > 0 ? 100 / marginPct : null,
    };
  });

  const totalNetProfit = totalGrossProfit - totalSpend;
  return {
    rows,
    totalSpend,
    totalRevenue,
    totalOrders,
    totalGrossProfit,
    totalNetProfit,
    blendedRoas: totalSpend > 0 ? totalRevenue / totalSpend : null,
    blendedPoas: totalSpend > 0 ? totalGrossProfit / totalSpend : null,
    blendedCpa: totalOrders > 0 ? totalSpend / totalOrders : null,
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

export function buildRoasCsv(headers: string[], rows: Array<Array<string | number>>): string {
  return `\uFEFF${[headers, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\r\n')}\r\n`;
}
