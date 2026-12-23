// Hands to intentions. Pure logic: reads the director's hands and panes, no page, so it runs in tests.
//   tap    one hand pinches shut and opens again while the other stays open: next / previous
//   twist  the frame rolls like a steering wheel: -1..1 into live.twist
//   throw  both hands push at the camera: the pane flies off and stays
//   tear   both hands on a hanging pane, jerked apart: two panes, one in each hand
//   stamp  a quick pinch on a hanging pane: it freezes into a photo; again: it lives on
//   grab   pinch on a hanging pane: move; second hand: size and turn; throw out of the picture or crush: gone
const SHUT = 0.26, OPEN = 0.46, CALM = 0.45; // gap and travel, in hand sizes
export function createGestures({ emit = () => {}, aspect = () => 16 / 9 } = {}) {
  const H = [0, 1].map(() => ({ gap: 1, size: 0, tip: [0, 0], shut: false, shutAt: -9, openAt: -9, lastOpen: -9, seen: -9, hist: [], grab: null, tapOk: false })); let twist = 0, coolThrow = -9, coolTap = -9, steady = 0, two = null, sureT = -9;
  const dist = (lm, h, a, b, A) => Math.hypot((lm[(h * 21 + a) * 3] - lm[(h * 21 + b) * 3]) * A, lm[(h * 21 + a) * 3 + 1] - lm[(h * 21 + b) * 3 + 1]);
  // true size, whichever way the palm faces: bone lengths with depth put back in
  const L3 = (lm, h, a, b, A) => Math.hypot((lm[(h * 21 + a) * 3] - lm[(h * 21 + b) * 3]) * A, lm[(h * 21 + a) * 3 + 1] - lm[(h * 21 + b) * 3 + 1], (lm[(h * 21 + a) * 3 + 2] - lm[(h * 21 + b) * 3 + 2]) * A * 0.8);
  const big = (lm, h, A) => L3(lm, h, 0, 5, A) + L3(lm, h, 0, 9, A) + L3(lm, h, 0, 17, A) + L3(lm, h, 5, 17, A);
  const inside = (p, q, A) => { const c = [0, 1].map((k) => q.reduce((s, v) => s + v[k], 0) / 4); const g = q.map((v) => [c[0] + (v[0] - c[0]) * 1.15, c[1] + (v[1] - c[1]) * 1.15]); let s = false; for (let i = 0, j = 3; i < 4; j = i++) if (g[i][1] > p[1] !== g[j][1] > p[1] && p[0] < ((g[j][0] - g[i][0]) * (p[1] - g[i][1])) / (g[j][1] - g[i][1]) + g[i][0]) s = !s; return s; };
  return {
    get state() { return { H, twist }; },
    update(t, d) {
      const A = aspect(), { lm, handOn, live, pins } = d, dt = 1 / 60;
      for (let h = 0; h < 2; h++) {
        const s = H[h], on = handOn[h] > 0.6; if (!on) { s.shut = false; s.tapOk = false; s.hist.length = 0; s.seen = -9; if (s.grab && handOn[h] < 0.05) release(s, t); continue; }
        if (s.seen < 0) s.seen = t; const size = Math.max(dist(lm, h, 0, 9, A), dist(lm, h, 5, 17, A) * 1.35, 0.02); s.size = size; s.gap = dist(lm, h, 4, 8, A) / size;
        s.tip = [(lm[(h * 21 + 4) * 3] + lm[(h * 21 + 8) * 3]) / 2, (lm[(h * 21 + 4) * 3 + 1] + lm[(h * 21 + 8) * 3 + 1]) / 2]; const palm = [lm[(h * 21 + 9) * 3], lm[(h * 21 + 9) * 3 + 1]];
        s.hist.push({ t, size, big: big(lm, h, A), gap: s.gap, tip: [...s.tip], palm }); while (s.hist.length > 2 && t - s.hist[0].t > 0.6) s.hist.shift();
        const was = s.shut; if (!s.shut && s.gap < SHUT) { s.shut = true; s.shutAt = t; } else if (s.shut && s.gap > OPEN) { s.shut = false; s.openAt = t; } if (s.gap > OPEN) s.lastOpen = t;
        if (!was && s.shut) onShut(h, t, d, A); else if (s.shut && !s.grab && t - s.shutAt < 0.35 && pins.length) tryGrab(h, t, d, A); if (was && !s.shut) onOpen(h, t, d, A);
      }
      const both = handOn[0] > 0.6 && handOn[1] > 0.6, up = both && H[0].gap > OPEN && H[1].gap > OPEN; if (up) steady += dt; else if (!both) steady = 0;
      // ---- steering wheel
      let want = 0; if (both && live.presence > 0.5 && live.shape?.angle != null) { let a = live.shape.angle; if (Math.abs(a) < 1.4) { const m = Math.max(0, Math.abs(a) - 0.2) / 0.65; want = Math.sign(a) * Math.min(1, m * m * (3 - 2 * Math.min(1, m))) * 0.75; } else want = twist; }
      twist += (want - twist) * 0.16; live.twist = Math.abs(twist) < 0.004 ? null : twist;
      // ---- push
      if (up && live.presence > 0.7 && steady > 0.35 && t - coolThrow > 1.6 && !H[0].grab && !H[1].grab) {
        const g = H.map((s) => { const old = s.hist.find((x) => t - x.t < 0.3), now = s.hist.at(-1); if (!old || t - old.t < 0.12) return { k: 0, v: 0, m: 9, f: 9 }; const k = Math.log(now.big / old.big); return { k, v: k / (t - old.t), m: Math.hypot((now.palm[0] - old.palm[0]) * A, now.palm[1] - old.palm[1]) / s.size, f: Math.abs(now.gap - old.gap) }; });
        if (g.every((x) => x.k > 0.16 && x.m < 0.75 && x.f < 0.35) && g[0].k + g[1].k > 0.42 && Math.abs(g[0].k - g[1].k) < 0.2 && live.shape.open > 0.03) { coolThrow = t; steady = 0; const c = live.shape.center, p = d.pin(live.shape.quad.map((q) => [...q]), { scale: 0.74, to: [c[0] + (c[0] - 0.5) * 0.06, Math.min(0.9, c[1] + 0.03)], move: true }); if (p) { live.hold = true; live.holdUntil = t * 1000 + 1300; emit('throw', p); } }
      }
      // ---- hanging panes
      for (const [h, s] of H.entries()) if (s.grab) { const g = s.grab, p = g.pin; if (p.leaving || !pins.includes(p)) { s.grab = null; two = null; continue; }
        const o = H[1 - h]; if (o.grab?.pin === p) { if (h === 0) { const v = [(o.tip[0] - s.tip[0]) * A, o.tip[1] - s.tip[1]], L = Math.hypot(...v), a = Math.atan2(v[1], v[0]), m = [(o.tip[0] + s.tip[0]) / 2, (o.tip[1] + s.tip[1]) / 2]; if (!two || two.p !== p || t - two.t0 < 0.13) two = { p, t0: two?.p === p ? two.t0 : t, L, a, m, s: p.goal.scale, g: p.goal.angle, c: [...p.goal.center] }; const before = (q) => q.hist.find((x) => t - x.t < 0.24)?.tip || q.tip, b0 = before(s), b1 = before(o), L0 = Math.hypot((b1[0] - b0[0]) * A, b1[1] - b0[1]);
            if (d.tear && !p.photo && t - two.t0 > 0.2 && L / Math.max(two.L, 0.03) > 1.3 && L / Math.max(L0, 0.03) > 1.35 && L - L0 > 0.8 * (s.size + o.size) / 2) { const r = d.tear(p, v); if (r) { [[o, r[0]], [s, r[1]]].forEach(([q, x]) => { x.goal.center = [x.center[0], x.center[1]]; q.grab = { pin: x, tip: [...q.tip], c: [...x.center] }; x.held = true; }); two = null; emit('tear', { a: r[1], b: r[0] }); continue; } }
            let da = a - two.a; da = Math.atan2(Math.sin(da), Math.cos(da)); p.goal.scale = Math.max(0.12, Math.min(4, (two.s * L) / Math.max(two.L, 0.03))); p.goal.angle = two.g + da; p.goal.center = [two.c[0] + m[0] - two.m[0], two.c[1] + m[1] - two.m[1]]; } }
        else { if (two?.p === p) { two = null; g.tip = [...s.tip]; g.c = [...p.goal.center]; } p.goal.center = [g.c[0] + s.tip[0] - g.tip[0], g.c[1] + s.tip[1] - g.tip[1]]; }
        p.held = true; live.hold = true; live.holdUntil = t * 1000 + 250; }
    },
    reset() { H.forEach((s) => { s.grab = null; s.hist.length = 0; }); two = null; twist = 0; },
  };
  function tryGrab(h, t, d, A) { // both hands may close a moment apart, so this is asked again for a third of a second
    const s = H[h], o = H[1 - h], other = d.handOn[1 - h] > 0.6; const free = !other || o.gap < 0.4 || o.grab || d.live.presence < 0.3;
    if (free) { const p = [...d.pins].reverse().find((x) => !x.leaving && inside(s.tip, x.shape.quad, A)); if (p) { s.grab = { pin: p, tip: [...s.tip], c: [...p.goal.center], t }; s.tapOk = false; emit('grab', { pin: p, hand: h }); return true; } } return false;
  }
  function onShut(h, t, d, A) {
    if (tryGrab(h, t, d, A)) return; const s = H[h], o = H[1 - h], other = d.handOn[1 - h] > 0.6;
    const pre = s.hist.filter((x) => t - x.t < 0.45), fast = pre.some((x) => x.gap > 0.62 && t - x.t < 0.3); const oh = o.hist.filter((x) => t - x.t < 0.4).map((x) => x.gap);
    // a tap is made while holding the frame: neither hand is travelling, as it would be in talk or sign
    const calm = [s, o].every((q) => { const a = q.hist.find((x) => t - x.t < 0.42), b = q.hist.at(-1); return a && Math.hypot((b.palm[0] - a.palm[0]) * A, b.palm[1] - a.palm[1]) < CALM * q.size; });
    s.tapOk = calm && other && fast && steady > 0.45 && d.live.presence > 0.6 && oh.length > 3 && Math.min(...oh) > 0.5; s.from = s.hist.at(-1).palm;
  }
  function onOpen(h, t, d, A) {
    const s = H[h], o = H[1 - h]; if (s.grab) return release(s, t); const held = t - s.shutAt, moved = Math.hypot((s.hist.at(-1).palm[0] - s.from?.[0]) * A, s.hist.at(-1).palm[1] - s.from?.[1]) / s.size;
    if (s.tapOk && held < 0.34 && o.gap > 0.5 && moved < 0.8 && t - coolTap > 0.12) { coolTap = t; emit('tap', { hand: h, dir: h ? 1 : -1, x: s.tip[0], y: s.tip[1] }); } s.tapOk = false;
  }
  function release(s, t) {
    const p = s.grab.pin, quick = t - s.grab.t < 0.32 && Math.hypot(s.tip[0] - s.grab.tip[0], s.tip[1] - s.grab.tip[1]) < 0.6 * s.size && !two; if (quick) p.goal.center = [...s.grab.c]; s.grab = null; p.held = false; if (H.some((x) => x.grab?.pin === p)) return; two = null; if (quick) return emit('stamp', p); const a = s.hist.find((x) => t - x.t < 0.12), b = s.hist.at(-1); const v = a && b && b.t > a.t ? [0, 1].map((k) => (b.tip[k] - a.tip[k]) / (b.t - a.t)) : [0, 0]; const sp = Math.hypot(...v);
    p.goal.center = p.goal.center.map((c, k) => c + (sp > 0.25 ? v[k] * 0.28 : 0)); const [x, y] = p.goal.center; if (x < -0.08 || x > 1.08 || y < -0.1 || y > 1.1 || p.goal.scale < 0.22) emit('delete', p); else emit('drop', p);
  }
}
