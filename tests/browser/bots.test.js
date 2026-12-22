// Bot count range (#81). Run with `node --test "tests/**/*.test.js"`.
const test = require('node:test');
const assert = require('node:assert/strict');
const { launch, gameUrl } = require('../helpers/browser');
const { measureFrames, describe, MAX_ENGINE, MAX_LOAD } = require('../helpers/frames');

test('bot count', async (t) => {
  let page;
  t.after(() => page && page.close());
  page = await launch();
  await page.goto(gameUrl());
  const withSettings = async (s) => {
    await page.eval(`localStorage.removeItem('wormarena.world'); localStorage.setItem('wormarena.settings', ${JSON.stringify(JSON.stringify(s))})`);
    await page.reload();
  };

  await t.test('the slider goes up to 150, and 150 bots start a 150-bot world that survives a reload', async () => {
    assert.equal(await page.eval(`document.getElementById('botCount').max`), '150');
    await page.eval(`(() => { const s = document.getElementById('botCount'); s.value = 150; s.dispatchEvent(new Event('input')); })()`);
    assert.equal(await page.eval(`document.getElementById('botCountVal').textContent`), '150');
    await page.startRun();
    assert.equal(await page.eval('window.__game.settings.botCount'), 150);
    // Bots that died in the first moments wait 1-3 s to respawn: living + queued is the target.
    assert.equal(await page.eval('window.__game.worms.filter((w) => w.ai).length + window.__game.respawnQueue.length'), 150);
    await page.press('KeyP');
    await page.click('#endRun');
    await page.reload();
    assert.equal(await page.eval(`document.getElementById('botCount').value`), '150');
    assert.equal(JSON.parse(await page.eval(`localStorage.getItem('wormarena.settings')`)).botCount, 150);
  });

  // Engine time per step and drawing per frame at each size (helpers/frames.js). Headless Chrome draws in
  // software, so these are loose smoke limits; the numbers are printed for the PR, and a phone
  // playtest decides the real limit (#81).
  await t.test('frame times stay reasonable at 30, 60 and 150 bots', async (st) => {
    for (const botCount of [30, 60, 150]) {
      await withSettings({ name: 'A', skin: 0, botCount, difficulty: 'hard' });
      await page.startRun();
      await page.eval('window.__player.shield = 1e9');
      // At 150 every worm also has a magnet, so the magnet fields' drawing cost is in the worst case (#103).
      if (botCount === 150) await page.eval('window.__game.worms.forEach((w) => { w.pw.magnet = 16; })');
      const m = await measureFrames(page);
      st.diagnostic(`${botCount} bots${botCount === 150 ? ', all with magnets' : ''}: ${describe(m)}`);
      assert.ok(m.engine < MAX_ENGINE && m.load < MAX_LOAD, `${botCount} bots: ${describe(m)}`);
      await page.press('KeyP');
      await page.click('#endRun');
    }
  });

  await t.test('a stored bot count above 150 falls back to 30', async () => {
    await withSettings({ name: 'A', skin: 0, botCount: 151, difficulty: 'normal' });
    assert.equal(await page.eval(`document.getElementById('botCount').value`), '30');
  });
});
