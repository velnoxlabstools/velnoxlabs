export interface GeoCity {
  id: string;
  flag: string;
  lat: number;
  lon: number;
  names: Record<string, string>;
}

export const GEO_CITIES: GeoCity[] = [
  {
    id: 'new-york',
    flag: '🇺🇸',
    lat: 40.7128,
    lon: -74.006,
    names: {
      en: 'New York City',
      es: 'Nueva York',
      de: 'New York',
      fr: 'New York',
      it: 'New York',
      pt: 'Nova York',
      ru: 'Нью-Йорк',
      ja: 'ニューヨーク',
      zh: '纽约',
      ko: '뉴욕',
    },
  },
  {
    id: 'london',
    flag: '🇬🇧',
    lat: 51.5074,
    lon: -0.1278,
    names: {
      en: 'London',
      es: 'Londres',
      de: 'London',
      fr: 'Londres',
      it: 'Londra',
      pt: 'Londres',
      ru: 'Лондон',
      ja: 'ロンドン',
      zh: '伦敦',
      ko: '런던',
    },
  },
  {
    id: 'tokyo',
    flag: '🇯🇵',
    lat: 35.6762,
    lon: 139.6503,
    names: {
      en: 'Tokyo',
      es: 'Tokio',
      de: 'Tokio',
      fr: 'Tokyo',
      it: 'Tokyo',
      pt: 'Tóquio',
      ru: 'Токио',
      ja: '東京',
      zh: '东京',
      ko: '도쿄',
    },
  },
  {
    id: 'sydney',
    flag: '🇦🇺',
    lat: -33.8688,
    lon: 151.2093,
    names: {
      en: 'Sydney',
      es: 'Sídney',
      de: 'Sydney',
      fr: 'Sydney',
      it: 'Sydney',
      pt: 'Sydney',
      ru: 'Сидней',
      ja: 'シドニー',
      zh: '悉尼',
      ko: '시드니',
    },
  },
  {
    id: 'paris',
    flag: '🇫🇷',
    lat: 48.8566,
    lon: 2.3522,
    names: {
      en: 'Paris',
      es: 'París',
      de: 'Paris',
      fr: 'Paris',
      it: 'Parigi',
      pt: 'Paris',
      ru: 'Париж',
      ja: 'パリ',
      zh: '巴黎',
      ko: '파리',
    },
  },
  {
    id: 'cairo',
    flag: '🇪🇬',
    lat: 30.0444,
    lon: 31.2357,
    names: {
      en: 'Cairo',
      es: 'El Cairo',
      de: 'Kairo',
      fr: 'Le Caire',
      it: 'Il Cairo',
      pt: 'Cairo',
      ru: 'Каир',
      ja: 'カイロ',
      zh: '开罗',
      ko: '카이로',
    },
  },
  {
    id: 'mumbai',
    flag: '🇮🇳',
    lat: 19.076,
    lon: 72.8777,
    names: {
      en: 'Mumbai',
      es: 'Bombay',
      de: 'Mumbai',
      fr: 'Mumbai',
      it: 'Mumbai',
      pt: 'Mumbai',
      ru: 'Мумбаи',
      ja: 'ムンバイ',
      zh: '孟买',
      ko: '뭄바이',
    },
  },
  {
    id: 'dubai',
    flag: '🇦🇪',
    lat: 25.2048,
    lon: 55.2708,
    names: {
      en: 'Dubai',
      es: 'Dubái',
      de: 'Dubai',
      fr: 'Dubaï',
      it: 'Dubai',
      pt: 'Dubai',
      ru: 'Дубай',
      ja: 'ドバイ',
      zh: '迪拜',
      ko: '두바이',
    },
  },
  {
    id: 'rio',
    flag: '🇧🇷',
    lat: -22.9068,
    lon: -43.1729,
    names: {
      en: 'Rio de Janeiro',
      es: 'Río de Janeiro',
      de: 'Rio de Janeiro',
      fr: 'Rio de Janeiro',
      it: 'Rio de Janeiro',
      pt: 'Rio de Janeiro',
      ru: 'Рио-де-Жанейро',
      ja: 'リオデジャネイロ',
      zh: '里约热内卢',
      ko: '리우데자네이루',
    },
  },
  {
    id: 'cape-town',
    flag: '🇿🇦',
    lat: -33.9249,
    lon: 18.4241,
    names: {
      en: 'Cape Town',
      es: 'Ciudad del Cabo',
      de: 'Kapstadt',
      fr: 'Le Cap',
      it: 'Città del Capo',
      pt: 'Cidade do Cabo',
      ru: 'Кейптаун',
      ja: 'ケープタウン',
      zh: '开普敦',
      ko: '케이프타운',
    },
  },
  {
    id: 'seoul',
    flag: '🇰🇷',
    lat: 37.5665,
    lon: 126.978,
    names: {
      en: 'Seoul',
      es: 'Seúl',
      de: 'Seoul',
      fr: 'Séoul',
      it: 'Seul',
      pt: 'Seul',
      ru: 'Сеул',
      ja: 'ソウル',
      zh: '首尔',
      ko: '서울',
    },
  },
  {
    id: 'singapore',
    flag: '🇸🇬',
    lat: 1.3521,
    lon: 103.8198,
    names: {
      en: 'Singapore',
      es: 'Singapur',
      de: 'Singapur',
      fr: 'Singapour',
      it: 'Singapore',
      pt: 'Singapura',
      ru: 'Сингапур',
      ja: 'シンガポール',
      zh: '新加坡',
      ko: '싱가포르',
    },
  },
  {
    id: 'rome',
    flag: '🇮🇹',
    lat: 41.9028,
    lon: 12.4964,
    names: {
      en: 'Rome',
      es: 'Roma',
      de: 'Rom',
      fr: 'Rome',
      it: 'Roma',
      pt: 'Roma',
      ru: 'Рим',
      ja: 'ローマ',
      zh: '罗马',
      ko: '로마',
    },
  },
  {
    id: 'istanbul',
    flag: '🇹🇷',
    lat: 41.0082,
    lon: 28.9784,
    names: {
      en: 'Istanbul',
      es: 'Estambul',
      de: 'Istanbul',
      fr: 'Istanbul',
      it: 'Istanbul',
      pt: 'Istambul',
      ru: 'Стамбул',
      ja: 'イスタンブール',
      zh: '伊斯坦布尔',
      ko: '이스탄불',
    },
  },
  {
    id: 'los-angeles',
    flag: '🇺🇸',
    lat: 34.0522,
    lon: -118.2437,
    names: {
      en: 'Los Angeles',
      es: 'Los Ángeles',
      de: 'Los Angeles',
      fr: 'Los Angeles',
      it: 'Los Angeles',
      pt: 'Los Angeles',
      ru: 'Лос-Анджелес',
      ja: 'ロサンゼルス',
      zh: '洛杉矶',
      ko: '로스앤젤레스',
    },
  },
  {
    id: 'mexico-city',
    flag: '🇲🇽',
    lat: 19.4326,
    lon: -99.1332,
    names: {
      en: 'Mexico City',
      es: 'Ciudad de México',
      de: 'Mexiko-Stadt',
      fr: 'Mexico',
      it: 'Città del Messico',
      pt: 'Cidade do México',
      ru: 'Мехико',
      ja: 'メキシコシティ',
      zh: '墨西哥城',
      ko: '멕시코시티',
    },
  },
  {
    id: 'berlin',
    flag: '🇩🇪',
    lat: 52.52,
    lon: 13.405,
    names: {
      en: 'Berlin',
      es: 'Berlín',
      de: 'Berlin',
      fr: 'Berlin',
      it: 'Berlino',
      pt: 'Berlim',
      ru: 'Берлин',
      ja: 'ベルリン',
      zh: '柏林',
      ko: '베를린',
    },
  },
  {
    id: 'moscow',
    flag: '🇷🇺',
    lat: 55.7558,
    lon: 37.6173,
    names: {
      en: 'Moscow',
      es: 'Moscú',
      de: 'Moskau',
      fr: 'Moscou',
      it: 'Mosca',
      pt: 'Moscou',
      ru: 'Москва',
      ja: 'モスクワ',
      zh: '莫斯科',
      ko: '모스크바',
    },
  },
  {
    id: 'beijing',
    flag: '🇨🇳',
    lat: 39.9042,
    lon: 116.4074,
    names: {
      en: 'Beijing',
      es: 'Pekín',
      de: 'Peking',
      fr: 'Pékin',
      it: 'Pechino',
      pt: 'Pequim',
      ru: 'Пекин',
      ja: '北京',
      zh: '北京',
      ko: '베이징',
    },
  },
  {
    id: 'new-delhi',
    flag: '🇮🇳',
    lat: 28.6139,
    lon: 77.209,
    names: {
      en: 'New Delhi',
      es: 'Nueva Delhi',
      de: 'Neu-Delhi',
      fr: 'New Delhi',
      it: 'Nuova Delhi',
      pt: 'Nova Délhi',
      ru: 'Нью-Дели',
      ja: 'ニューデリー',
      zh: '新德里',
      ko: '뉴델리',
    },
  },
];

export function getCityName(city: GeoCity, locale: string): string {
  return city.names[locale] || city.names['en'];
}

/** Haversine great-circle distance in km */
export function haversineKm(a: GeoCity, b: GeoCity): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;

  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

export function seededRandomGeo(seedStr: string): () => number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return function () {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface GeoRoute {
  from: GeoCity;
  to: GeoCity;
  actualKm: number;
}

export function generateGeoRoutes(count: number, rng: () => number): GeoRoute[] {
  const routes: GeoRoute[] = [];
  const used = new Set<string>();
  let safety = 0;

  while (routes.length < count && safety < 300) {
    safety++;
    const from = GEO_CITIES[Math.floor(rng() * GEO_CITIES.length)];
    const to = GEO_CITIES[Math.floor(rng() * GEO_CITIES.length)];
    if (from.id === to.id) continue;
    const key = [from.id, to.id].sort().join('__');
    if (used.has(key)) continue;

    const actualKm = haversineKm(from, to);
    if (actualKm < 300) continue;

    used.add(key);
    routes.push({ from, to, actualKm });
  }
  return routes;
}

export function calculateGeoScore(
  guessKm: number,
  actualKm: number
): {
  score: number;
  pctOff: number;
} {
  if (guessKm <= 0 || actualKm <= 0) return { score: 0, pctOff: 100 };
  const ratio = Math.max(guessKm / actualKm, actualKm / guessKm);
  const pctOff = Math.round((Math.abs(guessKm - actualKm) / actualKm) * 100);
  if (ratio <= 1.05) return { score: 100, pctOff };
  const logErr = Math.log(ratio);
  const score = Math.max(0, Math.min(100, Math.round(100 * Math.exp(-1.35 * (logErr - 0.048)))));
  return { score, pctOff };
}
