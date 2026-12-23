// Finds the speed and the beat of music from how much the sound jumps at each moment. Pure arithmetic, so it is tested without a page.
//   const t = createTempo(); t.push(nowMs, jump) each refresh;  t.period (ms, 0 = not sure), t.next (ms, when the next beat falls), t.sure 0..1
const HZ = 100, N = 800; // eight seconds, in hundredths
export function createTempo() {
  const buf = new Float32Array(N); let head = 0, clock = null, last = 0, count = 0, at = 0, agree = 0; const api = { period: 0, next: 0, sure: 0, push, reset() { buf.fill(0); clock = null; count = 0; api.period = api.sure = agree = 0; } };
  function push(now, jump) {
    if (clock == null || now - clock > 1500) { api.reset(); clock = now; last = jump; at = now; return; }
    const from = clock; while (clock + 10 <= now) { clock += 10; const v = last + ((jump - last) * (clock - from)) / Math.max(1, now - from); head = (head + 1) % N; buf[head] = v; count++; } last = jump;
    if (now - at > 400 && count > 320) { at = now; think(); } if (api.period) while (api.next <= now - api.period * 0.5) api.next += api.period;
  }
  function think() {
    const n = Math.min(count, N), x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = buf[(head - n + 1 + i + N * 2) % N]; // oldest first
    const y = new Float32Array(n); let run = 0; const W = 40; for (let i = 0; i < n; i++) { run += x[i] - (i >= W ? x[i - W] : 0); y[i] = Math.max(0, x[i] - (run / Math.min(i + 1, W)) * 1.15); } // only what stands out from the last half second
    const s = new Float32Array(n); for (let i = 2; i < n - 2; i++) s[i] = (y[i - 2] + 2 * y[i - 1] + 3 * y[i] + 2 * y[i + 1] + y[i + 2]) / 9; let e = 1e-9; for (let i = 0; i < n; i++) e += s[i] * s[i];
    const ac = (lag) => { const a = Math.floor(lag), f = lag - a; let r = 0; for (let i = a + 1; i < n; i++) r += s[i] * (s[i - a] * (1 - f) + s[i - a - 1] * f); return (r / e) * (n / (n - a)); };
    let best = 0, lag = 0; for (let L = 33; L <= 100; L += 0.5) { const p = Math.exp(-0.5 * (Math.log2(L / 54) / 0.75) ** 2); const v = p * (ac(L) + 0.7 * (4 * L < n * 0.8 ? ac(2 * L) : ac(L)) + 0.5 * (4 * L < n * 0.8 ? ac(4 * L) : ac(L))); if (v > best) { best = v; lag = L; } }
    let fine = 0; for (let L = lag - 1.2; L <= lag + 1.2; L += 0.1) { const v = ac(4 * L) + ac(2 * L) * 0.6; if (v > fine) { fine = v; best = L; } } lag = 4 * lag < n * 0.8 ? best : lag; const power = (ac(lag) + ac(2 * lag)) / 2;
    let top = 0, ph = 0, all = 0; for (let k = 0; k < lag; k++) { let v = 0; for (let i = n - 1 - k, w = 1; i > 0; i -= lag, w *= 0.93) { const a = Math.round(i); v += (s[a] || 0) * w; } all += v / lag; if (v > top) { top = v; ph = k; } } // where in the beat the weight falls, recent beats first
    const period = lag * 10, sure = Math.max(0, Math.min(1, (power - 0.12) / 0.3)) * Math.min(1, top / (all * 2.2 + 1e-9)), same = api.period && Math.abs(period / api.period - 1) < 0.04; agree = same ? agree + 1 : 0; api.sure = sure;
    if (sure < 0.25) { if (sure < 0.1) api.period = 0; return; } const hit = clock - ph * 10; if (same) { const e2 = ((hit - api.next) / period) % 1, d = e2 - Math.round(e2); api.next += d * period * 0.4; api.period += (period - api.period) * 0.4; } else if (!api.period || (api.odd = Math.abs(period / (api.other || 1) - 1) < 0.04 ? (api.odd || 0) + 1 : 0) >= 3) { api.period = period; api.next = hit; api.odd = 0; } api.other = period;
  }
  return api;
}
