// Turns recordings into examples (#244): ten times a second of game time, what the player saw and what
// they did, and what a Hard bot would have done in their place.
const fs = require('node:fs');
const path = require('node:path');
const v8 = require('node:v8');
const { createHash } = require('node:crypto');
const { threadId } = require('node:worker_threads');
const { readFile, engines, replay } = require('./replay.js');
const { INPUTS, see } = require('./see.js');
const { makeRng } = require('./random.js');
const { run, serve } = require('./pool.js');

const EVERY = 0.1; // seconds between examples
const AHEAD = 0.5; // the answer to learn is the turn made within this many seconds
const CAMERA = 6; // how fast the page's camera follows the head, per second (updateCamera in main.js)

// Always the same bot, so that recordings of every difficulty are compared with the same thing.
function hardBrain(E) {
  const { skill, aggro } = E.DIFFICULTY.hard, mid = ([a, b]) => (a + b) / 2, s = mid(skill);
  return { skill: s, aggro: mid(aggro), interval: 0.32 - 0.22 * s, wx: 0, wy: 0, prey: null, huntUntil: 0 };
}

// What the bot with this brain would do in worm w's place. The world stays exactly as it was.
function askBot(E, g, w, brain, rng) {
  const was = { angle: w.targetAngle, boost: w.wantBoost, ai: w.ai, rng: g.rng, difficulty: g.settings.difficulty };
  w.ai = brain; g.rng = rng; g.settings.difficulty = 'hard';
  try {
    E.botThink(w, g);
    return { turn: E.angleDiff(w.angle, w.targetAngle), boost: w.wantBoost };
  } finally {
    w.targetAngle = was.angle; w.wantBoost = was.boost; w.ai = was.ai; g.rng = was.rng; g.settings.difficulty = was.difficulty;
  }
}

// The examples of one decoded recording, played by engine E. { reason } if it can't be used.
// x: INPUTS numbers per example. turn: how far the heading turns within AHEAD. boost: 0 or 1.
// botTurn, botBoost: the bot's choice. mass: the player's. date: when this part was started.
function collect(rec, E) {
  const list = [], id = { run: rec.run, part: rec.part }, brain = hardBrain(E), rng = makeRng(rec.seed);
  let next = null, open = 0, size = 0, eye = 0, cam = null, turned = 0, last = null; // turned: all turns so far, added up
  const result = replay(rec, E, (g, u, i) => {
    const p = g.player;
    while (size + 1 < rec.sizes.length && rec.sizes[size + 1][0] <= i) size++;
    if (last) {
      const follow = 1 - E.Exact.exp(-CAMERA * last.h);
      cam.x += (p.x - cam.x) * follow; cam.y += (p.y - cam.y) * follow;
      turned += E.angleDiff(last.angle, p.angle);
    } else cam = { x: p.x, y: p.y };
    last = { h: u.h, angle: p.angle };
    for (; open < list.length && g.time >= list[open].time + AHEAD - 1e-9; open++) list[open].turn = turned - list[open].turned;
    if (next === null) next = g.time;
    if (g.time < next - 1e-9) return;
    next += EVERY;
    if (g.time > next) next = g.time; // after a long step
    if (u.eye) { eye++; return; }
    const [, width, height] = rec.sizes[size] || [0, 0, 0];
    if (!width || !height) return;
    const bot = askBot(E, g, p, brain, rng);
    list.push({ time: g.time, turned, turn: null, x: see(E, g, p, { ...cam, halfW: width / 2 / u.zoom, halfH: height / 2 / u.zoom }), boost: u.boost, bot, mass: p.mass });
  });
  if (!result.ok) return { ...id, reason: `differs from what was recorded, ${result.differsBy.toFixed(0)} s in` };
  const used = list.slice(0, open), n = used.length;
  if (!n) return { ...id, reason: eye ? 'in eye view, which training leaves out for now' : 'too short' };
  const x = new Float32Array(n * INPUTS);
  used.forEach((e, i) => x.set(e.x, i * INPUTS));
  return {
    ...id, date: rec.date, mode: rec.world.settings.mode || 'classic', difficulty: rec.world.settings.difficulty, bots: rec.world.settings.botCount,
    n, eye, x,
    turn: Float32Array.from(used, (e) => e.turn), boost: Uint8Array.from(used, (e) => e.boost),
    botTurn: Float32Array.from(used, (e) => e.bot.turn), botBoost: Uint8Array.from(used, (e) => e.bot.boost),
    mass: Float32Array.from(used, (e) => e.mass),
  };
}

// Prepared examples are kept, because replaying is slow. The name holds a fingerprint of the
// recording and of the code that makes the examples; the file starts with one of its contents.
const sha = (...parts) => { const h = createHash('sha256'); for (const p of parts) h.update(p); return h.digest(); };
const CODE = ['see.js', 'examples.js', 'random.js', 'replay.js', '../../recorder.js'].map((f) => fs.readFileSync(path.join(__dirname, f)));
const keptName = (rec) => `${rec.run}-${rec.part}-${sha(...CODE, JSON.stringify({ ...rec, data: null }), rec.data).toString('hex').slice(0, 24)}.bin`;
function readKept(file) {
  let bytes;
  try { bytes = fs.readFileSync(file); } catch { return null; }
  const body = bytes.subarray(32);
  if (bytes.length < 33 || !sha(body).equals(bytes.subarray(0, 32))) return null; // damaged
  try { return v8.deserialize(body); } catch { return null; } // written by another version of Node
}
// current: the names that still fit, one for each copy of this part of the run; what older code made is
// deleted. Two commands may do this at the same time.
function keep(file, examples, current) {
  const body = v8.serialize(examples), dir = path.dirname(file), start = `${examples.run}-${examples.part}-`;
  fs.mkdirSync(dir, { recursive: true });
  for (const name of fs.readdirSync(dir)) {
    if (!name.startsWith(start) || current.includes(name)) continue;
    const old = path.join(dir, name), unfinished = !name.endsWith('.bin'); // perhaps another command's, still being written
    if (!unfinished || Date.now() - fs.statSync(old).mtimeMs > 3600e3) fs.rmSync(old, { force: true });
  }
  const temporary = `${file}.${process.pid}-${threadId}`;
  fs.writeFileSync(temporary, Buffer.concat([sha(body), body]));
  fs.renameSync(temporary, file);
}

let find = null;
function work({ rec, file, current }) {
  find = find || engines();
  const known = find(rec.engine);
  if (!known) return { reason: `made with engine ${rec.engine}, which is not in this copy or its git history` };
  let examples;
  try { examples = collect(rec, known.E); } catch (err) { return { reason: err.message }; } // the world in it isn't valid
  if (file) { try { keep(file, examples, current); } catch (err) { console.error(`Could not keep the examples: ${err.message}`); } } // only costs time
  return examples;
}

// Examples of every recording in these export files. used: as from collect(), sorted by run and part.
// left: [{ what, reason }]. dir: where to keep prepared examples, or null.
async function fromFiles(files, { dir = null, workers, log = () => {} } = {}) {
  const left = [], byId = new Map(); // for each part of a run, its different copies, the longest first
  for (const file of files) {
    let recs;
    try { recs = readFile(file); } catch (err) { left.push({ what: path.basename(file), reason: err.message }); continue; }
    for (const rec of recs) { // exports overlap, and one made during a run holds only its beginning
      const id = `${rec.run} ${rec.part}`, copy = { rec, name: keptName(rec) };
      if (!byId.has(id)) byId.set(id, []);
      if (!byId.get(id).some((c) => c.name === copy.name)) byId.get(id).push(copy);
    }
  }
  const parts = [...byId.values()].sort(([a], [b]) => (a.rec.run < b.rec.run ? -1 : a.rec.run > b.rec.run ? 1 : a.rec.part - b.rec.part));
  for (const copies of parts) copies.sort((a, b) => b.rec.data.length - a.rec.data.length || (a.name < b.name ? -1 : 1));
  const used = [], results = parts.map(() => null), rejected = parts.map(() => []);
  let replayed = 0;
  for (let k = 0; ; k++) { // the longest copies; then, where one can't be used, the next longest
    const open = parts.flatMap((copies, i) => (k < copies.length && (!results[i] || results[i].reason) ? [i] : []));
    if (!open.length) break;
    const file = (i) => (dir ? path.join(dir, parts[i][k].name) : null), todo = [];
    const take = (i, e) => { results[i] = e; if (e.reason) rejected[i].push(e.reason); };
    for (const i of open) { const e = dir && readKept(file(i)); if (e) take(i, e); else todo.push(i); }
    todo.sort((a, b) => parts[b][k].rec.data.length - parts[a][k].rec.data.length); // the longest first, for the workers
    if (todo.length) log(`Replaying ${todo.length} recording${todo.length === 1 ? '' : 's'} ...`);
    let count = 0;
    const made = await run(__filename, todo.map((i) => ({ rec: parts[i][k].rec, file: file(i), current: parts[i].map((c) => c.name) })), workers, () => log(`  ${++count} of ${todo.length}`));
    todo.forEach((i, m) => take(i, made[m]));
    replayed += todo.length;
  }
  results.forEach((e, i) => {
    const { run: id, part } = parts[i][0].rec;
    if (!e.reason) used.push(e);
    for (const reason of rejected[i]) left.push({ what: `run ${id} part ${part}`, reason: e.reason ? reason : `${reason}; a shorter copy is used instead` });
  });
  return { used, left, replayed };
}

module.exports = { EVERY, AHEAD, hardBrain, askBot, collect, fromFiles, work };
serve(__filename, work);
