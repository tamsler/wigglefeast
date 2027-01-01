# Proposal

## Why

A small network trained on the owner's recorded games passed its fair test on 2026-12-31: on 23 runs it had never seen, it picked the right side of a sharp turn 12.0 points more often than a Hard bot (range 10.5 to 13.6, bar 10). It can now be used for what it was made for: bots that play like that player (tamsler/wigglefeast#260). A local prototype has shown that such bots work and are fun enough to go on.

## What Changes

- **Network bots on Normal and Hard:** one in five bots steers with the network. Evading cutters and coils, as far as bots on that level do, and the checks against running into bodies and the edge, stay in charge. Some of the time they also check that they could still turn round, so they can be trapped, but not by every narrow gap.
- **Easy doesn't change at all.**
- **Players can recognize them:** a nerve in the skin, in a shade of the skin's own colour, that fans out into the head and has signals of light running down it, and a small yellow dot on the minimap. Over the head they have only their name, like every bot.
- **⚔ kill counts go from all names over heads.** The leaderboard still shows kills, and a bot out for revenge still has a red-orange name.
- **The trained network ships with the game,** through a separate command, never as a side effect of training. Recordings still stay on the device.
- **Exact replay covers the network:** a recording names the engine *and* the network it was made with. Recordings from earlier releases still replay.
- Release 1.41.0.

Decided by the owner on 2026-12-31: none on Easy; strength as in the prototype; no switch to turn them off; nothing that holds the network is pushed until the owner has played it and said OK.

Out of scope:
- A switch in Settings to turn these bots off.
- Training in the game, or learning from other players.
- Changing the network, what it sees, or the fair test. The network is used as trained on 2026-12-31.
- Self-play.
- Showing names or the nerve in the eye view, which has no names today.

## Capabilities

### New Capabilities
- `network-bots`: bots that steer with the trained network: how many there are and where, what they see, what overrules the network, how careful they are, and how they are saved and replayed.

### Modified Capabilities
- `bots`: the rules on goals, difficulty, tactics and planning pace leave room for network bots.
- `hud`: yellow dots for network bots on the minimap; a nerve along their bodies; no kill counts over heads.
- `play-training`: the network may be published, but only by a separate command.

## Impact

- New shipped files: `mind.js` (what the network sees and how it answers) and `mind-data.js` (the network, about 260 KB, 190 KB compressed). Both go into `FILES` in `sw.js` and into `index.html`.
- `engine.js` (choosing and steering these bots, saves, the engine's identity), `main.js` (nerve, dots, no kill counts), `sw.js` (version).
- `tools/neural/`: `replay.js` (finds engine and network together), a new `ship.js`, and the guide.
- Tests: new `tests/mind.test.js` and `tests/browser/network-bots.test.js`; changes to `recorder`, `same-world`, `tags`, `settings`, `minimap` and `simulation` tests.
- Saves: one new optional field per bot. Older saves load, and saves from this release load in older ones.
- Privacy: everyone who gets the game gets the network, and with it something of how the owner plays. The owner has agreed to that; it can't be taken back once pushed.
