#!/usr/bin/env node
// Local-only load test (audit Phase 10). Targets a LOCAL `next start`
// server. Public/static pages only — local .env has dummy DB creds, so
// authenticated DB pages cannot run locally. NEVER point this at prod.
const BASE = process.env.LOAD_BASE || "http://127.0.0.1:3100";
const PATHS = ["/login", "/", "/tools/bill-split-calculator", "/privacy", "/register"];

async function one(path) {
  const t0 = performance.now();
  try {
    const res = await fetch(BASE + path, { redirect: "manual" });
    await res.arrayBuffer();
    return { ms: performance.now() - t0, status: res.status };
  } catch {
    return { ms: performance.now() - t0, status: 0 };
  }
}

async function runLevel(concurrency, total) {
  const lat = [];
  let errors = 0;
  const statuses = {};
  let next = 0;
  const t0 = performance.now();
  async function worker() {
    while (next < total) {
      const i = next++;
      const r = await one(PATHS[i % PATHS.length]);
      lat.push(r.ms);
      statuses[r.status] = (statuses[r.status] || 0) + 1;
      if (r.status === 0 || r.status >= 500) errors++;
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  const wall = (performance.now() - t0) / 1000;
  lat.sort((a, b) => a - b);
  const pct = (p) => lat[Math.min(lat.length - 1, Math.floor((p / 100) * lat.length))].toFixed(1);
  return {
    concurrency, total,
    wallSec: wall.toFixed(2),
    rps: (total / wall).toFixed(1),
    p50: pct(50), p95: pct(95), p99: pct(99),
    max: lat[lat.length - 1].toFixed(1),
    errors, statuses,
  };
}

// warmup
for (let i = 0; i < 10; i++) await one(PATHS[i % PATHS.length]);

for (const c of [10, 25, 50]) {
  const r = await runLevel(c, 200);
  console.log(JSON.stringify(r));
}
