#!/usr/bin/env node
// How many pictures until both hands are found, when the tracker starts cold at each half second of a clip? "-" = not within 2 s. node tools/found.mjs [clip ...]
import { withPage } from './browser.mjs';
const clips = process.argv.slice(2); if (!clips.length) clips.push('footage/real/default.mp4', 'footage/wide/woman-pink-jacket.mp4');
await withPage('/lab.html', async (p) => { for (const c of clips) {
  const r = await p.evaluate(async (url) => {
    const { createTracker } = await import('/src/input/tracker.js'); let got; const tr = await createTracker({ onResult: (x) => got(x) }), out = []; let id = 0; const send = (f) => new Promise((k) => { got = k; tr.send(f, ++id / 30, id); });
    const v = document.createElement('video'); v.muted = true; v.src = url; await new Promise((k) => (v.onloadeddata = k)); const dark = new OffscreenCanvas(1280, 720); dark.getContext('2d').fillRect(0, 0, 1280, 720);
    for (let s = 0; s < v.duration - 2; s += 0.5) { for (let i = 0; i < 2; i++) await send(new VideoFrame(dark, { timestamp: id })); let n = 0, ok = '-', one = 0; for (; n < 30; n++) { await new Promise((k) => { v.onseeked = k; v.currentTime = s + n / 15; }); const x = await send(new VideoFrame(v, { timestamp: id })); one = Math.max(one, x.hands.length); if (x.hands.length > 1) { ok = n; break; } } out.push(ok === '-' ? '-' + one : ok); }
    tr.close(); return out.join(' ');
  }, '/' + c); console.log(c.split('/').pop(), r); } }, { quiet: true });
process.exit(0);
