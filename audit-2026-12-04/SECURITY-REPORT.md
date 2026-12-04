# Rentify — Security Report (2026-12-04)

Evidence: `findings/db-api-security.md` (live curl tests with demo accounts + code review). OWASP-aligned. No destructive tests on prod; prod was not brute-forced (2 failed logins total).

## Findings

### P1 — Phantom-account claim without email verification → FIXED
`registerAction` let anyone who knew an admin-added roommate's email set the password and take over the account (membership + balance history) with no proof of email ownership.
**Fix:** claim now emails a set-password link (same hashed-token machinery as password reset; `resetPasswordAction` clears `isPhantom`). No password is ever set for an unverified email. If mail can't send (RESEND_API_KEY pending), it **fails closed** with an honest error. Note: the admin-entered name stays until the user edits their profile.

### P2
- **Per-instance in-memory rate limiter** (login 10/10min/email, register 5/10min, reset 5/hr, expense/settle 15/min): on serverless, limits multiply across instances and reset on cold start — brute-force protection is softer than it looks. **Blocked on Upstash keys (owner step).**
- **npm audit could not run** — registry returns 403 policy_denied in this environment (retried by coordinator, same result). Dependency vulnerability status **unknown** — run from an unrestricted network or enable GitHub Dependabot. **Blocked (tooling), not a pass.**
- ExpenseParticipant missing unique constraint → **FIXED** (see DATABASE-AUDIT DB-1).

### P3
- Permissions-Policy header missing → **FIXED** (`camera=(self), microphone=(), geolocation=(), payment=()`; verified live locally).
- CSP has `unsafe-inline`/`unsafe-eval` + broad `connect-src https:`/`img-src https:` — needed by Next.js + Tesseract WASM today. Tighten with nonces in a future round. Documented.
- Register returns "account already exists" (email enumeration) — rate-limited; common UX tradeoff. Login + reset are enumeration-safe (verified identical responses). Accepted.
- Upload MIME checked but no magic-byte sniffing; receipt photos on public URLs — documented; storage not yet configured (501), revisit when enabling.

## Verified good (live evidence)
- **Authz everywhere:** every apartment-scoped action resolves the user from the session (client-supplied IDs ignored for the actor) and checks DB membership; expense-scoped actions load-then-check (IDOR defence); cross-user actions verify the other party's membership; admin ops check isAdmin. No free-upgrade hole (`upgradeApartmentAction` refuses paid plans).
- **Payments:** amounts are server-side only (`planPriceCents()`), capture/confirm re-verify amount+currency, ownership+membership+admin checks, signed webhooks (PayPal + Stripe), fail-closed 501 when unconfigured.
- **Unauthenticated API:** all POSTs → 401; export → 401; only public response is the VAPID config probe (`{configured:false}`) — no data.
- **Export self-scoped:** alice's export contained only her data (6 settlements, 0 foreign), no password field.
- **Headers:** HSTS (2y, preload), X-Frame-Options DENY + frame-ancestors 'none', nosniff, Referrer-Policy, CSP present; Permissions-Policy now added.
- **XSS:** `dangerouslySetInnerHTML` only for the static theme script + static JSON-LD (no user content). All user text renders through React (escaped).
- **Secrets:** no `service_role` or secret values in client bundle (grep: 0 files); NEXT_PUBLIC_ vars are publishable-only by design. No secret values appear in this report.
- **CSRF:** NextAuth built-in tokens; Next 16 server-action origin checks; custom POSTs require session (SameSite=Lax) except signature-verified webhooks.
- **Passwords:** bcrypt cost 10, min length 8, generic auth errors, throttled authorize.
- **Soft-404 on expense detail** → FIXED (real 404 via notFound(); non-members get the same 404 — no existence leak).
- **/profile/* missing from edge proxy matcher** → FIXED (defense in depth; page checks already protected it).

## Not tested (honest)
- Deep IDOR probing of payment routes beyond the 501 gate (routes are env-disabled on prod; code-reviewed instead).
- Server-action IDOR via raw RSC protocol beyond the demo-apartment flows Child A exercised (code pattern verified on all 41 actions).
- Dependency CVEs (npm audit blocked — see P2).
