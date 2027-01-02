# How a neural network plays this game

Some bots in Wigglefeast don't follow rules. They steer with a small neural network that learned from a person's recorded games. This page explains how that works, from a single neuron to a bot in the arena, and how to build one yourself.

You need no background in machine learning. Some JavaScript helps for the code, and the maths is multiplying and adding.

**Contents**

1. [The idea](#1-the-idea)
2. [One neuron](#2-one-neuron)
3. [Turning the game into numbers](#3-turning-the-game-into-numbers)
4. [The network](#4-the-network)
5. [From numbers to a turn](#5-from-numbers-to-a-turn)
6. [How it learns](#6-how-it-learns)
7. [Is it any good?](#7-is-it-any-good)
8. [Using it in the game](#8-using-it-in-the-game)
9. [Build your own](#9-build-your-own)
10. [What it can't do](#10-what-it-cant-do)
11. [Words to know](#11-words-to-know)

## 1. The idea

There are two ways to make a bot:

- **Write rules:** "if a body is ahead, turn away". You decide everything, and you have to think of every case.
- **Show examples:** "here are 75,000 moments from real games, and what the player did in each". A neural network looks for the pattern.

Learning to copy someone from examples is called **imitation learning**. Most of the work happens long before you play:

**Before the release,** on a developer's computer:

```mermaid
flowchart LR
  A[Play and<br/>record] --> B[Replay and take<br/>examples]
  B --> C[Train the<br/>network]
  C --> D[Test on<br/>unseen games]
  D --> E[Train again<br/>on all games]
  E --> F[(mind-data.js)]
  F ~~~ space[ ]
  style space fill:none,stroke:none
```

**In the game,** ten times a second for every one of these bots:

```mermaid
flowchart LR
  E[(mind-data.js)] --> G
  F[See] --> G[Ask the<br/>network]
  G --> H[Check that<br/>it is safe]
  H --> I[Steer]
  I ~~~ space[ ]
  style space fill:none,stroke:none
```

In the game the network only answers. It doesn't learn while you play.

## 2. One neuron

A network is built from one simple part, used many times. A **neuron** multiplies each input by a **weight**, adds everything up, adds one more number called the **bias**, and has a result to pass on. In most neurons, a result below zero is replaced by 0 first.

![Three inputs are multiplied by weights, added up with a bias, and passed on because the sum is above zero](one-neuron.svg)

The numbers in this picture are made up, but they show what weights do:

- A **large** weight means this input matters a lot.
- A **negative** weight means this input counts against.
- An input of **0** adds nothing, whatever its weight.

In code:

```js
let sum = bias;
for (let i = 0; i < inputs.length; i++) sum += inputs[i] * weights[i];
const output = Math.max(0, sum); // this step is the activation, here one called ReLU
```

Only the neurons at the very end of a network skip the last line: their results may be negative.

That line looks harmless but is essential. Without it, any number of layers could be replaced by a single one, and the network could only learn simple, straight-line relations.

## 3. Turning the game into numbers

A network can't look at a screen. It needs a list of numbers that always has the same length and the same order. Choosing that list is often the most important decision of all.

Here, the world is described in **32 directions** around the worm's head, starting with where it is heading:

![A bot heading up, a bigger worm crossing ahead of it, and big food on its right. Lines in 32 directions show which ones meet a body](what-the-bot-sees.svg)

The lines show one of these numbers, how near a body is. Each direction gets nine in all:

| Numbers | What they say |
|---|---|
| 2 | How near the next body or the edge is: once for the whole view, once in finer steps for close by |
| 3 | How much food there is: all of it, what is close by, and the big pieces |
| 2 | How near the next head is: of a bigger worm, and of one that isn't bigger |
| 2 | Which way the nearest head is pointing |

That makes 32 × 9 = 288. Four more describe the bot itself: its size, whether it has a shield, whether it has a speed power-up, and how near the edge is. **292 numbers** in all.

Four choices made this work, and they apply to many other projects:

- **Relative, not absolute.** "A body 30° to my left" is useful anywhere. "A body at x = 812" has to be learned again for every place.
- **Everything between −1 and 1.** Otherwise, inputs with large values drown out the others at the start of training.
- **Near means high, nothing means 0.** An empty direction then adds nothing to any neuron.
- **Only what a player could see.** The bot gets nothing from outside the screen, so it plays fair.

One thing was left out on purpose: what the worm is doing right now. A network that knows it is turning left soon learns "people who turn left usually go on turning left". That predicts well and plays badly.

The code is the function `see` in [mind.js](../../../mind.js).

## 4. The network

Neurons are arranged in **layers**. Every neuron looks at all the outputs of the layer before it.

![292 inputs are connected to 48 neurons, those to 32 neurons, and those to 16 outputs. Only some are drawn](the-layers.svg)

The layers in the middle are called **hidden layers**. Nobody decides what a neuron in them stands for. One might react to "blocked on the left, food on the right", but that comes out of the training, and often there is no neat name for it.

How many numbers does it have to learn?

| Layer | Weights | Biases | Together |
|---|---|---|---|
| 292 → 48 | 292 × 48 = 14,016 | 48 | 14,064 |
| 48 → 32 | 48 × 32 = 1,536 | 32 | 1,568 |
| 32 → 16 | 32 × 16 = 512 | 16 | 528 |
| | | | **16,160** |

The game uses **three** such networks. They started from different random weights, so they make different mistakes, and averaging their answers cancels some of them out. This is called an **ensemble**. All 48,480 numbers are in [mind-data.js](../../../mind-data.js). They are stored as base64 text, which is why you can't read them in the file.

That is tiny. The language models behind chat assistants have billions of weights. This network needs a small fraction of a millisecond to answer.

## 5. From numbers to a turn

The 16 outputs are plain scores, such as 2.1 or −0.7. Two small functions turn them into chances:

- **Softmax** for the first 15. Each stands for a range of turns: "103°" means anything from 80° to 126°. The ranges are narrower around straight ahead, where small differences matter. Softmax makes the scores positive, and they add up to 100%.
- **Sigmoid** for the last one. It squeezes a single number to between 0% and 100%: the chance of boosting.

This is what the real network of version 1.41.0 answers for the picture in section 3, with a bigger worm crossing ahead and food on the right:

![The chance of each turn: 34% for 103 degrees right, 22% for 66 degrees right, 10% for 103 degrees left, and almost nothing for going straight](the-answer.svg)

It is quite sure not to go straight, and prefers the right, where the food is. The chance of a boost is 12%.

**Why 15 chances and not one angle?** Because two opposite answers can both be good. In front of an obstacle, people go left or right, but never straight on. A network that gives a single angle learns the average of the two, which leads right into the obstacle.

The same trap waits when the chances become one heading. Averaging all 15 turns here gives 40° to the right. That way is still free, but it is where the other worm is going. So the bot first picks the likelier side, and then averages only the turns on that side and those close to straight ahead. That gives 77° to the right, away from its path.

The code is in `answer` and `pickTurn` in [mind.js](../../../mind.js).

## 6. How it learns

At first all weights are random, and so are the answers. Training repeats one small step many thousands of times:

```mermaid
flowchart LR
  A[Take an<br/>example] --> B[The network<br/>answers]
  B --> C[Compare with what<br/>the player did]
  C --> D[Find out how each<br/>weight added to<br/>the error]
  D --> E[Move every weight<br/>a little]
  E --> A
  E ~~~ space[ ]
  style space fill:none,stroke:none
```

**An example** is a moment from a recorded game: the 292 numbers, which of the 15 ranges the player's turn half a second later fell into, and whether they were boosting. Nobody has to label anything, because the recording already holds the answers.

**The loss** says how wrong an answer was: `−ln(chance given to what really happened)`. (`ln` is the natural logarithm.) Take the chart above:

- The player turned 103° right, which had a chance of 34.2%: the loss is 1.07.
- The player turned 103° left, which had a chance of 9.8%: the loss is 2.32.
- If it had given the turn that happened 100%, the loss would be 0.

The boost has a loss of its own, worked out the same way, and the two are added.

**Finding out which weights are to blame** is called **backpropagation**. It starts at the outputs, where the error is simple: the chance the network gave, minus the chance it should have given. From there it goes back layer by layer, and each neuron gets its share of the blame through the weights it was used with.

**Moving the weights a little** against their error is called **gradient descent**. How far they move is the **learning rate**. If it is too small, learning takes forever. If it is too large, the steps overshoot and can break the network for good. You can see that happen in section 9.

The real training adds a few improvements: it adjusts the weights after every 64 examples instead of each one, gives every weight its own step size (a method called Adam), and keeps weights from growing without need. Every example is also used a second time, mirrored left to right, which doubles the data for free.

### Learning by heart

With too much training, a network begins to remember single moments instead of habits. It gets better on the games it has seen and worse on all others. This is called **overfitting**.

The cure is to hold back some games, check the network on them after every **pass** (one round through all the examples), and stop when it no longer gets better on them.

These can't be the games for the final test. Choosing when to stop already uses them, so the result on them looks better than it is. You need three groups: games to **learn from**, games to decide **when to stop**, and games for the **test**, used only at the end.

And it has to be **whole games**: two moments a tenth of a second apart are nearly the same, so splitting single moments would put almost the same example on both sides.

The code is in [network.js](../network.js): `forward` answers, `learnFrom` finds the blame, and `train` repeats it. Splitting the games and deciding when to stop is in [judge.js](../judge.js). It is plain JavaScript with no libraries. Training takes about a minute for an hour of play.

## 7. Is it any good?

"76% right" means nothing by itself. You need something to compare it with, called a **baseline**. Here, networks were trained on some of the games and tested on others they had never seen: 23 games, about 63 minutes of play.

| Question | Baseline | Network |
|---|---|---|
| Which side does the player turn to, in sharp turns? | A coin: 50%. The game's best rule-based bot: 64% | **76%** |
| How wrong are the chances for the next heading? (loss, lower is better) | Only knowing how often each turn happens: 2.457 | **2.110** |
| Does the player boost? | Always giving the usual answer: 74% | **77%** |

A sharp turn is one of more than about 30° within half a second. The side was taken from the average direction of all 15 chances, which is slightly different from how the bots pick it.

So it learned a lot about turning and very little about boosting. Without the baseline, 77% would have looked like a success.

Two rules kept the test honest. What counts as good enough was fixed **before** there were results. And only games recorded **after** the network was designed counted, because its design had been chosen by what worked on the older ones.

After the test, the networks in the game were trained once more in the same way, this time on **all** games, because more examples help. That is common, but remember what it means: the numbers above belong to the method, not to this exact network, which has now seen the test games too.

The [guide](../README.md#the-verdict) has the details.

## 8. Using it in the game

Predicting a player well isn't the same as playing well. A copy makes small mistakes, and those lead to situations the player never got into, where the network has no examples to go by. So the network decides what the bot *wants*, and ordinary code decides what is *safe*:

```mermaid
flowchart LR
  A[See:<br/>292 numbers] --> B[Ask the three<br/>networks]
  B --> C[Goal: a heading<br/>and a boost]
  C --> F[A worm to attack?<br/>Go for it instead]
  F --> D[In a trap?<br/>Escape instead]
  D --> E[Steer: the safest<br/>way near the goal]
  E ~~~ space[ ]
  style space fill:none,stroke:none
```

- **Attack instead:** if a suitable worm is near, rules take over for a few seconds to cut it off or circle it. The network can't do this well, because it sees one moment at a time and has no plan.
- **Escape instead:** if another worm circles the bot or is about to cut it off, bots that know how to escape do that and forget the goal or the attack.
- **Steer:** the bot scores many possible headings. Danger counts most, then how close a heading is to the goal. It takes the best one, and boosts only if the way is clear.

Part of the time, and always during an attack, the bot also checks that it could still turn round before it goes somewhere. Always checking made these bots nearly impossible to trap, and never checking sent them into every dead end. Mixing learned behavior with fixed rules like this is common in practice.

The code is `mimicThink` in [engine.js](../../../engine.js), followed by `steer`, which all bots share.

In the game, you recognize these bots by the nerve in their skin and by a yellow dot on the minimap. Play on Normal or Hard to meet them.

## 9. Build your own

[tiny-network.js](tiny-network.js) is a complete neural network in one short file: examples, network, training and test. Run it with [Node](https://nodejs.org):

```sh
node tools/neural/learn/tiny-network.js
```

A worm in a corridor sees three numbers: how near the wall is to its left, ahead and to its right. An imaginary player goes straight while the way is clear, and otherwise turns to the side with more room. The network is never told this rule. It only sees 2,000 examples of it.

```
Always answering "straight": 49.8% right
Before training: 17.1% right on unseen examples
Pass  1: loss 0.428, 92.9% right
...
Pass 30: loss 0.078, 96.0% right

Wall:  left  ahead  right   ->  left  straight  right
       0.9    0.2    0.1     ->  0%      100%    0%       straight
       0.9    0.8    0.1     ->  0%      0%      100%     right
       0.2    0.9    0.7     ->  100%    0%      0%       left
       0.5    0.9    0.5     ->  89%     0%      11%      left
```

The first line is the baseline: about half of the examples are "straight", so a network has to do much better than 50% to have learned anything.

In the last row, both sides are equally far away. The examples never showed an exact tie, yet the network says 89% left: it can sound sure of itself without a good reason.

### Read it in this order

1. `player` and `makeExamples`: where the examples come from
2. `createNetwork`: random weights
3. `answer`: section 2 of this page for every neuron, then softmax
4. `learn`: the blame and the small steps from section 6
5. `run`: repeat, and test on unseen examples

### Then change something

Add a setting to the command and see what happens:

```sh
node tools/neural/learn/tiny-network.js hidden=1
```

| Try | What happens |
|---|---|
| `hidden=1` | About 50% right, because it always answers "straight". The only neuron has gone silent, as explained for `rate=2` below. Add `seed=6` and it survives, but still gets only 75%: one neuron is too few for this rule |
| `count=20` | About 80% right. Too few examples to find the whole pattern |
| `rate=2` | 50% right, and the loss hardly changes. The first steps are so large that the sum in every hidden neuron ends up below 0. They all pass on 0, nothing flows back through them, and they never learn again. These are called **dead neurons** |
| `hidden=32` | Hardly better than 8. Bigger isn't always better |
| `seed=2` | Other random weights and examples, so slightly different results. With few neurons or examples, luck matters a lot |

After that, change the code. Try a new rule in `player`. Or add a fourth input, such as food: set `INPUTS` to 4, use the new number in `player`, and add a fourth number to each of the four rows at the end of the file.

### From here to a real project

1. **Decide on one question** the network should answer, such as "where will the player be heading in half a second?"
2. **Record examples** of someone doing it well, in many different situations.
3. **Turn each moment into numbers**, as in section 3. Spend most of your time here.
4. **Choose a baseline and a bar** before you look at results.
5. **Start small.** One or two hidden layers are enough for many problems. Here, larger networks didn't help, but a better description of what is close by did.
6. **Test on whole games it hasn't seen.**
7. **Put rules around it** for everything that must never go wrong.

To train on your own games, record them in this game and follow the [guide](../README.md).

## 10. What it can't do

- **It has no memory.** It sees one moment, so it can't tell how fast another worm is going.
- **It misses what nobody gave it.** A player can see that another worm is boosting. None of the 292 numbers says so, so the network doesn't know.
- **It has no plan.** It doesn't pick a target or prepare an attack over several seconds. In the game, rules do that for it.
- **It only knows what it was shown.** It copies the player's bad habits along with the good ones.
- **It can't explain itself.** You can see which answer it gives, but not why in words.

Ways around these limits include giving it several moments at once, using a kind of network with a memory, or letting it improve by playing against itself. The last one is described as an idea in the [guide](../README.md#5-self-play-idea).

## 11. Words to know

| Word | Meaning |
|---|---|
| **Neuron** | Multiplies its inputs by weights, adds them up with its bias and passes the result on |
| **Weight** | How much an input matters, and in which direction |
| **Bias** | A number a neuron always adds, whatever the inputs are |
| **Layer** | A group of neurons that all look at the same inputs |
| **Hidden layer** | A layer between the inputs and the outputs |
| **Activation** | What a neuron does to its sum before passing it on |
| **ReLU** | The activation used here: negative numbers become 0. The output layer doesn't use it |
| **Softmax** | Turns several scores into chances that add up to 100% |
| **Sigmoid** | Turns one score into a chance between 0% and 100% |
| **Example** | One moment to learn from: what was seen, and what was done |
| **Pass** | Going through all examples once |
| **Loss** | How wrong an answer was. Training makes it smaller |
| **Backpropagation** | Working out, from the outputs back, how much each weight added to the error |
| **Gradient descent** | Moving every weight a little in the direction that makes the loss smaller |
| **Learning rate** | How large those steps are |
| **Overfitting** | Learning the examples by heart instead of the pattern |
| **Baseline** | A simple answer to compare the network with |
| **Ensemble** | Several networks that answer together |
| **Imitation learning** | Learning to act by copying examples |
