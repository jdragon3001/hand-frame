// A look is an ordered list of layers. Every effect alone is a look; these are combinations worth having ready.
import { effects } from '../effects/index.js';
import { defaults } from '../engine/layer.js';
let n = 1; export const uid = () => `${Date.now().toString(36)}${(n++).toString(36)}`;
export const layer = (id, params = {}, extra = {}) => ({ uid: uid(), id, params: { ...defaults(effects.get(id)), ...params }, mix: 1, on: true, ...extra });
export const solo = (id) => ({ id: 'fx:' + id, name: effects.get(id).name, layers: [layer(id)] });
const COMBOS = {};
export const combos = () => Object.entries(COMBOS).filter(([, c]) => c.layers.every(([id]) => effects.has(id))).map(([id, c]) => ({ id, name: c.name, layers: c.layers.map(([i, p, e]) => layer(i, p, e)) }));
export const effectIds = () => [...effects.values()].filter((e) => !e.media).map((e) => e.id);
export function clean(look) { // drops layers whose effect no longer exists
  if (!look?.layers) return null; const layers = look.layers.filter((l) => effects.has(l.id)).map((l) => ({ ...layer(l.id, l.params), ...l, params: { ...defaults(effects.get(l.id)), ...l.params } })); return layers.length ? { ...look, layers } : null;
}
