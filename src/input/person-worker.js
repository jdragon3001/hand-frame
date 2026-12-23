import { ImageSegmenter, FilesetResolver } from '@mediapipe/tasks-vision';
self.import ??= new Function('u', 'return import(u)');
const fetch0 = self.fetch.bind(self); self.fetch = (u, o) => (/^https?:\/\/(?!127\.0\.0\.1|localhost)/.test(String(u?.url ?? u)) ? Promise.resolve(new Response('')) : fetch0(u, o));
let seg, last = 0;
onmessage = async ({ data: m }) => { try {
  if (m.type === 'init') { seg = await ImageSegmenter.createFromOptions(await FilesetResolver.forVisionTasks('/wasm', true), { baseOptions: { modelAssetPath: '/models/masks/selfie_multiclass_256x256.tflite', delegate: 'GPU' }, runningMode: 'VIDEO', outputConfidenceMasks: true, outputCategoryMask: false }); return postMessage({ type: 'ready' }); }
  last = Math.max(last + 1, Math.round(m.t * 1000)); const r = seg.segmentForVideo(m.frame, last), bg = r.confidenceMasks[0], a = bg.getAsFloat32Array(), out = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) out[i] = 255 * (1 - a[i]); const w = bg.width, h = bg.height; r.close();
  postMessage({ type: 'mask', data: out, w, h, t: m.t }, [out.buffer]); } catch (e) { postMessage({ type: 'error', message: String(e?.message || e) }); } finally { m.frame?.close(); } };
