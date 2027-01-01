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

export type UnitFamily = 'weight' | 'volume' | 'count' | 'length';

export interface UnitDef {
  id: string;
  family: UnitFamily;
  toBase: number; // weight -> g, volume -> ml, count -> pc, length -> m
  label: string;
}

export const UNITS: UnitDef[] = [
  // Weight (base: gram)
  { id: 'g', family: 'weight', toBase: 1, label: 'g' },
  { id: 'kg', family: 'weight', toBase: 1000, label: 'kg' },
  { id: 'oz', family: 'weight', toBase: 28.349523125, label: 'oz' },
  { id: 'lb', family: 'weight', toBase: 453.59237, label: 'lb' },
  // Volume (base: ml)
  { id: 'ml', family: 'volume', toBase: 1, label: 'ml' },
  { id: 'l', family: 'volume', toBase: 1000, label: 'L' },
  { id: 'floz', family: 'volume', toBase: 29.5735295625, label: 'fl oz' },
  { id: 'pt', family: 'volume', toBase: 473.176473, label: 'pt' },
  { id: 'qt', family: 'volume', toBase: 946.352946, label: 'qt' },
  { id: 'gal', family: 'volume', toBase: 3785.411784, label: 'gal' },
  // Count (base: piece)
  { id: 'pc', family: 'count', toBase: 1, label: 'pcs' },
  { id: 'dozen', family: 'count', toBase: 12, label: 'doz' },
  // Length (base: meter)
  { id: 'cm', family: 'length', toBase: 0.01, label: 'cm' },
  { id: 'm', family: 'length', toBase: 1, label: 'm' },
  { id: 'in', family: 'length', toBase: 0.0254, label: 'in' },
  { id: 'ft', family: 'length', toBase: 0.3048, label: 'ft' },
  { id: 'yd', family: 'length', toBase: 0.9144, label: 'yd' },
];

export const DISPLAY_BASE: Record<
  UnitFamily,
  { unitId: string; multiplier: number; label: string }
> = {
  weight: { unitId: '100g', multiplier: 100, label: '100 g' },
  volume: { unitId: '100ml', multiplier: 100, label: '100 ml' },
  count: { unitId: '1pc', multiplier: 1, label: '1 pc' },
  length: { unitId: '1m', multiplier: 1, label: '1 m' },
};

export const SECONDARY_BASE: Record<UnitFamily, { multiplier: number; label: string }> = {
  weight: { multiplier: 1000, label: '1 kg' },
  volume: { multiplier: 1000, label: '1 L' },
  count: { multiplier: 12, label: '12 pcs' },
  length: { multiplier: 10, label: '10 m' },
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

export function getUnitsForFamily(family: UnitFamily): UnitDef[] {
  return UNITS.filter((u) => u.family === family);
}

export function getUnitDef(id: string): UnitDef {
  return UNITS.find((u) => u.id === id) ?? UNITS[0];
}

export function formatMoney(
  amount: number,
  currencyCode: string,
  locale: string,
  minDec?: number,
  maxDec?: number
): string {
  const meta = getCurrencyMeta(currencyCode);
  const safe = Number.isFinite(amount) ? amount : 0;
  const max = maxDec ?? (meta.decimals === 0 ? 1 : Math.abs(safe) < 1 ? 4 : meta.decimals);
  const min = minDec ?? (meta.decimals === 0 ? 0 : Math.min(2, max));
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: meta.code,
      minimumFractionDigits: min,
      maximumFractionDigits: max,
    }).format(safe);
  } catch {
    return `${meta.symbol}${safe.toFixed(min)}`;
  }
}

export interface ProductInput {
  id: string;
  name: string;
  price: number;
  packCount: number;
  quantity: number;
  unitId: string;
  discountPct: number;
}

export interface EvaluatedProduct {
  id: string;
  name: string;
  effectivePrice: number;
  totalBaseUnits: number;
  unitPriceBase: number; // per 1 g / 1 ml / 1 pc / 1 m
  displayUnitPrice: number; // per 100 g / 100 ml / 1 pc / 1 m
  secondaryUnitPrice: number; // per 1 kg / 1 L / 12 pcs / 10 m
  valid: boolean;
  isBest: boolean;
  pctMoreExpensiveThanBest: number;
  savingsVsWorstForSameQty: number;
}

export function evaluateProducts(
  items: ProductInput[],
  family: UnitFamily
): {
  results: EvaluatedProduct[];
  bestId: string | null;
  worstId: string | null;
  maxSpreadPct: number;
} {
  const disp = DISPLAY_BASE[family];
  const sec = SECONDARY_BASE[family];
  const evaluated = items.map((item) => {
    const unit = getUnitDef(item.unitId);
    const effectivePrice =
      Math.max(0, item.price) * (1 - Math.min(100, Math.max(0, item.discountPct)) / 100);
    const totalBase = Math.max(0, item.packCount) * Math.max(0, item.quantity) * unit.toBase;
    const valid = unit.family === family && item.price > 0 && totalBase > 0;
    const unitPriceBase = valid ? effectivePrice / totalBase : 0;
    return {
      id: item.id,
      name: item.name,
      effectivePrice,
      totalBaseUnits: totalBase,
      unitPriceBase,
      displayUnitPrice: unitPriceBase * disp.multiplier,
      secondaryUnitPrice: unitPriceBase * sec.multiplier,
      valid,
      isBest: false,
      pctMoreExpensiveThanBest: 0,
      savingsVsWorstForSameQty: 0,
    };
  });

  const validItems = evaluated.filter((e) => e.valid);
  if (validItems.length === 0) {
    return { results: evaluated, bestId: null, worstId: null, maxSpreadPct: 0 };
  }

  let best = validItems[0];
  let worst = validItems[0];
  for (const v of validItems) {
    if (v.unitPriceBase < best.unitPriceBase) best = v;
    if (v.unitPriceBase > worst.unitPriceBase) worst = v;
  }

  for (const e of evaluated) {
    if (!e.valid) continue;
    e.isBest = Math.abs(e.unitPriceBase - best.unitPriceBase) < 1e-9;
    e.pctMoreExpensiveThanBest =
      best.unitPriceBase > 0
        ? ((e.unitPriceBase - best.unitPriceBase) / best.unitPriceBase) * 100
        : 0;
    e.savingsVsWorstForSameQty = Math.max(
      0,
      (worst.unitPriceBase - e.unitPriceBase) * e.totalBaseUnits
    );
  }

  const maxSpreadPct =
    best.unitPriceBase > 0
      ? ((worst.unitPriceBase - best.unitPriceBase) / best.unitPriceBase) * 100
      : 0;

  return { results: evaluated, bestId: best.id, worstId: worst.id, maxSpreadPct };
}

export function getScaledExample(family: UnitFamily, currencyCode: string): ProductInput[] {
  const s = getCurrencyMeta(currencyCode).scale;
  const r = (n: number) => (s === 1 ? Math.round(n * 100) / 100 : Math.round(n * s));
  if (family === 'weight') {
    return [
      {
        id: 'ex-1',
        name: 'A',
        price: r(4.99),
        packCount: 1,
        quantity: 500,
        unitId: 'g',
        discountPct: 0,
      },
      {
        id: 'ex-2',
        name: 'B',
        price: r(8.49),
        packCount: 1,
        quantity: 1,
        unitId: 'kg',
        discountPct: 0,
      },
      {
        id: 'ex-3',
        name: 'C',
        price: r(11.99),
        packCount: 2,
        quantity: 16,
        unitId: 'oz',
        discountPct: 10,
      },
    ];
  }
  if (family === 'volume') {
    return [
      {
        id: 'ex-1',
        name: 'A',
        price: r(3.49),
        packCount: 1,
        quantity: 500,
        unitId: 'ml',
        discountPct: 0,
      },
      {
        id: 'ex-2',
        name: 'B',
        price: r(5.99),
        packCount: 1,
        quantity: 1,
        unitId: 'l',
        discountPct: 0,
      },
      {
        id: 'ex-3',
        name: 'C',
        price: r(9.99),
        packCount: 1,
        quantity: 64,
        unitId: 'floz',
        discountPct: 0,
      },
    ];
  }
  if (family === 'count') {
    return [
      {
        id: 'ex-1',
        name: 'A',
        price: r(4.5),
        packCount: 1,
        quantity: 12,
        unitId: 'pc',
        discountPct: 0,
      },
      {
        id: 'ex-2',
        name: 'B',
        price: r(9.99),
        packCount: 1,
        quantity: 30,
        unitId: 'pc',
        discountPct: 0,
      },
      {
        id: 'ex-3',
        name: 'C',
        price: r(16.99),
        packCount: 2,
        quantity: 2,
        unitId: 'dozen',
        discountPct: 5,
      },
    ];
  }
  return [
    {
      id: 'ex-1',
      name: 'A',
      price: r(5.99),
      packCount: 1,
      quantity: 10,
      unitId: 'm',
      discountPct: 0,
    },
    {
      id: 'ex-2',
      name: 'B',
      price: r(12.49),
      packCount: 1,
      quantity: 25,
      unitId: 'm',
      discountPct: 0,
    },
    {
      id: 'ex-3',
      name: 'C',
      price: r(8.99),
      packCount: 1,
      quantity: 50,
      unitId: 'ft',
      discountPct: 0,
    },
  ];
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return /[",]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function buildUnitPriceCsv(
  rows: EvaluatedProduct[],
  headers: {
    name: string;
    effectivePrice: string;
    unitPrice: string;
    secondaryPrice: string;
    diffPct: string;
    bestLabel: string;
  }
): string {
  const lines = [
    [
      headers.name,
      headers.effectivePrice,
      headers.unitPrice,
      headers.secondaryPrice,
      headers.diffPct,
      headers.bestLabel,
    ]
      .map(escapeCsvCell)
      .join(','),
  ];
  for (const r of rows) {
    if (!r.valid) continue;
    lines.push(
      [
        r.name,
        r.effectivePrice.toFixed(2),
        r.displayUnitPrice.toFixed(4),
        r.secondaryUnitPrice.toFixed(4),
        `${r.pctMoreExpensiveThanBest.toFixed(1)}%`,
        r.isBest ? 'YES' : '',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return `\uFEFF${lines.join('\r\n')}`;
}
