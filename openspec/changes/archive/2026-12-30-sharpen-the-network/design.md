# Design

## Context

See proposal.md for why. All numbers below are from the 21 games recorded before 2026-12-30 22:00 UTC (63 minutes), each game tested by networks that weren't trained on it. "Lead" is how many points more often than a Hard bot the network picks the right side of a sharp turn.

| Inputs, three networks answering together | Lead | Heading, better than frequencies |
|---|---|---|
| as now (scored one by one: 8.8) | 9.2 | 11.6% |
| + how heads move and where they will be | 9.3 | 11.7% |
| + bodies close by | 11.0 | 13.2% |
| + food close by | 9.0 | 11.5% |
| + big pieces of food | 10.2 | 11.7% |
| **+ all three** | **12.2** | **13.5%** |
| + all three and half steps between the directions | 12.2 | 13.7% |
| everything | 12.3 | 14.3% |

Larger networks (128 and 64 numbers) helped the inputs as they are now, from 9.2 to 10.2, but added nothing on top of the close view: 96 and 48 got the same 12.2, and other sizes and training settings 11.2 to 12.2. Differences of less than about a point are within the luck of the random start.

## Goals / Non-Goals

**Goals:**
- The smallest change that brings the gain.
- A verdict that isn't flattered by having picked the best of many variants.

**Non-Goals:**
- Squeezing out the last tenth of a point.

## Decisions

### 1. The close view
Three more blocks of 32 numbers, one per direction, which makes 292 in all:
- **Bodies and the wall:** `1 / (1 + d / 5r)`, where `d` is the gap and `r` the worm's own radius. It is 1 when touching, and a half at five radii.
- **Food:** like the food there is, but falling off with the square of the distance.
- **Big pieces:** only food worth 5 or more, mostly the remains of dead worms.

The existing blocks stay: they show the rest of the window, which matters when nothing is close.

*Alternative:* the movement of other heads, which seemed the most promising before the experiments. It gained nothing measurable, so it isn't worth the extra numbers.

### 2. Three networks answer together
Their chances for each turn and for a boost are averaged, and the answer is taken from the average. The network file holds all three. A small network ran in 3 to 12 µs in an earlier test, so three are affordable for a few bots; the issue about bots will measure it.

### 3. Old games train, new games judge
`SINCE` in `judge.js`, next to the bar, is 2026-12-30 22:00 UTC. All games used for the experiments are older. Runs recorded later are split into five groups; each group is judged by networks trained on all older runs and the other four groups.

The date is the one in the recording, taken from the clock of the device that played it.

### 4. No peeking
The new runs are judged in fixed steps, oldest first. The first step is complete at 10 runs and 60 minutes, the next after another 10 runs and 60 minutes, and so on. The verdict uses every run up to the last complete step. Runs after it are only counted: `judge.js` doesn't compute a result for them and doesn't train on them for the verdict, so the verdict stays the same until the next step. This way nobody can stop recording at a lucky moment. The steps follow from the recordings alone, so the tool has nothing to remember.

A run can be resumed after a step is complete. The steps therefore go by the date of each recorded part: a part added later waits for the next step, where it is grouped with the rest of its run and doesn't count as another run. A part added to an old run after the date is neither old nor new, so it is only used for the networks that are saved. What can't be told from the files is a recording that was exported before it was finished; the guide says to finish runs first.

Before the first step, the report shows the older games instead, under the heading "Games used to design the network (doesn't count)".

Several steps still give luck several chances, but far fewer than looking after every game. The network must not be changed because of what a step shows; if it is, the date moves to that day.

### 5. The explanation
A section "How the network works" in the guide, for readers who know the game but not neural networks: what goes in, what the layers do, what comes out, how it learns, and what it can't know.

## Risks / Trade-offs

- **[The gain is partly luck of the pick]** → That is what the new games test. A lead between 9 and 12 would be no surprise.
- **[The new games may differ, for example in settings]** → The report lists results by mode and difficulty.
- **[A lead just above the bar may miss it at the first step]** → With 10 games the range is wide. The answer is then the next step, not a lower bar.
- **[Another hour of play]** → It is needed for a fair answer, and it also becomes training data.
