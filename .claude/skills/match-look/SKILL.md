---
name: match-look
description: Turn a vague wish or a reference picture or video ("make it feel like this film", "moodier", "sad 90s home video", "like that TikTok") into a complete Hand frame look - what the pane shows, what the room outside becomes, how it moves - and check it side by side. Use to copy, sharpen or refine a look; for one named thing ("a jellyfish") use new-effect.
---
# Match a look

Result: one look that opens in the app and that someone would name out loud ("the home video one"), plus pictures you have opened.

## 1. Find the idea before the settings
Write one sentence on what the pane *means* against the room. Not "VHS on top of echo" but "the room is a cold, worn tape; the only warm thing left is what you hold between your fingers". The contrast between pane and room carries the feeling: choose it first (warm/cold, moving/frozen, colour/none, sharp/lost, now/then). If you could swap in another request and the sentence still fits, it is too weak.

Then the sharp brief, six lines, printed before you build: darkest tone and tint · brightest tone and tint · how many colours · texture (once) · what moves and how fast · the one detail people will point at (a date stamp, a crack, falling ash).
Reference video: `ffmpeg -nostdin -v error -i <file> -vf fps=1,scale=960:-1 out/match/ref-%02d.jpg`, crop phone interface off. Measure tones: `node .claude/skills/match-look/palette.mjs <jpg…>`. A picture of a thing or a place with nobody in it: the person becomes the thing, and its surroundings become the room (a relief map on a shelf: you turn into the plaster hills in the frame, the room into the shelf). Keep its one small detail (the red heart); a palette of the whole picture hides it, so crop to it. Words only: picture one real film or object and put its numbers in the brief.

## 2. Build it, with new code if the idea needs it
`node .claude/skills/match-look/try.mjs --list` shows every effect and setting; look at `out/judge/a/sheet.jpg` if it exists. If one effect already IS the idea, use it. Usually none is: then **write one effect for this look** (rules in the `new-effect` skill) with sliders that let the same effect also dress the room, as `src/effects/broken/homevideo.js` does. Do not settle for a stack of two half-right effects: we tried both ways on the same request and the stack lost badly.

A look: `{ "name": "…", "layers": [{ "id": "…", "params": {}, "mix": 1 }], "room": { "layers": [{ "id": "…", "params": {} }], "grade": { "dim": 0.5, "blur": 0, "mono": 0.4, "tint": 0.6, "color": "#ff6f86", "vignette": 0.6, "drift": 0.5, "lift": 0.7 }, "skeleton": false, "edge": { "width": 0, "glow": 0.2, "color": "#ffc58a" }, "transition": "cut" } }`

## 3. Look, twice
`node .claude/skills/match-look/try.mjs --looks out/match/looks.json --at 1,4.5 [--ref ref.jpg] --out out/match` then the same with `--clip footage/real/dytto.mp4 --t 1.6 --at 1.3` (these are the moments when each clip's hands are wide). `--full` fills the frame with the pane, for judging the inside. Open the pictures. Ask of each: could I name the wish from this picture alone? What is the weakest line of the brief? Fix that one. `--fixed` holds one steady wide pane instead of the hands, the best view of the inside. Three or four rounds. Time it: `node tools/shot.mjs <effect> duotone --fixed --cost` (3 ms, 5 at most, for pane and room together; on a busy Mac allow the factor by which `duotone` is over 1.5). A 404 line and `onnxruntime` warnings are harmless.

## 4. Hand over
Add it to `COMBOS` in `src/app/looks.js` (it appears under Stacks; there a layer is written `['id', { param: 1 }, { mix: 1 }]`, copy the `night-taxi` line), or give the `.look.json` that `try.mjs` wrote: dropping it on the app opens it. Do not change what the app opens with, unless asked. Say the idea in one sentence, and which line of the brief is still weakest.

## Traps
- Most effects brighten a dim picture by themselves (`lift`). Stacked, the middle goes pale: lower `mix`, or lift only once.
- `dim` above 0.6 with `vignette` on a dark clip is plain black. For sad, use 0.1 to 0.4 and a strong cold tint; for menace, go dark.
- The green and red skeleton kills any mood that is not "tech": `"skeleton": false`.
- "Moodier" is darker outside, fewer colours, slower. "More energy" is faster change and harder cuts, not more saturation.
- Order: time effects, then colour, then texture last and only once.
- An effect that dresses the room itself needs the whole grade at 0 (`dim blur mono tint vignette drift`), or a pink tint and dimming are added on top.
- The pane is often a small triangle: place scenery from `paneCenter` and the pane's height, or the picture misses the pane.
- For a room layer `quad`, `paneUV` and `paneCenter` are the whole stage, not the pane: a room cannot know where the pane is.
- Pane and room are two separate copies of an effect with separate memory; tie them together with `time`. A room-only effect gets `hidden: true`.
- Pictures drawn on a canvas and used as a texture arrive ready to use: do not divide by alpha.
- A `//` comment on the last line of a one-line shader swallows the closing brace.
- Time effects have no past in the first seconds: use `--at 4` for them.
