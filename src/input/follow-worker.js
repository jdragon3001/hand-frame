// Turns camera pictures into small grey ones and follows the hands in them; see follow.js.
import { createFollower, pyramid } from './follow.js';
const f = createFollower(); let buf = null, small = null;
// Two ways to a small grey picture. A camera's picture lies in shared memory: copying its brightness plane takes 1-2 ms. A film's lies on the graphics chip, where the same copy can take 100 ms and shrinking first is far faster. So both are timed, and the faster one stays.
async function plane(v) {
  const n = Math.max(1, Math.round(v.displayWidth / 427)), size = v.allocationSize(); if (buf?.byteLength !== size) buf = new Uint8Array(size); const [{ offset, stride }] = await v.copyTo(buf), r = v.visibleRect, w = (r.width / n) | 0, h = (r.height / n) | 0, o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; const at = offset + y * n * stride + x * n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) s += buf[at + j * stride + i]; o[y * w + x] = s / (n * n); } return [o, w, h];
}
function shrink(v) {
  const n = Math.max(1, Math.round(v.displayWidth / 427)), w = (v.displayWidth / n) | 0, h = (v.displayHeight / n) | 0; if (small?.canvas.width !== w || small.canvas.height !== h) { small = new OffscreenCanvas(w, h).getContext('2d', { alpha: false }); small.imageSmoothingQuality = 'medium'; }
  small.drawImage(v, 0, 0, w, h); const d = small.getImageData(0, 0, w, h).data, o = new Float32Array(w * h); for (let i = 0, k = 0; k < o.length; i += 4, k++) o[k] = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]; return [o, w, h];
}
const took = { plane: [], shrink: [] }; let turn = 0;
async function grey(v) {
  const can = /^(NV12|I420)/.test(v.format || ''), mid = (k) => (took[k].length < 3 ? 0 : [...took[k]].sort((a, b) => a - b)[took[k].length >> 1]); let k = can && mid('plane') <= mid('shrink') ? 'plane' : 'shrink'; if (can && ++turn % 300 === 0) took[k === 'plane' ? 'shrink' : 'plane'].length = 0;
  const t = performance.now(), r = k === 'plane' ? await plane(v) : shrink(v); took[k].push(performance.now() - t); if (took[k].length > 9) took[k].shift(); return r;
}
const found = (m) => { try { f.found(m.id, m.hands); } catch (e) { console.warn('following hands:', e); f.reset(); } };
const jobs = []; let on = false;
onmessage = ({ data }) => { jobs.push(data); if (!on) work(); };
async function work() { on = true; while (jobs.length) { const m = jobs.shift(); if (m.type === 'found') { found(m); continue; } if (m.type === 'reset') { f.reset(); continue; }
  if (jobs.some((j) => j.type === 'frame')) { m.frame.close(); continue; } // fallen behind: only the newest picture counts
  const t0 = performance.now(); let hands = [], failed = null; try { const [px, w, h] = await grey(m.frame); while (jobs[0]?.type === 'found') found(jobs.shift()); hands = f.picture(m.id, m.t, pyramid(px, w, h), m.frame.displayWidth / m.frame.displayHeight); } catch (e) { failed = String(e?.message || e); console.warn('following hands:', e); f.reset(); } finally { m.frame.close(); }
  postMessage({ way: took.plane.length > 5 ? 'plane' : 'shrink', id: m.id, t: m.t, failed, ms: performance.now() - t0, hands: hands.map((h) => ({ label: h.label, score: h.score, lm: h.lm, trust: h.trust })) }); } on = false; }
