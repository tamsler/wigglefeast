#!/usr/bin/env node
// Trains a small network on recorded play and says whether it predicts the player (#244). Usage:
//   node tools/neural/train.js recordings/*
// Writes networks/network.json and networks/report.txt, and keeps prepared examples in
// networks/examples/. Git ignores that folder: it says how someone plays. See README.md for how to
// read the report. Not part of the game: the release check ignores tools/.
const fs = require('node:fs');
const path = require('node:path');
const { AHEAD, fromFiles } = require('./examples.js');
const { INPUTS } = require('./see.js');
const { write } = require('./network.js');
const { BAR, judge } = require('./judge.js');

const DIR = path.resolve(__dirname, '..', '..', 'networks');
const f1 = (v) => (Number.isFinite(v) ? v.toFixed(1) : '–');
const pct = (a, n) => (n ? `${Math.round((100 * a) / n)}%` : '–');
const clock = (minutes) => `${Math.floor(minutes)}:${String(Math.floor((minutes % 1) * 60)).padStart(2, '0')}`;

function report(r, { used, left }) {
  const lines = [`Recordings: ${used.length} used, ${left.length} left out`];
  for (const l of left) lines.push(`  left out: ${l.what}: ${l.reason}`);
  lines.push(`Data: ${r.runs} run${r.runs === 1 ? '' : 's'}, ${clock(r.minutes)} of play, ${r.examples} examples`);
  if (r.judged) {
    const s = r.all, sides = (x) => `right side ${pct(x.side, x.sharp).padStart(4)}, Hard bot ${pct(x.bot, x.sharp).padStart(4)}, of ${x.sharp}`;
    lines.push('', 'On runs it has never seen:',
      `  Heading in ${AHEAD} s: loss ${(s.loss / s.n).toFixed(3)}, frequencies ${(Math.min(s.overall, s.bySize) / s.n).toFixed(3)}: ${f1(r.heading.value)}% lower (range ${f1(r.heading.lo)} to ${f1(r.heading.hi)})`,
      `  Sharp turns: ${sides(s)}: ${f1(r.sides.value)} points better (range ${f1(r.sides.lo)} to ${f1(r.sides.hi)})`,
      `  Boost: right ${pct(s.boost, s.n)}, always the usual answer ${pct(s.usualBoost, s.n)}`,
      '', 'Sharp turns by game:');
    for (const [name, x] of r.bySettings) lines.push(`  ${name.padEnd(20)} ${sides(x)}`);
    lines.push('Sharp turns by mass:');
    for (const [name, x] of r.bySize) lines.push(`  ${name.padEnd(20)} ${sides(x)}`);
    if (r.shares.length > 1) {
      lines.push('Trained on fewer runs:');
      for (const x of r.shares) lines.push(`  ${`${100 * x.share}% of them`.padEnd(20)} heading ${f1(x.heading)}% lower, sharp turns ${f1(x.sides)} points better`);
    }
  }
  lines.push('', `Bar: heading ${BAR.heading}% lower and sharp turns ${BAR.sides} points better for the whole range, and ${BAR.sidesMean} points on average`, `Verdict: ${r.verdict.toUpperCase()} (${r.why})`);
  return lines.join('\n') + '\n';
}

async function main(files, { dir = DIR, workers, log = (text) => console.error(text) } = {}) {
  const start = Date.now(), data = await fromFiles(files, { dir: path.join(dir, 'examples'), workers, log });
  if (!data.used.length) {
    for (const l of data.left) log(`left out: ${l.what}: ${l.reason}`);
    log('Nothing to train on.');
    return null;
  }
  const r = await judge(data.used, { workers, log }), text = report(r, data);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'network.json'), write(r.net, { inputs: INPUTS, ahead: AHEAD }));
  fs.writeFileSync(path.join(dir, 'report.txt'), text);
  log(`Done in ${Math.round((Date.now() - start) / 1000)} s. The network is in ${path.relative(process.cwd(), path.join(dir, 'network.json'))}.\n`);
  return text;
}

if (require.main === module) {
  const files = process.argv.slice(2);
  if (!files.length) { console.error('Usage: node tools/neural/train.js recordings/*'); process.exit(1); }
  main(files).then((text) => { if (text) process.stdout.write(text); else process.exitCode = 1; });
}

module.exports = { main, report };
