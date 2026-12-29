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

export type ExpenseBucket = 'needs' | 'wants' | 'savings';
export type BudgetPresetId = 'balanced' | 'student' | 'family' | 'saver';

export interface BudgetLineItem {
  id: string;
  label: string;
  amount: number;
  bucket?: ExpenseBucket;
}

export interface BudgetSummary {
  totalIncome: number;
  needsTotal: number;
  wantsTotal: number;
  savingsTotal: number;
  totalExpensesAndSavings: number;
  unallocated: number; // income - (needs + wants + savings)
  totalSpending: number; // needs + wants
  needsPct: number;
  wantsPct: number;
  savingsPct: number;
  savingsRateEffectivePct: number; // (savings + max(0, unallocated)) / income
  monthsToGoal: number | null;
  goalRemaining: number;
  recommendedNeeds: number;
  recommendedWants: number;
  recommendedSavings: number;
  needsVariance: number;
  wantsVariance: number;
  savingsVariance: number;
}

export interface BudgetPresetData {
  id: BudgetPresetId;
  targetNeeds: number;
  targetWants: number;
  targetSavings: number;
  goalTarget: number;
  goalCurrent: number;
  incomes: Array<{ key: string; amount: number }>;
  expenses: Array<{ key: string; amount: number; bucket: ExpenseBucket }>;
}

export const BUDGET_PRESETS: Record<BudgetPresetId, BudgetPresetData> = {
  balanced: {
    id: 'balanced',
    targetNeeds: 50,
    targetWants: 30,
    targetSavings: 20,
    goalTarget: 15000,
    goalCurrent: 3500,
    incomes: [
      { key: 'catSalary', amount: 4200 },
      { key: 'catSideIncome', amount: 400 },
    ],
    expenses: [
      { key: 'catHousing', amount: 1450, bucket: 'needs' },
      { key: 'catUtilities', amount: 210, bucket: 'needs' },
      { key: 'catGroceries', amount: 420, bucket: 'needs' },
      { key: 'catTransport', amount: 220, bucket: 'needs' },
      { key: 'catDining', amount: 280, bucket: 'wants' },
      { key: 'catSubscriptions', amount: 110, bucket: 'wants' },
      { key: 'catShopping', amount: 300, bucket: 'wants' },
      { key: 'catEmergency', amount: 520, bucket: 'savings' },
      { key: 'catInvestments', amount: 400, bucket: 'savings' },
    ],
  },
  student: {
    id: 'student',
    targetNeeds: 60,
    targetWants: 25,
    targetSavings: 15,
    goalTarget: 3000,
    goalCurrent: 600,
    incomes: [
      { key: 'catSalary', amount: 1400 },
      { key: 'catSideIncome', amount: 300 },
    ],
    expenses: [
      { key: 'catHousing', amount: 650, bucket: 'needs' },
      { key: 'catGroceries', amount: 260, bucket: 'needs' },
      { key: 'catTransport', amount: 90, bucket: 'needs' },
      { key: 'catDining', amount: 150, bucket: 'wants' },
      { key: 'catSubscriptions', amount: 45, bucket: 'wants' },
      { key: 'catEmergency', amount: 250, bucket: 'savings' },
    ],
  },
  family: {
    id: 'family',
    targetNeeds: 55,
    targetWants: 25,
    targetSavings: 20,
    goalTarget: 30000,
    goalCurrent: 9500,
    incomes: [
      { key: 'catSalary', amount: 6800 },
      { key: 'catOtherIncome', amount: 600 },
    ],
    expenses: [
      { key: 'catHousing', amount: 2200, bucket: 'needs' },
      { key: 'catUtilities', amount: 380, bucket: 'needs' },
      { key: 'catGroceries', amount: 850, bucket: 'needs' },
      { key: 'catTransport', amount: 460, bucket: 'needs' },
      { key: 'catHealthcare', amount: 260, bucket: 'needs' },
      { key: 'catDining', amount: 450, bucket: 'wants' },
      { key: 'catShopping', amount: 520, bucket: 'wants' },
      { key: 'catSubscriptions', amount: 140, bucket: 'wants' },
      { key: 'catEmergency', amount: 800, bucket: 'savings' },
      { key: 'catInvestments', amount: 700, bucket: 'savings' },
    ],
  },
  saver: {
    id: 'saver',
    targetNeeds: 45,
    targetWants: 20,
    targetSavings: 35,
    goalTarget: 25000,
    goalCurrent: 7000,
    incomes: [
      { key: 'catSalary', amount: 5000 },
      { key: 'catSideIncome', amount: 500 },
    ],
    expenses: [
      { key: 'catHousing', amount: 1450, bucket: 'needs' },
      { key: 'catUtilities', amount: 190, bucket: 'needs' },
      { key: 'catGroceries', amount: 420, bucket: 'needs' },
      { key: 'catTransport', amount: 240, bucket: 'needs' },
      { key: 'catDining', amount: 220, bucket: 'wants' },
      { key: 'catShopping', amount: 200, bucket: 'wants' },
      { key: 'catEmergency', amount: 900, bucket: 'savings' },
      { key: 'catInvestments', amount: 1050, bucket: 'savings' },
    ],
  },
};

function nonNeg(v: number): number {
  return Number.isFinite(v) && v > 0 ? v : 0;
}

export function calculateBudgetSummary(
  incomes: BudgetLineItem[],
  expenses: BudgetLineItem[],
  targets: { needsPct: number; wantsPct: number; savingsPct: number },
  goal: { targetAmount: number; currentAmount: number }
): BudgetSummary {
  const totalIncome = incomes.reduce((sum, item) => sum + nonNeg(item.amount), 0);

  let needsTotal = 0;
  let wantsTotal = 0;
  let savingsTotal = 0;
  for (const item of expenses) {
    const val = nonNeg(item.amount);
    if (item.bucket === 'wants') wantsTotal += val;
    else if (item.bucket === 'savings') savingsTotal += val;
    else needsTotal += val;
  }

  const totalSpending = needsTotal + wantsTotal;
  const totalExpensesAndSavings = totalSpending + savingsTotal;
  const unallocated = totalIncome - totalExpensesAndSavings;

  const pct = (part: number) => (totalIncome > 0 ? (part / totalIncome) * 100 : 0);
  const needsPct = pct(needsTotal);
  const wantsPct = pct(wantsTotal);
  const savingsPct = pct(savingsTotal);
  const monthlySavingPower = savingsTotal + Math.max(0, unallocated);
  const savingsRateEffectivePct = pct(monthlySavingPower);

  const recommendedNeeds = totalIncome * (nonNeg(targets.needsPct) / 100);
  const recommendedWants = totalIncome * (nonNeg(targets.wantsPct) / 100);
  const recommendedSavings = totalIncome * (nonNeg(targets.savingsPct) / 100);

  const goalRemaining = Math.max(0, nonNeg(goal.targetAmount) - nonNeg(goal.currentAmount));
  const monthsToGoal =
    goalRemaining <= 0
      ? 0
      : monthlySavingPower > 0
        ? Math.ceil(goalRemaining / monthlySavingPower)
        : null;

  return {
    totalIncome,
    needsTotal,
    wantsTotal,
    savingsTotal,
    totalExpensesAndSavings,
    unallocated,
    totalSpending,
    needsPct,
    wantsPct,
    savingsPct,
    savingsRateEffectivePct,
    monthsToGoal,
    goalRemaining,
    recommendedNeeds,
    recommendedWants,
    recommendedSavings,
    needsVariance: needsTotal - recommendedNeeds,
    wantsVariance: wantsTotal - recommendedWants,
    savingsVariance: savingsTotal - recommendedSavings,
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

export function buildBudgetCsv(
  incomes: BudgetLineItem[],
  expenses: BudgetLineItem[],
  summary: BudgetSummary,
  currencyCode: string
): string {
  const lines: string[] = [
    [
      csvCell('Type'),
      csvCell('Category'),
      csvCell('Bucket'),
      csvCell(`Monthly (${currencyCode})`),
      csvCell(`Annual (${currencyCode})`),
    ].join(','),
    ...incomes.map((i) =>
      [
        csvCell('Income'),
        csvCell(i.label),
        csvCell('income'),
        csvCell(nonNeg(i.amount)),
        csvCell(nonNeg(i.amount) * 12),
      ].join(',')
    ),
    ...expenses.map((e) =>
      [
        csvCell('Expense/Savings'),
        csvCell(e.label),
        csvCell(e.bucket ?? 'needs'),
        csvCell(nonNeg(e.amount)),
        csvCell(nonNeg(e.amount) * 12),
      ].join(',')
    ),
    '',
    [
      csvCell('Summary'),
      csvCell('Total Income'),
      csvCell(''),
      csvCell(summary.totalIncome),
      csvCell(summary.totalIncome * 12),
    ].join(','),
    [
      csvCell('Summary'),
      csvCell('Needs Total'),
      csvCell('needs'),
      csvCell(summary.needsTotal),
      csvCell(summary.needsTotal * 12),
    ].join(','),
    [
      csvCell('Summary'),
      csvCell('Wants Total'),
      csvCell('wants'),
      csvCell(summary.wantsTotal),
      csvCell(summary.wantsTotal * 12),
    ].join(','),
    [
      csvCell('Summary'),
      csvCell('Savings & Debt Payoff'),
      csvCell('savings'),
      csvCell(summary.savingsTotal),
      csvCell(summary.savingsTotal * 12),
    ].join(','),
    [
      csvCell('Summary'),
      csvCell('Unallocated / Remaining'),
      csvCell(''),
      csvCell(summary.unallocated),
      csvCell(summary.unallocated * 12),
    ].join(','),
  ];
  return `\uFEFF${lines.join('\r\n')}`;
}
