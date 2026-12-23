---
name: match-look
description: Turn a vague wish or a reference picture or video ("make it feel like this film", "moodier", "like that TikTok") into a complete Hand frame look - effect stack, settings, outside and transition - compared side by side with the reference. Use to copy, sharpen or refine a look rather than to code one new effect.
---
# Match a look

Result: a saved look (JSON) that opens in the app with one key, plus a side-by-side picture.

1. **Get the reference as stills.** A video: `ffmpeg -nostdin -v error -i <file> -vf fps=1,scale=960:-1 out/match/ref-%02d.jpg`. Phone screen recordings: crop the phone interface off first. No reference, only words: name a film, photo style or printed thing that has the feeling, and use that in words.
2. **Write the brief, seven lines, and show it before building:** darkest tone and its tint · brightest tone and its tint · how many colours · edges (soft, line, none) · texture (grain, dots, clean) · what moves and how fast · room outside the pane (dark, grey, blurred, normal).
   Measure, don't guess, for the first three: `node .claude/skills/match-look/palette.mjs out/match/ref-01.jpg`
3. **Build from what exists.** `node .claude/skills/match-look/try.mjs --list` prints every effect with its settings. One effect that does the work, at most two that season it, low `mix` on the last. If none has the right bones, use the `new-effect` skill, then come back.
4. **Try three different stacks at once**, not one tuned three times:
   `node .claude/skills/match-look/try.mjs --ref out/match/ref-01.jpg --looks out/match/looks.json --out out/match`
   `looks.json` is `[{ "name": "A", "layers": [{ "id": "duotone", "params": { "pair": 2 }, "mix": 1 }], "outside": { "dim": 0.7, "blur": 8, "mono": 0.5, "tint": 0.4, "color": "#203a5e", "vignette": 0.7 } }]`
5. **Open `out/match/side.jpg`** (reference first). For each of the seven lines say same, close or off. Fix the worst line only. Stop when nothing is off.
6. **Hand over:** `out/match/<name>.look.json` and the seven lines with what each became. To use it: drop the file on the app.

## What makes looks miss
- Outside the pane is half the look. A right effect in a bright room still feels wrong: dim to 0.6 or more for anything moody.
- Compare tone before colour: if the darkest tenth of the picture is off, no hue will save it.
- Grain and scan lines on top of a drawn effect turn to mush. Texture goes last and only once.
- "Moodier" nearly always means darker outside, fewer colours, slower. "More energy" means faster change and a harder transition, not more saturation.
- Time effects (echo, datamosh) go first in the stack, colour after them, texture last.

## Worked example
Reference `hand-filter.mov`: near-black blue room · neon green on near-black · three colours · thick contour lines · clean · changes every 1.2 s with hard cuts · room dark. Became: `contour` alone, outside dim 0.5, tint, skeleton with green dots and red bones, `auto` every 1.2 s, transition cut.
