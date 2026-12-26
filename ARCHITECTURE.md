# Hand frame: architecture (owned by the lead)

Browser app, plain ES modules (JavaScript + JSDoc), Vite dev server as the runtime, port 5120. WebGL2 for all drawing.

**Everything is stage space.** The stage is the output picture (1920x1080 wide or 1080x1920 tall). `uv` is 0..1, origin
BOTTOM-left (y up), everywhere after the camera: shaders, landmarks, corners, gestures. Only the raw tracker output is camera space (0..1, top-left, not mirrored); `camToStage` converts it once.
The user sees a mirror, so x is flipped once, on entry, and never again. Aspect-true distances use "square units": y 0..1, x 0..aspect.

**Lock-step attachment.** The app shows the camera itself, so the pane can be perfectly glued: a camera frame is drawn
with the landmarks measured on THAT frame. Tracking has a short deadline; if it misses, the newest frame is drawn with
predicted landmarks. The screen redraws at 60 fps regardless, so effects keep moving between camera frames.

**Pane** = quad of thumb tip + index tip of each hand (4 corners; closes to triangle, sliver, line). Not a rectangle.

**Layer stack.** A look is an ordered list of layers. Each layer turns a full-frame picture into a full-frame picture
(effects) or draws media over it (screen / window / blend). So any order works. The result is composited inside the pane
quad, under the hand mask; the outside has its own stack.

Hands: `tracker-worker.js` finds them (slow, late), `follow-worker.js` carries them on to every camera picture (fast), `filter.js` smooths them, decides which hand is which and holds the corners of a hand that left (`hold`, apart from `presence`, which says whether there is a hand to draw).
