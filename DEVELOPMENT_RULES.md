# VelnoxLabs Permanent Development Rules

These rules govern the architecture, localization, technical SEO, and verification pipeline for all tools developed in VelnoxLabs. Every new tool created in the codebase must strictly adhere to these standards.

---

## 1. Full 10-Locale Localization

Every tool must support all 10 active locales before any commit or push to production:

- **Locales**: `en` (English), `zh` (Chinese), `es` (Spanish), `pt` (Portuguese), `de` (German), `fr` (French), `it` (Italian), `ja` (Japanese), `ru` (Russian), `ko` (Korean).
- **Files to Update**:
  - `messages/tools/<locale>.json` (under `ToolUI.<toolNamespace>`)
  - `messages/<locale>.json` (root synchronized copy)
- **Zero Fallbacks Allowed**: Never leave non-English locales falling back to English strings.
- **Language-Specific Conventions**:
  - **Italian (`it`)**: Avoid standalone `Output` (use `Risultato` or `valore generato`), avoid `Download` (use `Scarica`), avoid `Copy` (use `Copia`).
  - **Portuguese (`pt`)**: Avoid `Download` (use `Baixar` or `Descarregar`), avoid `Copy` (use `Copiar`).
  - **Spanish (`es`)**: Avoid `Download` (use `Descargar`), avoid `Copy` (use `Copiar`).
  - **French (`fr`)**: Avoid standalone `Format` (use `Formats` or `type de fichier`), avoid `Download` (use `Télécharger`), avoid `Copy` (use `Copier`), avoid `Clear` (use `Effacer`).
  - **German (`de`)**: Avoid `Download` (use `Herunterladen`), avoid `Copy` (use `Kopieren`).
  - **Russian (`ru`)**: Avoid `Download` (use `Скачать`), avoid `Copy` (use `Копировать`).

---

## 2. Centralized Technical SEO via `<ToolSeoContent>`

Every tool page (`src/app/[locale]/tools/<tool-slug>/page.tsx`) must integrate the centralized `<ToolSeoContent>` component:

- **Location**: `src/features/tools/sections/ToolSeoContent.tsx`
- **Responsibilities**:
  - Generates localized `<link rel="alternate" hreflang="..." />` tags for all 10 locales plus `x-default`.
  - Generates canonical metadata and OpenGraph / Twitter tags.
  - Automatically generates rich Google JSON-LD schema graphs (`WebApplication` and `FAQPage`) dynamically translated into the active locale.
- **No Redundant Schemas**: Never write inline `<script type="application/ld+json">` or hardcoded `const schemaData = { ... }` in individual tool pages. `<ToolSeoContent>` handles all structured data centrally.

---

## 3. Unique, Deep Technical SEO Content (Anti-Thin-Content)

To prevent Google penalties for duplicate or thin content, every tool must have unique, domain-specific SEO copy. Never rely on generic fallbacks.

Each tool must define and pass custom props to `<ToolSeoContent>`:

- `customAbout`: Technical overview detailing underlying algorithms, RFC/NIST/W3C specifications, and execution characteristics.
- `customFeatures`: Exactly 4 technical features highlighting precision, security boundaries, performance, and formatting capabilities.
- `customSteps`: Exactly 3 procedural steps with localized titles and bodies (`step1Title`, `step1Body`, `step2Title`, `step2Body`, `step3Title`, `step3Body`).
- `customFaqs`: Exactly 3 to 4 domain-specific FAQs (`faq1Q`/`faq1A` through `faq4Q`/`faq4A`) answering user security, performance, format, and specification questions.

### Standard Wiring Example:

```tsx
<ToolSeoContent
  toolSlug="tool-slug"
  toolName={tUI('title')}
  description={tUI('subtitle')}
  customAbout={tUI('aboutText')}
  customFeatures={[tUI('feature1'), tUI('feature2'), tUI('feature3'), tUI('feature4')]}
  customSteps={[
    { title: tUI('step1Title'), body: tUI('step1Body') },
    { title: tUI('step2Title'), body: tUI('step2Body') },
    { title: tUI('step3Title'), body: tUI('step3Body') },
  ]}
  customFaqs={[
    { q: tUI('faq1Q'), a: tUI('faq1A') },
    { q: tUI('faq2Q'), a: tUI('faq2A') },
    { q: tUI('faq3Q'), a: tUI('faq3A') },
    { q: tUI('faq4Q'), a: tUI('faq4A') },
  ]}
/>
```

---

## 4. Mandatory Verification Audit Before Commit

Before staging or committing any code:

1. **Production Build**: Run `pnpm build` to verify compilation, bundle generation, and zero TypeScript / Next.js errors.
2. **Automated Verification Audit**: Run `node scripts/verify-all-tools.js`.
   - Audits all tools across all 9 non-English locales (486+ permutations).
   - Verifies **0 Hardcoded English Strings** and **0 HTTP errors**.
   - Commits are strictly prohibited if any tool fails verification.

---

## 5. UI & Privacy Architectural Principles

- **100% Client-Side Execution**: All processing (parsing, conversion, cryptography, image processing) must execute in the browser using Web APIs (Web Crypto, Canvas, Web Workers). No user data may leave the client.
- **Design System Consistency**: Use standard layout components (`GlobalContainer`, `SectionHeading`) and design tokens via CSS variables (`var(--bg-card)`, `var(--text-main)`, `var(--border-color)`, `var(--space-*)`).

---

## 6. Sequential Execution Protocol

Never run multiple large tasks in parallel. Always build new tools in sequential steps:

1. **Core UI & Logic (English only)**: Component layout, interactive controls, client-side processing, register in tools catalog, verify with zero hardcoded strings in JSX. Pause for review.
2. **Unique Technical SEO Content (English only)**: Author in-depth, specification-backed technical SEO copy (`aboutText`, exactly 4 `features`, 3 `steps`, 4 `faqs`), wire up `<ToolSeoContent>`. Pause for review.
3. **10-Locale Translation**: Translate all UI and SEO strings into `zh`, `es`, `pt`, `de`, `fr`, `it`, `ja`, `ru`, `ko` strictly obeying language-specific loanword rules. Pause for review.
4. **Verification & Build**: Execute `pnpm build` and run `node scripts/verify-all-tools.js` to confirm 0 compilation errors and 0 flagged errors across all permutations. Present report and pause for review.

Pause for review after each step. Never proceed to subsequent steps without explicit confirmation, and never commit before completing the verification audit and receiving approval.

---

## 7. Static/SSG, Scoped i18n & CDN Performance Rules (Zero Dynamic Routes)

To keep Vercel Fast Origin Transfer and Fluid Active CPU near zero, every new or edited tool, page, and layout MUST follow these rules:

1. **100% Static/SSG Only**
   - Never use `headers()`, `cookies()`, `export const dynamic = 'force-dynamic'`, or other dynamic server APIs in pages, layouts, or `src/i18n/request.ts`.
   - Keep `localeCookie: false` and `localeDetection: false` in `src/i18n/routing.ts` so middleware does not emit `Set-Cookie` headers that hurt CDN caching.
   - Keep `dynamicParams = false` and `generateStaticParams()` in `src/app/[locale]/layout.tsx` (do not add dynamic catch-all `[...rest]` routes that turn 404s into soft-200 SSR responses).

2. **Explicit Locale in Every `[locale]` Page & Layout**
   - Call `setRequestLocale(locale)` in every `[locale]` `page.tsx` and `layout.tsx`.
   - Pass explicit `{ locale, namespace }` to `getTranslations(...)`, and pass `locale` into `buildToolMetadata(slug, locale)` / `buildLocalePageMetadata(..., locale)`.

3. **Scoped Tool Translations (`<ScopedToolMessages>`)**
   - Never load or serialize the full `messages/{locale}.json` or `messages/tools/{locale}.json` into client components or `<NextIntlClientProvider>`.
   - Register every new tool's slug → `ToolUI` key mapping in `TOOL_UI_KEYS` inside `src/i18n/tool-messages.ts` (and add any cross-tool `Tools.<other-slug>` reads to `EXTRA_TOOLS_KEYS`).
   - Wrap every tool's `src/app/[locale]/tools/<slug>/layout.tsx` with `<ScopedToolMessages locale={locale} slug="<slug>">`:

```tsx
import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { ScopedToolMessages } from '@/components/i18n/ScopedToolMessages';
import { buildToolMetadata } from '@/seo/tool-metadata';

interface ToolLayoutProps {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: ToolLayoutProps): Promise<Metadata> {
  const { locale } = await params;
  return buildToolMetadata('tool-slug', locale);
}

export default async function ToolLayout({ children, params }: ToolLayoutProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <ScopedToolMessages locale={locale} slug="tool-slug">
      {children}
    </ScopedToolMessages>
  );
}
```

4. **Disable Eager Link Prefetching**
   - Always pass `prefetch={false}` on every `<Link>` component (`@/i18n/navigation` or `next/link`) to prevent background RSC prefetch storms on grids, navs, and related-tools sections.

5. **Guard Browser-Only APIs**
   - Never execute `document`, `window`, `navigator`, or `localStorage` unconditionally during component render. Place them inside `useEffect`, event handlers, or behind explicit `typeof document !== 'undefined'` / `typeof window !== 'undefined'` guards so SSG prerendering never crashes.

6. **Mandatory Build Check**
   - Before pushing, run `pnpm build` and verify the Next.js route table shows **0 dynamic (`ƒ`) routes** (all pages `○` Static or `●` SSG).

---

## 8. Git Workflow Rule (Batch Deployments)

- After building and testing each new tool, run `git commit` locally to save progress.
- **NEVER run `git push` automatically after a single tool.** Wait until the user explicitly says `"push"` so 3–5 tools can be batched into one Vercel deployment and save Vercel Deployment Storage.
