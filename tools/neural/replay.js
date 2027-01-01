#!/usr/bin/env node
// Checks recordings exported from the game (#242): plays each one back and compares the world with
// what the browser saw, at every checkpoint. Usage:
//   node tools/neural/replay.js recordings/wigglefeast-recordings-2026-12-30.json.gz [more files]
// A recording only replays with the engine that made it, and with the network its bots used (#260). If
// those aren't the ones in this folder, the matching version is taken from git. Exits with 1 if a file isn't valid or a
// recording doesn't match. Not part of the game: the release check ignores tools/.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const zlib = require('node:zlib');
const { execFileSync } = require('node:child_process');
require('../../recorder.js');
const { decode, parseExport, replay } = globalThis.WormRecorder;

const REPO = path.resolve(__dirname, '..', '..');

// What decides how a world plays out: the engine, what network bots see and answer, and their network.
const PARTS = ['engine.js', 'mind.js', 'mind-data.js'];

// Runs an engine.js by itself, without touching the one already loaded; with mind.js and mind-data.js if
// they are given, as the page does. Releases before 1.41.0 have only the engine.
function loadEngine(source, mind = null, data = null) {
  const window = {}, load = (text, filename) => vm.compileFunction(text, ['window'], { filename })(window);
  load(source, 'engine.js');
  if (mind && data) { load(mind, 'mind.js'); load(data, 'mind-data.js'); }
  return window.WormEngine;
}

// find(id): the engine with this identifier, from the working copy or else from git; null if neither has it.
function engines(repo = REPO) {
  const known = new Map();
  let older = null; // commits still to look at, newest first
  // read(file): its text, or an error if there is no such file.
  const add = (read, from) => {
    const [source, ...rest] = PARTS.map((file, i) => { try { return read(file); } catch (err) { if (i) return null; throw err; } });
    // With its network, and alone: that is what plays if the network can't be loaded.
    for (const E of rest.every(Boolean) ? [loadEngine(source, ...rest), loadEngine(source)] : [loadEngine(source)]) {
      if (!E.engineId) return false; // from before recordings existed
      if (!known.has(E.engineId())) known.set(E.engineId(), { E, from });
    }
    return true;
  };
  const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', maxBuffer: 64e6, stdio: ['ignore', 'pipe', 'ignore'] });
  add((file) => fs.readFileSync(path.join(repo, file), 'utf8'), 'the working copy');
  return function find(id) {
    if (!older) { try { older = git('log', '--all', '--format=%H', '--', ...PARTS).split('\n').filter(Boolean); } catch { older = []; } }
    while (!known.has(id) && older.length) {
      const commit = older.shift();
      try { git('cat-file', '-e', `${commit}:engine.js`); } catch { continue; } // deleted in that commit
      add((file) => git('show', `${commit}:${file}`), `commit ${commit.slice(0, 7)}`);
    }
    return known.get(id) || null;
  };
}

// Every recording in the file, checked. Throws if any of it isn't valid.
function readFile(file) {
  let bytes = fs.readFileSync(file);
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
    try { bytes = zlib.gunzipSync(bytes); } catch { throw new Error('Not a recordings file: the compression is damaged'); }
  }
  return parseExport(bytes.toString('utf8')).map((r, i) => {
    try { return decode(r); } catch (err) { throw new Error(`recording ${i + 1}: ${err.message}`); }
  });
}

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// Replays a file's recordings; returns how many didn't match, or throws if the file isn't valid.
function checkFile(file, find, log = console.log) {
  const recs = readFile(file).map((rec) => ({ rec, engine: find(rec.engine) }));
  // The world and habits too, before anything is replayed.
  recs.forEach(({ rec, engine }, i) => {
    if (!engine) return;
    try { engine.E.validateSnapshot(rec.world); } catch (err) { throw new Error(`recording ${i + 1}: ${err.message}`); }
    if (!engine.E.validHabits(rec.habits)) throw new Error(`recording ${i + 1}: Not a valid recording: habits`);
  });
  log(`${file}: ${recs.length} recording${recs.length === 1 ? '' : 's'}`);
  let bad = 0;
  recs.forEach(({ rec, engine }, i) => {
    const s = rec.world.settings, head = `  ${i + 1}. ${new Date(rec.date).toISOString().slice(0, 16).replace('T', ' ')}  run ${rec.run} part ${rec.part}`;
    if (!engine) {
      bad++;
      log(`${head}  NOT CHECKED: made with engine ${rec.engine}, which is not in this copy or its git history`);
      return;
    }
    const r = replay(rec, engine.E);
    if (!r.ok) bad++;
    log(`${head}  ${s.mode || 'classic'}, ${s.difficulty}, ${s.botCount} bots  ${clock(r.seconds)}  ${rec.end || 'cut off'}  ` +
      (r.ok ? `matches at all ${r.checks} checkpoints` : `DIFFERS by ${clock(r.differsBy)}, after ${r.matched} of ${r.checks} checkpoints`) +
      (engine.from === 'the working copy' ? '' : `  (engine from ${engine.from})`));
  });
  return bad;
}

if (require.main === module) {
  const files = process.argv.slice(2);
  if (!files.length) { console.error('usage: node tools/neural/replay.js <exported file> [more files]'); process.exit(2); }
  const find = engines();
  let failed = 0;
  for (const f of files) {
    try { if (checkFile(f, find)) failed++; } catch (err) { failed++; console.error(`${f}: ${err.message}`); }
  }
  process.exit(failed ? 1 : 0);
}

module.exports = { loadEngine, engines, readFile, checkFile, replay };
