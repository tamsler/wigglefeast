# Tasks

## 1. The same replay in every JavaScript engine

- [x] 1.1 Add the engine's own `sin`, `cos`, `atan2`, `exp`, `log`, `log10`, `pow` and `hypot` at the top of `engine.js`, before `CFG`, and use them throughout the file. Verify with tests in `tests/exact.test.js`: each is within 1e-14 of `Math` (relative for values above 1) over the ranges the engine uses, special cases (zero, both signs, `atan2` in every quadrant and on the axes) match, and `engine.js` uses none of the replaced `Math` functions.
- [x] 1.2 Add a browser test that runs the same seeded worlds for 90 seconds in Chrome and in Node, with given inputs, on every difficulty, one of them loaded from a snapshot. Verify every worm's head, heading and mass are identical, and that the test fails with the old math.
- [x] 1.3 Run the full suite and `tools/balance.js` before and after, on the same seeds. Verify that every test passes, that any test given a new seed is listed in the pull request with the reason, that `tests/fixtures/save-v1.json` loads, and that time per tick at 30 and 150 bots is within 10% of before.

## 2. The recording format and replay

- [x] 2.1 Add the engine identifier to `engine.js`. Verify with tests that it is the same in Node and in Chrome from `file://`, and changes when the source changes.
- [x] 2.2 Create `recorder.js` with the recording format, the checkpoint hash, and encoding and decoding with validation of every field. Verify with a new `tests/recorder.test.js`: encoding and decoding gives back the same recording, and damaged, truncated and oversized input is refused.
- [x] 2.3 Add `replay()`: build the world from the recording, apply the inputs, compare checkpoints. Verify with tests: a new world, a world loaded from a snapshot, a run that ends by quitting and a recording without an end all match; changing one input is reported at the next checkpoint.

## 3. Recording runs in the game

- [x] 3.1 Add the storage to `recorder.js`: IndexedDB with pieces of about 5 seconds, a list with count and size, delete, and the 200 MB limit. Load `recorder.js` in `index.html` and add it to `FILES` in `sw.js`. Verify with a new `tests/browser/recording.test.js`: it works from `file://`, stops at the limit (lowered for the test) without deleting anything, and a storage error leaves the run going.
- [x] 3.2 Start and end recordings in `main.js`: load the world from its own snapshot at Play and at Resume, record each update, and end on death, time up, quit, switching off and losing the session. Use the name rule from the design. Verify with browser tests: off stores nothing and doesn't reload the world; a resumed run is a second part with the same run id; the typed name is on screen but not in the recording.
- [x] 3.3 Record zoom, view, window size and input method. Verify with a browser test that steers with mouse and keys, presses V and resizes the window.
- [x] 3.4 Measure the cost. Verify in a browser test at 150 bots that the recorder's own work stays under 0.2 ms per update (timed by itself, since whole frames mostly measure the drawing), and note how long loading the snapshot at Play takes.

## 4. Settings: switch, export, delete

- [x] 4.1 Add Record my games, the explanation, the count and size, and the Export and Delete buttons to the Settings screen; load the setting with a check and a default of off. Verify with browser tests: default, reload, a damaged value, cancel and confirm on delete, buttons disabled with nothing recorded, the messages for full and unavailable storage, and that everything can be reached at 360 by 640.
- [x] 4.2 Export to a compressed file, with plain JSON as the fallback. Verify with browser tests that the file holds every recording, that the recordings are still stored, that the save import refuses the file, and that save exports, save imports and Reset stats leave recordings alone.
- [x] 4.3 Update `README.md`: the setting, the storage and its database name, the new files, and a link to the guide. Verify that each statement matches the behavior.

## 5. The replay tool and the guide

- [x] 5.1 Create `tools/neural/replay.js`: read `.json` and `.json.gz`, validate, find the matching engine in git if the working copy differs, print one line per recording, and exit with an error on a mismatch. Add `recordings/` to `.gitignore`. Verify with tests: a good file, a mismatch, a damaged file, and a recording made with an earlier engine version.
- [x] 5.2 Write `tools/neural/README.md`: the idea in brief, collecting data step by step, what a recording holds and what to consider before sharing one, checking recordings with the tool, how training will work (examples from replays, whole runs held out, the baselines to beat, when to stop), how bots will use the network (the collision checks stay in charge), self-play as an optional later stage, and the libraries considered. Mark every part that isn't built as planned. Verify by following the collecting and checking steps exactly as written.

## 6. Acceptance and release

- [x] 6.1 Add the acceptance test: in Chrome, through the real page, record a run that ends in death, a second run in the same Classic world that is quit, and a run that is reloaded and resumed; export, and replay the file in Node with the tool. Verify that every checkpoint matches.
- [x] 6.2 Set `VERSION` in `sw.js` to 1.39.0 and add the new test files to `SECONDS` in `tests/shard.js`. Verify with `.github/scripts/check-version.sh origin/main` and `tests/release.test.js`.
- [x] 6.3 Run `node --test "tests/**/*.test.js"`, as the five shards at the same time. Verify that every test passes.
- [ ] 6.4 Check by hand on a touch phone: switch recording on, play a run, and export. Verify that the file replays on the Mac with every checkpoint matching.

## Workflow follow-up

- Open the pull request with `Closes #242`, run the `pr-reviewer` agent, deal with its findings, and merge once the checks pass.
- After the merge, run `/openspec-archive-change`. Waits for 6.4. The main specs are already up to date (#262), so don't sync them again.
- Open the issue for training the network.
