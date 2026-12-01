export interface TimelineEvent {
  id: string;
  emoji: string;
  year: number;
  titles: Record<string, string>;
  facts: Record<string, string>;
}

export const TIMELINE_EVENTS: TimelineEvent[] = [
  {
    id: 'printing-press',
    emoji: '📜',
    year: 1440,
    titles: {
      en: 'Gutenberg Invents the Printing Press',
      es: 'Gutenberg inventa la imprenta',
      de: 'Gutenberg erfindet den Buchdruck',
      fr: 'Gutenberg invente l’imprimerie',
      it: 'Gutenberg inventa la stampa a caratteri mobili',
      pt: 'Gutenberg inventa a prensa móvel',
      ru: 'Гутенберг изобретает печатный станок',
      ja: 'グーテンベルクが活版印刷術を発明',
      zh: '古腾堡发明活字印刷机',
      ko: '구텐베르크의 금속 활자 인쇄기 발명',
    },
    facts: {
      en: 'Johannes Gutenberg introduced the movable-type printing press in Europe around 1440.',
      es: 'Johannes Gutenberg introdujo la imprenta de tipos móviles hacia 1440.',
      de: 'Johannes Gutenberg führte um 1440 den Buchdruck mit beweglichen Lettern ein.',
      fr: 'Johannes Gutenberg introduisit l’imprimerie à caractères mobiles vers 1440.',
      it: 'Johannes Gutenberg introdusse la stampa a caratteri mobili intorno al 1440.',
      pt: 'Johannes Gutenberg introduziu a imprensa de tipos móveis por volta de 1440.',
      ru: 'Иоганн Гутенберг изобрёл печатный станок с подвижным шрифтом около 1440 года.',
      ja: 'ヨハネス・グーテンベルクが1440年頃に活版印刷機を発明しました。',
      zh: '约翰内斯·古腾堡于约 1440 年在欧洲发明了活字印刷机。',
      ko: '요하네스 구텐베르크가 1440년경 유럽에서 활판 인쇄기를 발명했습니다.',
    },
  },
  {
    id: 'steam-engine',
    emoji: '🚂',
    year: 1776,
    titles: {
      en: 'Watt Commercializes the Steam Engine',
      es: 'Watt comercializa la máquina de vapor',
      de: 'Watt bringt die Dampfmaschine auf den Markt',
      fr: 'Watt commercialise la machine à vapeur',
      it: 'Watt commercializza la macchina a vapore',
      pt: 'Watt comercializa a máquina a vapor',
      ru: 'Уатт запускает коммерческий паровой двигатель',
      ja: 'ワットが改良型蒸気機関を実用化',
      zh: '瓦特改良蒸汽机投入商用',
      ko: '제임스 와트의 증기기관 상용화',
    },
    facts: {
      en: 'James Watt and Matthew Boulton installed their first commercial steam engines in 1776.',
      es: 'James Watt instaló sus primeras máquinas de vapor comerciales en 1776.',
      de: 'James Watt installierte 1776 seine ersten kommerziellen Dampfmaschinen.',
      fr: 'James Watt installa ses premières machines à vapeur commerciales en 1776.',
      it: 'James Watt installò le sue prime macchine a vapore commerciali nel 1776.',
      pt: 'James Watt instalou suas primeiras máquinas a vapor comerciais em 1776.',
      ru: 'Джеймс Уатт установил первые коммерческие паровые машины в 1776 году.',
      ja: 'ジェームズ・ワットは1776年に初の商業用蒸気機関を設置しました。',
      zh: '詹姆斯·瓦特于 1776 年将首批商用改良蒸汽机投入使用。',
      ko: '제임스 와트는 1776년에 첫 상업용 증기기관을 설치했습니다.',
    },
  },
  {
    id: 'telephone-patent',
    emoji: '☎️',
    year: 1876,
    titles: {
      en: 'First Telephone Patent Granted',
      es: 'Primera patente del teléfono',
      de: 'Erstes Telefonpatent erteilt',
      fr: 'Premier brevet du téléphone',
      it: 'Primo brevetto del telefono',
      pt: 'Primeira patente do telefone',
      ru: 'Выдан первый патент на телефон',
      ja: '電話の特許が初めて取得される',
      zh: '第一项电话专利获得批准',
      ko: '최초의 전화기 특허 등록',
    },
    facts: {
      en: 'Alexander Graham Bell received the US patent for the telephone in March 1876.',
      es: 'Alexander Graham Bell recibió la patente del teléfono en marzo de 1876.',
      de: 'Alexander Graham Bell erhielt im März 1876 das US-Patent für das Telefon.',
      fr: 'Alexander Graham Bell obtint le brevet du téléphone en mars 1876.',
      it: 'Alexander Graham Bell ottenne il brevetto del telefono nel marzo 1876.',
      pt: 'Alexander Graham Bell recebeu a patente do telefone em março de 1876.',
      ru: 'Александр Грэхем Белл получил патент на телефон в марте 1876 года.',
      ja: 'アレクサンダー・グラハム・ベルが1876年3月に電話の特許を取得しました。',
      zh: '亚历山大·格雷厄姆·贝尔于 1876 年 3 月获得电话专利。',
      ko: '알렉산더 그레이엄 벨이 1876년 3월 전화기 특허를 받았습니다.',
    },
  },
  {
    id: 'wright-brothers',
    emoji: '🛩️',
    year: 1903,
    titles: {
      en: 'Wright Brothers’ First Powered Flight',
      es: 'Primer vuelo a motor de los hermanos Wright',
      de: 'Erster Motorflug der Gebrüder Wright',
      fr: 'Premier vol motorisé des frères Wright',
      it: 'Primo volo a motore dei fratelli Wright',
      pt: 'Primeiro voo motorizado dos irmãos Wright',
      ru: 'Первый полёт братьев Райт',
      ja: 'ライト兄弟の初動力飛行',
      zh: '莱特兄弟首次动力飞行',
      ko: '라이트 형제의 첫 동력 비행',
    },
    facts: {
      en: 'Orville and Wilbur Wright made the first sustained powered airplane flight in December 1903.',
      es: 'Los hermanos Wright realizaron su histórico vuelo en diciembre de 1903.',
      de: 'Orville und Wilbur Wright absolvierten im Dezember 1903 den ersten Motorflug.',
      fr: 'Les frères Wright réussirent le premier vol motorisé en décembre 1903.',
      it: 'I fratelli Wright compirono il primo volo a motore nel dicembre 1903.',
      pt: 'Os irmãos Wright realizaram o primeiro voo motorizado em dezembro de 1903.',
      ru: 'Братья Райт совершили первый управляемый полёт с двигателем в декабре 1903 года.',
      ja: '1903年12月、ライト兄弟が人類初の動力飛行に成功しました。',
      zh: '1903 年 12 月，莱特兄弟完成了人类首次持续动力飞行。',
      ko: '1903년 12월 라이트 형제가 인류 최초의 동력 비행에 성공했습니다.',
    },
  },
  {
    id: 'penicillin-discovery',
    emoji: '💊',
    year: 1928,
    titles: {
      en: 'Discovery of Penicillin',
      es: 'Descubrimiento de la penicilina',
      de: 'Entdeckung des Penicillins',
      fr: 'Découverte de la pénicilline',
      it: 'Scoperta della penicillina',
      pt: 'Descoberta da penicilina',
      ru: 'Открытие пенициллина',
      ja: 'ペニシリンの発見',
      zh: '青霉素的发现',
      ko: '페니실린 발견',
    },
    facts: {
      en: 'Alexander Fleming discovered penicillin in London in September 1928.',
      es: 'Alexander Fleming descubrió la penicilina en 1928.',
      de: 'Alexander Fleming entdeckte 1928 das Penicillin.',
      fr: 'Alexander Fleming découvrit la pénicilline en 1928.',
      it: 'Alexander Fleming scoprì la penicillina nel 1928.',
      pt: 'Alexander Fleming descobriu a penicilina em 1928.',
      ru: 'Александр Флеминг открыл пенициллин в 1928 году.',
      ja: 'アレクサンダー・フレミングが1928年にペニシリンを発見しました。',
      zh: '亚历山大·弗莱明于 1928 年在伦敦发现了青霉素。',
      ko: '알렉산더 플레밍이 1928년 페니실린을 발견했습니다.',
    },
  },
  {
    id: 'sputnik-launch',
    emoji: '🛰️',
    year: 1957,
    titles: {
      en: 'Launch of Sputnik 1 (First Artificial Satellite)',
      es: 'Lanzamiento del Sputnik 1',
      de: 'Start von Sputnik 1',
      fr: 'Lancement de Spoutnik 1',
      it: 'Lancio dello Sputnik 1',
      pt: 'Lançamento do Sputnik 1',
      ru: 'Запуск первого спутника «Спутник-1»',
      ja: '世界初の人工衛星スプートニク1号打ち上げ',
      zh: '第一颗人造卫星斯普特尼克1号发射',
      ko: '최초의 인공위성 스푸트니크 1호 발사',
    },
    facts: {
      en: 'Sputnik 1 was launched into low Earth orbit on October 4, 1957, starting the Space Age.',
      es: 'Sputnik 1 fue lanzado el 4 de octubre de 1957.',
      de: 'Sputnik 1 startete am 4. Oktober 1957 und leitete das Raumfahrtzeitalter ein.',
      fr: 'Spoutnik 1 fut lancé le 4 octobre 1957.',
      it: 'Lo Sputnik 1 fu lanciato il 4 ottobre 1957.',
      pt: 'O Sputnik 1 foi lançado em 4 de outubro de 1957.',
      ru: '«Спутник-1» был запущен 4 октября 1957 года, открыв космическую эру.',
      ja: '1957年10月4日に打ち上げられ、宇宙時代の幕開けとなりました。',
      zh: '1957 年 10 月 4 日发射升空，开启了人类太空时代。',
      ko: '1957년 10월 4일 발사되어 인류 우주 시대의 막을 열었습니다.',
    },
  },
  {
    id: 'apollo-11',
    emoji: '🌕',
    year: 1969,
    titles: {
      en: 'Apollo 11 First Moon Landing',
      es: 'Llegada del Apolo 11 a la Luna',
      de: 'Apollo 11 Mondlandung',
      fr: 'Premier alunissage d’Apollo 11',
      it: 'Primo allunaggio dell’Apollo 11',
      pt: 'Pouso da Apollo 11 na Lua',
      ru: 'Высадка Аполлона-11 на Луну',
      ja: 'アポロ11号が人類初の月面着陸',
      zh: '阿波罗11号首次登月',
      ko: '아폴로 11호 최초 달 착륙',
    },
    facts: {
      en: 'Neil Armstrong and Buzz Aldrin landed on the Moon on July 20, 1969.',
      es: 'Neil Armstrong y Buzz Aldrin alunizaron el 20 de julio de 1969.',
      de: 'Neil Armstrong und Buzz Aldrin landeten am 20. Juli 1969 auf dem Mond.',
      fr: 'Neil Armstrong et Buzz Aldrin ont marché sur la Lune en juillet 1969.',
      it: 'Neil Armstrong e Buzz Aldrin sbarcarono sulla Luna il 20 luglio 1969.',
      pt: 'Neil Armstrong e Buzz Aldrin pousaram na Lua em 20 de julho de 1969.',
      ru: 'Нил Армстронг и Базз Олдрин высадились на Луну 20 июля 1969 года.',
      ja: '1969年7月20日、ニール・アームストロングらが月面着陸に成功しました。',
      zh: '1969 年 7 月 20 日，阿姆斯特朗和奥尔德林成功登上月球。',
      ko: '1969년 7월 20일 닐 암스트롱과 버즈 올드린이 달에 착륙했습니다.',
    },
  },
  {
    id: 'world-wide-web',
    emoji: '🌐',
    year: 1989,
    titles: {
      en: 'Tim Berners-Lee Proposes the World Wide Web',
      es: 'Invención de la World Wide Web',
      de: 'Erfindung des World Wide Web',
      fr: 'Invention du World Wide Web',
      it: 'Invenzione del World Wide Web',
      pt: 'Invenção da World Wide Web',
      ru: 'Изобретение Всемирной паутины (WWW)',
      ja: 'ワールド・ワイド・ウェブ (WWW) の考案',
      zh: '蒂姆·伯纳斯-李提出万维网构想',
      ko: '월드 와이드 웹(WWW) 제안',
    },
    facts: {
      en: 'Tim Berners-Lee wrote his landmark proposal for the World Wide Web at CERN in 1989.',
      es: 'Tim Berners-Lee propuso la World Wide Web en el CERN en 1989.',
      de: 'Tim Berners-Lee stellte 1989 am CERN das Konzept des World Wide Web vor.',
      fr: 'Tim Berners-Lee proposa le World Wide Web au CERN en 1989.',
      it: 'Tim Berners-Lee propose il World Wide Web al CERN nel 1989.',
      pt: 'Tim Berners-Lee propôs a World Wide Web no CERN em 1989.',
      ru: 'Тим Бернерс-Ли предложил концепцию Всемирной паутины в ЦЕРН в 1989 году.',
      ja: '1989年にCERNのティム・バーナーズ＝リーがWWWを考案しました。',
      zh: '1989 年，蒂姆·伯纳斯-李在欧洲核子研究中心提出了万维网构想。',
      ko: '1989년 팀 버너스리가 CERN에서 월드 와이드 웹을 제안했습니다.',
    },
  },
  {
    id: 'human-genome',
    emoji: '🧬',
    year: 2003,
    titles: {
      en: 'Human Genome Project Completed',
      es: 'Finalización del Proyecto Genoma Humano',
      de: 'Abschluss des Humangenomprojekts',
      fr: 'Achèvement du Projet Génome Humain',
      it: 'Completamento del Progetto Genoma Umano',
      pt: 'Conclusão do Projeto Genoma Humano',
      ru: 'Завершение проекта «Геном человека»',
      ja: 'ヒトゲノム計画の完了',
      zh: '人类基因组计划完成',
      ko: '인간 게놈 프로젝트 완료',
    },
    facts: {
      en: 'The international Human Genome Project completed sequencing the human genome in April 2003.',
      es: 'El Proyecto Genoma Humano se completó en abril de 2003.',
      de: 'Das Humangenomprojekt wurde im April 2003 abgeschlossen.',
      fr: 'Le séquençage du génome humain fut achevé en avril 2003.',
      it: 'Il Progetto Genoma Umano fu completato nell’aprile 2003.',
      pt: 'O Projeto Genoma Humano foi concluído em abril de 2003.',
      ru: 'Международный проект «Геном человека» завершился в апреле 2003 года.',
      ja: '2003年4月にヒトゲノムの解読完了が宣言されました。',
      zh: '国际人类基因组计划于 2003 年 4 月宣布完成测序。',
      ko: '2003년 4월 인간 게놈 프로젝트의 염기서열 해독이 완료되었습니다.',
    },
  },
  {
    id: 'first-iphone',
    emoji: '📱',
    year: 2007,
    titles: {
      en: 'Release of the First iPhone',
      es: 'Lanzamiento del primer iPhone',
      de: 'Vorstellung des ersten iPhone',
      fr: 'Sortie du premier iPhone',
      it: 'Lancio del primo iPhone',
      pt: 'Lançamento do primeiro iPhone',
      ru: 'Выход первого iPhone',
      ja: '初代iPhoneの発売',
      zh: '第一代 iPhone 发布',
      ko: '최초의 아이폰 출시',
    },
    facts: {
      en: 'Apple launched the original iPhone in June 2007, kickstarting the modern smartphone era.',
      es: 'Apple lanzó el primer iPhone en junio de 2007.',
      de: 'Apple brachte das erste iPhone im Juni 2007 auf den Markt.',
      fr: 'Apple lança le premier iPhone en juin 2007.',
      it: 'Apple lanciò il primo iPhone nel giugno 2007.',
      pt: 'A Apple lançou o primeiro iPhone em junho de 2007.',
      ru: 'Apple выпустила первый iPhone в июне 2007 года.',
      ja: '2007年6月に初代iPhoneが発売されました。',
      zh: '苹果公司于 2007 年 6 月推出初代 iPhone，开启现代智能手机时代。',
      ko: '2007년 6월 애플이 최초의 아이폰을 출시했습니다.',
    },
  },
  {
    id: 'james-webb',
    emoji: '🔭',
    year: 2021,
    titles: {
      en: 'James Webb Space Telescope Launches',
      es: 'Lanzamiento del telescopio James Webb',
      de: 'Start des James-Webb-Weltraumteleskops',
      fr: 'Lancement du télescope James-Webb',
      it: 'Lancio del telescopio James Webb',
      pt: 'Lançamento do telescópio James Webb',
      ru: 'Запуск телескопа «Джеймс Уэбб»',
      ja: 'ジェイムズ・ウェッブ宇宙望遠鏡の打ち上げ',
      zh: '詹姆斯·韦伯太空望远镜发射',
      ko: '제임스 웹 우주망원경 발사',
    },
    facts: {
      en: 'The James Webb Space Telescope launched on December 25, 2021.',
      es: 'El telescopio James Webb fue lanzado el 25 de diciembre de 2021.',
      de: 'Das James-Webb-Teleskop startete am 25. Dezember 2021.',
      fr: 'Le télescope James-Webb a été lancé le 25 décembre 2021.',
      it: 'Il telescopio James Webb è stato lanciato il 25 dicembre 2021.',
      pt: 'O telescópio James Webb foi lançado em 25 de dezembro de 2021.',
      ru: 'Космический телескоп «Джеймс Уэбб» был запущен 25 декабря 2021 года.',
      ja: '2021年12月25日に打ち上げられました。',
      zh: '詹姆斯·韦伯太空望远镜于 2021 年 12 月 25 日发射升空。',
      ko: '2021년 12월 25일 제임스 웹 우주망원경이 발사되었습니다.',
    },
  },
];

export function getTimelineLocalized(ev: TimelineEvent, locale: string) {
  return {
    title: ev.titles[locale] || ev.titles['en'],
    fact: ev.facts[locale] || ev.facts['en'],
  };
}

export function seededRandomTimeline(seedStr: string): () => number {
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

export function generateTimelineRounds(count: number, rng: () => number): TimelineEvent[] {
  const pool = [...TIMELINE_EVENTS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(count, pool.length));
}

export function calculateYearScore(
  guessYear: number,
  actualYear: number
): {
  score: number;
  yearsOff: number;
} {
  const yearsOff = Math.abs(Math.round(guessYear) - actualYear);
  if (yearsOff === 0) return { score: 100, yearsOff: 0 };
  const score = Math.max(0, Math.min(100, Math.round(100 * Math.exp(-yearsOff / 28))));
  return { score, yearsOff };
}
