// The small network people learn from (tools/neural/learn) has to work as its README says.
const test = require('node:test');
const assert = require('node:assert/strict');
const { answer, run } = require('../tools/neural/learn/tiny-network.js');

test('the tiny network learns the rule from examples', () => {
  const lines = [], { net, right } = run({ log: (l) => lines.push(l) });
  assert.ok(right > 0.94, `${right}`);
  assert.match(lines[0], /^Always answering "straight": 49\.8% right/); // as printed in the README
  assert.match(lines[1], /^Before training: 17\.1% right/);
  assert.match(lines.at(-1), /^Pass 30: loss 0\.078, 96\.0% right/);
  const { chances } = answer(net, [0.9, 0.8, 0.1]);
  assert.ok(chances[2] > 0.9 && Math.abs(chances.reduce((a, b) => a + b) - 1) < 1e-9, `${chances}`);
});
test('what the README says to try goes as it says', () => {
  const right = (options) => [1, 2, 3, 4, 5].map((seed) => run({ ...options, seed }).right);
  assert.ok(right({ hidden: 1 }).every((v) => v < 0.55), 'one neuron is not enough');
  const lone = run({ hidden: 1, seed: 6 }).right;
  assert.ok(lone > 0.7 && lone < 0.8, 'one neuron that stays alive');
  assert.ok(right({ count: 20 }).every((v) => v > 0.55 && v < 0.91), 'too few examples');
  assert.ok(right({ hidden: 32 }).every((v) => v > 0.94), 'more neurons hardly help');
  const { net, right: broken } = run({ rate: 2 });
  assert.ok(broken < 0.55, 'steps too large');
  for (const x of [[0.9, 0.2, 0.1], [0.9, 0.8, 0.1], [0.2, 0.9, 0.7]]) assert.ok(answer(net, x).hidden.every((v) => v === 0), 'its neurons have gone silent');
});
test('settings can be given on the command line', () => {
  const file = require.resolve('../tools/neural/learn/tiny-network.js');
  const out = require('node:child_process').execFileSync(process.execPath, [file, 'passes=5', 'hidden=4'], { encoding: 'utf8' });
  assert.match(out, /Pass {2}5/);
  assert.doesNotMatch(out, /Pass 10|NaN/);
});
