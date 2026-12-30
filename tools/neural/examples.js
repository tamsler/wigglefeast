// Turns recordings into examples (#244): ten times a second of game time, what the player saw and what
// they did, and what a Hard bot would have done in their place.
const fs = require('node:fs');
const path = require('node:path');
const v8 = require('node:v8');
const { createHash } = require('node:crypto');
const { readFile, engines, replay } = require('./replay.js');
const { INPUTS, see } = require('./see.js');
const { makeRng } = require('./random.js');
const { run, serve } = require('./pool.js');

const EVERY = 0.1; // seconds between examples
const AHEAD = 0.5; // the answer to learn is the turn made within this many seconds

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
// botTurn, botBoost: the bot's choice. mass: the player's.
function collect(rec, E) {
  const list = [], brain = hardBrain(E), rng = makeRng(rec.seed);
  let next = null, open = 0, size = 0, eye = 0;
  const result = replay(rec, E, (g, u, i) => {
    const p = g.player;
    while (size + 1 < rec.sizes.length && rec.sizes[size + 1][0] <= i) size++;
    for (; open < list.length && g.time >= list[open].time + AHEAD - 1e-9; open++) list[open].turn = E.angleDiff(list[open].angle, p.angle);
    if (next === null) next = g.time;
    if (g.time < next - 1e-9) return;
    next += EVERY;
    if (g.time > next) next = g.time; // after a long step
    if (u.eye) { eye++; return; }
    const [, width, height] = rec.sizes[size] || [0, 0, 0];
    if (!width || !height) return;
    const bot = askBot(E, g, p, brain, rng);
    list.push({ time: g.time, angle: p.angle, turn: null, x: see(E, g, p, width / 2 / u.zoom, height / 2 / u.zoom), boost: u.boost, bot, mass: p.mass });
  });
  if (!result.ok) return { reason: `differs from what was recorded, ${result.differsBy.toFixed(0)} s in` };
  const used = list.slice(0, open), n = used.length;
  if (!n) return { reason: eye ? 'in eye view, which training leaves out for now' : 'too short' };
  const x = new Float32Array(n * INPUTS);
  used.forEach((e, i) => x.set(e.x, i * INPUTS));
  return {
    run: rec.run, part: rec.part, mode: rec.world.settings.mode || 'classic', difficulty: rec.world.settings.difficulty, bots: rec.world.settings.botCount,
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
function keep(file, examples) {
  const body = v8.serialize(examples), dir = path.dirname(file), start = `${examples.run}-${examples.part}-`;
  fs.mkdirSync(dir, { recursive: true });
  for (const name of fs.readdirSync(dir)) if (name.startsWith(start) && name.endsWith('.bin')) fs.rmSync(path.join(dir, name)); // from older code
  fs.writeFileSync(file + '.part', Buffer.concat([sha(body), body]));
  fs.renameSync(file + '.part', file);
}

let find = null;
function work({ rec, file }) {
  find = find || engines();
  const known = find(rec.engine);
  if (!known) return { reason: `made with engine ${rec.engine}, which is not in this copy or its git history` };
  let examples;
  try { examples = collect(rec, known.E); } catch (err) { return { reason: err.message }; } // the world in it isn't valid
  if (file && !examples.reason) keep(file, examples);
  return examples;
}

// Examples of every recording in these export files. used: as from collect(), sorted by run and part.
// left: [{ what, reason }]. dir: where to keep prepared examples, or null.
async function fromFiles(files, { dir = null, workers, log = () => {} } = {}) {
  const left = [], byId = new Map();
  for (const file of files) {
    let recs;
    try { recs = readFile(file); } catch (err) { left.push({ what: path.basename(file), reason: err.message }); continue; }
    for (const rec of recs) { // exports overlap, and one made during a run holds only its beginning
      const id = `${rec.run} ${rec.part}`, had = byId.get(id);
      if (!had || rec.data.length > had.data.length) byId.set(id, rec);
    }
  }
  const recs = [...byId.values()].sort((a, b) => (a.run < b.run ? -1 : a.run > b.run ? 1 : a.part - b.part));
  const names = recs.map((rec) => (dir ? path.join(dir, keptName(rec)) : null));
  const found = names.map((name) => (name ? readKept(name) : null));
  const todo = recs.map((_, i) => i).filter((i) => !found[i]).sort((a, b) => recs[b].data.length - recs[a].data.length); // longest first
  if (todo.length) log(`Replaying ${todo.length} recording${todo.length === 1 ? '' : 's'} ...`);
  let count = 0;
  const made = await run(__filename, todo.map((i) => ({ rec: recs[i], file: names[i] })), workers, () => log(`  ${++count} of ${todo.length}`));
  todo.forEach((i, k) => { found[i] = made[k]; });
  const used = [];
  found.forEach((e, i) => { if (e.reason) left.push({ what: `run ${recs[i].run} part ${recs[i].part}`, reason: e.reason }); else used.push(e); });
  return { used, left, replayed: todo.length };
}

module.exports = { EVERY, AHEAD, hardBrain, askBot, collect, fromFiles, work };
serve(__filename, work);
