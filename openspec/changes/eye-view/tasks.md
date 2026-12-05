# Tasks

## 1. Branch from the prototype, without the drive view

- [x] 1.1 Create branch `eye-view` from `main` and bring over `eye.js` and the prototype's eye-view pieces from `prototype/drive-view`:
  - the `#eye` canvas and script tag in `index.html`;
  - the eye CSS;
  - `renderEye`, `EYE` and the V key in `main.js`;
  - `eye.js` added to `FILES` in `sw.js`.

  Verify: `node --check main.js eye.js`, and the game starts from `file://`.
- [x] 1.2 Leave out everything that only served the drive view:
  - the `render(t, view)` refactor, `viewBox`, `upright`, `drawScale` and `cam.heading`;
  - the tilted canvas in `resize()` (`DRIVE`, `CW`, `CH`, `CDPR`);
  - `drawFog`, `renderMirrors` and the 2D mirror canvases;
  - the sky pointer handlers and the `body.drive` sky.

  Verify: `git diff main -- main.js` shows no change inside `render()`, `drawWorm`, `drawWormBody`, `drawLearningCues` or the names loop.
- [x] 1.3 Make the mirrors transparent frame `div`s (`#mirrorRear`, `#mirrorLeft`, `#mirrorRight`, 360×120 and 270×170 px) shown only in eye view, and move `#feed` below the rear mirror in eye view. Verify: the existing `tests/browser/layout.test.js` passes, and the mirrors are absent in the top view.

## 2. View switching and fallback

- [x] 2.1 Replace the prototype's three-way cycle with `viewPick` `'top' | 'eye'`.
  - V toggles it, guarded like M: not while typing, not with Ctrl/Cmd/Alt held, not on auto-repeat.
  - The feed confirms "👀 Eye view" or "🗺 Top view".
  - Eye view shows only while a run is live (playing or paused, worm alive); the death screen, menu and next run are top view.

  Verify with the tests in 2.4.
- [x] 2.2 Fallback: when `WormEye.create` returns `null`, keep the top view and show "eye view needs WebGL 2". Handle `webglcontextlost` by dropping to the top view with a message and recreating the renderer on the next V. Verify with the tests in 2.4.
- [x] 2.3 Add a `webgl: true` option to `launch()` in `tests/helpers/browser.js`: it replaces `--disable-gpu` with `--use-angle=swiftshader --enable-unsafe-swiftshader` and keeps `--disable-audio-output` and `--mute-audio`. Extend `wigglefeastDebug` with:
  - `view()`: the pick, whether eye view is on, and draw counts;
  - `eyeProject(x, y, h)`: a world point's position on screen in the main view;
  - `eyeSample(points)`: draws one frame and returns `readPixels` colours.

  Verify: a test can read `view().eye === true` after V when launched with `webgl: true`.
- [x] 2.4 Write `tests/browser/eye-view.test.js` covering the *Switching views*, *Eye view only during a run* and *Fallback without 3D support* scenarios:
  - V on and off, with the messages;
  - holding V switches once;
  - V is ignored while typing a nickname;
  - pause keeps eye view;
  - death returns to the top view;
  - a new run starts in the top view;
  - the default launch (no WebGL 2) shows the fallback message and throws no page exception.

  Eye-view cases call `t.skip()` when the renderer can't be created. Verify: `node --test tests/browser/eye-view.test.js` passes.

## 3. Eye-view rendering

- [x] 3.1 Clean up `eye.js` for shipping:
  - comments that match the code;
  - the colour cache stays bounded;
  - fog distance and reach scale with the worm's size, by the top view's zoom-out factor, capped;
  - a frozen eye-view frame recovers when the window is resized.

  Verify: `node --check eye.js`, and the screenshots in 3.4 show no visual regressions.
- [x] 3.2 Add tests for *What the eye view shows*, *Mirrors* and *Lane guide*:
  - a frozen bot ahead-right projects into the right half of the main view (`eyeProject`);
  - a bot crossing to the right has its head at the right end;
  - sampled pixels at the lane's lines and chevrons are lighter than the floor beside them;
  - a bot placed directly behind changes the rear mirror's pixels and not the main view's centre;
  - the mirror frames exist only in eye view, and the feed sits below the rear mirror.

  Verify: `node --test tests/browser/eye-view.test.js` passes.
- [x] 3.3 Check the top view is unchanged: run `tests/browser/draw-order.test.js`, `worm-look.test.js`, `tags.test.js`, `learning-cue.test.js`, `boost.test.js`, `magnet.test.js`, `themes.test.js` and `specials.test.js`, and verify they all pass unchanged.
- [x] 3.4 Take GPU screenshots (scratch copy of the helper with `--enable-gpu --use-angle=metal` and the audio flags): eye view going straight, a worm crossing, bots in each mirror, and mid-turn. Measure frames per second at 1728×1117 with 30 and 150 bots. Verify: about 60 fps with 30 bots; record the 150-bot number in the PR.

## 4. Steering in eye view

- [x] 4.1 In `applyInput`, when eye view is on:
  - the mouse steers as a wheel (6 px dead zone, full turn at 30% of the width);
  - keys turn only while held, ramping from 0.9 to 4.2 rad/s over 0.6 s (`KEY_TURN`), with the target never ahead of the worm.

  Top view keeps the current code. Verify with 4.2.
- [x] 4.2 Add steering tests matching the controls spec's *Mouse steering in eye view* and *Key steering in eye view* scenarios, measured inside the page from keydown to keyup:
  - in eye view, a ~100 ms tap turns under 10° and doesn't move once released;
  - a 1 s hold turns slowly then faster and stops on release;
  - the pointer right of the middle keeps turning right;
  - in the top view a tap still turns as before (pin today's behaviour, about 4.2 rad/s while held).

  Verify: `node --test tests/browser/eye-view.test.js tests/browser/keyboard.test.js tests/browser/input.test.js` passes.

## 5. Release and integration

- [x] 5.1 Bump `VERSION` in `sw.js` to 1.38.0 and confirm `eye.js` is in `FILES`. Verify: `node --test tests/release.test.js` passes.
- [ ] 5.2 Run the full suite with `node --test "tests/**/*.test.js"` and verify it passes. Also check that eye-view tests run (not skipped) on CI's Linux Chrome; if they are skipped there, say so in the PR.
- [ ] 5.3 Manual check on a desktop browser opened from `file://` and over http: V into eye view, mirrors, lane, wheel and key steering, pause and resume, death back to the top view. Verify: the owner confirms. No real-device touch check is needed, since touch behaviour is unchanged.

## Workflow follow-up

- Open a PR that closes tamsler/wigglefeast#225, run the `pr-reviewer` agent, address findings, and squash-merge once checks pass.
- Archive the change with `/opsx:archive` after merge, and file the follow-up issue for phones and tablets (mirror layout, view button, touch steering).
- Delete the local `prototype/drive-view` branch once its useful parts are on `main`.
