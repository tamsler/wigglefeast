# Bots that play like you

The goal: record your own games, train a small neural network on them, and let some of the bots steer the way you do.

| Step | Status |
|---|---|
| 1. Record your games | **Works** (#242) |
| 2. Check the recordings | **Works** (#242) |
| 3. Train a network on them | **Works** (#244) |
| 4. Bots that use the network | **Works** (#260) |
| 5. Self-play: let the network improve by playing | Idea, optional |

This guide covers all five. New to neural networks? [How a neural network plays this game](learn/README.md) explains them from the start, with pictures and a small one to run yourself.

## 1. Record your games

1. Open **Settings** in the game, press **Advanced** at the bottom and set **Record my games** to **On**.
2. Play. Recording starts with your next run and stays on until you switch it off.
3. Now and then, open **Settings** and **Advanced** again and press **Export recordings**. You get a file such as `wigglefeast-recordings-2026-12-30.json.gz`.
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

This replays your recordings, trains three small networks that answer together, and tells you whether they can predict you. The networks and the report go into `networks/`, which git ignores, like `recordings/`: they say how you play.

The first time takes a while, because every run is replayed: about four minutes for an hour of play with 150 bots. The prepared examples are kept in `networks/examples/`, so after that only new recordings are replayed. Training itself takes about a minute for an hour of play. Overlapping exports are fine: each recording is used once.

### Reading the report

From the 21 real games the network was designed with:

```
Recordings: 21 used, 0 left out
Data: 21 runs, 62:52 of play, 37726 examples

New runs, recorded since 2026-12-30 22:00 UTC: only these count for the verdict
  waiting for the first verdict: 0 runs, 0:00 of play; still missing: 10 runs, 60:00

Runs used to design the network (doesn't count), each unseen by the networks that answer:
  Heading in 0.5 s: loss 2.129, frequencies 2.449: 13.1% lower (range 11.7 to 14.4)
  Sharp turns: right side  74%, Hard bot  63%, of 10657: 11.9 points better (range 10.3 to 13.7)
  Boost: right 62%, always the usual answer 60%
...
Verdict: RECORD MORE (too little to judge yet: it takes at least 10 new runs and 60 minutes of new play)
```

- **Heading:** how well it predicts where you will be heading half a second later. The loss is lower when it gave a higher chance to what you really did. It is compared with simply knowing how often you make each kind of turn.
- **Sharp turns:** how often it picks the side you turned to, out of all turns of more than about 30 degrees within half a second. A coin flip gets 50%. The Hard bot is what today's bots would have done in your place.
- **Range:** the result if you had happened to play other runs: it holds 90% of the values when whole runs are drawn anew. With only a few runs it looks narrower than it should.
- **Boost:** for information; it doesn't count for the verdict.
- **By game, by mass, trained on fewer runs:** also for information. If the result still gets better from half of the runs to all of them, more recordings are worth it.

### Only new games count

What the network sees was chosen by trying variants on 21 games, and the best one was kept. Its result on those same games is therefore flattering, and can't be the test.

- **Games started before 2026-12-30 22:00 UTC** are used for training only. The date is `SINCE` in `judge.js`.
- **Newer games decide the verdict,** in fixed steps, oldest first. The first verdict comes when there are 10 new runs with 60 minutes of play, and the next one after another 10 runs and 60 minutes. Each new run is judged by networks that learned from the old runs and the other new ones, never from that run itself.
- **In between, the report only counts them.** It doesn't show how the network does on them, so that nobody can stop recording at a lucky moment. Until the first verdict, it shows the results on the old games instead, marked as not counting.
- **Give the command all your recordings each time.** The steps are worked out from the files alone, so a missing file changes them, and so does a recording that can't be used this time but could before, or the other way round.
- **Finish a run before you export.** If you resume a run after a verdict, the new part waits for the next one. But a recording that was exported halfway and again when it was longer replaces the shorter one, even in a verdict that was already given.
- **If you change the network because of what a verdict shows,** move the date to that day. From then on, those games are no longer a fair test.

### The verdict

The bar was set before there were results:

| | Go on, if both | Stop, if either |
|---|---|---|
| Heading: how much lower the loss is | whole range above 2% | whole range below 2% |
| Sharp turns: points better than a Hard bot | whole range above 5, and 10 or more on average | whole range below 5 |

Anything else means **record more**, and so do fewer than 10 new runs or less than 60 minutes of new play. "Go on" means that building bots with it is worth trying, not that they will be good or fun.

The first verdict came on 2026-12-31, from 23 new runs: **go on**. The heading loss was 14.1% lower, and sharp turns were 12.0 points better than a Hard bot. The network in version 1.41.0 was then trained in the same way on all runs, those included.

### How the network works

Ten times per second of play, the network answers one question: *given what is around you, where will you be heading half a second from now, and are you boosting?*

1. **What goes in: 292 numbers.** Imagine 32 spokes around the worm's head. For each spoke there are nine numbers:
   - how near the next body or wall is, once for the whole window and once in fine steps for what is close by
   - how much food there is: all of it, what is close by, and the big pieces
   - how near the next head of a bigger worm is, and of a smaller one, and which way the nearest head faces (two numbers)

   Four more describe the worm itself: its mass, whether it has a shield or a speed power-up, and how near the wall is.
2. **What happens inside.** The numbers go through two layers, of 48 and 32 "neurons". A neuron multiplies each of its inputs by a **weight**, adds everything up, and passes the sum on if it is above zero. A weight says how much an input matters, and in which direction. Nobody decides what a neuron stands for; that comes out of the training.
3. **What comes out: 16 numbers.** Fifteen are the chances of fifteen turns, from hard left through straight ahead to hard right. The last is the chance that you boost.

All its knowledge is in 16,160 numbers: the weights, and one amount for each neuron that is always added. At first the weights are random, and so are its answers. **Training** goes through your games again and again, in random order: the network answers, the answer is compared with what you really did, and every number is moved a tiny bit in the direction that would have made the answer better. After several passes over tens of thousands of moments, the weights hold your habits. There is no rule such as "avoid walls" anywhere; if it avoids them, it is because you do.

With too many passes, a network starts to learn single moments by heart instead of habits. So some of the training games are held back to find out when to stop.

**Three networks answer together.** They start from different random weights and so make different mistakes. Averaging their chances cancels some of them out.

What it can't know: your plans, what you remember from outside the window, and how things moved a moment ago. It sees one moment at a time. Some of your turns can't be predicted from that, so it will never be right every time.

### The code

| File | |
|---|---|
| `see.js` | What a player sees, as 292 numbers |
| `examples.js` | Replays recordings and takes ten examples per second |
| `network.js` | The network, its training, and how several of them answer together |
| `judge.js` | Sorts old and new runs, tests on unseen ones and gives the verdict |
| `train.js` | The command and the report |
| `ship.js` | Puts a trained network into the game |
| [`mind.js`](../../mind.js) | The same seeing and answering in the game, for the bots. A test checks that both agree |
| [`learn/`](learn/README.md) | An introduction to neural networks, with a small one to run |
| `pool.js`, `random.js` | Several processor cores at once, and repeatable random numbers |

Choices worth knowing:

- **Only what you could see.** Nothing outside your window counts. Bots must not get information a player doesn't have.
- **Not what you are doing.** The network isn't told your current steering, turning or boosting. It would learn to go on as before, which predicts well and plays badly.
- **As the camera shows it.** The game's camera trails the worm a little, so you see less of what lies ahead than of what lies behind. The examples follow the same camera.
- **Whole runs are held back.** Neighbouring moments are nearly identical, so holding back single moments would make a network that only memorises look good. The runs are split into five groups, and each group is predicted by networks that never saw it. The networks that are saved have learned from all of them.
- **Luck still matters a little.** The random start changes the result slightly, even with three networks, so a result close to the bar could fall on the other side with another start.
- **Tried and left out:** how other heads move and where they will be, more directions, larger networks and other training settings. On top of the close view, none of them made a difference larger than luck.
- **Every example is used twice,** once mirrored.
- **Eye view is left out for now.** There the target heading is always just beside the current one, and you see something else.
- **The same recordings give the same network,** with the same version of Node.

It is plain JavaScript, because training takes only about a minute. Libraries we considered:

| Library | Verdict |
|---|---|
| TensorFlow.js | First choice if plain JavaScript gets too slow or too limited; only for training |
| Brain.js | Simple, but little control over how it trains |
| ml5.js | A friendly layer over TensorFlow.js for interactive sketches; adds little here |
| ONNX Runtime Web | Runs models trained elsewhere, for example with PyTorch; too much for a network this small |

None of them would ship with the game, which has no dependencies.

## 4. Bots that use the network

On Normal and Hard, one in five bots is a **network bot**. You recognize them by the nerve in their skin, which fans out into the head and has signals of light running down it, and a yellow dot on the minimap. Easy has none.

- **The network decides where to go and when to boost,** ten times a second. It sees what a player with this worm would see on a 1440×900 screen.
- **Rules carry out the attacks.** The network sees one moment at a time, so it can't stay on a worm or circle one. Rules do that: go for a nearby worm for a few seconds, rest, and circle worms of at most half its mass. On Hard every network bot attacks, on Normal about 60%. In trials, rules steered them about 55% of the time on Hard and 40% on Normal.
- **Safety comes first.** The checks that keep bots from running into bodies and the edge stay in charge, because a network that copies you also meets situations you never recorded. Evading cutters and escaping coils work as for other bots on that level.
- **Careful part of the time.** In 40% of the seconds on Normal and 60% on Hard, and always during an attack, a network bot goes only where it could still turn round. Always careful, they were nearly impossible to trap; never careful, they followed food into any dead end.
- **It replays exactly.** The game uses its own maths for the network too, and a recording names the engine and the network it was made with.

The numbers are `MIMIC_...` in `CFG`, at the top of `engine.js`. `node tools/balance.js --network on` shows how the levels play with them.

### Put a network into the game

```sh
node tools/neural/ship.js networks/network.json
```

This writes `mind-data.js`, which ships with the game. Training never does it by itself.

**Pushing that file publishes the network,** even on a branch that is never merged, and it can't be taken back. It holds no names, dates or recordings, but it does say something about how you play: everyone who gets the game meets bots that learned from you.

A new network needs a new version of the game. Before a release, compare survival and time per step with `tools/balance.js`, and play it: the question is whether they are fun to play against, not only whether they are good.

## 5. Self-play (idea)

A trained network can go on improving without you: let it play many simulated games, keep the variants that do better, and repeat, with earlier versions among the opponents. The engine runs without a browser and much faster than real time, and it plays out the same on every machine, so this is practical.

What to watch:

- **It drifts away from you.** The better it gets at winning, the less it plays like you. So this should be a separate network, a "champion", next to the one that plays like you.
- **It learns exactly what is rewarded.** Reward only survival, and it may learn to hide at the edge.
- **Stronger isn't always more fun.**

This is sometimes called recursive self-improvement, but that means a system that improves its own way of improving. Self-play is simpler, and enough here.
