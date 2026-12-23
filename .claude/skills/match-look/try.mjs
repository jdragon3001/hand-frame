#!/usr/bin/env node
// Draws candidate looks on a clip and puts them beside the reference.
//   try.mjs --list                                    every effect and its settings
//   try.mjs --looks looks.json [--ref ref.jpg] [--out out/match] [--clip footage/real/default.mp4] [--t 6.8] [--at 1,2.5] [--full] [--fixed]
import { parseArgs } from 'node:util'; import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { withPage, root } from '../../../tools/browser.mjs';
const { values: v } = parseArgs({ options: { list: { type: 'boolean' }, looks: { type: 'string' }, ref: { type: 'string' }, out: { type: 'string', default: 'out/match' }, clip: { type: 'string', default: 'footage/real/default.mp4' }, t: { type: 'string', default: '6.8' }, at: { type: 'string', default: '1' }, full: { type: 'boolean' }, fixed: { type: 'boolean' } } });
const code = await withPage('/lab.html', async (p) => {
  await p.waitForFunction(() => window.lab, null, { timeout: 30000 }); const all = await p.evaluate(() => lab.effects());
  if (v.list) { for (const e of all) console.log(`${e.id.padEnd(14)} ${e.family.padEnd(8)} ${e.blurb}\n${' '.repeat(24)}${Object.entries(e.params || {}).map(([k, q]) => `${k}=${q.value}${q.options ? ` (${q.options.join('|')})` : q.type === 'color' ? '' : ` (${q.min}..${q.max})`}`).join('  ')}`); return 0; }
  const looks = JSON.parse(fs.readFileSync(v.looks, 'utf8')); fs.mkdirSync(v.out, { recursive: true }); await p.evaluate((u) => lab.open(u, 1920, 1080), '/' + path.relative(root, path.resolve(v.clip))); const files = v.ref ? [v.ref] : []; let bad = 0;
  for (const [i, l] of looks.entries()) {
    const missing = [...l.layers, ...(l.room?.layers || [])].filter((x) => !all.some((e) => e.id === x.id)).map((x) => x.id); if (missing.length) { console.log(`${l.name}: no effect called ${missing.join(', ')} (see --list)`); bad++; continue; }
    const room = l.room || {}, g = { dim: 0.5, blur: 0, mono: 0.4, tint: 0.6, color: '#ff6f86', vignette: 0.6, drift: 0.5, lift: 0.7, ...room.grade }, grade = { ...g, color: [1, 3, 5].map((k) => parseInt(g.color.slice(k, k + 2), 16) / 255) };
    const r = await p.evaluate((o) => lab.shots(o), { look: { id: 'try' + i, layers: l.layers.map((x, k) => ({ mix: 1, on: true, params: {}, ...x, uid: k + 1 })) }, t0: +v.t, at: v.at.split(',').map(Number), full: v.full, fixed: v.fixed, skeleton: room.skeleton !== false, outW: 960, type: 'image/jpeg', outside: { grade, look: { layers: (room.layers || []).map((x, k) => ({ mix: 1, on: true, params: {}, ...x, uid: 90 + k })) } } });
    if (r.errors.length) { bad++; console.log(l.name, r.errors.join('\n')); } const name = l.name.replace(/[^\w-]+/g, '-'); let f; r.shots.forEach((x, k) => { f = path.join(v.out, name + (k ? '-' + k : '') + '.jpg'); fs.writeFileSync(f, Buffer.from(x.split(',')[1], 'base64')); files.push(f); }); fs.writeFileSync(path.join(v.out, name + '.look.json'), JSON.stringify({ name: l.name, layers: l.layers, room: { ...room, grade: g } }, null, 2)); console.log(`${l.name}: ${f}`);
  }
  if (files.length > 1) { const n = files.length, cell = 'scale=960:540:force_original_aspect_ratio=decrease,pad=960:540:(ow-iw)/2:(oh-ih)/2'; const lay = files.map((_, i) => `${(i % 2) * 966}_${Math.floor(i / 2) * 546}`).join('|'); execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', ...files.flatMap((f) => ['-i', f]), '-filter_complex', files.map((_, i) => `[${i}:v]${cell}[a${i}]`).join(';') + ';' + files.map((_, i) => `[a${i}]`).join('') + `xstack=inputs=${n}:layout=${lay}:fill=0x202020`, '-frames:v', '1', path.join(v.out, 'side.jpg')]); console.log(`side by side: ${path.join(v.out, 'side.jpg')}  order: ${files.map((f) => path.basename(f)).join(', ')}`); }
  return bad ? 1 : 0;
}); process.exit(code);
