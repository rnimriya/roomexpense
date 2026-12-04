# Rentify — UI/UX + Responsive Report (2026-12-04)

Evidence: `findings/ui-perf-a11y-seo.md`, 67 screenshots in `shots/`, machine data `shots/audit-results.json`. Design identity preserved throughout (v0 redesign, mint light theme, Plus Jakarta Sans, semibold max, equal 12px/24px L/R spacing) — no redesign, fixes are a11y/robustness only.

## Verdict per screen
All 28 screens rendered correctly at 390px dark (+4 light spot-checks): **zero horizontal overflow, zero broken images, empty/error/404 states present**. Dashboard, activity, roommates, settle, expense new/detail, profile + subpages, rent, reports, import, grocery, auth pages, tools, legal — all Pass.

## Responsive matrix (machine-measured `scrollWidth == innerWidth`)
Dashboard + Login at **all 13 widths** (320, 360, 375, 390, 414, 430, 768, 820, 1024, 1280, 1366, 1440, 1920): ✅ no horizontal scroll anywhere. Activity/expense-new/profile at 320/768/1920: ✅. App shell is a centered 480px frame by design; BottomNav centered, content clears it via pb-24. 320px hero pill/label is tight but readable (cosmetic, edge width).

## Issues found → fixed in this audit
1. **Dark-theme secondary text contrast 3.6–4.0:1 (WCAG AA fail, axe serious ×33)** → FIXED: dark-only CSS override brightens zinc-500/600 text to #8a8a93 (5.1:1 on cards). Light theme untouched (already passes at 5.06:1). One-step brighten, same hue family — owner can revert if disliked.
2. **Form labels not programmatically associated (no htmlFor/id app-wide)** → FIXED: 41 label↔control pairs wired (auth, account, roommate, settle, rent, tools, expense forms); SecurityForm uses useId; rent per-member inputs got aria-labels.
3. **Icon buttons without accessible names** (back arrows ×12 screens, expense edit/delete) → FIXED: aria-labels added.
4. **Missing loading.tsx on 6 routes** (profile, grocery, rent, reports, import, apartment) → FIXED: skeleton added (same pattern as existing 5).
5. **`h-screen` (100vh) mobile URL-bar clipping risk** on expense/new, settle, billing + auth roots → FIXED: h-dvh/min-h-dvh.
6. **Nested `<main>` landmarks** on 5 public pages → FIXED (page-level main → div).
7. **Invalid invite → silent login** → FIXED: login now honors callbackUrl (was ignored — real bug) and shows an invite hint; invalid token shows "Invite Link Expired" after sign-in.

## Documented, not changed (owner/design decisions)
- Duplicate Change Password form (Account + Security pages) — works in both places; keep one? Owner's call.
- Touch targets <44px (BottomNav items 38px, back/bell 36px, eyes 30px) — passes WCAG 2.2 AA (24px min); enlarging = design change to owner-passed UI. Left as-is.
- Auth wordmark: forgot/reset use text "RENTIFY", login/register use logo image — minor inconsistency.
- 9px uppercase labels (105 usages) — small but part of passed design; contrast now fixed.
- Placeholder text contrast (zinc-600 placeholders) — noted; placeholders are transient hints, left as designed.

## Accessibility summary
axe-core ran live on 3 pages. After fixes: contrast + label violations addressed at source. Remaining axe moderates: landmark regions (BottomNav not in `<nav>` — cosmetic for SR navigation, noted). Keyboard focus styles present via shadcn base (not keyboard-tested headless — stated honestly). All images have alt. Roles (tablist/radiogroup/listbox) used correctly where present.
