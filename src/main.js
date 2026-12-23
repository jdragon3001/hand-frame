import { createStore } from './app/store.js'; import { createDirector } from './app/director.js'; import { solo } from './app/looks.js';
const q = new URLSearchParams(location.search), store = createStore(q.has('fresh') ? {} : {});
const d = await createDirector(document.getElementById('stage'), store); window.hf = { d, store };
d.setLook(solo(q.get('look') || 'contour')); d.start(); await d.open(q.get('clip') ? { clip: q.get('clip') } : {}); await d.startTracking(); window.hf.ready = true;
