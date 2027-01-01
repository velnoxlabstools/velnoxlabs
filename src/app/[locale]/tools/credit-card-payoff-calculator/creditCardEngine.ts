export interface CurrencyMeta {
  code: string;
  symbol: string;
  decimals: number;
  label: string;
  minFloor: number;
  scale: number;
}

export const CURRENCIES: CurrencyMeta[] = [
  { code: 'USD', symbol: '$', decimals: 2, label: 'USD ($)', minFloor: 25, scale: 1 },
  { code: 'EUR', symbol: '€', decimals: 2, label: 'EUR (€)', minFloor: 25, scale: 1 },
  { code: 'GBP', symbol: '£', decimals: 2, label: 'GBP (£)', minFloor: 25, scale: 1 },
  { code: 'CAD', symbol: 'CA$', decimals: 2, label: 'CAD (CA$)', minFloor: 25, scale: 1 },
  { code: 'AUD', symbol: 'A$', decimals: 2, label: 'AUD (A$)', minFloor: 25, scale: 1 },
  { code: 'NZD', symbol: 'NZ$', decimals: 2, label: 'NZD (NZ$)', minFloor: 25, scale: 1 },
  { code: 'CHF', symbol: 'CHF', decimals: 2, label: 'CHF', minFloor: 25, scale: 1 },
  { code: 'INR', symbol: '₹', decimals: 2, label: 'INR (₹)', minFloor: 500, scale: 80 },
  { code: 'JPY', symbol: '¥', decimals: 0, label: 'JPY (¥)', minFloor: 3000, scale: 150 },
  { code: 'KRW', symbol: '₩', decimals: 0, label: 'KRW (₩)', minFloor: 30000, scale: 1300 },
  { code: 'CNY', symbol: '¥', decimals: 2, label: 'CNY (¥)', minFloor: 150, scale: 7 },
  { code: 'BRL', symbol: 'R$', decimals: 2, label: 'BRL (R$)', minFloor: 100, scale: 5 },
  { code: 'MXN', symbol: 'MX$', decimals: 2, label: 'MXN (MX$)', minFloor: 400, scale: 18 },
  { code: 'SGD', symbol: 'S$', decimals: 2, label: 'SGD (S$)', minFloor: 30, scale: 1 },
  { code: 'RUB', symbol: '₽', decimals: 2, label: 'RUB (₽)', minFloor: 2000, scale: 90 },
];

export const MAX_MONTHS = 600; // 50-year hard safety cap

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
    const fixed = safe.toFixed(meta.decimals);
    return `${meta.symbol}${fixed}`;
  }
}

export function formatMoneyCompact(amount: number, currencyCode: string, locale: string): string {
  const meta = getCurrencyMeta(currencyCode);
  const safe = Number.isFinite(amount) ? amount : 0;
  const maxFrac = Math.abs(safe) >= 1000 || meta.decimals === 0 ? 0 : meta.decimals;
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: meta.code,
      minimumFractionDigits: 0,
      maximumFractionDigits: maxFrac,
    }).format(safe);
  } catch {
    return `${meta.symbol}${Math.round(safe)}`;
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

export function roundToDecimals(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

export type SingleCalcMode = 'fixed' | 'target';
export type PayoffStrategy = 'avalanche' | 'snowball';
export type MinPaymentRule = 'pct_of_balance' | 'interest_plus_1pct';

export interface SingleCardInput {
  balance: number;
  aprPct: number;
  mode: SingleCalcMode;
  monthlyPayment: number;
  extraMonthly: number;
  lumpSum: number;
  lumpSumMonth: number;
  targetMonths: number;
  minPct?: number;
  minFloor?: number;
  decimals?: number;
  baseDate?: Date;
}

export interface SingleScheduleRow {
  month: number;
  year: number;
  openingBalance: number;
  payment: number;
  extraPayment: number;
  interest: number;
  principal: number;
  endingBalance: number;
  cumulativeInterest: number;
  cumulativePaid: number;
}

export interface YearlyScheduleRow {
  year: number;
  payment: number;
  extraPayment: number;
  interest: number;
  principal: number;
  endingBalance: number;
  cumulativeInterest: number;
}

export interface SingleCardSimulation {
  valid: boolean;
  neverPaysOff: boolean;
  capped: boolean;
  requiredMonthlyPayment: number;
  firstMonthInterest: number;
  minimumRequiredPayment: number;
  months: number;
  totalPaid: number;
  totalInterest: number;
  totalExtraPaid: number;
  interestToPrincipalPct: number;
  baselineMonths: number;
  baselineTotalInterest: number;
  baselineTotalPaid: number;
  baselineCapped: boolean;
  baselineNeverPaysOff: boolean;
  baselineCurve: number[];
  acceleratedCurve: number[];
  monthsSaved: number;
  interestSaved: number;
  monthlySchedule: SingleScheduleRow[];
  yearlySchedule: YearlyScheduleRow[];
}

function runFixedStream(
  startBalance: number,
  monthlyRate: number,
  basePayment: number,
  extraMonthly: number,
  lumpSum: number,
  lumpSumMonth: number,
  decimals: number
): {
  schedule: SingleScheduleRow[];
  curve: number[];
  totalPaid: number;
  totalInterest: number;
  totalExtraPaid: number;
  neverPaysOff: boolean;
  capped: boolean;
} {
  let balance = startBalance;
  let cumulativeInterest = 0;
  let cumulativePaid = 0;
  let totalExtraPaid = 0;
  const schedule: SingleScheduleRow[] = [];
  const curve: number[] = [startBalance];

  const firstInterest = balance * monthlyRate;
  const firstEffectivePayment = basePayment + extraMonthly + (lumpSumMonth === 1 ? lumpSum : 0);

  if (
    basePayment + extraMonthly <= firstInterest + 1e-9 &&
    !(lumpSum > 0 && lumpSumMonth >= 1 && firstEffectivePayment >= balance + firstInterest)
  ) {
    // Even check if lump sum alone clears it in month 1; otherwise never pays off sustainably
    return {
      schedule: [],
      curve: [startBalance],
      totalPaid: 0,
      totalInterest: 0,
      totalExtraPaid: 0,
      neverPaysOff: true,
      capped: false,
    };
  }

  let capped = false;
  for (let m = 1; m <= MAX_MONTHS && balance > 0.005; m++) {
    const opening = balance;
    const interest = balance * monthlyRate;
    const amountDue = balance + interest;

    const scheduledBase = Math.min(amountDue, Math.max(0, basePayment));
    const remainingAfterBase = Math.max(0, amountDue - scheduledBase);

    const plannedExtra =
      Math.max(0, extraMonthly) + (lumpSum > 0 && m === Math.round(lumpSumMonth) ? lumpSum : 0);
    const actualExtra = Math.min(remainingAfterBase, plannedExtra);

    const totalPayment = scheduledBase + actualExtra;
    const principal = Math.max(0, totalPayment - interest);

    balance = Math.max(0, amountDue - totalPayment);
    // Avoid lingering sub-cent floating residue
    if (balance < 0.01) {
      balance = 0;
    }

    cumulativeInterest += interest;
    cumulativePaid += totalPayment;
    totalExtraPaid += actualExtra;

    schedule.push({
      month: m,
      year: Math.ceil(m / 12),
      openingBalance: roundToDecimals(opening, decimals),
      payment: roundToDecimals(totalPayment, decimals),
      extraPayment: roundToDecimals(actualExtra, decimals),
      interest: roundToDecimals(interest, decimals),
      principal: roundToDecimals(principal, decimals),
      endingBalance: roundToDecimals(balance, decimals),
      cumulativeInterest: roundToDecimals(cumulativeInterest, decimals),
      cumulativePaid: roundToDecimals(cumulativePaid, decimals),
    });
    curve.push(balance);

    if (m === MAX_MONTHS && balance > 0.01) {
      capped = true;
    }
  }

  return {
    schedule,
    curve,
    totalPaid: cumulativePaid,
    totalInterest: cumulativeInterest,
    totalExtraPaid,
    neverPaysOff: false,
    capped,
  };
}

function runMinimumStream(
  startBalance: number,
  monthlyRate: number,
  minPct: number,
  minFloor: number,
  rule: MinPaymentRule = 'pct_of_balance',
  fixedExtra = 0,
  lockInitialPayment = false
): {
  months: number;
  totalPaid: number;
  totalInterest: number;
  firstPayment: number;
  curve: number[];
  capped: boolean;
} {
  let balance = startBalance;
  let totalPaid = 0;
  let totalInterest = 0;
  let firstPayment = 0;
  let lockedPayment = 0;
  const curve: number[] = [startBalance];
  let capped = false;
  let months = 0;

  for (let m = 1; m <= MAX_MONTHS && balance > 0.005; m++) {
    months = m;
    const interest = balance * monthlyRate;
    const amountDue = balance + interest;

    let minDue: number;
    if (rule === 'interest_plus_1pct') {
      minDue = Math.max(minFloor, interest + balance * 0.01);
    } else {
      minDue = Math.max(minFloor, balance * (minPct / 100));
    }

    if (m === 1) {
      lockedPayment = minDue;
      firstPayment = Math.min(amountDue, minDue + fixedExtra);
    }

    const planned = (lockInitialPayment ? lockedPayment : minDue) + fixedExtra;
    const payment = Math.min(amountDue, Math.max(0, planned));

    if (payment <= interest + 1e-9 && balance > 0.01) {
      capped = true;
      totalInterest += interest;
      totalPaid += payment;
      balance = amountDue - payment;
      curve.push(balance);
      if (m === MAX_MONTHS) break;
      continue;
    }

    balance = Math.max(0, amountDue - payment);
    if (balance < 0.01) balance = 0;
    totalInterest += interest;
    totalPaid += payment;
    curve.push(balance);

    if (m === MAX_MONTHS && balance > 0.01) {
      capped = true;
    }
  }

  return { months, totalPaid, totalInterest, firstPayment, curve, capped };
}

function buildYearlyRollup(schedule: SingleScheduleRow[], decimals: number): YearlyScheduleRow[] {
  const map = new Map<number, YearlyScheduleRow>();
  for (const row of schedule) {
    const existing = map.get(row.year);
    if (existing) {
      existing.payment = roundToDecimals(existing.payment + row.payment, decimals);
      existing.extraPayment = roundToDecimals(existing.extraPayment + row.extraPayment, decimals);
      existing.interest = roundToDecimals(existing.interest + row.interest, decimals);
      existing.principal = roundToDecimals(existing.principal + row.principal, decimals);
      existing.endingBalance = row.endingBalance;
      existing.cumulativeInterest = row.cumulativeInterest;
    } else {
      map.set(row.year, {
        year: row.year,
        payment: row.payment,
        extraPayment: row.extraPayment,
        interest: row.interest,
        principal: row.principal,
        endingBalance: row.endingBalance,
        cumulativeInterest: row.cumulativeInterest,
      });
    }
  }
  return Array.from(map.values());
}

export function solveMonthlyPaymentForTarget(
  balance: number,
  aprPct: number,
  targetMonths: number,
  decimals = 2
): number {
  if (balance <= 0 || targetMonths <= 0) return 0;
  const n = Math.max(1, Math.round(targetMonths));
  const r = Math.max(0, aprPct) / 100 / 12;
  if (r === 0) {
    const factor = Math.pow(10, decimals);
    return Math.ceil((balance / n) * factor) / factor;
  }
  const raw = (balance * r) / (1 - Math.pow(1 + r, -n));
  const factor = Math.pow(10, decimals);
  return Math.ceil(raw * factor) / factor;
}

export function simulateSingleCard(input: SingleCardInput): SingleCardSimulation {
  const balance = Math.max(0, input.balance);
  const aprPct = Math.max(0, input.aprPct);
  const monthlyRate = aprPct / 100 / 12;
  const decimals = input.decimals ?? 2;
  const firstMonthInterest = balance * monthlyRate;
  const minimumRequiredPayment =
    balance > 0
      ? Math.ceil((firstMonthInterest + 1) * Math.pow(10, decimals)) / Math.pow(10, decimals)
      : 0;

  if (balance <= 0) {
    return {
      valid: false,
      neverPaysOff: false,
      capped: false,
      requiredMonthlyPayment: 0,
      firstMonthInterest: 0,
      minimumRequiredPayment: 0,
      months: 0,
      totalPaid: 0,
      totalInterest: 0,
      totalExtraPaid: 0,
      interestToPrincipalPct: 0,
      baselineMonths: 0,
      baselineTotalInterest: 0,
      baselineTotalPaid: 0,
      baselineCapped: false,
      baselineNeverPaysOff: false,
      baselineCurve: [],
      acceleratedCurve: [],
      monthsSaved: 0,
      interestSaved: 0,
      monthlySchedule: [],
      yearlySchedule: [],
    };
  }

  const targetMonths = Math.max(1, Math.min(MAX_MONTHS, Math.round(input.targetMonths || 24)));
  const minPct = Math.max(1, input.minPct ?? 2);
  const minFloor = Math.max(0, input.minFloor ?? 25);

  if (input.mode === 'target') {
    const reqPayment = solveMonthlyPaymentForTarget(balance, aprPct, targetMonths, decimals);
    const accel = runFixedStream(balance, monthlyRate, reqPayment, 0, 0, 0, decimals);
    const minBaseline = runMinimumStream(
      balance,
      monthlyRate,
      minPct,
      minFloor,
      'pct_of_balance',
      0,
      false
    );

    return {
      valid: true,
      neverPaysOff: accel.neverPaysOff,
      capped: accel.capped,
      requiredMonthlyPayment: reqPayment,
      firstMonthInterest,
      minimumRequiredPayment,
      months: accel.schedule.length,
      totalPaid: accel.totalPaid,
      totalInterest: accel.totalInterest,
      totalExtraPaid: 0,
      interestToPrincipalPct: (accel.totalInterest / balance) * 100,
      baselineMonths: minBaseline.months,
      baselineTotalInterest: minBaseline.totalInterest,
      baselineTotalPaid: minBaseline.totalPaid,
      baselineCapped: minBaseline.capped,
      baselineNeverPaysOff: false,
      baselineCurve: minBaseline.curve,
      acceleratedCurve: accel.curve,
      monthsSaved: Math.max(0, minBaseline.months - accel.schedule.length),
      interestSaved: Math.max(0, minBaseline.totalInterest - accel.totalInterest),
      monthlySchedule: accel.schedule,
      yearlySchedule: buildYearlyRollup(accel.schedule, decimals),
    };
  }

  // Fixed monthly payment mode
  const basePay = Math.max(0, input.monthlyPayment);
  const extra = Math.max(0, input.extraMonthly);
  const lump = Math.max(0, input.lumpSum);
  const lumpMonth = Math.max(1, Math.round(input.lumpSumMonth || 1));

  const accel = runFixedStream(balance, monthlyRate, basePay, extra, lump, lumpMonth, decimals);
  const hasExtra = extra > 0 || lump > 0;

  let baselineMonths = accel.schedule.length;
  let baselineTotalInterest = accel.totalInterest;
  let baselineTotalPaid = accel.totalPaid;
  let baselineCapped = accel.capped;
  let baselineNeverPaysOff = accel.neverPaysOff;
  let baselineCurve = accel.curve;

  if (hasExtra) {
    const baseRun = runFixedStream(balance, monthlyRate, basePay, 0, 0, 0, decimals);
    if (!baseRun.neverPaysOff) {
      baselineMonths = baseRun.schedule.length;
      baselineTotalInterest = baseRun.totalInterest;
      baselineTotalPaid = baseRun.totalPaid;
      baselineCapped = baseRun.capped;
      baselineNeverPaysOff = false;
      baselineCurve = baseRun.curve;
    } else {
      const minRun = runMinimumStream(
        balance,
        monthlyRate,
        minPct,
        minFloor,
        'pct_of_balance',
        0,
        false
      );
      baselineMonths = minRun.months;
      baselineTotalInterest = minRun.totalInterest;
      baselineTotalPaid = minRun.totalPaid;
      baselineCapped = minRun.capped;
      baselineNeverPaysOff = true;
      baselineCurve = minRun.curve;
    }
  } else {
    const minRun = runMinimumStream(
      balance,
      monthlyRate,
      minPct,
      minFloor,
      'pct_of_balance',
      0,
      false
    );
    baselineMonths = minRun.months;
    baselineTotalInterest = minRun.totalInterest;
    baselineTotalPaid = minRun.totalPaid;
    baselineCapped = minRun.capped;
    baselineNeverPaysOff = false;
    baselineCurve = minRun.curve;
  }

  return {
    valid: true,
    neverPaysOff: accel.neverPaysOff,
    capped: accel.capped,
    requiredMonthlyPayment: basePay + extra,
    firstMonthInterest,
    minimumRequiredPayment,
    months: accel.schedule.length,
    totalPaid: accel.totalPaid,
    totalInterest: accel.totalInterest,
    totalExtraPaid: accel.totalExtraPaid,
    interestToPrincipalPct: balance > 0 ? (accel.totalInterest / balance) * 100 : 0,
    baselineMonths,
    baselineTotalInterest,
    baselineTotalPaid,
    baselineCapped,
    baselineNeverPaysOff,
    baselineCurve,
    acceleratedCurve: accel.curve,
    monthsSaved: accel.neverPaysOff ? 0 : Math.max(0, baselineMonths - accel.schedule.length),
    interestSaved: accel.neverPaysOff
      ? 0
      : Math.max(0, baselineTotalInterest - accel.totalInterest),
    monthlySchedule: accel.schedule,
    yearlySchedule: buildYearlyRollup(accel.schedule, decimals),
  };
}

export interface CreditCardItem {
  id: string;
  name: string;
  balance: number;
  aprPct: number;
  minPayment: number;
}

export interface CardPayoffSummary {
  id: string;
  name: string;
  startingBalance: number;
  aprPct: number;
  payoffOrder: number;
  payoffMonth: number;
  totalInterest: number;
  totalPaid: number;
}

export interface MultiScheduleRow {
  month: number;
  year: number;
  totalPayment: number;
  totalInterest: number;
  totalPrincipal: number;
  endingTotalBalance: number;
  focusCardName: string;
  paidOffThisMonth: string[];
}

export interface MultiCardSimulation {
  valid: boolean;
  strategy: PayoffStrategy;
  cannotPayOff: boolean;
  capped: boolean;
  startingTotalBalance: number;
  monthlyBudget: number;
  months: number;
  firstCardPayoffMonth: number;
  totalPaid: number;
  totalInterest: number;
  cardSummaries: CardPayoffSummary[];
  schedule: MultiScheduleRow[];
  balanceCurve: number[];
}

export function simulateMultiCards(
  rawCards: CreditCardItem[],
  extraBudget: number,
  strategy: PayoffStrategy,
  decimals = 2
): MultiCardSimulation {
  const activeCards = rawCards
    .filter((c) => c.balance > 0)
    .map((c) => ({
      ...c,
      balance: Math.max(0, c.balance),
      aprPct: Math.max(0, c.aprPct),
      minPayment: Math.max(0, c.minPayment),
      remaining: Math.max(0, c.balance),
      interestPaid: 0,
      totalPaid: 0,
      payoffMonth: 0,
      payoffOrder: 0,
    }));

  const startingTotalBalance = activeCards.reduce((sum, c) => sum + c.balance, 0);
  const sumMinimums = activeCards.reduce((sum, c) => sum + c.minPayment, 0);
  const safeExtra = Math.max(0, extraBudget);
  const totalMonthlyBudget = sumMinimums + safeExtra;

  if (activeCards.length === 0 || startingTotalBalance <= 0) {
    return {
      valid: false,
      strategy,
      cannotPayOff: false,
      capped: false,
      startingTotalBalance: 0,
      monthlyBudget: 0,
      months: 0,
      firstCardPayoffMonth: 0,
      totalPaid: 0,
      totalInterest: 0,
      cardSummaries: [],
      schedule: [],
      balanceCurve: [],
    };
  }

  const firstMonthTotalInterest = activeCards.reduce(
    (sum, c) => sum + c.remaining * (c.aprPct / 100 / 12),
    0
  );

  if (totalMonthlyBudget <= firstMonthTotalInterest + 1e-9) {
    return {
      valid: true,
      strategy,
      cannotPayOff: true,
      capped: false,
      startingTotalBalance,
      monthlyBudget: totalMonthlyBudget,
      months: 0,
      firstCardPayoffMonth: 0,
      totalPaid: 0,
      totalInterest: 0,
      cardSummaries: activeCards.map((c, idx) => ({
        id: c.id,
        name: c.name,
        startingBalance: c.balance,
        aprPct: c.aprPct,
        payoffOrder: idx + 1,
        payoffMonth: 0,
        totalInterest: 0,
        totalPaid: 0,
      })),
      schedule: [],
      balanceCurve: [startingTotalBalance],
    };
  }

  const sortActive = (list: typeof activeCards) =>
    [...list].sort((a, b) => {
      if (strategy === 'avalanche') {
        if (Math.abs(b.aprPct - a.aprPct) > 1e-6) return b.aprPct - a.aprPct;
        return a.remaining - b.remaining;
      }
      if (Math.abs(a.remaining - b.remaining) > 1e-6) return a.remaining - b.remaining;
      return b.aprPct - a.aprPct;
    });

  const schedule: MultiScheduleRow[] = [];
  const balanceCurve: number[] = [startingTotalBalance];
  let orderCounter = 0;
  let totalPaidAll = 0;
  let totalInterestAll = 0;
  let firstCardPayoffMonth = 0;
  let capped = false;

  for (let m = 1; m <= MAX_MONTHS; m++) {
    const alive = activeCards.filter((c) => c.remaining > 0.005);
    if (alive.length === 0) break;

    const ordered = sortActive(alive);
    const focusCardName = ordered[0].name;

    let monthInterest = 0;
    let monthPayment = 0;
    const paidOffThisMonth: string[] = [];

    // 1. Accrue interest for every active card
    for (const c of alive) {
      const interest = c.remaining * (c.aprPct / 100 / 12);
      c.remaining += interest;
      c.interestPaid += interest;
      monthInterest += interest;
    }

    // 2. Pay required minimum on each active card (true rollover pool keeps totalMonthlyBudget constant!)
    let budgetLeft = totalMonthlyBudget;
    for (const c of ordered) {
      const due = Math.min(c.remaining, Math.max(0, c.minPayment), budgetLeft);
      if (due > 0) {
        c.remaining -= due;
        c.totalPaid += due;
        monthPayment += due;
        budgetLeft -= due;
      }
    }

    // 3. Apply remaining pool (extraBudget + freed minimums from paid-off cards) in priority order
    for (const c of ordered) {
      if (budgetLeft <= 0.001) break;
      if (c.remaining <= 0.005) continue;
      const extraPay = Math.min(c.remaining, budgetLeft);
      c.remaining -= extraPay;
      c.totalPaid += extraPay;
      monthPayment += extraPay;
      budgetLeft -= extraPay;
    }

    // 4. Mark any cards cleared this month
    for (const c of alive) {
      if (c.remaining < 0.01) {
        c.remaining = 0;
        if (c.payoffMonth === 0) {
          orderCounter += 1;
          c.payoffMonth = m;
          c.payoffOrder = orderCounter;
          paidOffThisMonth.push(c.name);
          if (firstCardPayoffMonth === 0) firstCardPayoffMonth = m;
        }
      }
    }

    const endingTotal = activeCards.reduce((sum, c) => sum + c.remaining, 0);
    const monthPrincipal = Math.max(0, monthPayment - monthInterest);

    totalPaidAll += monthPayment;
    totalInterestAll += monthInterest;

    schedule.push({
      month: m,
      year: Math.ceil(m / 12),
      totalPayment: roundToDecimals(monthPayment, decimals),
      totalInterest: roundToDecimals(monthInterest, decimals),
      totalPrincipal: roundToDecimals(monthPrincipal, decimals),
      endingTotalBalance: roundToDecimals(endingTotal, decimals),
      focusCardName,
      paidOffThisMonth,
    });
    balanceCurve.push(endingTotal);

    if (m === MAX_MONTHS && endingTotal > 0.01) {
      capped = true;
    }
  }

  const cardSummaries: CardPayoffSummary[] = activeCards
    .map((c) => ({
      id: c.id,
      name: c.name,
      startingBalance: c.balance,
      aprPct: c.aprPct,
      payoffOrder: c.payoffOrder || 999,
      payoffMonth: c.payoffMonth,
      totalInterest: roundToDecimals(c.interestPaid, decimals),
      totalPaid: roundToDecimals(c.totalPaid, decimals),
    }))
    .sort((a, b) => a.payoffOrder - b.payoffOrder);

  return {
    valid: true,
    strategy,
    cannotPayOff: false,
    capped,
    startingTotalBalance,
    monthlyBudget: totalMonthlyBudget,
    months: schedule.length,
    firstCardPayoffMonth,
    totalPaid: totalPaidAll,
    totalInterest: totalInterestAll,
    cardSummaries,
    schedule,
    balanceCurve,
  };
}

export interface MinTrapScenario {
  id: 'min_only' | 'fixed_initial' | 'plus_small' | 'plus_medium' | 'plus_large';
  monthlyStart: number;
  fixedAmount: number;
  months: number;
  totalInterest: number;
  totalPaid: number;
  interestSavedVsMin: number;
  monthsSavedVsMin: number;
  capped: boolean;
}

export function simulateMinimumTrapScenarios(
  balance: number,
  aprPct: number,
  minPct: number,
  minFloor: number,
  rule: MinPaymentRule,
  currencyScale: number
): MinTrapScenario[] {
  const safeBalance = Math.max(0, balance);
  if (safeBalance <= 0) return [];
  const monthlyRate = Math.max(0, aprPct) / 100 / 12;

  const base = runMinimumStream(safeBalance, monthlyRate, minPct, minFloor, rule, 0, false);
  const fixedInit = runMinimumStream(safeBalance, monthlyRate, minPct, minFloor, rule, 0, true);

  const stepSmall = Math.round(50 * currencyScale);
  const stepMed = Math.round(100 * currencyScale);
  const stepLarge = Math.round(250 * currencyScale);

  const sSmall = runMinimumStream(
    safeBalance,
    monthlyRate,
    minPct,
    minFloor,
    rule,
    stepSmall,
    true
  );
  const sMed = runMinimumStream(safeBalance, monthlyRate, minPct, minFloor, rule, stepMed, true);
  const sLarge = runMinimumStream(
    safeBalance,
    monthlyRate,
    minPct,
    minFloor,
    rule,
    stepLarge,
    true
  );

  const buildRow = (
    id: MinTrapScenario['id'],
    res: ReturnType<typeof runMinimumStream>,
    fixedAmount: number
  ): MinTrapScenario => ({
    id,
    monthlyStart: res.firstPayment,
    fixedAmount,
    months: res.months,
    totalInterest: res.totalInterest,
    totalPaid: res.totalPaid,
    interestSavedVsMin: Math.max(0, base.totalInterest - res.totalInterest),
    monthsSavedVsMin: Math.max(0, base.months - res.months),
    capped: res.capped,
  });

  return [
    buildRow('min_only', base, 0),
    buildRow('fixed_initial', fixedInit, 0),
    buildRow('plus_small', sSmall, stepSmall),
    buildRow('plus_medium', sMed, stepMed),
    buildRow('plus_large', sLarge, stepLarge),
  ];
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  const trimmed = str.replace(/\r?\n/g, ' ');
  // Guard Excel formula injection on untrusted card names
  const safe = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  if (/[",]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildSingleScheduleCsv(
  rows: SingleScheduleRow[],
  headers: {
    month: string;
    date: string;
    openingBalance: string;
    payment: string;
    extraPayment: string;
    interest: string;
    principal: string;
    endingBalance: string;
    cumulativeInterest: string;
  },
  locale: string
): string {
  const lines: string[] = [
    [
      headers.month,
      headers.date,
      headers.openingBalance,
      headers.payment,
      headers.extraPayment,
      headers.interest,
      headers.principal,
      headers.endingBalance,
      headers.cumulativeInterest,
    ]
      .map(escapeCsvCell)
      .join(','),
  ];

  for (const r of rows) {
    lines.push(
      [
        r.month,
        formatPayoffDate(r.month, locale),
        r.openingBalance,
        r.payment,
        r.extraPayment,
        r.interest,
        r.principal,
        r.endingBalance,
        r.cumulativeInterest,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return `\uFEFF${lines.join('\r\n')}`;
}

export function buildMultiScheduleCsv(
  rows: MultiScheduleRow[],
  headers: {
    month: string;
    date: string;
    focusCard: string;
    payment: string;
    interest: string;
    principal: string;
    endingBalance: string;
    paidOff: string;
  },
  locale: string
): string {
  const lines: string[] = [
    [
      headers.month,
      headers.date,
      headers.focusCard,
      headers.payment,
      headers.interest,
      headers.principal,
      headers.endingBalance,
      headers.paidOff,
    ]
      .map(escapeCsvCell)
      .join(','),
  ];

  for (const r of rows) {
    lines.push(
      [
        r.month,
        formatPayoffDate(r.month, locale),
        r.focusCardName,
        r.totalPayment,
        r.totalInterest,
        r.totalPrincipal,
        r.endingTotalBalance,
        r.paidOffThisMonth.join('; '),
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return `\uFEFF${lines.join('\r\n')}`;
}

export function getScaledSingleExample(currencyCode: string) {
  const meta = getCurrencyMeta(currencyCode);
  const s = meta.scale;
  return {
    balance: Math.round(6500 * s),
    apr: 21.99,
    monthlyPayment: Math.round(220 * s),
    extraMonthly: Math.round(80 * s),
    lumpSum: Math.round(500 * s),
    lumpSumMonth: 6,
    targetMonths: 24,
    minFloor: meta.minFloor,
  };
}

export function getScaledMultiExample(currencyCode: string): {
  cards: CreditCardItem[];
  extraBudget: number;
} {
  const s = getCurrencyMeta(currencyCode).scale;
  return {
    cards: [
      {
        id: 'ex-1',
        name: 'Store Rewards Card',
        balance: Math.round(1400 * s),
        aprPct: 27.99,
        minPayment: Math.round(45 * s),
      },
      {
        id: 'ex-2',
        name: 'Everyday Cashback',
        balance: Math.round(3800 * s),
        aprPct: 22.49,
        minPayment: Math.round(95 * s),
      },
      {
        id: 'ex-3',
        name: 'Travel Visa',
        balance: Math.round(6200 * s),
        aprPct: 18.99,
        minPayment: Math.round(140 * s),
      },
    ],
    extraBudget: Math.round(200 * s),
  };
}
