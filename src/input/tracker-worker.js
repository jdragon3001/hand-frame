// MediaPipe hands in a worker. Frames come in, raw landmarks go out. Nothing leaves this computer.
import { HandLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
self.import ??= new Function('u', 'return import(u)'); // MediaPipe loads its wasm by a runtime import; Vite would refuse to touch a public file
const fetch0 = self.fetch.bind(self); // the library reports usage to Google; keep that at home
self.fetch = (u, o) => (/^https?:\/\/(?!127\.0\.0\.1|localhost)/.test(String(u?.url ?? u)) ? Promise.resolve(new Response('')) : fetch0(u, o));
let hands = null, last = 0;
const make = async (delegate) => HandLandmarker.createFromOptions(await FilesetResolver.forVisionTasks('/wasm', true), {
  baseOptions: { modelAssetPath: '/models/hand_landmarker.task', delegate }, runningMode: 'VIDEO', numHands: 2, minHandDetectionConfidence: 0.4, minHandPresenceConfidence: 0.4, minTrackingConfidence: 0.4 });
onmessage = async ({ data: m }) => {
  try {
    if (m.type === 'init') {
      let backend = 'GPU'; try { hands = await make('GPU'); } catch (e) { console.warn('hand tracking falls back to the processor', e); backend = 'CPU'; hands = await make('CPU'); }
      const c = new OffscreenCanvas(1280, 720); c.getContext('2d').fillRect(0, 0, 1280, 720); for (let i = 0; i < 3; i++) hands.detectForVideo(c, ++last); // warm up
      return postMessage({ type: 'ready', backend });
    }
    const t0 = performance.now(); last = Math.max(last + 1, Math.round(m.t * 1000)); let r;
    try { r = hands.detectForVideo(m.frame, last); } finally { m.frame.close?.(); }
    const out = r.landmarks.map((l, i) => { const lm = new Float32Array(63), world = new Float32Array(63); l.forEach((p, j) => { lm[j * 3] = p.x; lm[j * 3 + 1] = p.y; lm[j * 3 + 2] = p.z; }); r.worldLandmarks[i].forEach((p, j) => { world[j * 3] = p.x; world[j * 3 + 1] = p.y; world[j * 3 + 2] = p.z; }); return { label: r.handedness[i][0].categoryName, score: r.handedness[i][0].score, lm, world }; });
    postMessage({ type: 'hands', id: m.id, t: m.t, ms: performance.now() - t0, hands: out }, out.flatMap((h) => [h.lm.buffer, h.world.buffer]));
  } catch (e) { postMessage({ type: 'error', id: m.id, message: String(e?.message || e) }); }
};
