# VelnoxLabs Permanent Development Rules

Refer to and strictly follow [DEVELOPMENT_RULES.md](file:///C:/Users/chouh/Downloads/velnoxlabs-v1.0.0-rc1/velnoxlabs/DEVELOPMENT_RULES.md) whenever creating, updating, or maintaining tools in this project.

1. **Every new tool MUST be translated into all 10 locales before pushing.**
   - All 10 locales: `en`, `zh`, `es`, `pt`, `de`, `fr`, `it`, `ja`, `ru`, `ko`.
   - Update both `messages/tools/<locale>.json` (under `ToolUI.<toolNamespace>`) and `messages/<locale>.json`.
   - Obey forbidden patterns (e.g. Italian avoids `Output`/`Download`/`Copy`, French avoids `Format`/`Download`/`Copy`/`Clear`, etc.).

2. **Every new tool MUST use the centralized `<ToolSeoContent>` component for Hidden SEO.**
   - Location: `src/features/tools/sections/ToolSeoContent.tsx`.
   - Handles Hreflang tags (all 10 locales + `x-default`), localized metadata, and dynamic JSON-LD schemas (`WebApplication` and `FAQPage`).
   - Do NOT add redundant hardcoded `<script type="application/ld+json">` tags to individual tool pages.

3. **Every new tool MUST have UNIQUE, technical SEO content.**
   - Never use generic fallback strings.
   - Always supply `customAbout`, `customFeatures` (4 items), `customSteps` (3 items with `title` and `body`), and `customFaqs` (4 items with `q` and `a`).
   - Include domain-specific technical depth (RFCs, NIST/W3C specifications, cryptographic standards, performance characteristics).

4. **Always run `scripts/verify-all-tools.js` and `pnpm build` before committing.**
   - Ensure 0 hardcoded English strings and 0 errors across all 486+ page permutations.

5. **Always follow the Sequential Execution Protocol.**
   - Never run multiple large tasks in parallel.
   - Always build new tools in 4 sequential steps: (1) Core UI & Logic, (2) Unique SEO Content, (3) 10-Locale Translation, (4) Verification & Build.
   - Pause for review and approval after each step before proceeding.

6. **Always keep 100% Static/SSG & CDN-friendly (zero dynamic `ƒ` routes).**
   - Never use `headers()`, `cookies()`, `force-dynamic`, or other dynamic server APIs in pages, layouts, or `src/i18n/request.ts`. Keep `localeCookie: false` in `src/i18n/routing.ts`.
   - Always call `setRequestLocale(locale)` in every `[locale]` `page.tsx` and `layout.tsx`, and pass explicit `{ locale, namespace }` to `getTranslations` (and `locale` to `buildToolMetadata` / `buildLocalePageMetadata`).
   - Always scope tool client translations using `<ScopedToolMessages locale={locale} slug="<slug>">` and register every new tool's slug → `ToolUI` key in `TOOL_UI_KEYS` inside `src/i18n/tool-messages.ts` (plus `EXTRA_TOOLS_KEYS` if it reads another tool's `Tools.<other-slug>` entry). Never pass the full `messages/{locale}.json` into client components or `<NextIntlClientProvider>`.
   - Always add `prefetch={false}` on every `<Link>` component (`@/i18n/navigation` or `next/link`).
   - Always guard browser-only APIs (`document`, `window`, `navigator`, `localStorage`) so they never execute during SSR/SSG render (only inside `useEffect`, event handlers, or behind `typeof document !== 'undefined'` / modal-open guards).
   - Verify `pnpm build` shows **0 dynamic (`ƒ`) routes** before pushing.

7. **Git Workflow Rule (Batch Deployments).**
   - After building and testing each new tool, run `git commit` locally to save progress.
   - **NEVER run `git push` automatically after a single tool.** Wait until the user explicitly says `"push"` (so 3–5 tools can be batched into one Vercel deployment and save Deployment Storage).
