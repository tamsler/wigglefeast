/* Wigglefeast: network bots (#260), which steer like a recorded player. What such a bot sees and how its
   small network answers repeat tools/neural/see.js and network.js, which don't ship; tests/mind.test.js
   keeps them equal. Only the engine's own maths, so that worlds replay exactly. No DOM here.
   mind-data.js holds the network and is written by tools/neural/ship.js. */
(function mind(root) {
  'use strict';
  const E = root.WormEngine, { Exact, TAU, angleDiff } = E;
  const DIRS = 32, STEP = TAU / DIRS, BLOCKS = 9, BIG = 5, INPUTS = BLOCKS * DIRS + 4;
  const MIDDLES = [-2.7, -1.8, -1.15, -0.725, -0.425, -0.225, -0.1, 0, 0.1, 0.225, 0.425, 0.725, 1.15, 1.8, 2.7];
  const CLASSES = MIDDLES.length, STRAIGHT = MIDDLES.indexOf(0);
  const at = (block, k) => block * DIRS + (((k % DIRS) + DIRS) % DIRS);

  // What a player with worm w sees: see.js explains the numbers.
  function see(g, w, { x: vx, y: vy, halfW, halfH }) {
    const out = new Float32Array(INPUTS);
    const hx = w.sx[0], hy = w.sy[0], far = Math.sqrt(halfW * halfW + halfH * halfH);
    const inside = (x, y, r) => Math.abs(x - vx) < halfW + r && Math.abs(y - vy) < halfH + r;
    const near = (d) => Math.max(0, 1 - Math.max(0, d) / far);
    const close = (d) => 1 / (1 + Math.max(0, d) / (5 * w.r));
    const raise = (i, v) => { if (v > out[i]) out[i] = v; };
    for (let k = 0; k < DIRS; k++) {
      const a = w.angle + k * STEP, c = Exact.cos(a), s = Exact.sin(a), b = hx * c + hy * s;
      const d = -b + Math.sqrt(Math.max(0, b * b - hx * hx - hy * hy + g.R * g.R));
      if (inside(hx + c * d, hy + s * d, 0)) { raise(at(0, k), near(d - w.r)); raise(at(6, k), close(d - w.r)); }
    }
    const headNear = new Float64Array(DIRS);
    for (const o of g.worms) {
      if (o === w || o.dead || o.maxX < vx - halfW || o.minX > vx + halfW || o.maxY < vy - halfH || o.minY > vy + halfH) continue;
      for (let j = 0; j < o.sx.length; j++) {
        const x = o.sx[j], y = o.sy[j];
        if (!inside(x, y, o.r)) continue;
        const dx = x - hx, dy = y - hy, d = Math.sqrt(dx * dx + dy * dy), touch = o.r + w.r, v = near(d - touch);
        const a = angleDiff(w.angle, Exact.atan2(dy, dx));
        if (!(o.shield > 0)) {
          const q = Math.min(1, touch / Math.max(d, 1)), wide = Exact.atan2(q, Math.sqrt(1 - q * q));
          for (let k = Math.ceil((a - wide) / STEP); k <= Math.floor((a + wide) / STEP); k++) { raise(at(0, k), v); raise(at(6, k), close(d - touch)); }
        }
        if (j > 0) continue;
        const k = Math.round(a / STEP), i = at(0, k);
        raise(at(o.mass > w.mass ? 2 : 3, k), v);
        if (v > headNear[i]) {
          headNear[i] = v;
          out[at(4, k)] = Exact.cos(o.angle - w.angle);
          out[at(5, k)] = Exact.sin(o.angle - w.angle);
        }
      }
    }
    const food = new Float64Array(DIRS), foodClose = new Float64Array(DIRS), foodBig = new Float64Array(DIRS), scale = 10 / (1 + Math.sqrt(w.mass) / 10);
    const add = (f, v) => {
      if (f.dead || !inside(f.x, f.y, 0)) return;
      const dx = f.x - hx, dy = f.y - hy, d = Math.sqrt(dx * dx + dy * dy) / w.r, k = at(0, Math.round(angleDiff(w.angle, Exact.atan2(dy, dx)) / STEP));
      food[k] += (v * scale) / (d + 3);
      foodClose[k] += (v * scale) / ((d / 3 + 1) * (d / 3 + 1));
      if (v >= BIG) foodBig[k] += (v * scale) / (d / 6 + 1);
    };
    for (const f of g.food) add(f, f.v);
    for (const p of g.specials) add(p, E.SPECIALS[p.kind].value);
    for (const p of g.powerups) add(p, 20);
    for (let k = 0; k < DIRS; k++) {
      out[at(1, k)] = Math.min(1, Exact.log(1 + food[k]) / 6);
      out[at(7, k)] = Math.min(1, Exact.log(1 + foodClose[k]) / 6);
      out[at(8, k)] = Math.min(1, Exact.log(1 + foodBig[k]) / 7);
    }
    const own = BLOCKS * DIRS;
    out[own] = Math.min(1, Exact.log10(Math.max(1, w.mass)) / 7);
    out[own + 1] = w.shield > 0 ? 1 : 0;
    out[own + 2] = w.pw.speed > 0 ? 1 : 0;
    const middle = Math.sqrt(hx * hx + hy * hy), k = g.R / Math.max(middle, 1);
    if (inside(hx * k, hy * k, 0)) out[own + 3] = near(g.R - middle);
    return out;
  }

  // The chance of every turn and of a boost, averaged over the networks.
  function answer(nets, x) {
    const turns = new Float64Array(CLASSES);
    let boost = 0;
    for (const net of nets) {
      let from = x;
      for (let l = 0; l < net.length; l++) {
        const L = net[l], n = L.outputs, out = Float64Array.from(L.bias);
        for (let i = 0; i < L.inputs; i++) {
          const v = from[i];
          if (v !== 0) for (let j = 0, o = i * n; j < n; j++) out[j] += v * L.w[o + j];
        }
        if (l < net.length - 1) for (let j = 0; j < n; j++) if (out[j] < 0) out[j] = 0;
        from = out;
      }
      let top = -Infinity, sum = 0;
      for (let c = 0; c < CLASSES; c++) top = Math.max(top, from[c]);
      const p = new Float64Array(CLASSES);
      for (let c = 0; c < CLASSES; c++) sum += p[c] = Exact.exp(from[c] - top);
      for (let c = 0; c < CLASSES; c++) turns[c] += p[c] / sum / nets.length;
      boost += 1 / (1 + Exact.exp(-from[CLASSES])) / nets.length;
    }
    return { turns, boost };
  }

  // One heading out of the chances. The average of all turns would steer between "hard left or hard
  // right", into whatever is in the way: so pick the likelier side, then average it with going straight.
  function pickTurn(turns) {
    let left = 0, right = 0, p = 0, sum = 0;
    for (let c = 0; c < STRAIGHT - 1; c++) { left += turns[c]; right += turns[CLASSES - 1 - c]; } // beyond a slight turn
    const from = left > right ? 0 : STRAIGHT - 1, to = left > right ? STRAIGHT + 2 : CLASSES;
    for (let c = from; c < to; c++) { p += turns[c]; sum += turns[c] * MIDDLES[c]; }
    return sum / p;
  }

  // The window of a player with this worm on a 1440x900 screen, zoomed out as in main.js (zoomOut). The
  // camera trails the head by about a sixth of a second.
  const WIDE = 575 * Math.sqrt(1.6), HIGH = 575 / Math.sqrt(1.6);
  function windowOf(w) {
    const out = (1 + (Math.min(w.r, 65.5) - 14) / 35 + Math.max(0, w.r - 65.5) / 100) / (w.pw.zoom > 0 ? 0.62 : 1), lag = w.speed / 6;
    return { x: w.sx[0] - Exact.cos(w.angle) * lag, y: w.sy[0] - Exact.sin(w.angle) * lag, halfW: WIDE * out, halfH: HIGH * out };
  }

  // base64 to little-endian float32, without the DOM's or Node's own functions.
  function floats(text) {
    const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', bytes = new Uint8Array(Math.floor(text.replace(/=/g, '').length * 3 / 4));
    let bits = 0, have = 0, n = 0;
    for (const ch of text) {
      if (ch === '=') break;
      bits = ((bits << 6) | abc.indexOf(ch)) & 0xffffff; have += 6;
      if (have >= 8) { have -= 8; bytes[n++] = (bits >> have) & 255; }
    }
    const view = new DataView(bytes.buffer);
    return Float64Array.from({ length: n / 4 }, (_, i) => view.getFloat32(i * 4, true));
  }

  // Gives the engine this network. data: { networks }, as in a file written by tools/neural/network.js.
  function load(data) {
    const nets = data.networks.map((net) => net.map((L) => ({ inputs: L.inputs, outputs: L.outputs, w: floats(L.w), bias: floats(L.bias) })));
    E.useMind({
      id: mind.toString() + JSON.stringify(data.networks), // part of what a recording was made with
      // What the player would do in worm w's place: how far to turn, and the chance of a boost.
      ask(g, w) { const a = answer(nets, see(g, w, windowOf(w))); return { turn: pickTurn(a.turns), boost: a.boost }; },
    });
    return nets;
  }

  root.WormMind = { INPUTS, see, answer, pickTurn, windowOf, load };
})(typeof window !== 'undefined' ? window : globalThis);
