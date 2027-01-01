# Proposal

## Why

The owner finds the normal speed too slow and holds boost about 60% of the time to make up for it (tamsler/wigglefeast#265). It is worst for big worms: the camera zooms out as they grow while their speed stays the same, so at 10,000 mass a worm crosses the screen about half as fast as a new one. After playing a local test copy with three speeds, the owner chose a speed for each level: Easy stays calm for new players, and the harder levels get faster.

## What Changes

- **Speed depends on the level.** It is the same for every worm in a world, the player and all bots, at every size:

  | Level | Speed | Units per second | Boosting |
  |---|---|---|---|
  | Easy | as today | 230 | 483 |
  | Normal | 15% faster | 264.5 | about 555 |
  | Hard | 25% faster | 287.5 | about 604 |

- **Turning gets quicker by the same share,** so turns stay exactly as tight as they are on every level.
- **Boost stays 2.1 times the normal speed,** so it gets faster with the level too. The owner likes that. It costs the same mass per second, so the same mass carries a worm farther.
- **Bots look farther ahead,** in step with the speed, so they get about as much warning as today.
- Release 1.42.0.

Out of scope:
- **A speed that depends on size.** Slowing down with size would make big worms look even slower.
- **A separate speed setting for players.** The level decides, so best scores, which are kept for each level, stay meaningful.
- **Training the network again.** It learned at the old speed and copes with the new ones (see design.md).
- **Better attacks for network bots** (#264). They come next, tuned to the new speeds.
- **Arena size, food, power-up times and boost cost.**

## Capabilities

### New Capabilities

None.

### Modified Capabilities
- `gameplay`: a new requirement for how fast worms move on each level and how tightly they turn. Until now no spec gave the normal speed.
- `bots`: a new requirement that bots look ahead by time, so their warning doesn't shrink when worms are faster.

## Impact

- **Code:** `engine.js` (speed, turning and look-ahead by level) and `sw.js` (version). The README's part on difficulty.
- **Easy doesn't change.** An Easy world plays out exactly as in 1.41.0.
- **Normal and Hard get quicker.** Bots die sooner as well: in trials, an ordinary bot lived about 21 seconds on Normal instead of 24, and 20 on Hard instead of 23.
- **Saved worlds** load and go on at their level's speed.
- **Recordings** from earlier releases still replay, because they use the engine they were made with.
- **Scores** on Normal and Hard may come faster, so new ones there aren't quite comparable with old ones. Best scores and achievements are kept.
- **Tests:** some scenes on Normal and Hard are built for the old speed and need new distances.
