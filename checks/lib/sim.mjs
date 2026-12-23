// Runs tracks of hands through the app's own filter, pane and gesture code, without a page or a camera.
import fs from 'node:fs'; import { HandFilter } from '../../src/input/filter.js'; import { PaneShape } from '../../src/engine/pane.js'; import { createGestures } from '../../src/gestures/gestures.js'; import { cropFor, camToStage } from '../../src/engine/crop.js';
export const load = (f) => JSON.parse(fs.readFileSync(f)); const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ease = (x) => x * x * (3 - 2 * x);
/** track: {w,h,frames:[{t,hands:[{label,score,lm:[[x,y,z]..]}]}]} ; returns every gesture and what each refresh looked like */
export function run(track, { refresh = 60, pins = [], onStep } = {}) {
  const A = 16 / 9, crop = cropFor(track.w, track.h, A, true), filter = new HandFilter({ aspect: track.w / track.h, mirror: true }), live = { shape: new PaneShape(), presence: 0, fade: 0, twist: null, hold: false }, events = [], lm = new Float32Array(126), handOn = [0, 0]; let clock = 0, n = 0;
  const d = { lm, handOn, live, pins, pin(tips, o = {}) { const c = [0, 1].map((k) => tips.reduce((a, p) => a + p[k], 0) / 4), p = { shape: { quad: tips }, center: c, goal: { center: o.to || c, scale: o.scale || 1, angle: 0 } }; pins.push(p); return p; } };
  const g = createGestures({ aspect: () => A, emit: (kind, x) => { events.push({ t: clock, kind, x }); if (kind === 'delete') pins.splice(pins.indexOf(x), 1); } }); const T0 = track.frames[0].t, end = track.frames.at(-1).t; let i = 0;
  for (clock = T0; clock <= end; clock += 1 / refresh) { let fresh = false; while (i < track.frames.length && track.frames[i].t <= clock) { const f = track.frames[i++]; filter.update(f.t, f.hands.map((h) => ({ ...h, lm: Float32Array.from(h.lm.flat()) }))); fresh = true; }
    if (fresh) filter.sample(filter.t).forEach((x, h) => { handOn[h] = x.presence > 0.01 ? x.presence : 0; for (let k = 0; k < 21; k++) { const [a, b] = camToStage(crop, x.lm[k * 3], x.lm[k * 3 + 1]); lm[(h * 21 + k) * 3] = a; lm[(h * 21 + k) * 3 + 1] = b; lm[(h * 21 + k) * 3 + 2] = x.lm[k * 3 + 2]; } }); else if (clock - filter.t > 0.25) filter.sample(clock).forEach((x, h) => { handOn[h] = x.presence; });
    const pt = (h, k) => [lm[(h * 21 + k) * 3], lm[(h * 21 + k) * 3 + 1]]; if (handOn[0] && handOn[1]) live.shape.update([pt(0, 8), pt(1, 8), pt(1, 4), pt(0, 4)], A); const both = Math.min(...handOn); if (live.hold && (both < 0.05 || clock * 1000 > live.holdUntil)) live.hold = false; live.fade = clamp(live.fade + (both > 0.02 && !live.hold ? 1 / refresh / 0.12 : -1 / refresh / 0.2), 0, 1); live.presence = live.hold ? 0 : ease(live.fade) * Math.min(1, both * 1.6);
    g.update(clock, d); onStep?.(clock, d, n++); }
  return { events, seconds: end - T0, d };
}
