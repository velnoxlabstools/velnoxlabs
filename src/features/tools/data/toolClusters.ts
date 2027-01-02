/**
 * Curated contextual "Next Step" clusters for high-retention internal linking.
 * Each tool links to 3-4 closely related workflow tools (no full-catalog bloat).
 * Imported by both <NextStepTools /> and src/i18n/tool-messages.ts so scoped
 * translations stay strictly minimal.
 */
export const TOOL_NEXT_STEPS: Readonly<Record<string, readonly string[]>> = {
  // Education cluster
  'grade-calculator': [
    'gpa-calculator',
    'attendance-calculator',
    'study-timetable-planner',
    'citation-generator',
  ],
  'gpa-calculator': [
    'grade-calculator',
    'attendance-calculator',
    'study-timetable-planner',
    'citation-generator',
  ],
  'attendance-calculator': [
    'grade-calculator',
    'gpa-calculator',
    'study-timetable-planner',
    'citation-generator',
  ],
  'study-timetable-planner': [
    'pomodoro-study-timer',
    'speech-reading-time-calculator',
    'grade-calculator',
    'gpa-calculator',
  ],
  'pomodoro-study-timer': [
    'study-timetable-planner',
    'speech-reading-time-calculator',
    'grade-calculator',
    'attendance-calculator',
  ],
  'speech-reading-time-calculator': [
    'word-counter',
    'pomodoro-study-timer',
    'study-timetable-planner',
    'citation-generator',
  ],
  'citation-generator': [
    'grade-calculator',
    'gpa-calculator',
    'study-timetable-planner',
    'attendance-calculator',
  ],

  // Health cluster
  'bmi-calculator': [
    'tdee-bmr-calculator',
    'protein-macro-calculator',
    'waist-to-height-ratio-calculator',
    'water-intake-calculator',
  ],
  'tdee-bmr-calculator': [
    'protein-macro-calculator',
    'bmi-calculator',
    'waist-to-height-ratio-calculator',
    'water-intake-calculator',
  ],
  'protein-macro-calculator': [
    'tdee-bmr-calculator',
    'bmi-calculator',
    'water-intake-calculator',
    'waist-to-height-ratio-calculator',
  ],
  'waist-to-height-ratio-calculator': [
    'bmi-calculator',
    'tdee-bmr-calculator',
    'protein-macro-calculator',
    'water-intake-calculator',
  ],
  'water-intake-calculator': [
    'tdee-bmr-calculator',
    'protein-macro-calculator',
    'bmi-calculator',
    'waist-to-height-ratio-calculator',
  ],
  'body-fat-percentage-calculator': [
    'waist-to-height-ratio-calculator',
    'bmi-calculator',
    'tdee-bmr-calculator',
    'protein-macro-calculator',
  ],

  // Games cluster
  'watermelon-merge-game': [
    'block-puzzle-unlimited',
    'cps-test-online',
    'reaction-time-test',
    'weigh-it-up-game',
  ],
  'cps-test-online': [
    'reaction-time-test',
    'watermelon-merge-game',
    'block-puzzle-unlimited',
    'weekly-1k-game',
  ],
  'weigh-it-up-game': [
    'weekly-1k-game',
    'watermelon-merge-game',
    'block-puzzle-unlimited',
    'reaction-time-test',
  ],
  'weekly-1k-game': [
    'weigh-it-up-game',
    'block-puzzle-unlimited',
    'cps-test-online',
    'reaction-time-test',
  ],
  'block-puzzle-unlimited': [
    'watermelon-merge-game',
    'weigh-it-up-game',
    'weekly-1k-game',
    'cps-test-online',
  ],
  'reaction-time-test': [
    'cps-test-online',
    'watermelon-merge-game',
    'block-puzzle-unlimited',
    'weekly-1k-game',
  ],

  // Business cluster
  'profit-margin-markup-calculator': [
    'break-even-point-calculator',
    'ecommerce-profit-calculator',
    'roas-calculator',
    'quotation-estimate-generator',
  ],
  'break-even-point-calculator': [
    'profit-margin-markup-calculator',
    'cash-flow-forecast-calculator',
    'roas-calculator',
    'ecommerce-profit-calculator',
  ],
  'ecommerce-profit-calculator': [
    'profit-margin-markup-calculator',
    'roas-calculator',
    'break-even-point-calculator',
    'inventory-reorder-point-calculator',
  ],
  'roas-calculator': [
    'ecommerce-profit-calculator',
    'profit-margin-markup-calculator',
    'break-even-point-calculator',
    'cash-flow-forecast-calculator',
  ],
  'cash-flow-forecast-calculator': [
    'break-even-point-calculator',
    'profit-margin-markup-calculator',
    'invoice-generator',
    'inventory-reorder-point-calculator',
  ],
  'invoice-generator': [
    'quotation-estimate-generator',
    'purchase-order-generator',
    'cash-flow-forecast-calculator',
    'profit-margin-markup-calculator',
  ],
  'quotation-estimate-generator': [
    'invoice-generator',
    'purchase-order-generator',
    'profit-margin-markup-calculator',
    'break-even-point-calculator',
  ],
  'purchase-order-generator': [
    'invoice-generator',
    'quotation-estimate-generator',
    'inventory-reorder-point-calculator',
    'cash-flow-forecast-calculator',
  ],
  'inventory-reorder-point-calculator': [
    'purchase-order-generator',
    'ecommerce-profit-calculator',
    'cash-flow-forecast-calculator',
    'profit-margin-markup-calculator',
  ],

  // PDF cluster
  'pdf-merge-split-organizer': [
    'compress-pdf-online',
    'pdf-editor-sign-fill',
    'pdf-watermark-page-numbers',
    'pdf-to-word-converter',
  ],
  'compress-pdf-online': [
    'pdf-merge-split-organizer',
    'pdf-editor-sign-fill',
    'pdf-to-image-online',
    'remove-pdf-metadata',
  ],
  'pdf-editor-sign-fill': [
    'pdf-merge-split-organizer',
    'compress-pdf-online',
    'protect-pdf-with-password',
    'pdf-watermark-page-numbers',
  ],
  'pdf-to-word-converter': [
    'word-to-pdf-converter',
    'ocr-pdf-to-searchable-pdf',
    'pdf-editor-sign-fill',
    'compress-pdf-online',
  ],
  'word-to-pdf-converter': [
    'pdf-to-word-converter',
    'pdf-merge-split-organizer',
    'compress-pdf-online',
    'pdf-editor-sign-fill',
  ],
  'pdf-to-image-online': [
    'image-to-pdf',
    'compress-pdf-online',
    'pdf-merge-split-organizer',
    'ocr-pdf-to-searchable-pdf',
  ],
  'image-to-pdf': [
    'pdf-to-image-online',
    'pdf-merge-split-organizer',
    'compress-pdf-online',
    'pdf-editor-sign-fill',
  ],
  'protect-pdf-with-password': [
    'unlock-pdf-with-password',
    'remove-pdf-metadata',
    'pdf-editor-sign-fill',
    'pdf-watermark-page-numbers',
  ],
  'unlock-pdf-with-password': [
    'protect-pdf-with-password',
    'remove-pdf-metadata',
    'pdf-merge-split-organizer',
    'compress-pdf-online',
  ],
  'remove-pdf-metadata': [
    'protect-pdf-with-password',
    'unlock-pdf-with-password',
    'compress-pdf-online',
    'pdf-editor-sign-fill',
  ],
  'ocr-pdf-to-searchable-pdf': [
    'pdf-to-word-converter',
    'compress-pdf-online',
    'pdf-merge-split-organizer',
    'pdf-editor-sign-fill',
  ],
  'pdf-watermark-page-numbers': [
    'pdf-merge-split-organizer',
    'pdf-editor-sign-fill',
    'protect-pdf-with-password',
    'compress-pdf-online',
  ],

  // Finance cluster
  'credit-card-payoff-calculator': [
    'us-mortgage-calculator',
    'loan-emi-calculator',
    'monthly-budget-planner',
    'compound-interest-calculator',
  ],
  'us-mortgage-calculator': [
    'loan-emi-calculator',
    'credit-card-payoff-calculator',
    'monthly-budget-planner',
    '401k-retirement-calculator',
  ],
  '401k-retirement-calculator': [
    'compound-interest-calculator',
    'us-mortgage-calculator',
    'credit-card-payoff-calculator',
    'monthly-budget-planner',
  ],

  // Shopping cluster
  'unit-price-comparison-calculator': [
    'price-per-use-calculator',
    'discount-calculator',
    'percentage-calculator',
    'monthly-budget-planner',
  ],
  'price-per-use-calculator': [
    'unit-price-comparison-calculator',
    'subscription-cost-calculator',
    'discount-calculator',
    'monthly-budget-planner',
  ],
  'subscription-cost-calculator': [
    'monthly-budget-planner',
    'price-per-use-calculator',
    'unit-price-comparison-calculator',
    'discount-calculator',
  ],

  // Converters cluster
  'shoe-clothing-size-converter': [
    'unit-converter',
    'time-zone-meeting-planner',
    'grams-to-cups-converter',
    'unit-price-comparison-calculator',
  ],
  'time-zone-meeting-planner': [
    'unix-timestamp-converter',
    'unit-converter',
    'shoe-clothing-size-converter',
    'age-calculator',
  ],
  'unit-converter': [
    'grams-to-cups-converter',
    'shoe-clothing-size-converter',
    'time-zone-meeting-planner',
    'percentage-calculator',
  ],

  // Batch C Health additions
  'sleep-cycle-calculator': [
    'water-intake-calculator',
    'running-pace-calculator',
    'tdee-bmr-calculator',
    'bmi-calculator',
  ],
  'running-pace-calculator': [
    'tdee-bmr-calculator',
    'water-intake-calculator',
    'sleep-cycle-calculator',
    'body-fat-percentage-calculator',
  ],
};
