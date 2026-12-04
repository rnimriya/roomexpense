# Rentify Audit — Child D: UI/UX + Responsive + Performance + Accessibility + SEO

- Date: 2026-12-04 (IST)
- App: Rentify at `~/workspace/roomexpense`, live https://roomexpense-seven.vercel.app
- Scope: findings only. NO code edits, NO deploy.
- Method: code inspection + live curl + Playwright (playwright-core + headless Chromium shell, login approach reused from `qa-2026-12-04/spacing-shots.mjs`; demo login alice@example.com). Screenshots viewed by the auditor. Machine measurements (overflow, touch-target sizes, broken images, console errors) in `shots/audit-results.json`.
- Screenshots: `~/workspace/roomexpense/audit-2026-12-04/shots/` — 67 PNGs (28 screens at 390px dark full-page, 4 light spot-checks, 35 responsive viewport shots) + `audit-results.json`.
- Design identity respected (v0 redesign, mint light theme, Plus Jakarta Sans, semibold max). No redesign suggested anywhere below.

> Screenshot note: the 390px dark shots are **full-page** captures. The floating BottomNav is `position: fixed`, so in full-page stitches it appears mid-page over content. That is a capture artifact, not a layout bug — viewport shots (`resp-*.png`) show it correctly pinned to the bottom, and every scrollable page carries `pb-24` bottom padding so content scrolls clear of it.

---

## 1. UI/UX — per-screen notes (390px dark unless stated)

All 28 screens rendered with **zero horizontal overflow** (measured: `scrollWidth == innerWidth` on every page) and **zero broken images** (all `<img>` have `naturalWidth > 0`). Console errors: only `ERR_CERT_AUTHORITY_INVALID` on dashboard/roommates/not-found — that is the audit sandbox's egress-proxy cert, not an app error (pages rendered fully). No other console errors.

| Screen | Verdict | Notes |
|---|---|---|
| Dashboard (`dashboard-390-dark.png`) | Pass | Balance hero, 3 summary tiles, category bar, roommate balances, recent expenses all aligned; left/right spacing equal. "UP 26% FROM LAST MONTH" pill + "Your net balance" label are tight but readable at 390. |
| Activity (`activity-390-dark.png`) | Pass | Filter chips (All/Expenses/Payments/Comments) fit; long comment text truncates with ellipsis by design; "HISTORY / End of history" end-state present. |
| Roommates (`roommates-390-dark.png`) | Pass w/ notes | Invite code shows `INVITE-T …` (ellipsis truncation, known). Member emails truncate. PHANTOM/ADMIN badges aligned. Security Deposits form present. Dense action-icon rows (mute/edit/delete per member) — see touch-target findings §4. |
| Settle (`settle-390-dark.png`) | Pass | Empty state "You're all settled!" renders correctly for Alice (she is owed, owes nobody). Single CTA. |
| Expense/new (`expense-new-390-dark.png`) | Pass | Keypad step 1: $0.00, category chip, Continue (disabled-muted at $0). Keypad keys are large (h-12). Close (×) button 40×40 — see §4. |
| Expense detail (`expense-detail-390-dark.png`) | Pass | Split breakdown, comments empty state, audit-trail empty state all present. Edit/delete icon buttons top-right have no text label (see §4). |
| Profile (`profile-390-dark.png`) | Pass | Stats row, theme toggle, settings list, data export/delete, security card. "Read our Privacy Policy and Terms" footer links are 11px tall tap targets (see §4). |
| Profile/Account (`profile-account-390-dark.png`) | Pass w/ note | Photo change/remove, name/phone/email/currency, payment handles, Save. **UX duplication:** this page ALSO contains a full Change Password form that duplicates Profile/Security (same 3 fields + Update Password). Two places to change password = confusion risk. Recommend keeping it in one place only. |
| Profile/Help (`profile-help-390-dark.png`) | Pass | 5 FAQ cards, readable. |
| Profile/Notifications (`profile-notifications-390-dark.png`) | Pass | "Push is not set up on the server yet" honesty note + iPhone install guidance present. 3 toggles on. |
| Profile/Security (`profile-security-390-dark.png`) | Pass | Change-password form (duplicate of Account's — see above). |
| Apartment/new (`apartment-new-390-dark.png`) | Pass | Single field + Create. Back arrow top-left. |
| Grocery (`grocery-390-dark.png`) | Pass | Empty state "The list is empty. Add the first item above." + add row. |
| Rent (`rent-390-dark.png`) | Pass | Total rent + 4 method cards (Equal/Room size/Income/Prorated). |
| Reports (`reports-390-dark.png`) | Pass | Month pager, totals, category bars, Download CSV / Print buttons, expense list. |
| Import (`import-390-dark.png`) | Pass | CSV instructions + dashed drop button + Premium note. |
| Billing/success (`billing-success-390-dark.png`) | Pass (error state) | Direct visit without session shows clean error state: "Payment not confirmed / Missing checkout session." + Back to Roommates. Good error handling. |
| Login (`login-390-dark.png`, `-light.png`) | Pass | Logo, email/password, Show-password eye, Sign In (muted/disabled look until valid), Google button, footer links to tools/privacy/terms. Light version clean. |
| Register (`register-390-dark.png`) | Pass | 4 fields + Create Account + Google. |
| Forgot password (`forgot-password-390-dark.png`) | Pass w/ note | Uses text "RENTIFY" letterspaced wordmark instead of the logo image used on Login/Register — minor brand inconsistency across auth screens. |
| Reset password (`reset-password-390-dark.png`) | Pass w/ note | Same text-wordmark as Forgot (consistent within recovery flow, different from Login/Register). |
| Invite (`invite-390-dark.png`) | Note | Invalid token (`/invite/invite-token-123`) silently lands on plain Login with **no "invalid/expired invite" message**. User gets no feedback why. Recommend an inline notice on the login page or a dedicated invalid-invite state. |
| Privacy (`privacy-390-dark.png`) | Pass | Clean long-form, h1 + 8 h2 sections, footer links. |
| Terms (`terms-390-dark.png`) | Pass | Same pattern as Privacy. |
| Splitwise alternative (`splitwise-alternative-390-dark.png`) | Pass | Comparison table readable at 390 (3 cols, wraps well), steps, 5 FAQ cards, trademark disclaimer present. |
| Tools: rent-split (`tool-rent-split-390-dark.png`) | Pass | Calculator works (2400/3 = $800.00 shown), method explainer, 4 FAQs. |
| Tools: bill-split (`tool-bill-split-390-dark.png`) | Pass | Calculator works (120 + 8% tax + 18% tip = $151.20 / 3 = $50.40), explainer, 4 FAQs. |
| 404 (`not-found-390-dark.png`) | Pass | Custom not-found page renders ("Page Not Found" + Go to Dashboard). |
| Light theme: dashboard/activity/profile/login (`*-390-light.png`) | Pass | Mint light theme (#F6F9F9) holds on all 4: white cards, dark text, dark-mint (#2e7d5b) links/amounts readable. Balance hero stays dark-green in light mode (by design) with white text — contrast fine. Disabled "Sign In" in light is very pale (disabled states are contrast-exempt; noted only). |

### Loading / error / empty states (code)
- `loading.tsx` EXISTS for: dashboard, activity, roommates, settle, expense (5 routes) — identical skeleton (pulse blocks). **MISSING for: profile (+subpages), grocery, rent, reports, import, apartment/new, billing, expense/new step navigation** — those navigations show the previous page until the server responds (no skeleton). Perceived-perf gap, see §3.
- `error.tsx` EXISTS (root): friendly "Something went wrong" + Try Again (reset). No `global-error.tsx` (root-layout crashes would fall back to Next default — low risk, noted).
- `not-found.tsx` EXISTS (root) — verified live above.
- Suspense fallbacks: login/register use blank dark screen fallback; reset-password uses "Loading..." text; billing/success uses bare `<Suspense>` (no fallback UI). Inconsistent but functional.
- Empty states present in code + seen live: dashboard ("No active debts", "No recent expenses found."), activity ("No activity recorded this month."), roommates search ("No roommates matching search."), grocery, reports ("No expenses this month."), settle ("You're all settled!"). Good coverage.

---

## 2. Responsive — matrix (measured, viewport shots height 900)

Coverage (stated exactly): **dashboard + login at all 13 widths** (320, 360, 375, 390, 414, 430, 768, 820, 1024, 1280, 1366, 1440, 1920); **activity + expense/new + profile at 320 / 768 / 1920**. 35 viewport screenshots `resp-{page}-{width}.png`. Horizontal-scroll check is machine-measured (`documentElement.scrollWidth > innerWidth`), not eyeballed.

| Page | 320 | 360 | 375 | 390 | 414 | 430 | 768 | 820 | 1024 | 1280 | 1366 | 1440 | 1920 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Dashboard | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Login | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Activity | ✅ | — | — | — | — | — | ✅ | — | — | — | — | — | ✅ |
| Expense/new | ✅ | — | — | — | — | — | ✅ | — | — | — | — | — | ✅ |
| Profile | ✅ | — | — | — | — | — | ✅ | — | — | — | — | — | ✅ |

- **No horizontal scroll at any tested width/page.** 
- App shell is a centered phone frame (`max-w-[480px]`, `AppLayoutWrapper.tsx`): at ≥768 the app stays 480px wide centered on black — by design (mobile-framed PWA). Content does not stretch; BottomNav caps at 456px and stays centered (measured: w=456, h=74, bottom gap 12px at every width ≥768; w = viewport−24 below that).
- BottomNav overlap: fixed nav height 74px incl. raised center button; scrollable pages use `pb-24` (96px) so last content scrolls clear. `h-screen overflow-hidden` pages (expense/new, settle) have their own internal layout + BottomNav hidden on expense/new (by route allowlist) — verified: nav absent on expense/new at all widths.
- 320px squeeze (visual, `resp-dashboard-320.png`): hero "Your net balance" label and the "UP 27% FROM LAST MONTH" pill touch/nearly overlap; summary tiles still fit (3 cols). Readable but cramped — cosmetic, 320 is an edge width (small Android / folded). No clipping of amounts.
- Modals: shadcn dialog is `max-w-[calc(100%-2rem)] sm:max-w-sm` (viewport-safe); NotificationsBell dialog `max-w-[90%]`. No modal overflow risk found in code. Modals were not opened live in this audit (would need interaction beyond screenshot scope) — code-checked only.
- `h-screen` (100vh) is used on expense/new, settle, billing/success — on mobile browsers 100vh includes area under the collapsing URL bar; `dvh` would be safer (see §6). No visual break seen in headless (no URL bar), but real-device Safari/Chrome may clip the bottom CTA on first paint. Flagged as risk, not observed defect.

---

## 3. Performance (BEFORE numbers, measured 2026-12-04)

### 3a. curl timing (live, 3 runs each, via sandbox egress proxy — adds proxy hop, so treat as upper bound)
| URL | Run 1 | Run 2 | Run 3 | TTFB range | Size |
|---|---|---|---|---|---|
| `/login` (200) | 1.64s | 2.26s | 1.48s | 1.45–2.22s | 20,187 B HTML |
| `/` (307 → /login) | 2.48s | 1.27s | 1.89s | 1.23–2.44s | 15 B |

TTFB is dominated by server render + proxy hop. Real-user TTFB from Vercel edge will be lower; still, ~1.5s+ TTFB on a static-ish login page suggests cold-start / dynamic rendering cost. Login page is a Server Component wrapping a client form — worth checking why it isn't mostly static (session check?). Not measured further (no Lighthouse, see 3b).

### 3b. Lighthouse
**Not run.** `lighthouse` is not installed (`which lighthouse` empty, no `node_modules/.bin/lighthouse`). Per task rules (zero-spend, skip if download fails/unavailable) — skipped rather than downloading. No Core Web Vitals numbers in this audit; recommend a PageSpeed Insights run by the owner (free, no install) for LCP/CLS/INP.

### 3c. Bundle (local `.next` build output, largest client chunks)
| Chunk | Size (raw) |
|---|---|
| `06va5497vc09c.js` (root main) | 226 KB |
| `0cz1d0mv5g_q7.js` (polyfill) | 113 KB |
| `2lrgll-6e2qyd.js` (root main) | 110 KB |
| `17-a__d7jf8eh.js` | 84 KB |
| CSS `3qf0rhaduo6o7.css` | 78 KB |
| next largest JS | 60 KB, 55 KB, 55 KB, 44 KB, 40 KB… |

Root main files (loaded on every page): ~226+110+34+31+44+11 KB ≈ **456 KB raw JS before gzip** + 78 KB CSS. Reasonable for a Next 16 + React 19 app, but the 226 KB chunk is the one to watch (likely React DOM + shared libs). `optimizePackageImports: ["lucide-react"]` is already set. No single page chunk is outrageous. (Raw sizes; Vercel serves gzip/brotli — real transfer ~1/3.)

### 3d. Images / public assets
- `public/` total **24 MB**, of which **23 MB is Tesseract** (`/tesseract/*.wasm`, `*.wasm.js`, `eng.traineddata.gz` 2.9 MB). These load **only on demand** via dynamic `import("tesseract.js")` in expense/new receipt scan (verified in code) — they do NOT block normal page loads. Good. But they do count toward deploy size; and first receipt scan on a slow connection downloads ~6–9 MB (core + lang) — acceptable for an explicit user action, worth a "downloading OCR…" hint (check expense/new UI copy — out of scope here).
- Splash PNGs: 16 files, 56–104 KB each (1.4 MB total) — only fetched by iOS PWA install, fine.
- Icons: 204 KB total. `logo.webp` / `logo-light.webp` / `images/dashboard.webp` — WebP, small (not in >100 KB list). No heavy JPG/PNG found. **No image-weight findings.**
- All `<img>` are plain tags (0 uses of `next/image`) — so no automatic responsive sizing/AVIF/WebP conversion for user photos (avatars, receipts). Avatars are 40×40 with `loading="lazy"` + error fallback (`SafeAvatarImage`) — fine at that size. Receipt images use `max-h-[480px] object-contain` + lazy — full-size originals could be heavy on the detail page if users upload multi-MB photos (upload path compresses avatars to WebP 400px per prior rounds; receipt upload limits were out of scope for Child D).

### 3e. Fonts
Plus Jakarta Sans via `next/font/google` with `display: "swap"`, `subsets: ["latin"]`, CSS variable `--font-jakarta` (`app/layout.tsx`). Self-hosted by Next, preloaded, swap = no invisible-text period. Weights capped at 600 via `@theme` (bold/extrabold/black → 600) — matches owner semibold rule. **No font findings.** (Font files are subsetted by next/font; exact woff2 weights not enumerated — no issue observed.)

### 3f. Perceived perf / client bloat
- Missing `loading.tsx` on profile/grocery/rent/reports/import/apartment (see §1) = blank-wait navigations on slow networks. Cheapest perf win in this report: copy the existing skeleton to those routes.
- Fully-client pages (`"use client"` at page level): expense/new (592 lines), settle (375), grocery (185), rent (182), import (173), billing/success, forgot/reset-password. These are genuinely interactive (keypad, forms, toggles) — client is justified; data-fetching pages (dashboard, activity, roommates, reports) correctly split Server page + Client island. No egregious "whole page client for static content" found. Public SEO pages (tools, splitwise-alternative, privacy, terms) are Server Components with small client calculator islands — correct pattern.
- Service worker + PWA manifest present (`public/sw.js`, `app/manifest.ts`) with no-cache header on `/sw.js` — repeat-visit perf aided.

---

## 4. Accessibility (manual + code + axe-core)

axe-core IS in `node_modules` — ran it live (injected `axe.min.js`) on 3 pages at 390px dark. Results:

| Page | Violations (axe) |
|---|---|
| Dashboard | **serious `color-contrast` ×17 nodes**; moderate `region` ×5 (content outside landmarks — BottomNav labels) |
| Login | **serious `color-contrast` ×9 nodes** (form labels etc.) |
| Tool: rent-split | **serious `color-contrast` ×7**; **critical `label` ×1** (one form control without accessible label — the CustomSelect trigger `#base-ui-…`); moderate landmark issues ×3 (nested/duplicate `<main>` — AppLayoutWrapper renders `<main>` and the tools page renders its own `<main>`) |

### Contrast (calculated ratios, WCAG AA needs 4.5:1 normal text, 3:1 large text)
| Pair | Ratio | Verdict |
|---|---|---|
| White #ffffff on dark bg #0c0e0e | 19.36:1 | ✅ |
| zinc-50 #fafafa on #0c0e0e | 18.55:1 | ✅ |
| zinc-400 #a1a1aa on #0c0e0e | 7.55:1 | ✅ |
| zinc-400 on card #181a1b | 6.81:1 | ✅ |
| **zinc-500 #71717a on #0c0e0e (all the 9px uppercase labels)** | **4.01:1** | ❌ fails AA for normal text |
| **zinc-500 on card #181a1b** | **3.61:1** | ❌ fails AA |
| Mint #82d0ad on #0c0e0e | 10.67:1 | ✅ |
| zinc-950 on mint button #82d0ad | 10.97:1 | ✅ |
| Negative red #ef9a86 on #0c0e0e | 8.88:1 | ✅ |
| Light: #101613 on #F6F9F9 | 17.31:1 | ✅ |
| Light: #16211b on #F6F9F9 | 15.65:1 | ✅ |
| Light: remapped zinc-500 #5d6f63 on #F6F9F9 | 5.06:1 | ✅ (light theme passes where dark fails) |
| Light: #5d6f63 on white card | 5.36:1 | ✅ |
| Light: dark-mint #2e7d5b on #F6F9F9 | 4.72:1 | ✅ |
| Light: dark-mint on white | 5.00:1 | ✅ |
| Light: raw mint #82d0ad on #F6F9F9 | 1.71:1 | ❌ (only a problem if used as text — CSS remaps mint text to #2e7d5b in light, so this pair should not occur; verified in screenshots) |
| Light: dark red #c8583f on #F6F9F9 | 4.03:1 | ⚠️ fails AA normal (4.5) — used for negative amounts (small text). Borderline. |

**Main a11y finding:** the dark theme's zinc-500 label color (used for virtually every 9px uppercase field label, timestamps, secondary text) is 3.6–4.0:1 — below AA 4.5:1. This is what axe flags (33 nodes across 3 pages). Fix direction (no redesign): lighten dark-mode secondary text one step (e.g. zinc-400 #a1a1aa = 6.8–7.6:1 ✅) for labels/timestamps, or accept as known issue. Light theme already passes (5.06:1). Note: 9px text is also very small — 105 occurrences of `text-[9px]`, 14 of `text-[8px]`, 1 of `text-[7px]` in code. WCAG has no minimum size, but readability for low-vision users is poor; labels at 9px uppercase + low contrast compound each other.

### Labels & names
- **Form labels are visual only:** `<label>` elements have **no `htmlFor`** and inputs have **no `id`** (verified in LoginForm/RegisterForm/forgot/reset/account/roommate forms — only 1 `htmlFor` in the whole app: the recurring-expense checkbox). Screen readers therefore cannot programmatically associate labels with fields; tapping a label doesn't focus the field. Inputs rely on `placeholder` + nearby visual label. This is the second-biggest a11y gap. Fix: add matching `id`/`htmlFor` pairs (mechanical, no visual change).
- axe `label` critical on rent-split tool: CustomSelect trigger lacks accessible name in that context (component supports `ariaLabel` prop — this usage apparently doesn't pass it, or base-ui renders differently). Check `RentSplitCalculator` select usage.
- Icon buttons: 24 `aria-label`s exist (password eyes, Close, Backspace, Send comment, Notifications, Add expense, grocery actions, delete deposit, remove person/roommate ✅). **Missing:** every back-arrow (`ArrowLeft` in `p-2` Link/button, ~11 screens: profile subpages, settle, grocery, rent, reports, import, apartment/new, expense detail, roommates) has **no aria-label** — screen reader announces just "link/button". Also expense-detail Edit/Delete icons, roommates per-member action icons (mute/edit/delete — measured as unnamed 32–40px buttons), dashboard Nudge buttons have text ✅. Fix: `aria-label="Back"` etc. (no visual change).
- Images: all `<img>` have `alt` (logo "Rentify", avatars via SafeAvatarImage `alt` prop, receipt "Receipt", previews). ✅ No missing-alt found. (Logo alt="Rentify" inside a link to /login is acceptable.)
- Roles: good use where present — tablist/tab + aria-selected (activity filter, split type), radiogroup/radio + aria-checked (categories), listbox/option (CustomSelect), group + aria-pressed (ThemeToggle). ✅
- Focus styles: inputs/buttons widely use `focus-visible:ring-*` (shadcn base + per-field rings). CustomSelect uses `focus:border` only (weaker). Back-arrow links and BottomNav links have **no explicit focus-visible style** (rely on browser default outline, which Tailwind preflight may suppress via `outline-ring/50` base — `* { @apply border-border outline-ring/50 }` in globals gives a default outline color, so keyboard focus is probably visible but subtle). Keyboard-only test not performed (headless screenshots can't show it) — flagged as unverified, code looks mostly covered.
- Headings: public pages have clean h1→h2→h3 (privacy/terms/tools/splitwise ✅; login/register single h1 ✅). App pages use divs/spans for titles mostly (dashboard greeting etc.) — acceptable for an app shell, but axe `region`/`landmark` moderates suggest wrapping BottomNav in `<nav>` and avoiding nested `<main>` (AppLayoutWrapper `<main>` + page `<main>` on tools/privacy/terms). Low severity.
- `lang="en"` ✅, viewport meta correct ✅.

### Touch targets (measured live at 390px, <44px in either dimension)
Primary CTAs are fine (h-12/h-13/h-14 = 48–56px; keypad h-12; BottomNav center Add 56×56 ✅). Undersized targets found (counts per page in `audit-results.json`):
- **BottomNav side items: 64×38px** (height 38 < 44) on every app page. The bar itself is 74px tall; the link hit-area is only the icon+label column. WCAG 2.5.8 (AA, WCAG 2.2) minimum is 24px — 38 passes 2.2 AA but misses Apple HIG 44 / WCAG 2.5.5 AAA. Practical risk low (generous width + spacing), but easy win: make links full-height of the bar.
- **Back arrows + bell: 36×36px** (`p-2` + 20px icon) on ~11 screens.
- **Password eye toggles: 30×30px** (login/register/security/account).
- **Nudge buttons: 88×30px** (dashboard ×4); **filter chips 32px tall** (activity); **Export CSV 30px tall**; category chips 34px; split-type tabs 36px (h-9).
- **Roommates member actions: 32×32 / 40×40** icon buttons (25 small targets on that page — highest count).
- **Text links**: "See all" 36×15, "Manage" 44×15, profile footer Privacy/Terms 62×11 / 27×11, ThemeToggle pills 74×29.
- One 16×16 button on profile + roommates (likely a small icon button — worth identifying in fix round).
None of these block use; collectively they're the classic "dense v0 UI" trade-off. Priority fixes if any: back arrows + eyes + BottomNav height (most-tapped).

---

## 5. SEO (live curl, 2026-12-04)

| Page | Title | Meta desc | Canonical | OG | Twitter | JSON-LD | Robots meta |
|---|---|---|---|---|---|---|---|
| /login | ✅ "Sign in — Rentify" | ✅ | ❌ none | ✅ title/desc/site/type (no image) | ✅ card/title/desc (no image) | ❌ none | none (indexable; in sitemap) |
| /register | ✅ | ✅ | ❌ none | ✅ (no image) | ✅ (no image) | ❌ none | none (in sitemap) |
| /privacy | ✅ | ✅ | ✅ | ✅ (no image) | ✅ (no image) | ✅ WebPage | none |
| /terms | ✅ | ✅ | ✅ | ✅ (no image) | ✅ (no image) | ✅ WebPage | none |
| /tools/bill-split-calculator | ✅ keyword-rich | ✅ | ✅ | ✅ | ✅ | ✅ WebApplication + FAQPage (@graph) | none |
| /tools/rent-split-calculator | ✅ keyword-rich | ✅ | ✅ | ✅ | ✅ | ✅ WebApplication + FAQPage (@graph) | none |
| /splitwise-alternative | ✅ keyword-rich | ✅ | ✅ | ✅ | ✅ | ✅ WebPage + FAQPage (@graph) | none |
| /forgot-password | ⚠️ generic "Rentify" (root default) | ⚠️ "Split expenses easily" (root default) | ❌ | inherited | inherited | ❌ | none — but disallowed in robots.txt ✅ |

- **robots.txt**: ✅ 200, correct — allows `/`, disallows all app/private routes + `/api/`, references sitemap.
- **sitemap.xml**: ✅ 200, 7 public URLs (login, register, 2 tools, splitwise-alternative, privacy, terms) with priorities/changefreq. `lastmod` = request time (generated per-request — always "now"; harmless but meaningless; could use a fixed date).
- **Private pages**: ✅ auth-gated — /dashboard, /activity, /settle, /expense/new → 307 to `/login?callbackUrl=…`; /profile → 307 to /login. No noindex meta needed (redirect + robots disallow cover it). Verified live.
- **Missing OG/Twitter images on every page** (no `og:image` anywhere — layout defines `twitter.card: summary_large_image` but no image URL). Social shares will render text-only. Fix: add one 1200×630 OG image in root metadata (logo-based). This is the top SEO gap.
- **Canonical missing on /login + /register** (present on the 5 content pages). Low risk (no duplicate variants), but schema-priority/consistency says add them. Note: login is in the sitemap at priority 1 — indexing a login page is questionable SEO value; harmless.
- **JSON-LD (schema-priority rule):** present on 5/7 public content pages with real facts only, **no AggregateRating anywhere** ✅. Gaps: (a) no `WebSite`/`Organization` schema in root layout (would cover login/register + site identity); (b) tools use `WebApplication` (good; `SoftwareApplication` also acceptable); (c) FAQPage present on tools + splitwise ✅. Recommend adding WebSite+Organization @graph to `app/layout.tsx`.
- Root metadata title/description ("Rentify" / "Split expenses easily") leak onto forgot/reset-password (no page-level metadata there) — those pages are robots-disallowed, so impact is nil; still, give them proper titles for browser-tab UX.
- HTML size: login 20 KB, tools ~42 KB, splitwise 55 KB — fine.

---

## 6. Browser compatibility

**Firefox/Safari: NOT TESTED** (only Chromium headless shell available in this environment). Code-risk inventory:
- `backdrop-filter` (`backdrop-blur-md`): used on 13 sticky headers + BottomNav + dialog overlay. Safari supports it **with `-webkit-` prefix** (Tailwind v4 emits the standard property; modern Safari 18+ supports unprefixed; older Safari may show unblurred translucent bg — graceful degradation, bg color still applies). Low risk.
- `h-screen`/`min-h-screen` (100vh): expense/new, settle, billing, auth pages. Mobile Safari/Chrome URL-bar shrink can clip bottom content (Continue/Record-payment CTAs) until scroll. `dvh` not used anywhere. **Highest real-device risk in this section** — recommend `h-dvh`/`min-h-dvh` on the h-screen pages (visual identity unchanged).
- `:has()` — only inside shadcn `card.tsx` (`has-[>img:first-child]`); supported in all modern browsers (Safari 15.4+). Low risk. Card component may be unused in app pages anyway.
- Container queries — only shadcn card header (`@container/card-header`); Safari 16+. Low risk, same note.
- `oklch()` + `color-mix()` — shadcn theme vars in globals.css; Safari 15.4+/16.2+ for color-mix. App's own colors are hex (unaffected); only shadcn-primitive surfaces depend on these. Low risk on current devices.
- No manual `-webkit-` CSS needed anywhere (only `-webkit-device-pixel-ratio` in splash media queries — correct as-is). `color-scheme: dark` on date input (`[color-scheme:dark]`) — Safari honors color-scheme for form controls; fine.
- PWA: manifest + apple splash images + `apple-mobile-web-app-capable` legacy meta all present — iOS install path covered in code (not device-tested).

---

## Top issues by severity (summary)

**High**
1. Dark-theme secondary text contrast fails WCAG AA (zinc-500 = 3.6–4.0:1; axe serious ×33 nodes). Light theme passes. (§4)
2. Form labels not programmatically associated (`htmlFor`/`id` missing app-wide) — screen-reader users get placeholder-only fields. (§4)

**Medium**
3. No `og:image` on any page — social shares are text-only despite `summary_large_image` card. (§5)
4. Missing `loading.tsx` on 6+ routes (profile, grocery, rent, reports, import, apartment) — blank-wait navigation. (§1/§3)
5. Icon-only back arrows (~11 screens) + expense-detail edit/delete + roommates member actions have no `aria-label`. (§4)
6. Duplicate Change Password form (Account page + Security page). (§1)
7. Invalid invite link → silent redirect to Login with no explanation. (§1)
8. `h-screen` (100vh) on keypad/settle pages — mobile URL-bar clipping risk on real devices; prefer `dvh`. (§2/§6)

**Low**
9. Touch targets under 44px: BottomNav items 38px tall, back/bell 36px, password eyes 30px, Nudge 30px, chips 32–36px, footer links 11px. (§4)
10. Canonical missing on /login + /register; no WebSite/Organization JSON-LD in root layout; sitemap lastmod always "now". (§5)
11. Auth wordmark inconsistency (logo image vs text RENTIFY on forgot/reset). (§1)
12. Nested `<main>` landmarks on public pages (axe moderate). (§4)
13. 320px hero pill/label crowding on dashboard. (§2)
14. TTFB ~1.5–2.2s via proxy on /login — verify with PageSpeed Insights (Lighthouse not available here). (§3)

**Verified good:** zero horizontal overflow at 13 widths; zero broken images; empty/error/404 states present; robots+sitemap correct; private routes auth-gated; JSON-LD real-facts-only with FAQPage on content pages; font loading (swap, subset, semibold cap); Tesseract lazy-loaded; light theme contrast passes.

## Artifacts
- Screenshots (67): `~/workspace/roomexpense/audit-2026-12-04/shots/`
- Machine data: `~/workspace/roomexpense/audit-2026-12-04/shots/audit-results.json`
- Audit script (scratch, not app code): `~/workspace/roomexpense/audit-2026-12-04/audit-shots.mjs`
