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

// Official 2027 IRS 401(k) employee elective deferral limits (SECURE 2.0)
export const IRS_LIMITS_2027 = {
  under50: 25500,
  catchUp50: 8500, // ages 50-59 and 64+ => $34,000 total
  superCatchUp60to63: 11750, // ages 60-63 => $37,250 total
  rothCatchUpWageThreshold: 155000, // prior-year (2026) FICA wages
};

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
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(safe);
  } catch {
    return `${meta.symbol}${Math.round(safe)}`;
  }
}

export function getIrsLimitForAge(age: number): number {
  if (age >= 60 && age <= 63) {
    return IRS_LIMITS_2027.under50 + IRS_LIMITS_2027.superCatchUp60to63;
  }
  if (age >= 50) {
    return IRS_LIMITS_2027.under50 + IRS_LIMITS_2027.catchUp50;
  }
  return IRS_LIMITS_2027.under50;
}

export interface GrowthInput {
  currentAge: number;
  retirementAge: number;
  currentBalance: number;
  annualSalary: number;
  salaryGrowthPct: number;
  employeePct: number;
  employerMatchPct: number; // e.g. 50% or 100%
  employerMatchCapPct: number; // e.g. up to 6% of salary
  annualReturnPct: number;
  inflationPct: number;
  applyIrsCap: boolean; // applies scaled IRS limit if USD
  currencyCode: string;
}

export interface GrowthYearRow {
  age: number;
  yearIndex: number;
  salary: number;
  employeeContribution: number;
  employerMatch: number;
  investmentGrowth: number;
  endingBalance: number;
  realEndingBalance: number;
  cumulativeEmployee: number;
  cumulativeMatch: number;
  cumulativePrincipal: number;
  cappedByIrs: boolean;
}

export interface GrowthResult {
  valid: boolean;
  yearsToGrow: number;
  endingBalance: number;
  realEndingBalance: number;
  totalEmployee: number;
  totalMatch: number;
  totalGrowth: number;
  safe4PctAnnual: number;
  safe4PctMonthly: number;
  realSafe4PctMonthly: number;
  rows: GrowthYearRow[];
}

export function simulate401kGrowth(input: GrowthInput): GrowthResult {
  const currentAge = Math.max(18, Math.min(85, Math.round(input.currentAge)));
  const retirementAge = Math.max(currentAge, Math.min(95, Math.round(input.retirementAge)));
  const years = retirementAge - currentAge;
  const r = Math.max(-20, input.annualReturnPct) / 100;
  const infl = Math.max(0, input.inflationPct) / 100;
  const salGrowth = Math.max(0, input.salaryGrowthPct) / 100;

  if (years <= 0) {
    const bal = Math.max(0, input.currentBalance);
    return {
      valid: bal > 0,
      yearsToGrow: 0,
      endingBalance: bal,
      realEndingBalance: bal,
      totalEmployee: 0,
      totalMatch: 0,
      totalGrowth: 0,
      safe4PctAnnual: bal * 0.04,
      safe4PctMonthly: (bal * 0.04) / 12,
      realSafe4PctMonthly: (bal * 0.04) / 12,
      rows: [],
    };
  }

  let balance = Math.max(0, input.currentBalance);
  let salary = Math.max(0, input.annualSalary);
  let cumEmp = 0;
  let cumMatch = 0;
  let totalGrowth = 0;
  const rows: GrowthYearRow[] = [];
  const startBal = balance;

  for (let y = 1; y <= years; y++) {
    const age = currentAge + y;
    const rawEmployee = salary * (Math.max(0, input.employeePct) / 100);
    const shouldCap = input.applyIrsCap && input.currencyCode === 'USD';
    const irsLimit = shouldCap ? getIrsLimitForAge(age) * Math.pow(1 + infl, y - 1) : Infinity;
    const employeeContribution = Math.min(rawEmployee, irsLimit);
    const cappedByIrs = shouldCap && rawEmployee > irsLimit;

    // Employer matches `employerMatchPct` of employee deferrals up to `employerMatchCapPct` of salary
    const matchableSalaryPct = Math.min(
      Math.max(0, input.employeePct),
      Math.max(0, input.employerMatchCapPct)
    );
    const rawMatch =
      salary * (matchableSalaryPct / 100) * (Math.max(0, input.employerMatchPct) / 100);
    const employerMatch = shouldCap
      ? Math.min(rawMatch, (salary * input.employerMatchCapPct) / 100)
      : rawMatch;

    const totalContrib = employeeContribution + employerMatch;
    // Monthly compounding approximation: mid-year average for contributions
    const growth = balance * r + totalContrib * (r / 2);
    balance = Math.max(0, balance + totalContrib + growth);

    cumEmp += employeeContribution;
    cumMatch += employerMatch;
    totalGrowth += growth;

    const realEndingBalance = balance / Math.pow(1 + infl, y);
    rows.push({
      age,
      yearIndex: y,
      salary,
      employeeContribution,
      employerMatch,
      investmentGrowth: growth,
      endingBalance: balance,
      realEndingBalance,
      cumulativeEmployee: cumEmp,
      cumulativeMatch: cumMatch,
      cumulativePrincipal: startBal + cumEmp + cumMatch,
      cappedByIrs,
    });

    salary *= 1 + salGrowth;
  }

  const realEndingBalance = balance / Math.pow(1 + infl, years);
  return {
    valid: true,
    yearsToGrow: years,
    endingBalance: balance,
    realEndingBalance,
    totalEmployee: cumEmp,
    totalMatch: cumMatch,
    totalGrowth,
    safe4PctAnnual: balance * 0.04,
    safe4PctMonthly: (balance * 0.04) / 12,
    realSafe4PctMonthly: (realEndingBalance * 0.04) / 12,
    rows,
  };
}

export interface LongevityInput {
  startingNestEgg: number;
  retirementAge: number;
  monthlySpendingToday: number;
  monthlySocialSecurity: number;
  monthlyPension: number;
  annualReturnPct: number;
  inflationPct: number;
  withdrawalTaxPct: number;
}

export interface LongevityRow {
  age: number;
  annualSpendingNeeded: number;
  annualGuaranteedIncome: number;
  annualPortfolioWithdrawal: number;
  endingBalance: number;
}

export interface LongevityResult {
  valid: boolean;
  runsOutAge: number | null; // null if lasts past age 105
  yearsLasted: number;
  balanceAt90: number;
  balanceAt95: number;
  balanceAt100: number;
  monthlyGapYear1: number;
  rows: LongevityRow[];
}

export function simulateLongevity(input: LongevityInput): LongevityResult {
  const startBal = Math.max(0, input.startingNestEgg);
  const startAge = Math.max(40, Math.min(90, Math.round(input.retirementAge)));
  if (startBal <= 0 && input.monthlySpendingToday <= 0) {
    return {
      valid: false,
      runsOutAge: null,
      yearsLasted: 0,
      balanceAt90: 0,
      balanceAt95: 0,
      balanceAt100: 0,
      monthlyGapYear1: 0,
      rows: [],
    };
  }

  const monthlyReturn = Math.max(-0.2, input.annualReturnPct / 100) / 12;
  const infl = Math.max(0, input.inflationPct) / 100;
  const taxKeep = Math.max(0.1, 1 - Math.min(60, Math.max(0, input.withdrawalTaxPct)) / 100);
  const maxAge = 105;

  let balance = startBal;
  let runsOutAge: number | null = null;
  let monthsLasted = 0;
  const rows: LongevityRow[] = [];

  const monthlyNetGapStart = Math.max(
    0,
    Math.max(0, input.monthlySpendingToday) -
      Math.max(0, input.monthlySocialSecurity) -
      Math.max(0, input.monthlyPension)
  );
  const monthlyGapYear1 = monthlyNetGapStart / taxKeep;

  for (let age = startAge; age <= maxAge; age++) {
    const yearOffset = age - startAge;
    const inflFactor = Math.pow(1 + infl, yearOffset);
    const annualSpend = Math.max(0, input.monthlySpendingToday) * 12 * inflFactor;
    const annualGuaranteed =
      (Math.max(0, input.monthlySocialSecurity) + Math.max(0, input.monthlyPension)) *
      12 *
      inflFactor;
    const netGapMonthly = Math.max(0, (annualSpend - annualGuaranteed) / 12);
    const grossWithdrawMonthly = netGapMonthly / taxKeep;
    let withdrawnThisYear = 0;

    for (let m = 0; m < 12; m++) {
      if (balance <= 0.01 && grossWithdrawMonthly > 0) {
        balance = 0;
        if (runsOutAge === null) {
          runsOutAge = age + m / 12;
        }
        break;
      }
      balance = balance * (1 + monthlyReturn);
      const draw = Math.min(balance, grossWithdrawMonthly);
      balance = Math.max(0, balance - draw);
      withdrawnThisYear += draw;
      monthsLasted += 1;
      if (balance <= 0.01 && runsOutAge === null && grossWithdrawMonthly > 0) {
        balance = 0;
        runsOutAge = age + (m + 1) / 12;
        break;
      }
    }

    rows.push({
      age,
      annualSpendingNeeded: annualSpend,
      annualGuaranteedIncome: annualGuaranteed,
      annualPortfolioWithdrawal: withdrawnThisYear,
      endingBalance: balance,
    });
  }

  const getBal = (targetAge: number) =>
    rows.find((r) => r.age === targetAge)?.endingBalance ??
    (runsOutAge && runsOutAge < targetAge ? 0 : startBal);

  return {
    valid: true,
    runsOutAge,
    yearsLasted: Math.round((monthsLasted / 12) * 10) / 10,
    balanceAt90: getBal(90),
    balanceAt95: getBal(95),
    balanceAt100: getBal(100),
    monthlyGapYear1,
    rows,
  };
}

export interface RothVsTradResult {
  grossAnnualContribution: number;
  years: number;
  tradPreTaxBalance: number;
  tradAfterTaxBalance: number;
  rothContributionAfterTax: number;
  rothTaxFreeBalance: number;
  winner: 'roth' | 'traditional' | 'tie';
  advantageAmount: number;
}

export function compareTraditionalVsRoth(
  grossAnnualContribution: number,
  years: number,
  annualReturnPct: number,
  currentTaxPct: number,
  retirementTaxPct: number
): RothVsTradResult {
  const safeGross = Math.max(0, grossAnnualContribution);
  const n = Math.max(1, Math.round(years));
  const r = Math.max(0, annualReturnPct) / 100;
  const curTax = Math.min(60, Math.max(0, currentTaxPct)) / 100;
  const retTax = Math.min(60, Math.max(0, retirementTaxPct)) / 100;

  const fvFactor = r === 0 ? n : (Math.pow(1 + r, n) - 1) / r;
  const tradPreTaxBalance = safeGross * fvFactor;
  const tradAfterTaxBalance = tradPreTaxBalance * (1 - retTax);

  const rothContributionAfterTax = safeGross * (1 - curTax);
  const rothTaxFreeBalance = rothContributionAfterTax * fvFactor;

  const diff = rothTaxFreeBalance - tradAfterTaxBalance;
  const winner: RothVsTradResult['winner'] =
    Math.abs(diff) < 1 ? 'tie' : diff > 0 ? 'roth' : 'traditional';

  return {
    grossAnnualContribution: safeGross,
    years: n,
    tradPreTaxBalance,
    tradAfterTaxBalance,
    rothContributionAfterTax,
    rothTaxFreeBalance,
    winner,
    advantageAmount: Math.abs(diff),
  };
}

export function getScaledRetirementExample(currencyCode: string) {
  const s = getCurrencyMeta(currencyCode).scale;
  return {
    currentAge: 32,
    retirementAge: 65,
    currentBalance: Math.round(45000 * s),
    annualSalary: Math.round(85000 * s),
    salaryGrowthPct: 3,
    employeePct: 10,
    employerMatchPct: 100,
    employerMatchCapPct: 4,
    annualReturnPct: 7,
    inflationPct: 2.5,
    monthlySpendingToday: Math.round(5200 * s),
    monthlySocialSecurity: Math.round(2100 * s),
    monthlyPension: 0,
    retireReturnPct: 5,
    withdrawalTaxPct: 15,
    currentTaxPct: 22,
    retirementTaxPct: 18,
    rothGrossAnnual: Math.round(12000 * s),
  };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return /[",]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function buildGrowthCsv(
  rows: GrowthYearRow[],
  headers: {
    age: string;
    salary: string;
    employee: string;
    match: string;
    growth: string;
    nominal: string;
    real: string;
  }
): string {
  const lines = [
    [
      headers.age,
      headers.salary,
      headers.employee,
      headers.match,
      headers.growth,
      headers.nominal,
      headers.real,
    ]
      .map(escapeCsvCell)
      .join(','),
  ];
  for (const r of rows) {
    lines.push(
      [
        r.age,
        Math.round(r.salary),
        Math.round(r.employeeContribution),
        Math.round(r.employerMatch),
        Math.round(r.investmentGrowth),
        Math.round(r.endingBalance),
        Math.round(r.realEndingBalance),
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return `\uFEFF${lines.join('\r\n')}`;
}
