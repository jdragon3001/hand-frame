# Hand frame

Hold up both hands as if you framed a photo, and a pane of glass hangs between your four finger tips. Through it you see yourself as one of 56 effects (x-ray, neon smoke, embroidery, a wormhole, home video from 1996), or your own video, photo or a browser tab. Close your fingers and the pane closes. Push it at the camera and it flies off and hangs in the room. It runs live in the browser and records clips.

## Start

You need a Mac, [Node](https://nodejs.org) 22 or newer, Google Chrome and, for real use, a webcam.

Double-click `start.command`, or:

```
npm install
npm start          # http://localhost:5120
```

The first start fetches about 75 MB: three models (hands, person, depth) and a 12-second demo clip, each from its maker. After that it works offline. Camera pictures never leave the computer.

Without a camera, or when it is not allowed, the demo clip plays, so there is always something to see. `http://localhost:5120/?clip=/footage/real/default.mp4` opens the clip straight away.

| With your hands | On the keyboard |
|---|---|
| Tap thumb and finger: next effect (right hand), last one (left) | ← → |
| Turn the frame like a wheel: the effect's main knob | R records, 0 resets everything |
| Push it at the camera: it flies off and hangs in the room | P hangs it, X clears them |
| Pinch a hanging pane: carry, size, turn, throw it out; two hands jerked apart tear it in two; a quick pinch freezes it into a photo | O inside out, G node graph, T tall, ? all keys |

Best light: low, with one lamp on your face.

## Test

```
npm test                    # gestures, perspective, first screen: under a minute, no webcam
checks/all.sh c5            # gestures only, needs no browser
checks/all.sh               # everything; about 20 minutes, some need ffmpeg, swiftc and uv
```

The tests use headless Chrome with a fake camera, never a real one. `checks/all.sh` prints one line for each check and keeps the rest in `out/checks/`. Speed checks (`c2c3 c10 c11`) need a quiet computer.

The demo clip is short. Checks with more footage behind them need your own: put a longer clip at `footage/real/default.mp4`, a second one at `footage/real/second.mp4`, run `node tools/track-clip.mjs <clips>`, and set the good moments in `checks/lib/poses.mjs`. `tools/leaving.mjs` and `checks/lib/follow-sim.mjs` work only with such a clip.

## How it is laid out

| Folder | What |
|---|---|
| `src/input` | camera; finding hands (`tracker*`), following them from picture to picture (`follow*`), smoothing (`filter.js`), person and depth |
| `src/engine` | WebGL2 drawing: pane, layers, hand mask |
| `src/effects` | one file for each effect; the rules are in `src/effects/README.md` |
| `src/gestures`, `src/transitions`, `src/audio`, `src/media`, `src/record` | what the names say |
| `src/app`, `src/ui` | the live loop, looks, saved state, controls |
| `vite-plugins/save.js` | the local server part that saves clips and opens odd file types |
| `checks`, `tools` | tests; pictures of effects (`tools/shot.mjs`), films, `tools/setup.mjs` |

`ARCHITECTURE.md` explains the design, `DECISIONS.md` the reasons, `IDEAS.md` what could come next. `.claude/skills` holds two guides for making effects and looks.

## Known limits

- It needs a real graphics chip. When other programs fill it, a hand that comes back is picked up later and recordings hold fewer new pictures.
- It was tuned on recordings, not on many different webcams.
- On very fast moves the pane can sit beside the hand for one picture.
- A hand seen from the side can take up to two seconds to be found.
- Cut-out looks show a thin rim of wall beside hands that move fast.
- `start.command` and `checks/all.sh` are written for macOS.

## Licence

MIT, see `LICENSE`. The models, the demo clip and the libraries are fetched, not kept here, and have their own licences: see `CREDITS.md`.
