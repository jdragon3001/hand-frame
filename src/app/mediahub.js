// The media that is open now, as a texture for the media layer.
import { openMedia } from '../media/media.js';
export function createMediaHub(engine, emit) {
  const gl = engine.gl, items = new Map(); let n = 0, asked = 0; const show = (it) => { if (hub.current && hub.current !== it) hub.current.m.pause(); hub.current = it; it?.m.play(); emit('media', { item: it }); }; // only what is shown plays, and is heard
  const hub = {
    current: null, items,
    async open(input, opts = {}) {
      const mine = ++asked, m = await openMedia(input, { onStatus: (t) => emit('media', { status: t }), onWarning: (t) => emit('problem', { kind: 'media', message: t }), onEnd: () => emit('media', { ended: true }), ...opts });
      const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.generateMipmap(gl.TEXTURE_2D);
      const it = { id: 'm' + ++n, m, tex, has: false }; items.set(it.id, it); if (items.size > 6) { const first = [...items.values()].find((x) => x !== it && x !== hub.current); first && hub.close(first.id); } if (mine === asked) show(it); else it.m.pause(); return it;
    },
    pick(id) { show(items.get(id) || hub.current); },
    step(k) { const a = [...items.values()]; if (a.length < 2) return false; show(a[(a.indexOf(hub.current) + k + a.length) % a.length]); return true; },
    close(id) { const it = items.get(id); if (!it) return; it.m.dispose(); gl.deleteTexture(it.tex); items.delete(id); if (hub.current === it) { hub.current = null; show([...items.values()].at(-1) || null); } },
    /** Called by the engine for each media layer that is drawn. */
    uniforms(spec) { const it = items.get(spec.media) || hub.current; if (!it) return { media: engine.res.black, mediaSize: [16, 9], mediaOn: 0 };
      const now = performance.now(); if (it.at !== now) { it.at = now; gl.activeTexture(gl.TEXTURE0); if (it.m.update(gl, it.tex, now)) { gl.bindTexture(gl.TEXTURE_2D, it.tex); gl.generateMipmap(gl.TEXTURE_2D); it.has = true; } }
      return { media: it.tex, mediaSize: [it.m.width || 16, it.m.height || 9], mediaOn: it.has ? 1 : 0 }; },
  };
  return hub;
}
