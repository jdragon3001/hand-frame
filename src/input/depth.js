/** How near everything is, in a worker. onDepth({data: Uint8Array 0 far..255 near, w, h, t}), camera space, top row first. At most 15 a second, so the picture stays at 60. */
export function createDepth({ onDepth, everyMs = 66 }) {
  const w = new Worker(new URL('./depth-worker.js', import.meta.url), { type: 'module' }); let busy = false, last = -1e9;
  const api = { get busy() { return busy || performance.now() - last < everyMs; }, send(frame, t) { if (api.busy) return false; busy = true; last = performance.now(); w.postMessage({ type: 'frame', frame, t }, [frame]); return true; }, close: () => w.terminate() };
  return new Promise((ok, no) => { w.onerror = (e) => no(new Error(e.message || 'the depth worker did not start')); w.onmessage = ({ data: m }) => { if (m.type === 'ready') return ok(api); busy = false; if (m.type === 'mask') onDepth(m); else { no(new Error(m.message)); console.warn('depth:', m.message); } }; w.postMessage({ type: 'init' }); });
}
