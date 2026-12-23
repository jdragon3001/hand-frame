// Vite dev-server plugin. `plugins: [savePlugin()]` gives the page four things a browser cannot do alone:
//   save     /__media/clip      recordings streamed to out/clips/ in pieces, so a long clip never sits in memory
//   play     /__media/clips/*   those clips, with range requests (seeking works)
//   rescue   /__media/rescue    pictures and videos Chrome cannot open: `sips` for HEIC, TIFF, PSD; `ffmpeg` for ProRes etc.
//   local    /__media/local     a file on this Mac by its path (file:///Users/... pasted into the page)
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, mkdtemp, open, readdir, rm, stat, access, link } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { pipeline } from 'node:stream/promises';
import { randomUUID } from 'node:crypto';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { sniff } from '../src/media/media.js';

export function savePlugin({ dir, ffmpeg = 'ffmpeg' } = {}) {
  const clips = new Map(), rescued = new Map();
  let scratch;

  const run = (cmd, args, res) => new Promise((ok, no) => {
    const p = execFile(cmd, args, { maxBuffer: 1e6 }, (e, _out, err) => e ? no(new Error(e.code === 'ENOENT' ? `${cmd} is not installed` : String(err).trim().split('\n').pop() || e.message)) : ok());
    res.on('close', () => { if (!res.writableEnded) p.kill('SIGKILL'); });         // the page gave up
  });

  async function handle(req, res, url) {
    const [, , area, id, action] = url.pathname.split('/');
    const json = o => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)); };
    const verb = `${req.method} ${area}`;

    if (verb === 'POST clip' && !id) {
      await mkdir(dir, { recursive: true });
      const base = (url.searchParams.get('name') ?? '').replace(/\.mp4$/i, '').replace(/[^\p{L}\p{N} _.-]+/gu, '-').replace(/^[.\s-]+/, '').slice(0, 100) || 'clip';
      const key = randomUUID(), part = path.join(dir, `.${key}.part`);
      clips.set(key, { base, part, file: await open(part, 'wx') });
      return json({ id: key });
    }
    if (area === 'clip') {
      const clip = clips.get(id);
      if (!clip) throw httpError(404, 'this recording is not open any more (was the dev server restarted?)');
      if (req.method === 'PUT') {
        let pos = Number(url.searchParams.get('pos'));
        if (!Number.isSafeInteger(pos) || pos < 0) throw httpError(400, 'bad position');
        for await (const b of req) for (let o = 0; o < b.length;) { const { bytesWritten } = await clip.file.write(b, o, b.length - o, pos); o += bytesWritten; pos += bytesWritten; }
        return json({ ok: true });
      }
      clips.delete(id);
      await clip.file.close();
      if (req.method === 'DELETE') { await rm(clip.part, { force: true }); return json({ ok: true }); }
      if (req.method !== 'POST' || action !== 'done') throw httpError(405, 'unknown request');
      for (let n = 1; ; n++) {                                                       // never write over an older clip
        const file = path.join(dir, `${clip.base}${n > 1 ? `-${n}` : ''}.mp4`);
        try { await link(clip.part, file); } catch (e) { if (e.code === 'EEXIST') continue; throw e; }
        await rm(clip.part);
        return json({ url: `/__media/clips/${encodeURIComponent(path.basename(file))}`, path: file, bytes: (await stat(file)).size });
      }
    }
    if (verb === 'GET clips' || verb === 'HEAD clips') {
      const name = decodeURIComponent(id ?? '');
      if (!name || name.startsWith('.') || /[/\\\0]/.test(name)) throw httpError(400, 'bad name');
      return send(req, res, path.join(dir, name));
    }
    if (area === 'clips' && (req.method === 'POST' && action === 'reveal' || req.method === 'DELETE')) {
      const name = decodeURIComponent(id ?? ''); if (!name || name.startsWith('.') || /[/\\\0]/.test(name) || !name.endsWith('.mp4')) throw httpError(400, 'bad name');
      const file = path.join(dir, name); await access(file);
      if (req.method === 'DELETE') await rm(file); else await run('open', ['-R', file], res);
      return json({ ok: true });
    }
    if (verb === 'POST rescue') {
      scratch ??= await mkdtemp(path.join(tmpdir(), 'media-rescue-'));
      const key = randomUUID(), local = url.searchParams.get('path');
      const input = local ? await localPath(local) : path.join(scratch, `${key}.in`);
      try {
        if (!local) await pipeline(req, createWriteStream(input));
        const kind = await sniffFile(input);
        if (!kind) throw httpError(415, 'not a picture or video');
        const still = kind.kind === 'image', deep = ['tiff', 'psd'].includes(kind.format);
        const out = path.join(scratch, `${key}.${still ? (deep ? 'png' : 'jpg') : 'mp4'}`);
        rescued.set(key, out);
        try {
          if (still) await run('sips', ['-s', 'format', deep ? 'png' : 'jpeg', ...(deep ? [] : ['-s', 'formatOptions', '95']), input, '--out', out], res);
          else await run(ffmpeg, ['-nostdin', '-v', 'error', '-protocol_whitelist', 'file', '-i', input, '-map', '0:v:0', '-map', '0:a:0?', '-sn', '-dn',
            '-vf', `scale=w='trunc(min(1,3840/max(iw,ih))*iw/2)*2':h='trunc(min(1,3840/max(iw,ih))*ih/2)*2':out_color_matrix=bt709:out_range=tv,format=yuv420p`,
            '-c:v', 'h264_videotoolbox', '-allow_sw', '1', '-b:v', '40M', '-g', '30', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
            '-c:a', 'aac', '-b:a', '256k', '-ac', '2', '-movflags', '+faststart', out], res);
          await access(out);                                                          // sips can fail and still exit 0
        } catch (e) { rescued.delete(key); await rm(out, { force: true }); throw httpError(422, e.message); }
        return json({ url: `/__media/rescued/${key}` });
      } finally { if (!local) await rm(input, { force: true }); }
    }
    if (area === 'rescued') {
      const file = rescued.get(id);
      if (!file) throw httpError(404, 'gone');
      if (req.method === 'DELETE') { rescued.delete(id); await rm(file, { force: true }); return json({ ok: true }); }
      return send(req, res, file);
    }
    if (verb === 'GET local') {
      const file = await localPath(url.searchParams.get('path') ?? '');
      if (!await sniffFile(file)) throw httpError(415, 'not a picture or video');     // so the page cannot read other files
      return send(req, res, file);
    }
    throw httpError(404, 'unknown request');
  }

  return {
    name: 'media-save',
    configResolved(c) { dir = path.resolve(c.root, dir ?? 'out/clips'); },
    configureServer(server) {
      readdir(dir).then(async (l) => { for (const f of l) if (/^\.[\da-f-]{36}\.part$/.test(f) && Date.now() - (await stat(path.join(dir, f))).mtimeMs > 36e5) await rm(path.join(dir, f), { force: true }); }).catch(() => {});  // left by a crash, cannot be played
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url, 'http://x');
        if (!url.pathname.startsWith('/__media/')) return next();
        Promise.resolve().then(() => { guard(req, url); return handle(req, res, url); }).catch(e => {
          if (res.headersSent) return res.destroy();
          res.statusCode = e.status ?? (e.code === 'ENOENT' ? 404 : 500);
          res.setHeader('content-type', 'text/plain; charset=utf-8');
          res.end(e.code === 'ENOENT' ? 'no such file' : e.code === 'ENOSPC' ? 'the disk is full' : e.message);
          req.resume();
        });
      });
      server.httpServer?.on('close', async () => {
        for (const c of clips.values()) { await c.file.close().catch(() => {}); await rm(c.part, { force: true }); }
        if (scratch) await rm(scratch, { recursive: true, force: true });
      });
    },
  };
}

const httpError = (status, message) => Object.assign(new Error(message), { status });

// Only pages from this same server may call in: another web site open in the browser must not write or read files here.
function guard(req, url) {
  const host = (req.headers.host ?? '').replace(/:\d+$/, '');
  if (!/^(localhost|[\d.]+|\[[\da-f:.]+\]|[\w-]+\.local)$/i.test(host)) throw httpError(403, 'wrong host');
  if (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) throw httpError(403, 'wrong site');
  if (!['GET', 'HEAD'].includes(req.method) && req.headers['x-media'] !== '1') throw httpError(403, 'wrong caller');
  if (['local', 'rescue'].includes(url.pathname.split('/')[2]) && (url.searchParams.has('path') || req.method === 'GET')) {
    if (req.headers['sec-fetch-site'] !== 'same-origin') throw httpError(403, 'wrong site');
    if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress)) throw httpError(403, 'only on this computer');
  }
}

async function localPath(p) {
  if (p.startsWith('file:')) p = decodeURIComponent(new URL(p).pathname);
  if (p.startsWith('~/')) p = path.join(homedir(), p.slice(2));
  if (!path.isAbsolute(p)) throw httpError(400, 'bad path');
  if ((await stat(p)).isDirectory()) throw httpError(400, 'that is a folder: drop the folder on the page instead');
  return p;
}

async function sniffFile(file) {
  const f = await open(file);
  try {
    const { buffer, bytesRead } = await f.read(Buffer.alloc(65536), 0, 65536, 0), k = sniff(buffer.subarray(0, bytesRead));
    return k && ['image', 'animation', 'video'].includes(k.kind) ? k : null;
  } finally { await f.close(); }
}

async function send(req, res, file) {
  const { size } = await stat(file), kind = await sniffFile(file);
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
  let a = 0, b = size - 1;
  if (m && (m[1] || m[2])) {
    if (m[1]) { a = +m[1]; if (m[2]) b = Math.min(b, +m[2]); } else a = Math.max(0, size - +m[2]);
    if (a > b) { res.statusCode = 416; res.setHeader('content-range', `bytes */${size}`); return res.end(); }
    res.statusCode = 206;
    res.setHeader('content-range', `bytes ${a}-${b}/${size}`);
  }
  res.setHeader('accept-ranges', 'bytes');
  res.setHeader('cache-control', 'no-store');
  res.setHeader('x-content-type-options', 'nosniff');
  res.setHeader('content-type', kind?.mime ?? 'application/octet-stream');
  res.setHeader('content-length', Math.max(0, b - a + 1));
  if (req.method === 'HEAD' || !size) return res.end();
  await pipeline(createReadStream(file, { start: a, end: b }), res).catch(() => {});
}
