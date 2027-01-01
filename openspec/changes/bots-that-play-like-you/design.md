# Design

## Context

See proposal.md for why. The prototype is the local branch `prototype/network-bots` in `.claude/worktrees/network-bots`, with its measuring scripts in `.git/prototype-tools/`. Neither may be pushed.

Measured on 2026-12-31 in a scratch copy of the prototype with the network that passed the test and the camera zoom of 1.40.0. Each row is one minute of computing, about 16 to 21 minutes of play with 30 bots, so differences of a quarter are within luck.

| Level | Bots | Seconds per death | Median peak mass | Kills per worm | Deaths at the edge |
|---|---|---|---|---|---|
| Normal | network, checks 40% | 62 and 70 | 29,000 and 39,000 | 2.7 and 3.5 | 15 of 93, 16 of 105 |
| Normal | ordinary, same worlds | 24 and 23 | 1,800 and 2,200 | 0.7 and 0.6 | 12 of 915, 23 of 1,172 |
| Hard | network, checks 60% | 129 | 22,000 | 5.1 | 5 of 35 |
| Hard | ordinary, same worlds | 22 | 640 | 0.6 | 11 of 910 |
| Hard | ordinary, no network bots | 26 | 1,500 | 0.9 | 15 of 1,311 |
| Easy | network, never checks | 43 | 11,700 | 2.0 | 25 of 153 |
| Easy | ordinary, same worlds | 26 | 1,700 | 0.7 | 6 of 957 |

With 150 bots a tick took 4.5 ms on Hard without network bots and 6.5 to 7.5 ms with them; on Normal 3.2 and 5.3 ms. These were taken with 7 to 10 measurements running at once, so only the difference means something: about 2 ms. The finished build, measured alone on Hard with 3 seeds: 2.9 ms a tick without network bots and 4.0 ms with 30 of them on average, 3.7 and 5.4 ms at the 95th percentile, 10.4 ms for the slowest of 7,200 ticks.

## Goals / Non-Goals

**Goals:**
- The strength of the prototype, with the network exactly as it was judged.
- Every recording and every seeded world still replays to the last digit.
- It can't happen by accident that the network is published.

**Non-Goals:**
- Making these bots stronger, or tuning the network for play.
- Sharing code between `mind.js` and `tools/neural/`: a test keeps them equal (decision 6).

## Decisions

### 1. Two new files, handed to the engine
`mind.js` holds what a bot sees and how the network answers, with the engine's own maths. `mind-data.js` holds the network and calls `mind.js` to load it. The engine gets both through a function of its own (`WormEngine.useMind(...)`) and keeps them inside, because the page tests replace the `WormEngine` object with a copy.

**Without a network the engine makes no network bots,** and every world plays out as in 1.40.0. That holds for `tools/balance.js`, `tools/coil.js` and most tests, which load only `engine.js`. `balance.js` gets a flag to load the network.

*Alternatives:* everything in `engine.js` would keep the engine's identity simple, but put 260 KB of base64 in the file people read most. Loading a `.json` file doesn't work from `file://`.

### 2. Which bots, and how many
When a bot spawns, it becomes a network bot if fewer than a fifth (rounded) of the bots the world should have are network bots. "Should have" is `botTarget()`, so the extra bots of Survival count too. Starting giants never are. On Easy the share is 0.

No random number is drawn for this, so Easy worlds play out exactly as before. Normal and Hard worlds differ from 1.40.0 only because these bots steer differently.

In a world saved by an earlier release there are none at first; replacements fill the share as bots die.

### 3. How they decide
As in the prototype: ten times a second the network gives a heading and a chance of a boost. These replace the bot's own goals. `noticeCoil` and `evadeCutters` can still overrule the goal in bots that know those tactics (all on Hard; on Normal about 30% evade and none escape coils, as for other bots), and `steer` still rejects blocked headings. They use skill 1 and no hunting, grudges, coiling or shadowing. The network was trained on ten moments a second, so Hard's faster planning doesn't apply; Hard's longer and closer looking does.

One heading is made from the network's chances by taking the likelier side, then averaging it with going straight. The average over all turns would steer between "hard left" and "hard right", into whatever is in the way.

Turning has a small cost in the choice of a heading, as for every bot, so they turn up to about 0.3 rad less than the network asks, and not at all for the slightest turns. The prototype did the same, and it is part of the strength that was chosen. Something to try if they feel stiff in the playtest.

### 4. Room to turn round
`roomAhead` rejects a heading if the bot couldn't make a U-turn 0.3 s later. In a trial with dead ends, 178 of 192 bots got out with it, and 9 of 192 without. Always on, it made them nearly impossible to kill. So each bot checks only in some seconds: 40% on Normal, 60% on Hard. Which seconds follows from the bot's id and the world's time, so nothing random is drawn.

These shares are the owner's choice, but provisional until the playtest: the owner hadn't yet judged this strength in play.

### 5. The edge
In the prototype 13 to 15% of their deaths were at the edge, against about 1% for ordinary bots, which looked clumsy rather than human. The first suspicion, boosting, was wrong: none of those that died there were boosting. There were two causes:
- **Turning back through the edge.** `steer` judges headings along straight lines. A bot gliding along the edge that wanted to turn back found the way back clear, and went through the edge on the way there. Network bots now also reject a heading if the turn itself would carry them into the edge. That halved these deaths.
- **Squeezed between the edge and a body,** mostly another network bot's. Every heading was blocked, all were equally bad, and the bot kept drifting outward. Now the heading that leads less far out wins, so it runs along the edge.

Ordinary bots keep away from the edge by their goals, so they rarely get there, and they stay as they are.

After the fix, over about 60 to 80 minutes of play per level with 30 bots:

| Level | Deaths | Seconds per death | At the edge | Ordinary bots |
|---|---|---|---|---|
| Normal | 371 | 59 | 1.3% | 23 s, 1.2% |
| Hard | 174 | 145 | 1.1% | 22 s, 0.8% |

So the strength is still that of the prototype, and the shares in decision 4 stay.

### 6. What they see
The window of a player with this worm on a 1440×900 screen, with the zoom of 1.40.0. The training games come from before and after that zoom change; below 50,000 mass the two are the same, and on Hard both gave the same strength (129 and 130 s per death).

`mind.js` repeats `see.js` and part of `network.js`, because `tools/` never ships. A test compares both on many worms and moments: the numbers going in must be identical, the answers equal to within rounding. `see.js` and `network.js` aren't changed, so the fair test and the prepared examples stay valid.

### 7. The engine's identity covers the network
`engineId()` is a hash of `engine.js` alone. With the network in other files, a recording could be replayed with the wrong one and be reported as different, or worse, be trusted. So:
- With a network loaded, the hash also covers the source of `mind.js` and the network's numbers. It is worked out again when a network is loaded, not kept from before.
- Without one, it is what it is today.
- `replay.js` also knows the engine without its network, which is what a page plays if the network can't be loaded.
- `replay.js` loads all three files from the same place: the working copy, or one commit. It looks through commits that changed any of the three. Commits without `mind.js` load the engine alone, so old recordings keep their identity.

The format of recordings doesn't change.

### 8. Saves
A network bot is saved with `mimic: true` in its bot state; other bots have no such field. The check on loading accepts only `true` or nothing. Older releases ignore it and treat the bot as an ordinary one, so going back is safe. If a save has such bots but no network is loaded, they think like ordinary bots.

### 9. How players recognize them
- **Nerve:** a fine line along the middle of the body with short branches that end in cells. Behind the eyes it ends in a small implant, with thin threads fanning out into the head. Signals of light start in the threads and run to the tail. Its colour is a lighter shade of the skin's accent, or a darker one on pale skins, so it looks like part of the skin. In Low graphics the signals are left out.
- **Minimap:** a small yellow dot, under the player's red-orange dot. This is a deliberate exception to "no per-worm markers": the dots say what kind of bot it is, not how big.
- **Show bot names off** hides their names like all others. The nerve and the dots stay.
- The eye view has no names, and it draws bodies its own way, in 3D, so it shows no nerve. Its minimap has the dots.

The first version had an icon before the name. After playing it, the owner wanted only the name over the head, and something on the worm itself (2027-01-01). Tried in screenshots:
- *A glow around the body or the head:* looks like body where there is none, which is why no skin has one (#190).
- *A yellow edge instead of the dark one:* hardly visible.
- *A bright yellow nerve on every skin:* easy to spot, but the owner wanted it subtler and part of the skin.
- *An etched dark nerve:* disappears on dark skins. *One in the skin's lightest colour with a dark edge:* less subtle.
- *A plain yellow line:* looks like the Toxic skin. *Ribs:* look like a fishbone.

### 10. Publishing the network
`node tools/neural/ship.js` writes `networks/network.json` to `mind-data.js`. Training never does. The network to ship is the one from 2026-12-31 12:12, with its report in `networks/report-verdict-1.txt`; training again overwrites `network.json`, so a copy is kept first.

**Pushing is already publishing.** The repository is public, and a commit stays reachable after its branch is squashed or deleted. So the usual order changes for this one: build and test with `mind-data.js` uncommitted and nothing pushed, the owner plays it from disk, and only after their explicit OK is it committed and pushed. `mind-data.js` stays in `.git/info/exclude` until then, which keeps `git add` from picking it up.

This takes precedence over the usual habit of merging after the AI review without waiting for a playtest.

### 11. What the playtest said
After a few sessions (2027-01-01) the owner found the bots "pretty good" and a good start, and the dots on the minimap clear. No change to their strength was asked for. Their attacks could be more like the owner's: that is for a later change. The icon became the nerve (decision 9). The check on a real phone was skipped for the release, so how smoothly 150 bots run there isn't measured.

## Risks / Trade-offs

- **[The published network says something about how the owner plays]** → The owner agreed. Nothing is pushed before their OK. It holds no names, dates or games.
- **[They are too strong, above all on Normal]** → The playtest decides. The shares in decision 4 are the knob.
- **[They look twitchy or clumsy, for example by boosting so much]** → A question of its own in the playtest. A gentler turn (0.4 of what the network says) is calmer, but such bots grew less.
- **[Large worlds get slower, by about 1 ms a tick at 150 bots]** → Within the budget on a computer. Checked on a real phone before the release.
- **[Ordinary bots do worse next to them]** → On Hard their median peak went from 1,500 to 640. Accepted as part of a stronger arena; the playtest shows whether it still feels alive.
- **[`mind.js` and `see.js` drift apart]** → The test in decision 6 fails.
- **[A playtest recording ends up in the training data]** → Its engine might never be in git, so it couldn't be replayed later. Recording stays off during the playtest. Opened from disk, the game has its own storage, so the owner's published game isn't touched.

## Migration Plan

1. Everything local, up to the owner's OK (tasks 1 to 6).
2. Commit with the network, push, pull request, review, merge as 1.41.0 (task 7).
3. Going back: the old code under a higher version. Saves stay valid. The network stays public in the history.
