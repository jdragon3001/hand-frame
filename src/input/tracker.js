/** Follows found hands from picture to picture, in a worker of its own (a few ms each). onHands({id, t, hands, ms}) */
export function createFollow({ onHands }) {
  const w = new Worker(new URL('./follow-worker.js', import.meta.url), { type: 'module' }); w.onmessage = ({ data }) => onHands(data); w.onerror = (e) => console.warn('following hands:', e.message);
  return { send: (frame, t, id) => w.postMessage({ type: 'frame', frame, t, id }, [frame]), found: (id, hands) => w.postMessage({ type: 'found', id, hands }), reset: () => w.postMessage({ type: 'reset' }), close: () => w.terminate() };
}
/** Two-hand tracking off the main thread. Results are raw: camera space 0..1, top-left, not mirrored. */
export async function createTracker({ onResult, onError }) {
  let w, busy = false, sentAt = 0, sentId = 0, dead = false, failures = 0; const api = { backend: null, get busy() { return busy; } };
  const start = () => new Promise((ok, no) => {
    w = new Worker(new URL('./tracker-worker.js', import.meta.url), { type: 'module' });
    w.onmessage = ({ data: m }) => {
      if (m.type === 'ready') { api.backend = m.backend; failures = 0; return ok(); }
      busy = false; if (m.type === 'hands') { failures = 0; onResult(m); } else { onResult({ id: m.id, hands: [], ms: 0, failed: true }); if (++failures > 5) restart(m.message); }
    };
    w.onerror = (e) => { no(new Error(e.message || 'the tracking worker did not start')); if (busy) restart(e.message); };
    w.postMessage({ type: 'init' });
  });
  let restarting = false;
  async function restart(why) { if (restarting || dead) return; restarting = true; w.terminate(); busy = true; onResult({ id: sentId, hands: [], ms: 0, failed: true }); /* whoever waits for that picture must not wait for ever */ try { await start(); } catch (e) { onError?.(e); } busy = false; restarting = false; console.warn('hand tracking restarted:', why); }
  api.send = (frame, t, id) => { if (busy || dead) return false; busy = true; sentAt = performance.now(); sentId = id; w.postMessage({ type: 'frame', frame, t, id }, [frame]); return true; };
  const watch = setInterval(() => { if (busy && !restarting && performance.now() - sentAt > 4000) restart('no answer for 4 seconds'); }, 1000);
  api.close = () => { dead = true; clearInterval(watch); w.terminate(); };
  await start(); return api;
}
