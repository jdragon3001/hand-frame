#!/usr/bin/env node
// Puts the hand, person and depth models, their engines and the demo clip where the app looks for them. Runs from start.command and `npm start`; does nothing when all is there.
import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..'), pub = path.join(root, 'public'), nm = path.join(root, 'node_modules');
const copy = (from, to) => { const t = path.join(pub, to); if (fs.existsSync(t)) return; fs.mkdirSync(path.dirname(t), { recursive: true }); fs.copyFileSync(path.join(nm, from), t); };
for (const f of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm', 'vision_wasm_module_internal.js', 'vision_wasm_module_internal.wasm']) copy(`@mediapipe/tasks-vision/wasm/${f}`, `wasm/${f}`);
for (const f of ['ort.webgpu.bundle.min.mjs', 'ort-wasm-simd-threaded.asyncify.mjs', 'ort-wasm-simd-threaded.asyncify.wasm']) copy(`onnxruntime-web/dist/${f}`, `wasm/ort/${f}`);
const M = [
  // the demo clip: Mixkit Stock Video Free License. Fetched from Mixkit, not passed on with this repository.
  ['../footage/real/default.mp4', 'https://assets.mixkit.co/videos/43810/43810-720.mp4', 4e6],
  ['models/hand_landmarker.task', 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task', 7e6],
  ['models/masks/selfie_multiclass_256x256.tflite', 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite', 16e6],
  ['models/depth/dav2s_fp16.onnx', 'https://huggingface.co/onnx-community/depth-anything-v2-small/resolve/main/onnx/model_fp16.onnx', 49e6],
];
for (const [to, url, min] of M) { const t = path.join(pub, to); if (fs.existsSync(t) && fs.statSync(t).size > min * 0.9) continue; fs.mkdirSync(path.dirname(t), { recursive: true }); console.log('Fetching ' + path.basename(to)); const r = await fetch(url); if (!r.ok) { console.error(`Could not fetch ${path.basename(to)} (${r.status}). Check the internet connection and open me again.`); process.exitCode = 1; continue; } fs.writeFileSync(t + '.part', Buffer.from(await r.arrayBuffer())); fs.renameSync(t + '.part', t); if (to.endsWith('default.mp4')) fs.copyFileSync(path.join(root, 'checks/lib/hands.json'), t.replace('.mp4', '.hands.json')); /* the hands in that clip, for the checks */ }
