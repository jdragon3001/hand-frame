#!/usr/bin/env node
// Runs the real app on a clip or a fake webcam for some seconds, saves pictures and prints timing.
//   node tools/live.mjs [--url '/?clip=/footage/real/default.mp4'] [--cam x.mjpeg] [--s 6] [--shots 3] [--out out/live]
import { parseArgs } from 'node:util'; import fs from 'node:fs'; import { withPage } from './browser.mjs';
const { values: v } = parseArgs({ options: { url: { type: 'string', default: '/?clip=/footage/real/default.mp4&fresh' }, cam: { type: 'string' }, s: { type: 'string', default: '6' }, shots: { type: 'string', default: '3' }, out: { type: 'string', default: 'out/live' }, w: { type: 'string', default: '1440' }, h: { type: 'string', default: '810' } } });
fs.mkdirSync(v.out, { recursive: true });
await withPage(v.url, async (p) => { await p.waitForFunction(() => window.hf?.ready, null, { timeout: 20000 }); const n = +v.shots;
  await p.waitForTimeout(1500); await p.evaluate(() => { hf.d.stats.latency.length = 0; hf.d.stats.late = 0; hf.d.stats.dropped = 0; });
  for (let i = 0; i < n; i++) { await p.waitForTimeout((+v.s * 1000) / n); await p.screenshot({ path: `${v.out}/${i}.jpg`, type: 'jpeg', quality: 85 }); }
  console.log(await p.evaluate(() => { const s = hf.d.stats, q = (a, f) => { a = [...a].sort((x, y) => x - y); return +a[Math.min(a.length - 1, (a.length * f) | 0)]?.toFixed(1); }; const L = s.latency; return JSON.stringify({ fps: +s.fps.toFixed(1), cam: +s.camFps.toFixed(1), frames: L.length, late: s.late, dropped: s.dropped, track: +s.track.toFixed(1), totalP50: q(L.map((x) => x[3] - x[0]), 0.5), totalP95: q(L.map((x) => x[3] - x[0]), 0.95), drawP50: q(L.map((x) => x[3] - x[2]), 0.5), errors: hf.d.engine.errors() }); })); console.log(p.logs.slice(0, 8).join('\n'));
}, { cam: v.cam, w: +v.w, h: +v.h }); process.exit(0);
