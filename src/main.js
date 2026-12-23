import { createStore } from './app/store.js'; import { createDirector } from './app/director.js'; import { createUI } from './ui/ui.js'; import { solo, clean } from './app/looks.js'; import { effects } from './effects/index.js';
const q = new URLSearchParams(location.search); if (q.has('fresh')) localStorage.clear();
const store = createStore(); let ui;
const fatal = (title, text) => { document.getElementById('ui').innerHTML = `<div class="boot"><div style="max-width:380px;text-align:center"><h1 style="font-size:19px;color:var(--text);margin:0 0 8px">${title}</h1><p style="margin:0">${text}</p></div></div>`; };
try {
  const d = await createDirector(document.getElementById('stage'), store, { afterDraw: (now) => ui?.frame(now) }); window.hf = { d, store };
  const start = effects.has(q.get('look')) ? solo(q.get('look')) : clean(store.get().look) || solo('contour'); if (start.layers.some((l) => l.id === 'media')) start.layers.splice(0, 9, ...solo('contour').layers);
  const openCamera = async (deviceId) => {
    try { await d.open({ deviceId: deviceId || undefined }); ui.hideCard(); return true; } catch (e) {
      const say = { NotAllowedError: ['Chrome may not use the camera yet', 'Click the icon to the left of the address, allow the camera, then try again.'], NotFoundError: ['No camera found', 'Plug one in, or bring an iPhone near this Mac to use its camera.'], NotReadableError: ['Another app is using the camera', 'Close it, then try again.'], OverconstrainedError: ['That camera is gone', 'Pick another one in Camera.'] }[e.name] || ['The camera did not start', e.message];
      if (!d.source) await d.open({ clip: ui.DEMO }).catch(() => {}); // never a black page
      const demo = d.source?.kind === 'clip'; ui.showCard(ui.h('h1', {}, say[0]), ui.h('p', {}, say[1] + (demo ? ' Until then you are watching a recording.' : '')), ui.h('div.row', {}, ui.h('button.btn.main', { onclick: () => openCamera(deviceId) }, 'Try again'), demo ? ui.h('button.btn', { onclick: () => ui.hideCard() }, 'Keep watching') : ui.h('button.btn', { onclick: () => ui.act.demo() }, 'Play the demo clip'))); return false; } };
  ui = createUI(d, store, { openCamera }); window.hf.ui = ui; d.on('camera', (c) => { if (!c.on && d.source?.kind === 'camera') ui.showCard(ui.h('h1', {}, 'The camera went away'), ui.h('p', {}, 'It was unplugged or another app took it.'), ui.h('div.row', {}, ui.h('button.btn.main', { onclick: () => openCamera() }, 'Try again'))); });
  store.set({ look: start }); d.setLook(start); d.start(); const track = d.startTracking().catch((e) => { ui.toast('Hand tracking did not load: ' + e.message, 9000); });
  const done = setInterval(() => { if (d.stats.frames > 2 && d.engine.res.camFrames > 0) { clearInterval(done); ui.booted(); } }, 50); setTimeout(() => ui.booted(), 9000);
  if (q.get('clip')) await d.open({ clip: q.get('clip') }).catch((e) => ui.toast(e.message, 8000));
  else { const p = await navigator.permissions?.query({ name: 'camera' }).catch(() => null); if (p?.state !== 'granted') await d.open({ clip: ui.DEMO }).catch(() => {}); await openCamera(store.get().camera); }
  await track; window.hf.ready = true;
} catch (e) { console.error(e); fatal('This browser cannot show it', /WebGL2/.test(e.message) ? 'Open it in Google Chrome with graphics acceleration turned on (Settings, System).' : e.message); }
