// How players recognize network bots (#260): a nerve in the skin and a yellow dot on the minimap.
// The page is opened from disk, so this also shows that the network loads there.
// Run with `node --test "tests/**/*.test.js"`.
const test = require('node:test');
const assert = require('node:assert/strict');
const { launch, gameUrl } = require('../helpers/browser');

// A paused run with every bot in a known place: `count` network bots on a ring, the first one near the
// player with an ordinary bot, and all others far away from them.
async function arranged(difficulty, opts) {
  const page = await launch(opts);
  await page.goto(gameUrl());
  await page.eval(`localStorage.setItem('wormarena.settings', JSON.stringify({ botCount: 30, difficulty: '${difficulty}' }))`);
  await page.reload();
  await page.startRun('Hero');
  await page.eval('window.__player.shield = 1e5');
  await page.press('KeyP');
  await page.waitFor(`!document.getElementById('paused').classList.contains('hidden')`, 'pause');
  await page.eval(`(() => {
    const g = window.__game, p = window.__player, R = g.R;
    const X = p.sx[0], Y = p.sy[0]; // the camera stays with the player
    const put = (w, x, y) => { const dx = x - w.sx[0], dy = y - w.sy[0]; w.sx = w.sx.map((v) => v + dx); w.sy = w.sy.map((v) => v + dy); w.updateBounds(); };
    while (g.worms.filter((w) => w.ai).length < g.botTarget()) g.spawnBot(false); // in for any that died before the pause
    for (const w of g.worms) { w.mass = Math.min(w.mass, 200); w.r = 14; }
    const net = g.worms.filter((w) => w.ai && w.ai.mimic), rest = g.worms.filter((w) => w.ai && !w.ai.mimic);
    net.forEach((w, i) => put(w, Math.cos(i) * R * 0.7, Math.sin(i) * R * 0.7));
    rest.forEach((w, i) => put(w, Math.cos(i * 0.25 + 3) * R * 0.4, Math.sin(i * 0.25 + 3) * R * 0.4));
    put(rest[0], X + 200, Y + 60);
    if (net[0]) put(net[0], X - 200, Y + 60);
    put(p, X, Y);
    window.__net = net; window.__rest = rest; window.__put = put;
    window.__dot = (x, y) => { // the minimap's colour at a place in the world
      const mini = document.getElementById('minimap'), c = mini.width / 2, k = (c - 4) / R;
      return [...mini.getContext('2d').getImageData(Math.round(c + x * k), Math.round(c + y * k), 1, 1).data];
    };
  })()`);
  await page.frames(3);
  return page;
}
const isYellow = ([r, g, b, a]) => r > 230 && g > 190 && b < 130 && a > 230;
const isRedOrange = ([r, g, b]) => r > 200 && g > 50 && g < 140 && b < 80;
const labels = (page) => page.eval('window.wigglefeastDebug.namesDrawn()');
const spines = (page) => page.eval('window.wigglefeastDebug.spinesDrawn().map((s) => s.id)');
const dots = (page, list) => page.eval(`${list}.map((w) => window.__dot(w.sx[0], w.sy[0]))`);

test('network bots can be told apart (#260)', async (t) => {
  const page = await arranged('hard', { webgl: true });
  t.after(() => page.close());

  await t.test('6 of 30 bots, also from disk', async () => {
    assert.equal(await page.eval('location.protocol'), 'file:');
    assert.equal(await page.eval('window.__net.length'), 6);
  });
  // Both bots near the player get a skin whose colours have little red, a big straight body along x, away
  // from each other, and the most mass, so that no other body is drawn over them.
  await page.eval(`[[window.__net[0], -1], [window.__rest[0], 1]].forEach(([w, dir]) => {
    w.skin = window.WormEngine.SKINS.find((s) => s.name === 'Lagoon');
    w.r = 40; w.mass = 1000; w.angle = w.targetAngle = dir < 0 ? 0 : Math.PI;
    w.sx = w.sx.map((_, i) => w.sx[0] + dir * i * 0.42 * w.r); w.sy = w.sy.map(() => w.sy[0]); w.updateBounds();
  })`);
  // How red each segment in sight is, `aside` head radii beside the middle of the body.
  const reds = (bot, aside = 0) => page.eval(`new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => {
    const w = ${bot}, c = document.getElementById('game'), ctx = c.getContext('2d'), m = ctx.getTransform();
    const row = ctx.getImageData(0, Math.round(m.d * (w.sy[0] + ${aside} * w.r) + m.f), c.width, 1).data;
    done(w.sx.map((x) => Math.round(m.a * x + m.e)).slice(6).filter((x) => x >= 0 && x < c.width).map((x) => row[4 * x]));
  })))`);
  await t.test('a nerve along their bodies, and along no other', async () => {
    const ids = await page.eval('[window.__net[0].id, window.__rest[0].id, window.__player.id]'), drawn = await spines(page);
    assert.deepEqual(ids.map((id) => drawn.includes(id)), [true, false, false], JSON.stringify({ ids, drawn }));
    const net = await reds('window.__net[0]'), side = await reds('window.__net[0]', 0.75), other = await reds('window.__rest[0]');
    assert.ok(net.length > 5 && net.every((v) => v > 138), 'a light line along the middle: ' + net);
    assert.ok(side.every((v) => v < 138), 'not beside it: ' + side);
    assert.ok(other.length > 5 && other.every((v) => v < 138), 'an ordinary bot has none: ' + other);
  });
  await t.test('signals run along the nerve, and stand still while paused; Low graphics has none', async () => {
    const was = await page.eval('window.__game.time'), seen = [];
    for (let k = 0; k < 6; k++) {
      await page.eval(`window.__game.time = ${was + k * 0.14}`);
      seen.push((await reds('window.__net[0]')).map((v) => (v > 195 ? 1 : 0)).join(''));
    }
    assert.ok(new Set(seen).size >= 3 && seen.some((s) => s.includes('1')), 'they move with game time: ' + seen);
    assert.deepEqual(await reds('window.__net[0]'), await reds('window.__net[0]'), 'paused: they stand still');
    await page.click('#pausedSettings');
    await page.click('#qualityPick button[data-v="low"]');
    for (let k = 0; k < 3; k++) {
      await page.eval(`window.__game.time = ${was + k * 0.28}`);
      assert.ok((await reds('window.__net[0]')).every((v) => v > 115 && v < 195), 'Low: the nerve without signals');
    }
    await page.click('#qualityPick button[data-v="high"]');
    await page.click('#closeSettings');
    await page.eval(`window.__game.time = ${was}`);
  });
  await t.test('only the name is over their heads', async () => {
    const name = await page.eval('window.__net[0].name'), drawn = await labels(page);
    assert.ok(drawn.some((d) => d.label === name), JSON.stringify(drawn));
  });
  await t.test('a yellow dot on the minimap for each, and for no other', async () => {
    // Away from the player, whose dot would cover it, and with none under the player's dot.
    await page.eval(`(() => { const p = window.__player, R = window.__game.R, away = Math.atan2(-p.sy[0], -p.sx[0]);
      window.__net.forEach((w, i) => window.__put(w, Math.cos(away + (i - 2.5) * 0.3) * R * 0.75, Math.sin(away + (i - 2.5) * 0.3) * R * 0.75)); })()`);
    await page.frames(3);
    assert.deepEqual((await dots(page, 'window.__net')).map(isYellow), Array(6).fill(true));
    assert.ok(!(await dots(page, 'window.__rest')).some(isYellow));
  });
  await t.test('the player\'s dot is on top', async () => {
    const was = await page.eval('[window.__net[1].sx[0], window.__net[1].sy[0]]');
    await page.eval('window.__put(window.__net[1], window.__player.sx[0], window.__player.sy[0])');
    await page.frames(3);
    assert.ok(isRedOrange((await dots(page, '[window.__player]'))[0]));
    await page.eval(`window.__put(window.__net[1], ${was[0]}, ${was[1]})`);
  });
  await t.test('Show bot names off hides their names, not the nerve or the dots', async () => {
    await page.eval('window.__put(window.__net[0], window.__player.sx[0] - 200, window.__player.sy[0] + 60)'); // back on screen
    await page.click('#pausedSettings');
    await page.click('#namesPick button[data-v="off"]');
    await page.frames(3);
    assert.deepEqual((await labels(page)).map((d) => d.label), ['Hero']);
    assert.ok((await spines(page)).includes(await page.eval('window.__net[0].id')));
    assert.ok((await dots(page, 'window.__net.slice(1)')).every(isYellow)); // the first is under the player's dot
    await page.click('#namesPick button[data-v="on"]');
    await page.click('#closeSettings');
  });
  await t.test('the eye view\'s minimap has the dots too', async (t) => {
    if (!(await page.eval(`!!document.createElement('canvas').getContext('webgl2')`))) { t.skip('no WebGL 2'); return; }
    await page.eval('window.__game.update = () => {}'); // running, but nothing moves
    await page.press('KeyP');
    await page.press('KeyV');
    await page.waitFor('window.wigglefeastDebug.view().eye', 'eye view on');
    await page.frames(3);
    assert.ok((await dots(page, 'window.__net.slice(1)')).every(isYellow)); // the first is under the player's dot
  });
  assert.deepEqual(page.exceptions, []);
});

test('easy has no network bots, nerves or dots (#260)', async (t) => {
  const page = await arranged('easy');
  t.after(() => page.close());
  assert.equal(await page.eval('window.__net.length'), 0);
  assert.ok((await labels(page)).length >= 2, 'bots are on screen');
  assert.deepEqual(await spines(page), []);
  assert.ok(!(await dots(page, 'window.__rest')).some(isYellow));
});
