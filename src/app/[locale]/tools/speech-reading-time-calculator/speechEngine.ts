/**
 * Pure speech duration, reading time & book reading plan engine.
 * Handles both space-delimited languages and CJK character counting cleanly.
 * References Brysbaert (2019) ~238 WPM silent English reading average.
 */

export type SpeechPacePresetId = 'slow' | 'clear' | 'conversational' | 'fast' | 'silent' | 'speed';

export interface PacePreset {
  id: SpeechPacePresetId;
  wpm: number;
}

export const PACE_PRESETS: readonly PacePreset[] = [
  { id: 'slow', wpm: 110 },
  { id: 'clear', wpm: 130 },
  { id: 'conversational', wpm: 150 },
  { id: 'fast', wpm: 180 },
  { id: 'silent', wpm: 238 },
  { id: 'speed', wpm: 350 },
];

export interface TextMetrics {
  words: number;
  characters: number;
  charactersNoSpaces: number;
  sentences: number;
  paragraphs: number;
  avgWordLength: number;
  cjkChars: number;
}

const CJK_REGEX = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/g;

export function analyzeTextMetrics(raw: string): TextMetrics {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      words: 0,
      characters: 0,
      charactersNoSpaces: 0,
      sentences: 0,
      paragraphs: 0,
      avgWordLength: 0,
      cjkChars: 0,
    };
  }
  const cjkMatches = trimmed.match(CJK_REGEX) ?? [];
  const cjkChars = cjkMatches.length;
  // Remove CJK chars before counting whitespace-delimited words
  const nonCjk = trimmed.replace(CJK_REGEX, ' ');
  const latinTokens = nonCjk
    .split(/\s+/)
    .filter((t) => /[A-Za-z0-9\u00C0-\u024F\u0400-\u04FF]/.test(t));
  // Standard readability heuristic: ~2 CJK characters correspond to ~1 English-equivalent word
  const words = latinTokens.length + Math.round(cjkChars / 2);
  const characters = trimmed.length;
  const charactersNoSpaces = trimmed.replace(/\s+/g, '').length;
  const sentences = trimmed
    .split(/[.!?。！？]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0).length;
  const paragraphs = trimmed
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0).length;
  const latinChars = latinTokens.reduce(
    (acc, w) => acc + w.replace(/[^A-Za-z0-9\u00C0-\u04FF]/g, '').length,
    0
  );
  const avgWordLength =
    latinTokens.length > 0 ? latinChars / latinTokens.length : cjkChars > 0 ? 2 : 0;

  return {
    words,
    characters,
    charactersNoSpaces,
    sentences: Math.max(sentences, trimmed.length > 0 ? 1 : 0),
    paragraphs: Math.max(paragraphs, trimmed.length > 0 ? 1 : 0),
    avgWordLength,
    cjkChars,
  };
}

export function estimateDurationSeconds(words: number, wpm: number, pauseBufferPct = 0): number {
  if (words <= 0 || wpm <= 0) return 0;
  const baseSec = (words / wpm) * 60;
  return baseSec * (1 + Math.max(0, pauseBufferPct) / 100);
}

export function formatDurationReadable(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  if (s < 60) return `${s}s`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const remS = s % 60;
  if (h > 0) return `${h}h ${m}m`;
  return remS === 0 ? `${m}m` : `${m}m ${remS}s`;
}

export function computeTargetWordBudget(targetMinutes: number, pauseBufferPct = 0) {
  const safeMin = Math.max(0, targetMinutes);
  const effMin = safeMin / (1 + Math.max(0, pauseBufferPct) / 100);
  return {
    slow: Math.round(effMin * 110),
    clear: Math.round(effMin * 130),
    conversational: Math.round(effMin * 150),
    fast: Math.round(effMin * 180),
    silent: Math.round(safeMin * 238),
  };
}

export interface PacingCheckpoint {
  minute: number;
  wordStart: number;
  wordEnd: number;
  preview: string;
}

export function buildScriptCheckpoints(
  rawText: string,
  wpm: number,
  pauseBufferPct = 0
): PacingCheckpoint[] {
  const trimmed = rawText.trim();
  if (!trimmed || wpm <= 0) return [];
  const metrics = analyzeTextMetrics(trimmed);
  const effWpm = Math.max(40, Math.round(wpm / (1 + Math.max(0, pauseBufferPct) / 100)));

  // For CJK scripts (no spaces between words), chunk by character count (~2 chars ≈ 1 word)
  if (metrics.cjkChars > 0 && metrics.cjkChars >= metrics.words * 0.5) {
    const compact = trimmed.replace(/\s+/g, '');
    const charsPerMin = Math.max(80, effWpm * 2);
    const checkpoints: PacingCheckpoint[] = [];
    let idx = 0;
    let min = 1;
    while (idx < compact.length && min <= 60) {
      const end = Math.min(compact.length, idx + charsPerMin);
      const slice = compact.slice(idx, Math.min(end, idx + 28));
      checkpoints.push({
        minute: min,
        wordStart: Math.floor(idx / 2) + 1,
        wordEnd: Math.max(1, Math.round(end / 2)),
        preview: slice + (end - idx > 28 ? '…' : ''),
      });
      idx = end;
      min += 1;
    }
    return checkpoints;
  }

  const words = trimmed.split(/\s+/).filter(Boolean);
  const checkpoints: PacingCheckpoint[] = [];
  let idx = 0;
  let min = 1;
  while (idx < words.length && min <= 60) {
    const end = Math.min(words.length, idx + effWpm);
    const slice = words.slice(idx, Math.min(end, idx + 14)).join(' ');
    checkpoints.push({
      minute: min,
      wordStart: idx + 1,
      wordEnd: end,
      preview: slice + (end - idx > 14 ? '…' : ''),
    });
    idx = end;
    min += 1;
  }
  return checkpoints;
}

export function calculateBookPlan(
  pages: number,
  wordsPerPage: number,
  readingWpm: number,
  minutesPerDay: number
) {
  const safePages = Math.max(0, pages);
  const safeWpp = Math.max(50, wordsPerPage);
  const safeWpm = Math.max(60, readingWpm);
  const safeDaily = Math.max(5, minutesPerDay);
  const totalWords = safePages * safeWpp;
  const totalMinutes = totalWords / safeWpm;
  const daysToFinish = Math.ceil(totalMinutes / safeDaily);
  const pagesPerHour = (safeWpm * 60) / safeWpp;
  return { totalWords, totalMinutes, daysToFinish, pagesPerHour };
}

export const SAMPLE_SPEECH_TEXT = `Good morning everyone, and thank you for joining today.

Over the past year, our small team discovered something surprising: most delays did not come from difficult engineering problems. They came from unclear handoffs and oversized meetings that tried to solve five topics at once.

So we tried a simple experiment. We replaced hour-long status calls with brief written updates, protected two uninterrupted focus blocks every morning, and trimmed every presentation down to three clear decisions.

Within eight weeks, delivery time dropped by nearly a third while stress levels fell across the whole group. Today I want to share the exact framework we used—so you can try one small piece with your own team next Monday.`;

export const SAMPLE_SPEECH_TEXT_BY_LOCALE: Readonly<Record<string, string>> = {
  en: SAMPLE_SPEECH_TEXT,
  zh: `大家好，非常感谢各位今天来到现场。

过去一年里，我们的小团队发现了一个令人意外的现象：大多数项目延期并非因为技术难题，而是源于不够清晰的交接流程，以及试图一次解决五个议题的超长会议。

于是我们做了一个简单的实验：用简短的书面同步替代一小时的例会，每天上午保留两段不被打扰的专注时间，并把每次汇报精简为三个清晰的决策事项。

短短八周内，交付周期缩短了近三分之一，团队压力也明显下降。今天我想分享这套实用方法，希望能帮你在下周一就能尝试落地一个小改变。`,
  ja: `皆さん、おはようございます。本日はお集まりいただきありがとうございます。

この一年間、私たちの小さなチームは意外な事実に気づきました。多くの遅延は難しい技術課題ではなく、曖昧な引き継ぎや、一度に五つの議題を詰め込んだ長い会議から生まれていたのです。

そこで私たちはシンプルな実験を始めました。一時間の定例会議を短いテキスト共有に置き換え、毎朝二つの集中ブロックを確保し、すべての発表を三つの明確な意思決定に絞りました。

わずか八週間で納期はおよそ三分の一短縮され、チーム全体の負担も軽くなりました。今日はその具体的な仕組みをご紹介します。`,
  ko: `안녕하세요 여러분, 오늘 함께해 주셔서 진심으로 감사합니다.

지난 1년 동안 우리 작은 팀은 놀라운 사실을 발견했습니다. 대부분의 일정 지연은 어려운 기술 문제가 아니라 불분명한 인수인계와 한 번에 다섯 가지 주제를 다루려는 긴 회의에서 비롯되었습니다.

그래서 우리는 간단한 실험을 했습니다. 한 시간짜리 상태 공유 회의를 짧은 문서 업데이트로 바꾸고, 매일 아침 두 번의 집중 시간을 보호하며, 모든 발표를 세 가지 명확한 결정 사항으로 줄였습니다.

8주 만에 전달 기간이 거의 3분의 1 줄었고 팀의 피로도도 낮아졌습니다. 오늘 그 실행 방법을 여러분과 나누고 싶습니다.`,
  es: `Buenos días a todos y muchas gracias por acompañarnos hoy.

Durante el último año, nuestro pequeño equipo descubrió algo sorprendente: la mayoría de los retrasos no venían de problemas técnicos difíciles, sino de traspasos poco claros y reuniones demasiado largas que intentaban resolver cinco temas a la vez.

Así que probamos un experimento sencillo. Sustituimos las llamadas de una hora por breves actualizaciones escritas, protegimos dos bloques de concentración sin interrupciones cada mañana y redujimos cada presentación a tres decisiones concretas.

En ocho semanas, el tiempo de entrega cayó casi un tercio y el estrés del grupo bajó notablemente. Hoy quiero compartir el método exacto que utilizamos.`,
  de: `Guten Morgen zusammen und vielen Dank, dass Sie heute dabei sind.

Im vergangenen Jahr machte unser kleines Team eine überraschende Entdeckung: Die meisten Verzögerungen entstanden nicht durch schwierige Technik, sondern durch unklare Übergaben und zu lange Besprechungen mit fünf Themen gleichzeitig.

Also starteten wir ein einfaches Experiment. Wir ersetzten einstündige Statusmeetings durch kurze schriftliche Updates, schützten jeden Morgen zwei ungestörte Fokusblöcke und begrenzten jede Präsentation auf drei klare Entscheidungen.

Innerhalb von acht Wochen sank die Lieferzeit um fast ein Drittel und der Stress im Team ließ spürbar nach. Heute möchte ich dieses einfache Vorgehen mit Ihnen teilen.`,
  fr: `Bonjour à tous et merci beaucoup d’être présents aujourd’hui.

Au cours de l’année écoulée, notre petite équipe a fait une découverte surprenante : la plupart des retards ne venaient pas de défis techniques complexes, mais de passages de relais flous et de réunions trop longues abordant cinq sujets à la fois.

Nous avons donc mené une expérience simple. Nous avons remplacé les points d’une heure par de brèves notes écrites, protégé deux blocs de concentration chaque matin et résumé chaque présentation en trois décisions claires.

En huit semaines, les délais ont diminué de près d’un tiers et la pression a baissé. Aujourd’hui, je souhaite partager cette méthode concrète avec vous.`,
  it: `Buongiorno a tutti e grazie di cuore per essere qui oggi.

Nell’ultimo anno il nostro piccolo team ha fatto una scoperta sorprendente: la maggior parte dei ritardi non nasceva da problemi tecnici complessi, ma da passaggi di consegne poco chiari e riunioni troppo lunghe con cinque argomenti insieme.

Così abbiamo provato un esperimento semplice. Abbiamo sostituito le chiamate di un’ora con brevi aggiornamenti scritti, protetto due blocchi di concentrazione ogni mattina e limitato ogni presentazione a tre decisioni chiare.

In otto settimane i tempi di consegna si sono ridotti di quasi un terzo. Oggi voglio condividere con voi il metodo pratico che abbiamo usato.`,
  pt: `Bom dia a todos e muito obrigado por participarem hoje.

No último ano, nossa pequena equipe descobriu algo surpreendente: a maioria dos atrasos não vinha de problemas técnicos difíceis, mas de repasses pouco claros e reuniões longas demais tentando resolver cinco assuntos ao mesmo tempo.

Então fizemos um experimento simples. Trocamos reuniões de uma hora por atualizações escritas breves, protegemos dois blocos de foco sem interrupções toda manhã e resumimos cada apresentação em três decisões objetivas.

Em oito semanas, o prazo de entrega caiu quase um terço e o estresse do grupo diminuiu. Hoje quero compartilhar exatamente esse método com vocês.`,
  ru: `Доброе утро всем и большое спасибо, что присоединились сегодня.

За последний год наша небольшая команда заметила неожиданную вещь: большинство задержек возникало не из-за сложных технических задач, а из-за нечёткой передачи работы и затянутых встреч на пять тем сразу.

Поэтому мы провели простой эксперимент: заменили часовые созвоны короткими письменными сводками, закрепили два утренних блока глубокого фокуса и сократили каждую презентацию до трёх конкретных решений.

Всего за восемь недель сроки доставки сократились почти на треть, а нагрузка в команде заметно снизилась. Сегодня я хочу поделиться этой простой схемой с вами.`,
};

export function getSampleSpeechText(locale: string): string {
  const short = locale.split('-')[0].toLowerCase();
  return SAMPLE_SPEECH_TEXT_BY_LOCALE[short] ?? SAMPLE_SPEECH_TEXT;
}

export function isBuiltInSampleText(text: string): boolean {
  const norm = text.trim();
  return Object.values(SAMPLE_SPEECH_TEXT_BY_LOCALE).some((s) => s.trim() === norm);
}
