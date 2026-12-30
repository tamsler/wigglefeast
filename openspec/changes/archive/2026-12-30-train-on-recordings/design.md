# Design

## Context

See proposal.md for why. `replay()` in `recorder.js` calls a hook before every step with the world and the player's input, and `engines()` in `tools/neural/replay.js` finds the engine a recording was made with. `botThink` is exported by the engine.

A throwaway prototype was run on two real games (2:25 and 5:08, Classic, Hard, 150 bots, mouse, top view), each network tested on the game it wasn't trained on:

| Trained on | Sharp turns in the other game | Right side, network | Right side, Hard bot | Loss, network | Loss, frequencies |
|---|---|---|---|---|---|
| game 2 (5:08) | 419 | 65–70% | 56% | 2.38–2.42 | 2.66 |
| game 1 (2:25) | 938 | 51–57% | 63% | 2.36–2.41 | 2.60 |

This is for the heading 0.5 s ahead, with three random starts and 6 passes over the data. A coin flip gets 50%. Two games can't carry a conclusion, but they show what to measure:

- The loss improved in both cases, even where the side of the turns was close to a coin flip. So a better loss alone proves little.
- With 25 passes, a network that learned the steering at the instant did worse on the unseen game than plain frequencies. How long to train matters.
- The Hard bot is a modest comparison, not a strong one.

## Goals / Non-Goals

**Goals:**
- One command from recordings to a network and an honest answer to "does it predict this player?"
- Code for what a player sees that the bots can share later.

**Non-Goals:**
- The best possible network. The simplest one that answers the question comes first.
- Speed in the game. That belongs to the issue about bots.

## Decisions

### 1. Learn the heading half a second ahead
The answer to learn is how far the player's heading has turned 0.5 s later, in 15 classes, finer around straight, plus whether they are boosting now. The prototype showed why not the steering at the instant: a worm finishes most turns quickly, so the instant says "straight" 69–79% of the time, even within a manoeuvre.

The last 0.5 s of a recording has no answer and is left out.

*Alternatives:* 0.3 s and 1 s also worked in the prototype. 1 s has more to learn, but is a long time for a worm to follow one plan. The value is one constant.

### 2. What the network sees
For each of 32 directions around the head, relative to the heading, and only inside the window as recorded (its size and the zoom, with the page's camera, which trails the head a little):
- distance to the nearest body or the wall
- food, counting more the nearer it is
- the nearest head bigger than the player's, and the nearest smaller one
- the way the nearest head there faces, as sine and cosine, so that a head crossing to the left differs from one crossing to the right

Plus own mass, shield, speed power-up and distance to the wall. That is 196 numbers.

- **Not included: the player's current steering, turning and boosting.** A network that sees them learns "go on as before". That scores well in a test and is useless in a bot.
- This lives in `see.js`, takes a world, a worm and the part of the world the window shows, has no access to the DOM, and uses the engine's `Exact` math. Bots can use the same code later, with the window of a typical player.
- Each example is also used mirrored, left for right, which doubles the data. The sine changes its sign.

### 3. The network
Two hidden layers (48 and 32), trained with Adam, in plain JavaScript with its own seeded random numbers. The prototype trained in seconds, so no library is needed. Every example counts the same: counting sharp turns more would distort the probabilities the loss is judged on, and the sharp turns are judged separately.

`Math.exp` and the like can differ in the last digit between versions of Node, so "repeatable" is promised for one version of Node only. The game will later only *run* a network, with `Exact`.

### 4. Judging it
Runs are split into five groups. Each group is predicted by a network trained on the other four, so every run is tested once and none is tested by a network that saw it. How long to train is chosen by holding back a quarter of the training runs, never by looking at the tested ones. For every test, three networks with different random starts are trained and their scores averaged. That dampens the luck of the start but doesn't remove it: on the three real games, the lower end of the range for sharp turns still moved by more than a point from seed to seed. A result close to the bar is therefore no clear result, whichever side it falls on. The final network is then trained on all runs.

The bar is fixed here, before there are results. The range is the 90% range from resampling whole runs:

| | Go on | Stop |
|---|---|---|
| Heading: how much lower the loss is than that of the frequencies | whole range above 2% | whole range below 2% |
| Sharp turns (more than 0.55 rad in 0.5 s): how many points more often the right side than a Hard bot | whole range above 5, and 10 or more on average | whole range below 5 |

*Go on* needs both rows. *Stop* needs either one. Everything else, and anything under 10 runs or 60 minutes, is *record more*: a wide range is a reason to collect more, never to stop.

- **Frequencies:** how often the player makes each kind of turn, either overall or for worms of that size, whichever predicts the unseen runs better. Without the size, a network could pass by learning only that big worms turn slowly.
- **Right side:** the network and the bot are scored by the same rule. An answer within 0.05 rad of straight ahead counts as half right.

 Boosting is reported but doesn't decide: the player boosted 61% and 94% of the time in the two games, so "always boost" is hard to beat and not interesting.

The report also trains on a quarter and on half of the runs. If the result still improves from half to all, more recordings are worth it.

### 5. The Hard bot in the player's place
At each example the tool gives the player a bot's brain, calls `botThink`, notes the heading and boost it chose, and puts everything back, including the world's random numbers. The checkpoints prove that nothing leaked.

- **Always Hard,** whatever the recording was played on: `botThink` reads the difficulty from the world, so the tool sets it to Hard for the call and restores it.
- **Always the same bot:** the middle of Hard's range for skill and aggression. Hard bots know every tactic. Its memory starts empty with each recording and carries on from example to example.

Its choice is where it wants to go now, which is compared only on the side of sharp turns, not on the exact angle.

### 6. Speed
Replaying is the slow part: with 150 bots, about 135 s of processor time for the 7.5 minutes of the two games, examples included. Each recording is replayed in its own worker, at most one per two processor cores, and its examples are kept in `networks/examples/` under a name made of the run, the part, the engine and a fingerprint of the code that builds them. Only new recordings are replayed the next time.

## Risks / Trade-offs

- **[One player's few hours may not be enough]** → The report shows whether more data still helps, and "record more" is a normal answer.
- **[Predicting a player well doesn't make a good bot]** → This change only answers the first question. The bots get their own issue and a playtest.
- **[Different settings mix styles]** → The report also lists results by mode, difficulty and size of the worm, for information.
- **[The bar could be adjusted until it passes]** → It is written here and in the guide, and changing it takes a pull request.
- **[A network file could reveal how someone plays]** → It stays in an ignored folder. Whether to publish one is decided in the issue about bots.
