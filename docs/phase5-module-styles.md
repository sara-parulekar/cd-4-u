# Phase 5 addendum: Module styles + Photos module

## Goal
Replace the per-module skin picker (Chrome / LCD / Plain / Glass) with a theme system.
A page-level **Module style** sets the look of every module at once. Any module can
override any setting from the right panel. One set of settings, combined differently,
has to cover all ten looks in /reference/module-styles/ (described below). No image
files: every surface, bevel, gloss, droplet and window button is CSS, SVG or canvas,
like the rest of the kit. No real logos, brand names or wordmarks. No page frame:
modules always sit directly on the background; the whole look lives in the modules.

Also add a **Photos** module (below), since most of the references are built around
framed photos.

## The settings
Every look is made from these settings. Each one is a short id or number so it fits in
the share link.

**Surface** (`sf`): what the module is made of.
- `flat`: one solid colour.
- `grad`: two-colour vertical gradient.
- `aqua`: glossy gel/candy plastic with a top highlight band (Mac OS X / Y2K pill windows).
- `frost`: frosted glass, blurred backdrop with a light rim (Frutiger Aero).
- `chrome`: the current brushed chrome.
- `beige`: matte hardware plastic with a faint texture (vintage device).
- `bevel`: Windows-98 grey with raised 3-D bevel edges.
- `lcd`: green/amber LCD with scanlines and an inset shadow.
- `paper`: a scanned card with grain.
- `dark`: black/gunmetal player skin with soft chrome rims.

**Colours:** `c1` base, `c2` second base/gradient, `ink` text, `acc` accent,
`hd` title-bar colour, `hd2` second title-bar colour.

**Frame**
- `r`: corner radius, 0–28 px, plus a `pill` option.
- `bd`: border style: `none` · `hair` (1 px) · `thick` (3–4 px in a chosen colour, like
  red photo frames) · `bevel` (Win98 raised) · `inset` (sunken) · `rim` (glossy light rim)
  · `double`.
- `bc`: border colour.
- `sh`: shadow: `none` · `soft` (floating) · `hard` (solid offset, sticker/scene style)
  · `glow` (accent glow) · `deep` (long soft drop).

**Title bar** (`hs`): `none` · `pill` (floating capsule, the current look) · `bar` (flush
full-width band) · `ribbon` (band with a slanted end, like "NEW UPDATES") · `tab` (raised
tab on the top edge) · `win` (Win98 navy→blue gradient bar) · `aqua` (glossy candy bar)
· `lcd` (readout strip) · `black` (solid black label bar, scene MySpace) · `chip` (small
label floating over the corner).

**Window buttons** (`wb`): `none` · `lights` (three glossy circles, coloured or tinted to
the accent) · `orbs` (three big glossy aqua orbs) · `win` (Win98 _ □ ✕ bevel buttons)
· `x` (single close ✕) · `screws` (two corner screws).

**Address bar** (`ub`): off, or a pill/field under the title bar showing
`mixtape/<slug of the module title>`, with optional ← → ⟳ glyphs. Used by the
browser-window looks.

**Type**
- `hf` header font and `bf` body font: indexes into FONTS. Append fonts only; never
  reorder. Add a pixel/bitmap face, a blackletter/Fraktur display face and a
  Tahoma/Verdana-like system stack.
- `tc` title case: as typed · UPPER · lower.
- `te` title effect: none · gloss (gradient fill + white top shine) · outline · shadow.
- `ts` text size: S / M / L.

**Inside** (`in`): how the content area sits.
- `open`: content directly on the surface.
- `panel`: inset white/light panel, like a browser page or dialog.
- `screen`: inset LCD screen.
- `bubbles`: chat-bubble rows for notes and tracklists.

**Photo frames** (`pfm`, used by the Photos module and any image):
none · `thick` (coloured outline + radius) · `rim` (white rim + drop shadow, cut-out
style) · `polaroid` · `tile` (square file-icon style with a filename caption) ·
`check` (selectable-grid look with a glossy ✓ badge on some photos).

**Decorations** (`dc`, a set of flags):
- rivets/screws
- scanlines overlay
- droplets (water beads on glass)
- drip edge (slime/gel drips under the title bar, from the chrome-pen SDF code or an SVG path)
- star/cloud/heart floaties (small SVG glyphs scattered around the module, seeded)
- grille/vent lines

**Motion** (`mo`): none · hover lift · shimmer sweep · gentle bob. Everything is off under
prefers-reduced-motion.

## Presets (one per reference)
Each preset is a full set of settings. The names must stay generic.
1. **Club Window** (ref 1): lavender→periwinkle `aqua`; title bars `ribbon` in blue;
   window buttons `orbs`; address bar on; inside `panel`; photo frames `thick` crimson
   r12; hot-pink blackletter display titles; pixel-LCD accent text.
2. **Shelf** (ref 2): bright `aqua` blue title pills with pixel type and a gloss effect;
   glossy oval caption pills under photos; white `flat` modules on a sky background;
   `soft` shadow.
3. **Slime** (ref 3): lime `grad` surface; full-width glossy lime `bar` title band; drip
   edge on; photo frames `rim` with a `deep` shadow; yellow gloss title text with outline.
4. **Win98** (ref 4): `bevel` surface; `win` title bar; window buttons `win`; address bar
   on; inside `panel`; pixel body font; scanlines on; `none` radius.
5. **Scene** (ref 5): `flat` purple modules; `black` title bars; `hard` offset shadow;
   r0; bold sans; works with leopard/pattern backgrounds; a small Win98 error-dialog look
   is available as a per-module override.
6. **Aqua Messenger** (ref 6): `aqua` white→periwinkle; r22; window buttons `lights`
   (pink/yellow/blue); lime accent; inside `bubbles` for notes; star/cloud floaties;
   photo frames `check` / `tile`.
7. **Sim Menu** (ref 7): `aqua` periwinkle pills with a round knob on one end; `chip`
   titles; `rim` border; soft glow.
8. **Aero** (ref 8): `frost` glass r16; white ink; droplets on; glossy round green accent
   buttons; `soft` shadow over photo backgrounds.
9. **Soft Signal** (ref 9): `beige` hardware; inside `screen` with olive-green LCD
   screens; window buttons `screws`; grille lines; pink tag accents.
10. **Skin Player** (ref 10): `dark` gunmetal with chrome rims; r28 organic corners;
    inside `screen` with sage LCD; neon-green accent text; round chrome buttons.
11. Keep the current chrome look as **Chrome** (default), plus **LCD**, **Plain** and
    **Glass**, so existing pages still render. Map the old `skin` field to these presets.

## Photos module
- New module type `photos`. It is not single, so a page can have several.
- **Layouts:** grid (2–4 columns), collage (seeded scatter with slight rotation and
  overlap), strip (one row), single (one large photo).
- **Photos:** up to 9. Each is uploaded through the shared image looks (Photocopy,
  Clean photo, Threshold, Trace, ASCII, Halftone) from src/editor/scanLooks.js, with the
  same settings, preview and size readout. Stored as the same compact ops; placement
  comes from the layout, so ops don't need x/y/w.
- **Optional caption per photo:** a short line, drawn as the preset's caption style:
  glossy pill (Shelf), filename (Aqua Messenger), plain (others).
- **Right panel:** add/replace/remove/reorder photos (← →), pick a look per photo,
  layout, gap, and the photo-frame setting (overridable per module like everything else).
- **Size budget:** show the module's total in the size readout and warn above ~6 KB.
  The default look for new photos in this module is Photocopy at 48 px, so a 4-photo
  grid stays small.
- Photos load lazily in the friend's view (clean photos decode before they're drawn).

## Data
- `world.theme = { p: presetId, ...overrides }`. Store only the settings that differ
  from the preset.
- `module.st = { ...overrides }`. Store only the settings that differ from the
  resolved page theme.
- Resolved style = `{ ...PRESETS[p], ...world.theme, ...module.st }`.
- Budget: theme ≤ ~150 bytes and each module override ≤ ~40 bytes before compression.
  Show the cost in the existing size readouts.
- Rendering is deterministic from these values. Floaties, droplets and collage
  positions use the module-id seed, never Math.random.

## Rendering
- Resolve each module's style, then apply it as `data-*` attributes plus CSS custom
  properties on `.wm` (e.g. `data-sf="aqua" data-hs="ribbon" --c1:… --r:…`).
- Each setting lives in its own CSS block (e.g. `.wm[data-hs="win"] .wm__head {…}`), so
  any combination works.
- Window buttons, address bar, rivets, droplets, drips and floaties are small inline SVG
  or DOM, added only when on.
- 3D modules (disc display, boombox) get the frame, title bar and window buttons, but
  their body stays see-through so the 3D shows.
- The Spotify iframe can't be styled inside, so wrap it: frame, title bar and window
  buttons around it, and an inset panel behind it.
- The dashed "YOUR FRIEND'S PAGE" edit border stays as it is.

## UI
- **Left panel, under "Add a module" (which gains "Photos") → "Module style":**
  - A grid of preset tiles. Each tile is a live mini module drawn with the real CSS,
    not a picture.
  - Under the tiles, collapsible groups: Surface & colour · Frame · Title bar & buttons
    · Type · Inside · Photo frames · Decorations · Motion.
  - Every control shows a small dot when it differs from the preset, and there's a
    **Reset to preset** button.
- **Right panel, selected module:** a toggle **Follow page / Customise**. Customise
  shows the same groups. Overridden settings show a dot, with a
  **Reset this module** button.
- Changing the page theme updates every module that follows the page, instantly.
  Modules with overrides keep only their overridden settings.

## Done when
- Each of the ten presets, applied to the starter page plus a 4-photo Photos module,
  reads clearly as its reference. Take a 1500 px screenshot of each and compare it with
  the reference side by side.
- Mixing works: e.g. Aero page with one Win98 error-dialog note module; Scene page with
  a Slime-drip title on one module.
- Overrides survive a page-theme change; Reset clears them.
- Photos: every look works per photo; all four layouts work; resizing the module
  reflows the photos; replaying the page gives an identical result.
- Text in every preset stays readable; reduced motion turns all motion off.
- Responsive layouts (500 / 1000 / 1500) and the edit border still work, and drag,
  resize and 3D placement still line up with the new frames.
- Safari and Firefox: `frost` falls back to a translucent fill where backdrop-filter
  isn't supported.
