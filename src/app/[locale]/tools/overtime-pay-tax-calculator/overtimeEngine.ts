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

export type TaxPresetId = 'us' | 'uk' | 'ca_on' | 'custom';
export type PayPeriodId = 'weekly' | 'biweekly' | 'semimonthly' | 'monthly';
export type UsFilingStatus = 'single' | 'married' | 'hoh';

export function getDefaultTaxPresetForLocale(locale: string): TaxPresetId {
  return locale === 'en' ? 'us' : 'custom';
}

export const PERIOD_PER_YEAR: Record<PayPeriodId, number> = {
  weekly: 52,
  biweekly: 26,
  semimonthly: 24,
  monthly: 12,
};

export interface OvertimeInput {
  hourlyRate: number;
  regularHoursPerWeek: number;
  ot1HoursPerWeek: number;
  ot1Multiplier: number;
  ot2HoursPerWeek: number;
  ot2Multiplier: number;
  customHoursPerWeek: number;
  customMultiplier: number;
  payPeriod: PayPeriodId;
  weeksPerYear: number;
  preTaxDeductionPerPeriod: number;
  postTaxDeductionPerPeriod: number;
  taxPreset: TaxPresetId;
  usFilingStatus: UsFilingStatus;
  usStateRatePct: number;
  customIncomeTaxPct: number;
  customPayrollTaxPct: number;
}

export interface AnnualTaxBreakdown {
  annualGross: number;
  annualPreTaxDeductions: number;
  annualIncomeTax: number;
  annualStateOrProvincialTax: number;
  annualPayrollTax: number;
  annualTotalTax: number;
  effectiveTaxRatePct: number;
  marginalIncomeRatePct: number;
}

export interface PaycheckResult {
  weeksPerPeriod: number;
  periodsPerYear: number;
  // Gross breakdown (per selected pay period)
  regularHoursPeriod: number;
  ot1HoursPeriod: number;
  ot2HoursPeriod: number;
  customHoursPeriod: number;
  totalHoursPeriod: number;
  regularGrossPeriod: number;
  ot1GrossPeriod: number;
  ot2GrossPeriod: number;
  customGrossPeriod: number;
  totalOtGrossPeriod: number;
  totalGrossPeriod: number;
  // Taxes & deductions (per selected pay period)
  preTaxDeductionPeriod: number;
  incomeTaxPeriod: number;
  stateOrProvincialTaxPeriod: number;
  payrollTaxPeriod: number;
  totalTaxPeriod: number;
  postTaxDeductionPeriod: number;
  netPayPeriod: number;
  // Rates
  effectiveTaxRatePct: number;
  marginalIncomeRatePct: number;
  netHourlyRate: number;
  grossHourlyBlended: number;
  // Overtime marginal impact (comparison vs 0 OT hours)
  baseOnlyGrossPeriod: number;
  baseOnlyTaxPeriod: number;
  baseOnlyNetPeriod: number;
  extraOtTaxPeriod: number;
  extraOtNetPeriod: number;
  otHoursTotalPeriod: number;
  otEffectiveTaxPct: number | null;
  otNetHourlyRate: number | null;
  // Annualized equivalents
  annualGross: number;
  annualTotalTax: number;
  annualPreTaxDeductions: number;
  annualPostTaxDeductions: number;
  annualNetPay: number;
  taxBreakdown: AnnualTaxBreakdown;
}

export interface Bracket {
  upTo: number;
  rate: number;
}

// 2026 IRS Federal Income Tax Brackets (inflation-adjusted statutory thresholds)
const US_2026_STD_DEDUCTION: Record<UsFilingStatus, number> = {
  single: 16100,
  married: 32200,
  hoh: 24150,
};

const US_2026_BRACKETS: Record<UsFilingStatus, Bracket[]> = {
  single: [
    { upTo: 12400, rate: 0.1 },
    { upTo: 50400, rate: 0.12 },
    { upTo: 105700, rate: 0.22 },
    { upTo: 201775, rate: 0.24 },
    { upTo: 256225, rate: 0.32 },
    { upTo: 640600, rate: 0.35 },
    { upTo: Infinity, rate: 0.37 },
  ],
  married: [
    { upTo: 24800, rate: 0.1 },
    { upTo: 100800, rate: 0.12 },
    { upTo: 211400, rate: 0.22 },
    { upTo: 403550, rate: 0.24 },
    { upTo: 512450, rate: 0.32 },
    { upTo: 768700, rate: 0.35 },
    { upTo: Infinity, rate: 0.37 },
  ],
  hoh: [
    { upTo: 17700, rate: 0.1 },
    { upTo: 67450, rate: 0.12 },
    { upTo: 105700, rate: 0.22 },
    { upTo: 201775, rate: 0.24 },
    { upTo: 256200, rate: 0.32 },
    { upTo: 640600, rate: 0.35 },
    { upTo: Infinity, rate: 0.37 },
  ],
};

// 2026 Canada Federal & Ontario Provincial Brackets
const CA_FED_2026_BRACKETS: Bracket[] = [
  { upTo: 58523, rate: 0.14 },
  { upTo: 117045, rate: 0.205 },
  { upTo: 181440, rate: 0.26 },
  { upTo: 258482, rate: 0.29 },
  { upTo: Infinity, rate: 0.33 },
];

const CA_ON_2026_BRACKETS: Bracket[] = [
  { upTo: 53891, rate: 0.0505 },
  { upTo: 107785, rate: 0.0915 },
  { upTo: 150000, rate: 0.1116 },
  { upTo: 220000, rate: 0.1216 },
  { upTo: Infinity, rate: 0.1316 },
];

function nonNeg(v: number): number {
  return Number.isFinite(v) && v > 0 ? v : 0;
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.min(max, Math.max(min, v));
}

function applyBrackets(taxable: number, brackets: Bracket[]): { tax: number; marginalPct: number } {
  if (taxable <= 0) return { tax: 0, marginalPct: 0 };
  let tax = 0;
  let prev = 0;
  let marginalPct = 0;
  for (const b of brackets) {
    if (taxable > prev) {
      const slice = Math.min(taxable, b.upTo) - prev;
      tax += slice * b.rate;
      marginalPct = b.rate * 100;
      prev = b.upTo;
    } else {
      break;
    }
  }
  return { tax, marginalPct };
}

export function estimateAnnualTaxes(
  annualGrossRaw: number,
  annualPreTaxRaw: number,
  preset: TaxPresetId,
  options: {
    usFilingStatus: UsFilingStatus;
    usStateRatePct: number;
    customIncomeTaxPct: number;
    customPayrollTaxPct: number;
  }
): AnnualTaxBreakdown {
  const annualGross = nonNeg(annualGrossRaw);
  const annualPreTaxDeductions = Math.min(annualGross, nonNeg(annualPreTaxRaw));
  const afterPreTax = Math.max(0, annualGross - annualPreTaxDeductions);

  let annualIncomeTax = 0;
  let annualStateOrProvincialTax = 0;
  let annualPayrollTax = 0;
  let marginalIncomeRatePct = 0;

  if (preset === 'us') {
    const stdDed = US_2026_STD_DEDUCTION[options.usFilingStatus] ?? US_2026_STD_DEDUCTION.single;
    const taxable = Math.max(0, afterPreTax - stdDed);
    const fed = applyBrackets(taxable, US_2026_BRACKETS[options.usFilingStatus]);
    annualIncomeTax = fed.tax;
    const stateRate = clamp(options.usStateRatePct, 0, 20) / 100;
    annualStateOrProvincialTax = taxable * stateRate;
    // FICA estimate (6.2% Social Security + 1.45% Medicare; note excludes annual SS cap & Additional Medicare surtax)
    annualPayrollTax = annualGross * 0.0765;
    marginalIncomeRatePct = taxable > 0 ? fed.marginalPct + stateRate * 100 : 0;
  } else if (preset === 'uk') {
    // 2026/27 England, Wales & NI Personal Allowance with £100k taper
    const basePa = 12570;
    const reduction = afterPreTax > 100000 ? Math.floor((afterPreTax - 100000) / 2) : 0;
    const pa = Math.max(0, basePa - reduction);
    const taxable = Math.max(0, afterPreTax - pa);
    // Income tax bands: 20% basic (next 37,700), 40% higher (up to 125,140 total income), 45% above
    const basicSlice = Math.min(taxable, 37700);
    const higherTop = Math.max(0, 125140 - pa);
    const higherSlice = Math.max(0, Math.min(taxable, higherTop) - 37700);
    const additionalSlice = Math.max(0, taxable - higherTop);
    annualIncomeTax = basicSlice * 0.2 + higherSlice * 0.4 + additionalSlice * 0.45;
    if (additionalSlice > 0) marginalIncomeRatePct = 45;
    else if (afterPreTax > 100000 && afterPreTax < 125140) marginalIncomeRatePct = 60;
    else if (higherSlice > 0) marginalIncomeRatePct = 40;
    else if (basicSlice > 0) marginalIncomeRatePct = 20;
    // Class 1 Employee NI (Category A): 8% from £12,570 to £50,270, 2% above £50,270
    const niMain = Math.max(0, Math.min(annualGross, 50270) - 12570) * 0.08;
    const niUpper = Math.max(0, annualGross - 50270) * 0.02;
    annualPayrollTax = niMain + niUpper;
  } else if (preset === 'ca_on') {
    const fed = applyBrackets(afterPreTax, CA_FED_2026_BRACKETS);
    const on = applyBrackets(afterPreTax, CA_ON_2026_BRACKETS);
    annualIncomeTax = fed.tax;
    annualStateOrProvincialTax = on.tax;
    // 2026 CPP1 (5.95% between $3,500 and $74,600), CPP2 (4% between $74,600 and $85,000), EI (1.63% up to $68,900)
    const cpp1 = Math.max(0, Math.min(annualGross, 74600) - 3500) * 0.0595;
    const cpp2 = Math.max(0, Math.min(annualGross, 85000) - 74600) * 0.04;
    const ei = Math.min(annualGross, 68900) * 0.0163;
    annualPayrollTax = cpp1 + cpp2 + ei;
    marginalIncomeRatePct = fed.marginalPct + on.marginalPct;
  } else {
    const incRate = clamp(options.customIncomeTaxPct, 0, 75) / 100;
    const payRate = clamp(options.customPayrollTaxPct, 0, 40) / 100;
    annualIncomeTax = afterPreTax * incRate;
    annualPayrollTax = annualGross * payRate;
    marginalIncomeRatePct = (incRate + payRate) * 100;
  }

  const annualTotalTax = annualIncomeTax + annualStateOrProvincialTax + annualPayrollTax;
  const effectiveTaxRatePct = annualGross > 0 ? (annualTotalTax / annualGross) * 100 : 0;

  return {
    annualGross,
    annualPreTaxDeductions,
    annualIncomeTax,
    annualStateOrProvincialTax,
    annualPayrollTax,
    annualTotalTax,
    effectiveTaxRatePct,
    marginalIncomeRatePct,
  };
}

export function calculateOvertimePaycheck(raw: OvertimeInput): PaycheckResult {
  const hourlyRate = nonNeg(raw.hourlyRate);
  const regH = nonNeg(raw.regularHoursPerWeek);
  const ot1H = nonNeg(raw.ot1HoursPerWeek);
  const ot1M = nonNeg(raw.ot1Multiplier);
  const ot2H = nonNeg(raw.ot2HoursPerWeek);
  const ot2M = nonNeg(raw.ot2Multiplier);
  const custH = nonNeg(raw.customHoursPerWeek);
  const custM = nonNeg(raw.customMultiplier);
  const weeksPerYear = clamp(raw.weeksPerYear, 1, 52.18);
  const periodsPerYear = PERIOD_PER_YEAR[raw.payPeriod] ?? 26;
  const weeksPerPeriod = weeksPerYear / periodsPerYear;

  const regularHoursPeriod = regH * weeksPerPeriod;
  const ot1HoursPeriod = ot1H * weeksPerPeriod;
  const ot2HoursPeriod = ot2H * weeksPerPeriod;
  const customHoursPeriod = custH * weeksPerPeriod;
  const otHoursTotalPeriod = ot1HoursPeriod + ot2HoursPeriod + customHoursPeriod;
  const totalHoursPeriod = regularHoursPeriod + otHoursTotalPeriod;

  const regularGrossPeriod = regularHoursPeriod * hourlyRate;
  const ot1GrossPeriod = ot1HoursPeriod * hourlyRate * ot1M;
  const ot2GrossPeriod = ot2HoursPeriod * hourlyRate * ot2M;
  const customGrossPeriod = customHoursPeriod * hourlyRate * custM;
  const totalOtGrossPeriod = ot1GrossPeriod + ot2GrossPeriod + customGrossPeriod;
  const totalGrossPeriod = regularGrossPeriod + totalOtGrossPeriod;

  const preTaxDeductionPeriod = Math.min(totalGrossPeriod, nonNeg(raw.preTaxDeductionPerPeriod));
  const postTaxDeductionPeriod = nonNeg(raw.postTaxDeductionPerPeriod);

  const annualGross = totalGrossPeriod * periodsPerYear;
  const annualPreTax = preTaxDeductionPeriod * periodsPerYear;
  const annualPostTax = postTaxDeductionPeriod * periodsPerYear;

  const taxOpts = {
    usFilingStatus: raw.usFilingStatus,
    usStateRatePct: raw.usStateRatePct,
    customIncomeTaxPct: raw.customIncomeTaxPct,
    customPayrollTaxPct: raw.customPayrollTaxPct,
  };

  const taxBreakdown = estimateAnnualTaxes(annualGross, annualPreTax, raw.taxPreset, taxOpts);
  const incomeTaxPeriod = taxBreakdown.annualIncomeTax / periodsPerYear;
  const stateOrProvincialTaxPeriod = taxBreakdown.annualStateOrProvincialTax / periodsPerYear;
  const payrollTaxPeriod = taxBreakdown.annualPayrollTax / periodsPerYear;
  const totalTaxPeriod = taxBreakdown.annualTotalTax / periodsPerYear;

  const netPayPeriod = Math.max(
    0,
    totalGrossPeriod - preTaxDeductionPeriod - totalTaxPeriod - postTaxDeductionPeriod
  );
  const annualNetPay = Math.max(
    0,
    annualGross - annualPreTax - taxBreakdown.annualTotalTax - annualPostTax
  );

  const netHourlyRate = totalHoursPeriod > 0 ? netPayPeriod / totalHoursPeriod : 0;
  const grossHourlyBlended = totalHoursPeriod > 0 ? totalGrossPeriod / totalHoursPeriod : 0;

  // Baseline comparison: 0 overtime hours at the same pre-tax deduction
  const baseAnnualGross = regularGrossPeriod * periodsPerYear;
  const baseAnnualPreTax = Math.min(baseAnnualGross, annualPreTax);
  const baseTax = estimateAnnualTaxes(baseAnnualGross, baseAnnualPreTax, raw.taxPreset, taxOpts);
  const baseOnlyGrossPeriod = regularGrossPeriod;
  const baseOnlyTaxPeriod = baseTax.annualTotalTax / periodsPerYear;
  const baseOnlyNetPeriod = Math.max(
    0,
    baseOnlyGrossPeriod -
      baseAnnualPreTax / periodsPerYear -
      baseOnlyTaxPeriod -
      postTaxDeductionPeriod
  );

  const extraOtTaxPeriod = Math.max(0, totalTaxPeriod - baseOnlyTaxPeriod);
  const extraOtNetPeriod = totalGrossPeriod - baseOnlyGrossPeriod - extraOtTaxPeriod;
  const otEffectiveTaxPct =
    totalOtGrossPeriod > 0 ? (extraOtTaxPeriod / totalOtGrossPeriod) * 100 : null;
  const otNetHourlyRate = otHoursTotalPeriod > 0 ? extraOtNetPeriod / otHoursTotalPeriod : null;

  return {
    weeksPerPeriod,
    periodsPerYear,
    regularHoursPeriod,
    ot1HoursPeriod,
    ot2HoursPeriod,
    customHoursPeriod,
    totalHoursPeriod,
    regularGrossPeriod,
    ot1GrossPeriod,
    ot2GrossPeriod,
    customGrossPeriod,
    totalOtGrossPeriod,
    totalGrossPeriod,
    preTaxDeductionPeriod,
    incomeTaxPeriod,
    stateOrProvincialTaxPeriod,
    payrollTaxPeriod,
    totalTaxPeriod,
    postTaxDeductionPeriod,
    netPayPeriod,
    effectiveTaxRatePct: taxBreakdown.effectiveTaxRatePct,
    marginalIncomeRatePct: taxBreakdown.marginalIncomeRatePct,
    netHourlyRate,
    grossHourlyBlended,
    baseOnlyGrossPeriod,
    baseOnlyTaxPeriod,
    baseOnlyNetPeriod,
    extraOtTaxPeriod,
    extraOtNetPeriod,
    otHoursTotalPeriod,
    otEffectiveTaxPct,
    otNetHourlyRate,
    annualGross,
    annualTotalTax: taxBreakdown.annualTotalTax,
    annualPreTaxDeductions: annualPreTax,
    annualPostTaxDeductions: annualPostTax,
    annualNetPay,
    taxBreakdown,
  };
}

export interface OtScenarioRow {
  otHoursPerWeek: number;
  grossPeriod: number;
  taxPeriod: number;
  netPeriod: number;
  effectiveTaxPct: number;
  extraNetVsZero: number;
  marginalNetPerOtHour: number | null;
}

export function buildOvertimeScenarios(
  baseInput: OvertimeInput,
  hoursList = [0, 5, 10, 15, 20, 25]
): OtScenarioRow[] {
  const zeroRes = calculateOvertimePaycheck({
    ...baseInput,
    ot1HoursPerWeek: 0,
    ot2HoursPerWeek: 0,
    customHoursPerWeek: 0,
  });

  return hoursList.map((otH) => {
    const res = calculateOvertimePaycheck({
      ...baseInput,
      ot1HoursPerWeek: otH,
      ot2HoursPerWeek: 0,
      customHoursPerWeek: 0,
    });
    return {
      otHoursPerWeek: otH,
      grossPeriod: res.totalGrossPeriod,
      taxPeriod: res.totalTaxPeriod,
      netPeriod: res.netPayPeriod,
      effectiveTaxPct: res.effectiveTaxRatePct,
      extraNetVsZero: res.netPayPeriod - zeroRes.netPayPeriod,
      marginalNetPerOtHour: res.otNetHourlyRate,
    };
  });
}

export interface HourlyQuickRow {
  hourlyRate: number;
  weeklyGross: number;
  weeklyNet: number;
  biweeklyNet: number;
  monthlyNet: number;
  annualGross: number;
  annualNet: number;
  effectiveTaxPct: number;
}

export const QUICK_HOURLY_RATES = [15.5, 18, 20, 25, 30, 35, 40, 50, 65, 80];

export function buildHourlyQuickTable(
  baseInput: OvertimeInput,
  rates = QUICK_HOURLY_RATES
): HourlyQuickRow[] {
  const regH = Math.max(1, nonNeg(baseInput.regularHoursPerWeek) || 40);
  const wpy = clamp(baseInput.weeksPerYear, 1, 52.18);
  return rates.map((rate) => {
    const res = calculateOvertimePaycheck({
      ...baseInput,
      hourlyRate: rate,
      regularHoursPerWeek: regH,
      ot1HoursPerWeek: 0,
      ot2HoursPerWeek: 0,
      customHoursPerWeek: 0,
      payPeriod: 'weekly',
      weeksPerYear: wpy,
    });
    return {
      hourlyRate: rate,
      weeklyGross: res.totalGrossPeriod,
      weeklyNet: res.netPayPeriod,
      biweeklyNet: res.annualNetPay / 26,
      monthlyNet: res.annualNetPay / 12,
      annualGross: res.annualGross,
      annualNet: res.annualNetPay,
      effectiveTaxPct: res.effectiveTaxRatePct,
    };
  });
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

export function buildOvertimeCsv(
  input: OvertimeInput,
  result: PaycheckResult,
  scenarios: OtScenarioRow[],
  currencyCode: string
): string {
  const lines: string[] = [
    [
      csvCell('Metric'),
      csvCell(`Per Period (${input.payPeriod})`),
      csvCell('Annualized'),
      csvCell('Currency'),
    ].join(','),
    [
      csvCell('Regular Pay'),
      csvCell(result.regularGrossPeriod),
      csvCell(result.regularGrossPeriod * result.periodsPerYear),
      csvCell(currencyCode),
    ].join(','),
    [
      csvCell('Overtime Pay Total'),
      csvCell(result.totalOtGrossPeriod),
      csvCell(result.totalOtGrossPeriod * result.periodsPerYear),
      csvCell(currencyCode),
    ].join(','),
    [
      csvCell('Gross Pay'),
      csvCell(result.totalGrossPeriod),
      csvCell(result.annualGross),
      csvCell(currencyCode),
    ].join(','),
    [
      csvCell('Pre-Tax Deductions'),
      csvCell(result.preTaxDeductionPeriod),
      csvCell(result.annualPreTaxDeductions),
      csvCell(currencyCode),
    ].join(','),
    [
      csvCell('Income Tax (Est.)'),
      csvCell(result.incomeTaxPeriod),
      csvCell(result.taxBreakdown.annualIncomeTax),
      csvCell(currencyCode),
    ].join(','),
    [
      csvCell('State / Provincial Tax (Est.)'),
      csvCell(result.stateOrProvincialTaxPeriod),
      csvCell(result.taxBreakdown.annualStateOrProvincialTax),
      csvCell(currencyCode),
    ].join(','),
    [
      csvCell('Payroll / Social Tax (Est.)'),
      csvCell(result.payrollTaxPeriod),
      csvCell(result.taxBreakdown.annualPayrollTax),
      csvCell(currencyCode),
    ].join(','),
    [
      csvCell('Total Taxes (Est.)'),
      csvCell(result.totalTaxPeriod),
      csvCell(result.annualTotalTax),
      csvCell(currencyCode),
    ].join(','),
    [
      csvCell('Post-Tax Deductions'),
      csvCell(result.postTaxDeductionPeriod),
      csvCell(result.annualPostTaxDeductions),
      csvCell(currencyCode),
    ].join(','),
    [
      csvCell('Net Take-Home Pay'),
      csvCell(result.netPayPeriod),
      csvCell(result.annualNetPay),
      csvCell(currencyCode),
    ].join(','),
    [
      csvCell('Effective Tax Rate (%)'),
      csvCell(result.effectiveTaxRatePct),
      csvCell(result.effectiveTaxRatePct),
      csvCell('%'),
    ].join(','),
    '',
    [
      csvCell('OT Hrs/Week'),
      csvCell('Gross Pay'),
      csvCell('Total Tax (Est.)'),
      csvCell('Net Pay'),
      csvCell('Effective Tax (%)'),
      csvCell('Extra Net vs 0 OT'),
    ].join(','),
    ...scenarios.map((row) =>
      [
        csvCell(row.otHoursPerWeek),
        csvCell(row.grossPeriod),
        csvCell(row.taxPeriod),
        csvCell(row.netPeriod),
        csvCell(row.effectiveTaxPct),
        csvCell(row.extraNetVsZero),
      ].join(',')
    ),
  ];
  return `\uFEFF${lines.join('\r\n')}`;
}
