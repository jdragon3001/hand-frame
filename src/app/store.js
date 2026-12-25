// One plain state object, one way to change it, remembered between visits.
const KEY = 'hand-frame-1';
export const START = {
  look: null,                       // {id, name, layers:[{uid, id, params, mix, on}]}
  saved: [],                        // looks he saved
  favourites: [],
  outside: { layers: [], grade: { dim: 0.5, blur: 0, mono: 0.4, tint: 0.6, color: '#ff6f86', vignette: 0.6, drift: 0.5, lift: 0.7 } },
  before: null,                     // the room as it was, while a look with its own room is on
  inverted: false,
  edge: { width: 0, glow: 0, color: '#ffffff' },
  skeleton: { on: true, dot: '#19ff2e', bone: '#ff2433' },
  graph: false,
  transition: 'any', transitionTime: 0.35,
  auto: { on: false, every: 1.2 },
  gestures: true, sound: true, music: null,
  stage: 'wide', mirror: true, handLight: 0.35, glass: 0.7, bloom: 0.6, camera: null,
};
const merge = (a, b) => { const o = Array.isArray(a) ? [...(b ?? a)] : { ...a }; if (!Array.isArray(a)) for (const k in b) o[k] = a[k] && typeof a[k] === 'object' && !Array.isArray(a[k]) && b[k] && typeof b[k] === 'object' ? merge(a[k], b[k]) : b[k]; return o; };
// Whatever a file or old saved settings hold, the shape stays that of START: a wrong kind of value becomes the standard one.
export function tame(d, v) {
  if (d === null) return v === undefined ? null : v; if (Array.isArray(d)) return Array.isArray(v) ? v : d;
  if (typeof d === 'object') { const o = { ...d }; if (v && typeof v === 'object' && !Array.isArray(v)) for (const k in d) if (k in v) o[k] = tame(d[k], v[k]); return o; }
  if (typeof v !== typeof d || (typeof v === 'number' && !Number.isFinite(v)) || (/^#/.test(d) && !/^#[0-9a-f]{6}$/i.test(v))) return d; return v;
}
const check = (s) => { const o = tame(START, s); if (o.stage !== 'tall') o.stage = 'wide'; if (!o.look || typeof o.look !== 'object' || !Array.isArray(o.look.layers)) o.look = null; if (typeof o.camera !== 'string') o.camera = null;
  o.before = o.before && typeof o.before === 'object' ? tame({ outside: START.outside, skeleton: START.skeleton, edge: START.edge, transition: START.transition }, o.before) : null; return o; };
export function createStore({ clean = (l) => l, onFull = () => {} } = {}) {  let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { /* start fresh */ }
  let s = check(merge(structuredClone(START), saved && typeof saved === 'object' ? saved : {})), timer = 0, full = false; const subs = new Set();
  s.look = clean(s.look); s.saved = s.saved.map(clean).filter(Boolean); s.favourites = s.favourites.filter((x) => typeof x === 'string'); for (const o of [s.outside, s.before?.outside]) if (o) o.layers = clean({ layers: o.layers })?.layers || []; // settings from an older version, or damaged
  const write = () => { clearTimeout(timer); timer = 0; const { music, ...keep } = s; try { localStorage.setItem(KEY, JSON.stringify(keep)); full = false; } catch { if (!full) { full = true; onFull(); } } };
  addEventListener('pagehide', () => timer && write());
  return {
    get: () => s,
    /** patch: object merged one level deep per key, or function(state) -> patch */
    set(patch) { const p = typeof patch === 'function' ? patch(s) : patch; if (!p) return s; const prev = s; s = merge(s, p); for (const k in p) if (p[k] === null || Array.isArray(p[k])) s[k] = p[k]; if ('look' in p) s.look = p.look; s = check(s);
      for (const f of subs) f(s, prev); clearTimeout(timer); timer = setTimeout(write, 300); return s; },
    on(f) { subs.add(f); return () => subs.delete(f); },
    reset(extra = {}) { localStorage.removeItem(KEY); const { saved, favourites } = s; return this.set({ ...structuredClone(START), saved, favourites, ...extra }); },
  };
}
