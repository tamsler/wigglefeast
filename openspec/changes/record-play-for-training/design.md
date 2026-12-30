# Design

## Context

See proposal.md for why. What shapes the approach:

- **The world is a function of its start and its inputs.** `Game` draws only from its seeded `rng`, and the player acts on it through `targetAngle` and `wantBoost` before each `update(h)`. Seed plus inputs is therefore a complete recording, and small.
- **That holds only within one JavaScript engine.** Measured on 2026-12-30 with Chrome 160 (V8 16.0) and Node 26.13 (V8 14.6): the same world differs before its first update, in one bot's heading. Over 4,000 inputs each, `sin`, `cos`, `atan2`, `exp`, `log` and `log10` gave different last bits; `sqrt`, `hypot` and `pow` did not, but the language doesn't guarantee that for the last two.
- **Classic runs share a world.** Pressing Play in Classic spawns the player into a world that may have run for hours, also behind the menu.
- **Saves round.** A snapshot rounds positions and leaves out the seed and the bots' tactic state, so a world loaded from a snapshot isn't the world it was taken from.
- **Things that change the world outside `update()`:** `spawnPlayer`, `kill(player, null, 'quit')` in `endRun`, and the 2-second shield in `restoreWorld`. Reset stats clears the live `habits` object, but only from the menu.
- **The page knows its version only through the service worker,** so not on `file://`.
- **`localStorage` is too small** and already holds the world.

## Goals / Non-Goals

**Goals:**
- Each recording replays by itself, and proves that it did.
- What the network is shown can change later without playing again: recordings hold the whole run, not features picked now.
- No change to play when recording is off, apart from the engine's math.

**Non-Goals:**
- Replaying in the game's own window, or seeking within a recording.
- A format that outlives engine changes. A recording is replayed with the engine that made it.

## Decisions

### 1. The engine computes its own `sin`, `cos`, `atan2`, `exp`, `log`, `log10`, `pow`, `hypot`
A small block at the top of `engine.js`, after the well-known fdlibm algorithms, using only `+ - * /`, `Math.sqrt`, `Math.floor`, `Math.abs` and typed arrays for the bits of a number. JavaScript defines all of these exactly. `CFG` uses `log` while the file loads, so the block comes before it.

A prototype outside the repository gave:

| Check | Result |
|---|---|
| Four 90-second worlds, Chrome against Node, with synthetic inputs | identical |
| Largest difference from `Math` | 1e-15 (relative for values above 1) |
| 30 bots, time per tick | 0.47 ms against 0.45 |
| 150 bots, time per tick | 2.77 ms against 2.91 |

Every `hypot` call has two arguments, and every `pow` call has a base of zero or more, so the simple versions are enough. A test fails if world code uses one of the `Math` functions again. `main.js` and `eye.js` keep `Math`: they only draw, and the steering angle they compute is recorded as a value.

*Alternatives considered:*
- Replay in headless Chrome. It works only until Chrome changes its math, and never for a run played in Safari.
- Record what is around the player instead of replaying. It fixes what the network can see before we know what it needs.
- Save a full snapshot every few seconds. Much larger, and the rounding shifts the world at each one.

### 2. A recorded run starts from a fresh load of its own snapshot
When a recorded run starts, `main.js` takes the world's snapshot, builds a new `Game` from it with a new seed, and spawns the player there. The recording holds that snapshot, the seed and a copy of the habits.

It costs what a page reload costs today: bots forget grudges and what they were doing, such as a hunt, and re-plan. The player hasn't spawned yet, so there is nothing for them to notice. The same path serves new worlds, Classic's running world, and resumed runs (where the snapshot is taken after the shield is set, and already holds the player).

*Alternative:* record from the moment a world is created, menu included. Recordings would grow while nobody plays, and one lost piece would spoil every later run in that world.

### 3. What is recorded
- **Start:** format version, engine identifier, date, run id, part number, settings, snapshot, seed, habits, and the spawn (skin, and the name as in decision 6) unless the run is resumed.
- **Each update:** `h` and `targetAngle` as 64-bit floats, exactly as the game used them; zoom as a 32-bit float; one byte of flags for boost, eye view, and mouse, keys or touch. That is 21 bytes, about 4.5 MB per hour at 60 updates a second and twice that on a 120 Hz screen. The starting world adds about 0.16 MB per run with 30 bots and 0.9 MB with 150.
- **Changes:** window size, when it changes.
- **Checkpoints:** every 5 seconds of game time and at the end, a 32-bit hash over the exact bits of each worm's id, head, heading and mass, the amount of food, and the time.
- **End:** died, time up, quit, or stopped. A recording without an end was interrupted; whatever was written still replays.

In eye view `targetAngle` is always just off the current heading, so training will have to treat the two views differently. The flag makes that possible.

### 4. Storage
IndexedDB database `wormarena.recordings`, with one record per start and one per piece of about 5 seconds, written as the run goes. A piece is only written whole, so a crash loses the last one at most. Nothing waits for `pagehide`, where writes may not finish.

- Only the window that owns the session records. Losing the session ends the recording.
- The limit is 200 MB: about 14 hours with 30 bots and a run a minute, more with longer runs. At the limit recording stops; old recordings are never deleted to make room.
- An export reads one recording at a time and compresses outside the write queue, so a run being recorded is still saved.
- Any storage error, such as the browser having no space left, stops recording for that run and is shown in Settings until a write works again, never as a dialog. The next run is tried again, and so is the same run if it is resumed after a reload: each part replays on its own.
- Every github.io page of this account shares the database, so its contents are untrusted. The page shows only counts and sizes, set as text.

### 5. Export format
One JSON document: `{ app: 'wigglefeast', kind: 'recordings', v: 1, recordings: [...] }`, with the binary parts in base64, compressed with the browser's `CompressionStream` into `wigglefeast-recordings-<date>.json.gz`. Without `CompressionStream` it is written as plain `.json`. A recording that can't be read is left out, and Settings says so, so that one damaged entry can't hold back the rest. Node reads both without a dependency. `kind` differs from a save, so the save import refuses the file as it does today.

### 6. The player's name
The name affects the world in one way: a new bot avoids names in use. So the recording and its world use "You", unless the typed name is one of `BOT_NAMES`, in which case it stays, because it does matter and isn't personal. The player still sees their own name: the live worm gets it for display. The checkpoint hash leaves names out.

### 7. Which engine made it
`engine.js` hashes its own source: its outer function is named, and `toString()` returns the exact text, in the browser, on `file://` and in Node. The hash is computed only when first needed. The replay tool compares it with the working copy, and otherwise looks through the versions of `engine.js` in git for the one that matches.

*Alternative:* a version constant kept equal to the one in `sw.js` by a test. It adds a step to every release, and says "changed" for releases that never touched the engine.

### 8. Where the code goes
- `recorder.js` has the format, the checkpoint hash, `replay()` and the storage, exposed as `WormRecorder` in the same way as `engine.js`. The first three don't touch the DOM or IndexedDB, so the replay tool and the tests use the same code as the page.
- `tools/neural/replay.js` reads an export, validates it (the snapshot with `validateSnapshot`) and prints one line per recording: length, how it ended, checkpoints matched.
- `tools/neural/README.md` is the guide. A `docs/` folder would count as shipped files in `check-version.sh`, so every edit would need a release.
- Exports go into `recordings/`, which git ignores.

## Risks / Trade-offs

- **[Seeded tests shift, because worlds play out differently]** → The math change is the first task group, with a full test run right after it. A test that only needs another seed gets one; a test that fails for another reason stops the work.
- **[Balance shifts with the math]** → Differences are around 1e-15, so only the course of single worlds changes. `tools/balance.js` before and after, on the same seeds, should differ only within noise.
- **[The prototype used synthetic inputs and skipped `main.js`]** → The acceptance test plays through the real page, exports, and replays in Node, with a quit, a reload and a second run in the same world.
- **[Loading the snapshot at Play causes a hitch]** → It happens before the player spawns. Measured at 150 bots in a browser test.
- **[Hashing and copying cost frame time]** → One write per update into a buffer allocated ahead, and one hash every 5 seconds.
- **[Recordings make a player identifiable by how they play]** → Off by default, on the device only, no typed name, and the guide says what a file holds before anyone shares one.

## Migration Plan

- Nothing to migrate: no recordings exist, and saves and their format don't change.
- To roll back, release the old code under a higher version. The database stays unused, and earlier versions ignore it.

## Open Questions

- What the network sees, its size, and whether training uses plain JavaScript or a library such as TensorFlow.js. All of it belongs to the training issue, and recordings support any answer.
