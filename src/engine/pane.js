// The pane's shape and the perspective of a picture stuck to it. All points are stage uv (y up); `aspect` = stage w/h.
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], add = (a, b) => [a[0] + b[0], a[1] + b[1]], mul = (a, s) => [a[0] * s, a[1] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1], len = (a) => Math.hypot(a[0], a[1]), lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Matrix (column-major, for GLSL) from square-unit stage points to 0..1 on quad [TL, TR, BR, BL]. */
export function quadToUnit([tl, tr, br, bl]) {
  // unit square -> quad (Heckbert), corners (0,0)=bl (1,0)=br (1,1)=tr (0,1)=tl
  const [x0, y0] = bl, [x1, y1] = br, [x2, y2] = tr, [x3, y3] = tl;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1 || 1e-9;
  const g = (dx3 * dy2 - dx2 * dy3) / den, h = (dx1 * dy3 - dx3 * dy1) / den;
  const m = [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h, 1];
  const [a, b, c, d, e, f, p, q, r] = m;
  const A = e * r - f * q, B = c * q - b * r, C = b * f - c * e, D = f * p - d * r, E = a * r - c * p, F = c * d - a * f, G = d * q - e * p, H = b * p - a * q, I = a * e - b * d;
  const k = 1 / (a * A + b * D + c * G || 1e-9);
  return new Float32Array([A * k, D * k, G * k, B * k, E * k, H * k, C * k, F * k, I * k]);
}

/**
 * Turns the four finger tips into a pane. The SHAPE is always exactly the tips. The PICTURE is mapped on a slightly
 * larger sheet when a side is nearly shut, so it is cut off by the closing pane instead of being crushed into a point.
 */
export class PaneShape {
  constructor() { this.up = [0, 1]; this.minSide = 0.42; }
  /** @param tips [leftIndex, rightIndex, rightThumb, leftThumb] in stage uv */
  update(tips, aspect) {
    const q = tips.map(([x, y]) => [x * aspect, y]);
    const [li, ri, rt, lt] = q;
    const ml = mul(add(li, lt), 0.5), mr = mul(add(ri, rt), 0.5);
    let axis = sub(mr, ml); const width = Math.max(len(axis), 1e-4); axis = mul(axis, 1 / width);
    const sl = sub(li, lt), sr = sub(ri, rt), L = len(sl), R = len(sr);
    // "up" of the sheet: the open sides vote; remembered through shut or fully twisted moments
    const vote = add(sl, sr), v = len(vote), n = [-axis[1], axis[0]];
    const side = dot(this.up, n) >= 0 ? 1 : -1;
    if (v > 0.02) {
      const want = mul(vote, 1 / v), k = smooth(0.02, 0.12, v) * 0.5;
      const u = [lerp(this.up[0], want[0], k), lerp(this.up[1], want[1], k)], ul = len(u);
      if (ul > 0.05) this.up = mul(u, 1 / ul); else this.up = mul(n, side);
    }
    let u = this.up; // keep it away from lying along the axis
    const along = dot(u, axis); if (Math.abs(along) > 0.85) { const p = sub(u, mul(axis, along)); const pl = len(p); u = pl > 1e-3 ? mul(add(mul(p, 0.527 / pl), mul(axis, 0.85 * Math.sign(along))), 1) : mul(n, side); }
    const hl = dot(sl, u), hr = dot(sr, u), big = Math.max(hl, hr, 0.02);
    const need = Math.max(big * this.minSide, Math.min(0.3 * width, 0.14)); // shortest side the picture may have
    const k = need * 0.15, grow = (s, h) => (need - h <= -k ? s : add(s, mul(u, softplus(need - h, k))));
    const sL = grow(sl, hl), sR = grow(sr, hr);
    const map = [add(ml, mul(sL, 0.5)), add(mr, mul(sR, 0.5)), sub(mr, mul(sR, 0.5)), sub(ml, mul(sL, 0.5))];
    const area = Math.abs(polyArea(q));
    this.quad = tips; this.map = map; this.inv = quadToUnit(map);
    this.center = [(ml[0] + mr[0]) / 2 / aspect, (ml[1] + mr[1]) / 2];
    this.angle = Math.atan2(axis[1], axis[0]);
    this.width = width; this.height = (len(sL) + len(sR)) / 2; this.sheetAspect = width / Math.max(this.height, 1e-3);
    this.openL = L; this.openR = R; this.open = smooth(0.0, 0.25, Math.sqrt(area)); this.area = area;
    return this;
  }
}
const softplus = (m, s) => (m > s ? m : ((m + s) * (m + s)) / (4 * s)); // eases from 0 at m=-s to m at m=s
const polyArea = (q) => q.reduce((a, p, i) => { const b = q[(i + 1) % 4]; return a + (p[0] * b[1] - b[0] * p[1]) / 2; }, 0);
