#!/usr/bin/env node
// A complete neural network in one small file, to learn from: no libraries, nothing hidden.
//   node tools/neural/learn/tiny-network.js
//   node tools/neural/learn/tiny-network.js hidden=1 passes=10     (to change settings, see run below)
// README.md in this folder explains it step by step. The real one, in ../network.js, works the same way.

// A worm in a corridor sees three numbers from 0 (far) to 1 (very near): the wall to its left, ahead and
// to its right. It can answer in three ways.
const ANSWERS = ['left', 'straight', 'right'];
const INPUTS = 3, OUTPUTS = 3;

// Random numbers that are the same every time, so that everybody gets the same result.
function makeRandom(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 1. EXAMPLES: what was seen, and what the player did. This "player" goes straight while the way is clear
// and otherwise turns to the side with more room. The network is never told that rule, it only sees examples.
function player([left, ahead, right]) {
  if (ahead < 0.5) return 1;
  return left < right ? 0 : 2;
}
function makeExamples(count, random) {
  return Array.from({ length: count }, () => {
    const x = Array.from({ length: INPUTS }, random);
    return { x, did: player(x) };
  });
}

// 2. THE NETWORK: two layers of weights. w[j][i] says how much input i matters to neuron j.
function createNetwork(hidden, random) {
  const layer = (inputs, neurons) => ({
    w: Array.from({ length: neurons }, () => Array.from({ length: inputs }, () => random() * 2 - 1)),
    bias: new Array(neurons).fill(0),
  });
  return [layer(INPUTS, hidden), layer(hidden, OUTPUTS)];
}

// 3. ANSWERING: every neuron multiplies and adds up. Those in the hidden layer then pass on what is above 0.
const weigh = (layer, x) => layer.w.map((w, j) => w.reduce((sum, weight, i) => sum + weight * x[i], layer.bias[j]));
const relu = (v) => Math.max(0, v); // negative sums are not passed on
function softmax(scores) { // scores become chances that add up to 1
  const top = Math.max(...scores), e = scores.map((s) => Math.exp(s - top)), sum = e.reduce((a, b) => a + b);
  return e.map((v) => v / sum);
}
function answer([first, second], x) {
  const hidden = weigh(first, x).map(relu);
  return { hidden, chances: softmax(weigh(second, hidden)) };
}

// 4. LEARNING from one example: how wrong was the answer, and which weights are to blame?
function learn(net, { x, did }, rate) {
  const [first, second] = net, { hidden, chances } = answer(net, x);
  // At the end, the error is simply: the chance it gave minus the chance it should have given.
  const error = chances.map((p, j) => p - (j === did ? 1 : 0));
  // Each hidden neuron gets its share of the blame back through the weights it was used with.
  const blame = hidden.map((h, i) => (h > 0 ? error.reduce((sum, e, j) => sum + e * second.w[j][i], 0) : 0));
  // Every weight moves a little against its error.
  const adjust = (layer, from, errors) => errors.forEach((e, j) => {
    from.forEach((v, i) => { layer.w[j][i] -= rate * e * v; });
    layer.bias[j] -= rate * e;
  });
  adjust(second, hidden, error);
  adjust(first, x, blame);
  return -Math.log(chances[did]); // the loss: 0 when it was sure of the right answer
}

// 5. TESTING on examples it has never seen.
const best = (chances) => chances.indexOf(Math.max(...chances));
const score = (net, examples) => examples.filter((e) => best(answer(net, e.x).chances) === e.did).length / examples.length;

function run({ hidden = 8, count = 2000, passes = 30, rate = 0.05, seed = 1, log = () => {} } = {}) {
  const random = makeRandom(seed), train = makeExamples(count, random), test = makeExamples(1000, random);
  const net = createNetwork(hidden, random), percent = (v) => `${(100 * v).toFixed(1)}%`;
  log(`Always answering "straight": ${percent(test.filter((e) => e.did === 1).length / test.length)} right`);
  log(`Before training: ${percent(score(net, test))} right on unseen examples`);
  for (let pass = 1; pass <= passes; pass++) {
    const loss = train.reduce((sum, e) => sum + learn(net, e, rate), 0) / train.length;
    if (pass === 1 || pass % 5 === 0) log(`Pass ${String(pass).padStart(2)}: loss ${loss.toFixed(3)}, ${percent(score(net, test))} right`);
  }
  return { net, right: score(net, test) };
}

if (require.main === module) {
  const settings = Object.fromEntries(process.argv.slice(2).map((s) => s.split('=')).map(([name, value]) => [name, Number(value)]));
  const { net } = run({ ...settings, log: console.log });
  console.log('\nWall:  left  ahead  right   ->  left  straight  right');
  for (const x of [[0.9, 0.2, 0.1], [0.9, 0.8, 0.1], [0.2, 0.9, 0.7], [0.5, 0.9, 0.5]]) {
    const { chances } = answer(net, x);
    console.log(`       ${x.map((v) => v.toFixed(1).padEnd(6)).join(' ')}  ->  ${chances.map((c) => `${Math.round(100 * c)}%`.padEnd(8)).join('')} ${ANSWERS[best(chances)]}`);
  }
}

module.exports = { ANSWERS, answer, run };
