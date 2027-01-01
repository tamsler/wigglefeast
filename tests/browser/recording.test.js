// Recording the player's runs (#242) in the real page: what it recorded replays exactly in Node. When it
// records is tested in recording-settings.test.js, the format and the tool in tests/recorder.test.js.
// Run with `node --test "tests/**/*.test.js"`.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { serve } = require('../helpers/server');
const { checkFile, engines } = require('../../tools/neural/replay.js');
const { readUpdate, viewOf, BYTES } = globalThis.WormRecorder;
const { sleep, info, shows, open, calm, startSafe, shortPieces, play, mouse, quit, intoTheWall, exportTo, tempDir } = require('../helpers/recording');

test('runs played in Chrome replay exactly in Node (#242)', async (t) => {
  const page = await open(false), dir = tempDir(t);
  t.after(() => page.close());
  await page.click('#openSettings');
  await page.click('#recordPick button[data-v="on"]');
  await page.click('#closeSettings');
  await shortPieces(page);

  await t.test('a run that ends in death', async () => {
    await page.startRun('Robin Q');
    assert.equal(await page.eval('window.__game.player.name'), 'Robin Q', 'the player sees their own name');
    assert.equal((await info(page)).live, true);
    await intoTheWall(page);
    assert.deepEqual([(await info(page)).live, (await info(page)).count], [false, 1]);
  });
  await t.test('a second run in the same world, steered with keys and quit', async () => {
    const time = await page.eval('window.__game.time');
    await page.waitFor(`!document.getElementById('death').classList.contains('hidden')`, 'the result screen');
    await calm(page);
    await page.click('#again');
    assert.ok(await page.eval('window.__game.time') >= time - 0.01, 'the world went on');
    await page.key('keyDown', 'ArrowLeft');
    await play(page, 1);
    await page.key('keyUp', 'ArrowLeft');
    await page.key('keyDown', 'Space');
    await play(page, 0.8);
    await page.key('keyUp', 'Space');
    await quit(page);
    assert.equal((await info(page)).count, 2);
  });
  await t.test('a run that is reloaded and resumed', async () => {
    await calm(page);
    await page.startRun('Robin Q');
    await play(page, 1.5);
    await page.reload();
    assert.equal(await shows(page, 'paused'), true, 'welcome back');
    assert.equal(await page.eval('window.__game.player.name'), 'Robin Q');
    await shortPieces(page);
    await page.click('#resume');
    await intoTheWall(page);
    assert.equal((await info(page)).count, 4);
  });
  await t.test('the export replays at every checkpoint', async () => {
    await page.waitFor(`!document.getElementById('death').classList.contains('hidden')`, 'the result screen');
    await page.click('#toMenu');
    await page.click('#openSettings');
    const { file, recs } = await exportTo(page, dir);
    const lines = [];
    assert.equal(checkFile(file, engines(), (l) => lines.push(l)), 0, lines.join('\n'));
    t.diagnostic(lines.join('\n'));
    assert.deepEqual(recs.map((r) => r.end), ['died', 'quit', null, 'died']);
    assert.deepEqual(recs.map((r) => r.part), [1, 1, 1, 2]);
    assert.equal(recs[2].run, recs[3].run, 'both parts belong to the same run');
    assert.equal(new Set(recs.map((r) => r.run)).size, 3);
    assert.ok(recs.reduce((n, r) => n + r.checks.length, 0) >= 6, 'several checkpoints, however short a run was');
    assert.ok(!JSON.stringify(recs.map(({ data, ...r }) => r)).includes('Robin'), 'the typed name is not in the file');
    assert.equal((await info(page)).count, 4, 'the recordings are still there');
  });
  await t.test('saves and recordings stay apart', async () => {
    await page.click('#closeSettings');
    await page.click('#openStats');
    const { file } = await exportTo(page, dir);
    page.dialogs.length = 0;
    await page.setFile('#importFile', file);
    await page.waitForDialog(/not valid JSON|not a valid Wigglefeast save/);
    await page.eval(`document.getElementById('exportSave').click()`);
    let save = null;
    for (let i = 0; i < 100 && !save; i++) {
      await sleep(100);
      const f = fs.readdirSync(dir).find((n) => /^wigglefeast-save-.*\.json$/.test(n));
      try { save = f && fs.readFileSync(path.join(dir, f), 'utf8'); JSON.parse(save); } catch { save = null; }
    }
    assert.deepEqual(Object.keys(JSON.parse(save)).sort(), ['app', 'exportedAt', 'kind', 'profile', 'v', 'world']);
    await page.click('#resetStats');
    assert.equal((await info(page)).count, 4, 'Reset stats leaves recordings alone');
  });
  assert.deepEqual(page.exceptions, []);
});

test('a run among network bots replays exactly in Node (#260)', async (t) => {
  const page = await open(true, { settings: { botCount: 30, difficulty: 'hard' } }), dir = tempDir(t);
  t.after(() => page.close());
  await page.waitFor('window.__game.worms.filter((w) => w.ai && w.ai.mimic).length === 6', 'the network bots to come back');
  await page.startRun('Robin Q');
  await play(page, 2.2); // a new worm is protected for 2.5 s
  await quit(page);
  await page.click('#openSettings');
  const { file, recs } = await exportTo(page, dir), lines = [];
  assert.ok(recs[0].world.worms.filter((w) => w.ai && w.ai.mimic).length >= 4, 'network bots took part');
  assert.equal(recs[0].engine, await page.eval('window.WormEngine.engineId()'));
  assert.equal(checkFile(file, engines(), (l) => lines.push(l)), 0, lines.join('\n'));
});

test('a recording knows how the player saw and steered (#242)', async (t) => {
  const page = await open(true, { webgl: true }), dir = tempDir(t);
  t.after(() => page.close());
  await startSafe(page);
  await mouse(page, 700, 300);
  await play(page, 0.6);
  await page.press('KeyV');
  await play(page, 0.6);
  await page.key('keyDown', 'ArrowRight');
  await play(page, 0.4);
  await page.key('keyUp', 'ArrowRight');
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1000, height: 700, deviceScaleFactor: 1, mobile: false });
  await play(page, 0.6);
  await quit(page);
  await page.click('#openSettings');
  await info(page);
  const [rec] = (await exportTo(page, dir)).recs, view = viewOf(rec.data);
  const all = Array.from({ length: rec.data.length / BYTES }, (_, i) => readUpdate(view, i));
  const first = all.findIndex((u) => u.eye);
  assert.ok(first > 5 && all.slice(first).every((u) => u.eye), 'the eye view from one moment on');
  assert.equal(all[first - 1].steering, 'mouse');
  assert.equal(all[all.length - 1].steering, 'keys');
  assert.ok(all.every((u) => u.zoom > 0.1 && u.zoom < 3));
  assert.deepEqual(rec.sizes.map((s) => s.slice(1)), [[1280, 800], [1000, 700]]);
  assert.ok(rec.sizes[0][0] === 0 && rec.sizes[1][0] > first);
});

test('a run handed to another window goes on there as the next part (#242)', async (t) => {
  let a, b, server;
  t.after(async () => { if (b) await b.close(); if (a) await a.close(); if (server) await server.close(); });
  server = await serve();
  a = await open(true, { url: server.url });
  const dir = tempDir(t);
  await shortPieces(a);
  await a.startRun();
  await play(a, 1.2); // enough for a first piece to be stored
  await a.press('KeyP'); // it would run on, unprotected, while the other tab opens
  b = await a.newTab();
  await b.goto(server.url);
  await b.send('Page.bringToFront');
  await b.click('#playHere');
  await b.waitFor(`!document.getElementById('paused').classList.contains('hidden')`, 'welcome back');
  assert.equal((await info(a)).live, false, 'the first window stopped');
  await b.click('#resume');
  await play(b, 0.6);
  await quit(b);
  await b.click('#openSettings');
  await b.waitFor(`document.getElementById('recordStatus').textContent.startsWith('2 recordings')`, 'both parts');
  const { file, recs } = await exportTo(b, dir);
  assert.equal(checkFile(file, engines(), () => {}), 0);
  assert.deepEqual(recs.map((r) => [r.part, r.end]), [[1, 'stopped'], [2, 'quit']]);
  assert.equal(recs[0].run, recs[1].run);
});

test('steering by finger is recorded as touch, also after the finger lifts (#242)', async (t) => {
  const page = await open(true, { width: 390, height: 844, mobile: true }), dir = tempDir(t);
  t.after(() => page.close());
  await page.startRun();
  const touch = (type, points) => page.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  await play(page, 0.3);
  await quit(page);
  await page.click('#openSettings');
  await info(page);
  await page.click('#deleteRecordings');
  await page.waitFor('window.wigglefeastDebug.recording().count === 0', 'a clean start');
  await page.click('#closeSettings');
  // Play is a button, not the arena: tapping it is all the game sees of the finger at first.
  const [px, py] = await page.eval(`(() => { const b = document.getElementById('play'); b.scrollIntoView(); const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
  await touch('touchStart', [{ x: px, y: py }]);
  await touch('touchEnd', []);
  await page.waitFor('!!window.__game.player', 'the run to start');
  await play(page, 0.3);
  await touch('touchStart', [{ x: 200, y: 300 }]);
  await touch('touchMove', [{ x: 260, y: 340 }]);
  await play(page, 0.4);
  await touch('touchEnd', []);
  await play(page, 0.6);
  await quit(page);
  await page.click('#openSettings');
  await info(page);
  const [rec] = (await exportTo(page, dir)).recs, view = viewOf(rec.data);
  const how = Array.from({ length: rec.data.length / BYTES }, (_, i) => readUpdate(view, i).steering);
  assert.ok(how.length > 40 && how.every((s) => s === 'touch'), how.join(' '));
});

test('a window that has lost the game leaves the other one its recording (#242)', async (t) => {
  const page = await open(true);
  t.after(() => page.close());
  await page.startRun();
  await play(page, 0.5);
  const kept = await page.eval(`(() => {
    localStorage.setItem('wormarena.session', JSON.stringify({ id: 'other-window', at: Date.now() }));
    window.__game.kill(window.__game.player, null, 'wall'); // before this window has noticed
    return localStorage.getItem('wormarena.recording');
  })()`);
  assert.ok(kept, 'the note about the run being recorded is still there');
  assert.equal(await shows(page, 'standby'), true);
});

test('a recording never goes on in another world (#242)', async (t) => {
  const page = await open(true), dir = tempDir(t);
  t.after(() => page.close());
  await shortPieces(page);
  await page.startRun();
  await play(page, 1.2); // enough for a first piece to be stored
  // Away in the back/forward cache, while another window ends the recording; then back.
  await page.eval(`(() => {
    window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
    localStorage.removeItem('wormarena.recording');
    window.__before = window.__game;
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
  })()`);
  await page.waitFor(`!document.getElementById('paused').classList.contains('hidden')`, 'welcome back');
  assert.equal(await page.eval('window.__game !== window.__before'), true, 'the world was loaded again');
  await page.click('#resume');
  await play(page, 0.6);
  assert.equal((await info(page)).live, false);
  await quit(page);
  await page.click('#openSettings');
  await info(page);
  const { file, recs } = await exportTo(page, dir);
  assert.deepEqual(recs.map((r) => r.end), ['stopped']);
  assert.equal(checkFile(file, engines(), () => {}), 0);
});
