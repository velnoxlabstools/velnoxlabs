export type WeightCategory = 'animals' | 'planets' | 'objects' | 'food';

export interface WeightItem {
  id: string;
  category: WeightCategory;
  /** Real-world mass/weight in kilograms */
  weightKg: number;
  emoji: string;
  names: Record<string, string>;
  facts: Record<string, string>;
}

export const WEIGHT_ITEMS: WeightItem[] = [
  // ===================== EVERYDAY & FOOD =====================
  {
    id: 'apple',
    category: 'food',
    weightKg: 0.18,
    emoji: '🍎',
    names: {
      en: 'Medium Apple',
      es: 'Manzana Mediana',
      de: 'Mittelgroßer Apfel',
      fr: 'Pomme Moyenne',
      it: 'Mela Media',
      pt: 'Maçã Média',
      ru: 'Среднее яблоко',
      ja: 'りんご（中サイズ）',
      zh: '中等大小苹果',
      ko: '중간 크기 사과',
    },
    facts: {
      en: 'A standard medium apple weighs roughly 180 g (0.18 kg / 6.3 oz).',
      es: 'Una manzana mediana pesa unos 180 g (0,18 kg).',
      de: 'Ein mittelgroßer Apfel wiegt etwa 180 g (0,18 kg).',
      fr: 'Une pomme moyenne pèse environ 180 g (0,18 kg).',
      it: 'Una mela media pesa circa 180 g (0,18 kg).',
      pt: 'Uma maçã média pesa cerca de 180 g (0,18 kg).',
      ru: 'Среднее яблоко весит около 180 г (0,18 кг).',
      ja: '一般的なりんご1個の重さは約180 g（0.18 kg）です。',
      zh: '一个中等大小的苹果重约 180 克（0.18 千克）。',
      ko: '보통 크기 사과 1개의 무게는 약 180 g(0.18 kg)입니다.',
    },
  },
  {
    id: 'smartphone',
    category: 'objects',
    weightKg: 0.2,
    emoji: '📱',
    names: {
      en: 'Smartphone',
      es: 'Teléfono Inteligente',
      de: 'Smartphone',
      fr: 'Smartphone',
      it: 'Smartphone',
      pt: 'Smartphone',
      ru: 'Смартфон',
      ja: 'スマートフォン',
      zh: '智能手机',
      ko: '스마트폰',
    },
    facts: {
      en: 'A typical modern smartphone weighs around 200 g (0.20 kg).',
      es: 'Un smartphone moderno pesa alrededor de 200 g (0,20 kg).',
      de: 'Ein modernes Smartphone wiegt rund 200 g (0,20 kg).',
      fr: 'Un smartphone moderne pèse environ 200 g (0,20 kg).',
      it: 'Uno smartphone moderno pesa circa 200 g (0,20 kg).',
      pt: 'Um smartphone moderno pesa cerca de 200 g (0,20 kg).',
      ru: 'Современный смартфон весит около 200 г (0,20 кг).',
      ja: '一般的なスマートフォンの重さは約200 g（0.20 kg）です。',
      zh: '一部现代智能手机重约 200 克（0.20 千克）。',
      ko: '현대 스마트폰의 평균 무게는 약 200 g(0.20 kg)입니다.',
    },
  },
  {
    id: 'water-bottle-1l',
    category: 'food',
    weightKg: 1.0,
    emoji: '💧',
    names: {
      en: '1-Liter Water Bottle',
      es: 'Botella de Agua (1 L)',
      de: '1-Liter-Wasserflasche',
      fr: 'Bouteille d’Eau (1 L)',
      it: 'Bottiglia d’Acqua (1 L)',
      pt: 'Garrafa de Água (1 L)',
      ru: 'Бутылка воды (1 л)',
      ja: '1リットルの水ボトル',
      zh: '1升装瓶装水',
      ko: '1리터 생수병',
    },
    facts: {
      en: '1 liter of pure water has a mass of almost exactly 1.0 kg (2.2 lb).',
      es: '1 litro de agua pura tiene una masa de 1,0 kg.',
      de: '1 Liter reines Wasser wiegt ziemlich genau 1,0 kg.',
      fr: '1 litre d’eau pure pèse presque exactement 1,0 kg.',
      it: '1 litro di acqua pura pesa quasi esattamente 1,0 kg.',
      pt: '1 litro de água pura pesa quase exatamente 1,0 kg.',
      ru: '1 литр чистой воды весит почти ровно 1,0 кг.',
      ja: '純水1リットルの質量はほぼ正確に1.0 kgです。',
      zh: '1 升纯水的质量几乎恰好为 1.0 千克。',
      ko: '순수한 물 1리터의 무게는 정확히 약 1.0 kg입니다.',
    },
  },
  {
    id: 'watermelon',
    category: 'food',
    weightKg: 6.0,
    emoji: '🍉',
    names: {
      en: 'Whole Watermelon',
      es: 'Sandía Entera',
      de: 'Ganze Wassermelone',
      fr: 'Pastèque Entière',
      it: 'Anguria Intera',
      pt: 'Melancia Inteira',
      ru: 'Целый арбуз',
      ja: 'スイカ1玉',
      zh: '整颗西瓜',
      ko: '수박 1통',
    },
    facts: {
      en: 'A standard whole watermelon averages 6.0 kg (13.2 lb).',
      es: 'Una sandía entera estándar pesa en promedio 6,0 kg.',
      de: 'Eine handelsübliche Wassermelone wiegt im Schnitt 6,0 kg.',
      fr: 'Une pastèque entière pèse en moyenne 6,0 kg.',
      it: 'Un’anguria intera pesa in media 6,0 kg.',
      pt: 'Uma melancia inteira pesa em média 6,0 kg.',
      ru: 'Средний целый арбуз весит около 6,0 кг.',
      ja: '標準的なスイカ1玉の重さは約6.0 kgです。',
      zh: '一颗标准整西瓜平均重约 6.0 千克。',
      ko: '보통 크기의 수박 1통 무게는 평균 6.0 kg입니다.',
    },
  },
  {
    id: 'gold-bar',
    category: 'objects',
    weightKg: 12.4,
    emoji: '🪙',
    names: {
      en: 'Standard Gold Bar',
      es: 'Lingote de Oro Estándar',
      de: 'Standard-Goldbarren',
      fr: 'Lingot d’Or Standard',
      it: 'Lingotto d’Oro Standard',
      pt: 'Barra de Ouro Padrão',
      ru: 'Стандартный золотой слиток',
      ja: '標準的な金の延べ棒',
      zh: '标准金条（银行交割砖）',
      ko: '표준 골드바 (400온스)',
    },
    facts: {
      en: 'A Good Delivery central-bank gold bar weighs 12.4 kg (400 troy oz).',
      es: 'Un lingote de oro bancario pesa 12,4 kg.',
      de: 'Ein Standard-Bankgoldbarren wiegt 12,4 kg.',
      fr: 'Un lingot d’or bancaire standard pèse 12,4 kg.',
      it: 'Un lingotto d’oro bancario pesa 12,4 kg.',
      pt: 'Uma barra de ouro padrão bancário pesa 12,4 kg.',
      ru: 'Стандартный банковский золотой слиток весит 12,4 кг.',
      ja: '中央銀行が保有する標準的な金塊は1本12.4 kgです。',
      zh: '央行标准交割金砖每块重约 12.4 千克。',
      ko: '중앙은행 표준 골드바 1개의 무게는 12.4 kg입니다.',
    },
  },

  // ===================== ANIMALS =====================
  {
    id: 'house-cat',
    category: 'animals',
    weightKg: 4.5,
    emoji: '🐈',
    names: {
      en: 'House Cat',
      es: 'Gato Doméstico',
      de: 'Hauskatze',
      fr: 'Chat Domestique',
      it: 'Gatto Domestico',
      pt: 'Gato Doméstico',
      ru: 'Домашняя кошка',
      ja: 'イエネコ',
      zh: '家猫',
      ko: '집고양이',
    },
    facts: {
      en: 'An average adult domestic cat weighs 4.5 kg (10 lb).',
      es: 'Un gato doméstico adulto pesa en promedio 4,5 kg.',
      de: 'Eine ausgewachsene Hauskatze wiegt im Schnitt 4,5 kg.',
      fr: 'Un chat domestique adulte pèse en moyenne 4,5 kg.',
      it: 'Un gatto domestico adulto pesa in media 4,5 kg.',
      pt: 'Um gato doméstico adulto pesa em média 4,5 kg.',
      ru: 'Взрослая домашняя кошка весит в среднем 4,5 кг.',
      ja: '成猫の平均体重は約4.5 kgです。',
      zh: '成年家猫的平均体重约为 4.5 千克。',
      ko: '성묘 집고양이의 평균 몸무게는 약 4.5 kg입니다.',
    },
  },
  {
    id: 'golden-retriever',
    category: 'animals',
    weightKg: 32,
    emoji: '🐕',
    names: {
      en: 'Golden Retriever',
      es: 'Golden Retriever',
      de: 'Golden Retriever',
      fr: 'Golden Retriever',
      it: 'Golden Retriever',
      pt: 'Golden Retriever',
      ru: 'Золотистый ретривер',
      ja: 'ゴールデン・レトリバー',
      zh: '金毛寻回犬',
      ko: '골든 리트리버',
    },
    facts: {
      en: 'Adult Golden Retrievers average 32 kg (70 lb).',
      es: 'Un Golden Retriever adulto pesa en promedio 32 kg.',
      de: 'Ausgewachsene Golden Retriever wiegen durchschnittlich 32 kg.',
      fr: 'Un Golden Retriever adulte pèse en moyenne 32 kg.',
      it: 'Un Golden Retriever adulto pesa in media 32 kg.',
      pt: 'Um Golden Retriever adulto pesa em média 32 kg.',
      ru: 'Взрослый золотистый ретривер весит в среднем 32 кг.',
      ja: '成犬のゴールデン・レトリバーの平均体重は約32 kgです。',
      zh: '成年金毛寻回犬平均重约 32 千克。',
      ko: '성견 골든 리트리버의 평균 몸무게는 약 32 kg입니다.',
    },
  },
  {
    id: 'giant-panda',
    category: 'animals',
    weightKg: 105,
    emoji: '🐼',
    names: {
      en: 'Giant Panda',
      es: 'Oso Panda Gigante',
      de: 'Großer Panda',
      fr: 'Panda Géant',
      it: 'Panda Gigante',
      pt: 'Panda-Gigante',
      ru: 'Большая панда',
      ja: 'ジャイアントパンダ',
      zh: '大熊猫',
      ko: '자이언트 판다',
    },
    facts: {
      en: 'Adult giant pandas average 105 kg (231 lb).',
      es: 'Los pandas gigantes adultos pesan unos 105 kg.',
      de: 'Erwachsene Große Pandas wiegen im Schnitt 105 kg.',
      fr: 'Un panda géant adulte pèse en moyenne 105 kg.',
      it: 'Un panda gigante adulto pesa in media 105 kg.',
      pt: 'Um panda-gigante adulto pesa em média 105 kg.',
      ru: 'Взрослая большая панда весит около 105 кг.',
      ja: '成獣のジャイアントパンダの平均体重は約105 kgです。',
      zh: '成年大熊猫平均体重约为 105 千克。',
      ko: '성체 자이언트 판다의 평균 무게는 약 105 kg입니다.',
    },
  },
  {
    id: 'african-lion',
    category: 'animals',
    weightKg: 190,
    emoji: '🦁',
    names: {
      en: 'Male African Lion',
      es: 'León Africano Macho',
      de: 'Afrikanischer Löwe',
      fr: 'Lion d’Afrique Mâle',
      it: 'Leone Africano Maschio',
      pt: 'Leão-Africano Macho',
      ru: 'Африканский лев',
      ja: 'オスのライオン',
      zh: '雄性非洲狮',
      ko: '수컷 아프리카사자',
    },
    facts: {
      en: 'Adult male lions weigh around 190 kg (420 lb).',
      es: 'Un león macho adulto pesa alrededor de 190 kg.',
      de: 'Ausgewachsene männliche Löwen wiegen rund 190 kg.',
      fr: 'Un lion mâle adulte pèse environ 190 kg.',
      it: 'Un leone maschio adulto pesa circa 190 kg.',
      pt: 'Um leão macho adulto pesa cerca de 190 kg.',
      ru: 'Взрослый самец льва весит около 190 кг.',
      ja: 'オスのライオンの平均体重は約190 kgです。',
      zh: '成年雄性非洲狮体重约为 190 千克。',
      ko: '성체 수컷 사자의 무게는 약 190 kg입니다.',
    },
  },
  {
    id: 'polar-bear',
    category: 'animals',
    weightKg: 450,
    emoji: '🐻‍❄️',
    names: {
      en: 'Polar Bear',
      es: 'Oso Polar',
      de: 'Eisbär',
      fr: 'Ours Polaire',
      it: 'Orso Polare',
      pt: 'Urso-Polar',
      ru: 'Белый медведь',
      ja: 'ホッキョクグマ',
      zh: '北极熊',
      ko: '북극곰',
    },
    facts: {
      en: 'Adult male polar bears average 450 kg (990 lb).',
      es: 'Los osos polares machos pesan en promedio 450 kg.',
      de: 'Ausgewachsene männliche Eisbären wiegen im Schnitt 450 kg.',
      fr: 'Les ours polaires mâles pèsent en moyenne 450 kg.',
      it: 'Gli orsi polari maschi pesano in media 450 kg.',
      pt: 'Ursos-polares machos pesam em média 450 kg.',
      ru: 'Взрослый самец белого медведя весит в среднем 450 кг.',
      ja: 'オスのホッキョクグマの平均体重は約450 kgです。',
      zh: '成年雄性北极熊平均重约 450 千克。',
      ko: '성체 수컷 북극곰의 평균 무게는 약 450 kg입니다.',
    },
  },
  {
    id: 'great-white-shark',
    category: 'animals',
    weightKg: 1100,
    emoji: '🦈',
    names: {
      en: 'Great White Shark',
      es: 'Tiburón Blanco',
      de: 'Weißer Hai',
      fr: 'Grand Requin Blanc',
      it: 'Grande Squalo Bianco',
      pt: 'Tubarão-Branco',
      ru: 'Белая акула',
      ja: 'ホホジロザメ',
      zh: '大白鲨',
      ko: '백상아리',
    },
    facts: {
      en: 'Mature Great White Sharks typically weigh around 1,100 kg (2,425 lb).',
      es: 'Un tiburón blanco adulto suele pesar unos 1.100 kg.',
      de: 'Ausgewachsene Weiße Haie wiegen typischerweise rund 1.100 kg.',
      fr: 'Un grand requin blanc adulte pèse généralement environ 1 100 kg.',
      it: 'Un grande squalo bianco adulto pesa tipicamente circa 1.100 kg.',
      pt: 'Um tubarão-branco adulto pesa cerca de 1.100 kg.',
      ru: 'Взрослая белая акула обычно весит около 1 100 кг.',
      ja: '成体のホホジロザメの平均体重は約1,100 kgです。',
      zh: '成年大白鲨的体重通常约为 1,100 千克。',
      ko: '성체 백상아리의 평균 무게는 약 1,100 kg입니다.',
    },
  },
  {
    id: 'african-elephant',
    category: 'animals',
    weightKg: 6000,
    emoji: '🐘',
    names: {
      en: 'African Bush Elephant',
      es: 'Elefante Africano',
      de: 'Afrikanischer Elefant',
      fr: 'Éléphant d’Afrique',
      it: 'Elefante Africano',
      pt: 'Elefante-Africano',
      ru: 'Африканский слон',
      ja: 'アフリカゾウ',
      zh: '非洲草原象',
      ko: '아프리카코끼리',
    },
    facts: {
      en: 'Adult bull African elephants average 6,000 kg (6 metric tons).',
      es: 'Un elefante africano macho pesa en promedio 6.000 kg.',
      de: 'Ausgewachsene Afrikanische Elefantenbullen wiegen rund 6.000 kg.',
      fr: 'Un éléphant d’Afrique mâle pèse en moyenne 6 000 kg.',
      it: 'Un elefante africano maschio pesa in media 6.000 kg.',
      pt: 'Um elefante-africano macho pesa em média 6.000 kg.',
      ru: 'Взрослый самец африканского слона весит в среднем 6 000 кг.',
      ja: 'オスのアフリカゾウの平均体重は約6,000 kg（6トン）です。',
      zh: '成年雄性非洲象平均体重约 6,000 千克（6 吨）。',
      ko: '성체 수컷 아프리카코끼리의 평균 무게는 약 6,000 kg(6톤)입니다.',
    },
  },
  {
    id: 'blue-whale',
    category: 'animals',
    weightKg: 140000,
    emoji: '🐋',
    names: {
      en: 'Blue Whale',
      es: 'Ballena Azul',
      de: 'Blauwal',
      fr: 'Baleine Bleue',
      it: 'Balenottera Azzurra',
      pt: 'Baleia-Azul',
      ru: 'Синий кит',
      ja: 'シロナガスクジラ',
      zh: '蓝鲸',
      ko: '대왕고래',
    },
    facts: {
      en: 'An adult blue whale weighs roughly 140,000 kg (140 metric tons).',
      es: 'Una ballena azul adulta pesa alrededor de 140.000 kg.',
      de: 'Ein ausgewachsener Blauwal wiegt etwa 140.000 kg (140 Tonnen).',
      fr: 'Une baleine bleue adulte pèse environ 140 000 kg (140 tonnes).',
      it: 'Una balenottera azzurra adulta pesa circa 140.000 kg.',
      pt: 'Uma baleia-azul adulta pesa cerca de 140.000 kg.',
      ru: 'Взрослый синий кит весит около 140 000 кг (140 тонн).',
      ja: '成体のシロナガスクジラは約140,000 kg（140トン）に達します。',
      zh: '成年蓝鲸的体重约为 140,000 千克（140 吨）。',
      ko: '성체 대왕고래의 무게는 약 140,000 kg(140톤)입니다.',
    },
  },

  // ===================== LANDMARKS & VEHICLES =====================
  {
    id: 'grand-piano',
    category: 'objects',
    weightKg: 380,
    emoji: '🎹',
    names: {
      en: 'Concert Grand Piano',
      es: 'Piano de Cola',
      de: 'Konzertflügel',
      fr: 'Piano à Queue',
      it: 'Pianoforte a Coda',
      pt: 'Piano de Cauda',
      ru: 'Концертный рояль',
      ja: 'グランドピアノ',
      zh: '三角钢琴',
      ko: '그랜드 피아노',
    },
    facts: {
      en: 'A concert grand piano weighs roughly 380 kg (840 lb).',
      es: 'Un piano de cola pesa alrededor de 380 kg.',
      de: 'Ein Konzertflügel wiegt etwa 380 kg.',
      fr: 'Un piano à queue de concert pèse environ 380 kg.',
      it: 'Un pianoforte a coda da concerto pesa circa 380 kg.',
      pt: 'Um piano de cauda pesa cerca de 380 kg.',
      ru: 'Концертный рояль весит около 380 кг.',
      ja: 'コンサート用グランドピアノの重さは約380 kgです。',
      zh: '一架演奏级三角钢琴重约 380 千克。',
      ko: '콘서트용 그랜드 피아노의 무게는 약 380 kg입니다.',
    },
  },
  {
    id: 'sedan-car',
    category: 'objects',
    weightKg: 1500,
    emoji: '🚗',
    names: {
      en: 'Mid-Size Sedan Car',
      es: 'Automóvil Sedán',
      de: 'Mittelklasse-PKW',
      fr: 'Voiture Berline',
      it: 'Automobile Berlina',
      pt: 'Carro Sedan Médio',
      ru: 'Легковой автомобиль',
      ja: '中型セダン車',
      zh: '中型轿车',
      ko: '중형 세단 자동차',
    },
    facts: {
      en: 'A typical mid-size family car has a curb weight of 1,500 kg (3,300 lb).',
      es: 'Un automóvil familiar típico pesa unos 1.500 kg.',
      de: 'Ein typischer Mittelklassewagen wiegt rund 1.500 kg.',
      fr: 'Une berline familiale pèse environ 1 500 kg.',
      it: 'Una berlina media pesa circa 1.500 kg.',
      pt: 'Um carro sedan médio pesa cerca de 1.500 kg.',
      ru: 'Типичный семейный седан весит около 1 500 кг.',
      ja: '一般的な中型乗用車の車両重量は約1,500 kgです。',
      zh: '一辆普通中型家用轿车重约 1,500 千克。',
      ko: '일반 중형 세단의 공차 중량은 약 1,500 kg입니다.',
    },
  },
  {
    id: 'london-bus',
    category: 'objects',
    weightKg: 12600,
    emoji: '🚌',
    names: {
      en: 'Double-Decker Bus',
      es: 'Autobús de Dos Pisos',
      de: 'Doppeldeckerbus',
      fr: 'Bus à Impériale',
      it: 'Autobus a Due Piani',
      pt: 'Ônibus de Dois Andares',
      ru: 'Двухэтажный автобус',
      ja: '2階建てバス',
      zh: '双层巴士',
      ko: '이층 버스',
    },
    facts: {
      en: 'An unladen double-decker bus weighs roughly 12,600 kg (12.6 tons).',
      es: 'Un autobús de dos pisos vacío pesa unos 12.600 kg.',
      de: 'Ein leerer Doppeldeckerbus wiegt etwa 12.600 kg.',
      fr: 'Un bus à impériale à vide pèse environ 12 600 kg.',
      it: 'Un autobus a due piani vuoto pesa circa 12.600 kg.',
      pt: 'Um ônibus de dois andares vazio pesa cerca de 12.600 kg.',
      ru: 'Пустой двухэтажный автобус весит около 12 600 кг.',
      ja: '空車状態の2階建てバスの重さは約12,600 kgです。',
      zh: '一辆空载双层巴士重约 12,600 千克。',
      ko: '빈 이층 버스의 무게는 약 12,600 kg입니다.',
    },
  },
  {
    id: 'boeing-747',
    category: 'objects',
    weightKg: 183500,
    emoji: '✈️',
    names: {
      en: 'Boeing 747 (Empty)',
      es: 'Boeing 747 (Vacío)',
      de: 'Boeing 747 (Leer)',
      fr: 'Boeing 747 (À vide)',
      it: 'Boeing 747 (Vuoto)',
      pt: 'Boeing 747 (Vazio)',
      ru: 'Boeing 747 (пустой)',
      ja: 'ボーイング747（空虚重量）',
      zh: '波音747（空重）',
      ko: '보잉 747 (빈 기체)',
    },
    facts: {
      en: 'An empty Boeing 747-400 weighs about 183,500 kg (183.5 tons).',
      es: 'Un Boeing 747-400 vacío pesa unos 183.500 kg.',
      de: 'Eine leere Boeing 747-400 wiegt etwa 183.500 kg.',
      fr: 'Un Boeing 747-400 à vide pèse environ 183 500 kg.',
      it: 'Un Boeing 747-400 vuoto pesa circa 183.500 kg.',
      pt: 'Um Boeing 747-400 vazio pesa cerca de 183.500 kg.',
      ru: 'Пустой Boeing 747-400 весит около 183 500 кг.',
      ja: 'ボーイング747-400の機体のみの重さは約183,500 kgです。',
      zh: '一架空载的波音 747-400 客机重约 183,500 千克。',
      ko: '연료와 승객을 제외한 보잉 747-400 무게는 약 183,500 kg입니다.',
    },
  },
  {
    id: 'eiffel-tower',
    category: 'objects',
    weightKg: 7300000,
    emoji: '🗼',
    names: {
      en: 'Eiffel Tower (Iron Structure)',
      es: 'Torre Eiffel (Hierro)',
      de: 'Eiffelturm (Eisenstruktur)',
      fr: 'Tour Eiffel (Structure)',
      it: 'Torre Eiffel (Struttura)',
      pt: 'Torre Eiffel (Estrutura)',
      ru: 'Эйфелева башня (металл)',
      ja: 'エッフェル塔（鉄骨部分）',
      zh: '埃菲尔铁塔（钢铁结构）',
      ko: '에펠탑 (철골 구조)',
    },
    facts: {
      en: 'The wrought-iron framework of the Eiffel Tower weighs 7,300,000 kg (7,300 tons).',
      es: 'La estructura de hierro de la Torre Eiffel pesa 7.300.000 kg.',
      de: 'Die Eisenkonstruktion des Eiffelturms wiegt 7.300.000 kg.',
      fr: 'La charpente en fer de la Tour Eiffel pèse 7 300 000 kg.',
      it: 'La struttura in ferro della Torre Eiffel pesa 7.300.000 kg.',
      pt: 'A estrutura de ferro da Torre Eiffel pesa 7.300.000 kg.',
      ru: 'Металлоконструкция Эйфелевой башни весит 7 300 000 кг.',
      ja: 'エッフェル塔の鉄骨部分の重さは約7,300,000 kg（7,300トン）です。',
      zh: '埃菲尔铁塔的熟铁结构重达 7,300,000 千克（7,300 吨）。',
      ko: '에펠탑의 철골 구조물 무게는 7,300,000 kg(7,300톤)입니다.',
    },
  },
  {
    id: 'titanic',
    category: 'objects',
    weightKg: 52310000,
    emoji: '🚢',
    names: {
      en: 'RMS Titanic',
      es: 'RMS Titanic',
      de: 'RMS Titanic',
      fr: 'RMS Titanic',
      it: 'RMS Titanic',
      pt: 'RMS Titanic',
      ru: 'Титаник',
      ja: 'タイタニック号',
      zh: '泰坦尼克号',
      ko: '타이타닉호',
    },
    facts: {
      en: 'The RMS Titanic had a displacement mass of about 52,310,000 kg (52,310 tons).',
      es: 'El RMS Titanic desplazaba unos 52.310.000 kg.',
      de: 'Die RMS Titanic hatte eine Verdrängung von rund 52.310.000 kg.',
      fr: 'Le RMS Titanic avait un déplacement d’environ 52 310 000 kg.',
      it: 'Il RMS Titanic aveva un dislocamento di circa 52.310.000 kg.',
      pt: 'O RMS Titanic tinha um deslocamento de cerca de 52.310.000 kg.',
      ru: 'Водоизмещение «Титаника» составляло около 52 310 000 кг.',
      ja: 'タイタニック号の排水量は約52,310,000 kg（52,310トン）でした。',
      zh: '泰坦尼克号的排水量约为 52,310,000 千克（52,310 吨）。',
      ko: '타이타닉호의 배수량은 약 52,310,000 kg(52,310톤)이었습니다.',
    },
  },

  // ===================== SPACE & PLANETS =====================
  {
    id: 'iss',
    category: 'planets',
    weightKg: 420000,
    emoji: '🛰️',
    names: {
      en: 'International Space Station',
      es: 'Estación Espacial Internacional',
      de: 'Internationale Raumstation (ISS)',
      fr: 'Station Spatiale Internationale',
      it: 'Stazione Spaziale Internazionale',
      pt: 'Estação Espacial Internacional',
      ru: 'Международная космическая станция',
      ja: '国際宇宙ステーション (ISS)',
      zh: '国际空间站',
      ko: '국제우주정거장 (ISS)',
    },
    facts: {
      en: 'The ISS has a total mass of approximately 420,000 kg (420 metric tons).',
      es: 'La EEI tiene una masa aproximada de 420.000 kg.',
      de: 'Die ISS hat eine Gesamtmasse von rund 420.000 kg.',
      fr: 'L’ISS a une masse totale d’environ 420 000 kg.',
      it: 'La ISS ha una massa totale di circa 420.000 kg.',
      pt: 'A ISS tem uma massa total de cerca de 420.000 kg.',
      ru: 'Общая масса МКС составляет около 420 000 кг.',
      ja: '国際宇宙ステーション（ISS）の総質量は約420,000 kgです。',
      zh: '国际空间站的总质量约为 420,000 千克（420 吨）。',
      ko: '국제우주정거장(ISS)의 총 질량은 약 420,000 kg입니다.',
    },
  },
  {
    id: 'deimos',
    category: 'planets',
    weightKg: 1.48e15,
    emoji: '🪨',
    names: {
      en: 'Deimos (Moon of Mars)',
      es: 'Deimos (Luna de Marte)',
      de: 'Deimos (Marsmond)',
      fr: 'Déimos (Lune de Mars)',
      it: 'Deimos (Luna di Marte)',
      pt: 'Deimos (Lua de Marte)',
      ru: 'Деймос (спутник Марса)',
      ja: 'ダイモス（火星の衛星）',
      zh: '火卫二（戴摩斯）',
      ko: '데이모스 (화성의 위성)',
    },
    facts: {
      en: 'Mars’s outer moon Deimos has a mass of 1.48 × 10¹⁵ kg.',
      es: 'Deimos tiene una masa de 1,48 × 10¹⁵ kg.',
      de: 'Der Marsmond Deimos hat eine Masse von 1,48 × 10¹⁵ kg.',
      fr: 'Déimos a une masse de 1,48 × 10¹⁵ kg.',
      it: 'Deimos ha una massa di 1,48 × 10¹⁵ kg.',
      pt: 'Deimos tem uma massa de 1,48 × 10¹⁵ kg.',
      ru: 'Масса спутника Марса Деймоса составляет 1,48 × 10¹⁵ кг.',
      ja: '火星の衛星ダイモスの質量は1.48 × 10¹⁵ kgです。',
      zh: '火卫二的质量约为 1.48 × 10¹⁵ 千克。',
      ko: '화성의 위성 데이모스의 질량은 1.48 × 10¹⁵ kg입니다.',
    },
  },
  {
    id: 'phobos',
    category: 'planets',
    weightKg: 1.07e16,
    emoji: '🌑',
    names: {
      en: 'Phobos (Moon of Mars)',
      es: 'Fobos (Luna de Marte)',
      de: 'Phobos (Marsmond)',
      fr: 'Phobos (Lune de Mars)',
      it: 'Fobos (Luna di Marte)',
      pt: 'Fobos (Lua de Marte)',
      ru: 'Фобос (спутник Марса)',
      ja: 'フォボス（火星の衛星）',
      zh: '火卫一（福波斯）',
      ko: '포보스 (화성의 위성)',
    },
    facts: {
      en: 'Phobos has a mass of 1.07 × 10¹⁶ kg — roughly 7.2 times heavier than Deimos.',
      es: 'Fobos tiene una masa de 1,07 × 10¹⁶ kg (7,2 veces más que Deimos).',
      de: 'Phobos wiegt 1,07 × 10¹⁶ kg — etwa 7,2-mal mehr als Deimos.',
      fr: 'Phobos pèse 1,07 × 10¹⁶ kg, soit environ 7,2 fois Déimos.',
      it: 'Fobos pesa 1,07 × 10¹⁶ kg, circa 7,2 volte Deimos.',
      pt: 'Fobos pesa 1,07 × 10¹⁶ kg — cerca de 7,2 vezes mais que Deimos.',
      ru: 'Масса Фобоса — 1,07 × 10¹⁶ кг, примерно в 7,2 раза тяжелее Деймоса.',
      ja: 'フォボスの質量は1.07 × 10¹⁶ kg（ダイモスの約7.2倍）です。',
      zh: '火卫一的质量约为 1.07 × 10¹⁶ 千克（约火卫二的 7.2 倍）。',
      ko: '포보스의 질량은 1.07 × 10¹⁶ kg으로 데이모스의 약 7.2배입니다.',
    },
  },
  {
    id: 'the-moon',
    category: 'planets',
    weightKg: 7.35e22,
    emoji: '🌕',
    names: {
      en: 'The Moon',
      es: 'La Luna',
      de: 'Der Mond',
      fr: 'La Lune',
      it: 'La Luna',
      pt: 'A Lua',
      ru: 'Луна',
      ja: '月',
      zh: '月球',
      ko: '달',
    },
    facts: {
      en: 'Earth’s Moon has a mass of 7.35 × 10²² kg.',
      es: 'La Luna tiene una masa de 7,35 × 10²² kg.',
      de: 'Unser Mond hat eine Masse von 7,35 × 10²² kg.',
      fr: 'La Lune a une masse de 7,35 × 10²² kg.',
      it: 'La Luna ha una massa di 7,35 × 10²² kg.',
      pt: 'A Lua tem uma massa de 7,35 × 10²² kg.',
      ru: 'Масса Луны — 7,35 × 10²² кг.',
      ja: '月の質量は7.35 × 10²² kgです。',
      zh: '月球的质量为 7.35 × 10²² 千克。',
      ko: '달의 질량은 7.35 × 10²² kg입니다.',
    },
  },
  {
    id: 'earth',
    category: 'planets',
    weightKg: 5.97e24,
    emoji: '🌍',
    names: {
      en: 'Planet Earth',
      es: 'Planeta Tierra',
      de: 'Planet Erde',
      fr: 'Planète Terre',
      it: 'Pianeta Terra',
      pt: 'Planeta Terra',
      ru: 'Планета Земля',
      ja: '地球',
      zh: '地球',
      ko: '지구',
    },
    facts: {
      en: 'Earth has a mass of 5.97 × 10²⁴ kg — about 81 times the mass of the Moon.',
      es: 'La Tierra tiene una masa de 5,97 × 10²⁴ kg (unas 81 Lunas).',
      de: 'Die Erde hat eine Masse von 5,97 × 10²⁴ kg (etwa 81 Monde).',
      fr: 'La Terre pèse 5,97 × 10²⁴ kg, soit environ 81 Lunes.',
      it: 'La Terra ha una massa di 5,97 × 10²⁴ kg (circa 81 Lune).',
      pt: 'A Terra tem massa de 5,97 × 10²⁴ kg — cerca de 81 vezes a Lua.',
      ru: 'Масса Земли — 5,97 × 10²⁴ кг (примерно в 81 раз тяжелее Луны).',
      ja: '地球の質量は5.97 × 10²⁴ kg（月の約81倍）です。',
      zh: '地球质量为 5.97 × 10²⁴ 千克，约为月球质量的 81 倍。',
      ko: '지구의 질량은 5.97 × 10²⁴ kg으로 달의 약 81배입니다.',
    },
  },
  {
    id: 'jupiter',
    category: 'planets',
    weightKg: 1.9e27,
    emoji: '🪐',
    names: {
      en: 'Jupiter',
      es: 'Júpiter',
      de: 'Jupiter',
      fr: 'Jupiter',
      it: 'Giove',
      pt: 'Júpiter',
      ru: 'Юпитер',
      ja: '木星',
      zh: '木星',
      ko: '목성',
    },
    facts: {
      en: 'Jupiter has a mass of 1.90 × 10²⁷ kg — around 318 times the mass of Earth.',
      es: 'Júpiter pesa unas 318 veces la masa de la Tierra (1,90 × 10²⁷ kg).',
      de: 'Jupiter hat rund 318 Erdmassen (1,90 × 10²⁷ kg).',
      fr: 'Jupiter pèse environ 318 fois la masse de la Terre (1,90 × 10²⁷ kg).',
      it: 'Giove ha una massa pari a circa 318 Terre (1,90 × 10²⁷ kg).',
      pt: 'Júpiter tem cerca de 318 vezes a massa da Terra (1,90 × 10²⁷ kg).',
      ru: 'Масса Юпитера — 1,90 × 10²⁷ кг (примерно в 318 раз тяжелее Земли).',
      ja: '木星の質量は1.90 × 10²⁷ kgで、地球の約318倍です。',
      zh: '木星的质量约为 1.90 × 10²⁷ 千克，大约是地球的 318 倍。',
      ko: '목성의 질량은 1.90 × 10²⁷ kg으로 지구의 약 318배입니다.',
    },
  },
];

export function getWeightItemLocalized(item: WeightItem, locale: string) {
  return {
    name: item.names[locale] || item.names['en'],
    fact: item.facts[locale] || item.facts['en'],
  };
}

export function formatWeight(kg: number, unitSystem: 'metric' | 'us'): string {
  if (kg >= 1e12) {
    return `${kg.toExponential(2)} kg`;
  }
  if (unitSystem === 'us') {
    const lb = kg * 2.20462;
    if (lb >= 2000) {
      const shortTons = lb / 2000;
      if (shortTons >= 1000) return `${Math.round(shortTons).toLocaleString()} US tons`;
      return `${shortTons.toFixed(1)} US tons`;
    }
    if (lb < 2) {
      return `${(lb * 16).toFixed(1)} oz`;
    }
    return `${lb >= 100 ? Math.round(lb).toLocaleString() : lb.toFixed(1)} lb`;
  }
  if (kg >= 1000) {
    const tons = kg / 1000;
    if (tons >= 1000) return `${Math.round(tons).toLocaleString()} t`;
    return `${tons >= 10 ? Math.round(tons) : tons.toFixed(1)} t`;
  }
  if (kg < 1) {
    return `${Math.round(kg * 1000)} g`;
  }
  return `${kg >= 100 ? Math.round(kg).toLocaleString() : kg.toFixed(1)} kg`;
}

export function seededRandomWeight(seedStr: string): () => number {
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

export interface WeightPair {
  ref: WeightItem; // heavier item (1x on left)
  target: WeightItem; // lighter item (N x on right)
  actualCount: number;
}

export function generateWeightRounds(
  count: number,
  category: 'all' | WeightCategory,
  rng: () => number
): WeightPair[] {
  const pool =
    category === 'all' ? WEIGHT_ITEMS : WEIGHT_ITEMS.filter((i) => i.category === category);

  const pairs: WeightPair[] = [];
  const used = new Set<string>();
  let safety = 0;

  while (pairs.length < count && safety < 500) {
    safety++;
    const ref = pool[Math.floor(rng() * pool.length)];
    const candidates = pool.filter((item) => {
      if (item.id === ref.id) return false;
      const ratio = ref.weightKg / item.weightKg;
      return ratio >= 2 && ratio <= 500000;
    });

    if (candidates.length === 0) continue;
    const target = candidates[Math.floor(rng() * candidates.length)];
    const key = `${ref.id}__${target.id}`;
    if (used.has(key) && pool.length > 5) continue;

    used.add(key);
    pairs.push({
      ref,
      target,
      actualCount: Math.max(1, Math.round(ref.weightKg / target.weightKg)),
    });
  }

  return pairs;
}

/** Magnitudle Weigh It Up proportional log-error scoring (2x off -> ~85 pts, 10x -> ~42 pts) */
export function calculateWeightScore(
  guess: number,
  actual: number
): {
  score: number;
  pctOff: number;
} {
  if (guess <= 0 || actual <= 0) {
    return { score: 0, pctOff: 100 };
  }
  const ratio = Math.max(guess / actual, actual / guess);
  const pctOff = Math.round((Math.abs(guess - actual) / actual) * 100);
  if (ratio <= 1.05) {
    return { score: 100, pctOff };
  }
  const logErr = Math.log10(ratio);
  const score = Math.max(0, Math.min(100, Math.round(100 * Math.exp(-0.78 * logErr))));
  return { score, pctOff };
}
