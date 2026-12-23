// Records a canvas to a constant-frame-rate MP4 (hardware H.264 or HEVC, optional AAC), streamed to disk as it goes.
//
//   const rec = createRecorder({ canvas, width: 1920, height: 1080, fps: 60, audioStream });
//   rec.start();                       // in a click handler or not; no need to await
//   rec.frame(rafTimestamp);           // right after drawing, in the same task
//   const clip = await rec.stop();     // { url, blob, path, frames, duration, duplicated, dropped }
//
// sink: 'server' (save-plugin.js, default; falls back to 'opfs' when the plugin is not there), 'opfs', 'memory',
// or a FileSystemFileHandle from showSaveFilePicker().
import { Output, Mp4OutputFormat, StreamTarget, BufferTarget, EncodedVideoPacketSource, EncodedPacket,
  AudioSampleSource, AudioSample } from 'mediabunny';

const API = '/__media/clip';
const MAX_WAITING = 10;           // distinct frames held while the encoder catches up (about 80 MB at 1080p)
const MAX_ENCODING = 6;
const MAX_UNWRITTEN = 256e6;      // bytes encoded but not on disk yet

export function createRecorder({ canvas, width = canvas.width, height = canvas.height, fps = 60, audioStream = null,
  codec = 'h264', bitrate = 40e6, audioBitrate = 256e3, fit = 'cover', sink = 'server', name, maxMinutes = 20, onError, onLimit }) {
  if (width % 2 || height % 2) throw new Error(`Video sizes must be even numbers, not ${width}x${height}.`);
  const maxFrames = Math.round(maxMinutes * 60 * fps);
  const stats = { frames: 0, duplicated: 0, dropped: 0, bytes: 0 };
  let state = 'idle', error = null, ready = null, encoder, output, video, audio, dest;
  let t0 = 0, lastStamp = 0, next = 0, last = null, unwritten = 0, mux = Promise.resolve(), wake = null, scaler = null;
  const queue = [];               // { frame, slot, end }: show `frame` for the slots [slot, end)

  const fail = e => {
    if (error) return;
    error = e instanceof Error ? e : new Error(String(e));
    onError?.(error);
    wake?.();
  };

  async function open() {
    const config = await pickConfig({ codec, width, height, fps, bitrate });
    dest = await openSink(sink, name ?? `clip-${stamp()}`);
    output = new Output({ format: new Mp4OutputFormat({ fastStart: 'reserve' }), target: dest.target });
    video = new EncodedVideoPacketSource(codec === 'hevc' ? 'hevc' : 'avc');
    output.addVideoTrack(video, { frameRate: fps, maximumPacketCount: maxFrames });
    if (audioStream) {
      audio = await openAudio(audioStream, audioBitrate, fail);
      output.addAudioTrack(audio.source, { maximumPacketCount: Math.ceil(maxMinutes * 60 * audio.rate / 1024) + 64 });
    }
    await output.start();
    let first = true;
    encoder = new VideoEncoder({
      error: fail,
      output(chunk, meta) {
        const data = new Uint8Array(chunk.byteLength);
        chunk.copyTo(data);
        const slot = Math.round(chunk.timestamp * fps / 1e6);
        if (first) meta = tagBt709(meta), first = false; else meta = undefined;
        unwritten += data.length;
        stats.bytes += data.length;
        mux = mux.then(() => error ? undefined : video.add(new EncodedPacket(data, chunk.type, slot / fps, 1 / fps), meta))
          .catch(fail).then(() => { unwritten -= data.length; pump(); });
      },
    });
    encoder.addEventListener('dequeue', pump);
    encoder.configure(config);
    pump();
  }

  // Feeds the encoder from the queue. Never blocks the page.
  function pump() {
    if (error) { for (const q of queue.splice(0)) q.frame.close(); return wake?.(); }
    while (encoder?.state === 'configured' && queue.length && encoder.encodeQueueSize < MAX_ENCODING && unwritten < MAX_UNWRITTEN) {
      const q = queue[0], n = q.slot++;
      const f = new VideoFrame(q.frame, { timestamp: Math.round(n * 1e6 / fps), duration: Math.round(1e6 / fps) });
      try { encoder.encode(f, { keyFrame: n % fps === 0 }); } catch (e) { fail(e); } finally { f.close(); }
      if (q.slot >= q.end) queue.shift().frame.close();
    }
    if (!queue.length) wake?.();
  }

  function push(frame, slot, end) { queue.push({ frame, slot, end }); }

  function grab(source) {
    const w = source.displayWidth ?? source.width, h = source.displayHeight ?? source.height;
    const init = { timestamp: 0, alpha: 'discard' };
    if (w === width && h === height) return new VideoFrame(source, init);
    scaler ??= new OffscreenCanvas(width, height).getContext('2d', { alpha: false });
    const s = Math[fit === 'cover' ? 'max' : 'min'](width / w, height / h);
    scaler.fillRect(0, 0, width, height);
    scaler.imageSmoothingQuality = 'high';
    scaler.drawImage(source, (width - w * s) / 2, (height - h * s) / 2, w * s, h * s);
    return new VideoFrame(scaler.canvas, init);
  }

  return {
    stats,
    get state() { return state; },
    get error() { return error; },

    start() {
      if (state !== 'idle') throw new Error('This recorder was already started. Make a new one for each clip.');
      state = 'recording';
      ready = open();
      ready.catch(fail);
      return ready;
    },

    // Call once per drawn frame. Returns true when the picture was taken, false when it was not needed (a display
    // faster than fps) or the encoder is behind (the gap is filled with the picture before it, so time stays right).
    frame(timestampMs = performance.now(), source = canvas) {
      if (state !== 'recording' || error) return false;
      lastStamp = Math.abs(performance.now() - timestampMs) < 1000 ? timestampMs : 0;                       // 0: not running on the page's clock
      if (!last) { t0 = timestampMs; audio?.begin(timestampMs); }
      const at = (timestampMs - t0) * fps / 1000;
      // A frame owns the next slot when it is within 3/4 of a slot of it. The slack stops a display that runs at
      // 59.94 Hz, or shaky timestamps, from flipping between a skipped and a doubled frame.
      if (at < next - 0.75) return false;
      const slot = at < next + 0.75 ? next : Math.round(at);
      if (slot >= maxFrames) { if (!stats.limitReached) { stats.limitReached = true; audio?.cap(maxFrames / fps); onLimit?.(maxMinutes); } return false; }
      if (queue.length >= MAX_WAITING) { stats.dropped++; pump(); return false; }
      let shot;
      try { shot = grab(source); } catch (e) { fail(e); return false; }
      if (slot > next) { push(last, next, slot); stats.duplicated += slot - next; } else last?.close();
      last = shot.clone();
      push(shot, slot, slot + 1);
      next = slot + 1;
      stats.frames = next;
      audio?.keepUp(next / fps);
      if (encoder) pump();
      return true;
    },

    // For rendering faster or slower than real time: await this before each frame() so that none is dropped.
    async ready() {
      await ready;
      while (!error && (queue.length > 2 || unwritten > MAX_UNWRITTEN / 2)) await new Promise(r => setTimeout(r, 1));
    },

    async stop() {
      if (state !== 'recording') throw new Error('This recorder is not recording.');
      state = 'stopping';
      // Pictures the encoder had no room for at the end still count: hold the last one until now, so the length is true.
      if (last && lastStamp && performance.now() - lastStamp < 3000) { const end = Math.min(maxFrames, Math.round((performance.now() - t0) * fps / 1000)); if (end > next) { push(last.clone(), next, end); stats.duplicated += end - next; stats.frames = next = end; audio?.keepUp(next / fps); } }
      try {
        await ready;
        if (!next) throw new Error('Nothing was recorded: no frame was drawn between start and stop.');
        while (queue.length && !error) await new Promise(r => { wake = r; pump(); });
        if (!error) await encoder.flush();
        await mux;
        if (audio && !error) await audio.end(next / fps);
        if (error) throw error;
        await output.finalize();
        const file = await dest.finish();
        state = 'done';
        return { ...file, frames: next, duration: next / fps, duplicated: stats.duplicated, dropped: stats.dropped };
      } catch (e) {
        state = 'failed';
        if (output && output.state !== 'finalized') await output.cancel().catch(() => {});
        await dest?.abort().catch(() => {});
        throw e;
      } finally {
        audio?.close();
        last?.close();
        last = null;
        for (const q of queue.splice(0)) q.frame.close();
        if (encoder && encoder.state !== 'closed') encoder.close();
      }
    },
  };
}

const stamp = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 23).replace(/[:.]/g, '-').replace('T', '_');

async function pickConfig({ codec, width, height, fps, bitrate }) {
  if (typeof VideoEncoder === 'undefined') throw new Error('This browser cannot record video. Use Chrome on http://localhost.');
  const rate = Math.ceil(width / 16) * Math.ceil(height / 16) * fps;      // macroblocks per second sets the level
  const h264 = rate <= 522240 && bitrate <= 62.5e6 ? '2a' : rate <= 983040 ? '33' : '34';
  const string = codec === 'hevc' ? `hvc1.1.6.L${rate <= 522240 ? 123 : 156}.B0` : `avc1.6400${h264}`;
  for (const hardwareAcceleration of ['prefer-hardware', 'no-preference']) {
    const config = { codec: string, width, height, framerate: fps, bitrate, bitrateMode: 'variable', latencyMode: 'quality',
      hardwareAcceleration, ...(codec === 'hevc' ? { hevc: { format: 'hevc' } } : { avc: { format: 'avc' } }) };
    if ((await VideoEncoder.isConfigSupported(config).catch(() => null))?.supported) return config;
  }
  throw new Error(`This computer cannot record ${codec.toUpperCase()} at ${width}x${height}, ${fps} frames a second.`);
}

// Chrome converts the canvas to limited-range BT.709 but labels the transfer curve sRGB (13). Players and editors
// expect 1-1-1, so relabel it, in the MP4 header and in the stream's own header (primaries 1, transfer 13, matrix 1).
function tagBt709(meta) {
  const c = meta.decoderConfig, d = new Uint8Array(ArrayBuffer.isView(c.description)
    ? c.description.buffer.slice(c.description.byteOffset, c.description.byteOffset + c.description.byteLength) : c.description.slice(0));
  const bit = i => d[i >> 3] >> (7 - (i & 7)) & 1;
  for (let i = 0, v = 0; i < d.length * 8; i++) {
    v = (v << 1 | bit(i)) & 0xffffff;
    if (i < 23 || v !== 0x010d01) continue;
    for (const k of [12, 13]) d[(i - 23 + k) >> 3] &= ~(1 << (7 - ((i - 23 + k) & 7)));      // 00001101 -> 00000001
    break;
  }
  return { decoderConfig: { ...c, description: d,
    colorSpace: { primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false } } };
}

// ---- Where the bytes go ----

async function openSink(sink, name) {
  if (sink === 'memory') {
    const target = new BufferTarget();
    return { target, abort: async () => {}, finish: async () => blobResult(new Blob([target.buffer], { type: 'video/mp4' }), null) };
  }
  if (sink === 'server') {
    const r = await fetch(`${API}?name=${encodeURIComponent(name)}`, { method: 'POST', headers: { 'x-media': '1' } }).catch(() => null);
    if (r?.ok && r.headers.get('content-type')?.includes('json')) {
      const { id } = await r.json();
      const call = async (method, path, body) => {
        const res = await fetch(`${API}/${id}${path}`, { method, body, headers: { 'x-media': '1' } });
        if (!res.ok) throw new Error(`The clip could not be saved: ${(await res.text()) || res.status}`);
        return res;
      };
      const stream = new WritableStream({ write: c => call('PUT', `?pos=${c.position}`, c.data) });
      return {
        target: new StreamTarget(stream, { chunked: true, chunkSize: 4 * 2 ** 20 }),
        abort: () => call('DELETE', ''),
        finish: async () => (await call('POST', '/done')).json(),           // { url, path, bytes }
      };
    }
    console.warn('recorder: save-plugin.js is not running, so the clip goes to browser storage.');
  }
  const own = typeof sink === 'string';
  const dir = own && await navigator.storage.getDirectory();
  const handle = own ? await dir.getFileHandle(`${name}.mp4`, { create: true }) : sink;
  const file = await handle.createWritable();
  return {
    target: new StreamTarget(new WritableStream({ write: c => file.write(c) }), { chunked: true, chunkSize: 4 * 2 ** 20 }),
    abort: async () => { await file.abort(); if (own) await dir.removeEntry(handle.name); },
    finish: async () => { await file.close(); return blobResult(await handle.getFile(), handle.name); },
  };
}

const blobResult = (blob, path) => ({ url: URL.createObjectURL(blob), blob, path, bytes: blob.size });

// ---- Sound ----

// Puts live sound on the same clock as the pictures. Samples are laid end to end; when the source stalls (a suspended
// AudioContext, a muted tab) the hole is filled with silence, so sound never slides against the picture.
async function openAudio(input, bitrate, fail) {
  let tap = null, stream = input;
  if (typeof AudioNode !== 'undefined' && input instanceof AudioNode) {
    tap = input.context.createMediaStreamDestination();
    input.connect(tap);
    stream = tap.stream;
  }
  const original = stream.getAudioTracks()[0];
  if (!original) throw new Error('The sound source has no audio track.');
  const track = original.clone();
  const reader = new MediaStreamTrackProcessor({ track }).readable.getReader();
  const source = new AudioSampleSource({ codec: 'aac', bitrate });
  let rate = input.context?.sampleRate ?? track.getSettings().sampleRate ?? 48000;
  let t0 = null, written = 0, limit = Infinity, chain = Promise.resolve(), closed = false;
  let offset = Infinity;                                                  // from the track's clock to the page's, in ms
  const held = [];

  const add = pcm => {                                                    // interleaved stereo f32
    const n = pcm.length / 2, s = new AudioSample({ data: pcm, format: 'f32', numberOfChannels: 2, sampleRate: rate, timestamp: written / rate });
    written += n;
    chain = chain.then(() => source.add(s)).catch(fail).finally(() => s.close());
  };
  const silence = to => { const upTo = Math.min(to, limit); while (written < upTo) add(new Float32Array(2 * Math.min(rate, upTo - written))); };
  const place = ({ pcm, ts }) => {
    let n = pcm.length / 2, from = 0;
    const at = Math.round((ts + offset - t0) / 1000 * rate);
    if (at - written > (written && rate * 0.06)) silence(at);             // a hole
    else if (written - at > rate * 0.06 || !written) from = Math.max(0, written - at);  // before the first frame, or already filled
    n = Math.min(n, from + limit - written);
    if (n > from) add(pcm.slice(from * 2, n * 2));
  };
  let first;
  const started = new Promise(r => first = r);
  (async () => {
    for (;;) {
      const { value: d, done } = await reader.read();
      if (done || closed) { d?.close(); break; }
      if (held.length === 0 && t0 === null) rate = d.sampleRate;
      first();
      const n = d.numberOfFrames, pcm = new Float32Array(n * 2), one = new Float32Array(n);
      for (let c = 0; c < 2; c++) {
        d.copyTo(one, { planeIndex: Math.min(c, d.numberOfChannels - 1), format: 'f32-planar' });
        for (let i = 0; i < n; i++) pcm[i * 2 + c] = one[i];
      }
      const same = d.sampleRate === rate, ts = d.timestamp / 1000;
      offset = Math.min(offset, performance.now() - ts - n / rate * 1000);  // the quickest delivery is the truest
      d.close();
      if (!same) continue;
      const block = { pcm, ts };
      if (t0 === null) { held.push(block); while (held.length > 50) held.shift(); } else place(block);
    }
  })().catch(e => closed || fail(e));
  await Promise.race([started, new Promise(r => setTimeout(r, 250))]);

  return {
    source,
    rate,
    begin(ms) {
      const now = performance.now();
      t0 = Math.abs(now - ms) < 1000 ? ms : now;
      for (const b of held.splice(0)) place(b);
    },
    keepUp(seconds) { if (seconds * rate - written > rate) silence(Math.round((seconds - 0.5) * rate)); },
    async end(seconds) {                                                  // same length as the picture
      limit = Math.round(seconds * rate);
      await new Promise(r => setTimeout(r, 60));                          // the last blocks are still on their way
      closed = true;
      silence(limit);
      await chain;
    },
    cap(seconds) { limit = Math.round(seconds * rate); },
    close() { closed = true; reader.cancel().catch(() => {}); track.stop(); if (tap) input.disconnect(tap); },
  };
}
