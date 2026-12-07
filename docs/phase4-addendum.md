## Phase 4 addendum: brushes, KidPix-style tool tray, and the "neon bubble" look

### Goal
Decorating should feel like KidPix: big, playful tools you can use without reading anything, where every brush has a personality. But the results should be able to reach a specific look: see `/reference/inspo-neon-bubbles.png`.

What that image is made of (aim for this, don't copy it):
- Dark olive-black ground (#2a2a1e-ish), limited screen-print palette: pale sky blue, butter yellow, lavender, white, black.
- Bubble lettering drawn as stacked outlines: a soft blue outer glow → a light-blue tube body → a thin yellow inner highlight line running inside the tube → a black hairline "inline" contour. Loops overlap and merge like liquid.
- Stipple / speckle spray: dotted, grainy trails and halos (comet tails of dashes, dust rings), like screen-print halftone or a worn airbrush.
- Starbursts and lens flares: crossed light rays, splatter, tiny 4-point sparkles.
- Small flat one-colour line-art figures (astronaut, satellite, planet), which belong in the sticker library.

### New brushes (alongside the Phase 4 liquid chrome pen)
All brushes follow the existing op rules: stored as quantized points + speed + a seed, drawn deterministically by `tools/<name>.js` with `begin / move / end / replay`, no `Math.random()`, no `ctx.filter` (Safari). Blur and glow come from `shadowBlur` or pre-rendered stamp sprites. Live drawing and replay must give identical pixels.

1. **Gel pen**: opaque, slightly raised ink that sits on top of dark paper.
   - Modes: *Milky* (pastel, chalky opaque), *Metallic* (ink with a light sheen line along one edge), *Glitter* (base ink + seeded sparkle flecks along the stroke).
   - Custom colours: full colour picker + a "gel pack" preset row of classic milky/metallic shades. Glitter colour can differ from ink colour.
   - Small ink blob where the pen pauses; very slight width wobble from the seed.

2. **Swoosh**: the tapered Y2K ribbon from early-2000s CD booklets.
   - Width swells in the middle and tapers to sharp points at both ends; faster strokes give longer, thinner tails.
   - Fill: solid, two-colour gradient along the length, or chrome (reuse the chrome fill palette).
   - Optional *outline* toggle (thin contrasting edge) and *double* toggle (a second, thinner parallel ribbon offset to one side).

3. **Airbrush / glow**: soft light and texture. Modes:
   - *Spray*: soft core + seeded speckle overspray.
   - *Stipple*: no soft core, only grainy dots/dashes, density follows pointer speed (the dotted comet trails in the inspo).
   - *Neon tube*: the key mode for the inspo look. Renders the stroke as a stack of layers, back to front: wide soft outer glow → tube body → thin inner highlight line → optional black hairline inline on each edge. User picks 2–3 colours (glow/body, highlight, inline) from a preset stack (e.g. "night bus": blue / yellow / black) or custom. Overlapping loops should merge into one continuous tube (draw each layer for the whole stroke before the next layer, not segment by segment, on finish; a live preview can be simpler).
   - *Burst*: a click (not a drag) places a seeded starburst: crossed rays, small splatter, a sparkle core. Size from a slider or how long the pointer is held.

4. **Pixel pen**: MS Paint energy.
   - Hard, aliased pixels snapped to a chunky grid (pixel size 2–16 surface px), no anti-aliasing.
   - Optional *dither fade*: stroke ends break up into a checkerboard / Bayer dither.
   - Palette option to restrict to a 16-colour retro palette.

5. **Holo foil pen**: ink that shimmers in 3D.
   - Each surface gets a second (smaller) mask canvas; the holo pen draws into the mask (and a faint pastel tint into the colour canvas so it reads in the flat editor).
   - The surface material uses the mask to switch on iridescence / metalness only where foil was drawn, so lines shift colour as the case turns.
   - Modes: *foil line*, *foil fill-in* (fat soft stroke). Store holo as normal ops; the mask is rebuilt on replay like the colour canvas.

### KidPix-style interface
- Left side of the Tools panel: a **chunky tool tray** of big chrome icon buttons (one original glyph per tool: sharpie, chrome pen, gel pen, swoosh, airbrush, pixel, holo, text, fill, stickers, image, eraser).
- Under the tray: **option tiles instead of sliders where possible.** Each brush mode/variant is a tile showing a tiny live preview stroke drawn with that brush. Size is a row of 4–5 dot tiles (S → XL) with an optional fine slider.
- **Palette presets** as a row of mini swatch strips: "night bus" (black ground, sky blue, butter yellow, lavender, white), "milky gel", "chrome", "Y2K candy", "16-colour". Clicking a preset loads its colours into the swatches; custom colours still allowed.
- Optional playful touches (keep them subtle and switchable): a tiny chrome "oops" button for undo, a short sound tick per tool switch (muted by default).
- Eraser: a regular eraser plus a KidPix-style "dissolve" eraser that removes in a seeded pixel-dissolve pattern (still stored as an op).

### Acceptance
- With the night-bus palette on a black fill, I can draw a neon bubble word (tube + highlight + inline), add stipple trails, drop a few bursts and sparkles, and get something that clearly reads as the inspo's look in under five minutes.
- Two people using the same brushes produce visibly different results (seeded variation + their own hand).
- Every brush replays pixel-identically from its ops; holo foil shimmers on the 3D case and survives undo/redo.
- Smooth on an ordinary laptop: live strokes stay responsive on a 1024 px canvas; heavy layered renders (neon tube) only run fully on stroke end.