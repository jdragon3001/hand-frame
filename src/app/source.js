// Camera (or a clip that plays the part of the camera) as a stream of VideoFrames.
export async function openCamera({ deviceId, onFrame, onEnd }) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { deviceId: deviceId ? { exact: deviceId } : undefined, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60, min: 24 } } });
  const track = stream.getVideoTracks()[0], set = track.getSettings(); let live = true;
  track.addEventListener('ended', () => live && onEnd?.());
  if (window.MediaStreamTrackProcessor) { // shortest path: no video element, no extra frame of delay
    const reader = new MediaStreamTrackProcessor({ track, maxBufferSize: 1 }).readable.getReader();
    (async () => { while (live) { const { value, done } = await reader.read(); if (done) break; live ? onFrame(value, performance.now()) : value.close(); } })().catch(() => live && onEnd?.());
    return { kind: 'camera', label: track.label, width: set.width, height: set.height, fps: set.frameRate, close() { live = false; reader.cancel().catch(() => {}); track.stop(); } };
  }
  const v = document.createElement('video'); v.srcObject = stream; v.muted = true; v.playsInline = true; await v.play();
  const stop = pump(v, onFrame); return { kind: 'camera', label: track.label, width: set.width, height: set.height, fps: set.frameRate, close() { live = false; stop(); track.stop(); } };
}
export async function openClip({ url, onFrame, loop = true }) {
  const v = document.createElement('video'); v.src = url; v.muted = true; v.loop = loop; v.playsInline = true; v.crossOrigin = 'anonymous';
  await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error('The demo clip could not be opened.')); }); await v.play();
  const stop = pump(v, onFrame); return { kind: 'clip', label: url, width: v.videoWidth, height: v.videoHeight, fps: 30, el: v, close() { stop(); v.pause(); v.removeAttribute('src'); v.load(); } };
}
function pump(v, onFrame) {
  let live = true; const f = (now) => { if (!live) return; if (v.readyState >= 2) onFrame(new VideoFrame(v, { timestamp: Math.round(now * 1000) }), performance.now()); v.requestVideoFrameCallback(f); };
  v.requestVideoFrameCallback(f); return () => { live = false; };
}
export const listCameras = async () => (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput').map((d) => ({ id: d.deviceId, label: d.label || 'Camera' }));
