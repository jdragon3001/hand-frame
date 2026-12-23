// Exact, repeatable rendering of effects on a clip: used by tools/shot.mjs and the checks, never by the app.
import { Input, ALL_FORMATS, UrlSource, VideoSampleSink } from 'mediabunny';
import { Engine } from './engine/engine.js';
import { PaneShape } from './engine/pane.js';
import { effects } from './effects/index.js';
import { transitions } from './transitions/index.js';
import { createHandMask as handMask } from './engine/handmask.js';
import { installMaps } from './input/maps-lab.js';
import { cropFor, camToStage } from './engine/resources.js';

const canvas = document.getElementById('c');


let eng = null, clip = null;
const lab = (window.lab = {
  effects: () => [...effects.values()].map(({ id, name, family, blurb, params, needs }) => ({ id, name, family, blurb, params, needs })),
  transitions: () => [...transitions.keys()],
  async open(url, w = 1920, h = 1080) {
    if (!eng || eng.w !== w || eng.h !== h) { eng ? eng.resize(w, h) : (eng = new Engine(canvas, { w, h, effects, transitions, handMask })); }
    const input = new Input({ formats: ALL_FORMATS, source: new UrlSource(url) });
    const track = await input.getPrimaryVideoTrack(); const sink = new VideoSampleSink(track);
    const j = await fetch(url.replace(/\.\w+$/, '.hands.json')).then((r) => (r.ok && /json/.test(r.headers.get('content-type')) ? r.json() : null)).catch(() => null);
    clip = { url, sink, w: track.displayWidth, h: track.displayHeight, hands: j, dur: await input.computeDuration() };
    return { w: clip.w, h: clip.h, dur: clip.dur, hands: !!j };
  },
  /** opts: look | effect+params, t0, seconds, fps, full (whole frame, no pane), onlyLast, skeleton, outside, twist, audio */
  async render(opts, onFrame) {
    const { t0 = 0, seconds = 1, fps = 60, full = false } = opts;
    const look = opts.look || { layers: [{ id: opts.effect, uid: 1, params: opts.params || {} }] };
    for (const k of [...eng.stacks.keys()]) eng.drop(k); eng.res = new eng.res.constructor(eng.gl, eng.w, eng.h, (s, t) => eng.blit(s, t));
    const shape = new PaneShape(); const it = clip.sink.samples(t0); let cur = null, next = (await it.next()).value, frames = 0; const rand = Math.random; Math.random = () => 0.5;
    const n = Math.max(1, Math.round(seconds * fps));
    for (let i = 0; i < n; i++) {
      const t = i / fps; let cam = null;
      while (next && next.timestamp - t0 <= t + 1e-3) { cur?.close(); cur = next; next = (await it.next()).value; cam = cur; }
      let vf = null; if (cam) { vf = cam.toVideoFrame(); lab.maps && (await lab.maps(eng, vf, look, opts)); }
      const crop = cropFor(clip.w, clip.h, eng.aspect, opts.mirror !== false);
      const { lm, handOn, tips } = landmarksAt(cur ? cur.timestamp : 0, crop);
      shape.update(opts.fixed ? [[0.27, 0.86], [0.74, 0.8], [0.72, 0.24], [0.3, 0.3]] : full ? [[-0.01, 1.01], [1.01, 1.01], [1.01, -0.01], [-0.01, -0.01]] : tips, eng.aspect);
      if (full) handOn[0] = handOn[1] = 0;
      const f = { now: t0 + t, dt: 1 / fps, camera: vf && { src: vf, w: clip.w, h: clip.h, mirror: opts.mirror !== false }, lm, handOn,
        panes: [{ key: 'live', shape, presence: 1, look, prevLook: opts.from && { layers: [{ id: opts.from, uid: 2 }] }, transition: opts.transition, t: opts.from ? Math.min(0.999, t / (opts.transitionTime || 1)) : 1, twist: opts.twist ?? null, front: full || opts.fixed ? 0 : 1 }], outside: opts.outside || { grade: { dim: 0.45, tint: 0.35, color: [1, 0.72, 0.85], vignette: 0.6 } },
        skeleton: full || opts.fixed || opts.skeleton === false ? null : {}, audio: opts.audio ? { on: true, ...opts.audio, uniforms: opts.audio } : null, refScale: opts.refScale };
      if (i === 0 && opts.transition) eng.compProgram(opts.transition), eng.comp.get(opts.transition).finish();
      if (i === 0) { eng.stack('live', look).forEach((e) => e.layer.passes.forEach((p) => p.prog.finish())); eng.pGrade.finish(); eng.compProgram('').finish?.(); Object.values(eng.res).forEach((p) => p?.finish?.()); }
      eng.frame(f); vf?.close(); frames++;
      if (onFrame) await onFrame(i, t);
    }
    cur?.close(); next?.close(); await it.return?.(); Math.random = rand;
    return { frames, errors: eng.errors(), glError: eng.gl.getError() };
  },
  /** Draws and returns the picture at the end (or at each time in opts.at) as data URLs. */
  async shots(opts) {
    const at = opts.at || [opts.seconds || 1], out = []; let k = 0; const fps = opts.fps || 60;
    const c = new OffscreenCanvas(opts.outW || eng.w, Math.round((opts.outW || eng.w) / eng.aspect)), g = c.getContext('2d');
    const r = await lab.render({ ...opts, seconds: at[at.length - 1] + 1 / fps, fps }, async (i, t) => {
      if (k < at.length && t + 1e-6 >= at[k]) { g.drawImage(canvas, 0, 0, c.width, c.height); const b = await c.convertToBlob({ type: opts.type || 'image/png', quality: 0.92 }); out.push(await new Promise((s) => { const f = new FileReader(); f.onload = () => s(f.result); f.readAsDataURL(b); })); k++; }
    });
    return { ...r, shots: out };
  },
  /** Average GPU+CPU milliseconds per refresh for a look at full stage size. */
  async cost(opts) {
    const r = []; await lab.render({ ...opts, seconds: opts.seconds || 1.5 }, async () => { const p = new Uint8Array(4), gl = eng.gl; gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); r.push(performance.now()); });
    const d = r.slice(1).map((x, i) => x - r[i]).sort((a, b) => a - b); return { median: d[d.length >> 1], p95: d[(d.length * 0.95) | 0] };
  },
  /** Finds hands in every frame of the open clip with MediaPipe; the result is saved beside the clip as .hands.json */
  async track() {
    const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
    const fs = await FilesetResolver.forVisionTasks('/node_modules/@mediapipe/tasks-vision/wasm');
    const hl = await HandLandmarker.createFromOptions(fs, { baseOptions: { modelAssetPath: '/public/models/hand_landmarker.task', delegate: 'GPU' }, runningMode: 'VIDEO', numHands: 2, minHandDetectionConfidence: 0.4, minTrackingConfidence: 0.4, minHandPresenceConfidence: 0.4 });
    const frames = [], c = new OffscreenCanvas(clip.w, clip.h), g = c.getContext('2d');
    for await (const s of clip.sink.samples()) { s.draw(g, 0, 0, clip.w, clip.h); const r = hl.detectForVideo(c, Math.round(s.timestamp * 1000) + 1);
      frames.push({ t: +s.timestamp.toFixed(4), hands: r.landmarks.map((l, i) => ({ label: r.handedness[i][0].categoryName, score: +r.handedness[i][0].score.toFixed(3), lm: l.map((q) => [q.x, q.y, q.z].map((v) => +v.toFixed(5))) })) }); s.close(); }
    hl.close(); return { w: clip.w, h: clip.h, frames };
  },
  get engine() { return eng; }, get clip() { return clip; },
});
function landmarksAt(t, crop) {
  const lm = new Float32Array(126), handOn = [0, 0]; let tips = [[0.28, 0.72], [0.72, 0.72], [0.72, 0.3], [0.28, 0.3]];
  const fr = clip.hands?.frames; if (!fr?.length) return { lm, handOn, tips };
  let best = fr[0]; for (const f of fr) if (Math.abs(f.t - t) < Math.abs(best.t - t)) best = f;
  const hs = best.hands.map((h) => h.lm.map((p) => [...camToStage(crop, p[0], p[1]), p[2] || 0])).sort((a, b) => a[0][0] - b[0][0]).slice(0, 2);
  if (hs.length < 2) { return { lm, handOn, tips: clip.lastTips || tips }; }
  hs.forEach((h, i) => { handOn[i] = 1; h.forEach((p, j) => lm.set(p, (i * 21 + j) * 3)); });
  tips = [hs[0][8], hs[1][8], hs[1][4], hs[0][4]].map((p) => [p[0], p[1]]); clip.lastTips = tips; return { lm, handOn, tips };
}
installMaps(lab, effects);
