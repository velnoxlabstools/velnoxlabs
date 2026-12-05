export type GenderFilter = 'all' | 'boy' | 'girl';
export type NameCategory = 'character' | 'nickname' | 'crew' | 'business';
export type CityVibe = 'leonida' | 'los_santos' | 'liberty';

export interface GtaProfile {
  name: string;
  nickKey: string;
  age: number;
  turfKey: string;
  hustleIdx: number;
  backstoryIdx: number;
}

export const INITIAL_PROFILE: GtaProfile = {
  name: 'Mateo Vega',
  nickKey: 'nick_boy_0',
  age: 27,
  turfKey: 'turf_leonida_0',
  hustleIdx: 0,
  backstoryIdx: 0,
};

const BOY_FIRST = [
  'Mateo',
  'Dante',
  'Marcus',
  'Rafael',
  'Julian',
  'Carlos',
  'Diego',
  'Tyler',
  'Trevor',
  'Niko',
  'Franklin',
  'Victor',
  'Tommy',
  'Luis',
  'Ricky',
  'Damon',
  'Hector',
  'Javier',
  'Devon',
  'Kobe',
  'Enzo',
  'Roman',
  'Lorenzo',
  'Brayden',
];

const GIRL_FIRST = [
  'Lucia',
  'Elena',
  'Camila',
  'Valeria',
  'Sofia',
  'Maya',
  'Zoe',
  'Catalina',
  'Chloe',
  'Roxanne',
  'Isabella',
  'Natalia',
  'Jade',
  'Sienna',
  'Carmen',
  'Kira',
  'Bianca',
  'Vanessa',
  'Ariana',
  'Lola',
  'Nadia',
  'Talia',
  'Scarlett',
  'Raven',
];

const LAST_NAMES = [
  'Vega',
  'Moretti',
  'Delgado',
  'Castillo',
  'Vance',
  'De Santa',
  'Bellic',
  'Reyes',
  'Mendoza',
  'Santana',
  'Kovacs',
  'Mercer',
  'Cruz',
  'Navarro',
  'Romero',
  'Cortez',
  'Solano',
  'Malone',
  'Cross',
  'Salazar',
  'Kane',
  'Bianchi',
  'Fuentes',
  'Sterling',
];

const CREW_NAMES = [
  'Leonida Cartel',
  'Vice Neon Syndicate',
  'Keys Smugglers MC',
  'Grassrivers Outlaws',
  'Port Gellhorn Kings',
  'Midnight Apex Crew',
  'Ocean Drive Mafia',
  'Palm Street Reapers',
  'Sunset Drift Club',
  'Starfish Island Mob',
  'Ambrosia Ironheads',
  'Bayou Phantoms',
  'Los Santos Vipers',
  'Liberty Docks Union',
  'Crimson Turbo Crew',
  'Neon Palms Posse',
];

const BUSINESS_FRONTS = [
  'Flamingo Laundromat & Loans',
  'Vice Tanning & Import Co.',
  'Gator Bait & Bail Bonds',
  'Sunset Car Wash & Detailing',
  'Keys Marina Yacht Rentals',
  'Neon Palm Arcade & Pawn',
  'Port Gellhorn Scrap & Salvage',
  'Ocean View Pest Control',
  'Ambrosia Citrus & Cargo',
  'Midnight Towing & Auto Spa',
  'Starfish Real Estate Holdings',
  'Bayou Bait & Tackle LLC',
];

const TURF_COUNTS: Record<CityVibe, number> = {
  leonida: 8,
  los_santos: 8,
  liberty: 7,
};

const NICK_COUNT = 12;
const HUSTLE_COUNT = 12;
const BACKSTORY_COUNT = 8;

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function generateGtaProfile(
  gender: GenderFilter,
  category: NameCategory,
  city: CityVibe,
  locked?: Partial<Record<keyof GtaProfile, boolean>>,
  prev?: GtaProfile | null
): GtaProfile {
  const effectiveGender = gender === 'all' ? (Math.random() > 0.5 ? 'boy' : 'girl') : gender;

  let generatedName = '';
  if (category === 'character') {
    const first = pick(effectiveGender === 'boy' ? BOY_FIRST : GIRL_FIRST);
    const last = pick(LAST_NAMES);
    generatedName = `${first} ${last}`;
  } else if (category === 'crew') {
    generatedName = pick(CREW_NAMES);
  } else if (category === 'business') {
    generatedName = pick(BUSINESS_FRONTS);
  } else {
    const first = pick(effectiveGender === 'boy' ? BOY_FIRST : GIRL_FIRST);
    generatedName = `${first} VI`;
  }

  const nickIdx = Math.floor(Math.random() * NICK_COUNT);
  const nickKey = `nick_${effectiveGender}_${nickIdx}`;
  const age = Math.floor(Math.random() * 23) + 20;
  const turfIdx = Math.floor(Math.random() * TURF_COUNTS[city]);
  const turfKey = `turf_${city}_${turfIdx}`;
  const hustleIdx = Math.floor(Math.random() * HUSTLE_COUNT);
  const backstoryIdx = Math.floor(Math.random() * BACKSTORY_COUNT);

  return {
    name: locked?.name && prev ? prev.name : generatedName,
    nickKey: locked?.nickKey && prev ? prev.nickKey : nickKey,
    age: locked?.age && prev ? prev.age : age,
    turfKey: locked?.turfKey && prev ? prev.turfKey : turfKey,
    hustleIdx: locked?.hustleIdx && prev ? prev.hustleIdx : hustleIdx,
    backstoryIdx: locked?.backstoryIdx && prev ? prev.backstoryIdx : backstoryIdx,
  };
}

// Unicode GTA-style Font & Tag Converter
function mapChars(
  text: string,
  upperStart: number,
  lowerStart: number,
  digitStart?: number
): string {
  return Array.from(text)
    .map((ch) => {
      const code = ch.charCodeAt(0);
      if (code >= 65 && code <= 90) return String.fromCodePoint(upperStart + (code - 65));
      if (code >= 97 && code <= 122) return String.fromCodePoint(lowerStart + (code - 97));
      if (digitStart !== undefined && code >= 48 && code <= 57) {
        return String.fromCodePoint(digitStart + (code - 48));
      }
      return ch;
    })
    .join('');
}

const SMALL_CAPS_MAP: Record<string, string> = {
  a: 'ᴀ',
  b: 'ʙ',
  c: 'ᴄ',
  d: 'ᴅ',
  e: 'ᴇ',
  f: 'ғ',
  g: 'ɢ',
  h: 'ʜ',
  i: 'ɪ',
  j: 'ᴊ',
  k: 'ᴋ',
  l: 'ʟ',
  m: 'ᴍ',
  n: 'ɴ',
  o: 'ᴏ',
  p: 'ᴘ',
  q: 'ǫ',
  r: 'ʀ',
  s: 's',
  t: 'ᴛ',
  u: 'ᴜ',
  v: 'ᴠ',
  w: 'ᴡ',
  x: 'x',
  y: 'ʏ',
  z: 'ᴢ',
};

export interface GtaFontStyle {
  id: string;
  labelKey: string;
  transform: (input: string) => string;
}

export const GTA_FONT_STYLES: GtaFontStyle[] = [
  {
    id: 'pricedown_bold',
    labelKey: 'fontBold',
    transform: (t) => mapChars(t, 0x1d400, 0x1d41a, 0x1d7ce),
  },
  {
    id: 'vice_italic',
    labelKey: 'fontItalic',
    transform: (t) => mapChars(t, 0x1d63c, 0x1d656, 0x1d7ec),
  },
  {
    id: 'gangsta_gothic',
    labelKey: 'fontGothic',
    transform: (t) => mapChars(t, 0x1d56c, 0x1d586),
  },
  {
    id: 'leonida_script',
    labelKey: 'fontScript',
    transform: (t) => mapChars(t, 0x1d4d0, 0x1d4ea),
  },
  {
    id: 'double_struck',
    labelKey: 'fontDouble',
    transform: (t) => mapChars(t, 0x1d538, 0x1d552, 0x1d7d8),
  },
  {
    id: 'small_caps',
    labelKey: 'fontSmallCaps',
    transform: (t) =>
      Array.from(t.toLowerCase())
        .map((c) => SMALL_CAPS_MAP[c] || c)
        .join(''),
  },
  {
    id: 'vice_neon_crown',
    labelKey: 'fontCrown',
    transform: (t) => `♛ ${mapChars(t, 0x1d5d4, 0x1d5ee, 0x1d7ec)} ♛`,
  },
  {
    id: 'clan_wing',
    labelKey: 'fontClan',
    transform: (t) => `꧁༒ ${t.toUpperCase()} ༒꧂`,
  },
  {
    id: 'vice_stars',
    labelKey: 'fontStars',
    transform: (t) => `★彡 ${mapChars(t, 0x1d400, 0x1d41a)} 彡★`,
  },
  {
    id: 'boxed_tag',
    labelKey: 'fontBoxed',
    transform: (t) => `【 ${t.toUpperCase()} 】`,
  },
];
