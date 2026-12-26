// The live loop: camera frames in, hands found, pane shaped, picture out. Everything per-frame lives here.
import { Engine } from '../engine/engine.js';
import { PaneShape } from '../engine/pane.js';
import { camToStage } from '../engine/resources.js';
import { createHandMask } from '../engine/handmask.js';
import { effects } from '../effects/index.js';
import { transitions } from '../transitions/index.js';
import { createTracker, createFollow } from '../input/tracker.js';
import { HandFilter } from '../input/filter.js';
import { openCamera, openClip } from './source.js';
import { createThumbs } from './thumbs.js';
import { createMediaHub } from './mediahub.js';
import { createAudio } from '../audio/audio.js';
import { createSfx } from '../audio/sfx.js';
import { createGestures } from '../gestures/gestures.js';
import { createGraph } from '../engine/graph.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ease = (x) => x * x * (3 - 2 * x);
const SIZES = { wide: [1920, 1080], tall: [1080, 1920] };
const turn = ([r, g, b], by) => { const hi = Math.max(r, g, b), lo = Math.min(r, g, b), c = hi - lo; if (c < 1e-4) return [r, g, b]; const h = (hi === r ? (g - b) / c : hi === g ? 2 + (b - r) / c : 4 + (r - g) / c) / 6 + by; return [0, 2 / 3, 1 / 3].map((o) => { const x = Math.abs((((h + o) % 1) + 1) % 1 * 6 - 3) - 1; return lo + c * Math.min(1, Math.max(0, x)); }); }; // hue by a part of the circle
const rgb = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);

export async function createDirector(canvas, store, hooks = {}) {
  const [W, H] = SIZES[store.get().stage]; const engine = new Engine(canvas, { w: W, h: H, effects, transitions, handMask: createHandMask });
  const thumbs = createThumbs(engine), listeners = new Map(), stats = { track: 0, process: 0, fps: 0, camFps: 0, late: 0, frames: 0, dropped: 0, latency: [] };
  const emit = (n, x) => listeners.get(n)?.forEach((f) => f(x));
  const d = { engine, thumbs, stats, store, on(n, f) { (listeners.get(n) || listeners.set(n, new Set()).get(n)).add(f); return () => listeners.get(n).delete(f); }, emit };

  d.media = createMediaHub(engine, emit); d.audio = createAudio(); d.sfx = createSfx(); d.graph = createGraph(engine);
  d.gestures = createGestures({ aspect: () => engine.aspect, emit: (k, x) => { if (k === 'throw') { d.sfx.play('throw'); setTimeout(() => d.sfx.play('land'), 330); } if (k === 'grab') d.sfx.play('grab'); if (k === 'tear') d.sfx.play('throw'); if (k === 'stamp') { x.photo = !x.photo; d.sfx.play('grab'); } if (k === 'delete') { d.unpin(x); d.sfx.play('delete'); } emit('gesture', { kind: k, x }); } });

  let last = performance.now(), current = null, source = null, tracker = null, follow = null, filter = null, pending = [], ready = null, shown = null, id = 0, opened = 0, alive = true, med = 6;
  const lm = new Float32Array(126), handOn = [0, 0]; const slots = [null, null];
  const live = { key: 'live', shape: new PaneShape(), presence: 0, look: null, prevLook: null, t: 1, transition: '', twist: null, hold: false };
  const pins = []; d.live = live; d.pins = pins; d.slots = slots; d.lm = lm; d.handOn = handOn;
  const maps = {}; // person, depth: loaded the first time a look needs them

  // ---- camera frames
  function onFrame(vf, at) {
    if (!alive) return vf.close(); count.cam++; const p = { vf, at, t: at / 1000, id: ++id };
    if (!tracker) { ready?.vf?.close(); ready = p; return; } // still loading: show the picture at once
    p.sent = performance.now(); follow.send(vf.clone(), p.t, p.id); pending.push(p); if (pending.length > 6) { pending.shift().vf?.close(); stats.dropped++; }
    if (!tracker.busy) { const c = vf.clone(); if (!tracker.send(c, p.t, p.id)) c.close(); }
    for (const k of ['person', 'depth']) if (engine.needs?.has(k)) wantMap(k, vf, p.t);
  }
  // Two helpers look for the hands. The finder knows hands but needs two or three pictures' time; the follower carries what it found on to each new picture in a few ms, so no picture waits.
  function onFound(r) { if (r.failed) return; stats.finder = stats.finder ? stats.finder + (r.ms - stats.finder) * 0.05 : r.ms; d.raw = r; follow.found(r.id, r.hands); }
  function onHands(r) {
    const k = pending.findIndex((p) => p.id === r.id); if (k < 0) { filter.update(r.t, r.hands); if (shown) shown.dirty = true; return; } /* too late for its picture, still the best that is known */ for (const p of pending.splice(0, k)) p.vf?.close(); const p = pending.shift();
    med += (performance.now() - p.sent - med) * 0.05; stats.track = med; filter.update(p.t, r.hands);
    if (!p.vf) { if (shown?.id === p.id) shown.dirty = true; return; } ready?.vf?.close(); ready = p; if (!document.hidden && performance.now() - last > 5) d.step(performance.now()); // drawn now, not at the next refresh: up to one refresh sooner on the screen
  }
  async function wantMap(kind, vf, t) {
    const m = (maps[kind] ||= { state: 'new' }); if (m.state === 'new') {
      m.state = 'loading'; emit('loading', { kind, on: true });
      try { const mod = await (kind === 'person' ? import('../input/person.js') : import('../input/depth.js')); const make = kind === 'person' ? mod.createPerson : mod.createDepth;
        m.api = await make({ onMask: (x) => engine.res.setRaw(kind, x.data, x.w, x.h), onDepth: (x) => engine.res.setRaw(kind, x.data, x.w, x.h) }); m.state = 'on'; } catch (e) { m.state = 'failed'; console.warn(kind, e); emit('problem', { kind, message: kind === 'person' ? 'Finding you in the picture did not load; those effects use the whole frame.' : 'Depth did not load; those effects use brightness.' }); }
      emit('loading', { kind, on: false }); return;
    }
    if (m.state === 'on' && !m.api.busy && (t - m.sent > (engine.sharpMaps?.has(kind) ? 0 : 0.12) || !(m.sent <= t))) { m.sent = t; // only light needs it: eight a second will do, and the hands get the rest
      const c = vf.clone(); if (m.api.send(c, t) === false) c.close(); }
  }

  // ---- hands to pane
  function place(t) {
    const s = filter.sample(t), S = store.get(), crop = engine.res.crop;
    for (let h = 0; h < 2; h++) {
      const x = s[h]; slots[h] = x; handOn[h] = x.on || x.presence > 0.01 ? x.presence : 0; if (!handOn[h] && !x.hold) continue;
      for (let i = 0; i < 21; i++) { const [a, b] = camToStage(crop, x.lm[i * 3], x.lm[i * 3 + 1]); lm[(h * 21 + i) * 3] = a; lm[(h * 21 + i) * 3 + 1] = b; lm[(h * 21 + i) * 3 + 2] = x.lm[i * 3 + 2]; }
    }
    if (Math.min(slots[0].hold, slots[1].hold) > 0) live.shape.update([pt(0, 8), pt(1, 8), pt(1, 4), pt(0, 4)], engine.aspect);
    return S;
  }
  const pt = (h, i) => [lm[(h * 21 + i) * 3], lm[(h * 21 + i) * 3 + 1]]; d.point = pt; d.maps = maps; d.idle = () => (!tracker || !tracker.busy) && !pending.length && Object.values(maps).every((m) => m.state !== 'loading' && !m.api?.busy); // for film-making: nothing is still being worked out
  d.setLook = (look, pane = live, transition) => {
    if (pane.look === look) return; const S = store.get(); if (pane.look && look && pane.look.id !== look.id) { engine.drop(pane.key + ':old'); const old = engine.stacks.get(pane.key); if (old) { engine.stacks.set(pane.key + ':old', old); engine.stacks.delete(pane.key); } pane.prevLook = pane.look; pane.t = 0; const all = [...transitions.keys()]; const want = transition || S.transition; pane.transition = want === 'any' ? all[(Math.random() * all.length) | 0] || '' : want === 'cut' ? '' : want; if (want === 'cut') pane.t = 1; }
    pane.look = look;
  };
  /** Leaves the pane hanging in space. */
  d.pin = (tips = live.shape.quad, opts = {}) => {
    if (!tips || pins.length >= 6) return null; const key = 'pin' + ++id, c = [0, 1].map((k) => tips.reduce((a, p) => a + p[k], 0) / 4);
    const p = { key, look: live.look, prevLook: null, t: 1, transition: '', presence: 1, shape: new PaneShape(), twist: null, front: 1, center: c, scale: 1, angle: 0, rel: tips.map((q) => [(q[0] - c[0]) * engine.aspect, q[1] - c[1]]), goal: { center: opts.to || [...c], scale: opts.scale ?? 1, angle: opts.angle || 0 }, born: performance.now() };
    p.shape.up = [...live.shape.up]; const st = engine.stacks.get('live'); if (st && opts.move) { engine.stacks.set(key, st); engine.stacks.delete('live'); } pins.push(p); emit('pins', pins); return p;
  };
  /** Pulls a hanging pane in two, across the direction of the pull (dx, dy). Gives back [the piece on the far side of the pull, the other one]. */
  d.tear = (p, [dx, dy]) => {
    if (pins.length >= 6 || p.photo || p.leaving || !p.shape.quad) return null; pins.splice(pins.indexOf(p), 1); const c = Math.cos(p.angle), s = Math.sin(p.angle), wide = Math.abs(dx * c + dy * s) >= Math.abs(dy * c - dx * s), [a, b, e, f] = p.shape.quad, mid = (x, y) => [(x[0] + y[0]) / 2, (x[1] + y[1]) / 2];
    const parts = wide ? [[a, mid(a, b), mid(f, e), f], [mid(a, b), b, e, mid(f, e)]] : [[a, b, mid(b, e), mid(a, f)], [mid(a, f), mid(b, e), e, f]];
    const [m, n] = parts.map((q) => { const x = d.pin(q); if (x) { x.look = p.look; x.shape.up = [...p.shape.up]; } return x; }); const st = engine.stacks.get(p.key); if (st) { engine.stacks.set(m.key, st); engine.stacks.delete(p.key); }
    engine.drop(p.key); engine.drop(p.key + ':old'); emit('pins', pins); const along = (x) => x.center[0] * dx * engine.aspect + x.center[1] * dy; return along(m) > along(n) ? [m, n] : [n, m];
  };
  d.unpin = (p) => { p.leaving = true; };
  d.clearPins = () => pins.forEach((p) => (p.leaving = true));
  function movePins(dt) {
    const k = 1 - Math.exp(-dt * 16);
    for (let i = pins.length - 1; i >= 0; i--) {
      const p = pins[i]; if (p.leaving) { p.presence -= dt / 0.25; p.goal.scale *= 1 - dt * 2; if (p.presence <= 0) { engine.drop(p.key); engine.drop(p.key + ':old'); pins.splice(i, 1); emit('pins', pins); continue; } }
      for (const a of [0, 1]) p.center[a] += (p.goal.center[a] - p.center[a]) * (p.held ? 1 - Math.exp(-dt * 45) : k); p.scale += (p.goal.scale - p.scale) * k; p.angle += (p.goal.angle - p.angle) * k;
      const c = Math.cos(p.angle) * p.scale, s = Math.sin(p.angle) * p.scale; p.shape.update(p.rel.map(([x, y]) => [p.center[0] + (x * c - y * s) / engine.aspect, p.center[1] + x * s + y * c]), engine.aspect);
    }
  }

  // ---- one screen refresh
  const count = { cam: 0, draw: 0, at: performance.now() };
  function tick(now) {
    if (!alive) return; requestAnimationFrame(tick); if (now - last > 11 || ready) d.step(performance.now()); // a 120 Hz screen gets 60 pictures a second: the rest of the graphics chip is for finding hands
  }
  d.step = (now) => {
    const dt = clamp((now - last) / 1000, 0.001, 0.1); last = now; const S = store.get(); let cam = null, moved = false;
    if (S.stage && (SIZES[S.stage][0] !== engine.w)) { engine.resize(...SIZES[S.stage]); thumbs.dispose(); for (const m of Object.values(maps)) m.api?.reset?.(); }
    const deadline = clamp(med * 2, 18, 150), late = pending[0];
    if (ready) { cam = ready; ready = null; }
    else if (late?.vf && performance.now() - late.at > deadline) { cam = { ...late }; late.vf = null; stats.late++; }
    if (cam) { shown?.vf?.close(); shown = cam; }
    if (filter && shown && (cam || shown.dirty)) { shown.dirty = false; if (cam) engine.res.crop = cropNow(cam); place(shown.t); moved = true; }
    else if (filter && shown && now / 1000 - shown.t > 0.25) { place(now / 1000); moved = true; } // camera stalled: let the hands fade
    // presence: both hands there, and not just thrown
    const both = slots[0] ? Math.min(slots[0].hold, slots[1].hold) : 0; if (live.hold && (both < 0.05 || live.shape.open < 0.12 || now > live.holdUntil)) live.hold = false;
    const want = both > 0.02 && !live.hold ? 1 : 0; live.fade = clamp((live.fade || 0) + (want ? dt / 0.12 : -dt / 0.2), 0, 1); const lit = ease(live.fade) * Math.min(1, both * 1.6); live.presence = live.hold ? 0 : live.presence + clamp(lit - live.presence, -0.34, 0.34); // never on or off in one picture, even when pictures come late
    for (const p of [live, ...pins]) if (p.t < 1) { p.t = Math.min(1, p.t + dt / S.transitionTime); if (p.t >= 1) p.prevLook = null; }
    if (S.gestures && filter) d.gestures.update(now / 1000, d); else live.twist = null;
    movePins(dt); const heard = d.audio.frame(now); if (d.audio.on) d.audio.upload(engine.gl); hooks.beforeDraw?.(now, dt, d);
    const g = S.outside.grade, drift = g.drift * 0.5, a = now / 1000;
    const color = turn(rgb(g.color), -drift * (0.5 + 0.5 * Math.sin(a * 0.55)) * 0.62); // the lamp wanders from its colour towards violet and blue, and back
    const t0 = performance.now(), extra = thumbs.active ? thumbs.needs(new Set()) : null;
    engine.frame({
      now: a, dt, camera: cam?.vf ? { src: cam.vf, w: cam.vf.displayWidth, h: cam.vf.displayHeight, mirror: S.mirror } : null, moved, lm, handOn,
      panes: [...pins, live], outside: { look: S.outside, grade: { ...g, color } }, inverted: S.inverted, edge: { ...S.edge, color: rgb(S.edge.color) },
      skeleton: S.skeleton.on ? { ...S.skeleton, alpha: 1 } : null, audio: S.sound ? heard : null, mediaUniforms: d.media.uniforms, handLight: S.handLight, glass: S.glass, bloom: S.bloom, extraNeeds: extra,
      overlay: (e, ctx, scene) => { d.graph.draw(ctx, scene, { on: S.graph, accent: rgb(S.skeleton.dot), raise: d.controlsUp ? (engine.aspect > 1 ? 215 : 260) : 0, pane: live.presence > 0.3 ? live.shape.quad : null }); hooks.overlay?.(e, ctx, scene); }, beforePresent: (e, ctx) => thumbs.draw(ctx),
    });
    const t1 = performance.now(); hooks.afterDraw?.(now, d);
    if (cam) { stats.latency.push([cam.at, cam.sent, t0, t1]); if (stats.latency.length > 600) stats.latency.shift(); }
    count.draw++; stats.frames++; if (now - count.at > 1000) { const s = (now - count.at) / 1000; stats.fps = count.draw / s; stats.camFps = count.cam / s; count.draw = count.cam = 0; count.at = now; emit('stats', stats); }
  };
  const cropNow = (c) => { const vw = c.vf.displayWidth, vh = c.vf.displayHeight; let w = 1, h = 1; const a = vw / vh; a > engine.aspect ? (w = engine.aspect / a) : (h = a / engine.aspect); const x = (1 - w) / 2, y = (1 - h) / 2; return store.get().mirror ? [1 - x, y, -w, h] : [x, y, w, h]; };

  // ---- starting and stopping
  d.startTracking = async () => { tracker = await createTracker({ onResult: onFound, onError: (e) => emit('problem', { kind: 'tracking', message: 'Hand tracking stopped: ' + (e?.message || e) }) }); follow = createFollow({ onHands }); filter = new HandFilter({ aspect: 16 / 9, mirror: true }); d.filter = filter; return tracker; };
  d.open = async (what) => {
    const h = { onFrame: (vf, at) => (mine === current ? onFrame(vf, at) : vf.close()), onEnd: () => mine === current && emit('camera', { on: false }) }, mine = {}; let next; const ticket = ++opened;
    next = what?.open ? await what.open(h) : what?.clip ? await openClip({ url: what.clip, ...h }) : await openCamera({ deviceId: what?.deviceId, ...h }); if (ticket !== opened) { next.close(); return source; } /* something newer was asked for while this one was opening */ source?.close(); follow?.reset(); source = next; current = mine;
    if (filter) filter.aspect = source.width / source.height; d.source = source; emit('camera', { on: true, ...source }); return source;
  };
  d.close = () => { alive = false; source?.close(); tracker?.close(); follow?.close(); for (const m of Object.values(maps)) m.api?.close?.(); for (const f of [...pending, ready, shown]) f?.vf?.close(); };
  d.start = () => requestAnimationFrame(tick);
  return d;
}
