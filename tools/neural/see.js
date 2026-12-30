// What a worm's player sees at one moment, as numbers for a network (#244). No DOM and no Node here,
// and only the engine's own maths, so that bots can use the same code in the game later.
//
// The world is described relative to the worm's head and heading, in DIRS directions: 0 is straight
// ahead, and they go round the way angles grow. Everything is between -1 and 1, and 0 where there is
// nothing to see. What the worm is doing (steering, turning, boosting) is left out on purpose: a
// network that sees it learns to go on as before, which predicts well and plays badly.
const DIRS = 32;
const BLOCKS = ['body', 'food', 'bigger', 'smaller', 'faceCos', 'faceSin', 'close', 'foodClose', 'foodBig']; // DIRS numbers each
const BIG = 5; // food worth this much or more is a big piece: mostly what dead worms leave, power-ups and special food
const OWN = ['mass', 'shield', 'speed', 'wall'];
const INPUTS = BLOCKS.length * DIRS + OWN.length;

// g: the world. w: the worm. The window shows the world around (x, y), halfW and halfH to each side.
function see(E, g, w, { x: vx, y: vy, halfW, halfH }) {
  const { Exact, TAU, angleDiff } = E, STEP = TAU / DIRS;
  const out = new Float32Array(INPUTS), at = (block, k) => block * DIRS + (((k % DIRS) + DIRS) % DIRS);
  const hx = w.sx[0], hy = w.sy[0], far = Math.sqrt(halfW * halfW + halfH * halfH);
  const inside = (x, y, r) => Math.abs(x - vx) < halfW + r && Math.abs(y - vy) < halfH + r;
  const near = (d) => Math.max(0, 1 - Math.max(0, d) / far);
  const close = (d) => 1 / (1 + Math.max(0, d) / (5 * w.r)); // finer than near() for what is a few body widths away
  const raise = (i, v) => { if (v > out[i]) out[i] = v; };

  // The wall, where it is inside the window.
  for (let k = 0; k < DIRS; k++) {
    const a = w.angle + k * STEP, c = Exact.cos(a), s = Exact.sin(a), b = hx * c + hy * s;
    const d = -b + Math.sqrt(Math.max(0, b * b - hx * hx - hy * hy + g.R * g.R));
    if (inside(hx + c * d, hy + s * d, 0)) { raise(at(0, k), near(d - w.r)); raise(at(6, k), close(d - w.r)); }
  }

  // Other worms: their bodies as wide as they are for a head of this size, and their heads.
  const headNear = new Float64Array(DIRS);
  for (const o of g.worms) {
    if (o === w || o.dead || o.maxX < vx - halfW || o.minX > vx + halfW || o.maxY < vy - halfH || o.minY > vy + halfH) continue;
    for (let j = 0; j < o.sx.length; j++) {
      const x = o.sx[j], y = o.sy[j];
      if (!inside(x, y, o.r)) continue;
      const dx = x - hx, dy = y - hy, d = Math.sqrt(dx * dx + dy * dy), touch = o.r + w.r, v = near(d - touch);
      const a = angleDiff(w.angle, Exact.atan2(dy, dx));
      if (!(o.shield > 0)) { // a shielded worm can't be run into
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

  // Food, power-ups and special food: more for being worth more to a worm of this mass, and for being near.
  // Three views of it: all of it, mostly what is close by, and the big pieces only.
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

  const own = BLOCKS.length * DIRS;
  out[own] = Math.min(1, Exact.log10(Math.max(1, w.mass)) / 7);
  out[own + 1] = w.shield > 0 ? 1 : 0;
  out[own + 2] = w.pw.speed > 0 ? 1 : 0;
  const middle = Math.sqrt(hx * hx + hy * hy), k = g.R / Math.max(middle, 1); // the nearest point of the wall is k times as far out
  if (inside(hx * k, hy * k, 0)) out[own + 3] = near(g.R - middle);
  return out;
}

// What the same moment looks like mirrored, left for right.
function mirror(x) {
  const out = Float32Array.from(x);
  for (let b = 0; b < BLOCKS.length; b++) {
    const sign = BLOCKS[b] === 'faceSin' ? -1 : 1;
    for (let k = 0; k < DIRS; k++) out[b * DIRS + k] = sign * x[b * DIRS + ((DIRS - k) % DIRS)];
  }
  return out;
}

module.exports = { DIRS, BLOCKS, OWN, INPUTS, see, mirror };
