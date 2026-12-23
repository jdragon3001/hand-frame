export function h(tag, props = {}, ...kids) {
  const [t, ...cls] = tag.split('.'), e = document.createElement(t || 'div'); if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) if (v == null || v === false) continue; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'html') e.innerHTML = v; else if (k in e && k !== 'list' && typeof v !== 'string') e[k] = v; else e.setAttribute(k, v === true ? '' : v);
  e.append(...kids.flat(9).filter((x) => x != null && x !== false)); return e;
}
export const slider = ({ label, min, max, value, reset, on, step, show }) => {
  const f = show || ((v) => (Math.abs(max - min) > 20 ? Math.round(v) : (+v).toFixed(2))), o = h('output.mono', {}, String(f(value))); const paint = (i) => i.style.setProperty('--v', ((i.value - min) / (max - min)) * 100 + '%');
  const i = h('input', { type: 'range', min: String(min), max: String(max), step: String(step || (max - min) / 200), value: String(value), 'aria-label': label, title: 'Double-click to reset', oninput: () => { paint(i); o.textContent = f(+i.value); on(+i.value); }, ondblclick: () => { if (reset == null) return; i.value = reset; paint(i); o.textContent = f(reset); on(reset); } }); paint(i);
  return h('div.ctl', {}, h('label', {}, label), i, o);
};
export const seg = ({ label, options, value, on, names }) => { const b = options.map((x, k) => h('button', { 'aria-pressed': String(x === value), onclick: () => { b.forEach((q, j) => q.setAttribute('aria-pressed', String(j === k))); on(x); } }, names?.[k] || x)); return h('div.ctl', { role: 'group', 'aria-label': label }, h('label', {}, label), h('div.seg', {}, b)); };
export const swatch = ({ label, value, on }) => h('div.ctl', {}, h('label', {}, label), h('input', { type: 'color', value, 'aria-label': label, oninput: (e) => on(e.target.value) }));
export const toggle = ({ label, value, on, key }) => { const b = h('button.sw', { role: 'switch', 'aria-checked': String(!!value), onclick: () => { const v = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', String(v)); on(v); } }, h('span', {}, label), key && h('kbd', {}, key)); return b; };
