// Recording the player's runs (#242): when it records and when not, the controls in Settings, trouble
// with the storage, and what it costs. Run with `node --test "tests/**/*.test.js"`.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { sleep } = require('../helpers/browser');
const { info, status, note, openRecording, open, startSafe, shortPieces, play, quit, exportTo, tempDir } = require('../helpers/recording');

test('recording is off unless the player switches it on (#242)', async (t) => {
  const page = await open(undefined);
  t.after(() => page.close());
  await t.test('nothing is recorded, and the world is not touched', async () => {
    assert.equal(await page.eval('window.wigglefeastDebug.settings().record'), false);
    await page.eval('window.__before = window.__game');
    await page.startRun();
    assert.equal(await page.eval('window.__game === window.__before'), true, 'Play uses the world as it is');
    await play(page, 1);
    await quit(page);
    assert.deepEqual(await info(page), { live: false, available: true, count: 0, bytes: 0, full: false, failed: false });
    assert.equal(await page.eval(`localStorage.getItem('wormarena.recording')`), null);
  });
  await t.test('switched on during a run, it starts with the next one, even after a reload', async () => {
    await page.startRun();
    await page.press('KeyP');
    await openRecording(page, '#pausedSettings');
    await page.click('#recordPick button[data-v="on"]');
    await page.click('#closeSettings');
    await page.click('#resume');
    await play(page, 0.5);
    assert.equal((await info(page)).live, false);
    await page.reload();
    assert.equal(await page.eval('window.wigglefeastDebug.settings().record'), true, 'the setting is remembered');
    await page.click('#resume');
    await play(page, 0.5);
    assert.equal((await info(page)).live, false, 'still the run that began without');
    await quit(page);
    await page.startRun();
    assert.equal((await info(page)).live, true);
  });
  await t.test('switched off during a run, it keeps what was played and does not start again', async () => {
    await play(page, 1);
    await page.press('KeyP');
    await openRecording(page, '#pausedSettings');
    await page.click('#recordPick button[data-v="off"]');
    assert.deepEqual([(await info(page)).live, (await info(page)).count], [false, 1]);
    assert.match(await status(page), /^1 recording, \d+ KB\.$/);
    assert.equal(await note(page), '1 recording', 'off, with a recording left over (#267)');
    await page.click('#recordPick button[data-v="on"]');
    assert.equal(await note(page), 'recording on · 1 recording', 'the line follows the switch');
    await page.click('#closeSettings');
    await page.click('#resume');
    await play(page, 0.5);
    assert.equal((await info(page)).live, false);
  });
  assert.deepEqual(page.exceptions, []);
});

test('Settings: the recording controls (#242)', async (t) => {
  const page = await open('yes'); // damaged: not a boolean
  t.after(() => page.close());
  const disabled = () => page.eval(`[document.getElementById('exportRecordings').disabled, document.getElementById('deleteRecordings').disabled]`);
  assert.equal(await page.eval('window.wigglefeastDebug.settings().record'), false, 'a damaged value means off');
  assert.equal(await page.eval('window.wigglefeastDebug.settings().botCount'), 5, 'the other settings are kept');
  await openRecording(page);
  await info(page);
  assert.equal(await page.eval(`document.querySelector('#recordPick button.on').dataset.v`), 'off');
  assert.equal(await status(page), 'No recordings yet.');
  assert.equal(await note(page), '', 'only "Advanced" for someone who has never recorded (#267)');
  assert.deepEqual(await disabled(), [true, true]);
  await page.click('#recordPick button[data-v="on"]');
  assert.equal(await note(page), 'recording on');
  await page.click('#closeSettings');
  await page.startRun();
  await play(page, 1);
  await quit(page);
  await openRecording(page);
  await info(page);
  assert.deepEqual(await disabled(), [false, false]);

  await t.test('a damaged recording does not keep the others from being exported', async () => {
    const dir = tempDir(t);
    await page.eval(`new Promise((r) => { const q = indexedDB.open('wormarena.recordings'); q.onsuccess = () => { const x = q.result.transaction('starts', 'readwrite'); x.objectStore('starts').add({ id: '0', world: '<b>' }); x.oncomplete = () => { q.result.close(); r(); }; }; })`);
    assert.equal((await exportTo(page, dir)).recs.length, 1);
    assert.match(await status(page), /1 could not be read and is not in the file\.$/);
  });
  await t.test('Delete asks first', async () => {
    await page.eval('window.__confirm = window.confirm; window.confirm = () => false');
    await page.click('#deleteRecordings');
    assert.equal((await info(page)).count, 1, 'cancelled');
    await page.eval('window.confirm = window.__confirm');
    const kept = await page.eval(`[localStorage.getItem('wormarena.profile'), localStorage.getItem('wormarena.settings')]`);
    await page.click('#deleteRecordings');
    await page.waitForDialog(/Delete all recordings/);
    await page.waitFor('window.wigglefeastDebug.recording().count === 0', 'the recordings to be gone');
    assert.equal(await page.eval(`new Promise((r) => { const q = indexedDB.open('wormarena.recordings'); q.onsuccess = () => { const c = q.result.transaction('pieces').objectStore('pieces').count(); c.onsuccess = () => r(c.result); }; })`), 0);
    assert.deepEqual(await page.eval(`[localStorage.getItem('wormarena.profile'), localStorage.getItem('wormarena.settings')]`), kept);
    assert.deepEqual(await disabled(), [true, true]);
  });
  await t.test('Delete during a recorded run drops it, and the next run is recorded', async () => {
    await page.click('#closeSettings');
    await shortPieces(page);
    await startSafe(page);
    await play(page, 1.5);
    await page.press('KeyP');
    await openRecording(page, '#pausedSettings');
    await page.click('#deleteRecordings');
    await page.waitFor('window.wigglefeastDebug.recording().count === 0', 'the recordings to be gone');
    await page.click('#closeSettings');
    await page.click('#resume');
    await play(page, 1.5);
    assert.deepEqual([(await info(page)).live, (await info(page)).count], [false, 0]);
    await quit(page);
    await startSafe(page);
    assert.equal((await info(page)).live, true);
    await quit(page);
  });
  assert.deepEqual(page.exceptions, []);
});

test('trouble with the storage never touches the run (#242)', async (t) => {
  const page = await open(true);
  t.after(() => page.close());
  const goesOn = async () => { const t0 = await page.eval('window.__game.time'); await play(page, 0.5); assert.ok(await page.eval('window.__game.time') > t0 && await page.eval('!!window.__game.player')); };
  await shortPieces(page);

  await t.test('at the limit recording stops and nothing is deleted', async () => {
    await startSafe(page);
    await play(page, 1.2);
    await quit(page);
    const before = await info(page);
    assert.equal(before.count, 1);
    await startSafe(page);
    await play(page, 1.2);
    await info(page);
    await page.eval('window.WormRecorder.CFG.LIMIT = window.wigglefeastDebug.recording().bytes');
    await play(page, 1.2);
    const full = await info(page);
    assert.deepEqual([full.live, full.full, full.count], [false, true, 2]);
    await goesOn();
    await page.press('KeyP');
    await openRecording(page, '#pausedSettings');
    assert.match(await status(page), /^2 recordings, .* Storage for recordings is full/);
    assert.equal(await note(page), 'recording storage full');
    await page.click('#closeSettings');
    await page.click('#endRun');
    await startSafe(page);
    assert.equal((await info(page)).live, false, 'the next run is not recorded either');
    await quit(page);
    await openRecording(page);
    await page.click('#deleteRecordings');
    await page.waitFor('window.wigglefeastDebug.recording().count === 0 && !window.wigglefeastDebug.recording().full', 'room again');
    await page.click('#closeSettings');
    await page.eval('window.WormRecorder.CFG.LIMIT = 200e6');
  });
  await t.test('a write that fails', async () => {
    await page.eval(`window.__add = IDBObjectStore.prototype.add; IDBObjectStore.prototype.add = () => { throw new DOMException('no', 'UnknownError'); }`);
    await startSafe(page);
    await play(page, 1.2);
    const i = await info(page);
    assert.deepEqual([i.live, i.failed, i.count], [false, 'error', 0]);
    await goesOn();
    await quit(page);
    await openRecording(page);
    await info(page);
    assert.equal(await status(page), 'No recordings yet. The last recording could not be saved.');
    assert.equal(await note(page), 'last recording not saved');
    await page.click('#closeSettings');
    await page.eval('IDBObjectStore.prototype.add = window.__add');
    await startSafe(page);
    await play(page, 1.2);
    await quit(page);
    await openRecording(page);
    await info(page);
    assert.match(await status(page), /^1 recording, \d+ KB\.$/, 'the next run is recorded again');
    await page.click('#closeSettings');
  });
  await t.test('the browser runs out of room, even for the first recording', async () => {
    await openRecording(page);
    await page.click('#deleteRecordings');
    await page.waitFor('window.wigglefeastDebug.recording().count === 0', 'the recordings to be gone');
    await page.click('#closeSettings');
    await page.eval(`IDBObjectStore.prototype.add = function (v) { const r = window.__add.call(this, v); if (this.name === 'pieces') r.addEventListener('success', () => this.transaction.abort()); return r; };
      window.__error = Object.getOwnPropertyDescriptor(IDBTransaction.prototype, 'error');
      Object.defineProperty(IDBTransaction.prototype, 'error', { configurable: true, get: () => new DOMException('no room', 'QuotaExceededError') }); 0`);
    await startSafe(page);
    await play(page, 1.2);
    const i = await info(page);
    assert.deepEqual([i.live, i.failed, i.full, i.count], [false, 'room', false, 0]);
    await goesOn();
    await quit(page);
    await openRecording(page);
    await info(page);
    assert.match(await status(page), /could not be saved: the browser has no space left/);
    await page.click('#closeSettings');
    await page.eval(`IDBObjectStore.prototype.add = window.__add; Object.defineProperty(IDBTransaction.prototype, 'error', window.__error); 0`);
    await startSafe(page);
    await play(page, 1.2);
    await quit(page);
    const again = await info(page);
    assert.deepEqual([again.failed, again.count], [false, 1], 'with room again, the next run is recorded');
  });
  await t.test('a run is saved while an export is still being prepared', async () => {
    await page.eval('window.__blob = Response.prototype.blob; Response.prototype.blob = () => new Promise((r) => { window.__release = r; })');
    await openRecording(page);
    await page.click('#exportRecordings');
    await page.waitFor('!!window.__release', 'the export to reach the compression');
    await page.click('#closeSettings');
    await startSafe(page);
    await play(page, 1.5);
    await page.waitFor('window.wigglefeastDebug.recording().count === 2', 'the new run to be saved', 3000);
    await quit(page);
    await page.eval(`Response.prototype.blob = window.__blob; window.__release(new Blob(['{}'])); 0`);
    for (let i = 0; i < 50 && !fs.readdirSync(page.downloads).length; i++) await sleep(100);
    assert.match(fs.readdirSync(page.downloads).join(), /^wigglefeast-recordings-/, 'the export is in the test folder, not in the real Downloads');
  });
  await t.test('no storage at all', async () => {
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `Object.defineProperty(window, 'indexedDB', { value: undefined })` });
    await page.reload();
    await openRecording(page);
    await page.waitFor(`document.getElementById('recordStatus').textContent === 'Recording is not available in this browser.'`, 'the message');
    assert.equal(await note(page), 'recording not available');
    await page.click('#closeSettings');
    await startSafe(page);
    await goesOn();
    assert.equal((await info(page)).live, false);
  });
  assert.deepEqual(page.exceptions, []);
});

test('recording costs next to nothing, also at 150 bots (#242)', async (t) => {
  const page = await open(false);
  t.after(() => page.close());
  // The recorder's own work, timed by itself: comparing whole frames would mostly measure the drawing.
  const m = await page.eval(`(async () => {
    const E = window.WormEngine, rec = window.WormRecorder.create();
    const first = new E.Game({ botCount: 150, difficulty: 'hard', mode: 'classic' }, null, { seed: 5 });
    for (let i = 0; i < 300; i++) first.update(1 / 60);
    let t0 = performance.now();
    const world = JSON.parse(JSON.stringify(first)), g = new E.Game(null, world, { seed: 6 });
    g.spawnPlayer('You', 0).shield = 1e5; // never replayed, so it may be kept alive
    rec.begin({ run: 'cost', part: 1, seed: 6, habits: E.freshHabits(), spawn: { name: 'You', skin: 0 }, world }, g);
    const start = performance.now() - t0;
    let work = 0, updates = 0;
    for (; updates < 1200 && g.player; updates++) {
      t0 = performance.now();
      rec.before({ h: 1 / 60, targetAngle: 0, zoom: 1, boost: false, eye: false, steering: 'mouse' }, [1280, 800]);
      work += performance.now() - t0;
      g.update(1 / 60);
      t0 = performance.now();
      rec.after(g);
      work += performance.now() - t0;
    }
    await rec.idle();
    return { start, perUpdate: work / updates, updates };
  })()`);
  t.diagnostic(`${m.perUpdate.toFixed(4)} ms per update over ${m.updates} updates; starting took ${m.start.toFixed(0)} ms`);
  assert.ok(m.perUpdate < 0.2, `${m.perUpdate} ms per update`); // a frame has 16.7 ms
  assert.ok(m.start < 1000, `starting took ${m.start} ms`);
});
