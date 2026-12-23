#!/usr/bin/env node
// node tools/track-clip.mjs a.mp4 b.mp4   -> writes a.hands.json beside each clip (camera space, 0..1, top-left, not mirrored)
import fs from 'node:fs'; import path from 'node:path'; import { withPage, root } from './browser.mjs';
await withPage('/lab.html', async (p) => { await p.waitForFunction(() => window.lab, null, { timeout: 15000 });
  for (const f of process.argv.slice(2)) { const u = '/' + path.relative(root, path.resolve(f)); await p.evaluate((u) => lab.open(u, 640, 360), u); const r = await p.evaluate(() => lab.track());
    fs.writeFileSync(f.replace(/\.\w+$/, '.hands.json'), JSON.stringify(r)); const two = r.frames.filter((x) => x.hands.length === 2).length; console.log(`${path.basename(f)}: ${r.frames.length} frames, two hands in ${((100 * two) / r.frames.length).toFixed(0)}%`); } });
