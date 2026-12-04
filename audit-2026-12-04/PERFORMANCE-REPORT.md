# Rentify — Performance Report (2026-12-04)

Evidence: `findings/ui-perf-a11y-seo.md` §3 (BEFORE), local load script `findings/local-load-test.mjs`.

## Before (measured 2026-12-04, live via sandbox egress proxy — upper bound)
| URL | Total (3 runs) | TTFB | Size |
|---|---|---|---|
| /login | 1.48–2.26s | 1.45–2.22s | 20 KB HTML |
| / (307) | 1.27–2.48s | 1.23–2.44s | 15 B |

Proxy hop inflates these; real-user TTFB from Vercel edge (functions pinned to Mumbai `bom1`) will be lower. Prior round measured dashboard total 1.6–2.0s from the VM after the perf fix (was 3.3–4.7s).

**Bundle (local build):** largest chunk 226 KB raw; root JS ≈456 KB raw + 78 KB CSS (before gzip/brotli; real transfer ~1/3). `optimizePackageImports: ["lucide-react"]` already set. No outrageous page chunk.

**Assets:** public/ 24 MB — but 23 MB is Tesseract (WASM + eng data) loaded **only on demand** via dynamic import on receipt scan; it does not block page loads. Splash PNGs 1.4 MB (iOS install only). All site images WebP, small. No image-weight findings. Fonts: Plus Jakarta via next/font (swap, latin subset, self-hosted, weights capped at 600) — clean.

## Lighthouse / Core Web Vitals
**Not run** — lighthouse is not installed in this environment and was not downloaded (zero-spend rule; skip-if-unavailable). No LCP/CLS/INP numbers are claimed. Recommendation: free PageSpeed Insights run by the owner for real CWV.

## Optimizations applied in this audit (justified only)
1. **Dashboard month-window query** replaces summary math over `take:100` — correctness fix that also bounds the summary payload to 2 months instead of an arbitrary 100 rows.
2. **loading.tsx skeletons on 6 more routes** (profile, grocery, rent, reports, import, apartment) — perceived-perf: no more blank-wait navigations.
3. **h-dvh** on full-height pages — avoids mobile URL-bar layout shift/clipping.

No balance-affecting caching was introduced (balances stay fully derived per request — no stale-balance risk). No code-splitting changes were justified: interactive pages are client components by necessity (keypad/forms), data pages already split Server page + Client island, public SEO pages are Server Components with small calculator islands.

## After (local build, same machine)
Local `next start` serving the fixed build: /login 200; load test below. Bundle sizes after fixes are materially unchanged (fixes are small; +6 skeleton files, +1 OG image 75 KB served only to crawlers/social scrapers).

## Load test (LOCAL only — never production)
Tool: custom node script (k6 binary not installed; `tests/k6-load-test.js` exists in repo for future use). Target: local `next start` on 127.0.0.1:3100, public/static pages only (/login, /, tools, privacy, register) — local .env has dummy DB creds so authenticated DB pages cannot run locally. 200 requests per level after warmup:

| Concurrency | Wall | Throughput | p50 | p95 | p99 | Errors |
|---|---|---|---|---|---|---|
| 10 | 1.20s | 167 req/s | 36.8ms | 203ms | 290ms | 0 |
| 25 | 1.20s | 167 req/s | 74.9ms | 612ms | 734ms | 0 |
| 50 | 0.85s | 234 req/s | 153ms | 726ms | 781ms | 0 |

Scope honesty: single local instance, static/public pages, no DB. This proves the app shell serves concurrent public traffic without errors; it does **not** measure DB-backed page latency under load (needs a staging DB — not available; not claimed).
