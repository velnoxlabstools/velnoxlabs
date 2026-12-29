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

export type FenceMaterialId = 'wood' | 'vinyl' | 'chainLink' | 'wroughtIron' | 'aluminum';
export type LengthUnit = 'ft' | 'm';
export type InstallMode = 'pro' | 'diy';

export interface FenceMaterialPreset {
  id: FenceMaterialId;
  materialPerFt: number;
  laborPerFt: number;
  postSpacingFt: number;
  walkGateCost: number;
  doubleGateCost: number;
  removalPerFt: number;
  concreteBagsPerPost: number;
}

// Illustrative baseline USD-equivalent planning estimates per linear foot at 6 ft height
export const FENCE_MATERIALS: FenceMaterialPreset[] = [
  {
    id: 'wood',
    materialPerFt: 20,
    laborPerFt: 12,
    postSpacingFt: 8,
    walkGateCost: 260,
    doubleGateCost: 560,
    removalPerFt: 5,
    concreteBagsPerPost: 2,
  },
  {
    id: 'vinyl',
    materialPerFt: 28,
    laborPerFt: 14,
    postSpacingFt: 8,
    walkGateCost: 350,
    doubleGateCost: 750,
    removalPerFt: 5,
    concreteBagsPerPost: 2,
  },
  {
    id: 'chainLink',
    materialPerFt: 10,
    laborPerFt: 8,
    postSpacingFt: 10,
    walkGateCost: 180,
    doubleGateCost: 420,
    removalPerFt: 4,
    concreteBagsPerPost: 2,
  },
  {
    id: 'wroughtIron',
    materialPerFt: 38,
    laborPerFt: 18,
    postSpacingFt: 8,
    walkGateCost: 480,
    doubleGateCost: 1100,
    removalPerFt: 6,
    concreteBagsPerPost: 2,
  },
  {
    id: 'aluminum',
    materialPerFt: 26,
    laborPerFt: 13,
    postSpacingFt: 6,
    walkGateCost: 360,
    doubleGateCost: 790,
    removalPerFt: 5,
    concreteBagsPerPost: 2,
  },
];

export const HEIGHT_MULTIPLIER: Record<string, number> = {
  '4': 0.82,
  '5': 0.91,
  '6': 1.0,
  '8': 1.28,
};

export interface FenceInput {
  materialId: FenceMaterialId;
  length: number;
  unit: LengthUnit;
  heightFt: string; // '4' | '5' | '6' | '8'
  installMode: InstallMode;
  materialCostPerUnit: number; // per ft or per m as displayed
  laborCostPerUnit: number;
  walkGates: number;
  doubleGates: number;
  walkGateCost: number;
  doubleGateCost: number;
  wastePct: number;
  slopePct: number;
  includeRemoval: boolean;
  removalCostPerUnit: number;
  permitFee: number;
  taxPct: number;
}

export interface FenceEstimate {
  lengthFt: number;
  effectiveLengthUnit: number;
  heightMultiplier: number;
  postsNeeded: number;
  sectionsNeeded: number;
  concreteBagsNeeded: number;
  materialCost: number;
  gatesCost: number;
  laborCost: number;
  slopeSurcharge: number;
  removalCost: number;
  permitFee: number;
  subtotalBeforeTax: number;
  taxAmount: number;
  totalCost: number;
  costPerUnit: number;
  diyEstimatedTotal: number;
  proEstimatedTotal: number;
  diySavings: number;
}

const FT_PER_METER = 3.28084;

function nonNeg(v: number): number {
  return Number.isFinite(v) && v > 0 ? v : 0;
}

export function calculateFenceEstimate(raw: FenceInput): FenceEstimate {
  const length = nonNeg(raw.length);
  const lengthFt = raw.unit === 'm' ? length * FT_PER_METER : length;
  const preset = FENCE_MATERIALS.find((m) => m.id === raw.materialId) ?? FENCE_MATERIALS[0];
  const heightMult = HEIGHT_MULTIPLIER[raw.heightFt] ?? 1.0;

  const wasteFactor = 1 + nonNeg(raw.wastePct) / 100;
  const effectiveLengthUnit = length * wasteFactor;

  const walkGates = Math.floor(nonNeg(raw.walkGates));
  const doubleGates = Math.floor(nonNeg(raw.doubleGates));
  const basePosts = lengthFt > 0 ? Math.ceil(lengthFt / preset.postSpacingFt) + 1 : 0;
  const postsNeeded = basePosts > 0 ? basePosts + walkGates + doubleGates * 2 : 0;
  const sectionsNeeded = lengthFt > 0 ? Math.ceil(lengthFt / preset.postSpacingFt) : 0;
  const concreteBagsNeeded = postsNeeded * preset.concreteBagsPerPost;

  const materialCost = effectiveLengthUnit * nonNeg(raw.materialCostPerUnit) * heightMult;
  const gatesCost = walkGates * nonNeg(raw.walkGateCost) + doubleGates * nonNeg(raw.doubleGateCost);
  const baseLabor = length * nonNeg(raw.laborCostPerUnit) * heightMult;
  const slopeSurcharge = baseLabor * (nonNeg(raw.slopePct) / 100);
  const fullLaborWithSlope = baseLabor + slopeSurcharge;
  const laborCost = raw.installMode === 'pro' ? fullLaborWithSlope : 0;
  const removalCost = raw.includeRemoval ? length * nonNeg(raw.removalCostPerUnit) : 0;
  const permitFee = nonNeg(raw.permitFee);

  const subtotalBeforeTax = materialCost + gatesCost + laborCost + removalCost + permitFee;
  const taxRate = nonNeg(raw.taxPct) / 100;
  const taxAmount = (materialCost + gatesCost) * taxRate;
  const totalCost = subtotalBeforeTax + taxAmount;
  const costPerUnit = length > 0 ? totalCost / length : 0;

  // Compare DIY vs Pro side-by-side
  const diyEstimatedTotal = materialCost + gatesCost + removalCost + permitFee + taxAmount;
  const proEstimatedTotal =
    materialCost + gatesCost + fullLaborWithSlope + removalCost + permitFee + taxAmount;
  const diySavings = Math.max(0, proEstimatedTotal - diyEstimatedTotal);

  return {
    lengthFt,
    effectiveLengthUnit,
    heightMultiplier: heightMult,
    postsNeeded,
    sectionsNeeded,
    concreteBagsNeeded,
    materialCost,
    gatesCost,
    laborCost,
    slopeSurcharge,
    removalCost,
    permitFee,
    subtotalBeforeTax,
    taxAmount,
    totalCost,
    costPerUnit,
    diyEstimatedTotal,
    proEstimatedTotal,
    diySavings,
  };
}

export interface MaterialComparisonRow {
  id: FenceMaterialId;
  totalPro: number;
  totalDiy: number;
  costPerUnitPro: number;
}

export function buildMaterialComparison(raw: FenceInput): MaterialComparisonRow[] {
  const unitFactor = raw.unit === 'm' ? FT_PER_METER : 1;
  return FENCE_MATERIALS.map((mat) => {
    const est = calculateFenceEstimate({
      ...raw,
      materialId: mat.id,
      materialCostPerUnit: mat.materialPerFt * unitFactor,
      laborCostPerUnit: mat.laborPerFt * unitFactor,
      walkGateCost: mat.walkGateCost,
      doubleGateCost: mat.doubleGateCost,
      removalCostPerUnit: mat.removalPerFt * unitFactor,
      installMode: 'pro',
    });
    return {
      id: mat.id,
      totalPro: est.proEstimatedTotal,
      totalDiy: est.diyEstimatedTotal,
      costPerUnitPro: raw.length > 0 ? est.proEstimatedTotal / raw.length : 0,
    };
  });
}

export function convertLengthUnit(value: number, from: LengthUnit, to: LengthUnit): number {
  if (from === to) return value;
  const safe = nonNeg(value);
  return from === 'ft' ? safe / FT_PER_METER : safe * FT_PER_METER;
}

export function convertRateUnit(ratePerOldUnit: number, from: LengthUnit, to: LengthUnit): number {
  if (from === to) return ratePerOldUnit;
  const safe = nonNeg(ratePerOldUnit);
  // Converting $/ft -> $/m multiplies by 3.28084; $/m -> $/ft divides
  return from === 'ft' ? safe * FT_PER_METER : safe / FT_PER_METER;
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

export function buildFenceCsv(
  input: FenceInput,
  est: FenceEstimate,
  comparison: MaterialComparisonRow[],
  currencyCode: string
): string {
  const lines: string[] = [
    [csvCell('Line Item'), csvCell('Quantity / Basis'), csvCell(`Estimate (${currencyCode})`)].join(
      ','
    ),
    [
      csvCell('Fence Length'),
      csvCell(`${input.length} ${input.unit} (${input.heightFt} ft height)`),
      csvCell(''),
    ].join(','),
    [csvCell('Posts Needed'), csvCell(est.postsNeeded), csvCell('')].join(','),
    [csvCell('Sections / Panels'), csvCell(est.sectionsNeeded), csvCell('')].join(','),
    [csvCell('Concrete Bags (Est.)'), csvCell(est.concreteBagsNeeded), csvCell('')].join(','),
    [
      csvCell('Fence Materials (incl. waste)'),
      csvCell(`${est.effectiveLengthUnit.toFixed(1)} ${input.unit}`),
      csvCell(est.materialCost),
    ].join(','),
    [
      csvCell('Gates'),
      csvCell(`${input.walkGates} walk, ${input.doubleGates} double`),
      csvCell(est.gatesCost),
    ].join(','),
    [
      csvCell('Labor & Slope'),
      csvCell(input.installMode === 'pro' ? 'Professional' : 'DIY (0 labor)'),
      csvCell(est.laborCost),
    ].join(','),
    [
      csvCell('Old Fence Removal'),
      csvCell(input.includeRemoval ? 'Included' : 'No'),
      csvCell(est.removalCost),
    ].join(','),
    [csvCell('Permit / Misc Fee'), csvCell('Flat'), csvCell(est.permitFee)].join(','),
    [csvCell('Sales Tax on Materials'), csvCell(`${input.taxPct}%`), csvCell(est.taxAmount)].join(
      ','
    ),
    [csvCell('Estimated Total'), csvCell(input.installMode), csvCell(est.totalCost)].join(','),
    '',
    [
      csvCell('Material Comparison'),
      csvCell(`Pro Installed (${currencyCode})`),
      csvCell(`DIY Material Only (${currencyCode})`),
    ].join(','),
    ...comparison.map((row) =>
      [csvCell(row.id), csvCell(row.totalPro), csvCell(row.totalDiy)].join(',')
    ),
  ];
  return `\uFEFF${lines.join('\r\n')}`;
}
