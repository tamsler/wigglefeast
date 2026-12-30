// Recordings made in Node, without the page, for the tests of the format (#242) and of training (#244).
require('../../engine.js');
require('../../recorder.js');
const E = globalThis.WormEngine, R = globalThis.WormRecorder;
const clone = (o) => JSON.parse(JSON.stringify(o));

// Records a run the way the page does, without the page: the world's own snapshot, loaded again.
// input(i): what to change in update i. ids: what to change in the finished recording, such as its run.
function record({ seconds = 12, snapshot = null, spawn = { name: 'You', skin: 0 }, end = null, engine = E, difficulty = 'normal', input = () => ({}), ids = {} } = {}) {
  const world = clone(snapshot || new engine.Game({ botCount: 10, difficulty, mode: 'classic' }, null, { seed: 5 }));
  const habits = { v: 1, away: 3, toward: 1, straight: 0, boost: 1, still: 3 };
  const g = new engine.Game(null, world, { seed: 77, habits: { ...habits } });
  if (spawn) g.spawnPlayer(spawn.name, spawn.skin);
  const n = seconds * 60, data = new Uint8Array(n * R.BYTES), view = R.viewOf(data), checks = [];
  let i = 0, last = null;
  g.on('death', (e) => { if (e.victim.isPlayer) last = e.cause === 'time' ? 'time' : 'died'; });
  for (; i < n && !last; i++) {
    const u = { h: 1 / 60 + (i % 7) * 1e-4, targetAngle: Math.sin(i / 40) * 3, zoom: 0.8, boost: i % 90 < 20, eye: i > 300, steering: i % 2 ? 'keys' : 'touch', ...input(i) };
    R.writeUpdate(view, i, u);
    g.player.targetAngle = u.targetAngle;
    g.player.wantBoost = u.boost;
    g.update(u.h);
    if ((i + 1) % 300 === 0) checks.push([i + 1, R.checkpoint(g)]);
  }
  if (!checks.length || checks[checks.length - 1][0] !== i) checks.push([i, R.checkpoint(g)]);
  return { v: 1, engine: engine.engineId(), date: 1.7e12, run: 'abc123', part: 1, seed: 77, habits, spawn, world, sizes: [[0, 1280, 800]], checks, end: last || end, data: data.slice(0, i * R.BYTES), ...ids };
}
const exported = (...recs) => JSON.stringify({ app: 'wigglefeast', kind: 'recordings', v: 1, recordings: recs.map(R.encode) });

module.exports = { record, exported };
