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

export type BillingCycle = 'weekly' | 'monthly' | 'quarterly' | 'yearly';
export type SubCategory =
  'streaming' | 'software' | 'fitness' | 'cloud' | 'news' | 'shopping' | 'other';

export interface SubscriptionItem {
  id: string;
  name: string;
  category: SubCategory;
  cost: number;
  cycle: BillingCycle;
  active: boolean;
}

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

export function toMonthly(cost: number, cycle: BillingCycle): number {
  const safe = Math.max(0, cost);
  if (cycle === 'weekly') return (safe * 52) / 12;
  if (cycle === 'quarterly') return safe / 3;
  if (cycle === 'yearly') return safe / 12;
  return safe;
}

export function summarizeSubscriptions(items: SubscriptionItem[]) {
  let monthlyTotal = 0;
  let pausedMonthlySavings = 0;
  const byCategory: Partial<Record<SubCategory, number>> = {};
  let topItem: { name: string; monthly: number } | null = null;
  let activeCount = 0;

  for (const item of items) {
    const m = toMonthly(item.cost, item.cycle);
    if (!item.active) {
      pausedMonthlySavings += m;
      continue;
    }
    if (m <= 0) continue;
    activeCount += 1;
    monthlyTotal += m;
    byCategory[item.category] = (byCategory[item.category] ?? 0) + m;
    if (!topItem || m > topItem.monthly) {
      topItem = { name: item.name, monthly: m };
    }
  }

  const categoryRows = (Object.entries(byCategory) as Array<[SubCategory, number]>)
    .sort((a, b) => b[1] - a[1])
    .map(([category, monthly]) => ({
      category,
      monthly,
      annual: monthly * 12,
      pct: monthlyTotal > 0 ? (monthly / monthlyTotal) * 100 : 0,
    }));

  return {
    activeCount,
    monthlyTotal,
    annualTotal: monthlyTotal * 12,
    fiveYearTotal: monthlyTotal * 60,
    dailyTotal: (monthlyTotal * 12) / 365,
    pausedAnnualSavings: pausedMonthlySavings * 12,
    topItem,
    categoryRows,
  };
}

export function getScaledExampleSubs(currencyCode: string): SubscriptionItem[] {
  const s = getCurrencyMeta(currencyCode).scale;
  const r = (n: number) => (s === 1 ? Math.round(n * 100) / 100 : Math.round(n * s));
  return [
    {
      id: 's-1',
      name: 'Video Streaming',
      category: 'streaming',
      cost: r(15.99),
      cycle: 'monthly',
      active: true,
    },
    {
      id: 's-2',
      name: 'Music Plan',
      category: 'streaming',
      cost: r(10.99),
      cycle: 'monthly',
      active: true,
    },
    {
      id: 's-3',
      name: 'Cloud Storage',
      category: 'cloud',
      cost: r(99.0),
      cycle: 'yearly',
      active: true,
    },
    {
      id: 's-4',
      name: 'Gym Membership',
      category: 'fitness',
      cost: r(39.0),
      cycle: 'monthly',
      active: true,
    },
    {
      id: 's-5',
      name: 'Productivity Suite',
      category: 'software',
      cost: r(12.0),
      cycle: 'monthly',
      active: true,
    },
    {
      id: 's-6',
      name: 'News Digest',
      category: 'news',
      cost: r(29.0),
      cycle: 'quarterly',
      active: false,
    },
  ];
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return /[",]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function buildSubsCsv(
  items: SubscriptionItem[],
  headers: {
    name: string;
    category: string;
    cost: string;
    cycle: string;
    monthly: string;
    annual: string;
    status: string;
  }
): string {
  const lines = [
    [
      headers.name,
      headers.category,
      headers.cost,
      headers.cycle,
      headers.monthly,
      headers.annual,
      headers.status,
    ]
      .map(escapeCsvCell)
      .join(','),
  ];
  for (const i of items) {
    const m = toMonthly(i.cost, i.cycle);
    lines.push(
      [
        i.name,
        i.category,
        i.cost.toFixed(2),
        i.cycle,
        m.toFixed(2),
        (m * 12).toFixed(2),
        i.active ? 'Active' : 'Paused',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return `\uFEFF${lines.join('\r\n')}`;
}
