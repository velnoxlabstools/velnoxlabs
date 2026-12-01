export interface SpeedItem {
  id: string;
  emoji: string;
  speedKmh: number;
  names: Record<string, string>;
  facts: Record<string, string>;
}

export const SPEED_ITEMS: SpeedItem[] = [
  {
    id: 'garden-snail',
    emoji: '🐌',
    speedKmh: 0.048,
    names: {
      en: 'Garden Snail',
      es: 'Caracol de Jardín',
      de: 'Gartenschnecke',
      fr: 'Escargot de Jardin',
      it: 'Chiocciola',
      pt: 'Caracol de Jardim',
      ru: 'Садовая улитка',
      ja: 'カタツムリ',
      zh: '花园蜗牛',
      ko: '정원 달팽이',
    },
    facts: {
      en: 'A typical garden snail moves at about 0.048 km/h (0.03 mph).',
      es: 'Un caracol de jardín se mueve a unos 0,048 km/h.',
      de: 'Eine Gartenschnecke bewegt sich mit rund 0,048 km/h fort.',
      fr: 'Un escargot se déplace à environ 0,048 km/h.',
      it: 'Una chiocciola si muove a circa 0,048 km/h.',
      pt: 'Um caracol se move a cerca de 0,048 km/h.',
      ru: 'Садовая улитка ползёт со скоростью около 0,048 км/ч.',
      ja: 'カタツムリの移動速度は時速約0.048 kmです。',
      zh: '普通花园蜗牛的爬行速度约为 0.048 公里/小时。',
      ko: '달팽이의 이동 속도는 약 0.048 km/h입니다.',
    },
  },
  {
    id: 'human-walk',
    emoji: '🚶',
    speedKmh: 5,
    names: {
      en: 'Average Human Walking',
      es: 'Caminata Humana Media',
      de: 'Mensch (Gehen)',
      fr: 'Marche Humaine Moyenne',
      it: 'Camminata Umana Media',
      pt: 'Caminhada Humana Média',
      ru: 'Средний шаг человека',
      ja: '人間の平均歩行速度',
      zh: '人类平均步行速度',
      ko: '성인 평균 걷기 속도',
    },
    facts: {
      en: 'Comfortable human walking speed averages 5 km/h (3.1 mph).',
      es: 'La velocidad media al caminar es de 5 km/h.',
      de: 'Die durchschnittliche Gehgeschwindigkeit beträgt 5 km/h.',
      fr: 'La vitesse moyenne de marche est de 5 km/h.',
      it: 'La velocità media di camminata è di 5 km/h.',
      pt: 'A velocidade média de caminhada é de 5 km/h.',
      ru: 'Средняя скорость ходьбы человека — 5 км/ч.',
      ja: '人間の平均歩行速度は時速約5 kmです。',
      zh: '人类舒适步行的平均速度约为 5 公里/小时。',
      ko: '사람의 평균 걷기 속도는 약 5 km/h입니다.',
    },
  },
  {
    id: 'usain-bolt',
    emoji: '🏃',
    speedKmh: 44.7,
    names: {
      en: 'Usain Bolt (Peak Sprint)',
      es: 'Usain Bolt (Sprint Máximo)',
      de: 'Usain Bolt (Spitzensprint)',
      fr: 'Usain Bolt (Sprint Max)',
      it: 'Usain Bolt (Sprint Massimo)',
      pt: 'Usain Bolt (Sprint Máximo)',
      ru: 'Усэйн Болт (пик спринта)',
      ja: 'ウサイン・ボルト（最高速度）',
      zh: '尤塞恩·博尔特（冲刺峰值）',
      ko: '우사인 볼트 (최고 순간 속도)',
    },
    facts: {
      en: 'Usain Bolt reached a peak speed of 44.7 km/h (27.8 mph) during his 2009 100m world record.',
      es: 'Alcanzó una velocidad máxima de 44,7 km/h en su récord de 2009.',
      de: 'Er erreichte 2009 eine Spitzengeschwindigkeit von 44,7 km/h.',
      fr: 'Il a atteint une pointe de 44,7 km/h lors de son record du monde en 2009.',
      it: 'Raggiunse una velocità massima di 44,7 km/h nel record del 2009.',
      pt: 'Atingiu uma velocidade máxima de 44,7 km/h em seu recorde de 2009.',
      ru: 'Усэйн Болт развил пиковую скорость 44,7 км/ч в 2009 году.',
      ja: '2009年の世界記録時に最高時速44.7 kmを記録しました。',
      zh: '博尔特在2009年百米世界纪录中最高瞬时速度达 44.7 公里/小时。',
      ko: '우사인 볼트는 2009년 세계 신기록 당시 최고 시속 44.7 km/h를 기록했습니다.',
    },
  },
  {
    id: 'cheetah',
    emoji: '🐆',
    speedKmh: 112,
    names: {
      en: 'Cheetah (Top Speed)',
      es: 'Guepardo (Velocidad Máxima)',
      de: 'Gepard (Höchstgeschwindigkeit)',
      fr: 'Guépard (Vitesse Max)',
      it: 'Ghepardo (Velocità Massima)',
      pt: 'Guepardo (Velocidade Máxima)',
      ru: 'Гепард (макс. скорость)',
      ja: 'チーター（最高速度）',
      zh: '猎豹（最高奔跑速度）',
      ko: '치타 (최고 속도)',
    },
    facts: {
      en: 'The fastest land animal can sprint up to 112 km/h (70 mph) in short bursts.',
      es: 'El animal terrestre más rápido alcanza hasta 112 km/h.',
      de: 'Das schnellste Landtier erreicht bis zu 112 km/h.',
      fr: 'L’animal terrestre le plus rapide atteint jusqu’à 112 km/h.',
      it: 'L’animale terrestre più veloce raggiunge i 112 km/h.',
      pt: 'O animal terrestre mais rápido atinge até 112 km/h.',
      ru: 'Самое быстрое наземное животное разгоняется до 112 км/ч.',
      ja: '地上最速の動物で、最高時速約112 kmに達します。',
      zh: '地球上奔跑最快的陆生动物，短距离冲刺可达 112 公里/小时。',
      ko: '가장 빠른 육상 동물로 순간 최고 시속 112 km/h에 달합니다.',
    },
  },
  {
    id: 'shinkansen',
    emoji: '🚄',
    speedKmh: 320,
    names: {
      en: 'Shinkansen Bullet Train',
      es: 'Tren Bala Shinkansen',
      de: 'Shinkansen Hochgeschwindigkeitszug',
      fr: 'Train à Grande Vitesse Shinkansen',
      it: 'Treno Alta Velocità Shinkansen',
      pt: 'Trem-Bala Shinkansen',
      ru: 'Скоростной поезд Синкансэн',
      ja: '新幹線（営業最高速度）',
      zh: '新干线高速列车',
      ko: '신칸센 고속열차',
    },
    facts: {
      en: 'Japan’s N700S and E5 Shinkansen trains operate at 320 km/h (199 mph).',
      es: 'Los trenes bala Shinkansen operan a 320 km/h.',
      de: 'Japans Shinkansen-Züge fahren regulär bis zu 320 km/h.',
      fr: 'Les trains Shinkansen circulent à une vitesse de pointe de 320 km/h.',
      it: 'I treni Shinkansen operano fino a 320 km/h.',
      pt: 'Os trens Shinkansen operam a 320 km/h.',
      ru: 'Японские поезда Синкансэн курсируют со скоростью до 320 км/ч.',
      ja: '日本の新幹線（E5系など）の営業最高速度は時速320 kmです。',
      zh: '日本新干线列车的最高商业运营速度为 320 公里/小时。',
      ko: '일본 신칸센의 최고 영업 속도는 시속 320 km/h입니다.',
    },
  },
  {
    id: 'f1-car',
    emoji: '🏎️',
    speedKmh: 372,
    names: {
      en: 'Formula 1 Car (Top Speed)',
      es: 'Coche de Fórmula 1',
      de: 'Formel-1-Rennwagen',
      fr: 'Voiture de Formule 1',
      it: 'Auto di Formula 1',
      pt: 'Carro de Fórmula 1',
      ru: 'Болид Формулы-1',
      ja: 'F1マシン（最高速度）',
      zh: 'F1 赛车（最高极速）',
      ko: '포뮬러 1 경주차 (최고 속도)',
    },
    facts: {
      en: 'Modern F1 cars reach top race speeds around 372 km/h (231 mph) on long straights.',
      es: 'Los F1 modernos alcanzan hasta 372 km/h en rectas largas.',
      de: 'Moderne Formel-1-Wagen erreichen bis zu 372 km/h.',
      fr: 'Les F1 modernes atteignent environ 372 km/h en ligne droite.',
      it: 'Le F1 moderne raggiungono circa 372 km/h sui rettilinei.',
      pt: 'Carros de F1 modernos atingem cerca de 372 km/h em retas.',
      ru: 'Современные болиды Ф-1 разгоняются до 372 км/ч.',
      ja: '現代のF1マシンはストレートで最高時速約372 kmに達します。',
      zh: '现代 F1 赛车在长直道上的极速可达约 372 公里/小时。',
      ko: '현대 F1 머신은 직선 주로에서 최고 시속 약 372 km/h에 도달합니다.',
    },
  },
  {
    id: 'peregrine-falcon',
    emoji: '🦅',
    speedKmh: 389,
    names: {
      en: 'Peregrine Falcon (Dive)',
      es: 'Halcón Peregrino (Picado)',
      de: 'Wanderfalke (Sturzflug)',
      fr: 'Faucon Pèlerin (Piqué)',
      it: 'Falco Pellegrino (Picchiata)',
      pt: 'Falcão-Peregrino (Mergulho)',
      ru: 'Сапсан (пикирование)',
      ja: 'ハヤブサ（急降下速度）',
      zh: '游隼（俯冲速度）',
      ko: '매 (수직 하강 속도)',
    },
    facts: {
      en: 'The fastest animal on Earth reaches 389 km/h (242 mph) during its hunting dive.',
      es: 'El animal más rápido del mundo alcanza 389 km/h en picado.',
      de: 'Das schnellste Tier der Welt erreicht im Sturzflug 389 km/h.',
      fr: 'L’animal le plus rapide du monde atteint 389 km/h en piqué.',
      it: 'L’animale più veloce del mondo tocca i 389 km/h in picchiata.',
      pt: 'O animal mais rápido do mundo atinge 389 km/h no mergulho.',
      ru: 'Самая быстрая птица в мире достигает 389 км/ч в пике.',
      ja: '地球最速の動物で、急降下時の最高速度は時速389 kmに達します。',
      zh: '地球上速度最快的动物，俯冲捕食时最高可达 389 公里/小时。',
      ko: '지구상에서 가장 빠른 동물로 급강하 시 시속 389 km/h에 달합니다.',
    },
  },
  {
    id: 'commercial-jet',
    emoji: '✈️',
    speedKmh: 900,
    names: {
      en: 'Commercial Airliner (Cruise)',
      es: 'Avión Comercial (Crucero)',
      de: 'Verkehrsflugzeug (Reiseflug)',
      fr: 'Avion de Ligne (Croisière)',
      it: 'Aereo di Linea (Crociera)',
      pt: 'Avião Comercial (Cruzeiro)',
      ru: 'Пассажирский лайнер',
      ja: '旅客機（巡航速度）',
      zh: '民航客机（巡航速度）',
      ko: '여객기 (순항 속도)',
    },
    facts: {
      en: 'Jet airliners typically cruise at roughly 900 km/h (560 mph).',
      es: 'Los aviones comerciales suelen volar a unos 900 km/h.',
      de: 'Verkehrsflugzeuge fliegen typischerweise mit rund 900 km/h.',
      fr: 'Les avions de ligne volent généralement autour de 900 km/h.',
      it: 'Gli aerei di linea viaggiano a circa 900 km/h.',
      pt: 'Aviões comerciais costumam voar a cerca de 900 km/h.',
      ru: 'Пассажирские самолёты обычно летят со скоростью около 900 км/ч.',
      ja: '一般的なジェット旅客機の巡航速度は時速約900 kmです。',
      zh: '民航喷气式客机的典型巡航速度约为 900 公里/小时。',
      ko: '민항 여객기의 평균 순항 속도는 시속 약 900 km/h입니다.',
    },
  },
  {
    id: 'speed-of-sound',
    emoji: '🔊',
    speedKmh: 1235,
    names: {
      en: 'Speed of Sound (Mach 1)',
      es: 'Velocidad del Sonido (Mach 1)',
      de: 'Schallgeschwindigkeit (Mach 1)',
      fr: 'Vitesse du Son (Mach 1)',
      it: 'Velocità del Suono (Mach 1)',
      pt: 'Velocidade do Som (Mach 1)',
      ru: 'Скорость звука (Мах 1)',
      ja: '音速（マッハ1）',
      zh: '音速（1马赫）',
      ko: '음속 (마하 1)',
    },
    facts: {
      en: 'At sea level (20°C), sound travels through air at 1,235 km/h (767 mph).',
      es: 'Al nivel del mar, el sonido viaja a 1.235 km/h.',
      de: 'Auf Meereshöhe breitet sich Schall mit 1.235 km/h aus.',
      fr: 'Au niveau de la mer, le son se propage à 1 235 km/h.',
      it: 'A livello del mare, il suono viaggia a 1.235 km/h.',
      pt: 'Ao nível do mar, o som viaja a 1.235 km/h.',
      ru: 'На уровне моря скорость звука в воздухе составляет 1 235 км/ч.',
      ja: '海面付近（20℃）での音速は時速約1,235 kmです。',
      zh: '海平面（20°C）空气中的音速约为 1,235 公里/小时。',
      ko: '해수면(20°C) 공기 중 소리의 속도는 시속 약 1,235 km/h입니다.',
    },
  },
  {
    id: 'iss-orbit',
    emoji: '🛰️',
    speedKmh: 27600,
    names: {
      en: 'International Space Station',
      es: 'Estación Espacial Internacional',
      de: 'Internationale Raumstation (ISS)',
      fr: 'Station Spatiale Internationale',
      it: 'Stazione Spaziale Internazionale',
      pt: 'Estação Espacial Internacional',
      ru: 'МКС (орбитальная скорость)',
      ja: '国際宇宙ステーション (ISS)',
      zh: '国际空间站（轨道速度）',
      ko: '국제우주정거장 (ISS 궤도 속도)',
    },
    facts: {
      en: 'The ISS orbits Earth at 27,600 km/h (17,150 mph), circling the planet every 90 minutes.',
      es: 'La EEI orbita la Tierra a 27.600 km/h.',
      de: 'Die ISS umkreist die Erde mit 27.600 km/h.',
      fr: 'L’ISS orbite autour de la Terre à 27 600 km/h.',
      it: 'La ISS orbita attorno alla Terra a 27.600 km/h.',
      pt: 'A ISS orbita a Terra a 27.600 km/h.',
      ru: 'МКС движется по орбите со скоростью 27 600 км/ч.',
      ja: 'ISSは時速約27,600 kmで地球を約90分で1周しています。',
      zh: '国际空间站以约 27,600 公里/小时的速度绕地球运行，每90分钟一圈。',
      ko: 'ISS는 시속 약 27,600 km/h의 속도로 90분마다 지구를 한 바퀴 돕니다.',
    },
  },
  {
    id: 'earth-orbit',
    emoji: '🌍',
    speedKmh: 107200,
    names: {
      en: 'Earth Orbiting the Sun',
      es: 'La Tierra alrededor del Sol',
      de: 'Erde um die Sonne',
      fr: 'La Terre autour du Soleil',
      it: 'La Terra attorno al Sole',
      pt: 'A Terra ao redor do Sol',
      ru: 'Земля вокруг Солнца',
      ja: '地球の公転速度',
      zh: '地球公转速度',
      ko: '지구의 공전 속도',
    },
    facts: {
      en: 'Earth races around the Sun at an average orbital speed of 107,200 km/h (66,600 mph).',
      es: 'La Tierra orbita el Sol a una velocidad media de 107.200 km/h.',
      de: 'Die Erde rast mit rund 107.200 km/h um die Sonne.',
      fr: 'La Terre tourne autour du Soleil à environ 107 200 km/h.',
      it: 'La Terra orbita attorno al Sole a circa 107.200 km/h.',
      pt: 'A Terra orbita o Sol a cerca de 107.200 km/h.',
      ru: 'Земля движется вокруг Солнца со скоростью 107 200 км/ч.',
      ja: '地球は太陽の周りを時速約107,200 kmで公転しています。',
      zh: '地球绕太阳公转的平均速度约为 107,200 公里/小时。',
      ko: '지구는 태양 주위를 평균 시속 약 107,200 km/h로 공전합니다.',
    },
  },
];

export function getSpeedItemLocalized(item: SpeedItem, locale: string) {
  return {
    name: item.names[locale] || item.names['en'],
    fact: item.facts[locale] || item.facts['en'],
  };
}

export function formatSpeed(kmh: number, unitSystem: 'metric' | 'us'): string {
  const val = unitSystem === 'us' ? kmh * 0.621371 : kmh;
  const unit = unitSystem === 'us' ? 'mph' : 'km/h';
  if (val < 1) return `${val.toFixed(3)} ${unit}`;
  if (val < 20) return `${val.toFixed(1)} ${unit}`;
  return `${Math.round(val).toLocaleString()} ${unit}`;
}

export function seededRandomSpeed(seedStr: string): () => number {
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

export function generateSpeedRounds(count: number, rng: () => number): SpeedItem[] {
  const pool = [...SPEED_ITEMS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(count, pool.length));
}

export function calculateSpeedScore(
  guessKmh: number,
  actualKmh: number
): {
  score: number;
  pctOff: number;
} {
  if (guessKmh <= 0 || actualKmh <= 0) return { score: 0, pctOff: 100 };
  const ratio = Math.max(guessKmh / actualKmh, actualKmh / guessKmh);
  const pctOff = Math.round((Math.abs(guessKmh - actualKmh) / actualKmh) * 100);
  if (ratio <= 1.05) return { score: 100, pctOff };
  const logErr = Math.log10(ratio);
  const score = Math.max(0, Math.min(100, Math.round(100 * Math.exp(-0.9 * logErr))));
  return { score, pctOff };
}
