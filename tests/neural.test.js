// Training on recorded play (#244): what the network sees, the examples, the network itself, and the
// verdict on it. All in Node; the recordings are made here.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { record, exported } = require('./helpers/make-recording');
const { DIRS, BLOCKS, OWN, INPUTS, see, mirror } = require('../tools/neural/see.js');
const { EVERY, AHEAD, hardBrain, askBot, collect, fromFiles } = require('../tools/neural/examples.js');
const network = require('../tools/neural/network.js');
const { makeRng } = require('../tools/neural/random.js');
const judging = require('../tools/neural/judge.js');
const { main } = require('../tools/neural/train.js');
const E = globalThis.WormEngine, R = globalThis.WormRecorder;

const REPO = path.resolve(__dirname, '..');
const tempDir = (t) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'wigglefeast-neural-')); t.after(() => fs.rmSync(d, { recursive: true, force: true })); return d; };
const write = (dir, name, ...recs) => { const f = path.join(dir, name); fs.writeFileSync(f, exported(...recs)); return f; };
const top = () => ({ eye: false });

// --- what the player sees -----------------------------------------------------
// An empty world with the player in the middle, heading for +x.
function emptyWorld() {
  const g = new E.Game({ botCount: 30, difficulty: 'normal', mode: 'classic' }, null, { seed: 1 });
  Object.assign(g, { worms: [], food: [], specials: [], powerups: [] });
  const p = g.spawnPlayer('You', 0);
  Object.assign(p, { angle: 0, shield: 0, mass: 400, r: E.radiusFor(400), sx: [0, -10, -20], sy: [0, 0, 0] });
  p.updateBounds();
  return { g, p };
}
// A worm with its body along the given points, head first.
function addWorm(g, points, { mass = 200, angle = 0 } = {}) {
  const w = new E.Worm({ id: 50 + g.worms.length, name: 'Bot', skin: g.player.skin, mass, angle, sx: points.map((q) => q[0]), sy: points.map((q) => q[1]) });
  g.worms.push(w);
  return w;
}
const VIEW = [800, 500];
const look = (g, x = g.player.x, y = g.player.y) => see(E, g, g.player, { x, y, halfW: VIEW[0], halfH: VIEW[1] });
const block = (x, name) => [...x.subarray(BLOCKS.indexOf(name) * DIRS, (BLOCKS.indexOf(name) + 1) * DIRS)];
const own = (x, name) => x[BLOCKS.length * DIRS + OWN.indexOf(name)];
const filled = (v) => v.flatMap((q, k) => (q ? [k] : []));

test('a network sees what is around the worm, in the right direction (#244)', async (t) => {
  await t.test('nothing but itself', () => {
    const { g } = emptyWorld(), x = look(g);
    assert.equal(x.length, INPUTS);
    assert.deepEqual(filled([...x]), [BLOCKS.length * DIRS], 'only its own mass');
  });
  await t.test('a body to the side, and which head is bigger', () => {
    const { g } = emptyWorld();
    addWorm(g, [[0, 300], [0, 320], [0, 340]], { mass: 900 });
    const x = look(g), quarter = DIRS / 4;
    assert.ok(filled(block(x, 'body')).includes(quarter) && filled(block(x, 'body')).every((k) => Math.abs(k - quarter) <= 2), String(filled(block(x, 'body'))));
    assert.deepEqual([filled(block(x, 'bigger')), filled(block(x, 'smaller'))], [[quarter], []]);
    g.worms[1].mass = 100;
    assert.deepEqual([filled(block(look(g), 'bigger')), filled(block(look(g), 'smaller'))], [[], [quarter]]);
  });
  await t.test('nearer counts for more', () => {
    const at = (d) => { const { g } = emptyWorld(); addWorm(g, [[d, 0], [d + 10, 0]]); return block(look(g), 'body')[0]; };
    assert.ok(at(100) > at(400) && at(400) > 0);
  });
  await t.test('food, power-ups and special food', () => {
    for (const add of [(g) => g.food.push({ x: -200, y: 0, v: 5 }), (g) => g.powerups.push({ x: -200, y: 0 }), (g) => g.specials.push({ x: -200, y: 0, kind: Object.keys(E.SPECIALS)[0] })]) {
      const { g } = emptyWorld();
      add(g);
      assert.deepEqual(filled(block(look(g), 'food')), [DIRS / 2], 'right behind');
    }
  });
  await t.test('the wall', () => {
    const { g, p } = emptyWorld();
    p.sx = p.sx.map((x) => x + g.R - 200);
    p.updateBounds();
    const wall = filled(block(look(g), 'body'));
    assert.ok(wall.includes(0) && !wall.includes(DIRS / 2), String(wall));
    assert.ok(own(look(g), 'wall') > 0.7);
    p.sx = p.sx.map((x) => x - 610);
    assert.equal(own(look(g), 'wall'), 0, 'just outside the window');
  });
  await t.test('it turns with the worm', () => {
    const { g, p } = emptyWorld();
    addWorm(g, [[300, 0], [310, 0]]);
    p.angle = E.TAU / 4;
    assert.deepEqual(filled(block(look(g), 'smaller')), [(3 * DIRS) / 4]);
  });
  await t.test('which way a head is crossing', () => {
    const facing = (angle) => { const { g } = emptyWorld(); addWorm(g, [[300, 0], [310, 0]], { angle }); return [block(look(g), 'faceCos')[0], block(look(g), 'faceSin')[0]]; };
    const [left, right] = [facing(-E.TAU / 4), facing(E.TAU / 4)];
    assert.ok(Math.abs(left[1] + 1) < 1e-6 && Math.abs(right[1] - 1) < 1e-6, String([left, right]));
  });
});

test('a network sees nothing a player could not, and not what the player is doing (#244)', () => {
  const { g, p } = emptyWorld();
  addWorm(g, [[300, 40], [320, 60]]);
  const before = look(g);
  const out = addWorm(g, [[VIEW[0] + 60, 0], [VIEW[0] + 80, 0]], { mass: 900 });
  g.food.push({ x: 0, y: VIEW[1] + 5, v: 50 });
  assert.deepEqual(look(g), before, 'just outside the window');
  out.sx[0] = VIEW[0] - 10; out.updateBounds();
  assert.notDeepEqual(look(g), before, 'and just inside');
  out.sx[0] = VIEW[0] + 60; out.updateBounds();
  assert.notDeepEqual(look(g, p.x + 40), before, 'the window is where the camera is, not the head');
  g.worms.pop(); g.food.pop();
  Object.assign(p, { targetAngle: 2, wantBoost: true, boosting: true, turnRate: 3, speed: 500 });
  assert.deepEqual(look(g), before, 'steering, turning and boosting are left out');
});

test('a mirrored world gives mirrored numbers (#244)', () => {
  const build = (m) => {
    const { g } = emptyWorld();
    addWorm(g, [[210, 97 * m], [230, 120 * m], [260, 133 * m]], { mass: 900, angle: 0.7 * m });
    addWorm(g, [[-150, -210 * m], [-160, -240 * m]], { angle: -2 * m });
    g.food.push({ x: 90, y: -61 * m, v: 3 }, { x: -300, y: 45 * m, v: 2 });
    return look(g);
  };
  const a = build(1), b = mirror(build(-1));
  assert.ok(filled([...a]).length > 10);
  a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-6, `number ${i}: ${v} and ${b[i]}`));
  assert.deepEqual(mirror(mirror(a)), a);
});

// --- examples -----------------------------------------------------------------
test('examples are taken ten times a second, with the turn that follows (#244)', () => {
  const rec = record({ seconds: 8, input: top }), e = collect(rec, E);
  assert.equal(e.reason, undefined, 'asking the bot did not change the world: every checkpoint matches');
  const path_ = []; // the player's heading at every update
  const { seconds } = R.replay(rec, E, (g, u) => path_.push([g.time, g.player.angle, u.boost]));
  const start = path_[0][0], expected = Math.floor((seconds - AHEAD) / EVERY);
  assert.ok(Math.abs(e.n - expected) <= 2, `${e.n} examples in ${seconds.toFixed(1)} s`);
  const from = (time) => path_.find((q) => q[0] >= time - 1e-9);
  for (const k of [0, 7, 30, e.n - 1]) {
    const now = from(start + k * EVERY), later = from(now[0] + AHEAD);
    assert.ok(Math.abs(e.turn[k] - E.angleDiff(now[1], later[1])) < 1e-6, `example ${k}`);
    assert.equal(e.boost[k], now[2] ? 1 : 0);
  }
  assert.ok(e.turn.some((v) => Math.abs(v) > 0.3), 'the run has turns');
  assert.equal(e.x.length, e.n * INPUTS);
});

test('more than half a turn within the time still goes the way it went (#244)', () => {
  const g = new E.Game({ botCount: 5, difficulty: 'easy', mode: 'classic' }, null, { seed: 5 });
  Object.assign(g.spawnPlayer('You', 0).pw, { turn: 20 }); // the power-up for tight turns
  const e = collect(record({ seconds: 3, snapshot: g, spawn: null, input: (i) => ({ eye: false, boost: false, targetAngle: g.player.angle + i * 0.115 }) }), E);
  assert.ok(e.turn.some((v) => v > Math.PI), `at most ${Math.max(...e.turn)}`);
  assert.ok(e.turn.every((v) => v > 0), 'always to the same side');
});

test('the bot to compare with is always the same Hard bot (#244)', () => {
  const world = JSON.parse(JSON.stringify(new E.Game({ botCount: 40, difficulty: 'easy', mode: 'classic' }, null, { seed: 9 })));
  const load = (difficulty) => new E.Game(null, { ...world, settings: { ...world.settings, difficulty } }, { seed: 3 });
  const easy = load('easy'), hard = load('hard'), asEasy = load('easy');
  let differs = 0;
  easy.worms.forEach((w, i) => {
    const rng = easy.rng, ai = w.ai, target = w.targetAngle;
    const a = askBot(E, easy, w, hardBrain(E), makeRng(i)), b = askBot(E, hard, hard.worms[i], hardBrain(E), makeRng(i));
    assert.deepEqual(a, b, 'the same on Easy as on Hard');
    assert.deepEqual([easy.rng, w.ai, w.targetAngle, easy.settings.difficulty], [rng, ai, target, 'easy'], 'all put back');
    const v = asEasy.worms[i]; // the same brain, thinking the way bots do on Easy
    v.ai = hardBrain(E); asEasy.rng = makeRng(i);
    E.botThink(v, asEasy);
    if (Math.abs(E.angleDiff(v.angle, v.targetAngle) - a.turn) > 1e-9) differs++;
  });
  assert.ok(differs > 0, 'the difficulty does matter');
  const rec = record({ seconds: 4, input: top, difficulty: 'easy' });
  assert.deepEqual(collect(rec, E).botTurn, collect(rec, E).botTurn);
});

test('recordings that can not be used are left out, with the reason (#244)', async (t) => {
  const dir = tempDir(t), id = (run, part = 1) => ({ run, part });
  const good = record({ seconds: 4, input: top, ids: id('good') });
  const wrong = record({ seconds: 6, input: top, ids: id('wrong') });
  R.writeUpdate(R.viewOf(wrong.data), 100, { ...R.readUpdate(R.viewOf(wrong.data), 100), targetAngle: 1.5, h: 0.05 });
  const files = [
    write(dir, 'a.json', good, wrong, record({ seconds: 2, input: top, ids: { ...id('old'), engine: '0'.repeat(16) } })),
    write(dir, 'b.json', good, record({ seconds: 2, input: () => ({ eye: true }), ids: id('eye') }), record({ seconds: 2, input: top, ids: id('good', 2) })),
    path.join(dir, 'c.json'),
  ];
  fs.writeFileSync(files[2], '{}');
  const { used, left } = await fromFiles(files, { workers: 0 });
  assert.deepEqual(used.map((e) => [e.run, e.part]), [['good', 1], ['good', 2]], 'the one in both files is used once');
  const why = Object.fromEntries(left.map((l) => [l.what, l.reason]));
  assert.deepEqual(Object.keys(why).sort(), ['c.json', 'run eye part 1', 'run old part 1', 'run wrong part 1']);
  assert.match(why['c.json'], /Not a recordings file/);
  assert.match(why['run eye part 1'], /eye view/);
  assert.match(why['run old part 1'], /engine 0{16}/);
  assert.match(why['run wrong part 1'], /differs/);
  const begun = { ...good, data: good.data.slice(0, 60 * R.BYTES), checks: [[60, 1]], end: null }; // exported during the run
  const both = await fromFiles([write(dir, 'd.json', begun), files[1]], { workers: 0 });
  assert.equal(both.used[0].n, used[0].n, 'the longer one counts');
  const broken = { ...record({ seconds: 6, input: top, ids: id('good') }), checks: [[360, 1]] };
  const copies = [write(dir, 'e.json', broken), files[1]], kept = path.join(dir, 'kept');
  const third = await fromFiles(copies, { workers: 0, dir: kept });
  assert.equal(third.used[0].n, used[0].n, 'unless it can not be used and a shorter one can');
  assert.match(third.left.find((l) => l.what === 'run good part 1').reason, /differs.*shorter copy is used/, 'and the report says so');
  assert.equal(third.replayed, 4);
  const crashed = path.join(kept, 'good-1-abc.bin.1-0'), busy = path.join(kept, 'good-1-abc.bin.2-0');
  for (const f of [crashed, busy]) fs.writeFileSync(f, '');
  fs.utimesSync(crashed, 1, 1);
  const again = await fromFiles(copies, { workers: 0, dir: kept });
  assert.deepEqual([again.replayed, again.left], [0, third.left], 'every copy is remembered, also those that can not be used');
  fs.rmSync(path.join(kept, fs.readdirSync(kept).find((f) => f.startsWith('good-1-') && f.endsWith('.bin'))));
  assert.equal((await fromFiles(copies, { workers: 0, dir: kept })).replayed, 1);
  assert.deepEqual([fs.existsSync(crashed), fs.existsSync(busy)], [false, true], 'only an old unfinished file is deleted');
});

test('prepared examples are kept, and made again when they no longer fit (#244)', async (t) => {
  // In a copy of the tools, so that their code can be changed. It is not a git repository.
  const copy = path.join(tempDir(t), 'copy'), tools = path.join(copy, 'tools', 'neural'), dir = path.join(copy, 'networks', 'examples');
  fs.mkdirSync(tools, { recursive: true });
  for (const f of ['engine.js', 'recorder.js']) fs.copyFileSync(path.join(REPO, f), path.join(copy, f));
  for (const f of fs.readdirSync(path.join(REPO, 'tools', 'neural'))) fs.copyFileSync(path.join(REPO, 'tools', 'neural', f), path.join(tools, f));
  const file = write(copy, 'r.json', record({ seconds: 3, input: top, ids: { run: 'one' } }), record({ seconds: 4, input: top, ids: { run: 'two' } }));
  const script = `require(${JSON.stringify(path.join(tools, 'examples.js'))}).fromFiles([${JSON.stringify(file)}], { dir: ${JSON.stringify(dir)}, workers: +process.argv[1] })
    .then((r) => console.log(JSON.stringify([r.replayed, r.left, require('crypto').createHash('sha256').update(require('v8').serialize(r.used)).digest('hex')])))`;
  const make = (workers) => { const p = spawnSync(process.execPath, ['-e', script, String(workers)], { encoding: 'utf8' }); assert.equal(p.status, 0, p.stderr); return JSON.parse(p.stdout); };
  const [first, left, sum] = make(2);
  assert.deepEqual([first, left], [2, []]);
  assert.deepEqual(make(2), [0, [], sum], 'kept: nothing is replayed, and the examples are the same');
  const kept = fs.readdirSync(dir).map((f) => path.join(dir, f));
  assert.equal(kept.length, 2);
  const bytes = fs.readFileSync(kept[0]);
  bytes[bytes.length - 5] ^= 1;
  fs.writeFileSync(kept[0], bytes);
  assert.deepEqual(make(0), [1, [], sum], 'a damaged file is made again, and the same without workers');
  fs.appendFileSync(path.join(tools, 'see.js'), '// changed\n');
  assert.deepEqual(make(0), [2, [], sum], 'so are all of them when the code changes');
  assert.equal(fs.readdirSync(dir).length, 2, 'the outdated files are gone');
});

test('examples show the world where the camera was, which trails the head (#244)', () => {
  const rec = record({ seconds: 5, input: () => ({ eye: false, boost: false, zoom: 1.6 }) }), e = collect(rec, E);
  const seen = [];
  let cam = null, h = 0;
  R.replay(rec, E, (g, u) => {
    const p = g.player;
    if (cam) { const a = 1 - Math.exp(-6 * h); cam.x += (p.x - cam.x) * a; cam.y += (p.y - cam.y) * a; } else cam = { x: p.x, y: p.y };
    h = u.h;
    seen.push({ time: g.time, x: see(E, g, p, { ...cam, halfW: 400, halfH: 250 }), centred: see(E, g, p, { x: p.x, y: p.y, halfW: 400, halfH: 250 }) });
  });
  const k = 40, at = seen.find((s) => s.time >= seen[0].time + k * EVERY - 1e-9), got = e.x.subarray(k * INPUTS, (k + 1) * INPUTS);
  got.forEach((v, i) => assert.ok(Math.abs(v - at.x[i]) < 1e-6, `number ${i}`));
  assert.notDeepEqual(at.x, at.centred, 'it matters');
});

test('two trainings at once do not get in each other\'s way (#244)', async (t) => {
  const dir = tempDir(t), kept = path.join(dir, 'kept');
  const file = write(dir, 'r.json', ...[1, 2, 3, 4].map((i) => record({ seconds: 1, input: top, ids: { run: `run${i}` } })));
  const both = await Promise.all(Array.from({ length: 4 }, () => fromFiles([file], { dir: kept, workers: 2 })));
  for (const r of both) assert.deepEqual([r.used.length, r.left], [4, []]);
  assert.equal(fs.readdirSync(kept).length, 4, 'and nothing is left lying around');
  fs.writeFileSync(path.join(dir, 'taken'), '');
  assert.equal((await fromFiles([file], { dir: path.join(dir, 'taken'), workers: 1 })).used.length, 4, 'not being able to keep them is no reason to fail');
});

// --- the network --------------------------------------------------------------
test('the network learns from the right slopes (#244)', () => {
  const rng = makeRng(4), net = network.create(5, 2), x = Float64Array.from({ length: 5 }, () => rng() * 2 - 1);
  x[3] = 0;
  const loss = () => network.learnFrom(net, x, 9, 1, network.slopesFor(net)), slopes = network.slopesFor(net);
  network.learnFrom(net, x, 9, 1, slopes);
  let checked = 0;
  net.forEach((L, l) => {
    for (const [values, slope] of [[L.w, slopes[l].w], [L.bias, slopes[l].bias]]) for (let k = 0; k < values.length; k += 7) {
      const was = values[k], e = 1e-6;
      values[k] = was + e; const up = loss();
      values[k] = was - e; const down = loss();
      values[k] = was;
      assert.ok(Math.abs((up - down) / (2 * e) - slope[k]) < 1e-5, `layer ${l}, ${k}: ${(up - down) / (2 * e)} and ${slope[k]}`);
      if (Math.abs(slope[k]) > 1e-4) checked++;
    }
  });
  assert.ok(checked > 50, `${checked} slopes that matter`);
});

test('the network learns a rule, the same way each time, and survives writing and reading (#244)', () => {
  const rng = makeRng(8), examples = Array.from({ length: 1500 }, () => { const x = Float32Array.from({ length: 4 }, () => rng() * 2 - 1); return { x, turn: x[0] > 0 ? 1 : -1, boost: x[1] > 0 ? 1 : 0 }; });
  const learn = (seed) => network.train(examples.slice(0, 1200), { inputs: 4, passes: 15, seed }), net = learn(1);
  const right = examples.slice(1200).filter((e) => { const a = network.answer(net, e.x); return Math.sign(a.turn) === e.turn && a.boost > 0.5 === (e.boost === 1); }).length;
  assert.ok(right > 270, `${right} of 300 unseen ones`);
  const text = network.write(net, { inputs: 4 });
  assert.equal(network.write(learn(1), { inputs: 4 }), text);
  assert.notEqual(network.write(learn(2), { inputs: 4 }), text);
  for (const e of examples.slice(0, 5)) assert.deepEqual(network.answer(network.read(text), e.x), network.answer(net, e.x));
  for (const bad of ['{}', 'null', text.replace('"v":1', '"v":2'), text.replace(/"w":"..../, '"w":"'), text.replace('-2.2', '-2.3')]) assert.throws(() => network.read(bad));
});

// --- the verdict --------------------------------------------------------------
// Made-up examples. rule: the player turns to the side with the food; otherwise at random.
function madeUp({ runs, each = 100, rule, seed = 1, parts = 1 }) {
  const rng = makeRng(seed), out = [];
  for (let r = 0; r < runs; r++) for (let part = 1; part <= parts; part++) {
    const e = { run: `run${r}`, part, mode: 'classic', difficulty: r % 2 ? 'hard' : 'easy', n: each, eye: 0, x: new Float32Array(each * INPUTS), turn: new Float32Array(each), boost: new Uint8Array(each), botTurn: new Float32Array(each), botBoost: new Uint8Array(each), mass: new Float32Array(each).fill(500) };
    for (let i = 0; i < each; i++) {
      const right = rng() < 0.5, straight = rng() < 0.4;
      e.x[i * INPUTS + DIRS + (right ? 6 : DIRS - 6)] = 0.5 + rng() / 2; // food to one side
      if (straight) e.x[i * INPUTS] = 1;
      e.turn[i] = rule ? (straight ? 0 : right ? 1 : -1) : [0, 1, -1][Math.floor(rng() * 3)];
      e.botTurn[i] = rng() * 2 - 1;
      e.boost[i] = rng() < 0.5 ? 1 : 0;
    }
    out.push(e);
  }
  return out;
}
const quick = { ...judging.BAR, minutes: 1 };

test('a run is never on both sides of a split (#244)', () => {
  const d = judging.gather(madeUp({ runs: 7, each: 20, parts: 2, rule: true })), groups = judging.groupRuns(d);
  assert.equal(d.runs.length, 7, 'two parts are one run');
  assert.equal(groups.length, 5);
  assert.deepEqual(groups.flat().sort(), [0, 1, 2, 3, 4, 5, 6]);
  // The tested runs have no say in how long to train: without them the answer is the same.
  const others = groups.slice(1).flat(), passes = judging.choosePasses(d, others, 3);
  for (let i = 0; i < d.n; i++) if (groups[0].includes(d.run[i])) d.turn[i] = -d.turn[i];
  assert.equal(judging.choosePasses(d, others, 3), passes);
});

test('nothing about the tested runs reaches the training (#244)', async () => {
  // Every run has its own sign, and always the same turn. The sign says nothing about other runs, so
  // only a network that has seen a run can do well on it.
  const turns = [1, -1, 1, -1, -1, 1, -1, 1, 1, -1], parts = madeUp({ runs: 10, each: 60, rule: true });
  parts.forEach((p, r) => { p.x.fill(0); for (let i = 0; i < p.n; i++) { p.x[i * INPUTS + 2 + 2 * r + (r > 6 ? 1 : 0)] = 1; p.turn[i] = turns[r]; } });
  const r = await judging.judge(parts, { bar: quick });
  assert.ok(r.heading.value < 40 && r.sides.value < 25, // about 100 and 50 with a leak
    JSON.stringify([r.heading, r.sides]));
  // How long to train and how often each turn comes are the same, whatever the tested runs hold.
  const d = judging.gather(madeUp({ runs: 6, each: 250, rule: true })), job = { d, runs: [1, 2, 3, 4], test: [0, 5], seed: 1 };
  const rng = makeRng(5);
  for (let i = 0; i < d.n; i++) if (![0, 5].includes(d.run[i])) d.turn[i] = [0, 1, -1][Math.floor(rng() * 3)]; // only the tested runs follow a rule
  const passes = judging.choosePasses(d, job.runs, 1);
  assert.notEqual(judging.choosePasses(d, [...job.runs, ...job.test], 1), passes, 'they would change the answer');
  assert.equal(judging.work(job).passes, passes);
  for (let i = 0; i < d.n; i++) d.turn[i] = [0, 5].includes(d.run[i]) ? 1 : 0;
  const { overall, bySize } = judging.work(job), never = 1 / (1000 + network.CLASSES); // 1000 examples to learn from, none with this turn
  assert.ok(overall.every((v) => Math.abs(v + Math.log(never)) < 1e-9), String(overall[0]));
  assert.ok(bySize.every((v) => Math.abs(v + Math.log((20 * never) / 1020)) < 1e-9), String(bySize[0]));
});

test('the range comes from drawing whole runs anew (#244)', () => {
  const runs = [1, 2, 3, 4, 5, 6].map((v) => ({ n: 10, loss: v, overall: 10, bySize: 11, sharp: 10, side: 5 + v / 2, bot: 5, boost: 0, usualBoost: 0 }));
  const of = (s) => s.loss, mixed = judging.range(runs, of), same = judging.range(runs.map(() => runs[0]), of);
  assert.equal(mixed.value, 21);
  assert.ok(mixed.lo < 17 && mixed.lo >= 6 && mixed.hi > 25 && mixed.hi <= 36, JSON.stringify(mixed));
  assert.deepEqual(same, { value: 6, lo: 6, hi: 6 });
});

test('every test averages three networks with different starts (#244)', () => {
  const d = judging.gather(madeUp({ runs: 3, each: 60, rule: true })), job = { d, runs: [0, 1], passes: 3 };
  const nets = [1, 1001, 2001].map((seed) => judging.work({ ...job, seed }).net), { list, loss } = judging.work({ ...job, seed: 1, test: [2] });
  list.forEach((i, k) => {
    const x = d.x.subarray(i * INPUTS, (i + 1) * INPUTS), each = nets.map((net) => -Math.log(network.answer(net, x).turns[network.classOf(d.turn[i])]));
    assert.ok(Math.abs((each[0] + each[1] + each[2]) / 3 - loss[k]) < 1e-9, `example ${i}: ${each} and ${loss[k]}`);
  });
});

test('the network and the bot are scored by the same rule (#244)', () => {
  const { sideScore } = judging;
  assert.deepEqual([sideScore(0.3, 1), sideScore(-0.3, 1), sideScore(0.3, -1), sideScore(-2, -1), sideScore(0.01, 1), sideScore(-0.01, 1)], [1, 0, 0, 1, 0.5, 0.5]);
});

test('the verdict follows the bar (#244)', () => {
  const { decide, BAR } = judging, ok = { value: 15, lo: 11, hi: 19 };
  const say = (o) => decide({ runs: 10, minutes: 60, heading: ok, sides: ok, ...o }).verdict;
  assert.deepEqual([BAR.runs, BAR.minutes, BAR.heading, BAR.sides, BAR.sidesMean], [10, 60, 2, 5, 10], 'the bar in the guide');
  assert.equal(say({}), 'go on');
  assert.equal(say({ runs: 9 }), 'record more');
  assert.equal(say({ minutes: 59 }), 'record more');
  assert.equal(say({ sides: { value: 9, lo: 6, hi: 12 } }), 'record more', 'too little on average');
  assert.equal(say({ sides: { value: 12, lo: 4, hi: 20 } }), 'record more', 'the range reaches below');
  assert.equal(say({ heading: { value: 3, lo: 1, hi: 5 } }), 'record more');
  assert.equal(say({ heading: { value: 1, lo: 0, hi: 1.9 } }), 'stop');
  assert.equal(say({ sides: { value: 1, lo: -3, hi: 4 } }), 'stop');
  assert.equal(say({ sides: { value: 1, lo: -9, hi: 11 } }), 'record more', 'a wide range never stops it');
  assert.equal(say({ sides: { value: NaN, lo: NaN, hi: NaN } }), 'record more', 'no sharp turns at all');
});

test('a rule is found, and none is made up (#244)', async (t) => {
  await t.test('a rule', async () => {
    const r = await judging.judge(madeUp({ runs: 12, rule: true }), { bar: quick });
    assert.equal(r.verdict, 'go on', JSON.stringify([r.heading, r.sides]));
    assert.ok(r.sides.value > 35 && r.shares.length === 3);
    assert.deepEqual(r.bySettings.map(([k]) => k), ['classic, easy', 'classic, hard']);
  });
  await t.test('a rule that the bot knows too', async () => {
    const parts = madeUp({ runs: 12, rule: true });
    for (const p of parts) p.botTurn = Float32Array.from(p.turn);
    const r = await judging.judge(parts, { bar: quick });
    assert.equal(r.all.bot, r.all.sharp, 'the bot is always right');
    assert.ok(r.sides.value <= 0 && r.verdict === 'stop', JSON.stringify(r.sides));
  });
  await t.test('no rule', async () => {
    for (const seed of [2, 3]) assert.notEqual((await judging.judge(madeUp({ runs: 12, rule: false, seed }), { bar: quick })).verdict, 'go on');
  });
  await t.test('one run', async () => {
    const r = await judging.judge(madeUp({ runs: 1, rule: true }), { bar: quick });
    assert.deepEqual([r.verdict, r.judged], ['record more', false]);
  });
});

test('the command writes a network and a report, the same each time, where git ignores them (#244)', async (t) => {
  const dir = tempDir(t), log = () => {};
  const files = [write(dir, 'r.json', record({ seconds: 5, input: top, ids: { run: 'one' } }), record({ seconds: 6, input: top, ids: { run: 'two' } }))];
  const out = path.join(dir, 'networks'), read = (f) => fs.readFileSync(path.join(out, f), 'utf8');
  const text = await main(files, { dir: out, log });
  assert.match(text, /^Recordings: 2 used, 0 left out\nData: 2 runs, 0:\d\d of play/);
  assert.match(text, /Verdict: RECORD MORE/);
  assert.equal(read('report.txt'), text);
  const first = read('network.json');
  assert.equal(network.read(first)[0].inputs, INPUTS);
  fs.rmSync(out, { recursive: true });
  assert.equal(await main(files, { dir: out, log, workers: 0 }), text);
  assert.equal(read('network.json'), first);
  assert.equal(await main([path.join(dir, 'none.json')], { dir: out, log }), null, 'nothing to train on');
  for (const f of ['networks/network.json', 'networks/examples/x.bin', 'recordings/x.json.gz']) assert.equal(spawnSync('git', ['-C', REPO, 'check-ignore', '-q', f]).status, 0, f);
});
