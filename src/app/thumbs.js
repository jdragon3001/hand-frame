// Live moving thumbnails: every effect drawn small on the camera, a few per refresh, into one atlas canvas.
import { Layer } from '../engine/layer.js'; import { Target } from '../gl/gl.js';
export const TW = 256, TH = 144;
export function createThumbs(engine) {
  const layers = new Map(), bitmaps = new Map(); let ids = [], next = 0, small = null; const failed = new Set();
  return {
    /** ids to keep moving; canvases: Map id -> CanvasRenderingContext2D (TW x TH) */
    show(list, contexts) { ids = list; for (const [k, v] of contexts) bitmaps.set(k, v); for (const k of [...layers.keys()]) if (!list.includes(k) && layers.size > 80) { layers.get(k).dispose(); layers.delete(k); } },
    hide() { ids = []; }, get active() { return ids.length > 0; },
    needs(set) { for (const id of ids) engine.def(id)?.needs?.forEach((n) => set.add(n)); return set; },
    draw(ctx, perFrame = 3) {
      if (!ids.length) return; const gl = engine.gl, done = [];
      for (let i = 0; i < Math.min(perFrame, ids.length); i++) {
        const id = ids[next++ % ids.length], def = engine.def(id); if (!def || failed.has(id)) continue;
        let l = layers.get(id); if (!l) { l = new Layer(gl, def, TW, TH); layers.set(id, l); }
        if (!l.ready) { if (l.error) failed.add(id); continue; }
        const u = { ...ctx.uniforms, px: [3.2 / 1080 / (16 / 9), 3.2 / 1080], dt: Math.min(0.2, ctx.dt * Math.ceil(ids.length / perFrame)) };
        const tall = engine.aspect < 1; if (tall) { small ||= new Target(gl, TW, TH, {}); small.bind(); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, TW, TH); const h = Math.round(TW / engine.aspect); gl.viewport(0, -Math.round((h - TH) * 0.6), TW, h); engine.pBlit.use(); engine.pBlit.set({ src: engine.res.cam.tex }).draw(); gl.disable(gl.SCISSOR_TEST); }
        const tex = l.render(tall ? small.tex : engine.res.cam.tex, { ...ctx, uniforms: u, twist: null }, {}, 1); done.push([id, tex]);
      }
      if (!done.length) return;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      done.forEach(([, tex], i) => { gl.viewport(i * TW, engine.h - TH, TW, TH); engine.pBlit.use(); engine.pBlit.set({ src: tex }).draw(); });
      done.forEach(([id], i) => bitmaps.get(id)?.drawImage(engine.canvas, i * TW, 0, TW, TH, 0, 0, TW, TH));
    },
    dispose() { layers.forEach((l) => l.dispose()); layers.clear(); },
  };
}
