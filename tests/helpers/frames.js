// How much work a frame of the game takes, for the tests that check it stays fast.
//
// The time between frames is a poor measure: the screen refreshes every 16.7 ms, so it only comes in
// steps (16.7, 33.3, 50 ms), and one step more fails a test on a busy machine. This times the work
// itself, the game's own frame including the drawing, which is finished by reading back a pixel.
// Straight after each frame it times a fixed drawing job, so `load` (the frame's work in units of that
// job) means the same on a fast and a slow machine. All figures are medians, so a hiccup doesn't count.
//
// engine: ms per step of the simulation (1/60 s or less of game time); work, job: ms per frame.
function measureFrames(page, count = 60) {
  return page.eval(`new Promise((resolve) => {
    const raf = window.requestAnimationFrame, g = window.__game, update = g.update;
    const ctx = document.getElementById('game').getContext('2d');
    const own = document.createElement('canvas'); own.width = 1280; own.height = 800;
    const job = own.getContext('2d');
    const steps = [], works = [], jobs = [], gaps = [];
    const median = (a) => a.sort((x, y) => x - y)[a.length >> 1];
    let last = null;
    g.update = function (dt) { const t0 = performance.now(); update.call(this, dt); steps.push(performance.now() - t0); };
    // The game asks for its next frame through window.requestAnimationFrame at the start of each one.
    window.requestAnimationFrame = (callback) => raf.call(window, (now) => {
      if (last !== null) gaps.push(now - last);
      last = now;
      let t0 = performance.now();
      callback(now);
      ctx.getImageData(0, 0, 1, 1);
      works.push(performance.now() - t0);
      t0 = performance.now();
      for (let i = 0; i < 300; i++) {
        job.fillStyle = i % 2 ? '#3a86ff' : '#ff006e';
        job.beginPath(); job.arc((i * 97) % 1280, (i * 61) % 800, 60, 0, 7); job.fill();
      }
      job.getImageData(0, 0, 1, 1);
      jobs.push(performance.now() - t0);
      if (works.length < ${count}) return;
      window.requestAnimationFrame = raf;
      delete g.update;
      const work = median(works), fixed = median(jobs);
      resolve({ engine: median(steps), work, job: fixed, load: work / fixed, gap: median(gaps) });
    });
  })`);
}

// Loose smoke limits, well above what the heaviest scenes take.
const MAX_ENGINE = 12, MAX_LOAD = 24;

const describe = (m) => `engine ${m.engine.toFixed(2)} ms a step, frame ${m.work.toFixed(1)} ms of work, ${m.load.toFixed(1)} times the fixed job (${m.job.toFixed(1)} ms); a frame every ${m.gap.toFixed(1)} ms`;

module.exports = { measureFrames, describe, MAX_ENGINE, MAX_LOAD };
