# Proposal

## Why

We want to try a small neural network that lets some bots play like the person who trained it (tamsler/wigglefeast#242), but there is nothing to train on: the game keeps only five fading counts of how the player escapes a cut-off, and past runs can't be recovered. Recording has to come first, so that data can build up while training is worked out.

## What Changes

- **Opt-in recording.** A Record my games switch in Settings, off by default. While it is on, each run is stored on the device as the world it started in plus the player's inputs.
- **Export and delete** the recordings, also in Settings, with the number of recordings and their size.
- **The same replay everywhere.** Today a seeded world replays exactly only within one JavaScript engine: Chrome and Node drift apart within 5 seconds, because `Math.sin`, `cos`, `atan2`, `exp` and `log` may differ in the last bit. The engine gets its own versions, built from exact operations. Seeded worlds play out differently from earlier releases; saves, rules and balance numbers don't change.
- **A replay tool**, `tools/neural/replay.js`, that plays an exported recording back in Node and reports whether it matches what happened in the browser.
- **A guide**, `tools/neural/README.md`: how to collect data, how the network will be trained and how bots will use it, with everything not built yet marked as planned.
- Release: a new game file `recorder.js`, and `VERSION` in `sw.js` goes from 1.38.0 to 1.39.0.

Out of scope, each for its own issue:
- Turning recordings into training examples, and training a network.
- Bots that use a network, and any change to how bots think.
- Self-play: improving a network by letting it play simulated games.
- Choosing a machine learning library. None will ship with the game; the training script may use one.
- Sending recordings anywhere, or combining recordings from several players.
- Watching recordings in the game.

## Capabilities

### New Capabilities
- `play-recording`: recording the player's runs on the device, what a recording holds, exporting and deleting recordings, and replaying them exactly.

### Modified Capabilities
- `gameplay`: a seeded world replays the same in every JavaScript engine.
- `persistence`: recordings stay out of saved-game exports, and imports and Reset stats leave them alone.
- `settings`: adds the Record my games switch and the buttons to export and delete recordings.

## Impact

- `engine.js`: its own `sin`, `cos`, `atan2`, `exp`, `log`, `log10`, `pow` and `hypot`; an identifier of the engine's source.
- `recorder.js` (new): the recording format, storage in IndexedDB, and replay. Used by the page and by Node.
- `main.js`: starting and ending recordings, passing on inputs, and the Settings controls.
- `index.html`, `style.css`: the Settings controls and the new script.
- `sw.js`: `FILES` and `VERSION`.
- `tools/neural/`: the replay tool and the guide. Not shipped.
- `.gitignore`: a `recordings/` folder, because everything on `main` is published.
- `README.md`: the setting, the storage and a link to the guide.
- Tests: engine, recorder and browser tests. Existing tests that rely on a seed may need a new one.
