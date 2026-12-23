// One plain state object, one way to change it, remembered between visits.
const KEY = 'hand-frame-1';
export const START = {
  look: null,                       // {id, name, layers:[{uid, id, params, mix, on}]}
  saved: [],                        // looks he saved
  favourites: [],
  outside: { layers: [], grade: { dim: 0.5, blur: 0, mono: 0.1, tint: 0.4, color: '#ffb3cc', vignette: 0.6, drift: 0.5 } },
  before: null,                     // the room as it was, while a look with its own room is on
  inverted: false,
  edge: { width: 0, glow: 0, color: '#ffffff' },
  skeleton: { on: true, dot: '#19ff2e', bone: '#ff2433' },
  graph: false,
  transition: 'any', transitionTime: 0.35,
  auto: { on: false, every: 1.2 },
  gestures: true, sound: true, music: null,
  stage: 'wide', mirror: true, handLight: 0.35, camera: null,
};
const merge = (a, b) => { const o = Array.isArray(a) ? [...(b ?? a)] : { ...a }; if (!Array.isArray(a)) for (const k in b) o[k] = a[k] && typeof a[k] === 'object' && !Array.isArray(a[k]) && b[k] && typeof b[k] === 'object' ? merge(a[k], b[k]) : b[k]; return o; };
export function createStore(initial = {}) {
  let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { /* start fresh */ }
  let s = merge(merge(structuredClone(START), saved), initial), timer; const subs = new Set();
  return {
    get: () => s,
    /** patch: object merged one level deep per key, or function(state) -> patch */
    set(patch) { const p = typeof patch === 'function' ? patch(s) : patch; if (!p) return s; const prev = s; s = merge(s, p); for (const k in p) if (p[k] === null || Array.isArray(p[k])) s[k] = p[k]; if ('look' in p) s.look = p.look;
      for (const f of subs) f(s, prev); clearTimeout(timer); timer = setTimeout(() => { const { music, ...keep } = s; try { localStorage.setItem(KEY, JSON.stringify(keep)); } catch { /* full or private */ } }, 300); return s; },
    on(f) { subs.add(f); return () => subs.delete(f); },
    reset(extra = {}) { localStorage.removeItem(KEY); const { saved, favourites } = s; return this.set({ ...structuredClone(START), saved, favourites, ...extra }); },
  };
}
