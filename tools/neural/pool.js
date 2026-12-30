// Spreads jobs over worker threads (#244). `file` is a module that exports work(job); it calls
// serve(__filename, work) so that it answers when it is started as a worker. Results come back in the order of the
// jobs, whichever finishes first. With 0 workers the jobs run right here.
const os = require('node:os');
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');

const defaultWorkers = () => Math.max(1, Math.floor(os.availableParallelism() / 2)); // leaves room for everything else

function serve(file, work) {
  if (isMainThread || !workerData || workerData.pool !== file) return; // a module may load another that serves too
  parentPort.on('message', ({ i, job }) => {
    try { parentPort.postMessage({ i, result: work(job) }); } catch (err) { parentPort.postMessage({ i, error: err.stack || String(err) }); }
  });
}

async function run(file, jobs, workers = defaultWorkers(), done = () => {}) {
  if (!workers) { const { work } = require(file); return jobs.map((job, i) => { const r = work(job); done(i, r); return r; }); }
  const results = new Array(jobs.length), started = [];
  let next = 0;
  try {
    await Promise.all(Array.from({ length: Math.min(workers, jobs.length) }, () => new Promise((resolve, reject) => {
      const w = new Worker(file, { workerData: { pool: file } });
      started.push(w);
      const give = () => { if (next >= jobs.length) return resolve(); const i = next++; w.postMessage({ i, job: jobs[i] }); };
      w.on('error', reject);
      w.on('exit', (code) => reject(new Error(`a worker stopped (${code})`))); // without effect once it is resolved
      w.on('message', ({ i, result, error }) => {
        if (error) return reject(new Error(error));
        results[i] = result;
        done(i, result);
        give();
      });
      give();
    })));
  } finally { await Promise.all(started.map((w) => w.terminate())); }
  return results;
}

module.exports = { run, serve, defaultWorkers };
