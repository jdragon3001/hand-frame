// Which part of the camera fills the stage, and how camera points land on it. Pure maths, shared with the tests.
/** [x0,y0,w,h] in camera top-left space for stage uv (y up handled by caller): covers the stage. */
export function cropFor(sw, sh, aspect, mirror) {
  let w = 1, h = 1; const a = sw / sh; if (a > aspect) w = aspect / a; else h = a / aspect;
  const x = (1 - w) / 2, y = (1 - h) / 2;
  return mirror ? [1 - x, y, -w, h] : [x, y, w, h];
}
/** Camera point (0..1, top-left) to stage uv (y up). */
export const camToStage = (crop, x, y) => [(x - crop[0]) / crop[2], (1 - y - crop[1]) / crop[3]];
