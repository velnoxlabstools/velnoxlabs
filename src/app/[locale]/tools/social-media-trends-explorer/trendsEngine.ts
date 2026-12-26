export type TrendSectionId = 'instagram' | 'tiktok' | 'youtube' | 'hashtags' | 'topics' | 'ideas';

export type NicheCategory =
  | 'all'
  | 'entertainment'
  | 'music'
  | 'gaming'
  | 'tech'
  | 'beauty'
  | 'fitness'
  | 'education'
  | 'food';

export type TimePeriodId = 'now 1-d' | 'now 7-d' | 'today 1-m' | 'today 3-m' | 'today 12-m';

export type SourceKind = 'official_live' | 'google_trends' | 'rule_based';

export interface CountryOption {
  code: string; // ISO-2 or 'GLOBAL'
  nameKey: string;
  flag: string;
  googleTrendsSupported: boolean;
  youtubeChartsSupported: boolean;
  tiktokCreativeCenterRegional: boolean;
  limitationKey?: string;
}

export interface OfficialResource {
  id: string;
  platform: Exclude<TrendSectionId, 'ideas'>;
  titleKey: string;
  descKey: string;
  sourceKind: SourceKind;
  requiresAppOrLogin?: boolean;
  buildUrl: (ctx: UrlContext) => string;
}

export interface UrlContext {
  topic: string;
  countryCode: string;
  timePeriod: TimePeriodId;
  category: NicheCategory;
}

export interface GeneratedIdeas {
  seedTopic: string;
  titles: string[];
  reels: string[];
  shorts: string[];
  captions: string[];
  hooks: string[];
  hashtags: string[];
}

export const CURATED_SOURCE_DATE = '2026-12-26';

// International target markets (India intentionally excluded from default country list)
export const COUNTRY_OPTIONS: CountryOption[] = [
  {
    code: 'US',
    nameKey: 'country_US',
    flag: '🇺🇸',
    googleTrendsSupported: true,
    youtubeChartsSupported: true,
    tiktokCreativeCenterRegional: true,
  },
  {
    code: 'GB',
    nameKey: 'country_GB',
    flag: '🇬🇧',
    googleTrendsSupported: true,
    youtubeChartsSupported: true,
    tiktokCreativeCenterRegional: true,
  },
  {
    code: 'CA',
    nameKey: 'country_CA',
    flag: '🇨🇦',
    googleTrendsSupported: true,
    youtubeChartsSupported: true,
    tiktokCreativeCenterRegional: true,
  },
  {
    code: 'AU',
    nameKey: 'country_AU',
    flag: '🇦🇺',
    googleTrendsSupported: true,
    youtubeChartsSupported: true,
    tiktokCreativeCenterRegional: true,
  },
  {
    code: 'DE',
    nameKey: 'country_DE',
    flag: '🇩🇪',
    googleTrendsSupported: true,
    youtubeChartsSupported: true,
    tiktokCreativeCenterRegional: true,
  },
  {
    code: 'FR',
    nameKey: 'country_FR',
    flag: '🇫🇷',
    googleTrendsSupported: true,
    youtubeChartsSupported: true,
    tiktokCreativeCenterRegional: true,
  },
  {
    code: 'ES',
    nameKey: 'country_ES',
    flag: '🇪🇸',
    googleTrendsSupported: true,
    youtubeChartsSupported: true,
    tiktokCreativeCenterRegional: true,
  },
  {
    code: 'IT',
    nameKey: 'country_IT',
    flag: '🇮🇹',
    googleTrendsSupported: true,
    youtubeChartsSupported: true,
    tiktokCreativeCenterRegional: true,
  },
  {
    code: 'BR',
    nameKey: 'country_BR',
    flag: '🇧🇷',
    googleTrendsSupported: true,
    youtubeChartsSupported: true,
    tiktokCreativeCenterRegional: true,
  },
  {
    code: 'PT',
    nameKey: 'country_PT',
    flag: '🇵🇹',
    googleTrendsSupported: true,
    youtubeChartsSupported: true,
    tiktokCreativeCenterRegional: false,
    limitationKey: 'limit_tiktok_small_market',
  },
  {
    code: 'JP',
    nameKey: 'country_JP',
    flag: '🇯🇵',
    googleTrendsSupported: true,
    youtubeChartsSupported: true,
    tiktokCreativeCenterRegional: true,
  },
  {
    code: 'KR',
    nameKey: 'country_KR',
    flag: '🇰🇷',
    googleTrendsSupported: true,
    youtubeChartsSupported: true,
    tiktokCreativeCenterRegional: true,
  },
  {
    code: 'MX',
    nameKey: 'country_MX',
    flag: '🇲🇽',
    googleTrendsSupported: true,
    youtubeChartsSupported: true,
    tiktokCreativeCenterRegional: true,
  },
  {
    code: 'NL',
    nameKey: 'country_NL',
    flag: '🇳🇱',
    googleTrendsSupported: true,
    youtubeChartsSupported: true,
    tiktokCreativeCenterRegional: true,
  },
  {
    code: 'SE',
    nameKey: 'country_SE',
    flag: '🇸🇪',
    googleTrendsSupported: true,
    youtubeChartsSupported: true,
    tiktokCreativeCenterRegional: false,
    limitationKey: 'limit_tiktok_small_market',
  },
  {
    code: 'SG',
    nameKey: 'country_SG',
    flag: '🇸🇬',
    googleTrendsSupported: true,
    youtubeChartsSupported: true,
    tiktokCreativeCenterRegional: true,
  },
  {
    code: 'AE',
    nameKey: 'country_AE',
    flag: '🇦🇪',
    googleTrendsSupported: true,
    youtubeChartsSupported: true,
    tiktokCreativeCenterRegional: true,
  },
  {
    code: 'GLOBAL',
    nameKey: 'country_GLOBAL',
    flag: '🌐',
    googleTrendsSupported: true,
    youtubeChartsSupported: true,
    tiktokCreativeCenterRegional: true,
  },
];

export const NICHE_CATEGORIES: NicheCategory[] = [
  'all',
  'entertainment',
  'music',
  'gaming',
  'tech',
  'beauty',
  'fitness',
  'education',
  'food',
];

export const TIME_PERIODS: { id: TimePeriodId; labelKey: string }[] = [
  { id: 'now 1-d', labelKey: 'period_1d' },
  { id: 'now 7-d', labelKey: 'period_7d' },
  { id: 'today 1-m', labelKey: 'period_30d' },
  { id: 'today 3-m', labelKey: 'period_90d' },
  { id: 'today 12-m', labelKey: 'period_12m' },
];

export const SECTION_IDS: TrendSectionId[] = [
  'instagram',
  'tiktok',
  'youtube',
  'hashtags',
  'topics',
  'ideas',
];

const CATEGORY_SEED_WORDS: Record<NicheCategory, string> = {
  all: 'content creator',
  entertainment: 'movie review',
  music: 'new music',
  gaming: 'gaming highlights',
  tech: 'AI tools',
  beauty: 'skincare routine',
  fitness: 'home workout',
  education: 'study tips',
  food: 'quick recipe',
};

export function sanitizeHashtagToken(raw: string): string {
  // Keep letters (including Unicode letters/digits) and remove spaces/punctuation
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '');
}

/**
 * Builds an official Google Trends Explore URL with explicit property filtering
 * ('youtube' for YouTube Search, 'web' for general Web Search, 'news' for Google News).
 */
export function buildGoogleTrendsExploreUrl(
  ctx: UrlContext,
  prop: 'web' | 'youtube' | 'news'
): string {
  const params = new URLSearchParams();
  const term =
    ctx.topic.trim() || (ctx.category !== 'all' ? CATEGORY_SEED_WORDS[ctx.category] : '');
  if (term) params.set('q', term);
  if (prop !== 'web') params.set('gprop', prop);
  if (ctx.countryCode && ctx.countryCode !== 'GLOBAL') params.set('geo', ctx.countryCode);
  params.set('date', ctx.timePeriod);
  return `https://trends.google.com/trends/explore?${params.toString()}`;
}

export function buildGoogleTrendingNowUrl(countryCode: string): string {
  if (!countryCode || countryCode === 'GLOBAL') {
    return 'https://trends.google.com/trending';
  }
  return `https://trends.google.com/trending?geo=${encodeURIComponent(countryCode)}`;
}

export function buildYouTubeSearchUrl(ctx: UrlContext): string {
  const q = ctx.topic.trim() || CATEGORY_SEED_WORDS[ctx.category] || 'trending';
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
}

export function buildInstagramTagUrl(ctx: UrlContext): string {
  const slug = sanitizeHashtagToken(ctx.topic || CATEGORY_SEED_WORDS[ctx.category]);
  if (!slug) return 'https://www.instagram.com/creators/';
  return `https://www.instagram.com/explore/tags/${encodeURIComponent(slug)}/`;
}

export const OFFICIAL_RESOURCES: OfficialResource[] = [
  // Instagram (honest app/login disclosures)
  {
    id: 'ig_creators',
    platform: 'instagram',
    titleKey: 'res_ig_creators_title',
    descKey: 'res_ig_creators_desc',
    sourceKind: 'official_live',
    requiresAppOrLogin: true,
    buildUrl: () => 'https://www.instagram.com/creators/',
  },
  {
    id: 'ig_hashtag_explore',
    platform: 'instagram',
    titleKey: 'res_ig_hashtag_title',
    descKey: 'res_ig_hashtag_desc',
    sourceKind: 'official_live',
    requiresAppOrLogin: true,
    buildUrl: (ctx) => buildInstagramTagUrl(ctx),
  },
  {
    id: 'ig_meta_help',
    platform: 'instagram',
    titleKey: 'res_ig_meta_title',
    descKey: 'res_ig_meta_desc',
    sourceKind: 'official_live',
    requiresAppOrLogin: false,
    buildUrl: () => 'https://www.facebook.com/business/help',
  },
  {
    id: 'ig_google_trends',
    platform: 'instagram',
    titleKey: 'res_ig_trends_title',
    descKey: 'res_ig_trends_desc',
    sourceKind: 'google_trends',
    buildUrl: (ctx) => buildGoogleTrendsExploreUrl(ctx, 'web'),
  },

  // TikTok Creative Center (official hub — zero scraping)
  {
    id: 'tt_creative_center',
    platform: 'tiktok',
    titleKey: 'res_tt_hub_title',
    descKey: 'res_tt_hub_desc',
    sourceKind: 'official_live',
    requiresAppOrLogin: true,
    buildUrl: () => 'https://ads.tiktok.com/business/creativecenter/',
  },
  {
    id: 'tt_trends_web',
    platform: 'tiktok',
    titleKey: 'res_tt_trends_title',
    descKey: 'res_tt_trends_desc',
    sourceKind: 'google_trends',
    buildUrl: (ctx) => {
      const base = ctx.topic.trim() || CATEGORY_SEED_WORDS[ctx.category];
      return buildGoogleTrendsExploreUrl({ ...ctx, topic: `${base} tiktok` }, 'web');
    },
  },
  {
    id: 'tt_discover',
    platform: 'tiktok',
    titleKey: 'res_tt_discover_title',
    descKey: 'res_tt_discover_desc',
    sourceKind: 'official_live',
    requiresAppOrLogin: false,
    buildUrl: (ctx) => {
      const q = ctx.topic.trim() || CATEGORY_SEED_WORDS[ctx.category];
      return `https://www.tiktok.com/search?q=${encodeURIComponent(q)}`;
    },
  },

  // YouTube Trends (YouTube Search gprop=youtube clearly separated from Web Search!)
  {
    id: 'yt_charts',
    platform: 'youtube',
    titleKey: 'res_yt_charts_title',
    descKey: 'res_yt_charts_desc',
    sourceKind: 'official_live',
    buildUrl: () => 'https://charts.youtube.com/',
  },
  {
    id: 'yt_trending_feed',
    platform: 'youtube',
    titleKey: 'res_yt_trending_title',
    descKey: 'res_yt_trending_desc',
    sourceKind: 'official_live',
    buildUrl: () => 'https://www.youtube.com/feed/trending',
  },
  {
    id: 'yt_gaming',
    platform: 'youtube',
    titleKey: 'res_yt_gaming_title',
    descKey: 'res_yt_gaming_desc',
    sourceKind: 'official_live',
    buildUrl: () => 'https://www.youtube.com/gaming',
  },
  {
    id: 'yt_google_trends',
    platform: 'youtube',
    titleKey: 'res_yt_gtrends_title',
    descKey: 'res_yt_gtrends_desc',
    sourceKind: 'google_trends',
    buildUrl: (ctx) => buildGoogleTrendsExploreUrl(ctx, 'youtube'),
  },
  {
    id: 'yt_topic_search',
    platform: 'youtube',
    titleKey: 'res_yt_search_title',
    descKey: 'res_yt_search_desc',
    sourceKind: 'official_live',
    buildUrl: (ctx) => buildYouTubeSearchUrl(ctx),
  },

  // Hashtags Research Resources
  {
    id: 'ht_tiktok_cc',
    platform: 'hashtags',
    titleKey: 'res_ht_tiktok_title',
    descKey: 'res_ht_tiktok_desc',
    sourceKind: 'official_live',
    requiresAppOrLogin: true,
    buildUrl: () => 'https://ads.tiktok.com/business/creativecenter/',
  },
  {
    id: 'ht_ig_tag',
    platform: 'hashtags',
    titleKey: 'res_ht_ig_title',
    descKey: 'res_ht_ig_desc',
    sourceKind: 'official_live',
    requiresAppOrLogin: true,
    buildUrl: (ctx) => buildInstagramTagUrl(ctx),
  },
  {
    id: 'ht_yt_search',
    platform: 'hashtags',
    titleKey: 'res_ht_yt_title',
    descKey: 'res_ht_yt_desc',
    sourceKind: 'official_live',
    buildUrl: (ctx) => {
      const slug = sanitizeHashtagToken(ctx.topic || CATEGORY_SEED_WORDS[ctx.category]);
      return `https://www.youtube.com/hashtag/${encodeURIComponent(slug || 'shorts')}`;
    },
  },

  // Trending Topics (Google Trends Web Search vs News Search vs YouTube Search clearly separated!)
  {
    id: 'tp_trending_now',
    platform: 'topics',
    titleKey: 'res_tp_now_title',
    descKey: 'res_tp_now_desc',
    sourceKind: 'google_trends',
    buildUrl: (ctx) => buildGoogleTrendingNowUrl(ctx.countryCode),
  },
  {
    id: 'tp_web_explore',
    platform: 'topics',
    titleKey: 'res_tp_web_title',
    descKey: 'res_tp_web_desc',
    sourceKind: 'google_trends',
    buildUrl: (ctx) => buildGoogleTrendsExploreUrl(ctx, 'web'),
  },
  {
    id: 'tp_news_explore',
    platform: 'topics',
    titleKey: 'res_tp_news_title',
    descKey: 'res_tp_news_desc',
    sourceKind: 'google_trends',
    buildUrl: (ctx) => buildGoogleTrendsExploreUrl(ctx, 'news'),
  },
  {
    id: 'tp_yt_explore',
    platform: 'topics',
    titleKey: 'res_tp_yt_title',
    descKey: 'res_tp_yt_desc',
    sourceKind: 'google_trends',
    buildUrl: (ctx) => buildGoogleTrendsExploreUrl(ctx, 'youtube'),
  },
];

const NICHE_TAGS: Record<NicheCategory, string[]> = {
  all: ['creator', 'tips', 'daily', 'guide'],
  entertainment: ['entertainment', 'review', 'breakdown', 'popculture'],
  music: ['newmusic', 'playlist', 'soundcheck', 'musicdiscovery'],
  gaming: ['gaming', 'gameplay', 'clips', 'gamer'],
  tech: ['tech', 'gadgets', 'workflow', 'software'],
  beauty: ['skincare', 'style', 'beauty', 'routine'],
  fitness: ['fitness', 'workout', 'wellness', 'training'],
  education: ['learn', 'tutorial', 'howto', 'study'],
  food: ['recipe', 'foodie', 'cooking', 'travel'],
};

/**
 * Deterministic, browser-local, AI-free rule-based content idea generator.
 * Never claims ideas or hashtags are verified live trends.
 */
export function generateRuleBasedIdeas(
  rawTopic: string,
  category: NicheCategory,
  countryCode: string
): GeneratedIdeas {
  const cleanTopic = rawTopic.trim() || CATEGORY_SEED_WORDS[category];
  const topicTag = sanitizeHashtagToken(cleanTopic) || 'topic';
  const regionTag = countryCode && countryCode !== 'GLOBAL' ? countryCode.toLowerCase() : 'global';
  const nicheTags = NICHE_TAGS[category];

  const titles = [
    `5 Practical ${cleanTopic} Tips Beginners Miss`,
    `${cleanTopic}: What Works vs What Wastes Time`,
    `My Honest ${cleanTopic} Setup & Checklist`,
    `Before You Try ${cleanTopic}, Watch This First`,
    `Simple ${cleanTopic} Guide Step by Step`,
  ];

  const reels = [
    `3-second visual hook + quick ${cleanTopic} before-and-after reveal`,
    `POV: Fixing the #1 ${cleanTopic} mistake in under 20 seconds`,
    `Fast 3-step ${cleanTopic} checklist with on-screen bold labels`,
    `Behind the scenes: How I actually plan a ${cleanTopic} post`,
  ];

  const shorts = [
    `60-second ${cleanTopic} breakdown: Problem -> Fix -> Result`,
    `Testing 1 popular ${cleanTopic} idea so you do not have to`,
    `Quick myth-busting Short about ${cleanTopic}`,
    `Tool or habit stack for better ${cleanTopic} results`,
  ];

  const captions = [
    `Keeping ${cleanTopic} simple works better than overthinking it. Which step helps you most?`,
    `Saved you some trial and error on ${cleanTopic}. Bookmark this checklist for later.`,
    `Quick breakdown on ${cleanTopic} — drop your favorite tip in the comments.`,
    `If you are starting with ${cleanTopic} this week, try step 1 first and build from there.`,
  ];

  const hooks = [
    `"Stop making this common ${cleanTopic} mistake..."`,
    `"Nobody explains this part of ${cleanTopic} clearly:"`,
    `"Here is a simpler way to approach ${cleanTopic}:"`,
    `"I tested this ${cleanTopic} habit for a week — here is what happened:"`,
    `"Save this 15-second ${cleanTopic} reminder for later."`,
  ];

  const rawTags = [
    topicTag,
    `${topicTag}tips`,
    `${topicTag}guide`,
    `${topicTag}ideas`,
    ...nicheTags,
    'contentideas',
    'reels',
    'youtubeshorts',
    `${regionTag}creators`,
  ];

  const hashtags = [...new Set(rawTags.filter((t) => t.length >= 2))]
    .slice(0, 12)
    .map((t) => `#${t}`);

  return {
    seedTopic: cleanTopic,
    titles,
    reels,
    shorts,
    captions,
    hooks,
    hashtags,
  };
}
