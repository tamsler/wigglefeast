// Network bots (#260): what they see and answer, how many there are, how they steer, saves and identity.
// Runs with made-up networks, so it doesn't depend on the one that ships (mind-data.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { clone, fixture, scene } = require('./helpers/engine');
const E = globalThis.WormEngine, PLAIN = E.engineId();
require('../mind.js');
const M = globalThis.WormMind, { Game, CFG } = E;
const { INPUTS, see } = require('../tools/neural/see.js');
const network = require('../tools/neural/network.js');
const { shipped } = require('../tools/neural/ship.js');

const SHIP = path.join(__dirname, '..', 'tools', 'neural', 'ship.js');
const fileOf = (...seeds) => network.write(seeds.map((s) => network.create(INPUTS, s)));
// A network that always gives the same answer, or asks ask(g, w).
const say = (turn, boost = 0) => E.useMind({ id: 'made up', ask: typeof turn === 'function' ? turn : () => ({ turn, boost }) });
const none = () => E.useMind(null);
const mimics = (g) => g.worms.filter((w) => w.ai && w.ai.mimic && !w.dead);
const world = (difficulty, botCount, mode = 'classic', seed = 5) => new Game({ botCount, difficulty, mode }, null, { seed });
const play = (g, seconds, each = () => {}) => { for (let i = 0; i < seconds * 60; i++) { g.update(1 / 60); each(i); } return g; };
const exact = (g) => JSON.stringify(g.worms.map((w) => [w.id, w.name, w.sx[0], w.sy[0], w.angle, w.mass]));
// A level's share of careful seconds replaced, so that it is always (1) or never (0) careful.
function withCare(level, share, fn) {
  const was = CFG.MIMIC_CARE[level];
  CFG.MIMIC_CARE[level] = share;
  try { return fn(); } finally { CFG.MIMIC_CARE[level] = was; }
}
test.afterEach(none);

test('a network bot sees and answers exactly what the training tools do', () => {
  const text = fileOf(1, 2), nets = network.read(text), inGame = M.load(JSON.parse(text));
  const g = world('hard', 40);
  let compared = 0, seen = 0;
  play(g, 20, (i) => {
    if (i % 60) return;
    for (const w of g.worms) {
      const window = M.windowOf(w), x = see(E, g, w, window), y = M.see(g, w, window);
      assert.deepEqual(y, x, `worm ${w.id} at ${i / 60} s`);
      seen += x.filter((v) => v !== 0).length;
      const a = network.answer(nets, x), b = M.answer(inGame, y);
      assert.ok(Math.abs(a.boost - b.boost) < 1e-9 && a.turns.every((v, k) => Math.abs(v - b.turns[k]) < 1e-9));
      compared++;
    }
  });
  assert.ok(compared > 500 && seen > 50 * compared, `${compared} compared, ${seen} numbers`);
});

test('of a turn to either side, the likelier side is taken, never the middle', () => {
  const turns = new Float64Array(network.CLASSES);
  turns[network.classOf(-1.8)] = 0.45; turns[network.classOf(1.8)] = 0.55;
  assert.ok(M.pickTurn(turns) > 1.5);
  turns.reverse();
  assert.ok(M.pickTurn(turns) < -1.5);
  turns.fill(0); turns[network.classOf(0)] = 1;
  assert.equal(M.pickTurn(turns), 0);
});

test('a network bot sees only its window, and not who is the player', () => {
  const at = (x, player) => {
    const { game, worms: [w, o] } = scene('hard', [{ mass: 400, x: 0, y: 0, angle: 0, ai: {} }, { mass: 200, x, y: 0, angle: 0, ai: player ? null : {} }], 60);
    if (player) { o.isPlayer = true; game.player = o; }
    o.targetAngle = player ? 2 : 0; // steering input is not for its eyes
    return M.see(game, w, M.windowOf(w));
  };
  const alone = (() => { const { game, worms: [w] } = scene('hard', [{ mass: 400, x: 0, y: 0, angle: 0, ai: {} }], 60); return M.see(game, w, M.windowOf(w)); })();
  assert.notDeepEqual(at(500), alone);
  assert.deepEqual(at(2500), alone);
  assert.deepEqual(at(500, true), at(500, false));
});

test('one in five bots on normal and hard, none on easy, and never a starting giant', () => {
  say(0);
  for (const [level, bots, want] of [['normal', 30, 6], ['hard', 30, 6], ['hard', 150, 30], ['hard', 5, 1], ['easy', 30, 0], ['easy', 150, 0]]) {
    const g = world(level, bots), m = mimics(g);
    assert.equal(m.length, want, `${level}, ${bots} bots`);
    assert.ok(m.every((w) => w.mass < CFG.GIANT_MIN_MASS));
  }
});

test('the share is kept as they die, and grows with Survival', () => {
  say(0);
  const g = world('hard', 30);
  for (const w of mimics(g)) g.die(w, null, 'edge');
  assert.equal(mimics(g).length, 0);
  play(g, 5);
  assert.equal(mimics(g).length, 6);

  const s = world('hard', 30, 'survival');
  s.spawnPlayer('You', 0);
  s.survivalLevel = () => 6; // 45 bots
  for (let i = 0; i < 60 && s.worms.filter((w) => w.ai).length < 45; i++) { s.player.shield = 9; play(s, 1); }
  play(s, 5);
  assert.equal(s.botTarget(), 45);
  assert.ok(mimics(s).length >= 8 && mimics(s).length <= 9, `${mimics(s).length}`); // one may be on its way back
});

test('without a network, and on easy with one, worlds play out as if there were no network bots', () => {
  for (const level of ['easy', 'normal', 'hard']) {
    none();
    const g = play(world(level, 30), 15);
    assert.equal(mimics(g).length, 0);
    M.load(JSON.parse(fileOf(1)));
    const same = exact(play(world(level, 30), 15)) === exact(g);
    assert.equal(same, level === 'easy', level);
  }
});

test('they plan 10 times a second on both levels', () => {
  for (const level of ['normal', 'hard']) {
    let asked = 0;
    const { game } = scene(level, [{ mass: 100, x: 0, y: 0, angle: 0, ai: { mimic: true } }], 30);
    say(() => { asked++; return { turn: 0.5, boost: 0 }; });
    play(game, 10);
    assert.ok(asked >= 80 && asked <= 110, `${level}: ${asked}`);
  }
});

test('they go where the network says, unless a body is in the way', () => {
  const think = (turn, wall) => {
    const worms = [{ mass: 100, x: 0, y: 0, angle: 0, ai: { mimic: true } }];
    if (wall) worms.push({ mass: 30000, x: 110, y: 600, angle: Math.PI / 2, ai: {} }); // its body lies across the way
    const { game, worms: [w] } = scene('normal', worms, 60);
    say(turn, 1);
    withCare('normal', 0, () => E.botThink(w, game));
    return w;
  };
  assert.ok(Math.abs(think(1.2, false).targetAngle - 1.2) < 0.35); // turning costs a little, so it stops a little short
  assert.equal(think(0, false).wantBoost, true);
  const w = think(0, true);
  assert.ok(Math.abs(w.targetAngle) > 0.5, `${w.targetAngle}`);
  assert.equal(think(0, false).ai.mode, 'mimic');
});

test('on hard they evade a cutter whatever the network says, and hold no hunt', () => {
  const { game, worms: [w] } = scene('hard', [
    { mass: 300, x: 0, y: 0, angle: 0, ai: { mimic: true, aggro: 1 } },
    { mass: 900, x: 170, y: -170, angle: Math.PI / 2, ai: {} },
  ], 60);
  say(0, 0);
  E.botThink(w, game);
  assert.equal(w.ai.mode, 'evade');
  assert.equal(w.ai.prey, null);
});

// Gliding along the edge, a bot was told to turn back and did it through the edge, because headings are
// judged along straight lines. About 1 in 7 of them died that way.
test('they don\'t turn back through the edge', () => {
  for (const level of ['normal', 'hard']) for (const side of [1, -1]) {
    const R = E.arenaRadius(5), r = E.radiusFor(20000); // the arena of a scene
    const { game, worms: [w] } = scene(level, [{ mass: 20000, x: 0, y: side * (R - r - 40), angle: side * 0.35, ai: { mimic: true } }]);
    assert.equal(game.R, R);
    // Back the way it came and a little inward: the shortest turn there goes outward, through the edge.
    say((g, o) => ({ turn: E.angleDiff(o.angle, side * (Math.PI + 0.3)), boost: 0 }));
    withCare(level, 0, () => play(game, 3));
    assert.equal(w.dead, false, `${level}, side ${side}`);
  }
});

test('they don\'t boost into the edge', () => {
  for (const level of ['normal', 'hard']) for (const mass of [100, 20000]) {
    const R = E.arenaRadius(5), { game, worms: [w] } = scene(level, [{ mass, x: R - E.radiusFor(mass) - 220, y: 0, angle: 0, ai: { mimic: true } }]);
    say((g, o) => ({ turn: E.angleDiff(o.angle, 0), boost: 1 })); // straight at it, always boosting
    withCare(level, 0, () => play(game, 4));
    assert.equal(w.dead, false, `${level}, mass ${mass}`);
  }
});

test('squeezed between the edge and a body, they run along the edge', () => {
  const R = E.arenaRadius(5), r = E.radiusFor(5000), y = R - r - 4;
  const { game, worms: [w, o] } = scene('normal', [
    { mass: 5000, x: 0, y, angle: 0.15, ai: { mimic: true } }, // already a little outward
    { mass: 5000, x: 500, y: y - 2 * r - 12, angle: 0, ai: {} },
  ]);
  say(0);
  withCare('normal', 0, () => E.botThink(w, game));
  assert.ok(w.targetAngle < 0.1 && w.targetAngle > -0.5, `${w.targetAngle}`);
  assert.ok(o.sx.length > 20);
});

// A dead end: one long, still body around a passage, with the bot lured to its far end.
// With prey, a worm lies still there, and the bot goes for it.
function deadEnd(mass, narrow, seed, prey = false) {
  const g = new Game({ botCount: 30, difficulty: 'hard', mode: 'classic' }, null, { seed }), [bot, wall, lure] = g.worms;
  g.spawnBot = () => {};
  const r = E.radiusFor(mass), turn = 230 / (5.4 / (1 + (r - 14) / 45)), gap = narrow * (2 * turn + 2 * r), h = gap / 2 + 30, depth = Math.max(900, 8 * r + 4 * turn), x0 = -1200;
  Object.assign(bot, { mass, r, shield: 0, angle: ((seed % 5) - 2) * 0.04 });
  Object.assign(bot.ai, { mimic: true, skill: 1, interval: 0.1 });
  bot.sx = Array.from({ length: 30 }, (_, i) => x0 - 150 - r - i * r * 0.42); bot.sy = bot.sx.map(() => 0);
  bot.updateBounds();
  Object.assign(wall, { mass: 5e6, r: 30, ai: null, shield: 0, update() {}, sx: [], sy: [] });
  const add = (x, y) => { wall.sx.push(x); wall.sy.push(y); };
  for (let x = x0; x < x0 + depth; x += 12) add(x, -h);
  for (let y = -h; y < h; y += 12) add(x0 + depth, y);
  for (let x = x0 + depth; x > x0; x -= 12) add(x, h);
  wall.updateBounds();
  if (prey) {
    Object.assign(lure, { mass: 60, r: 14, ai: null, shield: 0, angle: 0, update() {}, sx: [], sy: [] });
    for (let i = 0; i < 6; i++) { lure.sx.push(x0 + depth - 90 - i * 6); lure.sy.push(0); }
    lure.updateBounds();
  }
  Object.assign(g, { worms: prey ? [bot, wall, lure] : [bot, wall], food: [], powerups: [], specials: [], powerupTarget: 0, specialTarget: 0, foodTarget: 0 });
  g.rebuildSegGrid(); g.rebuildFoodGrid();
  say((_, w) => ({ turn: E.angleDiff(w.angle, Math.atan2(-w.sy[0], x0 + depth - w.sx[0])), boost: 0 }));
  for (let i = 0; i < 60 * 14 && !bot.dead; i++) { g.update(1 / 60); bot.mass = mass; }
  return !bot.dead;
}
test('careful, they stay out of dead ends or get out; careless, they can be trapped', () => {
  const alive = (care) => withCare('hard', care, () => {
    let n = 0;
    for (const mass of [100, 1000, 10000]) for (const narrow of [0.6, 0.8, 1]) for (let s = 0; s < 3; s++) if (deadEnd(mass, narrow, 900 + s)) n++;
    return n;
  });
  const careful = alive(1), careless = alive(0);
  assert.ok(careful >= 22, `${careful} of 27 alive when careful`);
  assert.ok(careless <= 9, `${careless} of 27 alive when careless`);
});

test('they are careful in about 40% of the seconds on normal and 60% on hard', () => {
  for (const [level, share] of [['normal', 0.4], ['hard', 0.6]]) {
    const { game, worms: [w] } = scene(level, [{ mass: 100, x: 0, y: 0, angle: 0, ai: { mimic: true } }], 60);
    say(0);
    let careful = 0, n = 0;
    const plan = CFG.MIMIC_ROOM;
    for (w.id = 1; w.id <= 20; w.id++) for (let s = 0; s < 60; s++) {
      game.time = s + 0.5;
      let asked = false;
      Object.defineProperty(CFG, 'MIMIC_ROOM', { configurable: true, get() { asked = true; return plan; } }); // read only by the check
      E.botThink(w, game);
      n++; if (asked) careful++;
    }
    Object.defineProperty(CFG, 'MIMIC_ROOM', { configurable: true, writable: true, enumerable: true, value: plan });
    assert.ok(Math.abs(careful / n - share) < 0.05, `${level}: ${careful / n}`);
  }
});

// Attacks (#264): rules keep a network bot on a worm, or circling a small one, for a few seconds at a time.
const PACE = E.DIFFICULTY.hard.pace;
const bot = (mass, more = {}) => ({ mass, x: 0, y: 0, angle: 0, ai: { mimic: true }, ...more });
const other = (mass, x, y, angle = 0) => ({ mass, x, y, angle, ai: {} });
const still = (w) => { w.update = () => {}; return w; };
// Another worm that swims straight on beside the bot for as long as the test needs it.
const beside = (mass, network, seconds, each) => {
  const { game, worms: [w, o] } = scene('hard', [bot(300), other(mass, 260, 170)], 60);
  say(network, 0);
  const think = E.botThink;
  play(game, seconds, (i) => {
    Object.assign(o, { targetAngle: 0, wantBoost: false, mass, shield: 0 }); o.ai.interval = 1e9; o.thinkT = 1e9;
    each(w, o, i / 60, game);
  });
  return think;
};

test('they don\'t follow a worm into a dead end, in any second', () => {
  const alive = () => withCare('hard', 0, () => {
    let n = 0;
    for (const mass of [300, 1000, 3000]) for (const narrow of [0.6, 0.8, 1]) for (let s = 0; s < 3; s++) if (deadEnd(mass, narrow, 900 + s, true)) n++;
    return n;
  });
  const was = [CFG.MIMIC_CHASE, CFG.MIMIC_CIRCLE_REST, CFG.MIMIC_CIRCLE];
  Object.assign(CFG, { MIMIC_CHASE: 100, MIMIC_CIRCLE: 0, MIMIC_CIRCLE_REST: 100 }); // one long chase, no circling
  try {
    const n = alive();
    assert.ok(n >= 20, `${n} of 27 alive`);
  } finally { [CFG.MIMIC_CHASE, CFG.MIMIC_CIRCLE_REST, CFG.MIMIC_CIRCLE] = was; }
});

test('they stay on a worm the network would turn away from, then leave it alone for a while', () => {
  let on = 0, first = null, end = null, again = null;
  beside(300, -1.5, 7, (w, o, t) => {
    if (w.dead || o.dead) return;
    if (w.ai.attack) { if (first === null) first = t; if (w.ai.mode === 'chase') on += 1 / 60; if (end !== null && again === null) again = t; } else if (first !== null && end === null) end = t;
  });
  assert.ok(on > 1, `${on} s on it`);
  assert.ok(end !== null && end - first <= CFG.MIMIC_CHASE / PACE + 0.2, `from ${first} to ${end}`);
  assert.ok(again === null || again - end >= CFG.MIMIC_REST / PACE - 0.05, `again after ${again - end} s`);
});

test('with no worm near they follow the network, and they leave shielded, tiny and far bigger worms alone', () => {
  const attack = (...others) => {
    const { game, worms: [w, o] } = scene('hard', [bot(20000), ...others], 60);
    if (o && o.mass === 20001) o.shield = 5;
    say(0.8, 0);
    E.botThink(w, game);
    return w.ai.attack ? w.ai.mode : null;
  };
  assert.equal(attack(), null);
  assert.equal(attack(other(20000, 500, 300)), 'chase');
  assert.equal(attack(other(20001, 500, 300)), null);
  assert.equal(attack(other(90000, 500, 400)), null);
  assert.equal(attack(other(150, 500, 300)), null);
});

// One moment of a network bot of this mass on hard; before(w, others, game) sets it up.
const moment = (mass, others, before = () => {}) => {
  const { game, worms: [w, ...rest] } = scene('hard', [bot(mass), ...others], 60);
  say(0, 0);
  before(w, rest, game);
  E.botThink(w, game);
  return { w, rest, game };
};

test('they let go of a worm that dies, gets a shield or gets far away, and then rest', () => {
  const go = (change) => moment(300, [other(300, 300, 200)], (w, [o], g) => { w.ai.attack = { o, circle: false, until: g.time + 9 }; change(o); });
  assert.ok(go(() => {}).w.ai.attack, 'it stays on a worm that is still there');
  const gone = {
    dead: (o) => { o.dead = true; },
    shielded: (o) => { o.shield = 5; },
    far: (o) => { for (let i = 0; i < o.sx.length; i++) o.sx[i] += 3000; o.updateBounds(); },
  };
  for (const [why, change] of Object.entries(gone)) {
    const { w, game } = go(change);
    assert.equal(w.ai.attack, null, why);
    assert.ok(w.ai.chaseAt > game.time + 1, `${why}: rests`);
  }
});

test('they go for a worm ahead rather than a slightly closer one behind', () => {
  const { w, rest } = moment(300, [other(300, -250, 150), other(300, 280, -180)]);
  assert.equal(w.ai.attack.o, rest[1]);
});

test('going for a worm they boost from a distance or to cross its way, but not close beside it', () => {
  const boosts = (x, y) => { const { w } = moment(300, [other(300, x, y)]); assert.equal(w.ai.mode, 'chase'); return w.wantBoost; };
  assert.equal(boosts(500, 300), true, 'far away');
  assert.equal(boosts(60, 130), true, 'across its way');
  assert.equal(boosts(180, 130), false, 'close beside it');
});

test('after a circle they rest before the next, and one too short for a circle doesn\'t start one', () => {
  const small = () => other(300, 200, 120);
  const circles = ({ w }) => !!(w.ai.attack && w.ai.attack.circle);
  assert.ok(circles(moment(5000, [small()])));
  const over = moment(5000, [small()], (w, [o], g) => { g.time = 10; w.ai.attack = { o, circle: true, until: 9 }; });
  assert.ok(!circles(over), 'not again at once');
  over.game.time = 10 + CFG.MIMIC_CIRCLE_REST / PACE - 0.1;
  E.botThink(over.w, over.game);
  assert.ok(!circles(over), 'nor just before the rest is over');
  over.game.time += 0.2;
  E.botThink(over.w, over.game);
  assert.ok(circles(over), 'but after it');
  assert.ok(!circles(moment(300, [other(100, 150, 120)])), 'too short');
});

test('they pick the player like any other worm', () => {
  const pick = (player) => {
    const { game, worms: [w, a, b] } = scene('hard', [bot(300), other(300, 250, 150), other(300, 320, -200)], 60);
    const p = player === 1 ? a : player === 2 ? b : null;
    if (p) { p.isPlayer = true; p.ai = null; game.player = p; }
    say(0, 0);
    E.botThink(w, game);
    return w.ai.attack.o === a ? 'near' : 'far';
  };
  assert.deepEqual([pick(0), pick(1), pick(2)], ['near', 'near', 'near']);
});

test('an attack gives way to dodging a cut-off', () => {
  const { game, worms: [w] } = scene('hard', [bot(300), other(900, 170, -170, Math.PI / 2)], 60);
  say(0, 0);
  E.botThink(w, game);
  assert.ok(w.ai.attack);
  assert.equal(w.ai.mode, 'evade');
});

test('a long one circles a small worm, but not with a rival close by', () => {
  const run = (rival) => {
    const { game, worms: [w, o] } = scene('hard', [bot(5000), other(300, 200, 120), ...(rival ? [other(5000, 100, -420, Math.PI)] : [])], 60);
    still(o);
    say(0, 0);
    if (rival) { E.botThink(w, game); return w.ai.mode; }
    let swept = 0, was = null, start = null, close = Infinity;
    play(game, 4, () => {
      const dx = w.sx[0] - o.sx[0], dy = w.sy[0] - o.sy[0], a = Math.atan2(dy, dx);
      if (w.ai.attack && w.ai.attack.circle) { if (start === null) start = Math.hypot(dx, dy); if (was !== null) swept += E.angleDiff(was, a); close = Math.min(close, Math.hypot(dx, dy)); }
      was = a;
    });
    return { swept: Math.abs(swept), start, close };
  };
  const c = run(false);
  assert.ok(c.swept > 1.5 * Math.PI && c.close < c.start, JSON.stringify(c));
  assert.notEqual(run(true), 'coil');
});

test('they boost unless something is close on the way', () => {
  const boosts = (seconds, level = 'hard') => {
    const far = 230 * E.DIFFICULTY[level].pace * CFG.BOOST_MULT * seconds, { game, worms: [w, o] } = scene(level, [bot(100), other(30000, 3000, 3000)], 60);
    still(o); // a long still body across the way, its head far off
    for (let i = 1; i < o.sx.length; i++) { o.sx[i] = far + o.r + w.r; o.sy[i] = -2200 + i * o.r * 0.42; }
    o.updateBounds(); game.rebuildSegGrid();
    say(0, 1);
    w.boosting = true;
    withCare(level, 0, () => E.botThink(w, game));
    return w.wantBoost && Math.abs(w.targetAngle) < 0.3;
  };
  assert.equal(boosts(1.5), true);
  assert.equal(boosts(0.5), false);
  assert.equal(boosts(1.5, 'normal'), true);
  assert.equal(boosts(0.68, 'normal'), false); // beyond what the headings themselves are checked for
});

test('saving in the middle of an attack is fine', () => {
  E.useMind({ id: 'made up', ask: () => ({ turn: 0, boost: 1 }) });
  const g = world('hard', 30);
  for (let i = 0; i < 60 * 60 && !mimics(g).some((w) => w.ai.attack); i++) g.update(1 / 60);
  assert.ok(mimics(g).some((w) => w.ai.attack));
  const snap = clone(g);
  assert.ok(!JSON.stringify(snap).includes('"attack"'));
  const a = play(new Game(null, clone(snap), { seed: 1 }), 5), b = play(new Game(null, clone(snap), { seed: 1 }), 5);
  assert.equal(exact(a), exact(b));
});

test('they are saved with the world, and older saves and missing networks are fine', () => {
  say(0.1);
  const g = play(world('hard', 30), 2), ids = mimics(g).map((w) => w.id), snap = clone(g);
  assert.equal(ids.length, 6);
  assert.deepEqual(mimics(new Game(null, clone(snap), { seed: 1 })).map((w) => w.id), ids);
  assert.ok(snap.worms.every((w) => !w.ai || w.ai.mimic === true || !('mimic' in w.ai)));

  none();
  const h = new Game(null, clone(snap), { seed: 1 });
  play(h, 5);
  assert.ok(mimics(h).every((w) => w.ai.mode !== 'mimic'), 'ordinary bots without a network');

  for (const bad of [false, 1, 'true', null, {}]) {
    const s = clone(snap);
    s.worms.find((w) => w.ai).ai.mimic = bad;
    assert.throws(() => E.validateSnapshot(s), /bot state/, JSON.stringify(bad));
  }
  say(0);
  const old = new Game(null, fixture().world, { seed: 1 });
  assert.equal(mimics(old).length, 0);
});

test('the engine\'s identity covers the network and mind.js', () => {
  assert.equal(E.engineId(), PLAIN);
  const id = (text) => { M.load(JSON.parse(text)); return E.engineId(); };
  const one = id(fileOf(1)), other = JSON.parse(fileOf(1)), w = Buffer.from(other.networks[0][1].w, 'base64');
  assert.match(one, /^[0-9a-f]{16}$/);
  assert.notEqual(one, PLAIN);
  w.writeFloatLE(w.readFloatLE(40) + 1e-4, 40);
  other.networks[0][1].w = w.toString('base64');
  assert.notEqual(id(JSON.stringify(other)), one, 'one weight is different');
  assert.equal(id(fileOf(1)), one, 'the same again');
  none();
  assert.equal(E.engineId(), PLAIN);
});

test('ship.js writes the network and nothing else, and refuses what isn\'t one', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wigglefeast-ship-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const from = path.join(dir, 'network.json'), to = path.join(dir, 'mind-data.js'), ship = () => spawnSync(process.execPath, [SHIP, from, to], { encoding: 'utf8' });
  fs.writeFileSync(from, JSON.stringify({ ...JSON.parse(fileOf(1, 2)), player: 'Robin', date: '2026-12-31' }));
  assert.equal(ship().status, 0);
  const text = fs.readFileSync(to, 'utf8');
  assert.doesNotMatch(text, /Robin|2026-12-31/);
  (0, eval)(text); // as the page loads it
  const id = E.engineId();
  M.load(JSON.parse(fileOf(1, 2)));
  assert.equal(E.engineId(), id);

  const bad = JSON.parse(fileOf(1));
  bad.networks[0].pop();
  for (const [name, content] of [['no JSON', 'hello'], ['another file', '{"app":"wigglefeast","kind":"save"}'], ['a layer missing', JSON.stringify(bad)]]) {
    fs.writeFileSync(from, content);
    const r = ship();
    assert.equal(r.status, 1, name);
    assert.match(r.stderr, /Nothing was written/);
    assert.equal(fs.readFileSync(to, 'utf8'), text, name);
  }
  assert.throws(() => shipped('{}'), /Not a network file/);
});
