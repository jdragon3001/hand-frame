import { createTempo } from './tempo.js'; import { jumpOf } from './jump.js';
// Listens to a file, a tab or the microphone and turns it into beat, bass, mid, high, level (0..1) and a spectrum.
export function createAudio() {
  let mic, ticket = 0, ctx, an, input, gain, out, tap, el, owned, mags, bytes, prev, on = false, kind = null, peak = 1e-3, last = 0, muted = false, vol = 1;
  const flux = [], env = { beat: 0, bass: 0, mid: 0, high: 0, level: 0 }, top = { bass: 1e-4, mid: 1e-4, high: 1e-4, level: 1e-4 }, spectrum = new Uint8Array(256), subs = new Set(); const pace = createTempo(); let lastBeat = -1, texDirty = false, tex = null;
  const start = () => { if (ctx) return ctx.resume(); ctx = new AudioContext({ latencyHint: 'interactive' }); an = ctx.createAnalyser(); an.fftSize = 2048; an.smoothingTimeConstant = 0; gain = ctx.createGain(); gain.gain.value = muted ? 0 : vol; out = ctx.createMediaStreamDestination(); mags = new Float32Array(an.frequencyBinCount); prev = new Float32Array(an.frequencyBinCount); return ctx.resume(); };
  const drop = () => { ticket++; input?.disconnect(); if (input && kind === 'media') input.connect(gain); /* the video goes on sounding, only nobody listens to it any more */ input = null; mic?.getTracks().forEach((t) => t.stop()); mic = null; if (owned) { el.pause(); URL.revokeObjectURL(el.src); el.remove?.(); } el = null; owned = false; on = false; kind = null; };
  function plug(node, k, hear) { input = node; node.connect(an); node.connect(out); if (hear) { node.connect(gain); gain.connect(ctx.destination); } on = true; kind = k; flux.length = 0; pace.reset(); }
  const fire = (t) => { env.beat = 1; lastBeat = t; for (const f of subs) f(t); };
  const audio = {
    get on() { return on; }, get kind() { return kind; }, get el() { return el; }, get bpm() { return pace.period ? Math.round(60000 / pace.period) : 0; }, get context() { return ctx; },
    async openFile(f) { await start(); drop(); const mine = ticket; el = new Audio(); el.src = typeof f === 'string' ? f : URL.createObjectURL(f); el.loop = true; el.crossOrigin = 'anonymous'; owned = true; await new Promise((ok, no) => { el.oncanplay = ok; el.onerror = () => (mine === ticket ? no(new Error('That sound file could not be opened. Try an MP3, M4A or WAV.')) : ok()); setTimeout(ok, 15000); }); if (mine !== ticket) return; /* another sound was chosen meanwhile */ plug(ctx.createMediaElementSource(el), 'file', true); await el.play(); },
    async openNode(make, k = 'media') { await start(); drop(); plug(make(ctx), k, true); },
    async openStream(stream, k = 'tab') { await start(); drop(); stream.getAudioTracks()[0]?.addEventListener('ended', () => { if (input?.mediaStream === stream) audio.stop(); }); plug(ctx.createMediaStreamSource(stream), k, false); },
    async openMic() { const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); await audio.openStream(s, 'mic'); mic = s; },
    stop() { drop(); for (const k in env) env[k] = 0; }, toggle() { if (!el) return; el.paused ? el.play() : el.pause(); }, get playing() { return on && (!el || !el.paused); },
    setVolume(v) { vol = v; if (gain) gain.gain.value = muted ? 0 : v; }, setMuted(m) { muted = m; if (gain) gain.gain.value = m ? 0 : vol; }, stream: () => (on ? out.stream : null), onBeat(f) { subs.add(f); return () => subs.delete(f); },
    frame(now) {
      const dt = Math.min(0.1, Math.max(0.001, (now - last) / 1000)); last = now; const u = { beat: env.beat, bass: env.bass, mid: env.mid, high: env.high, level: env.level }; if (!on) return { on: false, uniforms: u };
      an.getFloatFrequencyData(mags); const hz = ctx.sampleRate / an.fftSize, b = { bass: 0, mid: 0, high: 0 }, c = { bass: 0, mid: 0, high: 0 }; let sum = 0; const fl = jumpOf(mags, prev, hz);
      for (let i = 1; i < mags.length; i++) { const m = mags[i] > -100 ? 10 ** (mags[i] / 20) : 0, f = i * hz; const k = f < 180 ? 'bass' : f < 2200 ? 'mid' : 'high'; b[k] += m * m; c[k]++; sum += m * m; }
      const set = (k, v, up = 0.6, down = 5) => { top[k] = Math.max(v, top[k] * Math.exp(-dt / 7), 2e-5); const x = Math.min(1, v / top[k]) ** 0.8 * Math.min(1, v / 4e-5); env[k] += (x - env[k]) * (x > env[k] ? up : 1 - Math.exp(-dt * down)); }; for (const k in b) set(k, Math.sqrt(b[k] / c[k])); set('level', Math.sqrt(sum / mags.length));
      env.beat *= Math.exp(-dt / 0.13); flux.push(fl); if (flux.length > 72) flux.shift(); if (!el || !el.paused) pace.push(now, fl);
      const w = flux.slice(-70, -1), mean = w.reduce((a, x) => a + x, 0) / (w.length || 1), sd = Math.sqrt(w.reduce((a, x) => a + (x - mean) ** 2, 0) / (w.length || 1)); const hit = fl > mean + 1.7 * sd + 0.8 && fl > (flux.at(-2) || 0) && now - lastBeat > 230;
      if (pace.period) { if (now >= pace.next - 4 && now - lastBeat > pace.period * 0.6) fire(now); } else if (hit) fire(now); // until the speed is known, every clear hit counts
      for (let i = 0; i < 256; i++) { const f = Math.min(mags.length - 1, Math.max(1, Math.round((30 * (14000 / 30) ** (i / 255)) / hz))); spectrum[i] = Math.max(0, Math.min(255, (mags[f] + 85) * 3.6)); } texDirty = true;
      return { on: true, ...env, uniforms: { ...env, ...(tex ? { spectrum: tex } : {}) } };
    }, spectrum,
    upload(gl) { if (!tex) { tex = gl.createTexture(); } if (!texDirty) return; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 1, 0, gl.RED, gl.UNSIGNED_BYTE, spectrum); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); texDirty = false; },
  };
  return audio;
}
