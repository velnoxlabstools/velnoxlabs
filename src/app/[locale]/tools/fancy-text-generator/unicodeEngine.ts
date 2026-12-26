export type StyleCategory =
  'trending' | 'calligraphy' | 'blue' | 'badges' | 'whatsapp' | 'gaming' | 'aesthetic';

export type PlatformId =
  | 'all'
  | 'instagram'
  | 'facebook'
  | 'tiktok'
  | 'whatsapp'
  | 'discord'
  | 'youtube'
  | 'twitter'
  | 'snapchat'
  | 'telegram'
  | 'pinterest'
  | 'reddit'
  | 'twitch';

export type StyleNameKey =
  | 'styleBold'
  | 'styleSerifBold'
  | 'styleItalic'
  | 'styleSerifItalic'
  | 'styleBoldItalic'
  | 'styleSerifBoldItalic'
  | 'styleScript'
  | 'styleBoldScript'
  | 'styleFraktur'
  | 'styleBoldFraktur'
  | 'styleDoubleStruck'
  | 'styleSans'
  | 'styleMonospace'
  | 'styleCircled'
  | 'styleFilledCircled'
  | 'styleSmallCaps'
  | 'styleStrikethrough'
  | 'styleUnderline'
  | 'styleDoubleUnderline'
  | 'styleInverted'
  | 'styleFullwidth'
  | 'styleSquared'
  | 'styleFilledSquared'
  | 'styleBlueText'
  | 'styleBlueSquared'
  | 'styleBlueTick'
  | 'styleWhatsAppBold'
  | 'styleWhatsAppMono'
  | 'styleGamingWings'
  | 'styleGamingStars'
  | 'styleAestheticHearts'
  | 'styleAestheticSparkles'
  | 'styleGlitchZalgo'
  | 'styleCalligraphySwash'
  | 'styleCalligraphyRoyal'
  | 'styleCalligraphyWings'
  | 'styleBlueButterfly'
  | 'styleBlueOcean'
  | 'styleBlueDiamond'
  | 'styleBlueIce'
  | 'styleBlueEvilEye'
  | 'styleBlueTickSuper';

export interface StyleConfig {
  id: string;
  nameKey: StyleNameKey;
  category: StyleCategory;
  isPopular21?: boolean;
  transform: (text: string) => string;
  badge?: string;
}

export interface PlatformConfig {
  id: Exclude<PlatformId, 'all'>;
  accent: string;
  recommendedStyleIds: string[];
  hasStrictUsernameNote?: boolean;
  exampleStyleIds: [string, string, string, string];
}

// Explicit code-point maps for exceptions missing from contiguous Unicode math blocks
const SCRIPT_MAP: Record<string, string> = {
  A: '𝒜',
  B: 'ℬ',
  C: '𝒞',
  D: '𝒟',
  E: 'ℰ',
  F: 'ℱ',
  G: '𝒢',
  H: 'ℋ',
  I: 'ℐ',
  J: '𝒥',
  K: '𝒦',
  L: 'ℒ',
  M: 'ℳ',
  N: '𝒩',
  O: '𝒪',
  P: '𝒫',
  Q: '𝒬',
  R: 'ℛ',
  S: '𝒮',
  T: '𝒯',
  U: '𝒰',
  V: '𝒱',
  W: '𝒲',
  X: '𝒳',
  Y: '𝒴',
  Z: '𝒵',
  a: '𝒶',
  b: '𝒷',
  c: '𝒸',
  d: '𝒹',
  e: 'ℯ',
  f: '𝒻',
  g: 'ℊ',
  h: '𝒽',
  i: '𝒾',
  j: '𝒿',
  k: '𝓀',
  l: '𝓁',
  m: '𝓂',
  n: '𝓃',
  o: 'ℴ',
  p: '𝓅',
  q: '𝓆',
  r: '𝓇',
  s: '𝓈',
  t: '𝓉',
  u: '𝓊',
  v: '𝓋',
  w: '𝓌',
  x: '𝓍',
  y: '𝓎',
  z: '𝓏',
};

const SERIF_ITALIC_MAP: Record<string, string> = {
  h: 'ℎ',
};

const FRAKTUR_MAP: Record<string, string> = {
  C: 'ℭ',
  H: 'ℌ',
  I: 'ℑ',
  R: 'ℜ',
  Z: 'ℨ',
};

const DOUBLE_STRUCK_MAP: Record<string, string> = {
  C: 'ℂ',
  H: 'ℍ',
  N: 'ℕ',
  P: 'ℙ',
  Q: 'ℚ',
  R: 'ℝ',
  Z: 'ℤ',
};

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
  s: 'ꜱ',
  t: 'ᴛ',
  u: 'ᴜ',
  v: 'ᴠ',
  w: 'ᴡ',
  x: 'x',
  y: 'ʏ',
  z: 'ᴢ',
};

const INVERT_MAP: Record<string, string> = {
  a: 'ɐ',
  b: 'q',
  c: 'ɔ',
  d: 'p',
  e: 'ǝ',
  f: 'ɟ',
  g: 'ƃ',
  h: 'ɥ',
  i: 'ᴉ',
  j: 'ɾ',
  k: 'ʞ',
  l: 'l',
  m: 'ɯ',
  n: 'u',
  o: 'o',
  p: 'd',
  q: 'b',
  r: 'ɹ',
  s: 's',
  t: 'ʇ',
  u: 'n',
  v: 'ʌ',
  w: 'ʍ',
  x: 'x',
  y: 'ʎ',
  z: 'z',
  A: '∀',
  B: '𐐒',
  C: 'Ɔ',
  D: 'ᗡ',
  E: 'Ǝ',
  F: 'Ⅎ',
  G: '⅁',
  H: 'H',
  I: 'I',
  J: 'ſ',
  K: 'ʞ',
  L: '˥',
  M: 'W',
  N: 'N',
  O: 'O',
  P: 'Ԁ',
  Q: 'Ό',
  R: 'ᴚ',
  S: 'S',
  T: '⊥',
  U: '∩',
  V: 'Λ',
  W: 'M',
  X: 'X',
  Y: '⅄',
  Z: 'Z',
  '1': 'Ɩ',
  '2': 'ᄅ',
  '3': 'Ɛ',
  '4': 'ㄣ',
  '5': 'ϛ',
  '6': '9',
  '7': 'ㄥ',
  '8': '8',
  '9': '6',
  '0': '0',
  '?': '¿',
  '!': '¡',
  '.': '˙',
  ',': "'",
  '(': ')',
  ')': '(',
  '[': ']',
  ']': '[',
  '{': '}',
  '}': '{',
};

/**
 * Code-point-safe transformer using Array.from() so emojis (surrogate pairs),
 * non-Latin scripts, accented characters, and punctuation are never corrupted or deleted.
 */
export function transformText(str: string, mapFn: (char: string, index: number) => string): string {
  return Array.from(str)
    .map((ch, i) => mapFn(ch, i))
    .join('');
}

function isCombiningSafe(ch: string): boolean {
  if (/\s/.test(ch)) return false;
  const cp = ch.codePointAt(0);
  if (cp === undefined) return false;
  // Avoid adding combining marks onto emojis, variation selectors, or ZWJ sequences
  if (cp >= 0x2000 && cp <= 0x206f) return false;
  if (cp >= 0xfe00 && cp <= 0xfe0f) return false;
  if (cp >= 0x1f000) return false;
  return true;
}

function mapAlphaRange(
  char: string,
  upperStart: number,
  lowerStart: number,
  digitStart?: number,
  exceptions?: Record<string, string>
): string {
  if (exceptions && exceptions[char]) return exceptions[char];
  const cp = char.codePointAt(0);
  if (cp === undefined) return char;
  if (cp >= 65 && cp <= 90) return String.fromCodePoint(upperStart + cp - 65);
  if (cp >= 97 && cp <= 122) return String.fromCodePoint(lowerStart + cp - 97);
  if (digitStart !== undefined && cp >= 48 && cp <= 57) {
    return String.fromCodePoint(digitStart + cp - 48);
  }
  return char;
}

function reverseGraphemeAware(str: string): string {
  // Preserve multi-code-point emoji/ZWJ clusters when Intl.Segmenter is available
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    return Array.from(segmenter.segment(str), (s) => s.segment)
      .reverse()
      .map((seg) => (Array.from(seg).length === 1 ? INVERT_MAP[seg] || seg : seg))
      .join('');
  }
  return Array.from(str)
    .reverse()
    .map((ch) => INVERT_MAP[ch] || ch)
    .join('');
}

export const STYLES_CONFIG: StyleConfig[] = [
  // Core Unicode Typography
  {
    id: 'bold',
    nameKey: 'styleBold',
    category: 'trending',
    isPopular21: true,
    transform: (t) => transformText(t, (c) => mapAlphaRange(c, 0x1d5d4, 0x1d5ee, 0x1d7ec)),
  },
  {
    id: 'serifBold',
    nameKey: 'styleSerifBold',
    category: 'trending',
    transform: (t) => transformText(t, (c) => mapAlphaRange(c, 0x1d400, 0x1d41a, 0x1d7ce)),
  },
  {
    id: 'italic',
    nameKey: 'styleItalic',
    category: 'trending',
    isPopular21: true,
    transform: (t) => transformText(t, (c) => mapAlphaRange(c, 0x1d608, 0x1d622)),
  },
  {
    id: 'serifItalic',
    nameKey: 'styleSerifItalic',
    category: 'trending',
    transform: (t) =>
      transformText(t, (c) => mapAlphaRange(c, 0x1d434, 0x1d44e, undefined, SERIF_ITALIC_MAP)),
  },
  {
    id: 'boldItalic',
    nameKey: 'styleBoldItalic',
    category: 'trending',
    isPopular21: true,
    transform: (t) => transformText(t, (c) => mapAlphaRange(c, 0x1d63c, 0x1d656)),
  },
  {
    id: 'serifBoldItalic',
    nameKey: 'styleSerifBoldItalic',
    category: 'trending',
    transform: (t) => transformText(t, (c) => mapAlphaRange(c, 0x1d468, 0x1d482)),
  },
  {
    id: 'script',
    nameKey: 'styleScript',
    category: 'calligraphy',
    isPopular21: true,
    badge: 'Cursive',
    transform: (t) => transformText(t, (c) => SCRIPT_MAP[c] || c),
  },
  {
    id: 'boldScript',
    nameKey: 'styleBoldScript',
    category: 'calligraphy',
    isPopular21: true,
    badge: 'Bold',
    transform: (t) => transformText(t, (c) => mapAlphaRange(c, 0x1d4d0, 0x1d4ea)),
  },
  {
    id: 'calligraphySwash',
    nameKey: 'styleCalligraphySwash',
    category: 'calligraphy',
    isPopular21: true,
    badge: '༺ ༻',
    transform: (t) => `༺ ${transformText(t, (c) => SCRIPT_MAP[c] || c)} ༻`,
  },
  {
    id: 'calligraphyRoyal',
    nameKey: 'styleCalligraphyRoyal',
    category: 'calligraphy',
    isPopular21: true,
    badge: '♕',
    transform: (t) => `♕ ${transformText(t, (c) => mapAlphaRange(c, 0x1d4d0, 0x1d4ea))} ♕`,
  },
  {
    id: 'calligraphyWings',
    nameKey: 'styleCalligraphyWings',
    category: 'calligraphy',
    isPopular21: true,
    badge: 'ʚ ɞ',
    transform: (t) => `ʚ ${transformText(t, (c) => mapAlphaRange(c, 0x1d4d0, 0x1d4ea))} ɞ`,
  },
  {
    id: 'fraktur',
    nameKey: 'styleFraktur',
    category: 'trending',
    isPopular21: true,
    transform: (t) =>
      transformText(t, (c) => mapAlphaRange(c, 0x1d504, 0x1d51e, undefined, FRAKTUR_MAP)),
  },
  {
    id: 'boldFraktur',
    nameKey: 'styleBoldFraktur',
    category: 'trending',
    isPopular21: true,
    transform: (t) => transformText(t, (c) => mapAlphaRange(c, 0x1d56c, 0x1d586)),
  },
  {
    id: 'doubleStruck',
    nameKey: 'styleDoubleStruck',
    category: 'trending',
    isPopular21: true,
    transform: (t) =>
      transformText(t, (c) => mapAlphaRange(c, 0x1d538, 0x1d552, 0x1d7d8, DOUBLE_STRUCK_MAP)),
  },
  {
    id: 'sans',
    nameKey: 'styleSans',
    category: 'trending',
    isPopular21: true,
    transform: (t) => transformText(t, (c) => mapAlphaRange(c, 0x1d5a0, 0x1d5ba, 0x1d7e2)),
  },
  {
    id: 'monospace',
    nameKey: 'styleMonospace',
    category: 'trending',
    isPopular21: true,
    transform: (t) => transformText(t, (c) => mapAlphaRange(c, 0x1d670, 0x1d68a, 0x1d7f6)),
  },
  {
    id: 'circled',
    nameKey: 'styleCircled',
    category: 'trending',
    isPopular21: true,
    transform: (t) =>
      transformText(t, (c) => {
        const cp = c.codePointAt(0)!;
        if (cp >= 65 && cp <= 90) return String.fromCodePoint(0x24b6 + cp - 65);
        if (cp >= 97 && cp <= 122) return String.fromCodePoint(0x24d0 + cp - 97);
        if (cp >= 49 && cp <= 57) return String.fromCodePoint(0x2460 + cp - 49);
        if (cp === 48) return '\u24EA';
        return c;
      }),
  },
  {
    id: 'filledCircled',
    nameKey: 'styleFilledCircled',
    category: 'trending',
    transform: (t) =>
      transformText(t, (c) => {
        const up = c.toUpperCase();
        const cp = up.codePointAt(0)!;
        if (cp >= 65 && cp <= 90) return String.fromCodePoint(0x1f150 + cp - 65);
        if (cp >= 49 && cp <= 57) return String.fromCodePoint(0x2776 + cp - 49);
        if (cp === 48) return '\u24FF';
        return c;
      }),
  },
  {
    id: 'smallCaps',
    nameKey: 'styleSmallCaps',
    category: 'trending',
    isPopular21: true,
    transform: (t) => transformText(t, (c) => SMALL_CAPS_MAP[c.toLowerCase()] || c),
  },
  {
    id: 'strikethrough',
    nameKey: 'styleStrikethrough',
    category: 'trending',
    isPopular21: true,
    transform: (t) => transformText(t, (c) => (isCombiningSafe(c) ? c + '\u0336' : c)),
  },
  {
    id: 'underline',
    nameKey: 'styleUnderline',
    category: 'trending',
    isPopular21: true,
    transform: (t) => transformText(t, (c) => (isCombiningSafe(c) ? c + '\u0332' : c)),
  },
  {
    id: 'doubleUnderline',
    nameKey: 'styleDoubleUnderline',
    category: 'trending',
    transform: (t) => transformText(t, (c) => (isCombiningSafe(c) ? c + '\u0333' : c)),
  },
  {
    id: 'inverted',
    nameKey: 'styleInverted',
    category: 'trending',
    isPopular21: true,
    transform: (t) => reverseGraphemeAware(t),
  },
  {
    id: 'fullwidth',
    nameKey: 'styleFullwidth',
    category: 'trending',
    transform: (t) =>
      transformText(t, (c) => {
        const cp = c.codePointAt(0)!;
        if (cp >= 33 && cp <= 126) return String.fromCodePoint(cp + 0xfee0);
        if (cp === 32) return '\u3000';
        return c;
      }),
  },
  {
    id: 'squared',
    nameKey: 'styleSquared',
    category: 'trending',
    transform: (t) =>
      transformText(t, (c) => {
        const up = c.toUpperCase();
        const cp = up.codePointAt(0)!;
        if (cp >= 65 && cp <= 90) return String.fromCodePoint(0x1f130 + cp - 65);
        return c;
      }),
  },
  {
    id: 'filledSquared',
    nameKey: 'styleFilledSquared',
    category: 'trending',
    transform: (t) =>
      transformText(t, (c) => {
        const up = c.toUpperCase();
        const cp = up.codePointAt(0)!;
        if (cp >= 65 && cp <= 90) return String.fromCodePoint(0x1f170 + cp - 65);
        return c;
      }),
  },
  {
    id: 'glitchZalgo',
    nameKey: 'styleGlitchZalgo',
    category: 'trending',
    transform: (t) =>
      transformText(t, (c, i) => {
        if (!isCombiningSafe(c)) return c;
        return i % 2 === 0 ? c + '\u0337\u0338' : c + '\u0335\u0334';
      }),
  },

  // Preserved Blue & Color Category
  {
    id: 'blueText',
    nameKey: 'styleBlueText',
    category: 'blue',
    isPopular21: true,
    badge: 'Regional',
    transform: (t) =>
      transformText(t, (c) => {
        const up = c.toUpperCase();
        const cp = up.codePointAt(0)!;
        if (cp >= 65 && cp <= 90) return String.fromCodePoint(0x1f1e6 + cp - 65) + ' ';
        return c;
      }).trim(),
  },
  {
    id: 'blueButterfly',
    nameKey: 'styleBlueButterfly',
    category: 'blue',
    isPopular21: true,
    badge: '🦋',
    transform: (t) => `🦋 ${transformText(t, (c) => mapAlphaRange(c, 0x1d4d0, 0x1d4ea))} 🦋`,
  },
  {
    id: 'blueOcean',
    nameKey: 'styleBlueOcean',
    category: 'blue',
    badge: '🌊',
    transform: (t) => `🌊 𓆝 𓆟 ${transformText(t, (c) => SCRIPT_MAP[c] || c)} 𓆞 🌊`,
  },
  {
    id: 'blueSquared',
    nameKey: 'styleBlueSquared',
    category: 'blue',
    badge: '💙',
    transform: (t) => `💙 ${t} 💙`,
  },
  {
    id: 'blueDiamond',
    nameKey: 'styleBlueDiamond',
    category: 'blue',
    badge: '💎',
    transform: (t) => `💎 ${t} 💎`,
  },
  {
    id: 'blueIce',
    nameKey: 'styleBlueIce',
    category: 'blue',
    badge: '❄️',
    transform: (t) => `❄️ 🧊 ${t} 🧊 ❄️`,
  },
  {
    id: 'blueEvilEye',
    nameKey: 'styleBlueEvilEye',
    category: 'blue',
    badge: '🧿',
    transform: (t) => `🧿 ${t} 🧿`,
  },
  {
    id: 'blueBubble',
    nameKey: 'styleBlueSquared',
    category: 'blue',
    badge: '🫧',
    transform: (t) => `🫧 💙 ${t} 💙 🫧`,
  },
  {
    id: 'blueSparkleEmoji',
    nameKey: 'styleBlueDiamond',
    category: 'blue',
    badge: '🔹',
    transform: (t) => `🔹✨ ${t} ✨🔹`,
  },

  // Preserved Blue Tick & Badges
  {
    id: 'blueTickCheck',
    nameKey: 'styleBlueTick',
    category: 'badges',
    badge: '✔️',
    transform: (t) => `${t} ✔️`,
  },
  {
    id: 'blueTickSuper',
    nameKey: 'styleBlueTickSuper',
    category: 'badges',
    isPopular21: true,
    badge: 'ᵛᵉʳᶦᶠᶦᵉᵈ',
    transform: (t) => `${t} ᵛᵉʳᶦᶠᶦᵉᵈ 💙`,
  },
  {
    id: 'blueTickVerified',
    nameKey: 'styleBlueTick',
    category: 'badges',
    badge: '𓆩✓𓆪',
    transform: (t) => `𓆩 ${t} 𓆪 ✓`,
  },
  {
    id: 'blueTickOfficial',
    nameKey: 'styleBlueTickSuper',
    category: 'badges',
    badge: '👑 ✓',
    transform: (t) => `👑 ${t} ✓`,
  },
  {
    id: 'blueTickCute',
    nameKey: 'styleBlueTick',
    category: 'badges',
    badge: 'ᡣ𐭩 ✓',
    transform: (t) => `${t} ᡣ𐭩 ✓`,
  },

  // Preserved WhatsApp Markdown Formatting
  {
    id: 'whatsAppBold',
    nameKey: 'styleWhatsAppBold',
    category: 'whatsapp',
    badge: '*bold*',
    transform: (t) => `*${t}*`,
  },
  {
    id: 'whatsAppItalic',
    nameKey: 'styleWhatsAppBold',
    category: 'whatsapp',
    badge: '_italic_',
    transform: (t) => `_${t}_`,
  },
  {
    id: 'whatsAppStrike',
    nameKey: 'styleWhatsAppBold',
    category: 'whatsapp',
    badge: '~strike~',
    transform: (t) => `~${t}~`,
  },
  {
    id: 'whatsAppMono',
    nameKey: 'styleWhatsAppMono',
    category: 'whatsapp',
    badge: '```code```',
    transform: (t) => `\`\`\`${t}\`\`\``,
  },

  // Preserved Gaming Nicknames
  {
    id: 'gamingWings',
    nameKey: 'styleGamingWings',
    category: 'gaming',
    badge: '꧁༺༻꧂',
    transform: (t) => `꧁༺ ${t} ༻꧂`,
  },
  {
    id: 'gamingStars',
    nameKey: 'styleGamingStars',
    category: 'gaming',
    badge: '★彡彡★',
    transform: (t) => `★彡 ${t} 彡★`,
  },
  {
    id: 'gamingCrown',
    nameKey: 'styleGamingWings',
    category: 'gaming',
    badge: '👑',
    transform: (t) => `👑 ${t} 👑`,
  },
  {
    id: 'gamingVip',
    nameKey: 'styleGamingWings',
    category: 'gaming',
    badge: '亗',
    transform: (t) => `亗 ${t} 亗`,
  },
  {
    id: 'gamingLightning',
    nameKey: 'styleGamingStars',
    category: 'gaming',
    badge: '⚡',
    transform: (t) => `⚡ ${t} ⚡`,
  },

  // Preserved Aesthetic & Decorative
  {
    id: 'aestheticHearts',
    nameKey: 'styleAestheticHearts',
    category: 'aesthetic',
    badge: '୨୧',
    transform: (t) => `｡ﾟ•┈୨ ${t} ୧┈•ﾟ｡`,
  },
  {
    id: 'aestheticSparkles',
    nameKey: 'styleAestheticSparkles',
    category: 'aesthetic',
    badge: '✧✦',
    transform: (t) => `✧･ﾟ: *✧ ${t} ✧*:･ﾟ✧`,
  },
  {
    id: 'aestheticJapanese',
    nameKey: 'styleAestheticHearts',
    category: 'aesthetic',
    badge: '『 』',
    transform: (t) => `『 ${t} 』`,
  },
  {
    id: 'aestheticKaomoji',
    nameKey: 'styleAestheticSparkles',
    category: 'aesthetic',
    badge: '(◕‿◕✿)',
    transform: (t) => `(◕‿◕✿) ${t}`,
  },
  {
    id: 'aestheticBlossom',
    nameKey: 'styleAestheticHearts',
    category: 'aesthetic',
    badge: '🌸',
    transform: (t) => `🌸・゜${t} ゜・🌸`,
  },
  {
    id: 'aestheticCloud',
    nameKey: 'styleAestheticSparkles',
    category: 'aesthetic',
    badge: '☁️',
    transform: (t) => `☁️ ⋆⁺₊⋆ ${t} ⋆⁺₊⋆ ☁️`,
  },
  {
    id: 'aestheticMusic',
    nameKey: 'styleAestheticSparkles',
    category: 'aesthetic',
    badge: '♬',
    transform: (t) => `♬ ♩ ${t} ♩ ♬`,
  },
];

export const STYLES_BY_ID = new Map<string, StyleConfig>(STYLES_CONFIG.map((s) => [s.id, s]));

export const SYMBOL_CATEGORIES = [
  {
    titleKey: 'symbolGroupStars',
    symbols: ['★', '✦', '✧', '✪', '✯', '✰', '✨', '⚡', '👑', '♛', '༊*·˚'],
  },
  {
    titleKey: 'symbolGroupBlue',
    symbols: ['✔️', '✓', '☑️', '💙', '💎', '🧊', '🧿', '💠', '🦋', '🫧', '🔹', 'ᵛᵉʳᶦᶠᶦᵉᵈ'],
  },
  {
    titleKey: 'symbolGroupHearts',
    symbols: ['♡', '♥', '❥', '❣', '❦', '❧', '💖', 'ᡣ𐭩', '🌸', '☁️', '♬'],
  },
  {
    titleKey: 'symbolGroupGaming',
    symbols: ['亗', '☬', '࿐', '༒', '⚔', '✞', '𓆩', '𓆪', '彡', '★彡'],
  },
  {
    titleKey: 'symbolGroupBrackets',
    symbols: ['『 』', '【 】', '〖 〗', '꧁ ꧂', '༺ ༻', '« »', '░ ░'],
  },
] as const;

export const PLATFORM_CONFIGS: PlatformConfig[] = [
  {
    id: 'instagram',
    accent: '#e1306c',
    hasStrictUsernameNote: true,
    recommendedStyleIds: [
      'script',
      'boldScript',
      'bold',
      'italic',
      'smallCaps',
      'aestheticSparkles',
      'aestheticHearts',
      'calligraphySwash',
      'circled',
      'monospace',
      'doubleStruck',
      'blueTickCheck',
    ],
    exampleStyleIds: ['aestheticSparkles', 'boldScript', 'smallCaps', 'italic'],
  },
  {
    id: 'facebook',
    accent: '#1877f2',
    recommendedStyleIds: [
      'bold',
      'serifBold',
      'italic',
      'boldItalic',
      'script',
      'underline',
      'strikethrough',
      'doubleStruck',
      'blueTickCheck',
      'circled',
      'smallCaps',
      'blueSquared',
    ],
    exampleStyleIds: ['bold', 'serifBold', 'script', 'italic'],
  },
  {
    id: 'tiktok',
    accent: '#00f2ea',
    hasStrictUsernameNote: true,
    recommendedStyleIds: [
      'bold',
      'boldScript',
      'smallCaps',
      'aestheticCloud',
      'aestheticSparkles',
      'aestheticBlossom',
      'gamingStars',
      'fraktur',
      'circled',
      'filledCircled',
      'fullwidth',
      'monospace',
    ],
    exampleStyleIds: ['aestheticCloud', 'smallCaps', 'boldScript', 'bold'],
  },
  {
    id: 'whatsapp',
    accent: '#25d366',
    recommendedStyleIds: [
      'whatsAppBold',
      'whatsAppItalic',
      'whatsAppStrike',
      'whatsAppMono',
      'bold',
      'script',
      'blueButterfly',
      'blueTickSuper',
      'blueTickCheck',
      'blueText',
      'blueDiamond',
      'calligraphyRoyal',
    ],
    exampleStyleIds: ['whatsAppBold', 'blueButterfly', 'blueTickCheck', 'script'],
  },
  {
    id: 'discord',
    accent: '#5865f2',
    recommendedStyleIds: [
      'fraktur',
      'boldFraktur',
      'smallCaps',
      'monospace',
      'gamingWings',
      'gamingStars',
      'gamingCrown',
      'gamingVip',
      'doubleStruck',
      'circled',
      'filledSquared',
      'glitchZalgo',
    ],
    exampleStyleIds: ['smallCaps', 'gamingWings', 'monospace', 'fraktur'],
  },
  {
    id: 'youtube',
    accent: '#ff0000',
    recommendedStyleIds: [
      'bold',
      'boldItalic',
      'smallCaps',
      'fullwidth',
      'monospace',
      'squared',
      'filledSquared',
      'doubleStruck',
      'aestheticJapanese',
      'gamingLightning',
      'serifBold',
      'underline',
    ],
    exampleStyleIds: ['bold', 'aestheticJapanese', 'smallCaps', 'doubleStruck'],
  },
  {
    id: 'twitter',
    accent: '#38bdf8',
    hasStrictUsernameNote: true,
    recommendedStyleIds: [
      'bold',
      'italic',
      'boldItalic',
      'serifBold',
      'serifItalic',
      'smallCaps',
      'monospace',
      'doubleStruck',
      'strikethrough',
      'circled',
      'sans',
      'blueTickCheck',
    ],
    exampleStyleIds: ['bold', 'italic', 'smallCaps', 'monospace'],
  },
  {
    id: 'snapchat',
    accent: '#facc15',
    hasStrictUsernameNote: true,
    recommendedStyleIds: [
      'boldScript',
      'script',
      'aestheticHearts',
      'aestheticSparkles',
      'aestheticBlossom',
      'aestheticKaomoji',
      'circled',
      'filledCircled',
      'smallCaps',
      'blueButterfly',
      'bold',
      'aestheticCloud',
    ],
    exampleStyleIds: ['aestheticBlossom', 'boldScript', 'aestheticHearts', 'circled'],
  },
  {
    id: 'telegram',
    accent: '#229ed9',
    hasStrictUsernameNote: true,
    recommendedStyleIds: [
      'bold',
      'monospace',
      'smallCaps',
      'doubleStruck',
      'script',
      'italic',
      'blueDiamond',
      'blueTickCheck',
      'squared',
      'fullwidth',
      'calligraphySwash',
      'gamingCrown',
    ],
    exampleStyleIds: ['bold', 'monospace', 'blueDiamond', 'smallCaps'],
  },
  {
    id: 'pinterest',
    accent: '#e60023',
    recommendedStyleIds: [
      'script',
      'boldScript',
      'serifItalic',
      'serifBoldItalic',
      'smallCaps',
      'aestheticBlossom',
      'aestheticCloud',
      'aestheticSparkles',
      'aestheticHearts',
      'calligraphySwash',
      'fullwidth',
      'aestheticMusic',
    ],
    exampleStyleIds: ['serifItalic', 'aestheticSparkles', 'script', 'smallCaps'],
  },
  {
    id: 'reddit',
    accent: '#ff4500',
    hasStrictUsernameNote: true,
    recommendedStyleIds: [
      'monospace',
      'bold',
      'italic',
      'serifBold',
      'doubleStruck',
      'smallCaps',
      'strikethrough',
      'inverted',
      'circled',
      'sans',
      'glitchZalgo',
      'fullwidth',
    ],
    exampleStyleIds: ['smallCaps', 'monospace', 'bold', 'strikethrough'],
  },
  {
    id: 'twitch',
    accent: '#9146ff',
    hasStrictUsernameNote: true,
    recommendedStyleIds: [
      'gamingWings',
      'gamingStars',
      'gamingLightning',
      'gamingVip',
      'bold',
      'fraktur',
      'boldFraktur',
      'smallCaps',
      'monospace',
      'filledSquared',
      'doubleStruck',
      'aestheticMusic',
    ],
    exampleStyleIds: ['gamingLightning', 'smallCaps', 'bold', 'gamingStars'],
  },
];

export const PLATFORM_IDS: PlatformId[] = ['all', ...PLATFORM_CONFIGS.map((p) => p.id)];
