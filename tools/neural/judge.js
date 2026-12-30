// Trains networks on recorded play and judges them on runs they have never seen (#244).
const { EVERY } = require('./examples.js');
const { INPUTS, mirror } = require('./see.js');
const { CLASSES, classOf, train, answer } = require('./network.js');
const { makeRng } = require('./random.js');
const { run, serve } = require('./pool.js');

// The bar for the verdict, fixed before there were results. Changing it takes a pull request.
const BAR = {
  runs: 10, minutes: 60, // less than this is too little to judge
  heading: 2, // percent: how much lower the loss must be than that of the frequencies
  sides: 5, sidesMean: 10, // points: how much more often the right side than a Hard bot, for the whole range and on average
};
const SHARP = 0.55; // a turn of more than this within AHEAD is a sharp one
const STRAIGHT = 0.05; // an answer this close to straight ahead takes no side
const GROUPS = 5, MAX_PASSES = 20, PATIENCE = 4, USUAL_PASSES = 6;
const STARTS = 3; // networks with different random starts for each test; their scores are averaged
const SHARES = [0.25, 0.5, 1]; // of the runs to train on, to see whether more of them help

// The same rule for the network and the bot: 1 for the right side, 0 for the wrong one, half for neither.
const sideScore = (said, turn) => (Math.abs(said) < STRAIGHT ? 0.5 : Math.sign(said) === Math.sign(turn) ? 1 : 0);
const sizeOf = (mass) => Math.min(4, Math.max(0, Math.floor(Math.log10(mass)) - 1));
const SIZES = ['under 100', '100 to 1,000', '1,000 to 10,000', '10,000 to 100,000', 'over 100,000'];

const shuffled = (list, rng) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// All examples in shared memory, so that every worker can read them without a copy. run: the index of
// each example's run in `runs`; all parts of a run have the same one.
function gather(parts) {
  const n = parts.reduce((s, p) => s + p.n, 0), runs = [...new Set(parts.map((p) => p.run))];
  const floats = (k) => new Float32Array(new SharedArrayBuffer(k * 4));
  const d = { n, runs, x: floats(n * INPUTS), mirrored: floats(n * INPUTS), turn: floats(n), mass: floats(n), botTurn: floats(n), boost: new Uint8Array(new SharedArrayBuffer(n)), run: new Uint32Array(new SharedArrayBuffer(n * 4)), part: new Uint32Array(n) };
  let at = 0;
  parts.forEach((p, k) => {
    d.x.set(p.x, at * INPUTS); d.turn.set(p.turn, at); d.boost.set(p.boost, at); d.mass.set(p.mass, at); d.botTurn.set(p.botTurn, at);
    d.run.fill(runs.indexOf(p.run), at, at + p.n); d.part.fill(k, at, at + p.n);
    at += p.n;
  });
  for (let i = 0; i < n; i++) d.mirrored.set(mirror(d.x.subarray(i * INPUTS, (i + 1) * INPUTS)), i * INPUTS);
  return d;
}

// Splits the runs into groups of about the same length. Every run is in exactly one.
function groupRuns(d, count = GROUPS) {
  const length = new Array(d.runs.length).fill(0);
  for (let i = 0; i < d.n; i++) length[d.run[i]]++;
  const groups = Array.from({ length: Math.min(count, d.runs.length) }, () => ({ runs: [], n: 0 }));
  for (const r of d.runs.map((_, i) => i).sort((a, b) => length[b] - length[a] || a - b)) {
    const g = groups.reduce((a, b) => (b.n < a.n ? b : a));
    g.runs.push(r); g.n += length[r];
  }
  return groups.map((g) => g.runs);
}

const ofRuns = (d, runs) => { const set = new Set(runs), out = []; for (let i = 0; i < d.n; i++) if (set.has(d.run[i])) out.push(i); return out; };
const xOf = (d, i) => d.x.subarray(i * INPUTS, (i + 1) * INPUTS);
const toTrain = (d, runs) => ofRuns(d, runs).flatMap((i) => [
  { x: xOf(d, i), turn: d.turn[i], boost: d.boost[i] },
  { x: d.mirrored.subarray(i * INPUTS, (i + 1) * INPUTS), turn: -d.turn[i], boost: d.boost[i] },
]);
function headingLoss(net, d, list) {
  let sum = 0;
  for (const i of list) sum -= Math.log(Math.max(1e-12, answer(net, xOf(d, i)).turns[classOf(d.turn[i])]));
  return sum / list.length;
}

// How many passes are best, judged on some of the training runs held back for this. The runs the
// network is tested on have no say in it.
function choosePasses(d, runs, seed) {
  if (runs.length < 2) return USUAL_PASSES;
  const mixed = shuffled(runs, makeRng(seed)), held = ofRuns(d, mixed.slice(0, Math.ceil(runs.length / 4)));
  let best = Infinity, at = USUAL_PASSES;
  train(toTrain(d, mixed.slice(Math.ceil(runs.length / 4))), {
    inputs: INPUTS, passes: MAX_PASSES, seed,
    afterPass(net, pass) { const loss = headingLoss(net, d, held); if (loss < best) { best = loss; at = pass; } return pass - at < PATIENCE; },
  });
  return at;
}

// How often each turn comes, overall and by the size of the worm, learned from the training runs.
function frequencies(d, list) {
  const all = new Float64Array(CLASSES).fill(1), sizes = SIZES.map(() => new Float64Array(CLASSES));
  let boosts = 0;
  for (const i of list) { const c = classOf(d.turn[i]); all[c]++; sizes[sizeOf(d.mass[i])][c]++; boosts += d.boost[i]; }
  const total = list.length + CLASSES, overall = all.map((v) => v / total);
  return { overall, bySize: sizes.map((s) => { const n = s.reduce((a, b) => a + b, 0); return s.map((v, c) => (v + 20 * overall[c]) / (n + 20)); }), boost: boosts * 2 >= list.length ? 1 : 0 };
}

// A worker's job. With `test`: trains on some runs and answers for others. Without: trains on all.
function work({ d, runs, test, seed, passes }) {
  const count = passes || choosePasses(d, runs, seed);
  const examples = toTrain(d, runs), start = (k) => train(examples, { inputs: INPUTS, passes: count, seed: seed + 1000 * k });
  if (!test) return { net: start(0), passes: count };
  const nets = Array.from({ length: STARTS }, (_, k) => start(k)), mean = (list) => list.reduce((s, v) => s + v, 0) / list.length;
  const usual = frequencies(d, ofRuns(d, runs)), list = ofRuns(d, test);
  const out = { list, passes: count, loss: [], overall: [], bySize: [], side: [], boost: [], usualBoost: [] };
  for (const i of list) {
    const said = nets.map((net) => answer(net, xOf(d, i))), c = classOf(d.turn[i]);
    out.loss.push(mean(said.map((a) => -Math.log(Math.max(1e-12, a.turns[c])))));
    out.overall.push(-Math.log(usual.overall[c]));
    out.bySize.push(-Math.log(usual.bySize[sizeOf(d.mass[i])][c]));
    out.side.push(mean(said.map((a) => sideScore(a.turn, d.turn[i]))));
    out.boost.push(mean(said.map((a) => ((a.boost > 0.5 ? 1 : 0) === d.boost[i] ? 1 : 0))));
    out.usualBoost.push(usual.boost === d.boost[i] ? 1 : 0);
  }
  return out;
}

// Sums for each run (or whatever `keyOf` says) over the examples that were tested.
const KEYS = ['n', 'loss', 'overall', 'bySize', 'sharp', 'side', 'bot', 'boost', 'usualBoost'];
function tally(d, tested, keyOf = (i) => d.run[i]) {
  const sums = new Map();
  for (const t of tested) t.list.forEach((i, k) => {
    const key = keyOf(i);
    if (!sums.has(key)) sums.set(key, Object.fromEntries(KEYS.map((name) => [name, 0])));
    const s = sums.get(key);
    s.n++; s.loss += t.loss[k]; s.overall += t.overall[k]; s.bySize += t.bySize[k]; s.boost += t.boost[k]; s.usualBoost += t.usualBoost[k];
    if (Math.abs(d.turn[i]) > SHARP) { s.sharp++; s.side += t.side[k]; s.bot += sideScore(d.botTurn[i], d.turn[i]); }
  });
  return sums;
}
const total = (list) => Object.fromEntries(KEYS.map((name) => [name, list.reduce((s, r) => s + r[name], 0)]));
// Compared with the frequencies that predict better, overall or by size.
const headingGain = (s) => 100 * (1 - s.loss / Math.min(s.overall, s.bySize));
const sidesGain = (s) => (100 * (s.side - s.bot)) / s.sharp;

// The value over all runs, and the range that holds 90% of the values when whole runs are drawn anew.
function range(perRun, of, draws = 2000) {
  const rng = makeRng(90), values = [];
  for (let k = 0; k < draws; k++) values.push(of(total(perRun.map(() => perRun[Math.floor(rng() * perRun.length)]))));
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  const at = (q) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] : NaN);
  return { value: of(total(perRun)), lo: at(0.05), hi: at(0.95) };
}

function decide({ runs, minutes, heading, sides }, bar = BAR) {
  if (runs < bar.runs || minutes < bar.minutes) return { verdict: 'record more', why: `too little to judge yet: it takes at least ${bar.runs} runs and ${bar.minutes} minutes` };
  if (heading.lo > bar.heading && sides.lo > bar.sides && sides.value >= bar.sidesMean) return { verdict: 'go on', why: 'it predicts unseen runs clearly better than the frequencies and a Hard bot' };
  if (heading.hi < bar.heading) return { verdict: 'stop', why: 'it hardly predicts better than how often each turn comes' };
  if (sides.hi < bar.sides) return { verdict: 'stop', why: 'in sharp turns it is hardly better than a Hard bot' };
  return { verdict: 'record more', why: 'the result is not clear either way' };
}

// parts: examples as from fromFiles(). Returns everything the report shows, and the network trained on all runs.
async function judge(parts, { workers, bar = BAR, log = () => {} } = {}) {
  const d = gather(parts), groups = groupRuns(d), minutes = (d.n * EVERY) / 60;
  const shared = { ...d, part: null }, jobs = [];
  if (groups.length > 1) groups.forEach((test, g) => {
    const others = shuffled(groups.flatMap((runs, k) => (k === g ? [] : runs)), makeRng(g + 1));
    const counts = new Set();
    for (const share of [...SHARES].reverse()) {
      const count = Math.max(1, Math.round(others.length * share));
      jobs.push({ share, group: g, again: counts.has(count), job: { d: shared, runs: others.slice(0, count), test, seed: g + 1 } });
      counts.add(count);
    }
  });
  log('Training ...');
  const fresh = jobs.filter((j) => !j.again), results = await run(__filename, fresh.map((j) => j.job), workers);
  fresh.forEach((j, i) => { j.result = results[i]; });
  const testedWith = (share) => jobs.filter((j) => j.share === share).map((j) => j.result);
  const passes = fresh.filter((j) => j.share === 1).map((j) => j.result.passes).sort((a, b) => a - b);
  const [{ net, passes: used }] = await run(__filename, [{ d: shared, runs: d.runs.map((_, i) => i), seed: 1, passes: passes[passes.length >> 1] || USUAL_PASSES }], workers);

  const out = { runs: d.runs.length, minutes, examples: d.n, net, passes: used, judged: jobs.length > 0 };
  if (!out.judged) return { ...out, verdict: 'record more', why: 'one run alone can\'t be judged: there is no unseen one' };
  const perRun = [...tally(d, testedWith(1)).entries()].sort((a, b) => a[0] - b[0]).map(([, s]) => s);
  out.all = total(perRun);
  out.heading = range(perRun, headingGain);
  out.sides = range(perRun, sidesGain);
  // Only shares that every group could really train with.
  out.shares = SHARES.filter((share) => jobs.filter((j) => j.share === share).every((j) => !j.again)).map((share) => {
    const s = total([...tally(d, testedWith(share)).values()]);
    return { share, heading: headingGain(s), sides: sidesGain(s) };
  });
  const by = (keyOf) => [...tally(d, testedWith(1), keyOf).entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  out.bySettings = by((i) => { const p = parts[d.part[i]]; return `${p.mode}, ${p.difficulty}`; });
  out.bySize = by((i) => sizeOf(d.mass[i])).map(([k, s]) => [SIZES[k], s]);
  return Object.assign(out, decide(out, bar));
}

module.exports = { BAR, SHARP, STRAIGHT, sideScore, gather, groupRuns, choosePasses, range, decide, judge, work };
serve(__filename, work);
