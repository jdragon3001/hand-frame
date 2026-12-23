// Only for tools/film.mjs: hands a clip to the app one exact picture at a time, and writes the small captions.
import { Input, ALL_FORMATS, UrlSource, VideoSampleSink } from 'mediabunny';
export async function stepClip(url, from) {
  const input = new Input({ formats: ALL_FORMATS, source: new UrlSource(url) }), track = await input.getPrimaryVideoTrack(), sink = new VideoSampleSink(track), dur = await input.computeDuration(); let it = sink.samples(from), next = (await it.next()).value, base = 0, give = null;
  return { open: async (h) => { give = h.onFrame; return { kind: 'clip', label: url, width: track.displayWidth, height: track.displayHeight, fps: 30, close() { give = null; it.return?.(); } }; },
    async due(t, now) { let vf = null; while (next && next.timestamp - from + base <= t + 1e-4) { vf?.close(); vf = next.toVideoFrame(); next.close(); next = (await it.next()).value; if (!next) { base += dur - from; it = sink.samples(from); next = (await it.next()).value; } } if (vf) give ? give(vf, now) : vf.close(); } };
}
export function caption(g, w, h, text, at, len) {
  if (!text) return; const a = Math.min(1, Math.max(0, at / 0.35), Math.max(0, (len - at) / 0.35)); if (a <= 0) return; const [big, small] = text.split('|'), k = h / 1080, x = 64 * k, y = h - 84 * k; g.save(); g.globalAlpha = a; g.textBaseline = 'alphabetic'; g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 18 * k;
  g.fillStyle = '#fff'; g.font = `600 ${40 * k}px -apple-system, "SF Pro Display", Helvetica, sans-serif`; g.fillText(big, x, y); if (small) { g.fillStyle = 'rgba(255,255,255,.72)'; g.font = `400 ${25 * k}px -apple-system, "SF Pro Text", Helvetica, sans-serif`; g.fillText(small, x, y + 38 * k); } g.restore();
}
