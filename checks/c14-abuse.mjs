#!/usr/bin/env node
// C14: what a person who tried to break the app managed to break, done again: stale panels, bad files, damaged settings, a lost graphics card.
import { withPage } from '../tools/browser.mjs';
let bad = 0; const say = (ok, t, x = '') => { console.log((ok ? 'pass  ' : 'FAIL  ') + t + (ok || x === '' ? '' : `  (${JSON.stringify(x)})`)); if (!ok) bad = 1; };
await withPage('/?clip=/footage/real/default.mp4&fresh', async (p) => {
  const errors = []; p.on('pageerror', (e) => errors.push(e.message)); const up = () => p.waitForFunction(() => window.hf?.ready, null, { timeout: 60000 }); await up(); const home = p.url().replace('&fresh', '');
  const r = await p.evaluate(async () => {
    const nap = (ms) => new Promise((r) => setTimeout(r, ms)), o = {}, { act } = hf.ui, L = await import('/src/app/looks.js'), S = () => hf.store.get(), $ = (q) => document.querySelector(q), all = (q) => [...document.querySelectorAll(q)];
    const slide = (el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }, slider = (label) => all('.panel input[type=range]').find((x) => x.closest('label,div')?.textContent.includes(label) || x.getAttribute('aria-label') === label);
    act.effect('contour'); act.open('stack'); slide(slider('Bands'), 12); $('.panel .name').value = 'Mine'; all('.panel button').find((b) => b.textContent === 'Save').click(); o.save = S().look.layers[0].params.bands === 12 && S().look.name === 'Mine' && S().saved[0].layers[0].params.bands === 12; o.saveSays = S().look.layers[0].params.bands;
    act.add('vhs'); slide(slider('Bands'), 5); all('.panel .lay')[1].querySelector('[aria-label="On or off"]').click(); o.stale = S().look.layers[0].params.bands === 5 && S().look.layers[1].on === false;
    act.effect('contour'); act.add('vhs'); all('.panel .lay')[1].querySelector('[title=Remove]').click(); o.rename = S().look.name === 'Contour';
    // a file dropped on a layer row opens
    act.add('ascii'); const img = await (await fetch('/footage/media/formats/a.jpg')).blob(), dt = new DataTransfer(); dt.items.add(new File([img], 'drop.jpg', { type: 'image/jpeg' })); const names = S().look.layers.map((x) => x.id).join(); const row = all('.panel .lay')[1]; for (const t of ['dragenter', 'dragover', 'drop']) row.dispatchEvent(new DragEvent(t, { bubbles: true, cancelable: true, dataTransfer: dt })); await nap(1500); o.drop = hf.d.media.current?.m.name === 'drop.jpg' && !$('.dropz').classList.contains('on'); o.dropSays = [hf.d.media.current?.m.name, names];
    // look files that are wrong in part, or altogether
    const file = async (j) => { const d = new DataTransfer(); d.items.add(new File([typeof j === 'string' ? j : JSON.stringify(j)], 'x.json')); await act.media(d.files); const n = hf.d.stats.frames; await nap(500); return hf.d.stats.frames > n; }; const l = [{ id: 'contour' }]; o.files = [];
    for (const j of [{ layers: l, room: { grade: { color: null } } }, { layers: l, room: { edge: 'thick' } }, { layers: l, room: { edge: { color: null } } }, { layers: l, room: { grade: { color: 'red' } } }, { layers: {} }, { layers: [null, 3] }, null, [], { layers: l, name: { a: 1 } }, 'nonsense', { layers: [{ id: 'contour', params: { bands: 'many', hue: null }, mix: 'x' }] }]) o.files.push(await file(j)); o.colour = /^#[0-9a-f]{6}$/i.test(S().outside.grade.color) && typeof S().look.name === 'string';
    act.reset(); act.record(); await nap(300); hf.store.set({ stage: 'wide' }); act.reset(); o.resetRec = S().stage === 'wide'; await nap(700); await act.finish(); hf.ui.hideCard();
    hf.d.clearPins(); await nap(500); const q = [[0.3, 0.8], [0.6, 0.8], [0.6, 0.4], [0.3, 0.4]]; let pin; for (let i = 0; i < 5; i++) pin = hf.d.pin(q); await nap(300); hf.d.tear(pin, [1, 0]); o.tear = hf.d.pins.length === 6; hf.d.clearPins();
    // the video in the pane: moves the effects, goes into the clip, and M silences it
    await act.media('/footage/media/formats/a.mp4'); await nap(1800); const m = hf.d.media.current.m; const has = m.el.webkitAudioDecodedByteCount > 0; o.sound = !has || (hf.d.audio.kind === 'media' && !!hf.d.audio.stream()); o.has = has; hf.d.audio.stop();
    act.open('room'); const sw = $('.panel input[type=color]'); sw.focus(); const g = S().graph; sw.dispatchEvent(new KeyboardEvent('keydown', { key: 'g', bubbles: true })); o.keys = S().graph !== g;
    return o; });
  for (const [k, t] of Object.entries({ save: 'a saved look keeps the slider you just moved', stale: 'switching a layer off keeps the other sliders', rename: 'the name follows the layers', drop: 'a file dropped on a layer row opens', colour: 'a wrong look file is put right or refused', resetRec: 'reset during a recording keeps the shape', tear: 'tearing with five panes hanging makes six', sound: `the video in the pane is heard by the app${r.has ? '' : ' (this one has no sound)'}`, keys: 'keys work after a colour was chosen' })) say(r[k], t, r[k + 'Says']);
  say(r.files.every(Boolean), 'no look file stops the picture', r.files);
  // damaged settings
  for (const [k, v] of Object.entries({ stage: 'square', favourites: null, look: 'contour', saved: [null], outside: null, edge: null, skeleton: null, before: 7 })) {
    await p.evaluate(([k, v]) => { const s = JSON.parse(localStorage.getItem('hand-frame-1') || '{}'); s[k] = v; window.addEventListener('pagehide', () => localStorage.setItem('hand-frame-1', JSON.stringify(s))); }, [k, v]); await p.goto(home); await up().catch(() => {}); const ok = await p.evaluate(async () => { if (!window.hf?.ui) return false; const n = hf.d.stats.frames; await new Promise((r) => setTimeout(r, 400)); hf.ui.act.open('stack'); return hf.d.stats.frames > n; }).catch(() => false); say(ok, `starts with damaged settings: ${k} = ${JSON.stringify(v)}`);
  }
  // the graphics card drops the page: it comes back by itself
  await p.evaluate(() => { window.old = 1; hf.d.engine.gl.getExtension('WEBGL_lose_context').loseContext(); }); await p.waitForFunction(() => !window.old && window.hf?.ready && hf.d.stats.frames > 5, null, { timeout: 40000 }).then(() => say(true, 'comes back after the graphics card drops it'), () => say(false, 'comes back after the graphics card drops it'));
  say(!errors.length, 'no page errors', errors.slice(0, 4));
}, { quiet: true });
process.exit(bad);
