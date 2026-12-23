#!/usr/bin/env node
// Pictures of effects on a real clip.
//   node tools/shot.mjs thermal ink --clip footage/real/x.mp4 --t 2 --at 0.5,1.5 [--full] [--out out/shots] [--w 1920] [--params '{"heat":.7}'] [--cost] [--thumb]
// No effect names = every effect. Writes <out>/<id>-<n>.jpg and sheet.jpg, prints shader errors and (with --cost) ms per frame.
import { parseArgs } from 'node:util'; import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { withPage, root } from './browser.mjs';
const { values: v, positionals } = parseArgs({ allowPositionals: true, options: { clip: { type: 'string', default: 'footage/real/default.mp4' }, t: { type: 'string', default: '3' }, at: { type: 'string', default: '0.5,1.5' }, out: { type: 'string', default: 'out/shots' }, full: { type: 'boolean' }, fixed: { type: 'boolean' }, w: { type: 'string', default: '1920' }, h: { type: 'string' }, outw: { type: 'string', default: '1280' }, params: { type: 'string' }, twist: { type: 'string' }, cost: { type: 'boolean' }, look: { type: 'string' }, audio: { type: 'string' }, skeleton: { type: 'boolean', default: true }, outside: { type: 'string' }, cols: { type: 'string', default: '3' }, thumb: { type: 'boolean' } } });
const out = path.resolve(root, v.out); fs.mkdirSync(out, { recursive: true });
const code = await withPage('/lab.html', async (p) => {
  await p.waitForFunction(() => window.lab, null, { timeout: 15000 }); const w = v.thumb ? 256 : +v.w, h = v.thumb ? 144 : v.h ? +v.h : Math.round((w * 9) / 16);
  const info = await p.evaluate(([u, w, h]) => lab.open(u, w, h), ['/' + path.relative(root, path.resolve(root, v.clip)), w, h]); if (!info.hands) console.log('no hands.json beside the clip: using a fixed pane');
  const all = await p.evaluate(() => lab.effects()); const ids = v.look ? ['look'] : positionals.length ? positionals : all.map((e) => e.id); let bad = 0; const files = [];
  for (const id of ids) {
    if (!v.look && !all.find((e) => e.id === id)) { console.log(`${id}: NOT FOUND`); bad++; continue; }
    const o = { effect: id, look: v.look && JSON.parse(v.look), params: v.params && JSON.parse(v.params), t0: +v.t, at: v.at.split(',').map(Number), full: v.full, fixed: v.fixed, outW: v.thumb ? 256 : +v.outw, type: 'image/jpeg', twist: v.twist ? +v.twist : null, audio: v.audio && JSON.parse(v.audio), skeleton: v.skeleton, outside: v.outside && JSON.parse(v.outside), refScale: v.thumb ? 3 : 1 };
    const r = await p.evaluate((o) => lab.shots(o), o);
    r.shots.forEach((s, i) => { const f = path.join(out, `${id}-${i}.jpg`); fs.writeFileSync(f, Buffer.from(s.split(',')[1], 'base64')); files.push(f); });
    const c = v.cost ? await p.evaluate((o) => lab.cost(o), { ...o, seconds: 1 }) : null;
    if (r.errors.length || r.glError) bad++; console.log(`${id}: ${r.errors.length ? 'SHADER ERROR ' + r.errors.join('\n') : r.glError ? 'GL ERROR ' + r.glError : 'ok'}${c ? `  ${c.median.toFixed(1)} ms (p95 ${c.p95.toFixed(1)})` : ''}`);
  }
  if (files.length > 1) { const cols = Math.min(+v.cols, files.length), rows = Math.ceil(files.length / cols); const list = path.join(out, 'list.txt'); fs.writeFileSync(list, files.map((f) => `file '${f}'\nduration 1`).join('\n')); execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-vf', `scale=${Math.floor(1920 / cols)}:-2,tile=${cols}x${rows}:padding=4`, '-frames:v', '1', path.join(out, 'sheet.jpg')]); console.log('sheet: ' + path.join(out, 'sheet.jpg') + '  order: ' + files.map((f) => path.basename(f, '.jpg')).join(' ')); }
  return bad ? 1 : 0;
}); process.exit(code);
