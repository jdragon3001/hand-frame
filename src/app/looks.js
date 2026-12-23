// A look is an ordered list of layers. Every effect alone is a look; these are combinations worth having ready.
import { effects } from '../effects/index.js';
import { defaults } from '../engine/layer.js';
let n = 1; export const uid = () => `${Date.now().toString(36)}${(n++).toString(36)}`;
export const layer = (id, params = {}, extra = {}) => ({ uid: uid(), id, params: { ...defaults(effects.get(id)), ...params }, mix: 1, on: true, ...extra });
export const solo = (id) => ({ id: 'fx:' + id, name: effects.get(id).name, layers: [layer(id)] });
const COMBOS = {
  'neon-tape': { name: 'Neon tape', layers: [['contour'], ['vhs', { wear: 0.55 }]] },
  'ghost-print': { name: 'Ghost print', layers: [['echo'], ['halftone', { dot: 8 }]] },
  'cold-case': { name: 'Cold case', layers: [['xray'], ['badsignal', { snow: 0.25 }]] },
  'glass-fire': { name: 'Fire under glass', layers: [['particles'], ['liquidglass', { thick: 0.8 }]] },
  'gold-coin': { name: 'Gold coin', layers: [['relief', { stone: 'Gold' }], ['loupe', { zoom: 1.4 }]] },
  'ink-rain': { name: 'Ink in rain', layers: [['ink'], ['water', { choppy: 0.6 }]] },
  'heat-maze': { name: 'Heat maze', layers: [['thermal'], ['kaleidoscope', { arms: 8 }]] },
  // a look may bring its own room: { layers:[…] for outside, grade, skeleton, edge, transition }; the old room comes back afterwards
  'home-video': { name: 'Home video, 1996', layers: [['homevideo']], room: { layers: [['homevideo', { warm: 0.08, years: 0.35, linger: 0, date: 'On' }]], grade: { dim: 0.12, blur: 0, mono: 0, tint: 0, vignette: 0, drift: 0 }, skeleton: false, edge: { width: 0, glow: 0.22, color: '#ffc58a' } } },
  'night-taxi': { name: 'Taxi in the rain', layers: [['taxi']], room: { layers: [['cab']], grade: { dim: 0, blur: 0, mono: 0, tint: 0, vignette: 0, drift: 0 }, skeleton: false, edge: { width: 0, glow: 0.1, color: '#ff9a4a' } } },
  'relief-map': { name: 'Home, in relief', layers: [['reliefmap']], room: { layers: [['shelf']], grade: { dim: 0, blur: 0, mono: 0, tint: 0, vignette: 0, drift: 0 }, skeleton: false, edge: { width: 0, glow: 0, color: '#ffffff' } } },
  'old-future': { name: 'Old future', layers: [['threads'], ['aurora']] },
};
export const combos = () => Object.entries(COMBOS).filter(([, c]) => c.layers.every(([id]) => effects.has(id))).map(([id, c]) => ({ id, name: c.name, layers: c.layers.map(([i, p, e]) => layer(i, p, e)), ...(c.room ? { room: { ...c.room, layers: (c.room.layers || []).filter(([i]) => effects.has(i)).map(([i, p]) => layer(i, p)) } } : {}) }));
const ORDER = ['colour', 'drawn', 'broken', 'optical', 'time', 'body', 'worlds'];
export const effectIds = () => [...effects.values()].filter((e) => !e.media && !e.hidden).sort((a, b) => ORDER.indexOf(a.family) - ORDER.indexOf(b.family)).map((e) => e.id);
export function clean(look) { // drops layers whose effect no longer exists
  if (!look?.layers) return null; const layers = look.layers.filter((l) => effects.has(l.id)).map((l) => ({ ...layer(l.id, l.params), ...l, params: { ...defaults(effects.get(l.id)), ...l.params } })); return layers.length ? { ...look, layers } : null;
}
