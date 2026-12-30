# Proposal

## Why

The game can record play and replay it exactly (tamsler/wigglefeast#242), but nothing learns from it yet. Before any bot uses a network, we need to know whether a small one can predict a player's moves at all, and better than simple rules can (tamsler/wigglefeast#244).

## What Changes

- **Examples from recordings.** A tool replays every recording and notes, ten times of game time a second, what the player could see and what they did.
- **Training.** One command, `node tools/neural/train.js recordings/*`, trains a small network in plain JavaScript and writes it to a file. No library is added.
- **A verdict with a bar set in advance.** The network is tested on whole runs it has never seen and compared with simple rules and with what a Hard bot would do in the same spot. The report ends with one of three answers: go on, stop, or record more.
- **The guide**, `tools/neural/README.md`, describes the working steps instead of the planned ones.

Nothing the game loads changes, so there is no release.

Out of scope, each for its own issue:
- Bots that use the network, and shipping a trained network with the game. That follows only if the verdict is to go on.
- Self-play.
- Training in the browser, or on recordings of several players together.
- Runs in eye view: they are counted and left out for now.

## Capabilities

### New Capabilities
- `play-training`: turning recordings into examples, training a network on them, and judging it on unseen runs.

### Modified Capabilities

None.

## Impact

- `tools/neural/`: `see.js` (what a player sees, as numbers), `examples.js` (recordings to examples), `network.js` (the network and its training), `judge.js` (tests on unseen runs and the verdict), `train.js` (the command and the report), two small helpers (`pool.js`, `random.js`), and the guide.
- `.gitignore`: a `networks/` folder, for trained networks and prepared examples. Neither is committed in this change.
- Tests: `tests/neural.test.js`, in Node only. The recordings made for `tests/recorder.test.js` move to a helper that both use.
- `engine.js`, `recorder.js` and every other game file stay as they are.
