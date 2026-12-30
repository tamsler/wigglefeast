# Bots that play like you

The goal: record your own games, train a small neural network on them, and let some of the bots steer the way you do.

| Step | Status |
|---|---|
| 1. Record your games | **Works** (#242) |
| 2. Check the recordings | **Works** (#242) |
| 3. Train a network on them | **Works** (#244) |
| 4. Bots that use the network | Planned |
| 5. Self-play: let the network improve by playing | Idea, optional |

This guide covers all five. What is marked as planned describes the intention and may change.

## 1. Record your games

1. Open **Settings** in the game and set **Record my games** to **On**.
2. Play. Recording starts with your next run and stays on until you switch it off.
3. Now and then, open **Settings** and press **Export recordings**. You get a file such as `wigglefeast-recordings-2026-12-30.json.gz`.
4. Put it in a folder named `recordings/` at the top of this repository. Git ignores that folder.

Good to know:

- **Play as you normally do.** The network can only learn what it sees you do, including how you get out of trouble. A mix of small and big worms, quiet and crowded moments helps more than many short runs that all end early.
- **Space:** your input takes about 4.5 MB per hour on a 60 Hz screen, and twice that at 120 Hz. Each run also stores the world it started in: about 0.16 MB with 30 bots and 0.9 MB with 150, so many short runs take more space than a few long ones. With 30 bots and a new run every minute, that is about 14 MB per hour. At 200 MB recording stops; nothing is deleted to make room. Export, then press **Delete recordings**.
- **An export always contains everything still stored,** so two exports without deleting in between overlap. Use the newest one.
- **Each browser has its own recordings.** The installed app, another browser and your phone each need their own export.
- With recording on, the world is reloaded from a snapshot when a run starts or resumes, as when you reopen the game. Bots then forget what they were doing and remembering, such as a hunt or a grudge, and start afresh.

### What a recording holds

A recording doesn't store what happened, only what is needed to let it happen again:

- the world when the run started, the random seed, and the record of how you escape cut-offs (which Hard bots use)
- your input at every step: heading, boost, and the exact time step
- how you saw it: zoom, window size, top or eye view, and mouse, keys or touch
- a checkpoint every 5 seconds: a hash of every worm's exact position, heading and mass
- which version of the engine it was made with, the date, and how the run ended

A run you left and resumed later is stored in parts with the same run id. If the game was closed without warning, the next part can start a few seconds before the previous one ends.

### Privacy

Recordings stay in your browser until you export them. The name you type is left out (it becomes "You", unless it is also one of the bots' names). Still, a file shows when and how you play, so think before you share one, and don't commit one: everything on `main` is public.

## 2. Check the recordings

```sh
node tools/neural/replay.js recordings/*
```

This plays every recording back in Node, without a browser, and compares it with the checkpoints:

```
recordings/wigglefeast-recordings-2026-12-30.json.gz: 2 recordings
  1. 2026-12-30 18:14  run x1l58rryuimyagga20 part 1  classic, hard, 30 bots  0:22  died  matches at all 5 checkpoints
  2. 2026-12-30 18:15  run mszreywjflemyaggs7r part 1  classic, hard, 30 bots  0:05  died  matches at all 2 checkpoints
```

- **matches**: Node saw exactly the game you played, so it can be used for training.
- **DIFFERS**: don't train on it. It's a bug worth reporting.
- **NOT CHECKED**: the engine that made it isn't in this copy of the repository. Run `git fetch --tags` and try again.

Any change to `engine.js` can change how worlds play out, so a recording only replays with the engine that made it. The tool finds that version in git by itself; old recordings stay usable.

## 3. Train a network

```sh
node tools/neural/train.js recordings/*
```

This replays your recordings, trains a small network on them, and tells you whether it can predict you. The network and the report go into `networks/`, which git ignores, like `recordings/`: they say how you play.

The first time takes a while, because every run is replayed: about two minutes for 18 minutes of play with 150 bots. The prepared examples are kept in `networks/examples/`, so after that only new recordings are replayed. Training itself takes seconds. Overlapping exports are fine: each recording is used once.

### Reading the report

From three real games:

```
Recordings: 3 used, 0 left out
Data: 3 runs, 17:48 of play, 10682 examples

On runs it has never seen:
  Heading in 0.5 s: loss 2.216, frequencies 2.456: 9.8% lower (range 8.5 to 11.8)
  Sharp turns: right side  68%, Hard bot  61%, of 2618: 6.8 points better (range 5.2 to 9.1)
  Boost: right 39%, always the usual answer 22%
...
Verdict: RECORD MORE (too little to judge yet: it takes at least 10 runs and 60 minutes)
```

- **Heading:** how well it predicts where you will be heading half a second later. The loss is lower when it gave a higher chance to what you really did. It is compared with simply knowing how often you make each kind of turn.
- **Sharp turns:** how often it picks the side you turned to, out of all turns of more than about 30 degrees within half a second. A coin flip gets 50%. The Hard bot is what today's bots would have done in your place.
- **Range:** the result if you had happened to play other runs: it holds 90% of the values when whole runs are drawn anew. With only a few runs it looks narrower than it should.
- **Boost:** for information; it doesn't count for the verdict.
- **By game, by mass, trained on fewer runs:** also for information. If the result still gets better from half of the runs to all of them, more recordings are worth it.

### The verdict

The bar was set before there were results:

| | Go on, if both | Stop, if either |
|---|---|---|
| Heading: how much lower the loss is | whole range above 2% | whole range below 2% |
| Sharp turns: points better than a Hard bot | whole range above 5, and 10 or more on average | whole range below 5 |

Anything else means **record more**, and so do fewer than 10 runs or less than 60 minutes. "Go on" means that building bots with it is worth trying, not that they will be good or fun.

### How it works

| File | |
|---|---|
| `see.js` | What a player sees, as 196 numbers: for 32 directions around the head, how near the next body or wall is, the food, and the nearest bigger and smaller heads and the way they face; plus the worm's own mass, shield, speed power-up and distance to the wall |
| `examples.js` | Replays recordings and takes ten examples per second |
| `network.js` | The network, 196 inputs, then 48, 32 and 16 numbers, and its training |
| `judge.js` | Tests it on unseen runs and gives the verdict |
| `train.js` | The command and the report |
| `pool.js`, `random.js` | Several processor cores at once, and repeatable random numbers |

Choices worth knowing:

- **Only what you could see.** Nothing outside your window counts. Bots must not get information a player doesn't have.
- **Not what you are doing.** The network isn't told your current steering, turning or boosting. It would learn to go on as before, which predicts well and plays badly.
- **As the camera shows it.** The game's camera trails the worm a little, so you see less of what lies ahead than of what lies behind. The examples follow the same camera.
- **Whole runs are held back.** Neighbouring moments are nearly identical, so holding back single moments would make a network that only memorises look good. The runs are split into five groups, and each group is predicted by a network that never saw it. The network that is saved has learned from all of them.
- **Three networks for every test,** with different random starts. Their scores are averaged, so that luck matters less. It still matters a little: a result close to the bar could fall on the other side with another start.
- **Every example is used twice,** once mirrored.
- **Eye view is left out for now.** There the target heading is always just beside the current one, and you see something else.
- **The same recordings give the same network,** with the same version of Node.

It is plain JavaScript, because training takes only seconds. Libraries we considered:

| Library | Verdict |
|---|---|
| TensorFlow.js | First choice if plain JavaScript gets too slow or too limited; only for training |
| Brain.js | Simple, but little control over how it trains |
| ml5.js | A friendly layer over TensorFlow.js for interactive sketches; adds little here |
| ONNX Runtime Web | Runs models trained elsewhere, for example with PyTorch; too much for a network this small |

None of them would ship with the game, which has no dependencies.

## 4. Bots that use the network (planned)

- Training writes the finished network to a small `.js` file that ships with the game, so it works offline and from disk. Your recordings don't ship, but everyone who plays meets bots that learned from you.
- A few bots use it. The network suggests a direction and a boost, in place of the bot's own goal. The checks that keep bots from running into bodies and walls stay in charge, because a network that copies you will also meet situations you never recorded.
- It runs in plain JavaScript with the engine's own maths (`Exact` in `engine.js`), so worlds still replay exactly.
- Before a release: `tools/balance.js` for survival and time per step, and a playtest. The question is whether they are fun to play against, not only whether they are good.

## 5. Self-play (idea)

A trained network can go on improving without you: let it play many simulated games, keep the variants that do better, and repeat, with earlier versions among the opponents. The engine runs without a browser and much faster than real time, and it plays out the same on every machine, so this is practical.

What to watch:

- **It drifts away from you.** The better it gets at winning, the less it plays like you. So this should be a separate network, a "champion", next to the one that plays like you.
- **It learns exactly what is rewarded.** Reward only survival, and it may learn to hide at the edge.
- **Stronger isn't always more fun.**

This is sometimes called recursive self-improvement, but that means a system that improves its own way of improving. Self-play is simpler, and enough here.
