# Adding an effect

One file: `src/effects/<family>/<id>.js` (families: colour, drawn, broken, optical, time, body, worlds; `media` is the picture-in-the-pane layer). It shows up in the picker by itself.

```js
export default {
  id: 'thermal', name: 'Thermal', blurb: 'One short sentence a person would say',
  needs: ['person'],            // only what you use: person hand depth flow plate spectrum history
  mips: true,                   // gives src a mip chain, needed for srcBlur()
  params: {
    heat: { label: 'Heat', min: 0, max: 1, value: .5, twist: true, music: .4 }, // uniform float u_heat. twist: the twist gesture drives it. music: share of its range a beat adds (musicBand: 'beat'|'bass'|'mid'|'high'|'level')
    tone: { label: 'Tone', type: 'color', value: '#ff8800' },                    // vec3 u_tone
    kind: { label: 'Kind', type: 'choice', options: ['a', 'b'], value: 'a' },    // float index u_kind
  },
  frag: `vec4 effect(vec2 uv){ return vec4(texture(src, uv).rgb, 1.); }`,
}
```

More than one step: `passes: [{ name:'edges', scale:.5, format:'rgba16f', persist:true, repeat:2, frag }, ..., { frag }]`.
- A later pass reads `pass_edges`. A `persist` pass reads its own last frame as `pass_<own name>`. `iter` is the repeat number (declare `uniforms:['int iter']`).
- The LAST pass is the result; it may not be `persist` or have a name. It runs at full stage size.
- `size:[w,h]` for data textures, `format:'rgba32f', filter:'nearest'` for particle state. Read those with `texelFetch`.
- Points or lines: `{ name, draw:'points'|'lines'|'triangles'|'strip', count: n | (w,h)=>n, blend:'add'|'over', clear:[r,g,b,a]|false, vert, frag }`. There `vert` and `frag` are whole shaders (with `main`, `out vec4 fragColor`), the prelude comes first, use `gl_VertexID`.
- `textures: { glyphs: () => canvas }` builds a picture once (sampler2D `glyphs`; `{width,height,data,format}` also works). `common`: GLSL shared by all passes. `frame(ctx)` may return extra uniform values.

Everything the shaders can use is in `src/engine/prelude.js`: read it first.

`hidden: true` keeps an effect out of the picker (a room-only effect that a look uses).

Rules
- Size every detail in `px` (reference pixels, 1080 per stage height), never `1./res`. The same effect draws 256x144 thumbnails and 1080x1920.
- `src` is the layer below, not always the camera: use `src` for the picture so stacking works. Use `cam` only for a reason.
- The picture must read well on a DIM webcam image. Lift or normalise tone yourself.
- It must move on its own a little (time), respond to the twist parameter clearly, and never strobe above 3 full flashes a second.
- It must not flicker from camera noise: smooth before you threshold.
- Budget: 3 ms at 1920x1080 on this Mac, 5 ms at the very most.

See it: `node tools/shot.mjs <id> --t 3 --at 0.5,1.5 --cost` (in the pane), add `--full` (whole frame), `--fixed` (a wide steady pane), `--thumb`, `--twist 0.4`, `--audio '{"beat":1,"bass":0.8,"mid":0.5,"high":0.4,"level":0.7}'`, `--clip footage/real/second.mp4`. Then open the pictures and look.
