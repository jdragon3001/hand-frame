#!/usr/bin/env node
// C13: the mishaps a code review found, each made to happen: a dead tracker, a too long clip, sound left on, slow opens that arrive late.
import { withPage } from '../tools/browser.mjs';
let bad = 0; const say = (ok, t) => { console.log((ok ? 'pass  ' : 'FAIL  ') + t); if (!ok) bad = 1; };
await withPage('/?clip=/footage/real/default.mp4&fresh', async (p, { url } = {}) => {
  const errors = []; p.on('pageerror', (e) => errors.push(e.message)); await p.waitForFunction(() => window.hf?.ready, null, { timeout: 60000 }); await p.waitForTimeout(1500);
  const r = await p.evaluate(async () => {
    const d = hf.d, nap = (ms) => new Promise((r) => setTimeout(r, ms)), o = {}, base = '/footage/media/formats/';
    // a tracker that never answers one picture
    const post = Worker.prototype.postMessage; let eaten = 0; Worker.prototype.postMessage = function (m, t) { if (m?.type === 'frame' && 'id' in m && !eaten) { eaten = 1; m.frame.close(); return; } return post.call(this, m, t); };
    for (let i = 0; i < 100 && !eaten; i++) await nap(100); Worker.prototype.postMessage = post; const a = d.raw?.id || 0, lost = performance.now(); /* a busy Mac starts it slowly: what counts is that it comes back by itself */ while (performance.now() - lost < 30000 && !(d.raw?.id > a + 2 && d.raw.hands.length > 0)) await nap(100); o.tracker = eaten === 1 && d.raw?.id > a + 2 && d.raw.hands.length > 0; o.trackerS = ((performance.now() - lost) / 1000).toFixed(1);
    // two videos: only the newest is heard
    const x = await d.media.open(base + 'a.mp4'), y = await d.media.open(base + 'a.webm'); await nap(300); o.onlyNewest = !x.m.playing && y.m.playing && d.media.current === y;
    // the slow one was asked for first: the newer stays
    const slow = d.media.open(base + 'a.mov'), quick = d.media.open(base + 'a.jpg'); const [s, q] = await Promise.all([slow, quick]); o.lateMedia = d.media.current === q && s !== q;
    const v = await d.media.open(base + 'a.mp4'); v.m.setLoop('pingpong'); v.m.setSpeed(0.5); o.getters = v.m.loop === 'pingpong' && v.m.speed === 0.5;
    // two cameras: the slow answer must not win
    let give; const late = d.open({ open: () => new Promise((ok) => { give = ok; }) }); await d.open({ clip: '/footage/real/default.mp4' }); const now = d.source; let closed = false; give({ width: 1, height: 1, close() { closed = true; } }); await late; o.lateCamera = d.source === now && closed;
    // a clip that reaches its longest length, with sound: it is kept
    const { createRecorder } = await import('/src/record/recorder.js'); const c = new AudioContext(), osc = c.createOscillator(), out = c.createMediaStreamDestination(); osc.connect(out); osc.start(); let limit = 0, err = '';
    const rec = createRecorder({ canvas: d.engine.canvas, width: 640, height: 360, fps: 30, sink: 'memory', maxMinutes: 0.03, audioStream: out.stream, onLimit: () => (limit = 1), onError: (e) => (err = e.message) }); await rec.start(); const t0 = performance.now(); while (performance.now() - t0 < 4500) { rec.frame(); await nap(16); } const clip = await rec.stop().catch((e) => ({ err: e.message })); o.limit = limit === 1 && !err && clip.blob?.size > 1000 && Math.abs(clip.duration - 1.8) < 0.1; o.limitSays = err || clip.err || clip.duration;
    // the microphone is let go (a made-up one)
    const mic = c.createMediaStreamDestination(); osc.connect(mic); const real = navigator.mediaDevices.getUserMedia; navigator.mediaDevices.getUserMedia = async () => mic.stream; await d.audio.openMic(); const live = mic.stream.getTracks()[0].readyState; d.audio.stop(); o.mic = live === 'live' && mic.stream.getTracks()[0].readyState === 'ended'; navigator.mediaDevices.getUserMedia = real;
    // wide and tall twenty times: nothing piles up
    const gl = d.engine.gl; let alive = 0; const mk = gl.createTexture.bind(gl), rm = gl.deleteTexture.bind(gl), set = new Set(); gl.createTexture = () => { const t = mk(); set.add(t); return t; }; gl.deleteTexture = (t) => { set.delete(t); rm(t); };
    hf.store.set({ look: (await import('/src/app/looks.js')).solo('echo') }); await nap(800); for (let i = 0; i < 4; i++) { hf.store.set({ stage: i % 2 ? 'wide' : 'tall' }); await nap(500); } alive = set.size; for (let i = 0; i < 8; i++) { hf.store.set({ stage: i % 2 ? 'wide' : 'tall' }); await nap(400); } o.memory = set.size <= alive + 6; o.textures = `${alive} -> ${set.size}`;
    return o; });
  for (const [k, t] of Object.entries({ tracker: `a tracker that stops answering is restarted and the hands come back (${r.trackerS} s)`, onlyNewest: 'opening a second video silences the first', lateMedia: 'a slow file does not replace a newer one', getters: 'loop and speed can be read back', lateCamera: 'a slow camera does not replace a newer source', limit: `a clip that reaches its longest length is kept, with sound (${r.limitSays})`, mic: 'the microphone is let go', memory: `changing shape does not pile up memory (textures ${r.textures})` })) say(r[k], t);
  const h = { 'sec-fetch-site': 'cross-site' }, at = new URL(p.url()).origin; for (const path of ['/__media/local?path=/etc/hosts', '/__media/local/?path=/etc/hosts', '/__media/rescue/']) { const s = (await fetch(at + path, { headers: h })).status; say(s === 403, `another site may not read ${path} (${s})`); }
  say(!errors.length, `no page errors ${errors.join(' | ')}`);
}, { quiet: true });
process.exit(bad);
