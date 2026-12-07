## Phase 4 fix: real reflective chrome, liquid-merging chrome pen, editable multi-line text

References: /reference/chrome-exclamation.png, chrome-sculpture.png, chrome-fluid-poster.png
(look at all three before starting; aim for the qualities described below, don't copy them).

### 1. Chrome that actually reflects (3D)
Problem: every chrome effect (chrome pen, chrome swoosh, chrome fill, metallic gel) is baked
into the colour canvas as a fixed gradient, so it looks the same from every angle and reads flat.

Fix: give each surface material channels, not just colour.
- Each surface gets a second canvas (half resolution is fine): the **material map**, packed the way
  three.js reads it: G = roughness, B = metalness, R = height. Paper is metalness 0, roughness ≈ 0.85,
  height 0. Generate a **normal map** from the height channel (Sobel), regenerating only when the
  surface changes (once per stroke end, not every pointer move).
- Surface materials become MeshPhysicalMaterial using map + metalnessMap + roughnessMap + normalMap,
  so chrome areas reflect the environment map and the reflection shifts as the case floats, turns,
  is orbited, or as the disc spins.
- Chrome-type ops write to both canvases: the colour canvas gets a neutral/tinted base (so tint still
  works), the material map gets metalness ≈ 1, low roughness (0.04–0.15), and a rounded height
  profile so the edges bend reflections like a real bead of metal.
  Applies to: chrome pen, swoosh (chrome fill), fill (chrome), gel (metallic: partial metalness).
- Ink drawn over chrome (any non-chrome op) resets the material map under it to that ink's material,
  so a Sharpie line across chrome reads as matte ink on metal.
- Fold the planned **holo foil pen** into the same system (its mask = an iridescence channel),
  so both share one pipeline.
- Make the environment give chrome something to reflect: stronger contrast (a dark horizon band, bright
  sky-like strips, a soft floor), so chrome reads as chrome and not grey. Keep it procedural.
  The playlist seed can tint it later.
- Flat editor: chrome must not look flat there either. Shade chrome areas with the normal map and a
  small procedural matcap/env so they look lit; the light shifts slightly with pointer position.
- Ops stay the source of truth: material maps and normal maps are derived on replay, never stored.

### 2. Liquid chrome pen that merges (metaballs), respecting drawing order
Problem: overlapping chrome strokes just stack. In the references, separate shapes fuse.

Fix: chrome-pen strokes form a **liquid field**, and they merge **only with other chrome-pen strokes**.
- Every chrome-pen sample adds a smooth falloff kernel (radius from the speed-driven width) into a
  scalar field (e.g. 512² Float32Array). The chrome shape = field above a threshold. Strokes that
  come close **fuse with smooth fillets** (smooth-min / metaballs): necks thicken where curves meet,
  joints pool, and enclosed gaps stay open as rounded holes (like the sculpture ref).
- **Ordering rule:** when chrome-pen op *k* is drawn, it renders the fused shape of itself plus every
  earlier chrome-pen op it touches (directly or through a chain of touching strokes), at op *k*'s
  place in the op order. So the newly fused puddle covers ink drawn in between, but only where the
  merged chrome is; earlier chrome that doesn't touch the new stroke is left exactly as it was.
  Other brushes never merge with chrome.
- Height for the material map comes from the field (rounded, bulbous where thick, thin at tapered
  tips, like the exclamation-mark ref), so reflections wrap around the bulges in 3D.
- Character to aim for: tapered tendril tips, bulbous pooled ends, a dark reflected horizon band
  running through the middle of thick parts, crisp white specular streaks, soft inner rims on holes.
- Optional extras (toggles in the chrome pen tiles; seeded; stored as op flags):
  *Drip*: droplets hang and stretch downward from the stroke's underside, with seeded lengths, like
  the poster ref. *Spikes*: small curved thorns along the outer edge.
- Undo/redo removes a stroke's contribution (rebuild the field from the remaining ops).
  Live drawing can use a cheaper preview; the final render must replay pixel-identically.
- Keep it smooth on an ordinary laptop: update the field only in the stroke's bounding box.

### 3. Editable multi-line text with a draggable width
- The text input becomes an auto-growing multi-line box: **Return starts a new line** (the box grows
  to fit).
- **Placing:** click to place with no width limit (lines break only on Return), or **drag** to set a
  box width; words then wrap automatically inside it (Return still forces a break).
- Alignment tiles: **left / centre / right**, plus line spacing and letter spacing sliders.
- **Editable after placing:** with the Text tool, clicking a placed text block (in the flat editor or
  on the 3D case via UV) selects it. It gets a thin box with handles: drag inside = move, side handle =
  change wrap width, corner handle = rotate, plus a delete button. The panel loads that block's words,
  font, size, colour, alignment and spacing for editing; changes update it live.
  Click empty space or switch tools to deselect.
- Edits are undoable: each finished edit is recorded as a change to that text op (undo restores the
  previous version). Text ops get a short stable id so edits can target them.
- Curved text and "wrap around disc" with several lines: each line sits on its own arc, stepping
  inward (a multi-ring tracklist around the hub).
- Op format adds `id`, `bw` (box width, 0 = none), `al` (l/c/r), `lh` (line height), `ls` (letter
  spacing); `s` may contain `\n`.

### Acceptance
- Rotate the case slowly: chrome strokes, chrome fills and the chrome swoosh show moving
  reflections and highlights; paper and ink around them stay matte.
- Draw a chrome stroke, a Sharpie line across it, then a second chrome stroke touching the first:
  the two chrome strokes fuse with smooth fillets and the fused part covers the Sharpie; elsewhere the
  Sharpie still sits over the first chrome. An enclosed gap stays a clean hole.
- Undo the second chrome stroke: everything returns exactly as it was.
- Drip and Spikes toggles visibly change new strokes, and replay identically.
- Drag out a text box, type a paragraph with one Return: it wraps at the box width and breaks at the
  Return. Click it later: move it, widen it (it re-wraps), switch to right-aligned, change the words.
  Undo steps back through those edits.
- Three lines wrapped around the disc form three concentric rings.
- Replay from ops is pixel-identical for colour and material maps.
