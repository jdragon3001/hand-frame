#!/usr/bin/env node
// Films the real app picture by picture, however busy the Mac is: the app's clock is held until each picture is finished.
//   node tools/film.mjs plan.mjs out/x.mp4     plan: export default { fps, w, h, scenes: [{ clip, from, seconds, beat, setup(hf, L), events: [[at, fn(hf, L)]] , caption }] }
// Everything in setup and events runs in the page; hf is the app, L is src/app/looks.js. Sound is added afterwards (tools/score.py).
import path from 'node:path'; import fs from 'node:fs'; import { pathToFileURL } from 'node:url'; import { withPage, root } from './browser.mjs';
const [planFile, out] = process.argv.slice(2), only = process.env.ONLY?.split(',').map(Number); const plan = (await import(pathToFileURL(path.resolve(planFile)).href)).default; const { fps = 60, w = 1920, h = 1080, bpm = 100 } = plan;
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
const hold = () => { const now = performance.now.bind(performance), raf = window.requestAnimationFrame.bind(window), V = (window.V = { t: 0, on: false, q: [], now, raf, begin() { V.t = now(); V.on = true; }, step(ms) { V.t += ms; const q = V.q; V.q = []; for (const f of q) f(V.t); } }); performance.now = () => (V.on ? V.t : now()); window.requestAnimationFrame = (f) => { if (V.on) { V.q.push(f); return V.q.length; } return raf((t) => (V.on ? V.q.push(f) : f(t))); }; };
let t0 = 0; const parts = [];
for (const [i, s] of plan.scenes.entries()) { if (only && !only.includes(i)) { t0 += s.seconds; continue; }
  const file = path.resolve(out).replace(/\.mp4$/, `-${String(i).padStart(2, '0')}.mp4`); parts.push(file); const T = Date.now();
  await withPage(`/?clip=/${s.clip || plan.clip}&fresh`, async (p) => {
    await p.waitForFunction(() => window.hf?.ready, null, { timeout: 90000 });
    const r = await p.evaluate(async ([s, setup, events, o]) => {
      const L = await import('/src/app/looks.js'), { createRecorder } = await import('/src/record/recorder.js'), M = await import('/src/lab-film.js'), hf = window.hf, nap = (ms = 0) => new Promise((r) => setTimeout(r, ms)); const fn = (t) => (0, eval)('(' + t + ')');
      hf.store.set({ stage: o.w > o.h ? 'wide' : 'tall', gestures: false, sound: true }); await fn(setup)(hf, L); await nap(300); const ev = events.map(([at, t]) => [at, fn(t)]);
      V.begin(); const src = await M.stepClip(s.url, s.from || 0); await hf.d.open({ open: src.open }); // beats known in advance drive the sound-reactive parts
      const env = { on: true, beat: 0, bass: 0, mid: 0.3, high: 0.2, level: 0.4 }; let at = -(s.warm ?? 1); hf.d.audio.frame = () => { const b = ((o.t0 + at) * o.bpm) / 60, x = b - Math.floor(b); env.beat = Math.exp(-x * 5); env.bass = Math.exp(-x * 3) * 0.8; env.high = Math.exp(-(((b * 2) % 1) * 6)) * 0.5; env.level = 0.35 + env.beat * 0.3; return { on: s.sound !== false, uniforms: { ...env } }; };
      const c = new OffscreenCanvas(o.w, o.h), g = c.getContext('2d', { alpha: false }); const rec = createRecorder({ canvas: c, width: o.w, height: o.h, fps: o.fps, sink: 'memory', bitrate: 30e6 }); await rec.start(); const ms = 1000 / o.fps, total = Math.round((s.seconds + (s.warm ?? 1)) * o.fps), k0 = Math.round((s.warm ?? 1) * o.fps); let k = 0, first = 0, slow = 0, seen = '';
      for (k = 0; k < total; k++) { at = (k - k0) / o.fps; for (const e of ev) if (!e.done && at >= e[0] - 1e-6) { e.done = 1; await e[1](hf, L); await nap(30); }
        await src.due(at + (s.warm ?? 1), V.t + ms); const w0 = V.now(); while (!hf.d.idle() && V.now() - w0 < 4000) await nap(1); if (k === 0) { while (!hf.d.idle() && V.now() - w0 < 20000) await nap(20); } slow = Math.max(slow, V.now() - w0);
        seen += (hf.d.raw?.hands.length ?? '-') + (hf.d.slots.filter((x) => x?.on).length === 2 ? '' : '!'); V.step(ms); if (at >= -1e-6) { g.drawImage(hf.d.engine.canvas, 0, 0, o.w, o.h); M.caption(g, o.w, o.h, s.caption, at, s.seconds); await rec.ready(); if (!first) first = V.t; rec.frame(V.t, c); } if (k % 30 === 0) await nap(0); }
      const x = await rec.stop(); const buf = new Uint8Array(await x.blob.arrayBuffer()); let b = ''; for (let i = 0; i < buf.length; i += 0x8000) b += String.fromCharCode(...buf.subarray(i, i + 0x8000)); return { data: btoa(b), frames: x.frames, dup: x.duplicated, err: hf.d.engine.errors(), slow, seen };
    }, [{ url: '/' + (s.clip || plan.clip), from: s.from, seconds: s.seconds, caption: s.caption, warm: s.warm, sound: s.sound }, String(s.setup || '() => {}'), (s.events || []).map(([a, f]) => [a, String(f)]), { w, h, fps, bpm, t0 }]);
    fs.writeFileSync(file, Buffer.from(r.data, 'base64')); console.log(`scene ${i}: ${r.frames} pictures, ${r.dup} doubled, hands lost on ${(r.seen.match(/!/g) || []).length}, ${process.env.SEEN ? r.seen : ''} ${((Date.now() - T) / 1000).toFixed(0)} s${r.err.length ? ' ERRORS ' + r.err.join(' ').slice(0, 300) : ''}`);
  }, { init: hold, quiet: true }); t0 += s.seconds; }
process.exit(0);
