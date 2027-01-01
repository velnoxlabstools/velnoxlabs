export interface CurrencyMeta {
  code: string;
  symbol: string;
  decimals: number;
  label: string;
  scale: number;
}

export const CURRENCIES: CurrencyMeta[] = [
  { code: 'USD', symbol: '$', decimals: 2, label: 'USD ($)', scale: 1 },
  { code: 'CAD', symbol: 'CA$', decimals: 2, label: 'CAD (CA$)', scale: 1 },
  { code: 'EUR', symbol: '€', decimals: 2, label: 'EUR (€)', scale: 1 },
  { code: 'GBP', symbol: '£', decimals: 2, label: 'GBP (£)', scale: 1 },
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

export function getScaledMortgageExample(currencyCode: string) {
  const s = getCurrencyMeta(currencyCode).scale;
  return {
    ...MORTGAGE_EXAMPLE,
    homePrice: Math.round(MORTGAGE_EXAMPLE.homePrice * s),
    downPayment: Math.round(MORTGAGE_EXAMPLE.downPayment * s),
    propertyTaxAnnual: Math.round(MORTGAGE_EXAMPLE.propertyTaxAnnual * s),
    homeInsuranceAnnual: Math.round(MORTGAGE_EXAMPLE.homeInsuranceAnnual * s),
    extraMonthly: Math.round(MORTGAGE_EXAMPLE.extraMonthly * s),
    annualIncome: Math.round(120000 * s),
    monthlyDebts: Math.round(450 * s),
  };
}

export type LoanProgram = 'conventional' | 'fha' | 'va';
export type DtiProfile = 'conservative' | 'moderate';

export function getCurrencyMeta(code: string): CurrencyMeta {
  return CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0];
}

export function formatMoney(
  amount: number,
  currencyCode: string,
  locale: string,
  showDecimals = false
): string {
  const meta = getCurrencyMeta(currencyCode);
  const safe = Number.isFinite(amount) ? amount : 0;
  const frac = showDecimals ? meta.decimals : 0;
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: meta.code,
      minimumFractionDigits: frac,
      maximumFractionDigits: frac,
    }).format(safe);
  } catch {
    return `${meta.symbol}${safe.toFixed(frac)}`;
  }
}

export function formatPayoffDate(monthsFromNow: number, locale: string, baseDate?: Date): string {
  const d = baseDate ? new Date(baseDate.getTime()) : new Date(2027, 0, 1);
  d.setDate(1);
  d.setMonth(d.getMonth() + Math.max(0, Math.round(monthsFromNow)));
  try {
    return new Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric' }).format(d);
  } catch {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }
}

export interface MortgageInput {
  program: LoanProgram;
  homePrice: number;
  downPayment: number;
  aprPct: number;
  termYears: number;
  propertyTaxAnnual: number;
  homeInsuranceAnnual: number;
  hoaMonthly: number;
  pmiAnnualRatePct: number; // Conventional PMI (auto-drops at <= 78% LTV) or FHA annual MIP
  upfrontFeePct: number; // FHA upfront MIP (1.75%) or VA funding fee (e.g. 2.15% / 0%)
  extraMonthly: number;
  extraAnnual: number;
  lumpSum: number;
  lumpSumMonth: number;
}

export interface MortgageMonthlyRow {
  month: number;
  year: number;
  piPayment: number;
  principal: number;
  interest: number;
  extraPayment: number;
  taxInsuranceHoa: number;
  pmi: number;
  totalMonthlyOutflow: number;
  endingBalance: number;
  equity: number;
  cumulativeInterest: number;
}

export interface MortgageYearlyRow {
  year: number;
  principal: number;
  interest: number;
  extraPayment: number;
  pmi: number;
  taxInsuranceHoa: number;
  endingBalance: number;
  equity: number;
  cumulativeInterest: number;
}

export interface MortgageResult {
  valid: boolean;
  baseLoanAmount: number;
  upfrontFeeAmount: number;
  financedLoanAmount: number;
  downPaymentPct: number;
  monthlyPI: number;
  monthlyTax: number;
  monthlyInsurance: number;
  monthlyPMIInitial: number;
  monthlyHOA: number;
  totalMonthlyPITI: number;
  pmiDropMonth: number | null; // null if no PMI or stays for life of loan
  months: number;
  baselineMonths: number;
  monthsSaved: number;
  totalInterest: number;
  baselineInterest: number;
  interestSaved: number;
  totalPMI: number;
  totalPaidAllIn: number;
  balanceCurve: number[];
  equityCurve: number[];
  monthlySchedule: MortgageMonthlyRow[];
  yearlySchedule: MortgageYearlyRow[];
}

export function calcMonthlyPI(principal: number, aprPct: number, termMonths: number): number {
  if (principal <= 0 || termMonths <= 0) return 0;
  const r = Math.max(0, aprPct) / 100 / 12;
  if (r === 0) return principal / termMonths;
  return (principal * r) / (1 - Math.pow(1 + r, -termMonths));
}

function runAmortization(
  homePrice: number,
  startLoan: number,
  baseLoanForLtv: number,
  aprPct: number,
  termMonths: number,
  monthlyTax: number,
  monthlyInsurance: number,
  monthlyHOA: number,
  program: LoanProgram,
  pmiAnnualRatePct: number,
  extraMonthly: number,
  extraAnnual: number,
  lumpSum: number,
  lumpSumMonth: number
) {
  const r = Math.max(0, aprPct) / 100 / 12;
  const monthlyPI = calcMonthlyPI(startLoan, aprPct, termMonths);
  const initialLtv = homePrice > 0 ? baseLoanForLtv / homePrice : 0;

  let balance = startLoan;
  let cumulativeInterest = 0;
  let totalPMI = 0;
  let pmiDropMonth: number | null = null;
  let totalPaidAllIn = 0;
  const monthlySchedule: MortgageMonthlyRow[] = [];
  const balanceCurve: number[] = [startLoan];
  const equityCurve: number[] = [Math.max(0, homePrice - startLoan)];

  // Standard US rule: Conventional PMI applies when initial LTV > 80% and auto-terminates at <= 78% LTV.
  // FHA annual MIP generally applies for the life of loan if down < 10%, or 11 years (132 mo) if down >= 10%.
  const hasConvPmi = program === 'conventional' && initialLtv > 0.8001 && pmiAnnualRatePct > 0;
  const hasFhaMip = program === 'fha' && pmiAnnualRatePct > 0;
  const fhaMipEndsAt11Yrs = hasFhaMip && initialLtv <= 0.9001;
  const pmiFixedAmount = (startLoan * (Math.max(0, pmiAnnualRatePct) / 100)) / 12;
  const taxInsHoa = monthlyTax + monthlyInsurance + monthlyHOA;

  const maxMonths = Math.max(termMonths, 1);

  for (let m = 1; m <= maxMonths && balance > 0.005; m++) {
    const interest = balance * r;
    const amountDue = balance + interest;
    const scheduledPI = Math.min(amountDue, monthlyPI);
    const regularPrincipal = Math.max(0, scheduledPI - interest);
    const remainingAfterScheduled = Math.max(0, amountDue - scheduledPI);

    const plannedExtra =
      Math.max(0, extraMonthly) +
      (extraAnnual > 0 && m % 12 === 0 ? extraAnnual : 0) +
      (lumpSum > 0 && m === Math.round(lumpSumMonth) ? lumpSum : 0);
    const actualExtra = Math.min(remainingAfterScheduled, plannedExtra);

    const principalPaid = regularPrincipal + actualExtra;
    balance = Math.max(0, amountDue - (scheduledPI + actualExtra));
    if (balance < 0.01) balance = 0;

    let pmiThisMonth = 0;
    if (hasConvPmi) {
      const currentLtv = homePrice > 0 ? balance / homePrice : 0;
      if (pmiDropMonth === null) {
        pmiThisMonth = pmiFixedAmount;
        if (currentLtv <= 0.78) {
          pmiDropMonth = m;
        }
      }
    } else if (hasFhaMip) {
      if (!fhaMipEndsAt11Yrs || m <= 132) {
        pmiThisMonth = pmiFixedAmount;
      } else if (pmiDropMonth === null) {
        pmiDropMonth = m;
      }
    }

    cumulativeInterest += interest;
    totalPMI += pmiThisMonth;
    const totalOutflow = scheduledPI + actualExtra + taxInsHoa + pmiThisMonth;
    totalPaidAllIn += totalOutflow;
    const equity = Math.max(0, homePrice - balance);

    monthlySchedule.push({
      month: m,
      year: Math.ceil(m / 12),
      piPayment: scheduledPI,
      principal: principalPaid,
      interest,
      extraPayment: actualExtra,
      taxInsuranceHoa: taxInsHoa,
      pmi: pmiThisMonth,
      totalMonthlyOutflow: totalOutflow,
      endingBalance: balance,
      equity,
      cumulativeInterest,
    });
    balanceCurve.push(balance);
    equityCurve.push(equity);
  }

  return {
    monthlyPI,
    monthlyPMIInitial: monthlySchedule[0]?.pmi ?? 0,
    pmiDropMonth,
    months: monthlySchedule.length,
    totalInterest: cumulativeInterest,
    totalPMI,
    totalPaidAllIn,
    monthlySchedule,
    balanceCurve,
    equityCurve,
  };
}

function buildYearly(rows: MortgageMonthlyRow[]): MortgageYearlyRow[] {
  const map = new Map<number, MortgageYearlyRow>();
  for (const r of rows) {
    const cur = map.get(r.year);
    if (cur) {
      cur.principal += r.principal;
      cur.interest += r.interest;
      cur.extraPayment += r.extraPayment;
      cur.pmi += r.pmi;
      cur.taxInsuranceHoa += r.taxInsuranceHoa;
      cur.endingBalance = r.endingBalance;
      cur.equity = r.equity;
      cur.cumulativeInterest = r.cumulativeInterest;
    } else {
      map.set(r.year, {
        year: r.year,
        principal: r.principal,
        interest: r.interest,
        extraPayment: r.extraPayment,
        pmi: r.pmi,
        taxInsuranceHoa: r.taxInsuranceHoa,
        endingBalance: r.endingBalance,
        equity: r.equity,
        cumulativeInterest: r.cumulativeInterest,
      });
    }
  }
  return Array.from(map.values());
}

export function simulateMortgage(input: MortgageInput): MortgageResult {
  const homePrice = Math.max(0, input.homePrice);
  const downPayment = Math.min(homePrice, Math.max(0, input.downPayment));
  const baseLoan = Math.max(0, homePrice - downPayment);
  const termMonths = Math.max(12, Math.min(600, Math.round((input.termYears || 30) * 12)));

  if (homePrice <= 0 || baseLoan <= 0) {
    return {
      valid: false,
      baseLoanAmount: 0,
      upfrontFeeAmount: 0,
      financedLoanAmount: 0,
      downPaymentPct: homePrice > 0 ? (downPayment / homePrice) * 100 : 0,
      monthlyPI: 0,
      monthlyTax: 0,
      monthlyInsurance: 0,
      monthlyPMIInitial: 0,
      monthlyHOA: 0,
      totalMonthlyPITI: 0,
      pmiDropMonth: null,
      months: 0,
      baselineMonths: 0,
      monthsSaved: 0,
      totalInterest: 0,
      baselineInterest: 0,
      interestSaved: 0,
      totalPMI: 0,
      totalPaidAllIn: 0,
      balanceCurve: [],
      equityCurve: [],
      monthlySchedule: [],
      yearlySchedule: [],
    };
  }

  const upfrontFeeAmount =
    input.program === 'conventional' ? 0 : baseLoan * (Math.max(0, input.upfrontFeePct) / 100);
  const financedLoan = baseLoan + upfrontFeeAmount;
  const monthlyTax = Math.max(0, input.propertyTaxAnnual) / 12;
  const monthlyInsurance = Math.max(0, input.homeInsuranceAnnual) / 12;
  const monthlyHOA = Math.max(0, input.hoaMonthly);

  const accel = runAmortization(
    homePrice,
    financedLoan,
    baseLoan,
    input.aprPct,
    termMonths,
    monthlyTax,
    monthlyInsurance,
    monthlyHOA,
    input.program,
    input.pmiAnnualRatePct,
    input.extraMonthly,
    input.extraAnnual,
    input.lumpSum,
    input.lumpSumMonth
  );

  const hasExtras = input.extraMonthly > 0 || input.extraAnnual > 0 || input.lumpSum > 0;
  const base = hasExtras
    ? runAmortization(
        homePrice,
        financedLoan,
        baseLoan,
        input.aprPct,
        termMonths,
        monthlyTax,
        monthlyInsurance,
        monthlyHOA,
        input.program,
        input.pmiAnnualRatePct,
        0,
        0,
        0,
        0
      )
    : accel;

  return {
    valid: true,
    baseLoanAmount: baseLoan,
    upfrontFeeAmount,
    financedLoanAmount: financedLoan,
    downPaymentPct: (downPayment / homePrice) * 100,
    monthlyPI: accel.monthlyPI,
    monthlyTax,
    monthlyInsurance,
    monthlyPMIInitial: accel.monthlyPMIInitial,
    monthlyHOA,
    totalMonthlyPITI:
      accel.monthlyPI + monthlyTax + monthlyInsurance + accel.monthlyPMIInitial + monthlyHOA,
    pmiDropMonth: accel.pmiDropMonth,
    months: accel.months,
    baselineMonths: base.months,
    monthsSaved: Math.max(0, base.months - accel.months),
    totalInterest: accel.totalInterest,
    baselineInterest: base.totalInterest,
    interestSaved: Math.max(0, base.totalInterest - accel.totalInterest),
    totalPMI: accel.totalPMI,
    totalPaidAllIn: accel.totalPaidAllIn,
    balanceCurve: accel.balanceCurve,
    equityCurve: accel.equityCurve,
    monthlySchedule: accel.monthlySchedule,
    yearlySchedule: buildYearly(accel.monthlySchedule),
  };
}

export interface AffordabilityInput {
  annualIncome: number;
  monthlyDebts: number;
  downPayment: number;
  aprPct: number;
  termYears: number;
  propertyTaxRatePct: number; // annual % of home price
  insuranceAnnual: number;
  hoaMonthly: number;
  pmiAnnualRatePct: number;
  program: LoanProgram;
  dtiProfile: DtiProfile;
}

export interface AffordabilityResult {
  valid: boolean;
  maxHomePrice: number;
  estimatedLoan: number;
  maxMonthlyHousing: number;
  limitingRule: 'front' | 'back';
  monthlyPI: number;
  monthlyTax: number;
  monthlyInsurance: number;
  monthlyPMI: number;
  monthlyHOA: number;
}

/**
 * Solves maximum affordable home price via binary search so tax, PMI, and LTV
 * thresholds are respected exactly (28/36 conservative or 31/43 moderate).
 */
export function calcAffordability(input: AffordabilityInput): AffordabilityResult {
  const grossMonthly = Math.max(0, input.annualIncome) / 12;
  if (grossMonthly <= 0) {
    return {
      valid: false,
      maxHomePrice: 0,
      estimatedLoan: 0,
      maxMonthlyHousing: 0,
      limitingRule: 'front',
      monthlyPI: 0,
      monthlyTax: 0,
      monthlyInsurance: 0,
      monthlyPMI: 0,
      monthlyHOA: 0,
    };
  }

  const frontLimitPct = input.dtiProfile === 'conservative' ? 0.28 : 0.31;
  const backLimitPct = input.dtiProfile === 'conservative' ? 0.36 : 0.43;

  const frontMax = grossMonthly * frontLimitPct;
  const backMax = Math.max(0, grossMonthly * backLimitPct - Math.max(0, input.monthlyDebts));
  const maxHousing = Math.min(frontMax, backMax);
  const limitingRule: 'front' | 'back' = frontMax <= backMax ? 'front' : 'back';

  const fixedNonLoan = Math.max(0, input.insuranceAnnual) / 12 + Math.max(0, input.hoaMonthly);
  if (maxHousing <= fixedNonLoan) {
    return {
      valid: false,
      maxHomePrice: 0,
      estimatedLoan: 0,
      maxMonthlyHousing: maxHousing,
      limitingRule,
      monthlyPI: 0,
      monthlyTax: 0,
      monthlyInsurance: Math.max(0, input.insuranceAnnual) / 12,
      monthlyPMI: 0,
      monthlyHOA: Math.max(0, input.hoaMonthly),
    };
  }

  const termMonths = Math.max(12, Math.round((input.termYears || 30) * 12));
  const taxRate = Math.max(0, input.propertyTaxRatePct) / 100 / 12;
  const pmiRate = Math.max(0, input.pmiAnnualRatePct) / 100 / 12;
  const down = Math.max(0, input.downPayment);

  const totalCostForPrice = (price: number) => {
    const loan = Math.max(0, price - down);
    const pi = calcMonthlyPI(loan, input.aprPct, termMonths);
    const tax = price * taxRate;
    const needsPmi =
      input.program === 'fha'
        ? pmiRate > 0
        : input.program === 'conventional'
          ? price > 0 && loan / price > 0.8001 && pmiRate > 0
          : false;
    const pmi = needsPmi ? loan * pmiRate : 0;
    return { total: pi + tax + pmi + fixedNonLoan, loan, pi, tax, pmi };
  };

  let lo = down;
  let hi = Math.max(down + 100000, grossMonthly * 300);
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (totalCostForPrice(mid).total <= maxHousing) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const finalPrice = Math.floor(lo / 100) * 100;
  const detail = totalCostForPrice(finalPrice);

  return {
    valid: finalPrice > 0,
    maxHomePrice: finalPrice,
    estimatedLoan: detail.loan,
    maxMonthlyHousing: maxHousing,
    limitingRule,
    monthlyPI: detail.pi,
    monthlyTax: detail.tax,
    monthlyInsurance: Math.max(0, input.insuranceAnnual) / 12,
    monthlyPMI: detail.pmi,
    monthlyHOA: Math.max(0, input.hoaMonthly),
  };
}

export function getProgramDefaults(program: LoanProgram) {
  if (program === 'fha') {
    return { downPct: 3.5, apr: 6.25, pmiAnnualPct: 0.55, upfrontFeePct: 1.75 };
  }
  if (program === 'va') {
    return { downPct: 0, apr: 6.0, pmiAnnualPct: 0, upfrontFeePct: 2.15 };
  }
  return { downPct: 20, apr: 6.5, pmiAnnualPct: 0.58, upfrontFeePct: 0 };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return /[",]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function buildMortgageCsv(
  rows: MortgageMonthlyRow[],
  headers: {
    month: string;
    date: string;
    pi: string;
    principal: string;
    interest: string;
    extra: string;
    pmi: string;
    escrow: string;
    total: string;
    balance: string;
    equity: string;
  },
  locale: string,
  baseDate?: Date
): string {
  const lines = [
    [
      headers.month,
      headers.date,
      headers.pi,
      headers.principal,
      headers.interest,
      headers.extra,
      headers.pmi,
      headers.escrow,
      headers.total,
      headers.balance,
      headers.equity,
    ]
      .map(escapeCsvCell)
      .join(','),
  ];
  for (const r of rows) {
    lines.push(
      [
        r.month,
        formatPayoffDate(r.month, locale, baseDate),
        r.piPayment.toFixed(2),
        r.principal.toFixed(2),
        r.interest.toFixed(2),
        r.extraPayment.toFixed(2),
        r.pmi.toFixed(2),
        r.taxInsuranceHoa.toFixed(2),
        r.totalMonthlyOutflow.toFixed(2),
        r.endingBalance.toFixed(2),
        r.equity.toFixed(2),
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return `\uFEFF${lines.join('\r\n')}`;
}

export const MORTGAGE_EXAMPLE = {
  homePrice: 400000,
  downPayment: 80000,
  aprPct: 6.5,
  termYears: 30,
  propertyTaxAnnual: 4800,
  homeInsuranceAnnual: 1600,
  hoaMonthly: 0,
  pmiAnnualRatePct: 0.58,
  upfrontFeePct: 0,
  extraMonthly: 200,
  extraAnnual: 0,
  lumpSum: 0,
  lumpSumMonth: 12,
};
