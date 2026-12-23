---
name: new-effect
description: Make a new effect for the Hand frame pane from a rough idea ("like a jellyfish", "old newspaper", a picture or clip to imitate) and prove it works. Use whenever someone wants a new look, filter or effect in Hand frame.
---
# New effect

Result: one file, `src/effects/<family>/<id>.js`, that a person would post, checked in pictures you have opened.

1. **Say the picture first.** One sentence: what the eye sees, what moves by itself, what the hand twist changes. If the idea is a mood ("lonely"), pick a physical thing that has it (rain on a night window). Run `ls src/effects/*/` and read the `name` and `blurb` of close ones: a second version of an existing effect gets cut. Take the idea further away instead. Asked for a thing (a jellyfish)? Show the real thing, beautifully made, and give the person a part in it: the best try put their face inside the glowing bell, eyes and mouth clear.
2. **Read** `src/effects/README.md` (contract), `src/engine/prelude.js` (functions you already have), and one neighbour that works like yours:
   colour from tone → `colour/duotone.js` · lines and edges → `colour/contour.js`, `drawn/ink.js` · cells or tiles → `drawn/stainedglass.js`, `drawn/embroidery.js` · bends light → `optical/liquidglass.js` · remembers the past → `time/echo.js`, `broken/datamosh.js` · many points → `body/particles.js` · uses the person or depth → `body/depthfog.js` · a 3D place → `worlds/orb.js` · an object around the person → `body/jellyfish.js` · a flat printed thing with text or drawings, made on a canvas (`textures:`) → `drawn/newspaper.js`, `drawn/ascii.js` · a whole mood that also dresses the room → `broken/homevideo.js`
3. **Write the file.** One to three params, one with `twist: true`, one with `music`. Start from `soft()` and `lift()` in `src/effects/lib.js`, never from raw camera pixels.
4. **Look.** `.claude/skills/new-effect/look.sh <id>` draws nine views at once (steady pane, bright room, real fingers, both twist ends, music, a moment later, thumbnail, and duotone for comparison) into `out/new/<id>/all.jpg` and prints ms for yours and for duotone. Open it, then open the single pictures you doubt. The twist adds to the setting, so 0.75 normally reaches the end of a slider.
   Real fingers make a small upside-down triangle or a strip: good enough there means the idea still reads and a face, or one clear shape, fits in it. If it does not, show a wider view of the camera inside a small pane, or find the head and centre on it (`drawn/newspaper.js` does both).
5. **Judge like a poster, not a programmer.** Is the person still readable? Would you know the effect from a thumbnail (`--thumb`)? Is there one bright thing against dark (a paper or a screen may be that bright thing itself; then keep the picture on it dark)? Does it move between the two times? If any is no, change the idea, not the numbers. Expect three rounds.
6. **Done when:** no shader error (a 404 line is harmless), under 3 ms, 5 at most, where duotone reads 1.7 on a quiet Mac (if duotone reads 3.4 now, halve yours); the lab waits for the person finder, so the slowest frames say nothing, good on both clips, good at both twist ends, and it beats "nearest existing effect" side by side.

## Traps we fell into
- The room must not colour the picture: an orange kitchen turned a dozen effects into the same orange effect. Split person from room (`needs:['person']`, texture `person`), drop the room to near-black or one chosen colour, and own your palette.
- Webcams are dim and noisy. Threshold raw pixels and it crawls. Use `soft()` first, then `lift()`; use `smoothstep`, never `step`, on picture values.
- Sizes in `px` (1080 to a stage height). `1./res` looks right in the shot and wrong in the thumbnail.
- `seed`, `time`, `src`, `cam`, `mask`, `px`, `quad`, `beat` and all else in the prelude are taken; reusing a name is a shader error with a confusing message.
- Per-pixel loops over neighbours cost most. Put cell centres or random values in a small `size:[w,h]` texture pass (stained glass went from 12 ms to 1.9).
- Detail everywhere is mud. Keep a quiet area.
- Full-screen brightness jumps on the beat are strobing: move, bend or thicken on the beat instead.
- A full rainbow looks cheap. Two or three colours and a near-black look expensive.
- An object that IS the pane (page, card, screen) lives in `paneUV`; that sheet can be larger than the fingers' `quad`. Its width is the distance between the middles of the two sides, its height is width / `paneAspect`. Taking the height from `quad` squashes it.
- Canvas textures are clamped, not repeated, and have small copies made: tiling needs `textureGrad`. Reading outside the camera picture smears its edge, so mask it.
- Leave early outside the pane (`quadSDF`), it saves most of the cost.

## Worked example
"Something like embroidery" → *satin stitches that follow the shape of the face, thread shines as it moves, twist changes stitch size.* Copied the cell pass from stained glass, turned each cell along the picture's gradient, three-tone thread shading, dark cloth in the shadows. First try was confetti (cells turned by noise, so a wider `soft()` for the direction fixed it). See `src/effects/drawn/embroidery.js`.
