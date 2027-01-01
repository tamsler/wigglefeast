// A world plays out identically in Chrome and in Node, down to the last digit (#242): recordings made
// in the browser depend on it. Run with `node --test "tests/**/*.test.js"`.
const test = require('node:test');
const assert = require('node:assert/strict');
const { launch, gameUrl } = require('../helpers/browser');
const playWorld = require('../helpers/worlds.js');
require('../../engine.js');
require('../../mind.js'); // the page loads the network too, so both have network bots (#260)
require('../../mind-data.js');

const WORLDS = [
  { seed: 1, difficulty: 'hard', bots: 30, seconds: 90 },
  { seed: 2, difficulty: 'normal', bots: 30, seconds: 90, reload: true },
  { seed: 3, difficulty: 'easy', bots: 30, seconds: 90 },
  { seed: 4, difficulty: 'hard', bots: 60, seconds: 90, reload: true },
];

test('seeded worlds are identical in Chrome and in Node for 90 seconds (#242)', async (t) => {
  const page = await launch();
  t.after(() => page.close());
  await page.goto(gameUrl());
  for (const world of WORLDS) {
    await t.test(`${world.difficulty}${world.reload ? ', continued from a save' : ''}`, async () => {
      const chrome = await page.eval(`(${playWorld})(window.WormEngine, ${JSON.stringify(world)})`);
      const node = playWorld(globalThis.WormEngine, world);
      assert.equal(chrome.length, 9);
      const network = node[8].split('\n').filter((l) => !l.endsWith(' 0:0')).length; // the last value says so
      assert.ok(world.difficulty === 'easy' ? network === 0 : network >= 4, `${network} network bots`);
      const at = chrome.findIndex((v, i) => v !== node[i]);
      assert.equal(at, -1, `the worlds differ by ${(at + 1) * 10} s`);
    });
  }
});
