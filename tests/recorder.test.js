// Recordings of the player's runs (#242): the format, its checks, and exact replay. Recording in the
// page itself is tested in tests/browser/recording.test.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const { execFileSync, spawnSync } = require('node:child_process');
require('../engine.js');
require('../recorder.js');
const E = globalThis.WormEngine, { CFG } = E, R = globalThis.WormRecorder;
const { loadEngine, engines, checkFile } = require('../tools/neural/replay.js');

const SOURCE = fs.readFileSync(path.join(__dirname, '..', 'engine.js'), 'utf8');
const clone = (o) => JSON.parse(JSON.stringify(o));

// Records a run the way the page does, without the page: the world's own snapshot, loaded again.
function record({ seconds = 12, snapshot = null, spawn = { name: 'You', skin: 0 }, end = null, engine = E, difficulty = 'normal' } = {}) {
  const world = clone(snapshot || new engine.Game({ botCount: 10, difficulty, mode: 'classic' }, null, { seed: 5 }));
  const habits = { v: 1, away: 3, toward: 1, straight: 0, boost: 1, still: 3 };
  const g = new engine.Game(null, world, { seed: 77, habits: { ...habits } });
  if (spawn) g.spawnPlayer(spawn.name, spawn.skin);
  const n = seconds * 60, data = new Uint8Array(n * R.BYTES), view = R.viewOf(data), checks = [];
  let i = 0, last = null;
  g.on('death', (e) => { if (e.victim.isPlayer) last = e.cause === 'time' ? 'time' : 'died'; });
  for (; i < n && !last; i++) {
    const u = { h: 1 / 60 + (i % 7) * 1e-4, targetAngle: Math.sin(i / 40) * 3, zoom: 0.8, boost: i % 90 < 20, eye: i > 300, steering: i % 2 ? 'keys' : 'touch' };
    R.writeUpdate(view, i, u);
    g.player.targetAngle = u.targetAngle;
    g.player.wantBoost = u.boost;
    g.update(u.h);
    if ((i + 1) % 300 === 0) checks.push([i + 1, R.checkpoint(g)]);
  }
  if (!checks.length || checks[checks.length - 1][0] !== i) checks.push([i, R.checkpoint(g)]);
  return { v: 1, engine: engine.engineId(), date: 1.7e12, run: 'abc123', part: 1, seed: 77, habits, spawn, world, sizes: [[0, 1280, 800]], checks, end: last || end, data: data.slice(0, i * R.BYTES) };
}
const exported = (...recs) => JSON.stringify({ app: 'wigglefeast', kind: 'recordings', v: 1, recordings: recs.map(R.encode) });

test('the engine identifies itself by its source (#242)', () => {
  assert.match(E.engineId(), /^[0-9a-f]{16}$/);
  assert.equal(loadEngine(SOURCE).engineId(), E.engineId(), 'loaded another way, still the same');
  assert.notEqual(loadEngine(SOURCE.replace('BASE_SPEED: 230', 'BASE_SPEED: 231')).engineId(), E.engineId());
});

test('a recording survives encoding and decoding unchanged (#242)', () => {
  const rec = record();
  assert.deepEqual(R.decode(clone(R.encode(rec))), rec);
  const u = R.readUpdate(R.viewOf(rec.data), 301);
  assert.deepEqual([u.boost, u.eye, u.steering, u.targetAngle], [301 % 90 < 20, true, 'keys', Math.sin(301 / 40) * 3]);
  assert.ok(Math.abs(u.zoom - 0.8) < 1e-6);
});

test('damaged recordings are refused (#242)', () => {
  const good = clone(R.encode(record({ seconds: 6 })));
  assert.doesNotThrow(() => R.decode(good));
  const patch = (o, v) => { const b = Buffer.from(good.data, 'base64'); 'f64' in v ? b.writeDoubleLE(v.f64, o) : b.writeUInt8(v.u8, o); return b.toString('base64'); };
  const bad = {
    'no object': () => null,
    'format version': (r) => { r.v = 2; },
    engine: (r) => { r.engine = '--upload-pack=x'; },
    'run id': (r) => { r.run = '<b>'; },
    part: (r) => { r.part = 0; },
    seed: (r) => { r.seed = -1; },
    spawn: (r) => { r.spawn = { name: 5, skin: 0 }; },
    end: (r) => { r.end = 'won'; },
    'cut-off data': (r) => { r.data = Buffer.from(r.data, 'base64').subarray(0, 100).toString('base64'); },
    'no data': (r) => { r.data = ''; },
    'data that is not base64': (r) => { r.data = '***'; },
    'a huge time step': (r) => { r.data = patch(0, { f64: 1e9 }); },
    'a heading that is not a number': (r) => { r.data = patch(8, { f64: NaN }); },
    'an unknown way of steering': (r) => { r.data = patch(20, { u8: 0xff }); },
    'a checkpoint past the end': (r) => { r.checks[r.checks.length - 1][0] = 1e6; },
    'no checkpoints': (r) => { r.checks = []; },
    'window size': (r) => { r.sizes = [[0, 'wide', 2]]; },
    world: (r) => { r.world = null; },
  };
  for (const [what, change] of Object.entries(bad)) {
    const r = clone(good), out = change(r);
    assert.throws(() => R.decode(out === null ? null : r), /Not a valid recording/, what);
  }
  const extra = R.decode({ ...good, note: 'x' });
  assert.ok(!('note' in extra), 'unknown fields are dropped');
});

test('replays match at every checkpoint (#242)', async (t) => {
  const check = (rec) => { const r = R.replay(R.decode(clone(R.encode(rec)))); assert.deepEqual([r.ok, r.matched], [true, rec.checks.length], JSON.stringify(r)); return r; };
  await t.test('a new world', () => { assert.ok(check(record({ seconds: 20 })).seconds > 3); });
  await t.test('a world that has been running, on hard', () => {
    const g = new E.Game({ botCount: 20, difficulty: 'hard', mode: 'classic' }, null, { seed: 9 });
    for (let i = 0; i < 900; i++) g.update(1 / 60);
    check(record({ snapshot: g, difficulty: 'hard' }));
  });
  await t.test('a resumed run, with the player already in the world', () => {
    const g = new E.Game({ botCount: 10, difficulty: 'easy', mode: 'survival' }, null, { seed: 3 });
    g.spawnPlayer('You', 2);
    for (let i = 0; i < 60; i++) g.update(1 / 60);
    check(record({ snapshot: g, spawn: null }));
  });
  await t.test('a Timed match that runs out the clock', () => {
    const g = new E.Game({ botCount: 5, difficulty: 'easy', mode: 'timed' }, null, { seed: 4 });
    g.spawnPlayer('You', 0);
    g.worms = [g.player]; // nobody to run into
    g.player.x = g.player.y = 0;
    g.time += CFG.TIMED_LENGTH - 2;
    assert.equal(check(record({ snapshot: g, spawn: null })).end, 'time');
  });
  await t.test('a run that was quit, and one that was cut off', () => {
    assert.equal(check(record({ seconds: 1, end: 'quit' })).end, 'quit');
    assert.equal(check(record({ seconds: 1 })).end, null);
  });
});

test('a replay that goes differently is caught at the next checkpoint (#242)', () => {
  const rec = record({ seconds: 2, end: 'quit' }), long = record({ seconds: 14 });
  for (const r of [rec, long]) {
    const view = R.viewOf(r.data);
    view.setUint8(60 * R.BYTES + 20, view.getUint8(60 * R.BYTES + 20) ^ 1); // boost in one single update
    const out = R.replay(r);
    assert.deepEqual([out.ok, out.matched], [false, 0]);
    assert.ok(out.differsBy > 1 && out.differsBy < 5.5, `noticed after ${out.differsBy} s`);
  }
});

test('the replay tool (#242)', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wigglefeast-recordings-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const tool = (...files) => spawnSync(process.execPath, [path.join(__dirname, '..', 'tools', 'neural', 'replay.js'), ...files], { encoding: 'utf8' });
  const file = (name, content) => { const f = path.join(dir, name); fs.writeFileSync(f, content); return f; };

  await t.test('good files, compressed or not', () => {
    const text = exported(record(), record({ seconds: 2, end: 'quit' }));
    const r = tool(file('a.json', text), file('b.json.gz', zlib.gzipSync(text)));
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout.match(/matches at all/g).length, 4, r.stdout);
  });
  await t.test('a recording that does not match', () => {
    const rec = record({ seconds: 2 });
    rec.checks[0][1] ^= 1; rec.checks[0][1] >>>= 0;
    const r = tool(file('c.json', exported(rec)));
    assert.equal(r.status, 1);
    assert.match(r.stdout, /DIFFERS/);
  });
  await t.test('files that are not recordings', () => {
    const world = clone(record({ seconds: 1 }));
    const broken = R.encode({ ...record({ seconds: 1 }) });
    broken.world = { ...world.world, worms: 'none' };
    const files = {
      'not JSON': 'hello', 'a saved game': JSON.stringify({ app: 'wigglefeast', kind: 'save', v: 1 }), 'cut-off gzip': zlib.gzipSync(exported(record({ seconds: 1 }))).subarray(0, 500),
      'one bad recording after a good one': JSON.stringify({ app: 'wigglefeast', kind: 'recordings', v: 1, recordings: [R.encode(record({ seconds: 1 })), { v: 1 }] }),
      'an invalid world': JSON.stringify({ app: 'wigglefeast', kind: 'recordings', v: 1, recordings: [broken] }),
    };
    for (const [what, content] of Object.entries(files)) {
      const r = tool(file('bad', content));
      assert.equal(r.status, 1, what);
      assert.ok(r.stderr.length > 10 && !/ {2}at /.test(r.stderr), `${what}: a plain message, got ${r.stderr}`);
      assert.equal(r.stdout, '', `${what}: nothing is replayed`);
    }
  });
  await t.test('a recording from an earlier engine is replayed with that engine', () => {
    const repo = path.join(dir, 'repo');
    fs.mkdirSync(repo);
    const git = (...args) => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...args], { stdio: 'pipe' });
    git('init', '-q');
    const older = SOURCE.replace('BASE_SPEED: 230', 'BASE_SPEED: 200');
    for (const [i, src] of ['var old = 1;\nwindow.WormEngine = {};', older, SOURCE].entries()) {
      fs.writeFileSync(path.join(repo, 'engine.js'), src);
      git('add', 'engine.js');
      git('commit', '-qm', `v${i}`);
    }
    const lines = [];
    const rec = record({ engine: loadEngine(older) });
    assert.equal(checkFile(file('d.json', exported(rec)), engines(repo), (l) => lines.push(l)), 0, lines.join('\n'));
    assert.match(lines[1], /matches at all .*engine from commit/);
    rec.engine = '0123456789abcdef';
    lines.length = 0;
    assert.equal(checkFile(file('e.json', exported(rec)), engines(repo), (l) => lines.push(l)), 1);
    assert.match(lines[1], /NOT CHECKED/);
  });
});
