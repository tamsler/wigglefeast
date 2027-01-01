// The same seeded world and the same made-up player input, in Chrome and in Node (#242). Its source
// is also sent to the page, so it must not use anything from outside. Returns every worm's
// exact state, and whether it is a network bot (#260), after each `every` seconds.
module.exports = function playWorld(E, { seed, difficulty, bots, seconds, reload = false, every = 10 }) {
  let s = seed * 7919;
  const rnd = () => { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  const habits = { v: 1, away: 4, toward: 1, straight: 0, boost: 2, still: 3 };
  let g = new E.Game({ botCount: bots, difficulty, mode: 'classic' }, null, { seed, habits });
  if (reload) { // carry on from a save, as after reopening the game
    for (let i = 0; i < 600; i++) g.update(1 / 60);
    g = new E.Game(null, JSON.parse(JSON.stringify(g)), { seed: seed + 1, habits });
  }
  const out = [], bits = new Float64Array(1), hex = new Uint32Array(bits.buffer);
  const exact = (v) => { bits[0] = v; return hex[1].toString(16) + ':' + hex[0].toString(16); };
  let a = 0;
  for (let i = 1; i <= seconds * 60; i++) {
    if (!g.player || g.player.dead) g.spawnPlayer('You', 0);
    a += (rnd() - 0.5) * 0.5;
    g.player.targetAngle = ((a + 3) % 6) - 3;
    g.player.wantBoost = rnd() < 0.1;
    g.update(1 / 60 + (rnd() - 0.5) * 0.004); // frame times vary, as they do in a browser
    if (i % (every * 60) === 0) out.push(g.worms.map((w) => [w.id, w.sx[0], w.sy[0], w.angle, w.mass, w.ai && w.ai.mimic ? 1 : 0].map(exact).join(' ')).join('\n'));
  }
  return out;
};
