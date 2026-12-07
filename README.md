# cd-r 4 u

Decorate a 3D CD jewel case, build a MySpace-style world around it, attach a Spotify playlist,
burn it, and send a link. Vite + vanilla JS + three.js; no backend: the whole tape lives in the URL hash.

## Run it

```bash
npm install
npm run dev          # then open the http://localhost:5173 link it prints
npm run inspect-glb  # prints the GLB's hierarchy, materials and bounding boxes in the terminal
```

Pages (add to the local URL):

| URL | What it shows |
|---|---|
| `/` | intro → the editor: Case → World → Preview → Send |
| `/#v1~name~…` | a mixtape link: the friend's view |
| `/?skipintro` | straight into a new mixtape (no intro) |
| `/?glass=lite` | the lightweight glass fallback (combine with the others) |
| `/?world` | opens on the World step |
| `/?rig` | Phase 2 case rig animation test |
| `/?debug` | Phase 1 chrome kit gallery + GLB inspector |

## Project layout

```
index.html
src/
  main.js              entry point; picks a page from the URL
  pages/editor.js      CASE mode editor (surface picker, flat editor, tools)
  pages/rig.js         Phase 2 case rig test page
  surfaces/defs.js     the list of decoratable surfaces (sizes, dieline shapes)
  surfaces/surface.js  colour canvas + material layer + ops list (history of add/edit/delete)
  surfaces/materialMap.js  height/roughness/metalness maps, normal maps, chrome shading for 2D views
  surfaces/build.js    insert planes on the case, disc textures, tray material presets
  tools/               one file per brush; each draws its ops deterministically
                       sharpie · chromePen · gel · swoosh · airbrush (spray/stipple/neon/burst)
                       pixel · holo (foil) · sticker (drop physics) · scan (photocopy upload)
                       eraser · fill · text · fonts · stroke.js (shared stroke machinery)
  stickers/library.js  original sticker shapes (SVG path data), stored in tapes by id
  editor/              painter (shared stroke logic), flatEditor, modelPainter (raycast → UV),
                       focus (camera + case poses), toolPanel (KidPix-style tray, tiles, palettes),
                       textController (place / select / move / re-wrap / rotate / edit text)
docs/phase4-addendum.md  brush + interface spec; reference/inspo-neon-bubbles.png is its target look
docs/phase4-fix.md       reflective chrome, liquid chrome merging, editable text (reference/chrome-*.png)
  pages/debug.js       Phase 1 kit gallery + GLB inspector
  styles/chrome.css    the shared chrome component kit (panel, button, slider, toggle, tabs, LCD, backdrop)
  styles/app.css       app layout
  ui/components.js     factories for every chrome component, plus a tiny h() DOM helper
  ui/glyphs.js         original chrome emblem glyphs (SVG), referenced by name
  ui/topbar.js         the shared top bar
  three/stage.js       renderer, procedural environment map, camera, orbit, render loop
  three/caseRig.js     the jewel case: orientation, hinge pivot, procedural disc, animations
  three/materials.js   clear plastic (physical + lite), tray, disc materials, procedural textures
  three/inspect.js     GLB debug view: logging, picking, isolate, hinge test
  lib/tween.js         tiny tween runner + easing curves
  lib/random.js        seeded PRNG (mulberry32) + string hash, for anything saved in a tape
tools/inspect-glb.mjs  Node script: GLB report without a browser
public/models/case.glb the jewel case model
```

## How decorations are stored

Every mark is an *op*, a small JSON object, e.g. a Sharpie stroke
`{ t:'sh', c:'#111214', w:10, s:<seed>, p:[x,y,speed, …] }`. Each surface keeps a list of ops;
its canvas is just a cache that can be redrawn from that list at any time. Anything random
(marker wobble, grain, glitter) comes from the op's seed, so redrawing is always pixel-identical.

Each surface also has a **material layer** (height, roughness, metalness, plus a holo-foil mask)
rebuilt from the same ops. Chrome-type brushes write metal into it, so the 3D case shows real, moving reflections;
ink drawn over chrome or foil turns that spot back to matte. Nothing in the material layer is stored.

Stickers are dropped with a seeded little physics sim; the landing pose is stored in the op
(rounded), so replays never depend on a browser's floating-point maths. Uploaded images are
stored as tiny dithered bitmaps (≤ 96 px, 2–8 colours, bit-packed): photocopy style.

## Deploy (static site)

`npm run build` writes a static site to `dist/`. The config uses a relative base (`./`), so it works from any path.

- **Netlify / Vercel:** import the repo, build command `npm run build`, output directory `dist`.
- **GitHub Pages:** run `npm run build` and publish `dist/` (for example with the `peaceiris/actions-gh-pages` action,
  or push `dist/` to a `gh-pages` branch).

## Credits

3D models (both licensed under Creative Commons Attribution 4.0, http://creativecommons.org/licenses/by/4.0/):

- **"CD + Jewel Case"** (https://skfb.ly/6SAOI) by blue man group (https://sketchfab.com/bloobloo)
  — `public/models/case.glb`
- **"Radio/ CD Player"** (https://skfb.ly/6XGtL) by K-Sto Creations (Kylie Stockberger,
  https://sketchfab.com/ZeldaLilly) — `public/models/radio_cd_player.glb`

Changes made: both models are re-lit, re-materialed and animated in code; the jewel case gets
new paper inserts and a new procedural disc; the CD player is used as a stage for the disc.

Fonts: Michroma, Share Tech Mono, Silkscreen, Permanent Marker, Instrument Serif, Monoton
(Google Fonts, SIL Open Font License).

Inspect any model: `npm run dev`, then open `/?debug&model=radio_cd_player.glb`
(or `node tools/inspect-glb.mjs public/models/radio_cd_player.glb`).

## Mixtape links (Phase 6)

Everything (case marks, tray, world page) is serialized in `src/tape/tape.js`, compressed with
lz-string and stored after the `#`: `…/#v1~night-bus-mix~<data>`. The `v1` is the format version —
bump it when the data changes shape and keep older readers working. The part after `#` is never
sent to the server, so the site can be static hosting. Target size ≈ 8 KB, hard cap 30 KB (the tape
meter in the top bar warns and suggests what to lighten). The unsent mixtape autosaves to
localStorage (`cdr4u:draft`) and is cleared once the link is copied or opened on the Send page.
Font and preset lists are stored by index: from now on only append to them.

## Friend's view in motion (Phase 7)

`src/world/playback.js` runs the sequence in Preview and when a link opens: modules drop in,
the case opens, the disc lifts out and flies above the page (the 3D canvas is raised over the
modules for the flight) into the boombox (`radio_cd_player.glb`, rigged in `src/world/stage3d.js`:
door hinge on the bottom edge, Eject/Play buttons, a spindle behind the window), the door shuts,
Play presses, and "now playing" + a "press play" cue on the Spotify player appear. With
prefers-reduced-motion it skips the flight and door swing. Leaving Preview puts everything back.
