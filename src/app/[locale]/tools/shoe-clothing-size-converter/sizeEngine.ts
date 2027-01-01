export type SizeCategory =
  'men_shoes' | 'women_shoes' | 'kids_shoes' | 'men_tops' | 'women_tops' | 'bottoms';
export type SizeRegion = 'us' | 'uk' | 'eu' | 'jp';

export interface ShoeRow {
  us: string;
  uk: string;
  eu: string;
  jp: number; // cm foot length
}

export interface ClothingRow {
  intl: string;
  us: string;
  uk: string;
  eu: string;
  jp: string;
  measureCm: string;
  measureIn: string;
}

export const MEN_SHOES: ShoeRow[] = [
  { us: '6', uk: '5.5', eu: '38.5', jp: 24.0 },
  { us: '6.5', uk: '6', eu: '39', jp: 24.5 },
  { us: '7', uk: '6.5', eu: '40', jp: 25.0 },
  { us: '7.5', uk: '7', eu: '40.5', jp: 25.5 },
  { us: '8', uk: '7.5', eu: '41', jp: 26.0 },
  { us: '8.5', uk: '8', eu: '42', jp: 26.5 },
  { us: '9', uk: '8.5', eu: '42.5', jp: 27.0 },
  { us: '9.5', uk: '9', eu: '43', jp: 27.5 },
  { us: '10', uk: '9.5', eu: '44', jp: 28.0 },
  { us: '10.5', uk: '10', eu: '44.5', jp: 28.5 },
  { us: '11', uk: '10.5', eu: '45', jp: 29.0 },
  { us: '11.5', uk: '11', eu: '45.5', jp: 29.5 },
  { us: '12', uk: '11.5', eu: '46', jp: 30.0 },
  { us: '13', uk: '12.5', eu: '47.5', jp: 31.0 },
  { us: '14', uk: '13.5', eu: '48.5', jp: 32.0 },
  { us: '15', uk: '14.5', eu: '49.5', jp: 33.0 },
];

export const WOMEN_SHOES: ShoeRow[] = [
  { us: '5', uk: '2.5', eu: '35.5', jp: 22.0 },
  { us: '5.5', uk: '3', eu: '36', jp: 22.5 },
  { us: '6', uk: '3.5', eu: '36.5', jp: 23.0 },
  { us: '6.5', uk: '4', eu: '37.5', jp: 23.5 },
  { us: '7', uk: '4.5', eu: '38', jp: 24.0 },
  { us: '7.5', uk: '5', eu: '38.5', jp: 24.5 },
  { us: '8', uk: '5.5', eu: '39', jp: 25.0 },
  { us: '8.5', uk: '6', eu: '40', jp: 25.5 },
  { us: '9', uk: '6.5', eu: '40.5', jp: 26.0 },
  { us: '9.5', uk: '7', eu: '41', jp: 26.5 },
  { us: '10', uk: '7.5', eu: '42', jp: 27.0 },
  { us: '10.5', uk: '8', eu: '42.5', jp: 27.5 },
  { us: '11', uk: '8.5', eu: '43', jp: 28.0 },
  { us: '12', uk: '9.5', eu: '44.5', jp: 29.0 },
];

export const KIDS_SHOES: ShoeRow[] = [
  { us: '4C', uk: '3.5', eu: '19.5', jp: 10.0 },
  { us: '5C', uk: '4.5', eu: '21', jp: 11.0 },
  { us: '6C', uk: '5.5', eu: '22', jp: 12.0 },
  { us: '7C', uk: '6.5', eu: '23.5', jp: 13.0 },
  { us: '8C', uk: '7.5', eu: '25', jp: 14.0 },
  { us: '9C', uk: '8.5', eu: '26', jp: 15.0 },
  { us: '10C', uk: '9.5', eu: '27', jp: 16.0 },
  { us: '11C', uk: '10.5', eu: '28', jp: 17.0 },
  { us: '12C', uk: '11.5', eu: '29.5', jp: 18.0 },
  { us: '13C', uk: '12.5', eu: '31', jp: 19.0 },
  { us: '1Y', uk: '13.5', eu: '32', jp: 20.0 },
  { us: '2Y', uk: '1.5', eu: '33.5', jp: 21.0 },
  { us: '3Y', uk: '2.5', eu: '35', jp: 22.0 },
  { us: '4Y', uk: '3.5', eu: '36', jp: 23.0 },
  { us: '5Y', uk: '4.5', eu: '37.5', jp: 23.5 },
  { us: '6Y', uk: '5.5', eu: '38.5', jp: 24.0 },
  { us: '7Y', uk: '6', eu: '40', jp: 25.0 },
];

export const MEN_TOPS: ClothingRow[] = [
  { intl: 'XS', us: '34', uk: '34', eu: '44', jp: 'S', measureCm: '86–91', measureIn: '34–36' },
  {
    intl: 'S',
    us: '36–38',
    uk: '36–38',
    eu: '46–48',
    jp: 'M',
    measureCm: '91–97',
    measureIn: '36–38',
  },
  {
    intl: 'M',
    us: '38–40',
    uk: '38–40',
    eu: '48–50',
    jp: 'L',
    measureCm: '97–102',
    measureIn: '38–40',
  },
  {
    intl: 'L',
    us: '42–44',
    uk: '42–44',
    eu: '52–54',
    jp: 'XL',
    measureCm: '107–112',
    measureIn: '42–44',
  },
  { intl: 'XL', us: '46', uk: '46', eu: '56', jp: 'XXL', measureCm: '114–119', measureIn: '45–47' },
  {
    intl: 'XXL',
    us: '48–50',
    uk: '48–50',
    eu: '58–60',
    jp: '3XL',
    measureCm: '122–127',
    measureIn: '48–50',
  },
  {
    intl: '3XL',
    us: '52–54',
    uk: '52–54',
    eu: '62–64',
    jp: '4XL',
    measureCm: '130–137',
    measureIn: '51–54',
  },
];

export const WOMEN_TOPS: ClothingRow[] = [
  {
    intl: 'XS',
    us: '0–2',
    uk: '4–6',
    eu: '32–34',
    jp: '5–7',
    measureCm: '81–84',
    measureIn: '32–33',
  },
  {
    intl: 'S',
    us: '4–6',
    uk: '8–10',
    eu: '36–38',
    jp: '7–9',
    measureCm: '86–89',
    measureIn: '34–35',
  },
  {
    intl: 'M',
    us: '8–10',
    uk: '12–14',
    eu: '40–42',
    jp: '11–13',
    measureCm: '91–97',
    measureIn: '36–38',
  },
  {
    intl: 'L',
    us: '12–14',
    uk: '16–18',
    eu: '44–46',
    jp: '15–17',
    measureCm: '99–104',
    measureIn: '39–41',
  },
  {
    intl: 'XL',
    us: '16–18',
    uk: '20–22',
    eu: '48–50',
    jp: '19–21',
    measureCm: '107–112',
    measureIn: '42–44',
  },
  { intl: 'XXL', us: '20', uk: '24', eu: '52', jp: '23', measureCm: '114–119', measureIn: '45–47' },
  {
    intl: '3XL',
    us: '22–24',
    uk: '26–28',
    eu: '54–56',
    jp: '25',
    measureCm: '122–127',
    measureIn: '48–50',
  },
];

export const BOTTOMS: ClothingRow[] = [
  {
    intl: 'XS',
    us: '26–27',
    uk: '26–27',
    eu: '42–44',
    jp: '66–69',
    measureCm: '66–69',
    measureIn: '26–27',
  },
  {
    intl: 'S',
    us: '28–29',
    uk: '28–29',
    eu: '44–46',
    jp: '71–74',
    measureCm: '71–74',
    measureIn: '28–29',
  },
  {
    intl: 'M',
    us: '30–32',
    uk: '30–32',
    eu: '46–48',
    jp: '76–81',
    measureCm: '76–81',
    measureIn: '30–32',
  },
  {
    intl: 'L',
    us: '33–34',
    uk: '33–34',
    eu: '50–52',
    jp: '84–86',
    measureCm: '84–86',
    measureIn: '33–34',
  },
  {
    intl: 'XL',
    us: '36–38',
    uk: '36–38',
    eu: '52–54',
    jp: '91–97',
    measureCm: '91–97',
    measureIn: '36–38',
  },
  {
    intl: 'XXL',
    us: '40–42',
    uk: '40–42',
    eu: '56–58',
    jp: '102–107',
    measureCm: '102–107',
    measureIn: '40–42',
  },
  { intl: '3XL', us: '44', uk: '44', eu: '60', jp: '112', measureCm: '112', measureIn: '44' },
];

export function getShoeTable(cat: 'men_shoes' | 'women_shoes' | 'kids_shoes'): ShoeRow[] {
  if (cat === 'women_shoes') return WOMEN_SHOES;
  if (cat === 'kids_shoes') return KIDS_SHOES;
  return MEN_SHOES;
}

export function getClothingTable(cat: 'men_tops' | 'women_tops' | 'bottoms'): ClothingRow[] {
  if (cat === 'women_tops') return WOMEN_TOPS;
  if (cat === 'bottoms') return BOTTOMS;
  return MEN_TOPS;
}

export function findShoeByFootLength(
  cat: 'men_shoes' | 'women_shoes' | 'kids_shoes',
  cm: number
): ShoeRow | null {
  if (!Number.isFinite(cm) || cm <= 0) return null;
  const rows = getShoeTable(cat);
  // Pick smallest size whose foot length >= measured cm, or largest if over range
  const match = rows.find((r) => r.jp >= cm - 0.1);
  return match ?? rows[rows.length - 1];
}
