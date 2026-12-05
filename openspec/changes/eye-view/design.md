# Design

## Context

The game draws everything with a 2D canvas, from above (`render()` in `main.js`). Worms are dense chains of overlapping discs (`sx`/`sy` arrays, spacing 0.42 r). Food, power-ups and specials are sprites. The engine (`engine.js`) knows nothing about the camera, so a new view only touches drawing and input.

A prototype on the local branch `prototype/drive-view` (uncommitted) has two experimental views:
- a tilted 2D "drive view" (CSS perspective on the game canvas);
- the 3D "eye view" in a new `eye.js`, which the owner playtested and approved.

The implementation starts from that prototype, keeps the eye view, and removes the drive view (see proposal.md). Constraints: no dependencies, no build step, it must work from `file://`, and the test Chrome (`tests/helpers/browser.js`) is launched with `--disable-gpu`, which gives it no WebGL 2.

## Goals / Non-Goals

**Goals:**
- Keep eye view separate from the top view: with eye view off, the game draws exactly what `main` draws today.
- One renderer draws the windscreen and all three mirrors from one upload of scene data per frame.
- Eye view can be tested automatically: switching, fallback, left/right orientation, mirrors, lane guide and key steering.

**Non-Goals:**
- A general 3D engine: no meshes, textures, shadows or lighting beyond one light and fog.
- Touch layout or touch steering for eye view (phones come in a follow-up).

## Decisions

### A hand-written WebGL 2 renderer in its own file
`eye.js` exposes `window.WormEye.create(canvas)`, which returns a renderer, or `null` when WebGL 2 or shader compilation fails. It reads the game state passed to it each frame and keeps no game state of its own.
- *Alternative, CSS perspective on the 2D canvas* (the prototype's drive view): worms and food are flat drawings on the floor, so at eye level they flatten to thin lines. Rejected for this view.
- *Alternative, a 3D library*: the project allows no dependencies.
- *Alternative, WebGL 1*: it lacks instancing without an extension, and lacks `gl_FragDepth`, which the spheres need.

### Worms as ray-traced sphere impostors
Each body segment is one instance: a quad that faces the camera, sized to cover the sphere's outline. Its fragment shader ray-traces the sphere, lights it, adds fog, and writes `gl_FragDepth`. Overlapping spheres therefore merge into a round, ridged tube with correct depth, without building any geometry.
- Colours come from the skin per segment, following each finish's rule: stripes every 3 segments, gradients interpolated, single-colour finishes and neon accents.
- Eyes are extra small white and black spheres on top of the head.
- Food, power-ups and specials use the same program, with a glow amount.
- *Alternative, tube meshes rebuilt each frame*: more code, and more CPU work for long worms.
- *Alternative, flat discs*: they look like stacked coins in perspective.

### One instance list per frame, shared by every view
The renderer collects everything within the fog distance once per frame, from the main camera's position:
- the player's own body first;
- then other worms, with fewer segments far away (every 2nd segment beyond 600 units, every 3rd beyond 1400);
- then food and power-ups.

Each view then draws from the same buffer. A mirror starts its draw of the player's body a few body widths behind the head, so the tail shows but can't fill the mirror. The vertex shader drops any sphere the camera is inside, which removes the player's own head from the main view.

### The camera sits on the head itself
The eye is placed at the head's real position (`sx[0]`, `sy[0]`) and `angle`, not at the top-view camera (`cam.x/y`), which deliberately trails the head and would put the eye inside the neck while boosting. It sits 1.6 r up and 0.3 r forward, pitched 4° down, with a 64° vertical field of view. Everything scales with r, so a growing worm rises and sees further.

The fog distance also grows with the worm, by the same factor the top view uses to zoom out (`1 + (r − 14) / 35`), capped. This stops giant worms from seeing less of the arena than small ones.

### Mirrors are scissored viewports of the one canvas
- `#eye` is a full-window canvas above `#game`, with `pointer-events: none`, so every existing pointer and touch handler keeps working unchanged.
- The mirrors are plain, transparent frame `div`s in the HUD, positioned by CSS. Each frame, their rectangles are read and drawn into as viewports with a scissor.
- Mirrors use a projection with a negative x scale (the mirror flip), so face culling stays off.
- *Alternative, a WebGL context per mirror*: that would upload the scene four times.
- *Alternative, the prototype's 2D top-down mirrors*: they don't match a 3D view.

### Top view untouched, eye view skips it
While eye view is on, the frame loop calls the eye renderer instead of `render()`, so it costs the 2D path nothing. With eye view off, `render()` runs exactly as on `main`.

The prototype's changes to `render()` were all there for the drive view and are reverted:
- a view description with rotation and flip;
- upright labels;
- 2D mirrors;
- the tilted canvas, fog overlay and sky pointer handlers;
- `cam.heading`.

### View state
- `viewPick` (`'top'` or `'eye'`) is toggled by V.
- The view shown is eye only while a run is live (playing or paused, worm alive), so the menu, death screen and spectating stay top-down.
- The renderer is created the first time V asks for eye view. If it is `null`, the pick stays `'top'` and a feed message says why.
- `webglcontextlost` drops back to the top view with a message. The renderer is created again the next time V is pressed.
- Nothing is saved.

### Steering in eye view
The existing pointer-to-head steering is meaningless when the world turns with the worm, so `applyInput` branches when eye view is on:
- **Mouse**: `targetAngle = angle + clamp(offset / (0.3 × width)) × 1.2`, with a 6-pixel dead zone. Holding the pointer to one side keeps turning, like a wheel.
- **Keys**: while held, `keyAngle = angle + direction × rate × dt`, where the rate ramps from 0.9 to 4.2 rad/s over 0.6 s (`KEY_TURN`).
  - The target never runs ahead of the worm, so releasing a key stops the turn at once. Before, the target kept going while the worm was slower to turn, which caused the overshoot.
  - The existing rule still holds: keys take over until the mouse moves.
- Top-view steering code is unchanged.

### Testing with WebGL in headless Chrome
`launch()` in `tests/helpers/browser.js` gains a `webgl: true` option. It swaps `--disable-gpu` for software WebGL (`--use-angle=swiftshader --enable-unsafe-swiftshader`), which works the same on the Mac and on Linux CI without a GPU, and it keeps both audio-safety flags.
- Eye-view tests call `t.skip()` when `WormEye` can't create a renderer, so a Chrome without software WebGL doesn't fail the suite.
- Tests check behaviour through the debug hook:
  - `view()`: the pick, whether eye view is on, and per-frame counts of what was drawn;
  - `eyeProject(x, y, h)`: where a world point lands in the main view, for left/right orientation;
  - `eyeSample(points)`: draws one frame and reads those pixels back with `readPixels`, so no `preserveDrawingBuffer` is needed.
- The fallback test uses the default launch, which has no WebGL 2.

## Risks / Trade-offs

- **Software WebGL in CI is slow or unavailable.** → Tests sample only a few frames and skip when WebGL 2 can't be created. The fallback path is always tested.
- **Mouse resting off-centre keeps turning in eye view.** → A dead zone in the middle. Keys take over until the mouse moves, as today. A "keys only" option can follow if players ask.
- **Many bots or giant worms produce many instances.** → Instances are limited to the fog distance and thinned far away. Check the frame rate at 150 bots as well as 30 before merging.
- **`devicePixelRatio` 2 makes the canvas four times the pixels.** → It is fine on a desktop GPU (measured 60 fps at 1728×1117). If needed, reuse the Settings screen's Low graphics, which already caps the pixel ratio at 1.
- **First-run hints say "Move the mouse to steer"**, which describes top-view steering. → Accepted for v1 (proposal: out of scope); eye view is reached deliberately with V.
- **Same-size worms hide what is behind them at eye level.** → This is the nature of the view; the mirrors and the minimap help. Accepted by the owner.

## Migration Plan

No saved data changes. The release bumps `VERSION` to 1.38.0 and adds `eye.js` to `FILES`. To roll back, publish the previous code under a higher version, as usual.
