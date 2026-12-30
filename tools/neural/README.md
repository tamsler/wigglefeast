# Bots that play like you

The goal: record your own games, train a small neural network on them, and let some of the bots steer the way you do.

| Step | Status |
|---|---|
| 1. Record your games | **Works** (#242) |
| 2. Check the recordings | **Works** (#242) |
| 3. Train a network on them | Planned |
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

## 3. Train a network (planned)

**From recordings to examples.** A script replays each run and, several times a second, notes two things: what was around your worm, and what you did. `replay()` in `recorder.js` already offers the hook for it:

```js
// a script in tools/neural/
const { readFile, engines, replay } = require('./replay.js');
const find = engines();
for (const recording of readFile(process.argv[2])) {
  replay(recording, find(recording.engine).E, (game, input) => {
    // game: the world just before this step, with you as game.player
    // input: { targetAngle, boost, zoom, eye, steering, h }
  });
}
```

Because whole runs are recorded, we can change what the network gets to see and train again, without you playing again.

**What it sees** (first guess):
- for a number of directions around the head: how far to the next body or wall
- the nearest heads: position, heading, speed, and bigger or smaller
- where food and remains are
- its own size, speed and power-ups

All of it relative to the worm's own heading, and only what you could see on screen. Bots must not get information a player doesn't have.

**What it answers:** which direction to go, out of a number of directions, and whether to boost.

**Things to get right:**
- **Test on runs it has never seen.** Hold back whole runs, with all their parts. Neighbouring moments are nearly identical, so holding back single moments would make a network that only memorises look good.
- **Beat something simple.** Compare with "keep going straight" and with what today's bots would do in the same spot. If the network doesn't clearly predict you better than both, stop there or record more.
- **Rare moments matter most.** Most of the time you go straight ahead; the escapes are few. They need more weight in training.
- **Top view and eye view steer differently.** In eye view the target heading is always just beside the current one, so the two may have to be treated apart.

**Tools.** The network is small, so plain JavaScript may be enough for training too. Libraries we considered:

| Library | Verdict |
|---|---|
| TensorFlow.js | First choice if plain JavaScript gets too slow or too limited; only in the training script |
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
