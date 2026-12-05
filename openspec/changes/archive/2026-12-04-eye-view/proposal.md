# Proposal

## Why

The arena can only be seen from above. Players asked for a view from the worm's own eye level, as if sitting in a car: looking out through the windscreen, with mirrors to see what is beside and behind them (tamsler/wigglefeast#225). A prototype has been playtested by the owner and plays well, so it is ready to become a real feature.

## What Changes

- A new **eye view**, switched on and off with **V** during a run. It draws the arena in 3D from inside the player's head, looking where the worm is heading:
  - other worms as round, ridged tubes in their skin colours, with eyes on top of bots' heads;
  - food and power-ups as small glowing orbs;
  - the hexagon floor fading into distance fog under a dusky sky;
  - the arena edge as a glowing wall.
- **Mirrors** in eye view: a rear-view mirror at the top centre and a mirror on each side, showing the same 3D world behind and to each side, flipped as real mirrors are.
- A **lane guide** in eye view: two faint lines one body width apart running ahead on the floor, with two chevrons between them pointing straight ahead. It shows where "ahead" is and whether the worm fits through a gap.
- **Steering in eye view**:
  - The mouse works like a steering wheel: left or right of the middle of the screen turns that way, harder further out.
  - The arrow keys and A/D turn only while held. A turn starts slowly and speeds up while the key stays down, and stops as soon as it is released.
  - Top-view controls are unchanged.
- Without WebGL 2, pressing V keeps the top view and shows a short message saying why.
- Game messages move below the rear-view mirror while eye view is on.
- One new game file, `eye.js`, the 3D renderer. It needs no libraries and works from `file://`.

## Capabilities

### New Capabilities
- `eye-view`: the first-person view of the arena: switching to it and back, what it shows, its mirrors, its lane guide, and the fallback when the browser can't draw it.

### Modified Capabilities
- `controls`: two requirements are added: mouse steering in eye view (like a wheel) and key steering in eye view (gradual, only while held). The existing *Steering* requirement is unchanged and still describes the top view.

## Out of scope

- The tilted "drive view" from the prototype: it is not shipped.
- Phones and tablets. There is no on-screen view button, no touch steering for eye view and no mirror layout for small screens. On a touch screen eye view is still reachable with a keyboard, but it is not designed for that. Phones come in a follow-up issue.
- Remembering the chosen view between runs or offering it on the Settings screen. A run always starts in top view.
- Names and ⚔ tags over heads, the learning brain cue, themed food items (candy canes and so on) and special-food sparkles: in eye view these are plain or absent.
- Turning the minimap with the worm; it stays north-up.
- Finer arrow keys in top view.
- Changing the first-run hint texts for eye view.
- Any change to the game's rules, bots, saves or scores. Eye view only changes drawing and input, so saved worlds and profiles are untouched.

## Impact

- **New file**:
  - `eye.js`: a WebGL 2 renderer (sphere impostors, floor, sky, wall, lane guide, mirror viewports). Added to `index.html` and to `FILES` in `sw.js`.
- **Changed files**:
  - `main.js`: view state and the V key, the eye-view render path in the frame loop, wheel steering and ramped keys in `applyInput`, and debug-hook entries for tests. The top view's drawing code goes back to exactly what is on `main`; the prototype's changes to it were only needed by the dropped drive view.
  - `index.html`: the eye canvas and the three mirror frames.
  - `style.css`: the eye canvas, mirror frames, and the message position in eye view.
  - `sw.js`: `FILES` and `VERSION` bump (minor: new feature).
- **Tests**: new browser tests for the view switch, the fallback, eye-view key steering and the mirror and lane layout. The existing helper's Chrome has no WebGL 2, so tests that need eye view drawn launch Chrome with GPU flags; they keep the audio-safety flags and skip cleanly when WebGL 2 is unavailable.
- **Performance**: about 60 fps at full-screen MacBook size with a GPU. With eye view off, the cost is unchanged.
