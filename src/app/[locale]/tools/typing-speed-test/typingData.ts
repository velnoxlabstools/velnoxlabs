export type TypingMode = 'words' | 'paragraph' | 'code';

export interface LocaleTypingBank {
  words: string[];
  paragraphs: string[];
}

export const TYPING_BANKS: Record<string, LocaleTypingBank> = {
  en: {
    words: [
      'time', 'year', 'people', 'way', 'day', 'thing', 'world', 'life', 'hand', 'part',
      'place', 'work', 'week', 'case', 'point', 'home', 'water', 'room', 'area', 'story',
      'fact', 'month', 'study', 'book', 'word', 'side', 'kind', 'head', 'house', 'friend',
      'power', 'hour', 'game', 'line', 'end', 'city', 'name', 'team', 'idea', 'body',
      'back', 'light', 'voice', 'mind', 'quick', 'fast', 'focus', 'clean', 'smart', 'speed',
      'write', 'build', 'learn', 'think', 'check', 'share', 'track', 'ready', 'bright', 'clear',
    ],
    paragraphs: [
      'Typing quickly is less about rushing your fingers and more about building steady muscle memory. Keep your eyes focused two or three words ahead of your cursor, relax your wrists, and let accuracy guide your speed.',
      'In modern remote work, clear written communication saves hours every single week. Practicing for just five minutes a day helps programmers, students, and writers turn thoughts into text without glancing down at the keyboard.',
      'Focus on rhythm before chasing triple-digit speeds. Every mistyped character costs time when you reach for Backspace, so consistent ninety-seven percent accuracy naturally pushes your net words per minute higher.',
    ],
  },
  de: {
    words: [
      'zeit', 'jahr', 'mensch', 'welt', 'leben', 'hand', 'teil', 'platz', 'arbeit', 'woche',
      'punkt', 'haus', 'wasser', 'raum', 'buch', 'wort', 'seite', 'stadt', 'name', 'team',
      'idee', 'licht', 'stimme', 'geist', 'schnell', 'klar', 'stark', 'lernen', 'denken', 'bauen',
      'schreiben', 'lesen', 'finden', 'machen', 'zeigen', 'fragen', 'spielen', 'teilen', 'kraft', 'ruhe',
    ],
    paragraphs: [
      'Schnelles Tippen beginnt mit einer ruhigen Haltung und gleichmäßigem Rhythmus. Schauen Sie nicht auf die Tastatur, sondern lesen Sie stets ein bis zwei Wörter voraus.',
      'Schon fünf Minuten tägliches Training verbessern Ihre Tippgeschwindigkeit spürbar. Wer zuerst auf hohe Genauigkeit achtet, steigert seine Wörter pro Minute ganz automatisch.',
    ],
  },
  es: {
    words: [
      'tiempo', 'mundo', 'vida', 'mano', 'parte', 'lugar', 'trabajo', 'semana', 'punto', 'casa',
      'agua', 'libro', 'palabra', 'ciudad', 'nombre', 'equipo', 'idea', 'cuerpo', 'luz', 'mente',
      'rapido', 'claro', 'fuerte', 'aprender', 'pensar', 'crear', 'buscar', 'jugar', 'escribir', 'leer',
      'camino', 'fuerza', 'calma', 'nivel', 'prueba', 'meta', 'dato', 'texto', 'tecla', 'ritmo',
    ],
    paragraphs: [
      'Escribir rápido en el teclado depende mucho más del ritmo constante que de la fuerza en los dedos. Mantén la vista en la pantalla y evita corregir cada error con prisa.',
      'Practicar cinco minutos al día mejora la precisión y reduce la fatiga al programar o redactar documentos largos desde el ordenador o el teléfono móvil.',
    ],
  },
  fr: {
    words: [
      'temps', 'monde', 'vie', 'main', 'part', 'place', 'travail', 'semaine', 'point', 'maison',
      'eau', 'livre', 'mot', 'ville', 'nom', 'equipe', 'idee', 'corps', 'lumiere', 'esprit',
      'rapide', 'clair', 'fort', 'apprendre', 'penser', 'creer', 'chercher', 'jouer', 'ecrire', 'lire',
      'chemin', 'force', 'calme', 'niveau', 'test', 'but', 'texte', 'touche', 'rythme', 'vitesse',
    ],
    paragraphs: [
      'Taper vite au clavier repose avant tout sur la régularité et la précision. Gardez les poignets détendus et anticipez toujours le mot suivant pendant la lecture.',
      'Cinq minutes de pratique quotidienne suffisent pour gagner plusieurs mots par minute tout en évitant les fautes de frappe répétitives.',
    ],
  },
  it: {
    words: [
      'tempo', 'mondo', 'vita', 'mano', 'parte', 'posto', 'lavoro', 'settimana', 'punto', 'casa',
      'acqua', 'libro', 'parola', 'citta', 'nome', 'squadra', 'idea', 'corpo', 'luce', 'mente',
      'veloce', 'chiaro', 'forte', 'imparare', 'pensare', 'creare', 'cercare', 'giocare', 'scrivere', 'leggere',
      'strada', 'forza', 'calma', 'livello', 'prova', 'meta', 'testo', 'tasto', 'ritmo', 'studio',
    ],
    paragraphs: [
      'Scrivere velocemente alla tastiera richiede costanza, postura rilassata e precisione prima ancora della pura velocità. Prova a guardare sempre lo schermo senza abbassare gli occhi.',
      'Con cinque minuti di esercizio al giorno puoi aumentare sensibilmente le parole al minuto e commettere molti meno errori di battitura.',
    ],
  },
  pt: {
    words: [
      'tempo', 'mundo', 'vida', 'mao', 'parte', 'lugar', 'trabalho', 'semana', 'ponto', 'casa',
      'agua', 'livro', 'palavra', 'cidade', 'nome', 'equipe', 'ideia', 'corpo', 'luz', 'mente',
      'rapido', 'claro', 'forte', 'aprender', 'pensar', 'criar', 'buscar', 'jogar', 'escrever', 'ler',
      'caminho', 'forca', 'calma', 'nivel', 'teste', 'meta', 'texto', 'tecla', 'ritmo', 'estudo',
    ],
    paragraphs: [
      'Digitar rápido no teclado tem muito mais a ver com ritmo e precisão do que com pressa. Mantenha os pulsos leves e tente ler duas palavras à frente enquanto digita.',
      'Treinar cinco minutos por dia ajuda estudantes, programadores e redatores a escrever com muito mais fluidez no computador ou no celular.',
    ],
  },
  ru: {
    words: [
      'время', 'мир', 'жизнь', 'рука', 'часть', 'место', 'работа', 'неделя', 'точка', 'дом',
      'вода', 'книга', 'слово', 'город', 'имя', 'команда', 'идея', 'тело', 'свет', 'разум',
      'быстро', 'ясно', 'сильно', 'учить', 'думать', 'писать', 'читать', 'искать', 'играть', 'путь',
      'сила', 'ритм', 'текст', 'уровень', 'тест', 'цель', 'экран', 'кнопка', 'скорость', 'память',
    ],
    paragraphs: [
      'Быстрая печать на клавиатуре строится не на спешке, а на ровном ритме и высокой точности. Старайтесь не смотреть на клавиши и держите взгляд на одну фразу вперед.',
      'Всего пять минут практики в день заметно повышают скорость набора текста и уменьшают количество опечаток в работе и учебе.',
    ],
  },
  ja: {
    words: [
      'jikan', 'sekai', 'koto', 'hito', 'mizu', 'hon', 'kotoba', 'machi', 'namae', 'hikari',
      'kokoro', 'hayai', 'tsuyoi', 'manabu', 'kangaeru', 'tsukuru', 'kaku', 'yomu', 'sagasu', 'asobu',
      'michi', 'chikara', 'rizumu', 'gamen', 'sokudo', 'kioku', 'mirai', 'yume', 'kaze', 'umi',
    ],
    paragraphs: [
      'タイピング速度を上げるコツは、最初から無理に速く打とうとせず正確なリズムを保つことです。画面を見ながら次の文字を先読みして打ちましょう。',
      '毎日五分間の練習を続けるだけで、仕事やプログラミングの入力効率が大きく向上し、ミスタイプも自然に減っていきます。',
    ],
  },
  ko: {
    words: [
      '시간', '세계', '사람', '마음', '소리', '하늘', '바다', '바람', '오늘', '내일',
      '생각', '공부', '연습', '속도', '정확', '화면', '글자', '시작', '성공', '집중',
      '빛', '길', '힘', '꿈', '책', '물', '집', '이름', '팀', '미래',
    ],
    paragraphs: [
      '타자 속도를 빠르게 높이려면 처음부터 무리하게 치기보다 정확한 오타 없는 리듬을 익히는 것이 가장 중요합니다.',
      '하루 5분씩 꾸준히 연습하면 문서 작성과 코딩 속도가 눈에 띄게 빨라지고 손목의 피로도 줄어듭니다.',
    ],
  },
  zh: {
    words: [
      'shijian', 'shijie', 'renmen', 'shenghuo', 'gongzuo', 'xuexi', 'shuiguo', 'diannao', 'jianpan', 'sudu',
      'zhuanzhu', 'jizhu', 'kaishi', 'wancheng', 'kuaile', 'mingtian', 'fengjing', 'xiezuo', 'yuedu', 'sikao',
      'fangfa', 'mubiao', 'chenggong', 'jihui', 'shuju', 'wangluo', 'dianhua', 'pingmu', 'wenzi', 'lianxi',
    ],
    paragraphs: [
      '提高打字速度的关键在于保持稳定的节奏和高准确率，而不是盲目追求手快。尽量看着屏幕提前预读后面一两个词。',
      '每天坚持练习五分钟打字测试，无论是编写代码还是日常办公沟通，都能明显减少错字并提升整体效率。',
    ],
  },
};

export const CODE_SNIPPETS: string[] = [
  'const calcWpm = (chars, sec) => Math.round((chars / 5) / (sec / 60));',
  'export async function fetchScore(userId: string) { return await api.get(`/scores/${userId}`); }',
  'for (let i = 0; i < items.length; i++) { total += items[i].price * items[i].qty; }',
  'function debounce(fn, wait = 200) { let t; return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), wait); }; }',
];

export function buildWordSequence(locale: string, useEnglish: boolean, count = 70): string {
  const bank = useEnglish ? TYPING_BANKS.en : TYPING_BANKS[locale] ?? TYPING_BANKS.en;
  const words = bank.words;
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    out.push(words[Math.floor(Math.random() * words.length)]);
  }
  return out.join(' ');
}

export function buildParagraphText(locale: string, useEnglish: boolean): string {
  const bank = useEnglish ? TYPING_BANKS.en : TYPING_BANKS[locale] ?? TYPING_BANKS.en;
  const paras = bank.paragraphs;
  return paras[Math.floor(Math.random() * paras.length)];
}
