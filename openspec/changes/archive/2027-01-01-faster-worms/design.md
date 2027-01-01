# Design

## Context

See proposal.md for why. The speed is one number in `CFG` (`BASE_SPEED`, 230). Moving, reachable paths and cut-off points all use it. The turn rate is a formula of the worm's radius (`turnRateFor`). How far bots look ahead (`L`) depends on skill, level, boosting and size, but not on speed. A world keeps its level for as long as it exists: choosing another level starts a new world.

The owner played a local copy (branch `prototype/speed`, never pushed) with today's speed, 15% faster and 25% faster, with turning in step and the boost at 2.1 times. They first chose 25% for every level, then a speed for each level.

Bot-only trials: 30 bots, 5 minutes per world, 10 worlds per row, the same seeds for both rows of a level. The numbers are the seconds a bot lives.

| | Ordinary bots | Network bots |
|---|---|---|
| Normal, 1.41.0 | 24 | 64 |
| Normal, 15% faster, turning and look-ahead in step | 21 | 60 |
| *1.41.0 divided by 1.15* | *21* | *56* |
| Hard, 1.41.0 | 23 | 156 |
| Hard, 25% faster, turning and look-ahead in step | 20 | 135 |
| *1.41.0 divided by 1.25* | *18* | *125* |

The rows in italics are what to expect if the same things simply happen sooner. Bots survive at least that well, so for the distance they travel they are about as good as today. Without quicker turning (5 worlds at 25% faster), ordinary bots lived only 15 seconds on Normal and 16 on Hard.

Measured again with the finished code, on the same seeds: ordinary bots live 21 seconds on Normal and 20 on Hard, network bots 59 and 136, with 1% of deaths at the edge. With 150 bots on Hard, a tick takes about 2% longer than in 1.41.0 (mean of 6 worlds).

## Goals / Non-Goals

**Goals:**
- The speeds the owner chose, with turns as tight as today.
- Bots that survive about as well as today for the distance they travel.
- Easy exactly as it is.

**Non-Goals:**
- Keeping today's seconds per death on Normal and Hard. That would take bots that are safer than today's.
- Tuning each tactic for the new speeds.

## Decisions

### 1. One pace per level
Each level in `DIFFICULTY` gets a `pace`: 1, 1.15 and 1.25. Speed and turn rate are both multiplied by it wherever they are used: moving, reachable paths, predicted heads and cut-off points. `BASE_SPEED` stays 230. The radius of a turn is speed divided by turn rate, so it stays the same. The page has turn rates of its own for the arrow keys and for steering in the eye view (`applyInput` in `main.js`), slower than a small worm can turn. They are multiplied by the pace too: without that, those turns would be up to 25% wider on Hard. On Easy everything is multiplied by 1, which changes no digit, so Easy worlds stay identical.

*Alternative:* run the world's clock faster. Rejected, because power-ups, food and timers would speed up too.

### 2. The world sets its pace once
A world takes the pace from its level when it is created or loaded, and keeps it. It isn't saved. The tools change a world's level for a moment so that a bot thinks as on another level (`tools/balance.js`, `tools/neural/examples.js`). If the pace were read from the level each time, those bots would plan with the wrong speed.

### 3. Look ahead by time
The look-ahead is multiplied by the pace. The part added for the worm's own size (`r * 3`) stays. In the trials, the changes together cost about 0.1 to 0.2 ms per tick with 30 bots.

How far bots see food, prey and heads stays as it is. Those distances describe what a bot can see, and the trials give no reason to change them.

### 4. Boost stays 2.1 times
The owner likes that boosting gets faster too. If boosted deaths feel too sudden on Hard, a boost no faster than today's (1.68 times there) is the first thing to try: with it, ordinary bots lived 21 seconds (5 worlds).

### 5. The network stays as it is
It learned from games at the old speed, but it only says where to head, and what it sees hardly depends on speed: its window trails the head by a sixth of a second, as the player's camera does. In the trials, network bots lived at least as long as expected, and their median peak mass didn't fall on either level.

Games recorded from this release on are played at their level's speed. Whoever trains the next network has to decide how to mix them with the slower games. That belongs to that change.

## Risks / Trade-offs

- **[The step from Easy to Normal gets bigger]** → Accepted: the owner wants Easy calm and the harder levels faster. The README says that speed rises with the level.
- **[Deaths feel too sudden on Hard]** → The owner chose this speed after playing it. Decision 4 names the first thing to change.
- **[Too fast to steer on a phone]** → The owner played the finished version on their phone on 2027-01-01: it "plays well", and they asked for the release. They raised no concern about the step from Easy to Normal.
- **[A fast worm outruns the food it pulls in]** → Checked: on Hard, boosting with the speed power-up, a worm moves about 755 units a second, while pulled food starts at 700. It still eats everything ahead of it and to its sides. Only food already behind it is left a little sooner than on Easy. Nothing was changed.
- **[Large worlds run slower]** → Bots check farther ahead. Measured with 150 bots: about 2%.
- **[Old and new scores aren't comparable on Normal and Hard]** → Accepted. Nothing is reset.

## Migration Plan

Release 1.42.0. To go back, set every pace to 1 under a higher version. Saves load either way, because the speed comes from the level and not from the save.
