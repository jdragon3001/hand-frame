// Opens anything dropped, pasted, picked or shared as a WebGL texture source.
//
//   const m = await openMedia(file | FileList | DataTransfer | FileSystemHandle | MediaStream | 'display' | url, opts);
//   m.update(gl, tex, performance.now());   // each frame; uploads (and returns true) only when there is a new picture
//   m.dispose();
//
// opts: loop 'loop' | 'pingpong' | 'once', speed, volume, autoplay (true), slideSeconds (3), maxSize (4096: longest side
//       of a still), flipY (false: row 0 of the texture is the top), onStatus(text), onEnd(source), onWarning(text)
// The source has: kind 'video' | 'animation' | 'image' | 'slideshow' | 'display', name, width, height, duration (seconds,
// Infinity for live, 0 for a still), time, playing, warning, el, and the methods below. Failures throw a MediaError whose
// message can be shown to a person as it is.

const API = '/__media';
const CACHE_BYTES = 512e6;          // an animation that fits is kept decoded; a bigger one is decoded as it plays

export class MediaError extends Error {
  constructor(message, code, cause) { super(message, { cause }); this.name = 'MediaError'; this.code = code; }
}
const SAY = {
  empty: n => `${n} is empty: there is nothing inside it. Try copying it again.`,
  cut: n => `${n} looks cut off: its end is missing. The copy or download probably stopped early. Try getting it again.`,
  damaged: n => `${n} is damaged and cannot be opened. Try getting it again, or open another file.`,
  unknown: n => `${n} is not a picture or a video that can be opened here.`,
  sound: n => `${n} only has sound. Pick a picture or a video.`,
  helper: n => `Chrome cannot open ${n} by itself, and the helper that converts it is not running. Start the app with its dev server, or save the file as JPG or MP4.`,
  convert: n => `${n} could not be converted. It may be damaged. Try saving it as JPG or MP4.`,
  missing: n => `${n} was not found. Check that it is still there.`,
  blocked: n => `The web site that holds ${n} does not let other pages use it. Save it to your Mac, then drop it here.`,
  noPictures: n => `${n} has no pictures in it that can be opened.`,
  nothing: () => 'There was nothing to open. Drop a picture, a video or a folder of pictures.',
  shareCancelled: () => 'Nothing was shared. Click share again and pick a tab or a window.',
  shareUnsupported: () => 'This browser cannot share a tab or a window. Use Chrome on http://localhost.',
};
const oops = (code, name, cause) => new MediaError(SAY[code](name && name.length > 60 ? name.slice(0, 57) + '...' : name || 'This file'), code, cause);

// ---- What is it? Reads the first bytes and ignores the file name. ----

export function sniff(b) {
  const at = (o, s) => { for (let i = 0; i < s.length; i++) if (b[o + i] !== s.charCodeAt(i)) return false; return true; };
  const find = (s, end) => { for (let i = 0; i < Math.min(end, b.length - s.length); i++) if (at(i, s)) return i; return -1; };
  const is = (kind, format, mime) => ({ kind, format, mime });
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return is('image', 'jpeg', 'image/jpeg');
  if (at(0, '\x89PNG\r\n\x1a\n')) {
    for (let o = 8; o + 8 <= b.length;) {                                 // an APNG has acTL before the first IDAT
      if (at(o + 4, 'acTL')) return is('animation', 'apng', 'image/png');
      if (at(o + 4, 'IDAT')) break;
      o += 12 + (b[o] * 2 ** 24 + (b[o + 1] << 16) + (b[o + 2] << 8) + b[o + 3]);
    }
    return is('image', 'png', 'image/png');
  }
  if (at(0, 'GIF8')) return is('animation', 'gif', 'image/gif');
  if (at(0, 'RIFF') && at(8, 'WEBP')) return is(at(12, 'VP8X') && b[20] & 2 ? 'animation' : 'image', 'webp', 'image/webp');
  if (at(0, 'RIFF') && at(8, 'AVI ')) return is('video', 'avi', 'video/x-msvideo');
  if (at(0, 'RIFF') && at(8, 'WAVE')) return is('audio', 'wav', 'audio/wav');
  if (at(4, 'ftyp')) {
    const end = Math.min(b.length, (b[2] << 8) + b[3]), brands = [];
    for (let o = 8; o + 4 <= end; o += 4) if (o !== 12) brands.push(String.fromCharCode(...b.subarray(o, o + 4)));
    const has = (...x) => x.some(v => brands.includes(v)), major = brands[0];
    if (major === 'avis') return is('animation', 'avif', 'image/avif');
    if (major === 'avif' || (has('avif') && /^(mif1|miaf)$/.test(major))) return is('image', 'avif', 'image/avif');
    if (/^(hei[cxms]|hev[cxms]|mif1|msf1)$/.test(major)) return is('image', 'heic', 'image/heic');
    if (/^(M4A|M4B)/.test(major)) return is('audio', 'm4a', 'audio/mp4');
    if (/^(crx|jp2|jpx)/.test(major)) return is('image', 'raw', 'application/octet-stream');
    return major === 'qt  ' ? is('video', 'mov', 'video/quicktime') : is('video', 'mp4', 'video/mp4');
  }
  if (['moov', 'mdat', 'wide', 'free', 'skip', 'pnot'].some(t => at(4, t))) return is('video', 'mov', 'video/quicktime');
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3)
    return find('webm', 80) > 0 ? is('video', 'webm', 'video/webm') : is('video', 'mkv', 'video/x-matroska');
  if (at(0, 'II*\0') || at(0, 'MM\0*')) return is('image', 'tiff', 'image/tiff');       // also most camera raw files
  if (at(0, '8BPS')) return is('image', 'psd', 'image/vnd.adobe.photoshop');
  if (at(0, '\0\0\0\x0cjP  ')) return is('image', 'jp2', 'image/jp2');
  if (at(0, 'BM') && b[14] >= 12 && !b[15]) return is('image', 'bmp', 'image/bmp');
  if (at(0, '\0\0\x01\0') && b[4]) return is('image', 'ico', 'image/x-icon');
  if (at(0, 'FLV\x01')) return is('video', 'flv', 'video/x-flv');
  if (at(0, 'OggS')) return find('\x80theora', 200) > 0 ? is('video', 'ogg', 'video/ogg') : is('audio', 'ogg', 'audio/ogg');
  if (b[0] === 0x30 && b[1] === 0x26 && b[2] === 0xb2 && b[3] === 0x75) return is('video', 'wmv', 'video/x-ms-wmv');
  if (b[0] === 0 && b[1] === 0 && b[2] === 1 && (b[3] === 0xba || b[3] === 0xb3)) return is('video', 'mpg', 'video/mpeg');
  if (b[0] === 0x47 && b[188] === 0x47 && b[376] === 0x47) return is('video', 'ts', 'video/mp2t');
  if (b[4] === 0x47 && b[196] === 0x47 && b[388] === 0x47) return is('video', 'mts', 'video/mp2t');
  if (at(0, 'ID3') || (b[0] === 0xff && (b[1] & 0xe6) === 0xe2)) return is('audio', 'mp3', 'audio/mpeg');
  if (at(0, 'fLaC')) return is('audio', 'flac', 'audio/flac');
  if (find('<svg', 2000) >= 0) return is('image', 'svg', 'image/svg+xml');
  return null;
}
const headOf = async blob => new Uint8Array(await blob.slice(0, 65536).arrayBuffer());

// Is the end of the file missing? Reads a few bytes, not the whole file.
async function isCut(blob, format) {
  const bytes = async (a, b) => new Uint8Array(await blob.slice(Math.max(0, a), b).arrayBuffer());
  const text = u => String.fromCharCode(...u);
  if (format === 'mp4' || format === 'mov') {
    let moov = false;
    for (let o = 0; o + 8 <= blob.size;) {
      const v = new DataView((await bytes(o, o + 16)).buffer);
      let size = v.getUint32(0);
      if (size === 1 && v.byteLength >= 16) size = Number(v.getBigUint64(8));
      if (size === 0) size = blob.size - o;
      const type = text(new Uint8Array(v.buffer, 4, 4));
      if (!/^[\w ©-]{4}$/.test(type) || size < 8) return !moov;
      if (type === 'moov') moov = true;
      if (o + size > blob.size) return true;
      o += size;
    }
    return !moov;
  }
  if (format === 'jpeg') { const t = await bytes(blob.size - 65536, blob.size); return !t.some((v, i) => v === 0xff && t[i + 1] === 0xd9); }
  if (format === 'png' || format === 'apng') return !text(await bytes(blob.size - 4096, blob.size)).includes('IEND');
  if (format === 'gif') return !(await bytes(blob.size - 16, blob.size)).includes(0x3b);
  if (format === 'webp') return new DataView((await bytes(4, 8)).buffer).getUint32(0, true) + 8 > blob.size;
  return false;
}

// ---- Opening ----

export async function openMedia(input, opts = {}) {
  if (input === 'display') return openDisplay(opts);                       // first, while the click still counts
  if (typeof MediaStream !== 'undefined' && input instanceof MediaStream) return openStream(input, opts, 'Live video');
  const { files, name } = await collect(input);
  if (files.length === 1) return openOne(files[0], opts);
  const kinds = await Promise.all(files.map(async f => ({ f, k: sniff(await headOf(f).catch(() => new Uint8Array())) })));
  const pictures = kinds.filter(x => x.k?.kind === 'image' || x.k?.kind === 'animation').map(x => x.f);
  if (pictures.length > 1) return openSlides(pictures, name, opts);
  const one = pictures[0] ?? kinds.find(x => x.k?.kind === 'video')?.f;
  if (!one) throw oops('noPictures', name);
  return openOne(one, opts);
}

// Turns every kind of input into a list of Files (or { url, name } for things best streamed from their address).
async function collect(input) {
  if (input?.dataTransfer || input?.clipboardData) input = input.dataTransfer ?? input.clipboardData;
  if (typeof DataTransfer !== 'undefined' && input instanceof DataTransfer) {
    // Everything is read out before the first await: the browser empties a DataTransfer when the event ends.
    const link = (input.getData('text/uri-list') || input.getData('text/plain')).split('\n').map(s => s.trim()).find(s => s && s[0] !== '#');
    const items = [...input.items].filter(i => i.kind === 'file').map(i => ({ file: i.getAsFile(), handle: i.getAsFileSystemHandle?.() }));
    const got = await Promise.all(items.map(async i => await i.handle?.catch(() => null) ?? i.file));
    const real = got.filter(Boolean);
    if (real.length) input = real.length === 1 ? real[0] : real;
    else if (link && /^(https?:|file:|data:|blob:|~?\/)/.test(link)) input = link;
    else throw oops('nothing');
  }
  if (typeof input === 'string' || input instanceof URL) return { files: [await fromUrl(String(input).trim())] };
  if (input instanceof Blob) return { files: [input], name: input.name };
  if (input?.kind === 'file') return { files: [await handleFile(input)], name: input.name };
  if (input?.kind === 'directory') return { files: await walk([input]), name: input.name };
  if (input?.length) {
    const list = [...input], files = list.length === 1 ? list : await walk(list);
    return { files, name: list[0].webkitRelativePath?.split('/')[0] || 'This selection' };
  }
  throw oops('nothing');
}
const handleFile = h => h.getFile().catch(e => { throw oops('missing', h.name, e); });

async function walk(list, depth = 0) {
  const out = [];
  for (const x of list) {
    if (x.name.startsWith('.') || out.length >= 5000) continue;
    if (x.kind === 'directory') { if (depth < 5) out.push(...await walk(await Array.fromAsync(x.values()), depth + 1)); }
    else { const f = x.kind === 'file' ? await x.getFile().catch(() => null) : x; if (f) { f.order = x.webkitRelativePath || x.name; out.push(f); } }
  }
  if (depth === 0 && !out.length) throw oops('noPictures', list[0]?.name ?? 'This folder');
  return out.sort((a, b) => (a.order ?? a.name).localeCompare(b.order ?? b.name, undefined, { numeric: true, sensitivity: 'base' }));
}

async function fromUrl(url) {
  const local = /^(file:|~\/|\/(Users|Volumes|private|tmp|var)\/)/.test(url);
  let name = 'This link';
  try { name = decodeURIComponent(url.split(/[?#]/)[0].split('/').pop()) || name; } catch {}
  if (/^(data|blob):/.test(url)) name = 'This picture';
  const src = local ? `${API}/local?path=${encodeURIComponent(url)}` : url;
  const res = await fetch(src, /^(data|blob):/.test(url) ? {} : { headers: { range: 'bytes=0-65535' } }).catch(e => {
    throw oops(new URL(src, location.href).origin === location.origin ? 'missing' : 'blocked', name, e);
  });
  if (!res.ok) { const why = await res.text(); throw oops(local && !/no such/.test(why) ? (res.status === 415 ? 'unknown' : 'helper') : 'missing', name); }
  if (local && res.headers.get('content-type')?.includes('text/html')) { await res.body?.cancel(); throw oops('helper', name); }
  const reader = res.body.getReader(), parts = [];
  let n = 0;
  while (n < 65536) { const { value, done } = await reader.read(); if (done) break; parts.push(value); n += value.length; }
  reader.cancel().catch(() => {});
  const k = sniff(await headOf(new Blob(parts)));
  if (k?.kind === 'video') return { url: src, name, sniffed: k, local: local ? url : null };
  if (!k) throw oops(n ? 'unknown' : 'empty', name);
  const blob = await (await fetch(src)).blob();
  return new File([blob], name, { type: k.mime });
}

async function openOne(file, opts) {
  const name = file.name || 'This file';
  if (file.size === 0) throw oops('empty', name);
  let k = file.sniffed;
  if (!k) {
    const head = await headOf(file).catch(e => { throw oops('missing', name, e); });
    k = sniff(head);
    if (!k) throw oops('unknown', name);
  }
  if (k.kind === 'audio') throw oops('sound', name);
  if (k.kind === 'video') return openVideo(file, k, opts);
  if (k.kind === 'animation') { const a = await openAnimation(file, k, opts); if (a) return a; }
  return openStill(file, k, opts);
}

// ---- What all sources share ----

function source(kind, name, opts, parts) {
  let shown = null, shownAt = -1, dead = false, warning = null;
  const s = {
    kind, name, el: null, duration: 0, playing: false,
    get warning() { return warning; },
    play() {}, pause() {}, setLoop() {}, setSpeed() {}, setVolume() {}, seek() {}, audioNode: () => null,
    // parts.current(nowMs) gives { image, id }; a new id means a new picture.
    update(gl, tex, nowMs = performance.now()) {
      if (dead) return false;
      const now = parts.current(nowMs);
      if (!now || (now.id === shownAt && tex === shown)) return false;
      if (!upload(gl, tex, now.image, tex !== shown, opts.flipY)) return false;
      shown = tex; shownAt = now.id;
      return true;
    },
    dispose() { if (dead) return; dead = true; shown = null; parts.dispose?.(); },
  };
  Object.defineProperties(s, Object.getOwnPropertyDescriptors(parts.api ?? {}));
  s.warn = text => { warning = text; opts.onWarning?.(text); };
  return s;
}

function upload(gl, tex, image, fresh, flipY = false) {
  const T = gl.TEXTURE_2D, bound = gl.getParameter(gl.TEXTURE_BINDING_2D), pbo = gl.PIXEL_UNPACK_BUFFER && gl.getParameter(gl.PIXEL_UNPACK_BUFFER_BINDING);
  const flip = gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL), pre = gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL);
  if (pbo) gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
  gl.bindTexture(T, tex);
  if (fresh) {
    gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(T, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(T, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flipY);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);               // the texture holds premultiplied alpha
  let ok = true;
  try { gl.texImage2D(T, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image); } catch { ok = false; }
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flip);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, pre);
  gl.bindTexture(T, bound);
  if (pbo) gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, pbo);
  return ok;
}

// A play head for sources that have no player of their own.
function clock(length, opts, onEnd) {
  const c = { pos: 0, dir: 1, speed: opts.speed ?? 1, mode: opts.loop ?? 'loop', playing: opts.autoplay !== false, last: null,
    tick(now) {
      const dt = c.last === null || !c.playing ? 0 : Math.max(0, now - c.last) / 1000;
      c.last = now;
      const D = length();
      if (!D) return 0;
      c.pos += dt * c.speed * c.dir;
      if (c.pos >= D || c.pos < 0) {
        if (c.mode === 'loop') c.pos = ((c.pos % D) + D) % D;
        else if (c.mode === 'pingpong') { const p = (((c.dir > 0 ? c.pos : 2 * D - c.pos) % (2 * D)) + 2 * D) % (2 * D); c.dir = p < D ? 1 : -1; c.pos = p < D ? p : 2 * D - p; }
        else { c.pos = D; if (c.playing) { c.playing = false; onEnd?.(); } }
      }
      return c.pos = Math.min(c.pos, D - 1e-6);
    } };
  return c;
}
const clockApi = (c, length) => ({
  get playing() { return c.playing; }, get time() { return c.pos; }, get duration() { return length(); },
  play() { if (c.mode === 'once' && c.pos >= length() - 1e-3) c.pos = 0; c.playing = true; },
  pause() { c.playing = false; },
  get loop() { return c.mode; }, get speed() { return c.speed; },
  setLoop(m) { c.mode = checkLoop(m); if (m !== 'pingpong') c.dir = 1; },
  setSpeed(v) { c.speed = Math.max(0, Number(v) || 0); },
  seek(t) { c.pos = Math.min(Math.max(0, t), Math.max(0, length() - 1e-6)); },
});
function checkLoop(m) { if (!['loop', 'pingpong', 'once'].includes(m)) throw new TypeError(`setLoop takes 'loop', 'pingpong' or 'once', not ${m}`); return m; }

// ---- Helper on the dev server ----

async function rescue(file, opts, name) {
  opts.onStatus?.(`Converting ${name}...`);
  const q = file.local ? `?path=${encodeURIComponent(file.local)}` : '';
  const body = q ? undefined : file.url ? await (await fetch(file.url)).blob() : file;
  const res = await fetch(`${API}/rescue${q}`, { method: 'POST', body, headers: { 'x-media': '1' } }).catch(() => null);
  if (res?.ok && res.headers.get('content-type')?.includes('json')) { opts.onStatus?.(''); return (await res.json()).url; }
  const code = !res || res.status === 404 || res.ok ? 'helper' : 'convert';
  throw oops(code, name, new Error(res ? await res.text() : 'no answer'));
}
const forget = url => fetch(url, { method: 'DELETE', headers: { 'x-media': '1' }, keepalive: true }).catch(() => {});

// ---- Stills ----

async function drawStill(file, k, opts) {
  const name = file.name || 'This file';
  const cut = await isCut(file, k.format);
  let bmp = null;
  if (k.format === 'svg') {
    const img = new Image(), url = URL.createObjectURL(new Blob([file], { type: k.mime }));
    img.src = url;
    try { await img.decode(); bmp = await rasterSvg(img); } catch {} finally { URL.revokeObjectURL(url); }
  } else {
    const typed = new Blob([file], { type: k.mime });                     // turned the way its EXIF says
    bmp = await createImageBitmap(typed, { imageOrientation: 'from-image' }).catch(() => null);
    if (!bmp && ['heic', 'tiff', 'psd', 'jp2', 'raw'].includes(k.format)) {
      const url = await rescue(file, opts, name);
      try { bmp = await createImageBitmap(await (await fetch(url)).blob()).catch(() => null); } finally { forget(url); }
    }
  }
  if (!bmp) throw oops(cut ? 'cut' : 'damaged', name);
  const s = Math.min(1, (opts.maxSize ?? 4096) / Math.max(bmp.width, bmp.height));
  const canvas = new OffscreenCanvas(Math.max(1, Math.round(bmp.width * s)), Math.max(1, Math.round(bmp.height * s)));
  const g = canvas.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return { canvas, cut };
}
async function rasterSvg(img) {
  const w = img.naturalWidth || 1024, h = img.naturalHeight || 1024, s = Math.max(1, 1920 / Math.max(w, h));
  const c = new OffscreenCanvas(Math.round(w * s), Math.round(h * s));
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.transferToImageBitmap();
}
const free = canvas => { canvas.width = canvas.height = 0; };             // gives the memory back now, not at the next clean-up

async function openStill(file, k, opts) {
  const { canvas, cut } = await drawStill(file, k, opts);
  const s = source('image', file.name || 'Pasted picture', opts, {
    current: () => ({ image: canvas, id: 0 }),
    dispose: () => free(canvas),
    api: { el: canvas, width: canvas.width, height: canvas.height },
  });
  if (cut) s.warn(`${s.name} looks cut off, so part of the picture may be grey or missing.`);
  return s;
}

// ---- GIF, animated WebP, AVIF and APNG ----

async function openAnimation(file, k, opts) {
  const name = file.name || 'This animation';
  const cut = await isCut(file, k.format);
  const bad = e => oops(cut ? 'cut' : 'damaged', name, e);
  let dec;
  try {
    dec = new ImageDecoder({ data: await file.arrayBuffer(), type: k.mime, preferAnimation: true });
    await dec.tracks.ready;
    await dec.completed.catch(() => {});
  } catch (e) { dec?.close(); throw bad(e); }
  const count = dec.tracks.selectedTrack?.frameCount ?? 0;
  const starts = [], frames = new Map();
  let end = 0, dead = false, keepAll = true, wanted = 0, dir = 1, busy = false, shown = null, total = count;
  const decode = async i => {
    const { image } = await dec.decode({ frameIndex: i });
    if (dead) { image.close(); throw new Error('disposed'); }
    return image;
  };
  const time = f => (f.duration > 0 ? f.duration / 1e6 : 0.1);
  try { const f = await decode(0); frames.set(0, f); starts.push(0); end = time(f); }
  catch (e) { dec.close(); throw bad(e); }
  const first = frames.get(0), width = first.displayWidth, height = first.displayHeight;
  if (count <= 1) { first.close(); dec.close(); return null; }            // one frame: a still
  keepAll = width * height * 4 * count <= CACHE_BYTES;

  // Reads every frame once, for the timing and (when it fits) the cache. Small ones finish before openMedia returns.
  const scan = (async () => {
    for (let i = 1; i < count && !dead; i++) {
      let f;
      try { f = await decode(i); } catch { total = i; break; }
      starts.push(end); end += time(f);
      if (keepAll) frames.set(i, f); else f.close();
    }
  })();
  await Promise.race([scan, new Promise(r => setTimeout(r, 1500))]);

  const fetchAhead = async () => {                                        // only for animations too big to keep
    if (busy || dead || keepAll) return;
    busy = true;
    try {
      for (;;) {
        const need = [0, 1, 2, 3].map(j => ((wanted + j * dir) % starts.length + starts.length) % starts.length);
        for (const [i, f] of frames) if (!need.includes(i) && i !== shown) { f.close(); frames.delete(i); }
        const i = need.find(n => !frames.has(n));
        if (i === undefined || dead) break;
        frames.set(i, await decode(i));
      }
    } catch {} finally { busy = false; }
  };
  const length = () => end;
  const c = clock(length, opts, () => opts.onEnd?.(s));
  const s = source('animation', name, opts, {
    current(now) {
      const t = c.tick(now);
      let a = 0, b = starts.length - 1;
      while (a < b) { const m = (a + b + 1) >> 1; if (starts[m] <= t) a = m; else b = m - 1; }
      wanted = a; dir = c.dir;
      if (!keepAll) fetchAhead();
      if (frames.has(a)) shown = a;
      return frames.has(shown) ? { image: frames.get(shown), id: shown } : null;
    },
    dispose() { dead = true; for (const f of frames.values()) f.close(); frames.clear(); dec.close(); },
    api: clockApi(c, length),
  });
  Object.assign(s, { width, height });
  if (cut || total < count) s.warn(`${name} looks cut off, so only the part that is there will play.`);
  return s;
}

// ---- A folder of pictures ----

async function openSlides(files, name, opts) {
  const hold = Math.max(0.05, opts.slideSeconds ?? 3), ready = new Map(), loading = new Set();
  let list = files, dead = false, shown = null, bad = 0;
  const load = async f => {
    if (ready.has(f) || loading.has(f) || dead) return;
    loading.add(f);
    try {
      const { canvas } = await drawStill(f, sniff(await headOf(f)), { ...opts, onStatus: undefined });
      if (dead) free(canvas); else ready.set(f, canvas);
    } catch { bad++; list = list.filter(x => x !== f); } finally { loading.delete(f); }
  };
  while (list.length && !ready.size) await load(list[0]);
  if (!list.length) throw oops('noPictures', name);
  shown = list[0];
  const length = () => list.length * hold;
  const c = clock(length, opts, () => opts.onEnd?.(s));
  const s = source('slideshow', name || 'Slideshow', opts, {
    current(now) {
      const i = Math.min(list.length - 1, Math.floor(c.tick(now) / hold)), n = list.length;
      const near = [list[i], list[(i + c.dir + n) % n]];
      for (const f of near) load(f);
      if (ready.has(list[i])) shown = list[i];
      for (const [f, canvas] of ready) if (f !== shown && !near.includes(f)) { free(canvas); ready.delete(f); }
      return ready.has(shown) ? { image: ready.get(shown), id: shown } : null;
    },
    dispose() { dead = true; for (const x of ready.values()) free(x); ready.clear(); },
  });
  Object.defineProperties(s, Object.getOwnPropertyDescriptors(clockApi(c, length)));
  Object.defineProperties(s, {
    el: { get: () => ready.get(shown) }, width: { get: () => ready.get(shown)?.width }, height: { get: () => ready.get(shown)?.height },
    slides: { get: () => list.map(f => f.name) }, current: { get: () => shown.name }, skipped: { get: () => bad },
  });
  return s;
}

// ---- Video ----

function makePlayer() {
  const el = document.createElement('video');
  el.playsInline = true;
  el.preload = 'auto';
  el.crossOrigin = 'anonymous';
  const p = { el, id: 0, node: null, ctx: null };
  const onFrame = () => { p.id++; p.rvfc = el.requestVideoFrameCallback(onFrame); };
  p.rvfc = el.requestVideoFrameCallback(onFrame);
  p.play = async () => {
    try { await el.play(); } catch (e) {
      if (e.name !== 'NotAllowedError') return;
      el.muted = p.hushed = true;                                         // no click on the page yet: play without sound
      await el.play().catch(() => {});
    }
  };
  p.volume = v => { el.volume = Math.min(1, Math.max(0, v)); if (v > 0 && p.hushed && navigator.userActivation?.isActive) el.muted = p.hushed = false; };
  p.close = () => {
    el.cancelVideoFrameCallback(p.rvfc);
    p.node?.disconnect();
    el.pause();
    if (el.srcObject) { for (const t of el.srcObject.getTracks()) t.stop(); el.srcObject = null; }
    el.removeAttribute('src');
    el.load();                                                            // frees the decoder now
  };
  return p;
}

// Resolves true when the first picture is ready, false when Chrome cannot show it.
function loadInto(el, src) {
  return new Promise(done => {
    const end = ok => { clearTimeout(timer); el.removeEventListener('loadeddata', yes); el.removeEventListener('error', no); done(ok); };
    const yes = () => end(el.videoWidth > 0), no = () => end(false);      // sound only: Chrome lacks the picture's codec
    const timer = setTimeout(no, 20000);
    el.addEventListener('loadeddata', yes);
    el.addEventListener('error', no);
    el.src = src;
    el.load();
  });
}
const until = (el, event, ms = 3000) => new Promise(r => { const t = setTimeout(r, ms); el.addEventListener(event, () => { clearTimeout(t); r(); }, { once: true }); });

async function openVideo(file, k, opts) {
  const name = file.name || 'This video';
  const p = makePlayer(), el = p.el, blob = file instanceof Blob ? file : null;
  const cut = blob ? await isCut(blob, k.format) : false;
  let src = blob ? URL.createObjectURL(blob) : file.url, helped = null;
  const letGo = () => { p.close(); if (blob && src.startsWith('blob:')) URL.revokeObjectURL(src); if (helped) forget(helped); };
  if (!await loadInto(el, src)) {
    if (cut && (k.format === 'mp4' || k.format === 'mov')) { letGo(); throw oops('cut', name); }
    try { helped = await rescue(file, opts, name); } catch (e) { letGo(); throw e.code === 'convert' ? oops(cut ? 'cut' : 'damaged', name, e) : e; }
    if (blob) URL.revokeObjectURL(src);
    src = helped;
    if (!await loadInto(el, src)) { letGo(); throw oops('damaged', name); }
  }
  if (el.duration === Infinity) {                                         // a browser recording without a length in it
    const t = until(el, 'durationchange');
    el.currentTime = 1e7;
    await t;
    const back = until(el, 'seeked');
    el.currentTime = 0;
    await back;
  }

  let mode = checkLoop(opts.loop ?? 'loop'), speed = opts.speed ?? 1, playing = false, dead = false, back = null, stop = null;
  const length = () => stop ?? el.duration;
  const setRate = () => { el.playbackRate = Math.min(16, Math.max(0.0625, speed)); };
  const run = () => { if (speed > 0) p.play(); else el.pause(); };
  const applyLoop = () => { el.loop = mode === 'loop' && stop === null; };

  // Backwards: Chrome's player cannot do it, so the frames are decoded separately, a short stretch at a time.
  const makeBack = () => {
    back = { pos: length(), on: false, frames: [], from: length(), busy: false, reader: null, failed: false, last: null, shown: null };
    const b = back;
    b.opening = openReverse(helped || !blob ? src : blob).then(r => { if (dead || back !== b) r.close(); else { b.reader = r; fill(b); } }, () => { b.failed = true; });
  };
  const fill = async b => {
    if (b.busy || !b.reader || back !== b) return;
    b.busy = true;
    try {
      while (back === b && !dead && b.from > 0 && b.from > b.pos - 1.5 * b.reader.stretch) {
        const from = Math.max(0, b.from - b.reader.stretch), got = await b.reader.read(from, b.from);
        if (back !== b) return;
        b.frames = got.concat(b.frames);
        b.from = from;
      }
    } catch { b.failed = true; } finally { b.busy = false; }
  };
  const dropBack = () => { const b = back; back = null; if (b) { b.frames = []; b.reader?.close(); } };
  const finished = () => {
    if (dead) return;
    if (mode === 'pingpong' && playing) {
      if (!back) makeBack();
      if (!back.failed) { back.on = true; back.pos = length(); back.last = null; el.pause(); el.currentTime = 0; return; }
      s.warn(`${name} cannot play backwards here, so it loops instead.`);
      mode = 'loop'; dropBack(); applyLoop();
    }
    if (mode === 'loop') { el.currentTime = 0; run(); return; }
    playing = false;
    opts.onEnd?.(s);
  };
  el.addEventListener('ended', finished);
  el.addEventListener('error', async () => {                              // the good part ends early: play up to there
    if (dead || stop !== null || !el.error) return;
    stop = Math.max(0.05, el.currentTime - 0.05);
    applyLoop();
    s.warn(`${name} is damaged or cut off after ${stop.toFixed(1)} seconds, so only that part plays.`);
    await loadInto(el, src);
    setRate();
    if (playing && !dead) run();
  });

  const s = source('video', name, opts, {
    current(now) {
      if (stop !== null && el.currentTime >= stop && !back?.on && playing) finished();
      if (mode === 'pingpong' && playing && !back && el.duration - el.currentTime < 1.5 * Math.max(1, speed)) makeBack();
      if (!back?.on) return el.readyState >= 2 ? { image: el, id: `v${p.id}` } : null;
      const b = back;
      if (b.failed && !b.frames.length) { b.on = false; finished(); return null; }
      const i = b.frames.findLastIndex(f => f.t <= b.pos), f = b.frames[Math.max(0, i)];
      // Holds still until the frame it needs is decoded.
      const dt = b.last === null || !playing || !(b.from <= b.pos && f) ? 0 : (now - b.last) / 1000;
      b.last = now;
      b.pos -= dt * speed;
      if (i >= 0) b.frames.length = i + 1;
      fill(b);
      if (b.pos <= 0) { dropBack(); if (playing) run(); }
      return f ? { image: f.canvas, id: `b${f.t}` } : null;
    },
    dispose() { dead = true; playing = false; dropBack(); letGo(); },
    api: {
      el,
      get width() { return el.videoWidth; }, get height() { return el.videoHeight; }, get duration() { return length(); },
      get playing() { return playing; }, get time() { return back?.on ? Math.max(0, back.pos) : el.currentTime; }, get reversed() { return !!back?.on; },
      get loop() { return mode; }, get speed() { return speed; }, get volume() { return el.muted ? 0 : el.volume; },
      get needsClickForSound() { return !!p.hushed; },           // call setVolume() from a click to turn it on
      play() { playing = true; if (!back?.on) run(); },
      pause() { playing = false; el.pause(); },
      setLoop(m) { mode = checkLoop(m); applyLoop(); if (m !== 'pingpong' && back) { const on = back.on; dropBack(); if (on && playing) run(); } },
      setSpeed(v) { speed = Math.max(0, Number(v) || 0); setRate(); if (playing && !back?.on) run(); },
      setVolume(v) { p.volume(v); },
      seek(t) { dropBack(); el.currentTime = Math.min(Math.max(0, t), Math.max(0, length() - 0.001)); if (playing) run(); },
      audioNode: ctx => audioOf(p, ctx, () => ctx.createMediaElementSource(el)),
    },
  });
  s.converted = !!helped;
  if (cut) s.warn(`${name} looks cut off, so it may stop early.`);
  applyLoop();
  setRate();
  p.volume(opts.volume ?? 1);
  if (opts.autoplay !== false) s.play();
  return s;
}

// The sound as a Web Audio node. After this the sound is only heard if you connect the node to something.
function audioOf(p, ctx, make) {
  if (p.node && p.ctx !== ctx) throw new Error('audioNode() was already used with another AudioContext.');
  p.ctx = ctx;
  return p.node ??= make();
}

async function openReverse(src) {
  const { Input, ALL_FORMATS, BlobSource, UrlSource, CanvasSink } = await import('mediabunny');
  const input = new Input({ formats: ALL_FORMATS, source: src instanceof Blob ? new BlobSource(src) : new UrlSource(new URL(src, location.href).href) });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track || !await track.canDecode()) throw new Error('cannot decode');
    const { averagePacketRate: fps } = await track.computePacketStats(60), w = track.displayWidth, h = track.displayHeight;
    const s = Math.min(1, 1920 / Math.max(w, h)), first = await track.getFirstTimestamp();
    const sink = new CanvasSink(track, { width: Math.round(w * s), height: Math.round(h * s), fit: 'fill' });
    return {
      stretch: 24 / Math.max(1, fps),
      async read(a, b) {
        const out = [];
        for await (const f of sink.canvases(a + first, b + first)) if (f.timestamp - first < b - 1e-4 && (f.timestamp - first >= a - 1e-4)) out.push({ canvas: f.canvas, t: f.timestamp - first });
        return out;
      },
      close() { input.dispose(); },
    };
  } catch (e) { input.dispose(); throw e; }
}

// ---- A shared tab, window or screen ----

async function openDisplay(opts) {
  if (!navigator.mediaDevices?.getDisplayMedia) throw oops('shareUnsupported');
  let stream;
  try {
    stream = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: { ideal: 60 }, width: { max: 3840 }, height: { max: 2160 } },
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, suppressLocalAudioPlayback: false },
      systemAudio: 'include', surfaceSwitching: 'include', selfBrowserSurface: 'exclude', ...opts.display,
    });
  } catch (e) { throw oops(e.name === 'NotAllowedError' || e.name === 'AbortError' ? 'shareCancelled' : 'shareUnsupported', '', e); }
  return openStream(stream, opts, stream.getVideoTracks()[0]?.label || 'Shared screen');
}

async function openStream(stream, opts, name) {
  const p = makePlayer(), el = p.el;
  el.muted = true;                                                        // it is already playing where it comes from
  el.srcObject = stream;
  let live = true, gain = null;
  const track = stream.getVideoTracks()[0];
  if (!track) { p.close(); throw oops('nothing'); }
  const s = source('display', name, opts, {
    current: () => el.readyState >= 2 ? { image: el, id: p.id } : null,
    dispose() { live = false; p.close(); gain?.disconnect(); },
    api: {
      el, duration: Infinity,
      get width() { return el.videoWidth; }, get height() { return el.videoHeight; }, get time() { return el.currentTime; },
      get playing() { return live && !el.paused; },
      play() { p.play(); }, pause() { el.pause(); },
      setVolume(v) { this.volume = v; if (gain) gain.gain.value = v; },
      audioNode(ctx) {
        if (!stream.getAudioTracks().length) return null;
        return gain ??= audioOf(p, ctx, () => { const from = ctx.createMediaStreamSource(stream), g = ctx.createGain(); g.gain.value = this.volume ?? 1; from.connect(g); return g; });
      },
    },
  });
  track.addEventListener('ended', () => { if (live) { live = false; opts.onEnd?.(s); } });   // the person pressed "Stop sharing"
  if (el.readyState < 2) await Promise.all([until(el, 'loadeddata', 10000), p.play()]);
  if (!el.videoWidth) { s.dispose(); throw oops('nothing'); }
  return s;
}
