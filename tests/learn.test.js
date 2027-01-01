// The small network people learn from (tools/neural/learn) has to work as its README says.
const test = require('node:test');
const assert = require('node:assert/strict');
const { answer, run } = require('../tools/neural/learn/tiny-network.js');

test('the tiny network learns the rule from examples', () => {
  const lines = [], { net, right } = run({ log: (l) => lines.push(l) });
  assert.ok(right > 0.94, `${right}`);
  assert.match(lines[0], /^Before training: 17\.1% right/); // as printed in the README
  assert.match(lines.at(-1), /^Pass 30: loss 0\.078, 96\.0% right/);
  const { chances } = answer(net, [0.9, 0.8, 0.1]);
  assert.ok(chances[2] > 0.9 && Math.abs(chances.reduce((a, b) => a + b) - 1) < 1e-9, `${chances}`);
});
test('what the README says to try goes as it says', () => {
  const right = (options) => [1, 2, 3, 4, 5].map((seed) => run({ ...options, seed }).right);
  assert.ok(right({ hidden: 1 }).every((v) => v < 0.55), 'one neuron is not enough');
  assert.ok(right({ count: 20 }).every((v) => v > 0.6 && v < 0.82), 'too few examples');
  assert.ok(right({ rate: 2 }).every((v) => v < 0.55), 'steps too large');
});
