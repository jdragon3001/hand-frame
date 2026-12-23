// Depth Anything V2 small on WebGPU. 0 far .. 1 near, with a slowly moving scale so it does not pump.
const imp = new Function('u', 'return import(u)');
const W = 392, H = 224, N = W * H; let ort, ses, name, half, lo = null, hi = null; const cv = new OffscreenCanvas(W, H), g = cv.getContext('2d', { willReadFrequently: true });
const f16 = new Uint16Array(256 * 3); { const M = [0.485, 0.456, 0.406], S = [0.229, 0.224, 0.225]; const F = new Float32Array(1), U = new Uint32Array(F.buffer); for (let c = 0; c < 3; c++) for (let i = 0; i < 256; i++) { F[0] = (i / 255 - M[c]) / S[c]; const x = U[0], e = ((x >> 23) & 255) - 112; f16[c * 256 + i] = ((x >> 16) & 0x8000) | (e <= 0 ? 0 : (e << 10) | ((x >> 13) & 1023)); } }
const un16 = (h) => { const e = (h >> 10) & 31, m = h & 1023, s = h >> 15 ? -1 : 1; return s * (e ? 2 ** (e - 15) * (1 + m / 1024) : 2 ** -14 * (m / 1024)); };
const f32 = Float32Array.from(f16, un16);
async function run(frame) {
  g.drawImage(frame, 0, 0, W, H); frame.close?.(); const p = g.getImageData(0, 0, W, H).data, a = half ? new Uint16Array(N * 3) : new Float32Array(N * 3), T = half ? f16 : f32;
  for (let i = 0; i < N; i++) { a[i] = T[p[i * 4]]; a[i + N] = T[256 + p[i * 4 + 1]]; a[i + 2 * N] = T[512 + p[i * 4 + 2]]; }
  const r = await ses.run({ [name]: new ort.Tensor(half ? 'float16' : 'float32', a, [1, 3, H, W]) }); const o = r[ses.outputNames[0]], raw = o.data, d = o.type === 'float16' && raw instanceof Uint16Array ? Float32Array.from(raw, un16) : raw;
  const s = []; for (let i = 0; i < d.length; i += 37) s.push(d[i]); s.sort((x, y) => x - y); const l = s[(s.length * 0.03) | 0], h = s[(s.length * 0.985) | 0]; if (lo === null) { lo = l; hi = h; } else { lo += (l - lo) * 0.06; hi += (h - hi) * 0.06; }
  const out = new Uint8Array(N), k = 255 / Math.max(hi - lo, 1e-3); for (let i = 0; i < N; i++) out[i] = Math.max(0, Math.min(255, (d[i] - lo) * k)); return out;
}
onmessage = async ({ data: m }) => { try {
  if (m.type === 'init') {
    if (!navigator.gpu) throw new Error('this browser has no WebGPU'); ort = await imp('/wasm/ort/ort.webgpu.bundle.min.mjs'); ort.env.wasm.wasmPaths = '/wasm/ort/'; ort.env.wasm.numThreads = 1; ort.env.logLevel = 'error';
    ses = await ort.InferenceSession.create('/models/depth/dav2s_fp16.onnx', { executionProviders: ['webgpu'], graphOptimizationLevel: 'all' }); name = ses.inputNames[0]; half = JSON.stringify(ses.inputMetadata?.[0] || '').includes('float16');
    await run(new OffscreenCanvas(W, H)); lo = hi = null; return postMessage({ type: 'ready' });
  }
  const data = await run(m.frame); postMessage({ type: 'mask', data, w: W, h: H, t: m.t }, [data.buffer]); } catch (e) { postMessage({ type: 'error', message: String(e?.message || e) }); } };
