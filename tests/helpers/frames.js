// How much work a frame of the game takes, for the tests that check it stays fast.
//
// The time between frames is a poor measure: the screen refreshes every 16.7 ms, so it only comes in
// steps (16.7, 33.3, 50 ms), and one step more fails a test on a busy machine. This times the work
// itself. The simulation and the rest of the frame are timed apart, because a slow machine runs
// several simulation steps in a frame to catch up.
//
// engine: average ms per simulation step, so that a rare but long stall counts too.
// draw: median ms per frame for everything else, mostly drawing, which is finished by reading back a pixel.
// job: median ms for a fixed drawing job that is timed straight after each frame. engineLoad and drawLoad
//   are engine and draw in units of that job, so that they mean about the same on a fast and a slow machine.
// gap: median ms between frames, only to print.
function measureFrames(page, count = 60) {
  return page.eval(`new Promise((resolve) => {
    const raf = window.requestAnimationFrame, g = window.__game, update = g.update;
    const ctx = document.getElementById('game').getContext('2d');
    const own = document.createElement('canvas'); own.width = 1280; own.height = 800;
    const job = own.getContext('2d');
    const draws = [], jobs = [], gaps = [];
    const median = (a) => a.sort((x, y) => x - y)[a.length >> 1];
    let last = null, engine = 0, steps = 0, done = false;
    g.update = function (dt) { const t0 = performance.now(); update.call(this, dt); engine += performance.now() - t0; steps++; };
    // The game asks for its next frame through window.requestAnimationFrame at the start of each one.
    window.requestAnimationFrame = (callback) => raf.call(window, (now) => {
      if (done) return callback(now); // asked for during the last measured frame
      if (last !== null) gaps.push(now - last);
      last = now;
      const before = engine;
      let t0 = performance.now();
      callback(now);
      ctx.getImageData(0, 0, 1, 1);
      draws.push(performance.now() - t0 - (engine - before));
      t0 = performance.now();
      for (let i = 0; i < 300; i++) {
        job.fillStyle = i % 2 ? '#3a86ff' : '#ff006e';
        job.beginPath(); job.arc((i * 97) % 1280, (i * 61) % 800, 60, 0, 7); job.fill();
      }
      job.getImageData(0, 0, 1, 1);
      jobs.push(performance.now() - t0);
      if (draws.length < ${count}) return;
      done = true;
      window.requestAnimationFrame = raf;
      delete g.update;
      const draw = median(draws), fixed = median(jobs);
      resolve({ engine: engine / steps, draw, job: fixed, engineLoad: engine / steps / fixed, drawLoad: draw / fixed, gap: median(gaps) });
    });
  })`);
}

// Loose smoke limits, well above what the heaviest scenes take: about 1.5 times
// the fixed job a step at 150 bots, and 10 to 15 times the job a frame for two giants at 1,000,000 mass.
const MAX_ENGINE_LOAD = 4, MAX_DRAW_LOAD = 24;
const fast = (m) => m.engineLoad < MAX_ENGINE_LOAD && m.drawLoad < MAX_DRAW_LOAD;

const describe = (m) => `engine ${m.engine.toFixed(2)} ms a step and drawing ${m.draw.toFixed(1)} ms a frame, ${m.engineLoad.toFixed(1)} and ${m.drawLoad.toFixed(1)} times the fixed job (${m.job.toFixed(1)} ms); a frame every ${m.gap.toFixed(1)} ms`;

module.exports = { measureFrames, describe, fast };
