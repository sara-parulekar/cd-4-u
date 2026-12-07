## Friend's view: the boombox plays the disc (decisions, for Phase 5 + 8)

Model: public/models/radio_cd_player.glb, "Radio/ CD Player" by K-Sto Creations (CC BY 4.0).
Reference: /reference/boombox-door-open.png (door dropped open on its bottom edge).

### Decisions
- **Door hinge: bottom edge.** `Lid_LP` rotates about the X axis along its bottom front edge
  (≈ y 0.101, z 0.43 in model space); positive rotation tips the top toward the viewer.
  Open angle ≈ 60°, like the reference photo. Checked in the debug view: clears the body.
- **Two places in the world:**
  - The **disc display area** keeps the rest of the CD: the open jewel case with its decorated
    inserts, tray and booklet. Still orbitable/inspectable, every surface visible.
  - The **boombox** is its own thing in the world, and it is what plays the disc.
- No animation clips in the file: everything is animated in code.

### Sequence (friend's view)
1. Case opens, booklet visible for a beat, disc lifts out spinning.
2. Disc flies from the case to the boombox. The case stays in the disc display area, open.
3. Boombox: Eject button presses in → door drops open (~60°, slight bounce).
4. Disc slides onto the spindle, settles, door swings shut.
5. Play button presses, volume wheel turns, antenna can extend; the small LCD behind the window
   shows live text (e.g. `PLAY ▸ 01` / mix title). Disc spins slowly behind the window.
6. World modules stagger in; a "press play" cue points at the Spotify embed (browsers block
   autoplay, so the friend presses play in the embed).
7. prefers-reduced-motion: short fades instead of the flight and door swing.

### Fit
- A 120 mm disc is ≈ 1.3 units on this model; scale the player ≈ 1.46× so the same disc object fits
  both the case and the player. Spindle position to be read from the body texture during the build.
