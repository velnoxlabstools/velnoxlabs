export type HeistId = 'cayo' | 'casino' | 'doomsday' | 'apartment';

export interface CayoTarget {
  id: string;
  normal: number;
  hard: number;
}

export const CAYO_TARGETS: CayoTarget[] = [
  { id: 'cayo_tequila', normal: 630000, hard: 693000 },
  { id: 'cayo_necklace', normal: 700000, hard: 770000 },
  { id: 'cayo_bonds', normal: 770000, hard: 847000 },
  { id: 'cayo_diamond', normal: 1300000, hard: 1430000 },
  { id: 'cayo_panther', normal: 1900000, hard: 2090000 },
];

export interface CasinoTarget {
  id: string;
  normal: number;
  hard: number;
}

export const CASINO_TARGETS: CasinoTarget[] = [
  { id: 'casino_cash', normal: 2115000, hard: 2326500 },
  { id: 'casino_artwork', normal: 2350000, hard: 2585000 },
  { id: 'casino_gold', normal: 2585000, hard: 2843500 },
  { id: 'casino_diamonds', normal: 3290000, hard: 3619000 },
];

export interface StandardHeistPreset {
  id: string;
  normal: number;
  hard: number;
  setupCost: number;
  eliteBonus: number;
  minPlayers: number;
}

export const DOOMSDAY_ACTS: StandardHeistPreset[] = [
  {
    id: 'dd_act1',
    normal: 812500,
    hard: 1015625,
    setupCost: 65000,
    eliteBonus: 50000,
    minPlayers: 2,
  },
  {
    id: 'dd_act2',
    normal: 1187500,
    hard: 1484375,
    setupCost: 95000,
    eliteBonus: 50000,
    minPlayers: 2,
  },
  {
    id: 'dd_act3',
    normal: 1500000,
    hard: 1875000,
    setupCost: 120000,
    eliteBonus: 100000,
    minPlayers: 2,
  },
];

export const APARTMENT_HEISTS: StandardHeistPreset[] = [
  {
    id: 'apt_fleeca',
    normal: 143750,
    hard: 179688,
    setupCost: 11500,
    eliteBonus: 50000,
    minPlayers: 2,
  },
  {
    id: 'apt_prison',
    normal: 500000,
    hard: 625000,
    setupCost: 40000,
    eliteBonus: 100000,
    minPlayers: 4,
  },
  {
    id: 'apt_humane',
    normal: 675000,
    hard: 843750,
    setupCost: 54000,
    eliteBonus: 100000,
    minPlayers: 4,
  },
  {
    id: 'apt_series',
    normal: 505000,
    hard: 631250,
    setupCost: 40400,
    eliteBonus: 100000,
    minPlayers: 4,
  },
  {
    id: 'apt_pacific',
    normal: 1250000,
    hard: 1562500,
    setupCost: 100000,
    eliteBonus: 100000,
    minPlayers: 4,
  },
];

export function formatGtaCash(amount: number): string {
  return '$' + Math.round(amount).toLocaleString('en-US');
}
