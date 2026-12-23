/** Person against room, in a worker. onMask({data: Uint8Array 255=person, w, h, t}), camera space, top row first. */
export function createPerson({ onMask }) {
  const w = new Worker(new URL('./person-worker.js', import.meta.url), { type: 'module' }); let busy = false;
  const api = { get busy() { return busy; }, send(frame, t) { if (busy) return false; busy = true; w.postMessage({ type: 'frame', frame, t }, [frame]); return true; }, close: () => w.terminate() };
  return new Promise((ok, no) => { w.onerror = (e) => no(new Error(e.message)); w.onmessage = ({ data: m }) => { if (m.type === 'ready') return ok(api); busy = false; if (m.type === 'mask') onMask(m); else { no(new Error(m.message)); console.warn('person mask:', m.message); } }; w.postMessage({ type: 'init' }); });
}
