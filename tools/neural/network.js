// A small neural network and its training, in plain JavaScript (#244). It answers two things: which
// of CLASSES turns comes next, and whether to boost.
//
// Every layer is { inputs, outputs, w, bias }: output j is the sum over i of x[i] * w[i * outputs + j],
// plus bias[j]. Between layers, negative values become 0.
const { makeRng } = require('./random.js');

// The turns, in radians: class c lies between EDGES[c - 1] and EDGES[c]. Finer around straight ahead.
const EDGES = [-2.2, -1.4, -0.9, -0.55, -0.3, -0.15, -0.05, 0.05, 0.15, 0.3, 0.55, 0.9, 1.4, 2.2];
const MIDDLES = [-2.7, -1.8, -1.15, -0.725, -0.425, -0.225, -0.1, 0, 0.1, 0.225, 0.425, 0.725, 1.15, 1.8, 2.7];
const CLASSES = EDGES.length + 1, OUTPUTS = CLASSES + 1; // the last output is the boost
const HIDDEN = [48, 32];
const BATCH = 64, RATE = 1e-3, DECAY = 1e-3;

const classOf = (turn) => { let c = 0; while (c < EDGES.length && turn > EDGES[c]) c++; return c; };

function create(inputs, seed) {
  const rng = makeRng(seed), sizes = [inputs, ...HIDDEN, OUTPUTS];
  return sizes.slice(1).map((outputs, l) => {
    const n = sizes[l], limit = Math.sqrt(3 / n);
    return { inputs: n, outputs, w: Float64Array.from({ length: n * outputs }, () => (rng() * 2 - 1) * limit), bias: new Float64Array(outputs) };
  });
}

// The values after every layer, starting with the input itself.
function forward(net, x) {
  const all = [x];
  net.forEach((L, l) => {
    const from = all[l], out = Float64Array.from(L.bias), n = L.outputs;
    for (let i = 0; i < L.inputs; i++) {
      const v = from[i];
      if (v !== 0) for (let j = 0, o = i * n; j < n; j++) out[j] += v * L.w[o + j]; // most inputs are 0
    }
    if (l < net.length - 1) for (let j = 0; j < n; j++) if (out[j] < 0) out[j] = 0;
    all.push(out);
  });
  return all;
}
function chances(z) {
  let top = -Infinity, sum = 0;
  for (let c = 0; c < CLASSES; c++) top = Math.max(top, z[c]);
  const turns = new Float64Array(CLASSES);
  for (let c = 0; c < CLASSES; c++) sum += turns[c] = Math.exp(z[c] - top);
  for (let c = 0; c < CLASSES; c++) turns[c] /= sum;
  return { turns, boost: 1 / (1 + Math.exp(-z[CLASSES])) };
}
// The answer of one or more networks together: the average of their chances. turns: the chance of each
// turn. turn: the direction they add up to. boost: the chance of a boost.
function answer(nets, x) {
  const out = { turns: new Float64Array(CLASSES), boost: 0 };
  for (const net of nets) {
    const one = chances(forward(net, x).pop());
    for (let k = 0; k < CLASSES; k++) out.turns[k] += one.turns[k] / nets.length;
    out.boost += one.boost / nets.length;
  }
  let c = 0, s = 0;
  for (let k = 0; k < CLASSES; k++) { c += out.turns[k] * Math.cos(MIDDLES[k]); s += out.turns[k] * Math.sin(MIDDLES[k]); }
  return { ...out, turn: Math.atan2(s, c) };
}

const slopesFor = (net) => net.map((L) => ({ w: new Float64Array(L.w.length), bias: new Float64Array(L.bias.length) }));
// Adds to `slopes` how the loss of one example changes with every weight. Returns the loss.
function learnFrom(net, x, cls, boost, slopes) {
  const all = forward(net, x), p = chances(all[net.length]);
  let d = new Float64Array(OUTPUTS);
  for (let c = 0; c < CLASSES; c++) d[c] = p.turns[c] - (c === cls ? 1 : 0);
  d[CLASSES] = p.boost - boost;
  for (let l = net.length - 1; l >= 0; l--) {
    const L = net[l], S = slopes[l], from = all[l], n = L.outputs, back = l ? new Float64Array(L.inputs) : null;
    for (let i = 0; i < L.inputs; i++) {
      const v = from[i];
      if (v === 0) continue; // nothing came through here, so nothing goes back either
      let sum = 0;
      for (let j = 0, o = i * n; j < n; j++) { S.w[o + j] += v * d[j]; sum += L.w[o + j] * d[j]; }
      if (back) back[i] = sum;
    }
    for (let j = 0; j < n; j++) S.bias[j] += d[j];
    d = back;
  }
  return -Math.log(Math.max(1e-12, p.turns[cls])) - Math.log(Math.max(1e-12, boost ? p.boost : 1 - p.boost));
}

// Trains a new network. examples: [{ x, turn, boost }]. After each pass over them, afterPass(net, pass)
// may return false to stop. The weights end up in single precision, as in a file.
function train(examples, { inputs, passes, seed = 1, afterPass = () => true }) {
  const net = create(inputs, seed), rng = makeRng(seed + 1000003), slopes = slopesFor(net), mean = slopesFor(net), square = slopesFor(net);
  const order = Uint32Array.from(examples, (_, i) => i), classes = Uint8Array.from(examples, (e) => classOf(e.turn));
  let steps = 0;
  const step = (values, slope, m, q, count, decay) => { // Adam
    const a = 1 - 0.9 ** steps, b = 1 - 0.999 ** steps;
    for (let k = 0; k < values.length; k++) {
      const g = slope[k] / count + decay * values[k];
      m[k] = 0.9 * m[k] + 0.1 * g;
      q[k] = 0.999 * q[k] + 0.001 * g * g;
      values[k] -= (RATE * (m[k] / a)) / (Math.sqrt(q[k] / b) + 1e-8);
      slope[k] = 0;
    }
  };
  for (let pass = 1; pass <= passes; pass++) {
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)), t = order[i]; order[i] = order[j]; order[j] = t; }
    for (let from = 0; from < order.length; from += BATCH) {
      const to = Math.min(order.length, from + BATCH);
      for (let k = from; k < to; k++) { const e = examples[order[k]]; learnFrom(net, e.x, classes[order[k]], e.boost, slopes); }
      steps++;
      net.forEach((L, l) => {
        step(L.w, slopes[l].w, mean[l].w, square[l].w, to - from, DECAY);
        step(L.bias, slopes[l].bias, mean[l].bias, square[l].bias, to - from, 0);
      });
    }
    if (afterPass(net, pass) === false) break;
  }
  for (const L of net) for (const v of [L.w, L.bias]) for (let k = 0; k < v.length; k++) v[k] = Math.fround(v[k]);
  return net;
}

// Networks that answer together, as text. No date or names in it, so the same training gives the same file.
const pack = (v) => { const f = Float32Array.from(v); return Buffer.from(f.buffer).toString('base64'); };
const write = (nets, about = {}) => JSON.stringify({ app: 'wigglefeast', kind: 'network', v: 2, ...about, edges: EDGES, networks: nets.map((net) => net.map((L) => ({ inputs: L.inputs, outputs: L.outputs, w: pack(L.w), bias: pack(L.bias) }))) }) + '\n';
function read(text) {
  const d = JSON.parse(text), unpack = (s, n) => {
    const b = Buffer.from(String(s), 'base64');
    if (b.length !== n * 4) throw new Error('Not a valid network: its size is wrong');
    return Float64Array.from({ length: n }, (_, i) => b.readFloatLE(i * 4));
  };
  if (!d || d.app !== 'wigglefeast' || d.kind !== 'network' || d.v !== 2 || !Array.isArray(d.networks) || !d.networks.length || !d.networks.every(Array.isArray)) throw new Error('Not a network file');
  if (JSON.stringify(d.edges) !== JSON.stringify(EDGES)) throw new Error('This network answers in other turns than this version');
  return d.networks.map((net) => net.map((L) => ({ inputs: L.inputs, outputs: L.outputs, w: unpack(L.w, L.inputs * L.outputs), bias: unpack(L.bias, L.outputs) })));
}

module.exports = { EDGES, MIDDLES, CLASSES, classOf, create, forward, answer, slopesFor, learnFrom, train, write, read };
