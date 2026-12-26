// Identity by continuity, One Euro per point with velocity, coasting and fading. A hand that leaves while the other stays keeps its place in the pane:
// `hold` (0..1) says that its corners still count, though `presence` says that there is no hand to draw.
const EDGE = 0.05, MIDDLE = 3, BOTH = 0.35; // s: how long a hand lost in the middle of the picture is waited for, and both hands together
const N = 21;
export class HandFilter {
  constructor({ aspect = 16 / 9, mirror = true, minCutoff = 1.6, beta = 60, dCutoff = 3 } = {}) { Object.assign(this, { aspect, mirror, minCutoff, beta, dCutoff }); this.slots = [this.make(0), this.make(1)]; this.out = this.slots.map((s) => ({ on: false, presence: 0, lm: new Float32Array(63), vel: [0, 0], scale: 0, pinch: 0, state: 'gone', id: 0, hold: 0 })); this.t = -1; this.slow = 1 / 30; }
  make() { return { live: false, seen: -1, x: new Float32Array(63), v: new Float32Array(63), since: 0, id: 0, scale: 0.1, label: '', hold: 0, off: null, offAt: 0 }; }
  dist(a, b, i = 0, j = i) { return Math.hypot((a[i * 3] - b[j * 3]) * this.aspect, a[i * 3 + 1] - b[j * 3 + 1]); }
  nearEdge(s) { let n = 0; for (let i = 0; i < N; i++) { const x = s.x[i * 3] + s.v[i * 3] * 0.05, y = s.x[i * 3 + 1] + s.v[i * 3 + 1] * 0.05; if (x < EDGE || x > 1 - EDGE || y < EDGE || y > 1 - EDGE) n++; } return n > 1; }
  update(t, hands) {
    if (!(t > this.t)) t = this.t + 1e-3; if (this.t >= 0) { const gap = Math.min(2, t - this.t); this.slow += (gap - this.slow) * (gap > this.slow ? 0.7 : 0.2); } const lost = Math.min(2.2, Math.max(0.6, this.slow * 2.2)); /* on a very busy Mac the finder answers once a second: then a hand unseen for that long is still the same hand */ const dt = this.t < 0 ? 1 / 30 : Math.min(0.2, t - this.t); this.t = t;
    let hs = hands.filter((h) => h.lm.length === 63 && h.lm.every(Number.isFinite)); const size = (l) => Math.max(this.dist(l, l, 0, 9), this.dist(l, l, 5, 17) * 1.35, 0.02);
    if (hs.length > 1) { hs.sort((a, b) => b.score - a.score); const keep = [hs[0]]; for (const h of hs.slice(1)) if (keep.length < 2 && keep.every((k) => { let m = 0; for (let i = 0; i < N; i++) m += this.dist(h.lm, k.lm, i); return m / N > size(k.lm) * 0.35; })) keep.push(h); hs = keep; }
    const cost = (s, h) => { if (t - s.seen > lost && !(s.hold > 0.5)) return null; let m = 0; for (const i of [0, 5, 9, 17]) { const go = t - s.seen > lost ? 0 : dt, q = [s.x[i * 3] + s.v[i * 3] * go, s.x[i * 3 + 1] + s.v[i * 3 + 1] * go]; m += Math.hypot((h.lm[i * 3] - q[0]) * this.aspect, h.lm[i * 3 + 1] - q[1]); } return m / 4 + (h.label === s.label ? 0 : s.scale * 0.4); };
    const S = this.slots, first = (h) => ((h.lm[27] < 0.5) !== this.mirror ? 0 : 1); let pick = [null, null];
    if (hs.length === 2) { const c = (a, b) => (a ?? 0.25) + (b ?? 0.25); const A = [cost(S[0], hs[0]), cost(S[1], hs[1])], B = [cost(S[0], hs[1]), cost(S[1], hs[0])]; const known = [...A, ...B].some((x) => x != null);
      const straight = known ? c(...A) <= c(...B) : (hs[0].lm[27] < hs[1].lm[27]) !== this.mirror; pick = straight ? [hs[0], hs[1]] : [hs[1], hs[0]]; }
    else if (hs.length === 1) { const a = cost(S[0], hs[0]), b = cost(S[1], hs[0]); const k = a == null && b == null ? first(hs[0]) : (a ?? 9) <= (b ?? 9) ? 0 : 1; const best = k ? b : a; pick[best != null && best > 0.45 ? first(hs[0]) : k] = hs[0]; }
    if (pick.some((h, k) => h && S[k].hold > 0.3 && (cost(S[k], h) ?? 9) > 0.25)) this.uncross = t + 1; // a leap no hand makes: who is who is open again
    // a hand that comes back beside one that stayed takes the free place, whatever it is called; and nobody comes back with crossed arms
    if (hs.length === 2 && pick[0] && pick[1]) { const away = S.map((s) => s.hold > 0.3 && t - s.seen > 0.12), x = (h) => (this.mirror ? -1 : 1) * h.lm[27]; if ((away[0] || away[1] || this.uncross > t) && x(pick[0]) > x(pick[1]) + 0.05) { pick.reverse(); if (!(away[0] && away[1])) { S.reverse(); this.out.forEach((o, k) => S[k].shown = Float32Array.from(o.lm)); } this.uncross = 0; } }
    if (hs.length === 1 && S.some((s) => s.hold > 0.3 && t - s.seen > 0.12) || S.every((s) => t - s.seen > lost)) this.uncross = t + 1;
    S.forEach((s, k) => { const h = pick[k]; if (!h) return void (s.live = false);
      const face = (l) => ((l[15] - l[0]) * (l[52] - l[1]) - (l[51] - l[0]) * (l[16] - l[1])) * this.aspect / size(l) ** 2, was = face(s.x), is = face(h.lm); // which way the palm looks; turning round goes through edge-on (0), it cannot jump. (The finder's own left/right name flickers and is no help.)
      if (t - s.seen < 0.3 && was * is < 0 && Math.min(Math.abs(was), Math.abs(is)) > 0.2) { // a hand cannot become the other hand: half out of the picture, the finder sometimes mirrors it. Keep its shape and only carry it along, for half a second at most
        let far = 0; const sz = size(s.x); for (const i of [4, 8, 20]) far += Math.hypot((h.lm[i * 3] - s.x[i * 3]) * this.aspect, h.lm[i * 3 + 1] - s.x[i * 3 + 1]) / 3;
        if (far > 0.45 * sz && t - (s.odd ??= t) < 0.5) { const c = (l, k) => (l[k] + l[15 + k] + l[27 + k] + l[39 + k] + l[51 + k]) / 5; for (const k of [0, 1]) { const by = c(h.lm, k) - c(s.x, k); for (let i = 0; i < N; i++) { s.x[i * 3 + k] += by; s.v[i * 3 + k] *= 0.5; } } s.seen = t; s.live = true; return; } }
      s.odd = null;
      const fresh = t - s.seen > lost; s.gap = t - s.seen; if (s.shown || (s.hold > 0.3 && s.gap > 0.12)) { const from = s.shown || this.out[k].lm; s.off = Float32Array.from(from, (v, i) => v - h.lm[i]); s.offAt = t; s.shown = null; if (!fresh) { s.x.set(h.lm); s.v.fill(0); } } if (fresh) { s.x.set(h.lm); s.v.fill(0); s.odd = null; s.id++; s.since = t; s.scale = size(h.lm); s.rise = 0; }
      else { const d = Math.min(0.2, t - s.seen); for (let i = 0; i < 63; i++) { if (i % 3 === 2) { s.x[i] += (h.lm[i] - s.x[i]) * 0.5; continue; }
          const dx = (h.lm[i] - s.x[i]) / Math.max(d, t - s.seen), ad = 1 / (1 + 1 / (2 * Math.PI * this.dCutoff * d)); s.v[i] += (dx - s.v[i]) * ad; }
        for (let i = 0; i < N; i++) { const sp = Math.hypot(s.v[i * 3] * this.aspect, s.v[i * 3 + 1]); const fc = this.minCutoff + this.beta * sp, a = 1 / (1 + 1 / (2 * Math.PI * fc * d)); for (const j of [i * 3, i * 3 + 1]) s.x[j] += (h.lm[j] - s.x[j]) * a; }
        s.scale += (size(h.lm) - s.scale) * 0.3; }
      s.seen = t; s.live = true; s.label = h.label; });
  }
  sample(t) {
    const step = Math.min(0.1, Math.max(0, t - (this.at ?? t))); this.at = t; const quiet = Math.min(...this.slots.map((s) => (s.seen < 0 ? 99 : t - s.seen))), slack = Math.max(0, this.slow - 0.05) * 2; // s since any hand was seen
    this.slots.forEach((s, k) => { const o = this.out[k], ago = Math.max(0, t - s.seen); o.id = s.id; o.scale = s.scale;
      const edge = s.seen >= 0 && this.nearEdge(s), keep = s.seen >= 0 && quiet < BOTH + slack && (ago < 0.12 + slack || edge || ago < MIDDLE); s.hold = keep ? Math.min(1, s.hold + step / 0.06) : Math.max(0, s.hold - step / 0.45); if (s.live && ago < 0.05) s.hold = Math.max(s.hold, 0.05); o.hold = s.hold;
      if (s.seen < 0) return; const T = edge && ago > 0.05 ? 0.14 : 0.09, lead = T * (1 - Math.exp(-ago / T)), back = s.off ? Math.exp(-Math.max(0, t - s.offAt) / 0.07) : 0; if (back < 0.01) s.off = null;
      // the hand moves on as it went, a little beyond the edge and no further
      const mean = [0, 1].map((j) => { let m = 0; for (const i of [0, 5, 9, 17]) m += s.v[i * 3 + j] / 4; return m; }), away = ago > 0.12; for (let i = 0; i < 63; i++) { const j = i % 3; o.lm[i] = s.x[i] + (j === 2 ? 0 : (away ? mean[j] : s.v[i]) * lead) + (s.off ? s.off[i] * back : 0); } if (away) for (const j of [0, 1]) { const c = (s.x[12 + j] + s.x[24 + j]) / 2 + mean[j] * lead, to = Math.min(Math.max(1.1, (s.x[12 + j] + s.x[24 + j]) / 2), Math.max(Math.min(-0.1, (s.x[12 + j] + s.x[24 + j]) / 2), c)); for (let i = 0; i < N; i++) o.lm[i * 3 + j] += to - c; }
      const grow = Math.min(1, (s.seen - s.since) / 0.1 + 0.3), hide = Math.min(1, Math.max(0, (ago - (s.live ? Math.min(2.5, Math.max(0.7, this.slow * 2.5)) : 0.1)) / 0.35)); o.presence = grow * (1 - hide); o.on = o.presence > 0; o.state = !o.on ? 'gone' : s.live ? 'live' : 'coast';
      o.vel[0] = s.v[27]; o.vel[1] = s.v[28]; const g = this.dist(o.lm, o.lm, 4, 8) / s.scale; o.pinch = Math.min(1, Math.max(0, 1 - (g - 0.18) / 0.5)); });
    return this.out;
  }
}
