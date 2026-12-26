// MediaPipe hands in a worker. Frames come in, raw landmarks go out. Nothing leaves this computer.
import { HandLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
self.import ??= new Function('u', 'return import(u)'); // MediaPipe loads its wasm by a runtime import; Vite would refuse to touch a public file
const fetch0 = self.fetch.bind(self); // the library reports usage to Google; keep that at home
self.fetch = (u, o) => (/^https?:\/\/(?!127\.0\.0\.1|localhost)/.test(String(u?.url ?? u)) ? Promise.resolve(new Response('')) : fetch0(u, o));
const err = console.error.bind(console); console.error = (...a) => /^INFO:/.test(a[0]) || err(...a); // the library writes plain news as errors
let last = 0, on = 'GPU', seen = 0, again = 0; const kits = {}, took = { GPU: [], CPU: [] }, mid = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
/** The graphics chip is faster on a free Mac, the processor on a busy one. When it gets slow, both are timed on real hands and the faster one stays. */
function choose(ms) {
  if (!kits.GPU || !kits.CPU) return; const now = performance.now(), other = on === 'GPU' ? 'CPU' : 'GPU'; if (++seen > (ms > 70 ? 2 : 4)) { took[on].push(ms); if (took[on].length > 24) took[on].shift(); } // the first few after a change search the whole picture again
  if (took[on].length < (mid(took[on]) > 70 ? 6 : 24)) return; // at 300 ms an answer, 24 of them would be seven bad seconds
  if (took[other].length) { const better = mid(took[other]) < mid(took[on]) * .9; took[other] = []; again = now + 20000; if (better) { on = other; took[on] = []; seen = 0; } return; }
  if (now > again && mid(took[on]) > 24) { on = other; took[on] = []; seen = 0; }
}
const make = async (delegate) => { const files = await FilesetResolver.forVisionTasks('/wasm', true); files.wasmLoaderPath += '?' + delegate; // its loader works once for each address
  return HandLandmarker.createFromOptions(files, {
  baseOptions: { modelAssetPath: '/models/hand_landmarker.task', delegate }, runningMode: 'VIDEO', numHands: 2, minHandDetectionConfidence: 0.4, minHandPresenceConfidence: 0.4, minTrackingConfidence: 0.4 }); };
onmessage = async ({ data: m }) => {
  try {
    if (m.type === 'init') {
      try { kits.GPU = await make('GPU'); } catch (e) { console.warn('hand tracking falls back to the processor', e); }
      try { kits.CPU = await make('CPU'); } catch (e) { if (!kits.GPU) throw e; console.warn('no processor hand tracking', e); }
      on = kits.GPU ? 'GPU' : 'CPU';
      const c = new OffscreenCanvas(1280, 720); c.getContext('2d').fillRect(0, 0, 1280, 720); for (const k of Object.values(kits)) for (let i = 0; i < 3; i++) k.detectForVideo(c, ++last); // warm up
      return postMessage({ type: 'ready', backend: on });
    }
    const t0 = performance.now(); last = Math.max(last + 1, Math.round(m.t * 1000)); let r;
    try { r = kits[on].detectForVideo(m.frame, last); } finally { m.frame.close?.(); }
    const out = r.landmarks.map((l, i) => { const lm = new Float32Array(63), world = new Float32Array(63); l.forEach((p, j) => { lm[j * 3] = p.x; lm[j * 3 + 1] = p.y; lm[j * 3 + 2] = p.z; }); r.worldLandmarks[i].forEach((p, j) => { world[j * 3] = p.x; world[j * 3 + 1] = p.y; world[j * 3 + 2] = p.z; }); return { label: r.handedness[i][0].categoryName, score: r.handedness[i][0].score, lm, world }; });
    const ms = performance.now() - t0; if (out.length === 2) choose(ms);
    postMessage({ type: 'hands', id: m.id, t: m.t, ms, on, hands: out }, out.flatMap((h) => [h.lm.buffer, h.world.buffer]));
  } catch (e) { postMessage({ type: 'error', id: m.id, message: String(e?.message || e) }); }
};
