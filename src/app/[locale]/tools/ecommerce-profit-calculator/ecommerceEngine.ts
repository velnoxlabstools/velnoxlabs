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

export const TAX_LABELS = ['Tax', 'VAT', 'GST', 'Sales Tax', 'HST'] as const;

export type AdMode = 'fixed' | 'percent';

export type ChannelPresetId = 'marketplace_fba' | 'marketplace_fbm' | 'dtc_store' | 'handmade';

export interface FeePreset {
  id: ChannelPresetId;
  referralFeePct: string;
  paymentFeePct: string;
  paymentFeeFixed: string;
  outboundShipping: string;
  otherFixedFee: string;
  returnRatePct: string;
  adMode: AdMode;
  adValue: string;
}

export const FEE_PRESETS: FeePreset[] = [
  {
    id: 'marketplace_fba',
    referralFeePct: '15',
    paymentFeePct: '0',
    paymentFeeFixed: '0',
    outboundShipping: '5.50',
    otherFixedFee: '0.50',
    returnRatePct: '6',
    adMode: 'percent',
    adValue: '12',
  },
  {
    id: 'marketplace_fbm',
    referralFeePct: '12',
    paymentFeePct: '0',
    paymentFeeFixed: '0',
    outboundShipping: '6.80',
    otherFixedFee: '0.30',
    returnRatePct: '5',
    adMode: 'percent',
    adValue: '10',
  },
  {
    id: 'dtc_store',
    referralFeePct: '0',
    paymentFeePct: '2.9',
    paymentFeeFixed: '0.30',
    outboundShipping: '6.00',
    otherFixedFee: '0.25',
    returnRatePct: '4',
    adMode: 'fixed',
    adValue: '8.00',
  },
  {
    id: 'handmade',
    referralFeePct: '6.5',
    paymentFeePct: '3.0',
    paymentFeeFixed: '0.25',
    outboundShipping: '4.50',
    otherFixedFee: '0.20',
    returnRatePct: '2',
    adMode: 'percent',
    adValue: '8',
  },
];

export interface EcommerceInput {
  sellingPrice: string | number;
  priceIncludesTax: boolean;
  taxRate: string | number;
  productCost: string | number;
  inboundShipping: string | number;
  packagingCost: string | number;
  outboundShipping: string | number;
  referralFeePct: string | number;
  paymentFeePct: string | number;
  paymentFeeFixed: string | number;
  otherFixedFee: string | number;
  returnRatePct: string | number;
  returnLossCost: string | number;
  adMode: AdMode;
  adValue: string | number;
  monthlyOrders: string | number;
  targetMarginPct: string | number;
}

export interface EcommerceResult {
  grossPrice: number;
  netRevenue: number;
  taxCollected: number;
  productCost: number;
  inboundShipping: number;
  packagingCost: number;
  directUnitCost: number;
  outboundShipping: number;
  referralFee: number;
  paymentFee: number;
  otherFixedFee: number;
  totalPlatformFees: number;
  adCost: number;
  returnRatePct: number;
  refundRevenueLoss: number;
  returnHandlingLoss: number;
  totalReturnImpact: number;
  totalCostsAndLosses: number;
  profitBeforeAds: number;
  netProfitPerOrder: number;
  netMarginPct: number;
  roiPct: number;
  breakEvenRoas: number | null;
  actualRoas: number | null;
  monthlyOrders: number;
  monthlyNetRevenue: number;
  monthlyNetProfit: number;
  monthlyAdSpend: number;
  monthlyReturnImpact: number;
  targetStickerPrice: number | null;
}

export interface SkuCompareInput {
  id: string;
  name: string;
  sellingPrice: string;
  cogs: string;
  shipping: string;
  feePct: string;
  adCost: string;
  returnPct: string;
}

export interface SkuCompareEvaluated {
  id: string;
  name: string;
  sellingPrice: number;
  cogs: number;
  shipping: number;
  feePct: number;
  feeAmount: number;
  adCost: number;
  returnPct: number;
  returnLoss: number;
  netProfit: number;
  marginPct: number;
  roiPct: number;
  breakEvenRoas: number | null;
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

export function calculateEcommerceProfit(input: EcommerceInput): EcommerceResult {
  const sellingPrice = parseNonNeg(input.sellingPrice);
  const taxRate = clamp(parseNonNeg(input.taxRate), 0, 100);
  const netRevenue = input.priceIncludesTax ? sellingPrice / (1 + taxRate / 100) : sellingPrice;
  const taxCollected = input.priceIncludesTax
    ? sellingPrice - netRevenue
    : sellingPrice * (taxRate / 100);
  const grossPrice = input.priceIncludesTax ? sellingPrice : sellingPrice + taxCollected;

  const productCost = parseNonNeg(input.productCost);
  const inboundShipping = parseNonNeg(input.inboundShipping);
  const packagingCost = parseNonNeg(input.packagingCost);
  const directUnitCost = productCost + inboundShipping + packagingCost;

  const outboundShipping = parseNonNeg(input.outboundShipping);
  const referralFeePct = clamp(parseNonNeg(input.referralFeePct), 0, 100);
  const paymentFeePct = clamp(parseNonNeg(input.paymentFeePct), 0, 100);
  const paymentFeeFixed = parseNonNeg(input.paymentFeeFixed);
  const otherFixedFee = parseNonNeg(input.otherFixedFee);

  // Marketplaces typically calculate % fees on the retail/list price
  const referralFee = sellingPrice * (referralFeePct / 100);
  const paymentFee = grossPrice * (paymentFeePct / 100) + paymentFeeFixed;
  const totalPlatformFees = referralFee + paymentFee + otherFixedFee;

  const returnRatePct = clamp(parseNonNeg(input.returnRatePct), 0, 95);
  const returnRate = returnRatePct / 100;
  const returnLossCost = parseNonNeg(input.returnLossCost);
  const refundRevenueLoss = netRevenue * returnRate;
  const returnHandlingLoss = returnLossCost * returnRate;
  const totalReturnImpact = refundRevenueLoss + returnHandlingLoss;

  const adRaw = parseNonNeg(input.adValue);
  const adCost = input.adMode === 'percent' ? netRevenue * (clamp(adRaw, 0, 100) / 100) : adRaw;

  const profitBeforeAds =
    netRevenue - directUnitCost - outboundShipping - totalPlatformFees - totalReturnImpact;
  const netProfitPerOrder = profitBeforeAds - adCost;
  const totalCostsAndLosses =
    directUnitCost + outboundShipping + totalPlatformFees + adCost + totalReturnImpact;

  const netMarginPct = netRevenue > 0 ? (netProfitPerOrder / netRevenue) * 100 : 0;
  const capitalInvested = directUnitCost + outboundShipping + adCost;
  const roiPct = capitalInvested > 0 ? (netProfitPerOrder / capitalInvested) * 100 : 0;

  const breakEvenRoas = profitBeforeAds > 0 ? netRevenue / profitBeforeAds : null;
  const actualRoas = adCost > 0 ? netRevenue / adCost : null;

  const monthlyOrders = Math.round(parseNonNeg(input.monthlyOrders));
  const monthlyNetRevenue = netRevenue * monthlyOrders;
  const monthlyNetProfit = netProfitPerOrder * monthlyOrders;
  const monthlyAdSpend = adCost * monthlyOrders;
  const monthlyReturnImpact = totalReturnImpact * monthlyOrders;

  // Solve target sticker selling price for desired net margin % on tax-exclusive net revenue
  const targetMargin = clamp(parseNonNeg(input.targetMarginPct), 0, 95) / 100;
  const taxMult = 1 + taxRate / 100;
  const refRateFactor = input.priceIncludesTax
    ? taxMult * (referralFeePct / 100)
    : referralFeePct / 100;
  const payRateFactor = taxMult * (paymentFeePct / 100);
  const adRateFactor = input.adMode === 'percent' ? clamp(adRaw, 0, 100) / 100 : 0;
  const adFixedForSolver = input.adMode === 'fixed' ? adRaw : 0;

  const denom = 1 - returnRate - refRateFactor - payRateFactor - adRateFactor - targetMargin;
  const fixedNumerator =
    directUnitCost +
    outboundShipping +
    paymentFeeFixed +
    otherFixedFee +
    returnHandlingLoss +
    adFixedForSolver;
  const targetNetRev = denom > 0.0001 ? fixedNumerator / denom : null;
  const targetStickerPrice =
    targetNetRev !== null && input.priceIncludesTax ? targetNetRev * taxMult : targetNetRev;

  return {
    grossPrice,
    netRevenue,
    taxCollected,
    productCost,
    inboundShipping,
    packagingCost,
    directUnitCost,
    outboundShipping,
    referralFee,
    paymentFee,
    otherFixedFee,
    totalPlatformFees,
    adCost,
    returnRatePct,
    refundRevenueLoss,
    returnHandlingLoss,
    totalReturnImpact,
    totalCostsAndLosses,
    profitBeforeAds,
    netProfitPerOrder,
    netMarginPct,
    roiPct,
    breakEvenRoas,
    actualRoas,
    monthlyOrders,
    monthlyNetRevenue,
    monthlyNetProfit,
    monthlyAdSpend,
    monthlyReturnImpact,
    targetStickerPrice,
  };
}

export function evaluateSkuComparison(items: SkuCompareInput[]): SkuCompareEvaluated[] {
  return items.map((item) => {
    const sellingPrice = parseNonNeg(item.sellingPrice);
    const cogs = parseNonNeg(item.cogs);
    const shipping = parseNonNeg(item.shipping);
    const feePct = clamp(parseNonNeg(item.feePct), 0, 100);
    const adCost = parseNonNeg(item.adCost);
    const returnPct = clamp(parseNonNeg(item.returnPct), 0, 95);
    const feeAmount = sellingPrice * (feePct / 100);
    const returnLoss = sellingPrice * (returnPct / 100);
    const profitBeforeAds = sellingPrice - cogs - shipping - feeAmount - returnLoss;
    const netProfit = profitBeforeAds - adCost;
    const marginPct = sellingPrice > 0 ? (netProfit / sellingPrice) * 100 : 0;
    const invested = cogs + shipping + adCost;
    const roiPct = invested > 0 ? (netProfit / invested) * 100 : 0;
    const breakEvenRoas = profitBeforeAds > 0 ? sellingPrice / profitBeforeAds : null;

    return {
      id: item.id,
      name: item.name.trim() || 'SKU',
      sellingPrice,
      cogs,
      shipping,
      feePct,
      feeAmount,
      adCost,
      returnPct,
      returnLoss,
      netProfit,
      marginPct,
      roiPct,
      breakEvenRoas,
    };
  });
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

export function buildEcommerceCsv(headers: string[], rows: Array<Array<string | number>>): string {
  return `\uFEFF${[headers, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\r\n')}\r\n`;
}
