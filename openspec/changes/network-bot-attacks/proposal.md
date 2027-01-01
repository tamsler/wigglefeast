# Proposal

## Why

The owner likes the network bots but misses three things in their attacks: they are too timid, they don't circle worms on purpose, and they give up too soon (tamsler/wigglefeast#264). Measured at the speeds of 1.42.0, in whole worlds and by the worm's mass, the difference is real on Hard:

| On Hard | Owner | Network bots today |
|---|---|---|
| Time spent boosting, by mass | 44 to 66% | 22 to 30% |
| Heading for another worm, per minute | 3.6 to 4.8 | 1.3 to 2.5 |
| Circling a clearly smaller worm, per minute | 0.3 to 0.5 | 0.03 to 0.15 |

The timid part has a clear cause. The network asks for a boost about 80% of the time, but a check made for the rule-based Hard bots refuses most of them: it wants the boosted path clear for about two seconds ahead.

## What Changes

- **They boost more readily on Hard.** A network bot needs its boosted path clear for about two thirds of a second instead of two seconds.
- **They go for worms.** A network bot picks a worm nearby, preferably ahead of it, and keeps trying to cut it off for up to about 3 seconds. Then it leaves it alone for about 2 seconds.
- **They circle small worms on purpose.** A network bot long enough to do it circles a worm of at most half its mass and tightens the circle, for up to about 5 seconds.
- **Safety still comes first.** Dodging cut-offs and escaping circles override an attack. While it attacks, a network bot always makes sure it could still turn round.
- Easy has no network bots and doesn't change. Normal gets the same attacks; its network bots already boost as much as the owner.
- A minor release.

**The trade-off:** during an attack, rules steer and not the network. In the trials that was about 55% of the time on Hard and 40% on Normal. So these bots act more like the owner overall, but less of it comes from the network itself.

Out of scope:
- **Training the network again.** It has no target and no memory, so more training can't teach it to stay on a worm.
- **Ordinary bots.** Their rules stay as they are.
- **Going after the player in particular.** The player is picked by the same rule as any other worm, and grudges stay off.

## Capabilities

### New Capabilities

None.

### Modified Capabilities
- `network-bots`: they go for worms and circle small ones, boost more readily, and are always careful while attacking.
- `bots`: the long check before a boost no longer applies to network bots.

## Impact

- `engine.js`: one new step in `mimicThink`, the boost check in `steer`, and a few `MIMIC_...` numbers in `CFG`.
- Tests in `tests/mind.test.js`. `README.md`, `tools/neural/README.md` and `tools/neural/learn/README.md` say that network bots don't hunt, and need an update.
- Worlds on Normal and Hard play out differently from the same seed. Saves keep loading, and older recordings replay with their own engine.
