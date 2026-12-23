#!/usr/bin/env node
// Tone and colour of a picture in words and numbers: node palette.mjs a.jpg [b.jpg …]
import { execFileSync } from 'node:child_process';
for (const f of process.argv.slice(2)) {
  const b = execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-i', f, '-frames:v', '1', '-vf', 'scale=160:90', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1e8 });
  const px = []; for (let i = 0; i < b.length; i += 3) px.push([b[i], b[i + 1], b[i + 2]]); const L = (p) => (0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]) / 255; px.sort((a, c) => L(a) - L(c));
  const mean = (a) => a.reduce((s, p) => s.map((x, i) => x + p[i] / a.length), [0, 0, 0]), hex = (p) => '#' + p.map((x) => Math.round(x).toString(16).padStart(2, '0')).join(''), at = (q) => L(px[Math.floor(q * (px.length - 1))]).toFixed(2);
  let c = [0.1, 0.3, 0.5, 0.7, 0.9, 0.97].map((q) => px[Math.floor(q * (px.length - 1))].slice()), n; // k-means from tone-spread seeds: the main colours and their share
  for (let k = 0; k < 14; k++) { const s = c.map(() => [0, 0, 0]); n = c.map(() => 0); for (const p of px) { let bi = 0, bd = 1e9; c.forEach((q, i) => { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2; if (d < bd) { bd = d; bi = i; } }); n[bi]++; for (let j = 0; j < 3; j++) s[bi][j] += p[j]; } c = c.map((q, i) => (n[i] ? s[i].map((x) => x / n[i]) : q)); }
  const sat = px.reduce((s, p) => s + (Math.max(...p) - Math.min(...p)) / 255, 0) / px.length, main = c.map((q, i) => [n[i] / px.length, hex(q)]).filter((x) => x[0] > 0.02).sort((a, z) => z[0] - a[0]);
  console.log(`${f}\n  tone     darkest tenth ${at(0.1)}  middle ${at(0.5)}  brightest tenth ${at(0.9)}   (0 black, 1 white)\n  ends     darkest ${hex(mean(px.slice(0, px.length / 10)))}  brightest ${hex(mean(px.slice(-px.length / 10)))}\n  colour   strength ${sat.toFixed(2)}   main ${main.map(([s, h]) => `${h} ${(s * 100).toFixed(0)}%`).join('  ')}`);
}
