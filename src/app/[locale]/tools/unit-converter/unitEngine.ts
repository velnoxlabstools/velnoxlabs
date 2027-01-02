/**
 * Pure all-in-one SI & Imperial unit conversion engine.
 * Exact NIST / BIPM / IEC 80000-13 factors — zero external dependencies.
 */

export type UnitCategoryId =
  | 'length'
  | 'weight'
  | 'temperature'
  | 'volume'
  | 'area'
  | 'speed'
  | 'pressure'
  | 'energy'
  | 'data'
  | 'time';

export interface UnitDef {
  id: string;
  symbol: string;
  /** Factor to convert 1 unit to the category's base unit (unused for temperature). */
  toBase: number;
  labelKey: string;
}

export interface UnitCategoryDef {
  id: UnitCategoryId;
  defaultFrom: string;
  defaultTo: string;
  exampleValue: string;
  units: readonly UnitDef[];
}

export const UNIT_CATEGORIES: readonly UnitCategoryDef[] = [
  {
    id: 'length',
    defaultFrom: 'mi',
    defaultTo: 'km',
    exampleValue: '10',
    units: [
      { id: 'mm', symbol: 'mm', toBase: 0.001, labelKey: 'uMm' },
      { id: 'cm', symbol: 'cm', toBase: 0.01, labelKey: 'uCm' },
      { id: 'm', symbol: 'm', toBase: 1, labelKey: 'uM' },
      { id: 'km', symbol: 'km', toBase: 1000, labelKey: 'uKm' },
      { id: 'in', symbol: 'in', toBase: 0.0254, labelKey: 'uIn' },
      { id: 'ft', symbol: 'ft', toBase: 0.3048, labelKey: 'uFt' },
      { id: 'yd', symbol: 'yd', toBase: 0.9144, labelKey: 'uYd' },
      { id: 'mi', symbol: 'mi', toBase: 1609.344, labelKey: 'uMi' },
      { id: 'nmi', symbol: 'nmi', toBase: 1852, labelKey: 'uNmi' },
    ],
  },
  {
    id: 'weight',
    defaultFrom: 'lb',
    defaultTo: 'kg',
    exampleValue: '150',
    units: [
      { id: 'mg', symbol: 'mg', toBase: 0.000001, labelKey: 'uMg' },
      { id: 'g', symbol: 'g', toBase: 0.001, labelKey: 'uG' },
      { id: 'kg', symbol: 'kg', toBase: 1, labelKey: 'uKg' },
      { id: 't', symbol: 't', toBase: 1000, labelKey: 'uT' },
      { id: 'oz', symbol: 'oz', toBase: 0.028349523125, labelKey: 'uOz' },
      { id: 'lb', symbol: 'lb', toBase: 0.45359237, labelKey: 'uLb' },
      { id: 'st', symbol: 'st', toBase: 6.35029318, labelKey: 'uSt' },
    ],
  },
  {
    id: 'temperature',
    defaultFrom: 'f',
    defaultTo: 'c',
    exampleValue: '72',
    units: [
      { id: 'c', symbol: '°C', toBase: 1, labelKey: 'uC' },
      { id: 'f', symbol: '°F', toBase: 1, labelKey: 'uF' },
      { id: 'k', symbol: 'K', toBase: 1, labelKey: 'uK' },
      { id: 'r', symbol: '°R', toBase: 1, labelKey: 'uR' },
    ],
  },
  {
    id: 'volume',
    defaultFrom: 'gal_us',
    defaultTo: 'l',
    exampleValue: '5',
    units: [
      { id: 'ml', symbol: 'mL', toBase: 0.001, labelKey: 'uMl' },
      { id: 'cl', symbol: 'cL', toBase: 0.01, labelKey: 'uCl' },
      { id: 'l', symbol: 'L', toBase: 1, labelKey: 'uL' },
      { id: 'm3', symbol: 'm³', toBase: 1000, labelKey: 'uM3' },
      { id: 'tsp_us', symbol: 'tsp (US)', toBase: 0.00492892159375, labelKey: 'uTsp' },
      { id: 'tbsp_us', symbol: 'tbsp (US)', toBase: 0.01478676478125, labelKey: 'uTbsp' },
      { id: 'fl_oz_us', symbol: 'fl oz (US)', toBase: 0.0295735295625, labelKey: 'uFlOzUs' },
      { id: 'cup_us', symbol: 'cup (US)', toBase: 0.2365882365, labelKey: 'uCupUs' },
      { id: 'pt_us', symbol: 'pt (US)', toBase: 0.473176473, labelKey: 'uPtUs' },
      { id: 'qt_us', symbol: 'qt (US)', toBase: 0.946352946, labelKey: 'uQtUs' },
      { id: 'gal_us', symbol: 'gal (US)', toBase: 3.785411784, labelKey: 'uGalUs' },
      { id: 'fl_oz_uk', symbol: 'fl oz (UK)', toBase: 0.0284130625, labelKey: 'uFlOzUk' },
      { id: 'pt_uk', symbol: 'pt (UK)', toBase: 0.56826125, labelKey: 'uPtUk' },
      { id: 'gal_uk', symbol: 'gal (UK)', toBase: 4.54609, labelKey: 'uGalUk' },
    ],
  },
  {
    id: 'area',
    defaultFrom: 'sqft',
    defaultTo: 'sqm',
    exampleValue: '1200',
    units: [
      { id: 'sqmm', symbol: 'mm²', toBase: 0.000001, labelKey: 'uSqMm' },
      { id: 'sqcm', symbol: 'cm²', toBase: 0.0001, labelKey: 'uSqCm' },
      { id: 'sqm', symbol: 'm²', toBase: 1, labelKey: 'uSqM' },
      { id: 'ha', symbol: 'ha', toBase: 10000, labelKey: 'uHa' },
      { id: 'sqkm', symbol: 'km²', toBase: 1000000, labelKey: 'uSqKm' },
      { id: 'sqin', symbol: 'in²', toBase: 0.00064516, labelKey: 'uSqIn' },
      { id: 'sqft', symbol: 'ft²', toBase: 0.09290304, labelKey: 'uSqFt' },
      { id: 'sqyd', symbol: 'yd²', toBase: 0.83612736, labelKey: 'uSqYd' },
      { id: 'ac', symbol: 'ac', toBase: 4046.8564224, labelKey: 'uAc' },
      { id: 'sqmi', symbol: 'mi²', toBase: 2589988.110336, labelKey: 'uSqMi' },
    ],
  },
  {
    id: 'speed',
    defaultFrom: 'mph',
    defaultTo: 'kmh',
    exampleValue: '60',
    units: [
      { id: 'ms', symbol: 'm/s', toBase: 1, labelKey: 'uMs' },
      { id: 'kmh', symbol: 'km/h', toBase: 1 / 3.6, labelKey: 'uKmh' },
      { id: 'mph', symbol: 'mph', toBase: 0.44704, labelKey: 'uMph' },
      { id: 'knot', symbol: 'kn', toBase: 1852 / 3600, labelKey: 'uKnot' },
      { id: 'fts', symbol: 'ft/s', toBase: 0.3048, labelKey: 'uFts' },
    ],
  },
  {
    id: 'pressure',
    defaultFrom: 'psi',
    defaultTo: 'bar',
    exampleValue: '35',
    units: [
      { id: 'pa', symbol: 'Pa', toBase: 1, labelKey: 'uPa' },
      { id: 'kpa', symbol: 'kPa', toBase: 1000, labelKey: 'uKpa' },
      { id: 'mpa', symbol: 'MPa', toBase: 1000000, labelKey: 'uMpa' },
      { id: 'bar', symbol: 'bar', toBase: 100000, labelKey: 'uBar' },
      { id: 'mbar', symbol: 'mbar', toBase: 100, labelKey: 'uMbar' },
      { id: 'psi', symbol: 'psi', toBase: 6894.757293168, labelKey: 'uPsi' },
      { id: 'atm', symbol: 'atm', toBase: 101325, labelKey: 'uAtm' },
      { id: 'mmhg', symbol: 'mmHg', toBase: 133.322387415, labelKey: 'uMmhg' },
    ],
  },
  {
    id: 'energy',
    defaultFrom: 'kcal',
    defaultTo: 'kj',
    exampleValue: '500',
    units: [
      { id: 'j', symbol: 'J', toBase: 1, labelKey: 'uJ' },
      { id: 'kj', symbol: 'kJ', toBase: 1000, labelKey: 'uKj' },
      { id: 'cal', symbol: 'cal', toBase: 4.184, labelKey: 'uCal' },
      { id: 'kcal', symbol: 'kcal', toBase: 4184, labelKey: 'uKcal' },
      { id: 'wh', symbol: 'Wh', toBase: 3600, labelKey: 'uWh' },
      { id: 'kwh', symbol: 'kWh', toBase: 3600000, labelKey: 'uKwh' },
      { id: 'btu', symbol: 'BTU', toBase: 1055.05585262, labelKey: 'uBtu' },
    ],
  },
  {
    id: 'data',
    defaultFrom: 'gb',
    defaultTo: 'gib',
    exampleValue: '512',
    units: [
      { id: 'bit', symbol: 'bit', toBase: 0.125, labelKey: 'uBit' },
      { id: 'byte', symbol: 'B', toBase: 1, labelKey: 'uByte' },
      { id: 'kb', symbol: 'KB', toBase: 1e3, labelKey: 'uKb' },
      { id: 'mb', symbol: 'MB', toBase: 1e6, labelKey: 'uMb' },
      { id: 'gb', symbol: 'GB', toBase: 1e9, labelKey: 'uGb' },
      { id: 'tb', symbol: 'TB', toBase: 1e12, labelKey: 'uTb' },
      { id: 'kib', symbol: 'KiB', toBase: 1024, labelKey: 'uKib' },
      { id: 'mib', symbol: 'MiB', toBase: 1024 ** 2, labelKey: 'uMib' },
      { id: 'gib', symbol: 'GiB', toBase: 1024 ** 3, labelKey: 'uGib' },
      { id: 'tib', symbol: 'TiB', toBase: 1024 ** 4, labelKey: 'uTib' },
    ],
  },
  {
    id: 'time',
    defaultFrom: 'hr',
    defaultTo: 'min',
    exampleValue: '2.5',
    units: [
      { id: 'ms', symbol: 'ms', toBase: 0.001, labelKey: 'uMsTime' },
      { id: 'sec', symbol: 's', toBase: 1, labelKey: 'uSec' },
      { id: 'min', symbol: 'min', toBase: 60, labelKey: 'uMin' },
      { id: 'hr', symbol: 'h', toBase: 3600, labelKey: 'uHr' },
      { id: 'day', symbol: 'd', toBase: 86400, labelKey: 'uDay' },
      { id: 'wk', symbol: 'wk', toBase: 604800, labelKey: 'uWk' },
      { id: 'mo', symbol: 'mo (avg)', toBase: 2629746, labelKey: 'uMo' },
      { id: 'yr', symbol: 'yr (avg)', toBase: 31556952, labelKey: 'uYr' },
    ],
  },
];

export function getUnitCategory(id: UnitCategoryId): UnitCategoryDef {
  return UNIT_CATEGORIES.find((c) => c.id === id) ?? UNIT_CATEGORIES[0];
}

function toKelvin(value: number, fromId: string): number {
  switch (fromId) {
    case 'c':
      return value + 273.15;
    case 'f':
      return ((value - 32) * 5) / 9 + 273.15;
    case 'r':
      return (value * 5) / 9;
    default:
      return value;
  }
}

function fromKelvin(kelvin: number, toId: string): number {
  switch (toId) {
    case 'c':
      return kelvin - 273.15;
    case 'f':
      return ((kelvin - 273.15) * 9) / 5 + 32;
    case 'r':
      return (kelvin * 9) / 5;
    default:
      return kelvin;
  }
}

export function convertUnit(
  categoryId: UnitCategoryId,
  value: number,
  fromId: string,
  toId: string
): number {
  if (!Number.isFinite(value)) return NaN;
  if (fromId === toId) return value;
  if (categoryId === 'temperature') {
    return fromKelvin(toKelvin(value, fromId), toId);
  }
  const cat = getUnitCategory(categoryId);
  const fromUnit = cat.units.find((u) => u.id === fromId);
  const toUnit = cat.units.find((u) => u.id === toId);
  if (!fromUnit || !toUnit) return NaN;
  return (value * fromUnit.toBase) / toUnit.toBase;
}

export function formatUnitValue(n: number): string {
  if (!Number.isFinite(n)) return '—';
  if (n === 0) return '0';
  const abs = Math.abs(n);
  if (abs >= 1e9 || (abs > 0 && abs < 1e-6)) {
    return n.toExponential(5).replace(/\.?0+e/, 'e');
  }
  const fixed = abs >= 1000 ? 4 : abs >= 1 ? 6 : 8;
  const trimmed = Number(n.toPrecision(Math.min(fixed + 2, 10)));
  if (Math.abs(trimmed) >= 1000) {
    return trimmed.toLocaleString('en-US', { maximumFractionDigits: 4 });
  }
  return String(trimmed);
}

export function getTemperatureFormula(fromId: string, toId: string): string {
  if (fromId === toId) return 'y = x';
  const map: Record<string, string> = {
    'c->f': '°F = (°C × 9/5) + 32',
    'f->c': '°C = (°F − 32) × 5/9',
    'c->k': 'K = °C + 273.15',
    'k->c': '°C = K − 273.15',
    'f->k': 'K = (°F − 32) × 5/9 + 273.15',
    'k->f': '°F = (K − 273.15) × 9/5 + 32',
    'c->r': '°R = (°C + 273.15) × 9/5',
    'r->c': '°C = (°R − 491.67) × 5/9',
    'f->r': '°R = °F + 459.67',
    'r->f': '°F = °R − 459.67',
    'k->r': '°R = K × 9/5',
    'r->k': 'K = °R × 5/9',
  };
  return map[`${fromId}->${toId}`] ?? 'y = x';
}
