// Starts (or reuses) the dev server and a headless Chrome with the real Metal GPU. Always closes what it started.
import { chromium } from 'playwright-core'; import { createServer } from 'vite'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export async function withPage(url, fn, { cam = null, port = 0, w = 1280, h = 720, args = [], headless = true, quiet = false, init = null } = {}) {
  const server = await createServer({ root, configFile: path.join(root, 'vite.config.js'), logLevel: 'error', server: { port: port || 5121 + Math.floor(Math.random() * 8), strictPort: false, hmr: false, watch: null }, optimizeDeps: { force: false }, cacheDir: path.join(root, 'node_modules/.vite') });
  await server.listen(); const base = `http://127.0.0.1:${server.config.server.port && server.httpServer.address().port}`;
  const b = await chromium.launch({ channel: 'chrome', headless, args: ['--use-angle=metal', '--enable-gpu-rasterization', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', ...(cam ? ['--use-file-for-fake-video-capture=' + path.resolve(cam)] : []), ...args] });
  try {
    const p = await b.newPage({ viewport: { width: w, height: h } }); const logs = []; p.logs = logs; if (init) await p.addInitScript(init);
    p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') { logs.push(`${m.type()}: ${m.text()}`); if (!quiet && m.type() === 'error') console.error('[page]', m.text().slice(0, 1500)); } });
    p.on('pageerror', (e) => { logs.push('pageerror: ' + e.message); if (!quiet) console.error('[page]', e.stack); });
    await p.goto(base + url, { waitUntil: 'load' }); return await fn(p, base);
  } finally { const quick = (x) => Promise.race([x.catch(() => {}), new Promise((r) => setTimeout(r, 2000))]); await quick(b.close()); await quick(server.close()); }
}
