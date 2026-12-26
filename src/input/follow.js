// The finder needs two or three pictures' time for one answer. In between, the hands are followed from picture to picture by what they look like
// (Lucas-Kanade on small grey pictures), so every camera picture can be shown at once with the hands where they are in it.
// Pure logic: grey pictures and found hands in, hands out. Points are camera space 0..1, top-left, x y z for 21 joints.
const N = 21, LEVELS = 4, R = 5, KEEP = 45;
// joints alone are few and the tips lie on the outline, so points inside the palm and fingers help to carry the hand
const MORE = [[0, 5], [0, 9], [0, 13], [0, 17], [5, 9], [9, 13], [13, 17], [5, 6], [9, 10], [13, 14], [17, 18], [6, 7], [10, 11], [2, 3], [1, 5]];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/** Halves the picture until it is tiny. */
export function pyramid(px, w, h) {
  const p = [{ px, w, h }]; for (let l = 1; l < LEVELS; l++) { const a = p[l - 1], W = a.w >> 1, H = a.h >> 1, o = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0, i = y * 2 * a.w; x < W; x++, i += 2) o[y * W + x] = (a.px[i] + a.px[i + 1] + a.px[i + a.w] + a.px[i + a.w + 1]) / 4; p.push({ px: o, w: W, h: H }); } return p;
}
const T = new Float32Array((2 * R + 1) ** 2), GX = new Float32Array(T.length), GY = new Float32Array(T.length);
const at = (g, x, y) => { x = clamp(x, 0, g.w - 1.001); y = clamp(y, 0, g.h - 1.001); const i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * g.w + i; return (g.px[k] * (1 - u) + g.px[k + 1] * u) * (1 - v) + (g.px[k + g.w] * (1 - u) + g.px[k + g.w + 1] * u) * v; };
/** Where the spot (x, y) of picture a has gone in b, in parts of the picture; [dx, dy] is a first guess. Gives [dx, dy, trust 0..1]. */
function flow(a, b, x, y, dx, dy) {
  let ok = 0; for (let l = LEVELS - 1; l >= 0; l--) {
    const A = a[l], B = b[l], cx = x * A.w - 0.5, cy = y * A.h - 0.5; let gxx = 1e-3, gxy = 0, gyy = 1e-3, n = 0;
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++, n++) { const X = cx + i, Y = cy + j; T[n] = at(A, X, Y); const gx = (at(A, X + 1, Y) - at(A, X - 1, Y)) / 2, gy = (at(A, X, Y + 1) - at(A, X, Y - 1)) / 2; GX[n] = gx; GY[n] = gy; gxx += gx * gx; gxy += gx * gy; gyy += gy * gy; }
    const det = gxx * gyy - gxy * gxy, small = (gxx + gyy - Math.sqrt((gxx - gyy) ** 2 + 4 * gxy * gxy)) / 2 / n; if (small < 0.4) { if (!l) ok = 0; continue; } // nothing there to hold on to: keep the coarser answer
    let u = dx * A.w, v = dy * A.h, res = 0; for (let it = 0; it < 7; it++) { let ex = 0, ey = 0; res = 0; n = 0; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++, n++) { const d = at(B, cx + i + u, cy + j + v) - T[n]; ex += d * GX[n]; ey += d * GY[n]; res += Math.abs(d); } const sx = clamp((gyy * ex - gxy * ey) / det, -R, R), sy = clamp((gxx * ey - gxy * ex) / det, -R, R); u -= sx; v -= sy; if (sx * sx + sy * sy < 4e-4) break; }
    dx = u / A.w; dy = v / A.h; if (!l) { res /= n; ok = clamp(1.4 - res / 14, 0, 1) * clamp(small / 4, 0.1, 1); }
  } return [dx, dy, ok];
}
const size = (l, A) => Math.max(Math.hypot((l[0] - l[27]) * A, l[1] - l[28]), Math.hypot((l[15] - l[51]) * A, l[16] - l[52]) * 1.35, 0.02);
/** Carries one hand from picture a to b. The hand moves as a whole (shift, turn, size), with every joint free to differ a little. */
export function carry(hand, a, b, A) {
  const l = hand.lm, s = size(l, A), P = []; for (let i = 0; i < N; i++) P.push([l[i * 3], l[i * 3 + 1]]); for (const [i, j] of MORE) P.push([(l[i * 3] + l[j * 3]) / 2, (l[i * 3 + 1] + l[j * 3 + 1]) / 2]);
  const go = P.map(([x, y]) => { if (x < 0.005 || x > 0.995 || y < 0.005 || y > 0.995) return null; const r = flow(a, b, x, y, ...hand.v); return r[2] > 0.05 ? r : null; }), seen = go.filter(Boolean).length, inside = P.filter(([x, y]) => x > 0 && x < 1 && y > 0 && y < 1).length / P.length;
  const lost = { ...hand, lm: Float32Array.from(l), trust: 0, inside, v: [hand.v[0] * 0.6, hand.v[1] * 0.6] }; for (let i = 0; i < N; i++) for (const k of [0, 1]) lost.lm[i * 3 + k] += lost.v[k]; if (seen < 6) return lost;
  const mid = (k) => { const v = go.filter(Boolean).map((g) => g[k]).sort((x, y) => x - y); return v[v.length >> 1]; }; let m = [1, 0, mid(0) * A, mid(1)], cx = 0, cy = 0, good = 0; // x' = c + m0*d - m1*d' + shift
  for (let it = 0; it < 6; it++) { const w = go.map((g, i) => { if (!g) return 0; const X = (P[i][0] - cx) * A, Y = P[i][1] - cy, ex = (P[i][0] + g[0] - cx) * A - (m[0] * X - m[1] * Y + m[2]), ey = P[i][1] + g[1] - cy - (m[1] * X + m[0] * Y + m[3]); return g[2] / (1 + (Math.hypot(ex, ey) / (0.05 * s)) ** 2) ** 2; }); let W = 0, mx = 0, my = 0, qx = 0, qy = 0; go.forEach((g, i) => { if (!g) return; W += w[i]; mx += w[i] * P[i][0]; my += w[i] * P[i][1]; qx += w[i] * (P[i][0] + g[0]); qy += w[i] * (P[i][1] + g[1]); }); if (W < 1e-6) return lost; mx /= W; my /= W; qx /= W; qy /= W;
    let c = 0, d = 0, e = 1e-9; go.forEach((g, i) => { if (!g) return; const X = (P[i][0] - mx) * A, Y = P[i][1] - my, U = (P[i][0] + g[0] - qx) * A, V = P[i][1] + g[1] - qy; c += w[i] * (X * U + Y * V); d += w[i] * (X * V - Y * U); e += w[i] * (X * X + Y * Y); }); const pull = 0.02 * W * s * s; c = (c + pull) / (e + pull); d /= e + pull; const k = Math.hypot(c, d), kk = clamp(k, 0.8, 1.25) / Math.max(k, 1e-6); cx = mx; cy = my; m = [c * kk, d * kk, (qx - mx) * A, qy - my]; }
  const out = Float32Array.from(l), move = (x, y) => { const X = (x - cx) * A, Y = y - cy; return [cx + (m[0] * X - m[1] * Y + m[2]) / A, cy + m[1] * X + m[0] * Y + m[3]]; }; P.forEach(([x, y], i) => { const q = move(x, y), g = go[i], far = g ? Math.hypot((x + g[0] - q[0]) * A, y + g[1] - q[1]) / s : 9; if (g && far < 0.12) good++; if (i >= N) return; const own = g ? 0.75 * g[2] * clamp(1.6 - far / 0.12, 0, 1) : 0; out[i * 3] = q[0] + (g ? own * (x + g[0] - q[0]) : 0); out[i * 3 + 1] = q[1] + (g ? own * (y + g[1] - q[1]) : 0); });
  const trust = good / Math.max(seen, 12); if (trust < 0.3) return { ...lost, trust }; const c = move(l[27], l[28]), v = [c[0] - l[27], c[1] - l[28]]; return { ...hand, lm: out, trust, inside, v, pace: Math.max(Math.hypot(v[0] * A, v[1]) / s, (hand.pace || 0) * CALM) };
}

const SLOW = 0.05, CALM = 0.7, LEAST = 0.1; // hand sizes a picture; how much of its pace a hand keeps for the next picture; the smallest share a finder answer has
export function createFollower() {
  let ring = [], tracks = [], aspect = 16 / 9, serial = 0, answered = 0, every = 0.05; const hold = () => Math.min(1.5, Math.max(0.6, every * 2.5)); // s: a hand the finder misses, but whose looks still move along, lives on for so long; longer when a busy Mac makes the finder slow
  const far = (p, q) => { let m = 0; for (const i of [0, 5, 9, 13, 17]) m += Math.hypot((p[i * 3] - q[i * 3]) * aspect, p[i * 3 + 1] - q[i * 3 + 1]); return m / 5; };
  // The finder trails and wobbles on a hand that moves fast (3-10 % of the picture), following does not (0.2 % a picture). So the faster the hand, the less a finder answer may shift it.
  const settle = (o, lm) => { const pace = o.pace || 0, g = o.trust < 0.6 ? 1 : 1 / (1 + (pace / SLOW) ** 2); const G = Math.max(g, LEAST); return Float32Array.from(lm, (x, i) => (i % 3 === 2 ? x : o.lm[i] + G * (x - o.lm[i]))); };
  const alive = (h, t) => h.trust > 0.3 && h.inside > 0.2 && answered - h.found < hold() && t - h.found < 2.5;
  return {
    /** The next picture. Gives the hands in it. */
    picture(id, t, pyr, A) {
      aspect = A; const last = ring.at(-1); if (last && last.pyr[0].w !== pyr[0].w) { ring = []; tracks = []; } const prev = ring.at(-1);
      if (prev) tracks = tracks.map((h) => carry(h, prev.pyr, pyr, A)).filter((h) => h.fresh-- > 0 || alive(h, t)); ring.push({ id, t, pyr, tracks }); if (ring.length > KEEP) ring.shift(); return tracks;
    },
    /** What the finder saw in an earlier picture, brought up to the newest one. */
    found(id, hands) {
      let k = -1; ring.forEach((r, i) => { if (k < 0 || Math.abs(r.id - id) < Math.abs(ring[k].id - id)) k = i; }); if (k < 0 || Math.abs(ring[k].id - id) > 15) return tracks; /* on a busy Mac that very picture may have been skipped: then its neighbour */ const then = ring[k]; if (answered) every += (Math.min(2, then.t - answered) - every) * 0.4; answered = then.t; const left = new Set(then.tracks.map((h) => h.key)), now = [];
      // on a blurred picture the finder can put both hands on one: the answer nearer to a hand that was there counts
      const home = (h) => Math.min(9, ...then.tracks.map((o) => far(h.lm, o.lm))); hands = [...hands].sort((p, q) => home(p) - home(q) || q.score - p.score).filter((h, i, all) => !all.slice(0, i).some((p) => far(h.lm, p.lm) < 0.7 * size(p.lm, aspect)));
      const pairs = []; for (const h of hands) for (const o of then.tracks) { const d = far(h.lm, o.lm) / size(o.lm, aspect); if (d < 1.1) pairs.push([d, h, o]); } pairs.sort((a, b) => a[0] - b[0]); const used = new Map(); for (const [, h, o] of pairs) if (!used.has(h) && left.has(o.key)) { used.set(h, o); left.delete(o.key); }
      for (const h of hands) { const o = used.get(h), odd = o && o.trust > 0.6 && far(h.lm, o.lm) > 0.5 * size(o.lm, aspect) ? (o.odd || 0) + 1 : 0; let q = { odd, key: o?.key ?? ++serial, label: h.label, score: h.score, lm: odd && odd < 4 ? Float32Array.from(o.lm) /* one far-off answer is a mistake, four in a row are not */ : o ? settle(o, h.lm) : Float32Array.from(h.lm), found: then.t, trust: 1, inside: 1, fresh: 1, v: o ? [...o.v] : [0, 0], pace: o?.pace || 0 }; const path = [q]; for (let i = k + 1; i < ring.length; i++) path.push((q = carry(q, ring[i - 1].pyr, ring[i].pyr, aspect))); now.push(path); }
      const t = ring.at(-1).t, over = (h) => now.some((p) => far(h.lm, p.at(-1).lm) < 0.5 * size(h.lm, aspect)), kept = tracks.filter((h) => left.has(h.key) && alive(h, t) && !over(h)).slice(0, Math.max(0, 2 - now.length)); // missed by the finder, still followed
      ring.forEach((r, i) => { if (i >= k) r.tracks = [...now.map((p) => p[i - k]), ...r.tracks.filter((h) => kept.some((x) => x.key === h.key))]; }); return (tracks = ring.at(-1).tracks);
    },
    reset() { ring = []; tracks = []; },
  };
}
