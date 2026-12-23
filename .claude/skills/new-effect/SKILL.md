---
name: new-effect
description: Make a new effect for the Hand frame pane from a rough idea ("like a jellyfish", "old newspaper", a picture or clip to imitate) and prove it works. Use whenever someone wants a new look, filter or effect in Hand frame.
---
# New effect

Result: one file, `src/effects/<family>/<id>.js`, that a person would post, checked in pictures you have opened.

1. **Say the picture first.** One sentence: what the eye sees, what moves by itself, what the hand twist changes. If the idea is a mood ("lonely"), pick a physical thing that has it (rain on a night window). Run `ls src/effects/*/` and read the `name` and `blurb` of close ones: a second version of an existing effect gets cut. Take the idea further away instead. Asked for a thing (a jellyfish)? Show the real thing, beautifully made, and give the person a part in it: the best try put their face inside the glowing bell, eyes and mouth clear.
2. **Read** `src/effects/README.md` (contract), `src/engine/prelude.js` (functions you already have), and one neighbour that works like yours:
   colour from tone → `colour/duotone.js` · lines and edges → `colour/contour.js`, `drawn/ink.js` · cells or tiles → `drawn/stainedglass.js`, `drawn/embroidery.js` · bends light → `optical/liquidglass.js` · remembers the past → `time/echo.js`, `broken/datamosh.js` · many points → `body/particles.js` · uses the person or depth → `body/depthfog.js` · a 3D place → `worlds/orb.js` · an object around the person → `body/jellyfish.js` · a whole mood that also dresses the room → `broken/homevideo.js`
3. **Write the file.** One to three params, one with `twist: true`, one with `music`. Start from `soft()` and `lift()` in `src/effects/lib.js`, never from raw camera pixels.
4. **Look.** Run both, then open every picture:
   `node tools/shot.mjs <id> --fixed --cost --out out/new/<id>` and `node tools/shot.mjs <id> --fixed --clip footage/real/dytto.mp4 --t 9 --out out/new/<id>-2`
   Without `--fixed` the pane follows the real fingers and is often a thin strip: try that once too. Objects take place and size from `quad`, `paneCenter`, `paneAngle`.
   Then the twist at both ends, which adds to the setting: `--twist=-0.75` and `--twist=0.75` (new `--out` each). Music: `--audio '{"beat":1,"bass":0.8,"mid":0.5,"high":0.4,"level":0.7}'`.
5. **Judge like a poster, not a programmer.** Is the person still readable? Would you know the effect from a thumbnail (`--thumb`)? Is there one bright thing against dark? Does it move between the two times? If any is no, change the idea, not the numbers. Expect three rounds.
6. **Done when:** no shader error (a 404 line is harmless), under 3 ms (5 at most; on a busy Mac run `duotone` in the same command and allow the same factor), good on both clips, good at both twist ends, and it beats "nearest existing effect" side by side.

## Traps we fell into
- The room must not colour the picture: an orange kitchen turned a dozen effects into the same orange effect. Split person from room (`needs:['person']`, texture `person`), drop the room to near-black or one chosen colour, and own your palette.
- Webcams are dim and noisy. Threshold raw pixels and it crawls. Use `soft()` first, then `lift()`; use `smoothstep`, never `step`, on picture values.
- Sizes in `px` (1080 to a stage height). `1./res` looks right in the shot and wrong in the thumbnail.
- `seed`, `time`, `src`, `cam`, `mask`, `px`, `quad`, `beat` and all else in the prelude are taken; reusing a name is a shader error with a confusing message.
- Per-pixel loops over neighbours cost most. Put cell centres or random values in a small `size:[w,h]` texture pass (stained glass went from 12 ms to 1.9).
- Detail everywhere is mud. Keep a quiet area.
- Full-screen brightness jumps on the beat are strobing: move, bend or thicken on the beat instead.
- A full rainbow looks cheap. Two or three colours and a near-black look expensive.

## Worked example
"Something like embroidery" → *satin stitches that follow the shape of the face, thread shines as it moves, twist changes stitch size.* Copied the cell pass from stained glass, turned each cell along the picture's gradient, three-tone thread shading, dark cloth in the shadows. First try was confetti (cells turned by noise, so a wider `soft()` for the direction fixed it). See `src/effects/drawn/embroidery.js`.
