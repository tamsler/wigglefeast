# Proposal

## Why

The first real verdict on the network is "record more": in sharp turns it is 8.8 points better than a Hard bot, and the bar asks for 10. Experiments on the same 21 games show that the network is short-sighted, and that a finer view of what is close to the head brings the lead to about 12 points (tamsler/wigglefeast#245). Those numbers were used to pick the variant, so they can't also be the test.

## What Changes

- **A close view.** The network also sees, for each direction, how near the next body or wall is in terms of the worm's own width, the food close by, and the big pieces of food.
- **Three networks answer together** instead of one.
- **The verdict counts only new games,** recorded after 2026-12-30 22:00 UTC. Older games are still used for training. The bar stays the same. They are judged in fixed steps of 10 games and 60 minutes; in between, the report only counts them and doesn't show how the network does on them.
- **The guide explains how the network works** in plain words.

Nothing the game loads changes, so there is no release.

Out of scope:
- Bots that use the network, and shipping one with the game. That follows only if the verdict is to go on.
- Other inputs and settings that were tried and added nothing on top of the close view: the movement of other heads, larger networks, other training settings.
- Changing the bar.

## Capabilities

### New Capabilities

None.

### Modified Capabilities
- `play-training`: adds that the verdict counts only games recorded after the network was designed, and that they are judged in fixed steps, with their results hidden in between.

## Impact

- `tools/neural/`: `see.js` (three more blocks of numbers), `judge.js` (answering together, old and new games), `network.js` (a file with several networks), `examples.js` (when a run was recorded), `train.js` (the report), and the guide.
- Tests: `tests/neural.test.js`.
- Every game file stays as it is.
