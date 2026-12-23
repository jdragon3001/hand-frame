// The same person and depth maps as the app, but waited for on every frame, so lab pictures are exact.
import { createPerson } from './person.js'; import { createDepth } from './depth.js';
export function installMaps(lab, effects) {
  const kinds = {}; const get = (k) => (kinds[k] ||= (async () => { const m = {}; const on = (x) => m.done(x); m.api = await (k === 'person' ? createPerson({ onMask: on }) : createDepth({ onDepth: on, everyMs: 0 })); return m; })().catch((e) => { console.warn(k, e.message); return null; }));
  lab.maps = async (engine, vf, look, opts) => {
    const need = new Set([...look.layers.map((l) => l.id), opts.from, opts.outside?.id].flatMap((id) => effects.get(id)?.needs || [])); if (need.has('plate')) need.add('person');
    for (const k of ['person', 'depth']) if (need.has(k)) { const m = await get(k); if (!m) continue; const x = await new Promise((r) => { m.done = r; m.api.send(new VideoFrame(vf), vf.timestamp / 1e6) || r(null); setTimeout(() => r(null), 8000); }); x && engine.res.setRaw(k, x.data, x.w, x.h); }
  };
}
