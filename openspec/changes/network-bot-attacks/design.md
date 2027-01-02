# Design

## Context

See proposal.md for the cause. `mimicThink` takes the network's heading and boost, then the defensive tactics, then `steer` picks a safe heading. The network sees one moment at a time.

**How it was measured.** The owner's figures come from the 21 games recorded before the fair test's cutoff, so the newer games stay untouched for testing a network. Those games ran at the old speed, so all rates are per second of today's Easy speed. Bots: 5-minute worlds with 30 bots on Hard.

| | Owner | Today | All three changes |
|---|---|---|---|
| Boosting, under 5,000 / to 50,000 / above | 44 / 66 / 60% | 24 / 30 / 24% | 60 / 69 / 66% |
| Cuts per minute | 5.2 / 2.5 / 1.6 | 3.6 / 1.5 / 0.9 | 6.2 / 3.3 / 1.6 |
| Heading for a worm, per minute | 4.5 / 3.6 / 4.8 | 2.0 / 1.3 / 1.7 | 4.4 / 3.0 / 3.2 |
| Circling smaller worms, per minute | 0.53 / 0.33 / 0.43 | 0.15 / 0.10 / 0.06 | 0.44 / 0.34 / 0.16 |
| A network bot survives | | 133 s | 131 s |
| An ordinary bot survives | | 19.7 s | 19.5 s |

These bot columns are six worlds that weren't used to choose the rules. The owner's circling figures rest on few events (about an hour of play on Hard). On Normal, network bots lived 82 s instead of 62 s and ordinary bots about the same.

## Goals / Non-Goals

**Goals:** network bots on Hard boost, cut, chase and circle about as often as the owner, and nobody lives much shorter.

**Non-Goals:** copying how the owner aims a cut; winning more fights than today.

## Decisions

**1. One attack step between the network and the defence.** It runs after `gatherHeads` and before `noticeCoil` and `evadeCutters`, so defence overrides it. Turning on the ordinary hunting steps instead was tried earlier and got the bots killed.

**2. Go for a worm.** From the nearby heads, pick the best by distance, counting worms behind it less; skip shielded worms, worms under 1% of its mass and worms over four times its mass. Aim at the existing `cutPoint`. Boost when still at a distance, or when a boosted cut would pass clear of the other head. A cut that only adds a boost when the network already heads for a cut changed almost nothing, and neither did holding on only to worms the network happened to head for: both situations are rare.

**3. Circle.** Reuse `coilPrey`, which ordinary Hard bots use, for worms up to half its mass when its body is long enough. Don't start with another big worm close by. Then rest before the next circle.

**4. Boost check by time.** In `steer`, network bots check the boosted path for 0.8 s divided by the pace, plus two body radii. 0.5, 0.8 and 1.2 s gave the same boosting. Alone, this cut survival from 136 s to about 82 s. Together with attacking carefully it is back at today's level, so the two ship together.

**5. Always careful while attacking.** The turn-round check runs in every second of an attack, not only in careful ones.

**6. Gentler on Normal.** The attack uses the nearby heads that the defensive tactics gather. On Normal about 40% of the network bots know none of those tactics, so they see no heads and don't attack. The trials ran that way, and it keeps a step between the levels.

**7. Own state, not saved.** The target, its end and the rest time are not saved, like other tactic state: after loading a bot picks again. `ai.prey` stays empty, because ordinary bots flank a worm that another bot has as its prey and would start to react to network bots. No random number is drawn.

## Risks / Trade-offs

- **The attacks feel like rules, not like the owner.** Numbers matched before while the owner still missed something. → The owner plays a local build with a switch for each of the three changes before the numbers are final. A change that doesn't feel right is dropped.
- **The player dies to them more often.** Trials can't show this. → Part of the same playtest, on Normal and Hard.
- **Shorter attacks.** The trials used 4 s and, for circles, 6 s, divided by the pace: 3.2 s and 4.8 s on Hard.
- **150 bots.** Measured with the built engine in six worlds of one minute each: 7.8 ms per step instead of 7.5 (about 5% more), network bots live 158 s instead of 150, ordinary bots 22.5 instead of 23.1. The sooner deaths in a first trial with two worlds were chance.
- **Balance numbers move.** → `tools/balance.js` on all levels; Easy must stay identical to the release before.

**Built engine, eight more unused worlds on Hard:** network bots live 153 s (142 before), ordinary bots 19.3 s (20.5), boosting 63 / 69 / 65%, cuts per minute 6.5 / 3.5 / 1.7, circling 0.46 / 0.38 / 0.26.

**`tools/balance.js --network on`, all levels, four runs of six minutes with the same seeds as 1.43.0:** Easy is identical. The stand-in players died 214 times on Normal (219 in 1.43.0) and 209 times on Hard (196), within chance. Time per step is the same.

**Found in review, left as it is:** a bot on Hard can pick a worm beyond the distance at which it drops one, and then rests for nothing (about 30% of the chases started). The owner approved the feel with this behaviour and the fix makes the bots attack more often, so it is a change of its own (#270).

**The two rests are separate.** A circle can follow a chase at once and the other way round, also on the same worm.

## Migration Plan

Merge publishes it. To go back, release the previous behaviour as a higher version.

## Open Questions

None. The owner played a local copy with a switch for each change (2027-01-01): the attacks feel right, all three stay, with the numbers as built.
