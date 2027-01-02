import type { AbstractIntlMessages } from 'next-intl';
import { hasLocale } from 'next-intl';
import { TOOL_NEXT_STEPS } from '@/features/tools/data/toolClusters';
import { routing } from './routing';

type MessageObject = AbstractIntlMessages;

const localeMessagesCache = new Map<string, Promise<MessageObject>>();

const SHELL_NAMESPACES = ['Header', 'Common', 'Footer'] as const;

const TOOL_COMMON_NAMESPACES = [
  'Common',
  'ToolCommon',
  'ToolSeoDefaults',
  'ToolInfo',
  'ToolFaq',
] as const;

/**
 * Exact mapping from tool route slug to its ToolUI namespace key.
 * Keeps every tool page's client payload scoped to only its own translations
 * (~5-18 KB instead of ~1.1 MB for the entire catalog).
 */
const TOOL_UI_KEYS: Readonly<Record<string, string>> = {
  '401k-retirement-calculator': 'retirement401kCalculator',
  'age-calculator': 'ageCalculator',
  'attendance-calculator': 'attendanceCalculator',
  'barcode-generator': 'barcodeGenerator',
  'base64-encoder': 'base64Encoder',
  'block-puzzle-unlimited': 'blockPuzzleUnlimited',
  'bmi-calculator': 'bmiCalculator',
  'body-fat-percentage-calculator': 'bodyFatCalculator',
  'brain-games-online': 'brainGamesOnline',
  'break-even-point-calculator': 'breakEvenPoint',
  'case-converter': 'caseConverter',
  'cash-flow-forecast-calculator': 'cashFlowForecast',
  'checksum-calculator': 'checksumCalculator',
  'citation-generator': 'citationGenerator',
  'color-converter': 'colorConverter',
  'compare-pdf-online': 'comparePdfOnline',
  'compound-interest-calculator': 'compoundInterestCalculator',
  'compress-pdf-online': 'compressPdfOnline',
  'connections-unlimited-game': 'connectionsUnlimitedGame',
  'country-population-game': 'countryPopulationGame',
  'cps-test-online': 'cpsTestOnline',
  'credit-card-payoff-calculator': 'creditCardPayoff',
  'cron-expression-generator': 'cronExpressionGenerator',
  'crop-resize-pdf-online': 'cropResizePdfOnline',
  'csp-header-builder-and-validator': 'cspHeaderBuilder',
  'csv-to-json': 'csvToJson',
  'curl-to-fetch-and-axios-converter': 'curlToFetch',
  'curl-to-python-requests-converter': 'curlToPython',
  'daily-estimation-quiz': 'dailyEstimationQuiz',
  'dead-pixel-test': 'deadPixelTest',
  'delete-extract-pdf-pages': 'deleteExtractPdfPages',
  'discount-calculator': 'discountCalculator',
  'draw-perfect-circle-game': 'drawPerfectCircleGame',
  'ecommerce-profit-calculator': 'ecommerceProfit',
  'emoji-copy': 'emojiCopy',
  'excel-to-pdf-converter': 'excelToPdfConverter',
  'fancy-text-generator': 'fancyTextGenerator',
  'fence-installation-cost-calculator': 'fenceCost',
  'fix-my-speaker': 'fixMySpeaker',
  'flatten-pdf-online': 'flattenPdfOnline',
  'geo-distance-game': 'geoDistanceGame',
  'gif-frame-extractor': 'gifFrameExtractor',
  'gpa-calculator': 'gpaCalculator',
  'grade-calculator': 'gradeCalculator',
  'grams-to-cups-converter': 'gramsToCups',
  'gta-6-name-generator': 'gta6NameGenerator',
  'gta-heist-payout-calculator': 'gtaHeistCalculator',
  'gta-photo-maker': 'gtaPhotoMaker',
  'hash-generator': 'hashGenerator',
  'heic-to-jpg-png-converter': 'heicToJpgPngConverter',
  'higher-or-lower-world-game': 'higherOrLowerGame',
  'history-timeline-guessr': 'historyTimelineGuessr',
  'hmac-generator': 'hmacGenerator',
  'html-encoder-decoder': 'htmlEncoderDecoder',
  'http-header-inspector-parser': 'httpHeaderInspector',
  'image-compressor': 'imageCompressor',
  'image-cropper': 'imageCropper',
  'image-format-converter': 'imageFormatConverter',
  'image-metadata-viewer-exif-remover': 'imageMetadataViewerExifRemover',
  'image-resizer': 'imageResizer',
  'image-to-pdf': 'imageToPdf',
  'inventory-reorder-point-calculator': 'inventoryRop',
  'invoice-generator': 'invoiceGenerator',
  'json-formatter': 'jsonFormatter',
  'json-to-go-struct-generator': 'jsonToGoStruct',
  'json-to-pydantic-&-python-dataclass-generator': 'jsonToPydantic',
  'json-to-typescript-interface-generator': 'jsonToTypescript',
  'json-to-zod-schema-generator': 'jsonToZod',
  'json-yaml-converter': 'jsonYamlConverter',
  'jwt-decoder-&-inspector': 'jwtDecoder',
  'keyboard-tester-online': 'keyboardTesterOnline',
  'loan-emi-calculator': 'loanEmiCalculator',
  'lorem-ipsum': 'loremIpsum',
  'markdown-to-html-live-converter': 'markdownToHtml',
  'mic-test-online': 'micTestOnline',
  'mime-type-lookup-and-extension-finder': 'mimeTypeLookup',
  'minesweeper-online': 'minesweeperOnline',
  'monthly-budget-planner': 'monthlyBudget',
  'name-combiner': 'nameCombiner',
  'nanoid-generator': 'nanoidGenerator',
  'ocr-pdf-to-searchable-pdf': 'ocrPdfToSearchablePdf',
  'overtime-pay-tax-calculator': 'overtimePayTax',
  'pdf-editor-sign-fill': 'pdfEditorSignFill',
  'pdf-merge-split-organizer': 'pdfMergeSplitOrganizer',
  'pdf-metadata-editor': 'pdfMetadataEditor',
  'pdf-scan-cleaner': 'pdfScanCleaner',
  'pdf-to-excel-converter': 'pdfToExcelConverter',
  'pdf-to-image-online': 'pdfToImageOnline',
  'pdf-to-powerpoint-converter': 'pdfToPowerpointConverter',
  'pdf-to-text-extractor': 'pdfToTextExtractor',
  'pdf-to-word-converter': 'pdfToWordConverter',
  'pdf-watermark-page-numbers': 'pdfWatermarkPageNumbers',
  'percentage-calculator': 'percentageCalculator',
  'pomodoro-study-timer': 'pomodoroStudyTimer',
  'powerpoint-to-pdf-converter': 'powerpointToPdfConverter',
  'price-per-use-calculator': 'pricePerUse',
  'profit-margin-markup-calculator': 'profitMarginMarkup',
  'protect-pdf-with-password': 'protectPdfWithPassword',
  'protein-macro-calculator': 'proteinMacroCalculator',
  'purchase-order-generator': 'purchaseOrderGenerator',
  'qr-code-generator': 'qrCodeGenerator',
  'quotation-estimate-generator': 'quotationEstimate',
  'random-number-generator': 'randomNumberGenerator',
  'reaction-time-test': 'reactionTimeTest',
  'redact-pdf-online': 'redactPdfOnline',
  'regex-tester': 'regexTester',
  'remove-pdf-metadata': 'removePdfMetadata',
  'repair-pdf': 'repairPdf',
  'roas-calculator': 'roasCalc',
  'running-pace-calculator': 'runningPaceCalculator',
  'salary-to-hourly-calculator': 'salaryToHourlyCalculator',
  'secure-password-generator': 'securePasswordGenerator',
  'shoe-clothing-size-converter': 'shoeClothingSize',
  'size-it-up-game': 'sizeItUpGame',
  'sleep-cycle-calculator': 'sleepCycleCalculator',
  'slug-generator': 'slugGenerator',
  'social-media-trends-explorer': 'socialMediaTrendsExplorer',
  'speech-reading-time-calculator': 'speechReadingTime',
  'speed-time-guessr': 'speedTimeGuessr',
  'study-timetable-planner': 'studyTimetablePlanner',
  'subscription-cost-calculator': 'subscriptionCost',
  'svg-to-png-jpg-converter': 'svgToPngJpgConverter',
  'systemd-service-file-generator': 'systemdServiceGenerator',
  'tdee-bmr-calculator': 'tdeeBmrCalculator',
  'text-diff-checker': 'textDiffChecker',
  'time-zone-meeting-planner': 'timeZoneMeetingPlanner',
  'tip-calculator': 'tipCalculator',
  'typing-speed-test': 'typingSpeedTest',
  'ulid-generator-and-parser': 'ulidGenerator',
  'unit-converter': 'unitConverter',
  'unit-price-comparison-calculator': 'unitPriceComparison',
  'unix-timestamp-converter': 'unixTimestampConverter',
  'unlock-pdf-with-password': 'unlockPdfWithPassword',
  'url-encoder-decoder': 'urlEncoderDecoder',
  'url-parser-and-query-string-extractor': 'urlParser',
  'us-mortgage-calculator': 'usMortgageCalculator',
  'us-state-sales-tax-calculator': 'usSalesTax',
  'user-agent-parser': 'userAgentParser',
  'uuid-generator': 'uuidGenerator',
  'waist-to-height-ratio-calculator': 'waistToHeightCalculator',
  'water-intake-calculator': 'waterIntakeCalculator',
  'watermelon-merge-game': 'watermelonMergeGame',
  'webcam-test-online': 'webcamTestOnline',
  'webp-to-jpg-png-converter': 'webpToJpgPngConverter',
  'weekly-1k-game': 'weekly1kGame',
  'weigh-it-up-game': 'weighItUpGame',
  'word-counter': 'wordCounter',
  'word-to-pdf-converter': 'wordToPdfConverter',
  'wordle-unlimited-game': 'wordleUnlimitedGame',
};

/**
 * Tools that read Tools.<other-slug> entries in addition to their own slug.
 */
const EXTRA_TOOLS_KEYS: Readonly<Record<string, readonly string[]>> = {
  'age-calculator': [
    'bmi-calculator',
    'percentage-calculator',
    'discount-calculator',
    'loan-emi-calculator',
  ],
};

function isMessageObject(value: unknown): value is MessageObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getObjectNamespace(messages: MessageObject, key: string): MessageObject | undefined {
  const value = messages[key];
  return isMessageObject(value) ? value : undefined;
}

export async function loadLocaleMessages(rawLocale: string): Promise<MessageObject> {
  const locale = hasLocale(routing.locales, rawLocale) ? rawLocale : routing.defaultLocale;
  const cached = localeMessagesCache.get(locale);
  if (cached) return cached;

  const promise = (async () => {
    const mainMod = (await import(`../../messages/${locale}.json`)).default as MessageObject;

    let toolMod: MessageObject = {};
    try {
      toolMod = (await import(`../../messages/tools/${locale}.json`)).default as MessageObject;
    } catch {
      // Optional tools bundle missing for locale
    }

    const mainTools = getObjectNamespace(mainMod, 'Tools') ?? {};
    const extraTools = getObjectNamespace(toolMod, 'Tools') ?? {};
    const mainToolUI = getObjectNamespace(mainMod, 'ToolUI') ?? {};
    const extraToolUI = getObjectNamespace(toolMod, 'ToolUI') ?? {};

    return {
      ...mainMod,
      ...toolMod,
      Tools: {
        ...mainTools,
        ...extraTools,
      },
      ToolUI: {
        ...mainToolUI,
        ...extraToolUI,
      },
    };
  })();

  localeMessagesCache.set(locale, promise);
  return promise;
}

export async function getShellMessages(locale: string): Promise<MessageObject> {
  const full = await loadLocaleMessages(locale);
  const picked: MessageObject = {};
  for (const ns of SHELL_NAMESPACES) {
    if (ns in full && full[ns] !== undefined) {
      picked[ns] = full[ns];
    }
  }
  return picked;
}

export async function getScopedToolMessages(locale: string, slug: string): Promise<MessageObject> {
  const full = await loadLocaleMessages(locale);
  const picked: MessageObject = {};

  for (const ns of TOOL_COMMON_NAMESPACES) {
    if (ns in full && full[ns] !== undefined) {
      picked[ns] = full[ns];
    }
  }

  const allTools = getObjectNamespace(full, 'Tools');
  if (allTools) {
    const scopedTools: MessageObject = {};
    const neededSlugs = new Set([
      slug,
      ...(EXTRA_TOOLS_KEYS[slug] ?? []),
      ...(TOOL_NEXT_STEPS[slug] ?? []),
    ]);
    for (const key of neededSlugs) {
      if (key in allTools && allTools[key] !== undefined) {
        scopedTools[key] = allTools[key];
      }
    }
    picked.Tools = scopedTools;
  }

  const uiKey = TOOL_UI_KEYS[slug];
  const allToolUI = getObjectNamespace(full, 'ToolUI');
  if (uiKey && allToolUI && uiKey in allToolUI && allToolUI[uiKey] !== undefined) {
    picked.ToolUI = {
      [uiKey]: allToolUI[uiKey],
    };
  }

  return picked;
}
