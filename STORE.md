# Rentify — App Store / Play Store wrap (PREPARE ONLY — nothing bought)

Status: config prepared 2026-12-04. No accounts created, no money spent.
Owner must approve spend and create the developer accounts personally.

## Costs (owner decision required)

| Item | Cost | Notes |
| --- | --- | --- |
| Google Play developer account | **$25 one-time** | play.google.com/console — personal or organization account |
| Apple Developer Program | **$99/year** | developer.apple.com — required for App Store + TestFlight |
| Mac for iOS builds | Required (or a cloud Mac CI) | Xcode only runs on macOS |

## Approach

Rentify is a server-rendered Next.js app, so the store apps wrap the live
site (Capacitor with `server.url`, see `capacitor.config.json`). The PWA is
already TWA-ready (manifest with `any` + `maskable` icons, standalone display).

### Android (fastest path: TWA via Bubblewrap, or Capacitor)

1. Owner creates the Play Console account ($25) and verifies identity.
2. `npx @bubblewrap/cli init --manifest https://roomexpense-seven.vercel.app/manifest.webmanifest`
   (or `npx cap add android` for Capacitor).
3. Generate the signing key, build the AAB, and put the SHA-256 fingerprint
   into `public/.well-known/assetlinks.json` (create the file with the real
   fingerprint — do not ship a placeholder).
4. Create the Play listing (name, short/full description, screenshots from
   `qa-2026-12-04/`, privacy policy URL: `/privacy`), upload the AAB to a
   closed test track first, then production.

### iOS (Capacitor)

1. Owner enrolls in the Apple Developer Program ($99/yr) and creates an
   App Store Connect app with bundle ID `app.rentify.mobile`.
2. `npm i @capacitor/core @capacitor/ios && npx cap add ios` (on a Mac).
3. `npx cap sync`, open in Xcode, set signing team, archive, upload to
   TestFlight, test, then submit for review.
4. Apple review note: the app is a functional expense-splitting tool with
   account-based data — describe the native value (push notifications,
   home-screen presence) in the review notes.

## Push notifications in store builds

Web Push (VAPID) works in the PWA/Android TWA. The iOS Capacitor build
should use APNs via `@capacitor/push-notifications` later; the server-side
`PushSubscription` model can store device tokens alongside web endpoints.

## Env vars to set in Vercel (owner steps)

- `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` — generate once:
  `npx web-push generate-vapid-keys`. Optional `VAPID_SUBJECT=mailto:you@example.com`.
- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, optional
  `SUPABASE_RECEIPTS_BUCKET` (default `receipts`) — create a **public-read**
  Storage bucket named `receipts` in the Supabase dashboard for receipt photos.
- `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`
  — webhook endpoint: `https://roomexpense-seven.vercel.app/api/stripe/webhook`
  (event: `checkout.session.completed`).
- `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `NEXT_PUBLIC_PAYPAL_CLIENT_ID`,
  `PAYPAL_ENV` (`sandbox` → `live`), optional `PAYPAL_WEBHOOK_ID`.
