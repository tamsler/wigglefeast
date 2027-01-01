// Shared by the browser tests of recording the player's runs (#242).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { launch, gameUrl } = require('./browser');
const { readFile } = require('../../tools/neural/replay.js');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const info = (page) => page.eval('window.wigglefeastDebug.recordingsIdle().then(() => window.wigglefeastDebug.recording())');
const status = (page) => page.eval(`document.getElementById('recordStatus').textContent`);
// What the line of the Advanced section says next to its name (#267).
const note = (page) => page.eval(`document.getElementById('advancedNote').textContent`);
// Opens Settings and, in it, the Advanced section with the recording controls.
async function openRecording(page, from = '#openSettings') {
  await page.click(from);
  const isOpen = () => page.eval(`document.getElementById('advanced').open`);
  assert.equal(await isOpen(), false, 'the section starts closed');
  await page.click('#advanced summary');
  assert.equal(await isOpen(), true);
}
const shows = (page, id) => page.eval(`!document.getElementById('${id}').classList.contains('hidden')`);
// Clears the world of worms while no run is on, so that a test's run isn't ended by a giant. Only small
// bots come back. (Changing the world during a recorded run would spoil the recording.)
const calm = (page) => page.eval('window.__game.worms = []; window.__game.updateLeaderboard()');
// A page with a small arena (5 bots) and recording on or off.
async function open(record, { url = gameUrl(), settings = {}, ...opts } = {}) {
  const page = await launch(opts);
  await page.goto(url);
  await page.eval(`localStorage.clear(); localStorage.setItem('wormarena.settings', ${JSON.stringify(JSON.stringify({ botCount: 5, difficulty: 'easy', record, ...settings }))}); Storage.prototype.setItem = () => {}`); // or the old world is saved again as the page closes
  await page.reload();
  await calm(page);
  return page;
}
// A new worm is protected for 2.5 s (SPAWN_SHIELD), one that goes on after a reload for at least 2 s.
// After that it can run into something at any time, so a run that has to survive is either shorter than
// that or starts with this, which keeps the protection on. Never use it for a run that is replayed: the
// change isn't in the recording.
async function startSafe(page) {
  await page.startRun();
  await page.eval('window.__game.player.shield = 1e5');
}
const shortPieces = (page) => page.eval('window.WormRecorder.CFG.PIECE = 1');
const play = (page, seconds) => page.eval(`new Promise((r) => { const t0 = window.__game.time; const f = () => (window.__game.time - t0 >= ${seconds} || !window.__game.player ? r() : requestAnimationFrame(f)); f(); })`);
const mouse = (page, x, y) => page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
async function quit(page) {
  await page.press('KeyP');
  await page.waitFor(`!document.getElementById('paused').classList.contains('hidden')`, 'the pause panel');
  await page.click('#endRun');
}
// Steers straight for the nearest edge with the mouse until the run is over.
async function intoTheWall(page) {
  for (let i = 0; i < 400 && await page.eval('!!window.__game.player'); i++) {
    const a = await page.eval('(() => { const p = window.__game.player; return p ? Math.atan2(p.y, p.x) : 0; })()');
    await mouse(page, 640 + Math.cos(a) * 250, 400 + Math.sin(a) * 250);
    await sleep(100);
  }
  assert.equal(await page.eval('!!window.__game.player'), false, 'the run ended');
}
async function exportTo(page, dir) {
  await page.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dir });
  // The button is off until the run that just ended is saved, which a busy machine takes a moment for.
  await page.waitFor(`!document.getElementById('exportRecordings').disabled`, 'the recording to be saved');
  await page.click('#exportRecordings');
  for (let i = 0; i < 150; i++) {
    await sleep(100);
    const f = fs.readdirSync(dir).find((n) => /^wigglefeast-recordings-.*\.json(\.gz)?$/.test(n));
    if (f) { try { return { file: path.join(dir, f), recs: readFile(path.join(dir, f)) }; } catch { /* still writing */ } }
  }
  throw new Error('no export was downloaded');
}
const tempDir = (t) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'wigglefeast-rec-')); t.after(() => fs.rmSync(d, { recursive: true, force: true })); return d; };

module.exports = { sleep, info, status, note, openRecording, shows, open, calm, startSafe, shortPieces, play, mouse, quit, intoTheWall, exportTo, tempDir };
