export type CitationStyle = 'apa7' | 'mla9' | 'chicago_nb' | 'chicago_ad';

export type SourceType = 'website' | 'book' | 'journal' | 'pdf' | 'video';

export interface AuthorEntry {
  id: string;
  firstName: string;
  middleName: string;
  lastName: string;
  isOrganization: boolean;
}

export interface CitationInput {
  id: string;
  sourceType: SourceType;
  authors: AuthorEntry[];
  title: string;
  /** Website name, journal name, platform (e.g., YouTube), or publisher/org for PDF */
  containerTitle: string;
  publisher: string;
  year: string;
  month: string;
  day: string;
  accessDate: string;
  volume: string;
  issue: string;
  pages: string;
  edition: string;
  city: string;
  doi: string;
  url: string;
  channelName: string;
  preserveTitleCase: boolean;
}

export interface CitationSegment {
  text: string;
  italic?: boolean;
}

export interface FormattedCitation {
  segments: CitationSegment[];
  plainText: string;
  html: string;
  markdown: string;
  inText: string;
  narrativeInText: string;
  shortNote?: string;
  sortKey: string;
}

export const MONTHS_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const MONTHS_MLA: Record<string, string> = {
  January: 'Jan.',
  February: 'Feb.',
  March: 'Mar.',
  April: 'Apr.',
  May: 'May',
  June: 'June',
  July: 'July',
  August: 'Aug.',
  September: 'Sept.',
  October: 'Oct.',
  November: 'Nov.',
  December: 'Dec.',
};

const MINOR_WORDS = new Set([
  'a',
  'an',
  'the',
  'and',
  'but',
  'for',
  'nor',
  'or',
  'so',
  'yet',
  'at',
  'by',
  'in',
  'of',
  'on',
  'to',
  'up',
  'as',
  'vs',
  'vs.',
  'via',
  'per',
]);

export function cleanText(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

export function normalizeDoiUrl(raw: string): { doi: string; url: string } {
  const trimmed = cleanText(raw);
  if (!trimmed) return { doi: '', url: '' };
  const stripped = trimmed
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')
    .replace(/^doi:\s*/i, '')
    .trim();
  if (/^10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+$/.test(stripped)) {
    return { doi: stripped, url: `https://doi.org/${stripped}` };
  }
  return { doi: stripped, url: trimmed };
}

export function sanitizeCitationUrl(raw: string): string {
  const trimmed = cleanText(raw);
  if (!trimmed) return '';
  if (/^javascript:/i.test(trimmed) || /^data:/i.test(trimmed)) return '';
  return trimmed;
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getInitials(name: string): string {
  const parts = cleanText(name).split(' ').filter(Boolean);
  return parts
    .map((part) => {
      const hyph = part.split('-').filter(Boolean);
      return hyph.map((h) => `${h.charAt(0).toUpperCase()}.`).join('-');
    })
    .join(' ');
}

function getFirstInitialsApa(author: AuthorEntry): string {
  const first = getInitials(author.firstName);
  const mid = getInitials(author.middleName);
  return [first, mid].filter(Boolean).join(' ');
}

function getFullFirstMiddle(author: AuthorEntry): string {
  return [cleanText(author.firstName), cleanText(author.middleName)].filter(Boolean).join(' ');
}

function getValidAuthors(authors: AuthorEntry[]): AuthorEntry[] {
  return authors.filter((a) => {
    if (a.isOrganization) return cleanText(a.lastName || a.firstName).length > 0;
    return cleanText(a.lastName).length > 0 || cleanText(a.firstName).length > 0;
  });
}

function getOrgName(author: AuthorEntry): string {
  return cleanText(author.lastName || author.firstName);
}

function formatApaAuthorSingle(author: AuthorEntry): string {
  if (author.isOrganization) return getOrgName(author);
  const last = cleanText(author.lastName);
  const initials = getFirstInitialsApa(author);
  if (last && initials) return `${last}, ${initials}`;
  return last || initials;
}

function formatMlaChicagoAuthorInverted(author: AuthorEntry): string {
  if (author.isOrganization) return getOrgName(author);
  const last = cleanText(author.lastName);
  const firstMid = getFullFirstMiddle(author);
  if (last && firstMid) return `${last}, ${firstMid}`;
  return last || firstMid;
}

function formatAuthorNatural(author: AuthorEntry): string {
  if (author.isOrganization) return getOrgName(author);
  return [getFullFirstMiddle(author), cleanText(author.lastName)].filter(Boolean).join(' ');
}

function ensureEndsWithPeriod(str: string): string {
  const trimmed = str.trim();
  if (!trimmed) return '';
  if (/[.!?"]$/.test(trimmed) || /[!?][\u201d"]$/.test(trimmed)) return trimmed;
  return `${trimmed}.`;
}

function ensureEndsWithTerminalInQuotes(title: string): string {
  const trimmed = title.trim();
  if (!trimmed) return '';
  if (/[.!?]$/.test(trimmed)) return trimmed;
  return `${trimmed}.`;
}

function ensureCommaInQuotesChicago(title: string): string {
  const trimmed = title.trim();
  if (!trimmed) return '';
  if (/[!?]$/.test(trimmed)) return trimmed;
  return `${trimmed.replace(/\.+$/, '')},`;
}

function isAcronymOrMixedCase(word: string): boolean {
  const letters = word.replace(/[^A-Za-z]/g, '');
  if (letters.length <= 1) return false;
  if (letters === letters.toUpperCase()) return true;
  if (/[A-Z]/.test(letters.slice(1))) return true;
  return false;
}

export function toSentenceCase(input: string, preserve: boolean): string {
  const trimmed = cleanText(input);
  if (!trimmed || preserve) return trimmed;
  const words = trimmed.split(' ');
  let capNext = true;
  return words
    .map((word, idx) => {
      const m = word.match(/^([^A-Za-z0-9]*)([A-Za-z0-9'’-]+)([^A-Za-z0-9]*)$/);
      if (!m) {
        if (/[:?!]$/.test(word)) capNext = true;
        return word;
      }
      const [, pre, core, post] = m;
      let out = core;
      if (!isAcronymOrMixedCase(core)) {
        if (capNext || idx === 0) {
          out = core.charAt(0).toUpperCase() + core.slice(1).toLowerCase();
        } else {
          out = core.toLowerCase();
        }
      }
      capNext = /[:?!]$/.test(post) || /[:?!]$/.test(core);
      return `${pre}${out}${post}`;
    })
    .join(' ');
}

export function toTitleCase(input: string, preserve: boolean): string {
  const trimmed = cleanText(input);
  if (!trimmed || preserve) return trimmed;
  const words = trimmed.split(' ');
  let capNext = true;
  return words
    .map((word, idx) => {
      const isLast = idx === words.length - 1;
      const m = word.match(/^([^A-Za-z0-9]*)([A-Za-z0-9'’-]+)([^A-Za-z0-9]*)$/);
      if (!m) {
        if (/[:?!]$/.test(word)) capNext = true;
        return word;
      }
      const [, pre, core, post] = m;
      let out = core;
      if (!isAcronymOrMixedCase(core)) {
        const lower = core.toLowerCase();
        if (capNext || idx === 0 || isLast || !MINOR_WORDS.has(lower)) {
          out = core
            .split(/(-)/)
            .map((part) => {
              if (part === '-' || !part) return part;
              if (isAcronymOrMixedCase(part)) return part;
              return part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
            })
            .join('');
        } else {
          out = lower;
        }
      }
      capNext = /[:?!]$/.test(post);
      return `${pre}${out}${post}`;
    })
    .join(' ');
}

function formatEditionOrdinal(raw: string): string {
  const cleaned = cleanText(raw);
  if (!cleaned) return '';
  if (/^\d+$/.test(cleaned)) {
    const n = Number(cleaned);
    const mod100 = n % 100;
    let suffix = 'th';
    if (mod100 < 11 || mod100 > 13) {
      if (n % 10 === 1) suffix = 'st';
      else if (n % 10 === 2) suffix = 'nd';
      else if (n % 10 === 3) suffix = 'rd';
    }
    return `${n}${suffix}`;
  }
  return cleaned.replace(/\s*ed\.?$/i, '').trim();
}

function formatDateApa(year: string, month: string, day: string): string {
  const y = cleanText(year);
  if (!y) return 'n.d.';
  const m = cleanText(month);
  const d = cleanText(day);
  if (m && d) return `${y}, ${m} ${d}`;
  if (m) return `${y}, ${m}`;
  return y;
}

function formatDateMla(year: string, month: string, day: string): string {
  const y = cleanText(year);
  const mRaw = cleanText(month);
  const m = MONTHS_MLA[mRaw] || mRaw;
  const d = cleanText(day);
  return [d, m, y].filter(Boolean).join(' ');
}

function formatDateChicago(year: string, month: string, day: string): string {
  const y = cleanText(year);
  const m = cleanText(month);
  const d = cleanText(day);
  if (m && d && y) return `${m} ${d}, ${y}`;
  if (m && y) return `${m} ${y}`;
  return y;
}

function formatAccessDateMla(raw: string): string {
  const cleaned = cleanText(raw);
  if (!cleaned) return '';
  const iso = cleaned.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) {
    const monthName = MONTHS_LONG[Number(iso[2]) - 1];
    const mlaMonth = monthName ? MONTHS_MLA[monthName] || monthName : '';
    const dayNum = Number(iso[3]);
    if (mlaMonth && dayNum >= 1 && dayNum <= 31) {
      return `${dayNum} ${mlaMonth} ${iso[1]}`;
    }
  }
  return cleaned;
}

function formatAccessDateChicago(raw: string): string {
  const cleaned = cleanText(raw);
  if (!cleaned) return '';
  const iso = cleaned.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) {
    const monthName = MONTHS_LONG[Number(iso[2]) - 1];
    const dayNum = Number(iso[3]);
    if (monthName && dayNum >= 1 && dayNum <= 31) {
      return `${monthName} ${dayNum}, ${iso[1]}`;
    }
  }
  return cleaned;
}

function formatAuthorListApa(authors: AuthorEntry[]): string {
  if (authors.length === 0) return '';
  const formatted = authors.map(formatApaAuthorSingle);
  if (formatted.length === 1) return formatted[0];
  if (formatted.length === 2) return `${formatted[0]}, & ${formatted[1]}`;
  if (formatted.length <= 20) {
    return `${formatted.slice(0, -1).join(', ')}, & ${formatted[formatted.length - 1]}`;
  }
  return `${formatted.slice(0, 19).join(', ')}, . . . ${formatted[formatted.length - 1]}`;
}

function formatAuthorListMla(authors: AuthorEntry[]): string {
  if (authors.length === 0) return '';
  if (authors.length === 1) return formatMlaChicagoAuthorInverted(authors[0]);
  if (authors.length === 2) {
    return `${formatMlaChicagoAuthorInverted(authors[0])}, and ${formatAuthorNatural(authors[1])}`;
  }
  return `${formatMlaChicagoAuthorInverted(authors[0])}, et al.`;
}

function formatAuthorListChicagoBib(authors: AuthorEntry[]): string {
  if (authors.length === 0) return '';
  if (authors.length === 1) return formatMlaChicagoAuthorInverted(authors[0]);
  const first = formatMlaChicagoAuthorInverted(authors[0]);
  if (authors.length <= 10) {
    const rest = authors.slice(1).map(formatAuthorNatural);
    if (rest.length === 1) return `${first}, and ${rest[0]}`;
    return `${first}, ${rest.slice(0, -1).join(', ')}, and ${rest[rest.length - 1]}`;
  }
  const firstSeven = [first, ...authors.slice(1, 7).map(formatAuthorNatural)];
  return `${firstSeven.join(', ')}, et al.`;
}

function formatAuthorListChicagoNote(authors: AuthorEntry[]): string {
  if (authors.length === 0) return '';
  if (authors.length === 1) return formatAuthorNatural(authors[0]);
  if (authors.length === 2) {
    return `${formatAuthorNatural(authors[0])} and ${formatAuthorNatural(authors[1])}`;
  }
  if (authors.length === 3) {
    return `${formatAuthorNatural(authors[0])}, ${formatAuthorNatural(authors[1])}, and ${formatAuthorNatural(authors[2])}`;
  }
  return `${formatAuthorNatural(authors[0])} et al.`;
}

function getSurnameOrOrg(author: AuthorEntry): string {
  if (author.isOrganization) return getOrgName(author);
  return cleanText(author.lastName) || cleanText(author.firstName);
}

function getShortTitle(title: string): string {
  const clean = cleanText(title);
  if (!clean) return 'Untitled';
  const beforeColon = clean.split(':')[0].trim();
  const words = beforeColon.split(' ');
  return words.length > 4 ? `${words.slice(0, 4).join(' ')}` : beforeColon;
}

function normalizeSortKey(text: string): string {
  return cleanText(text)
    .replace(/^["'\u201c\u2018]+/, '')
    .replace(/^(a|an|the)\s+/i, '')
    .toLowerCase();
}

function compactSegments(segments: CitationSegment[]): CitationSegment[] {
  const merged: CitationSegment[] = [];
  for (const seg of segments) {
    if (!seg.text) continue;
    const prev = merged[merged.length - 1];
    if (prev && Boolean(prev.italic) === Boolean(seg.italic)) {
      prev.text += seg.text;
    } else {
      merged.push({ text: seg.text, italic: seg.italic ? true : undefined });
    }
  }
  return merged;
}

export function segmentsToPlainText(segments: CitationSegment[]): string {
  return segments
    .map((s) => s.text)
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

export function segmentsToHtml(segments: CitationSegment[]): string {
  return segments
    .map((s) => {
      const esc = escapeHtml(s.text);
      return s.italic ? `<i>${esc}</i>` : esc;
    })
    .join('')
    .trim();
}

export function segmentsToMarkdown(segments: CitationSegment[]): string {
  return segments
    .map((s) => {
      if (!s.italic) return s.text;
      const trimmed = s.text.trim();
      if (!trimmed) return s.text;
      const lead = s.text.match(/^\s*/)?.[0] ?? '';
      const trail = s.text.match(/\s*$/)?.[0] ?? '';
      return `${lead}*${trimmed}*${trail}`;
    })
    .join('')
    .trim();
}

function buildInText(
  style: CitationStyle,
  authors: AuthorEntry[],
  year: string,
  title: string,
  pages: string,
  sourceType: SourceType
): { inText: string; narrative: string; shortNote?: string } {
  const y = cleanText(year) || 'n.d.';
  const shortTitle = getShortTitle(toTitleCase(title || 'Untitled', false));
  const titleQuoted =
    sourceType === 'book' || sourceType === 'pdf' ? shortTitle : `\u201c${shortTitle}\u201d`;
  const pg = cleanText(pages);

  if (style === 'apa7') {
    if (authors.length === 0) {
      return { inText: `(${titleQuoted}, ${y})`, narrative: `${titleQuoted} (${y})` };
    }
    if (authors.length === 1) {
      const s = getSurnameOrOrg(authors[0]);
      return { inText: `(${s}, ${y})`, narrative: `${s} (${y})` };
    }
    if (authors.length === 2) {
      const a = getSurnameOrOrg(authors[0]);
      const b = getSurnameOrOrg(authors[1]);
      return { inText: `(${a} & ${b}, ${y})`, narrative: `${a} and ${b} (${y})` };
    }
    const s = getSurnameOrOrg(authors[0]);
    return { inText: `(${s} et al., ${y})`, narrative: `${s} et al. (${y})` };
  }

  if (style === 'mla9') {
    const pgSuffix = pg ? ` ${pg.split(/[–-]/)[0].trim()}` : '';
    if (authors.length === 0) {
      return {
        inText: `(${titleQuoted}${pgSuffix})`,
        narrative: `${titleQuoted}`,
      };
    }
    if (authors.length === 1) {
      const s = getSurnameOrOrg(authors[0]);
      return { inText: `(${s}${pgSuffix})`, narrative: pg ? `${s} (${pg.trim()})` : s };
    }
    if (authors.length === 2) {
      const a = getSurnameOrOrg(authors[0]);
      const b = getSurnameOrOrg(authors[1]);
      return { inText: `(${a} and ${b}${pgSuffix})`, narrative: `${a} and ${b}` };
    }
    const s = getSurnameOrOrg(authors[0]);
    return { inText: `(${s} et al.${pgSuffix})`, narrative: `${s} et al.` };
  }

  if (style === 'chicago_ad') {
    const pgSuffix = pg ? `, ${pg}` : '';
    if (authors.length === 0) {
      return { inText: `(${titleQuoted} ${y}${pgSuffix})`, narrative: `${titleQuoted} (${y})` };
    }
    if (authors.length === 1) {
      const s = getSurnameOrOrg(authors[0]);
      return { inText: `(${s} ${y}${pgSuffix})`, narrative: `${s} (${y})` };
    }
    if (authors.length === 2) {
      const a = getSurnameOrOrg(authors[0]);
      const b = getSurnameOrOrg(authors[1]);
      return { inText: `(${a} and ${b} ${y}${pgSuffix})`, narrative: `${a} and ${b} (${y})` };
    }
    if (authors.length === 3) {
      const a = getSurnameOrOrg(authors[0]);
      const b = getSurnameOrOrg(authors[1]);
      const c = getSurnameOrOrg(authors[2]);
      return {
        inText: `(${a}, ${b}, and ${c} ${y}${pgSuffix})`,
        narrative: `${a}, ${b}, and ${c} (${y})`,
      };
    }
    const s = getSurnameOrOrg(authors[0]);
    return { inText: `(${s} et al. ${y}${pgSuffix})`, narrative: `${s} et al. (${y})` };
  }

  // Chicago Notes & Bibliography — short note handled below
  const authorNote =
    authors.length === 0
      ? ''
      : authors.length <= 3
        ? authors.map(getSurnameOrOrg).join(authors.length === 2 ? ' and ' : ', ')
        : `${getSurnameOrOrg(authors[0])} et al.`;
  const shortNote =
    [authorNote, `${titleQuoted}${pg ? `, ${pg}` : ''}`]
      .filter(Boolean)
      .join(', ')
      .replace(/\.$/, '') + '.';

  return { inText: shortNote, narrative: shortNote, shortNote };
}

function formatApa7(input: CitationInput): FormattedCitation {
  const authors = getValidAuthors(input.authors);
  const authorStr = formatAuthorListApa(authors);
  const titleSent = toSentenceCase(input.title, input.preserveTitleCase);
  const container = cleanText(input.containerTitle);
  const publisher = cleanText(input.publisher);
  const channel = cleanText(input.channelName);
  const dateStr = formatDateApa(input.year, input.month, input.day);
  const { url: doiUrl } = normalizeDoiUrl(input.doi);
  const safeUrl = sanitizeCitationUrl(input.url);
  const finalLink = doiUrl || safeUrl;
  const vol = cleanText(input.volume);
  const issue = cleanText(input.issue);
  const pages = cleanText(input.pages).replace(/-/g, '\u2013');
  const ed = formatEditionOrdinal(input.edition);

  const segs: CitationSegment[] = [];
  const pushAuthorAndDate = (titleFallbackItalic: boolean) => {
    if (authorStr) {
      segs.push({ text: `${ensureEndsWithPeriod(authorStr)} (${dateStr}). ` });
    } else if (titleSent) {
      if (titleFallbackItalic) {
        segs.push({ text: titleSent, italic: true });
        segs.push({ text: `. (${dateStr}). ` });
      } else {
        segs.push({ text: `${ensureEndsWithPeriod(titleSent)} (${dateStr}). ` });
      }
    } else {
      segs.push({ text: `(${dateStr}). ` });
    }
  };

  if (input.sourceType === 'website') {
    pushAuthorAndDate(true);
    if (authorStr && titleSent) {
      segs.push({ text: titleSent, italic: true });
      segs.push({ text: '. ' });
    }
    if (container && container.toLowerCase() !== authorStr.replace(/\.$/, '').toLowerCase()) {
      segs.push({ text: `${ensureEndsWithPeriod(container)} ` });
    }
    if (finalLink) segs.push({ text: finalLink });
  } else if (input.sourceType === 'book') {
    pushAuthorAndDate(true);
    if (authorStr && titleSent) {
      segs.push({ text: titleSent, italic: true });
      if (ed) {
        segs.push({ text: ` (${ed} ed.). ` });
      } else {
        segs.push({ text: '. ' });
      }
    } else if (!authorStr && ed) {
      segs.push({ text: `(${ed} ed.). ` });
    }
    if (publisher) segs.push({ text: `${ensureEndsWithPeriod(publisher)} ` });
    if (finalLink) segs.push({ text: finalLink });
  } else if (input.sourceType === 'journal') {
    pushAuthorAndDate(false);
    if (authorStr && titleSent) {
      segs.push({ text: `${ensureEndsWithPeriod(titleSent)} ` });
    }
    if (container) {
      segs.push({ text: toTitleCase(container, input.preserveTitleCase), italic: true });
      if (vol) {
        segs.push({ text: ', ' });
        segs.push({ text: vol, italic: true });
        if (issue) segs.push({ text: `(${issue})` });
      }
      if (pages) segs.push({ text: `, ${pages}` });
      segs.push({ text: '. ' });
    } else if (pages) {
      segs.push({ text: `${pages}. ` });
    }
    if (finalLink) segs.push({ text: finalLink });
  } else if (input.sourceType === 'pdf') {
    pushAuthorAndDate(true);
    if (authorStr && titleSent) {
      segs.push({ text: titleSent, italic: true });
      if (pages) {
        segs.push({ text: ` (pp. ${pages}). ` });
      } else {
        segs.push({ text: '. ' });
      }
    } else if (!authorStr && pages) {
      segs.push({ text: `(pp. ${pages}). ` });
    }
    const org = publisher || container;
    if (org && org.toLowerCase() !== authorStr.replace(/\.$/, '').toLowerCase()) {
      segs.push({ text: `${ensureEndsWithPeriod(org)} ` });
    }
    if (finalLink) segs.push({ text: finalLink });
  } else {
    // video
    if (authorStr) {
      segs.push({ text: `${ensureEndsWithPeriod(authorStr)} ` });
      if (channel && channel.toLowerCase() !== authorStr.replace(/\.$/, '').toLowerCase()) {
        segs.push({ text: `[${channel}]. ` });
      }
      segs.push({ text: `(${dateStr}). ` });
    } else if (channel) {
      segs.push({ text: `${ensureEndsWithPeriod(channel)} (${dateStr}). ` });
    } else {
      segs.push({ text: `(${dateStr}). ` });
    }
    if (titleSent) {
      segs.push({ text: titleSent, italic: true });
      segs.push({ text: ' [Video]. ' });
    }
    segs.push({ text: `${ensureEndsWithPeriod(container || 'YouTube')} ` });
    if (finalLink) segs.push({ text: finalLink });
  }

  const compact = compactSegments(segs);
  const plainText = segmentsToPlainText(compact);
  const meta = buildInText('apa7', authors, input.year, input.title, pages, input.sourceType);
  return {
    segments: compact,
    plainText,
    html: segmentsToHtml(compact),
    markdown: segmentsToMarkdown(compact),
    inText: meta.inText,
    narrativeInText: meta.narrative,
    sortKey: normalizeSortKey(authorStr || titleSent || container),
  };
}

function formatMla9(input: CitationInput): FormattedCitation {
  const authors = getValidAuthors(input.authors);
  const authorStr = formatAuthorListMla(authors);
  const titleTitle = toTitleCase(input.title, input.preserveTitleCase);
  const container = toTitleCase(cleanText(input.containerTitle), input.preserveTitleCase);
  const publisher = cleanText(input.publisher);
  const channel = cleanText(input.channelName);
  const dateStr = formatDateMla(input.year, input.month, input.day);
  const accessStr = formatAccessDateMla(input.accessDate);
  const { url: doiUrl } = normalizeDoiUrl(input.doi);
  const safeUrl = sanitizeCitationUrl(input.url);
  const finalLink = doiUrl || safeUrl;
  const vol = cleanText(input.volume);
  const issue = cleanText(input.issue);
  const pages = cleanText(input.pages).replace(/-/g, '\u2013');
  const ed = formatEditionOrdinal(input.edition);

  const segs: CitationSegment[] = [];
  if (authorStr) segs.push({ text: `${ensureEndsWithPeriod(authorStr)} ` });

  if (input.sourceType === 'website') {
    if (titleTitle)
      segs.push({ text: `\u201c${ensureEndsWithTerminalInQuotes(titleTitle)}\u201d ` });
    if (container) {
      segs.push({ text: container, italic: true });
      const tailParts: string[] = [];
      if (publisher && publisher.toLowerCase() !== container.toLowerCase()) {
        tailParts.push(publisher);
      }
      if (dateStr) tailParts.push(dateStr);
      if (finalLink) tailParts.push(finalLink.replace(/^https?:\/\//i, ''));
      segs.push({ text: tailParts.length ? `, ${tailParts.join(', ')}.` : '.' });
    } else {
      const tailParts = [dateStr, finalLink ? finalLink.replace(/^https?:\/\//i, '') : ''].filter(
        Boolean
      );
      if (tailParts.length) segs.push({ text: `${tailParts.join(', ')}.` });
    }
    if (accessStr) segs.push({ text: ` Accessed ${accessStr}.` });
  } else if (input.sourceType === 'book') {
    if (titleTitle) {
      segs.push({ text: titleTitle, italic: true });
      segs.push({ text: '. ' });
    }
    const tailParts: string[] = [];
    if (ed) tailParts.push(`${ed} ed.`);
    if (publisher) tailParts.push(publisher);
    if (input.year) tailParts.push(cleanText(input.year));
    if (tailParts.length) segs.push({ text: `${tailParts.join(', ')}.` });
    if (finalLink) segs.push({ text: ` ${finalLink}.` });
  } else if (input.sourceType === 'journal') {
    if (titleTitle)
      segs.push({ text: `\u201c${ensureEndsWithTerminalInQuotes(titleTitle)}\u201d ` });
    if (container) segs.push({ text: container, italic: true });
    const parts: string[] = [];
    if (vol) parts.push(`vol. ${vol}`);
    if (issue) parts.push(`no. ${issue}`);
    if (input.year) parts.push(cleanText(input.year));
    if (pages) parts.push(`pp. ${pages}`);
    if (parts.length) {
      segs.push({ text: container ? `, ${parts.join(', ')}` : parts.join(', ') });
    }
    if (finalLink) {
      segs.push({ text: `, ${finalLink}.` });
    } else if (container || parts.length) {
      segs.push({ text: '.' });
    }
  } else if (input.sourceType === 'pdf') {
    if (titleTitle) {
      segs.push({ text: titleTitle, italic: true });
      segs.push({ text: '. ' });
    }
    const tailParts: string[] = [];
    const org = publisher || container;
    if (org) tailParts.push(org);
    if (dateStr) tailParts.push(dateStr);
    if (pages) tailParts.push(`pp. ${pages}`);
    if (finalLink) tailParts.push(finalLink.replace(/^https?:\/\//i, ''));
    if (tailParts.length) segs.push({ text: `${tailParts.join(', ')}.` });
    if (accessStr) segs.push({ text: ` Accessed ${accessStr}.` });
  } else {
    if (titleTitle)
      segs.push({ text: `\u201c${ensureEndsWithTerminalInQuotes(titleTitle)}\u201d ` });
    segs.push({ text: container || 'YouTube', italic: true });
    const tailParts: string[] = [];
    if (channel && channel.toLowerCase() !== authorStr.replace(/\.$/, '').toLowerCase()) {
      tailParts.push(`uploaded by ${channel}`);
    }
    if (dateStr) tailParts.push(dateStr);
    if (finalLink) tailParts.push(finalLink.replace(/^https?:\/\//i, ''));
    segs.push({ text: tailParts.length ? `, ${tailParts.join(', ')}.` : '.' });
  }

  const compact = compactSegments(segs);
  const plainText = segmentsToPlainText(compact);
  const meta = buildInText('mla9', authors, input.year, input.title, pages, input.sourceType);
  return {
    segments: compact,
    plainText,
    html: segmentsToHtml(compact),
    markdown: segmentsToMarkdown(compact),
    inText: meta.inText,
    narrativeInText: meta.narrative,
    sortKey: normalizeSortKey(authorStr || titleTitle || container),
  };
}

function formatChicagoNb(input: CitationInput): FormattedCitation {
  const authors = getValidAuthors(input.authors);
  const bibAuthor = formatAuthorListChicagoBib(authors);
  const noteAuthor = formatAuthorListChicagoNote(authors);
  const titleTitle = toTitleCase(input.title, input.preserveTitleCase);
  const container = toTitleCase(cleanText(input.containerTitle), input.preserveTitleCase);
  const publisher = cleanText(input.publisher);
  const city = cleanText(input.city);
  const channel = cleanText(input.channelName);
  const dateStr = formatDateChicago(input.year, input.month, input.day);
  const accessStr = formatAccessDateChicago(input.accessDate);
  const { url: doiUrl } = normalizeDoiUrl(input.doi);
  const safeUrl = sanitizeCitationUrl(input.url);
  const finalLink = doiUrl || safeUrl;
  const vol = cleanText(input.volume);
  const issue = cleanText(input.issue);
  const pages = cleanText(input.pages).replace(/-/g, '\u2013');
  const ed = formatEditionOrdinal(input.edition);

  const bibSegs: CitationSegment[] = [];
  const noteSegs: CitationSegment[] = [{ text: '1. ' }];

  if (bibAuthor) bibSegs.push({ text: `${ensureEndsWithPeriod(bibAuthor)} ` });
  if (noteAuthor) noteSegs.push({ text: `${noteAuthor}, ` });

  if (input.sourceType === 'website') {
    if (titleTitle) {
      bibSegs.push({ text: `\u201c${ensureEndsWithTerminalInQuotes(titleTitle)}\u201d ` });
      noteSegs.push({ text: `\u201c${ensureCommaInQuotesChicago(titleTitle)}\u201d ` });
    }
    if (container) {
      bibSegs.push({ text: `${ensureEndsWithPeriod(container)} ` });
      noteSegs.push({ text: `${container}, ` });
    }
    if (dateStr) {
      bibSegs.push({ text: `${dateStr}. ` });
      noteSegs.push({ text: `${dateStr}, ` });
    } else if (accessStr) {
      bibSegs.push({ text: `Accessed ${accessStr}. ` });
      noteSegs.push({ text: `accessed ${accessStr}, ` });
    }
    if (finalLink) {
      bibSegs.push({ text: `${finalLink}.` });
      noteSegs.push({ text: `${finalLink}.` });
    }
  } else if (input.sourceType === 'book') {
    if (titleTitle) {
      bibSegs.push({ text: titleTitle, italic: true });
      bibSegs.push({ text: '. ' });
      noteSegs.push({ text: titleTitle, italic: true });
      noteSegs.push({ text: ' ' });
    }
    if (ed) {
      bibSegs.push({ text: `${ed} ed. ` });
    }
    const pubPlace = [city, publisher].filter(Boolean).join(': ');
    const pubBib = [pubPlace, cleanText(input.year)].filter(Boolean).join(', ');
    if (pubBib) bibSegs.push({ text: `${pubBib}.` });
    if (finalLink) bibSegs.push({ text: ` ${finalLink}.` });

    const noteParen = [ed ? `${ed} ed.` : '', pubPlace, cleanText(input.year)]
      .filter(Boolean)
      .join(', ');
    if (noteParen) noteSegs.push({ text: `(${noteParen})` });
    noteSegs.push({ text: pages ? `, ${pages}.` : '.' });
  } else if (input.sourceType === 'journal') {
    if (titleTitle) {
      bibSegs.push({ text: `\u201c${ensureEndsWithTerminalInQuotes(titleTitle)}\u201d ` });
      noteSegs.push({ text: `\u201c${ensureCommaInQuotesChicago(titleTitle)}\u201d ` });
    }
    if (container) {
      bibSegs.push({ text: container, italic: true });
      noteSegs.push({ text: container, italic: true });
    }
    const volIssue = vol && issue ? ` ${vol}, no. ${issue}` : vol ? ` ${vol}` : '';
    const datePart = input.year ? ` (${cleanText(input.year)})` : '';
    bibSegs.push({ text: `${volIssue}${datePart}${pages ? `: ${pages}` : ''}.` });
    noteSegs.push({ text: `${volIssue}${datePart}${pages ? `: ${pages}` : ''}.` });
    if (finalLink) {
      bibSegs.push({ text: ` ${finalLink}.` });
      noteSegs.push({ text: ` ${finalLink}.` });
    }
  } else if (input.sourceType === 'pdf') {
    if (titleTitle) {
      bibSegs.push({ text: titleTitle, italic: true });
      bibSegs.push({ text: '. ' });
      noteSegs.push({ text: titleTitle, italic: true });
      noteSegs.push({ text: ' ' });
    }
    const org = publisher || container;
    const bibPub = [org, cleanText(input.year)].filter(Boolean).join(', ');
    if (bibPub) bibSegs.push({ text: `${bibPub}.` });
    if (finalLink) bibSegs.push({ text: ` ${finalLink}.` });
    const noteParen = [org, cleanText(input.year)].filter(Boolean).join(', ');
    if (noteParen) noteSegs.push({ text: `(${noteParen})` });
    noteSegs.push({ text: pages ? `, ${pages}.` : '.' });
  } else {
    if (titleTitle) {
      bibSegs.push({ text: `\u201c${ensureEndsWithTerminalInQuotes(titleTitle)}\u201d ` });
      noteSegs.push({ text: `\u201c${ensureCommaInQuotesChicago(titleTitle)}\u201d ` });
    }
    const plat = container || 'YouTube';
    const meta = [channel ? `${channel}` : '', plat, 'video', dateStr].filter(Boolean).join(', ');
    bibSegs.push({ text: `${meta}.` });
    noteSegs.push({ text: `${meta}.` });
    if (finalLink) {
      bibSegs.push({ text: ` ${finalLink}.` });
      noteSegs.push({ text: ` ${finalLink}.` });
    }
  }

  const compactBib = compactSegments(bibSegs);
  const compactNote = compactSegments(noteSegs);
  const meta = buildInText('chicago_nb', authors, input.year, input.title, pages, input.sourceType);
  return {
    segments: compactBib,
    plainText: segmentsToPlainText(compactBib),
    html: segmentsToHtml(compactBib),
    markdown: segmentsToMarkdown(compactBib),
    inText: segmentsToPlainText(compactNote),
    narrativeInText: meta.shortNote || meta.inText,
    shortNote: meta.shortNote,
    sortKey: normalizeSortKey(bibAuthor || titleTitle || container),
  };
}

function formatChicagoAd(input: CitationInput): FormattedCitation {
  const authors = getValidAuthors(input.authors);
  const authorStr = formatAuthorListChicagoBib(authors);
  const titleTitle = toTitleCase(input.title, input.preserveTitleCase);
  const titleSent = toSentenceCase(input.title, input.preserveTitleCase);
  const container = toTitleCase(cleanText(input.containerTitle), input.preserveTitleCase);
  const publisher = cleanText(input.publisher);
  const city = cleanText(input.city);
  const channel = cleanText(input.channelName);
  const y = cleanText(input.year) || 'n.d.';
  const monthDay = [cleanText(input.month), cleanText(input.day)].filter(Boolean).join(' ');
  const accessStr = formatAccessDateChicago(input.accessDate);
  const { url: doiUrl } = normalizeDoiUrl(input.doi);
  const safeUrl = sanitizeCitationUrl(input.url);
  const finalLink = doiUrl || safeUrl;
  const vol = cleanText(input.volume);
  const issue = cleanText(input.issue);
  const pages = cleanText(input.pages).replace(/-/g, '\u2013');
  const ed = formatEditionOrdinal(input.edition);

  const segs: CitationSegment[] = [];
  if (authorStr) segs.push({ text: `${ensureEndsWithPeriod(authorStr)} ${y}. ` });
  else segs.push({ text: `${y}. ` });

  if (input.sourceType === 'website') {
    if (titleTitle)
      segs.push({ text: `\u201c${ensureEndsWithTerminalInQuotes(titleTitle)}\u201d ` });
    if (container) segs.push({ text: `${ensureEndsWithPeriod(container)} ` });
    if (monthDay) segs.push({ text: `${monthDay}, ${y}. ` });
    else if (accessStr) segs.push({ text: `Accessed ${accessStr}. ` });
    if (finalLink) segs.push({ text: `${finalLink}.` });
  } else if (input.sourceType === 'book') {
    if (titleTitle) {
      segs.push({ text: titleTitle, italic: true });
      segs.push({ text: '. ' });
    }
    if (ed) segs.push({ text: `${ed} ed. ` });
    const pubPlace = [city, publisher].filter(Boolean).join(': ');
    if (pubPlace) segs.push({ text: `${pubPlace}.` });
    if (finalLink) segs.push({ text: ` ${finalLink}.` });
  } else if (input.sourceType === 'journal') {
    if (titleTitle)
      segs.push({ text: `\u201c${ensureEndsWithTerminalInQuotes(titleTitle)}\u201d ` });
    if (container) segs.push({ text: container, italic: true });
    const volIssue = vol && issue ? ` ${vol} (${issue})` : vol ? ` ${vol}` : '';
    segs.push({ text: `${volIssue}${pages ? `: ${pages}` : ''}.` });
    if (finalLink) segs.push({ text: ` ${finalLink}.` });
  } else if (input.sourceType === 'pdf') {
    if (titleSent) {
      segs.push({ text: titleSent, italic: true });
      segs.push({ text: '. ' });
    }
    const org = publisher || container;
    if (org) segs.push({ text: `${ensureEndsWithPeriod(org)}` });
    if (finalLink) segs.push({ text: ` ${finalLink}.` });
  } else {
    if (titleTitle)
      segs.push({ text: `\u201c${ensureEndsWithTerminalInQuotes(titleTitle)}\u201d ` });
    const plat = container || 'YouTube';
    const meta = [channel, plat, 'video', monthDay].filter(Boolean).join(', ');
    segs.push({ text: `${meta}.` });
    if (finalLink) segs.push({ text: ` ${finalLink}.` });
  }

  const compact = compactSegments(segs);
  const meta = buildInText('chicago_ad', authors, input.year, input.title, pages, input.sourceType);
  return {
    segments: compact,
    plainText: segmentsToPlainText(compact),
    html: segmentsToHtml(compact),
    markdown: segmentsToMarkdown(compact),
    inText: meta.inText,
    narrativeInText: meta.narrative,
    sortKey: normalizeSortKey(authorStr || titleTitle || container),
  };
}

export function formatCitation(input: CitationInput, style: CitationStyle): FormattedCitation {
  switch (style) {
    case 'apa7':
      return formatApa7(input);
    case 'mla9':
      return formatMla9(input);
    case 'chicago_nb':
      return formatChicagoNb(input);
    case 'chicago_ad':
      return formatChicagoAd(input);
  }
}

export function sortBibliography(
  entries: CitationInput[],
  style: CitationStyle
): Array<{ input: CitationInput; formatted: FormattedCitation }> {
  return entries
    .map((input) => ({ input, formatted: formatCitation(input, style) }))
    .sort((a, b) => a.formatted.sortKey.localeCompare(b.formatted.sortKey));
}

function makeCiteKey(input: CitationInput, index: number): string {
  const valid = getValidAuthors(input.authors);
  const firstAuthor = valid[0] ? getSurnameOrOrg(valid[0]) : 'source';
  const slugAuthor = firstAuthor.toLowerCase().replace(/[^a-z0-9]/g, '') || 'source';
  const yr = cleanText(input.year).replace(/[^0-9]/g, '') || 'nd';
  const word =
    cleanText(input.title)
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .split(/\s+/)
      .find((w) => w.length > 2 && !MINOR_WORDS.has(w)) || `ref${index + 1}`;
  return `${slugAuthor}${yr}${word}`;
}

function escapeBibtex(value: string): string {
  return cleanText(value)
    .replace(/\\/g, '\\textbackslash{}')
    .replace(/([{}_%$&#])/g, '\\$1');
}

export function buildBibtex(entries: CitationInput[]): string {
  return entries
    .map((entry, idx) => {
      const typeMap: Record<SourceType, string> = {
        website: 'misc',
        book: 'book',
        journal: 'article',
        pdf: 'techreport',
        video: 'misc',
      };
      const key = makeCiteKey(entry, idx);
      const valid = getValidAuthors(entry.authors);
      const authorStr = valid
        .map((a) =>
          a.isOrganization
            ? `{${getOrgName(a)}}`
            : [cleanText(a.lastName), getFullFirstMiddle(a)].filter(Boolean).join(', ')
        )
        .join(' and ');
      const { doi, url: doiUrl } = normalizeDoiUrl(entry.doi);
      const safeUrl = sanitizeCitationUrl(entry.url);
      const fields: Array<[string, string]> = [];
      if (authorStr) fields.push(['author', authorStr]);
      if (cleanText(entry.title)) fields.push(['title', escapeBibtex(entry.title)]);
      if (entry.sourceType === 'journal' && cleanText(entry.containerTitle)) {
        fields.push(['journal', escapeBibtex(entry.containerTitle)]);
      } else if (entry.sourceType === 'website' && cleanText(entry.containerTitle)) {
        fields.push(['howpublished', escapeBibtex(entry.containerTitle)]);
      } else if (entry.sourceType === 'video') {
        fields.push(['howpublished', escapeBibtex(entry.containerTitle || 'YouTube')]);
      }
      if (cleanText(entry.publisher)) {
        const pubField = entry.sourceType === 'pdf' ? 'institution' : 'publisher';
        fields.push([pubField, escapeBibtex(entry.publisher)]);
      }
      if (cleanText(entry.year)) fields.push(['year', cleanText(entry.year)]);
      if (cleanText(entry.month)) fields.push(['month', escapeBibtex(entry.month)]);
      if (cleanText(entry.volume)) fields.push(['volume', escapeBibtex(entry.volume)]);
      if (cleanText(entry.issue)) fields.push(['number', escapeBibtex(entry.issue)]);
      if (cleanText(entry.pages))
        fields.push(['pages', cleanText(entry.pages).replace(/-/g, '--')]);
      if (cleanText(entry.edition)) fields.push(['edition', escapeBibtex(entry.edition)]);
      if (cleanText(entry.city)) fields.push(['address', escapeBibtex(entry.city)]);
      if (doi && /^10\./.test(doi)) fields.push(['doi', doi]);
      if (safeUrl || doiUrl) fields.push(['url', safeUrl || doiUrl]);

      const lines = fields.map(([k, v]) => `  ${k} = {${v}}`).join(',\n');
      return `@${typeMap[entry.sourceType]}{${key},\n${lines}\n}`;
    })
    .join('\n\n');
}

export function buildRis(entries: CitationInput[]): string {
  return entries
    .map((entry) => {
      const typeMap: Record<SourceType, string> = {
        website: 'ELEC',
        book: 'BOOK',
        journal: 'JOUR',
        pdf: 'RPRT',
        video: 'VIDEO',
      };
      const lines: string[] = [`TY  - ${typeMap[entry.sourceType]}`];
      const valid = getValidAuthors(entry.authors);
      for (const a of valid) {
        const au = a.isOrganization
          ? getOrgName(a)
          : [cleanText(a.lastName), getFullFirstMiddle(a)].filter(Boolean).join(', ');
        if (au) lines.push(`AU  - ${au}`);
      }
      if (cleanText(entry.title)) lines.push(`TI  - ${cleanText(entry.title)}`);
      if (cleanText(entry.containerTitle)) lines.push(`JO  - ${cleanText(entry.containerTitle)}`);
      if (cleanText(entry.publisher)) lines.push(`PB  - ${cleanText(entry.publisher)}`);
      if (cleanText(entry.city)) lines.push(`CY  - ${cleanText(entry.city)}`);
      if (cleanText(entry.year)) lines.push(`PY  - ${cleanText(entry.year)}`);
      if (cleanText(entry.volume)) lines.push(`VL  - ${cleanText(entry.volume)}`);
      if (cleanText(entry.issue)) lines.push(`IS  - ${cleanText(entry.issue)}`);
      const pg = cleanText(entry.pages).split(/[–-]/);
      if (pg[0]?.trim()) lines.push(`SP  - ${pg[0].trim()}`);
      if (pg[1]?.trim()) lines.push(`EP  - ${pg[1].trim()}`);
      const { doi, url: doiUrl } = normalizeDoiUrl(entry.doi);
      const safeUrl = sanitizeCitationUrl(entry.url);
      if (doi && /^10\./.test(doi)) lines.push(`DO  - ${doi}`);
      if (safeUrl || doiUrl) lines.push(`UR  - ${safeUrl || doiUrl}`);
      lines.push('ER  - ');
      return lines.join('\n');
    })
    .join('\n\n');
}

export const SAMPLE_CITATIONS: Record<SourceType, CitationInput> = {
  website: {
    id: 'ex-website',
    sourceType: 'website',
    authors: [
      { id: 'a1', firstName: 'Elena', middleName: '', lastName: 'Rostova', isOrganization: false },
    ],
    title: 'How solar microgrids strengthen rural energy resilience',
    containerTitle: 'Global Energy Review',
    publisher: '',
    year: '2026',
    month: 'March',
    day: '14',
    accessDate: '2026-12-26',
    volume: '',
    issue: '',
    pages: '',
    edition: '',
    city: '',
    doi: '',
    url: 'https://example.org/solar-microgrids-resilience',
    channelName: '',
    preserveTitleCase: false,
  },
  book: {
    id: 'ex-book',
    sourceType: 'book',
    authors: [
      {
        id: 'a1',
        firstName: 'Daniel',
        middleName: 'R.',
        lastName: 'Kahneman',
        isOrganization: false,
      },
    ],
    title: 'Thinking, Fast and Slow',
    containerTitle: '',
    publisher: 'Farrar, Straus and Giroux',
    year: '2011',
    month: '',
    day: '',
    accessDate: '',
    volume: '',
    issue: '',
    pages: '',
    edition: '1',
    city: 'New York',
    doi: '',
    url: '',
    channelName: '',
    preserveTitleCase: false,
  },
  journal: {
    id: 'ex-journal',
    sourceType: 'journal',
    authors: [
      { id: 'a1', firstName: 'Maya', middleName: 'S.', lastName: 'Patel', isOrganization: false },
      { id: 'a2', firstName: 'Lucas', middleName: '', lastName: 'Meyer', isOrganization: false },
    ],
    title: 'Long-term retention effects of spaced retrieval practice in university courses',
    containerTitle: 'Journal of Educational Psychology',
    publisher: '',
    year: '2025',
    month: '',
    day: '',
    accessDate: '',
    volume: '117',
    issue: '4',
    pages: '512-528',
    edition: '',
    city: '',
    doi: '10.1037/edu0000123',
    url: '',
    channelName: '',
    preserveTitleCase: false,
  },
  pdf: {
    id: 'ex-pdf',
    sourceType: 'pdf',
    authors: [
      {
        id: 'a1',
        firstName: '',
        middleName: '',
        lastName: 'World Health Organization',
        isOrganization: true,
      },
    ],
    title: 'Global digital health strategy 2020–2027',
    containerTitle: '',
    publisher: 'World Health Organization',
    year: '2024',
    month: '',
    day: '',
    accessDate: '2026-12-26',
    volume: '',
    issue: '',
    pages: '1-45',
    edition: '',
    city: '',
    doi: '',
    url: 'https://example.org/reports/digital-health.pdf',
    channelName: '',
    preserveTitleCase: false,
  },
  video: {
    id: 'ex-video',
    sourceType: 'video',
    authors: [
      {
        id: 'a1',
        firstName: 'Grant',
        middleName: '',
        lastName: 'Sanderson',
        isOrganization: false,
      },
    ],
    title: 'Essence of linear algebra: Vectors explained visually',
    containerTitle: 'YouTube',
    publisher: '',
    year: '2023',
    month: 'August',
    day: '5',
    accessDate: '',
    volume: '',
    issue: '',
    pages: '',
    edition: '',
    city: '',
    doi: '',
    url: 'https://www.youtube.com/watch?v=example123',
    channelName: '3Blue1Brown',
    preserveTitleCase: false,
  },
};
