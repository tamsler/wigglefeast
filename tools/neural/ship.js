#!/usr/bin/env node
// Puts a trained network into the game (#260): writes it to mind-data.js, which the game loads. Usage:
//   node tools/neural/ship.js networks/network.json
// Training never does this: mind-data.js is public as soon as it is pushed, and a network says something
// about how the recorded player plays. Only the network goes in: no names, dates or recordings.
const fs = require('node:fs');
const path = require('node:path');
const { INPUTS } = require('./see.js');
const { CLASSES, read, write } = require('./network.js');

const FILE = path.resolve(__dirname, '..', '..', 'mind-data.js');

// The text of mind-data.js for the network in this text. Throws if it isn't one the game can use.
function shipped(text) {
  let nets;
  try { nets = read(text); } catch (err) { throw new Error(err instanceof SyntaxError ? 'Not a network file' : err.message); }
  for (const net of nets) {
    let from = INPUTS;
    for (const L of net) {
      if (L.inputs !== from || ![...L.w, ...L.bias].every(Number.isFinite)) throw new Error('Not a valid network: its layers don\'t fit');
      from = L.outputs;
    }
    if (from !== CLASSES + 1) throw new Error('Not a valid network: its layers don\'t fit');
  }
  const { networks } = JSON.parse(write(nets)); // only what the game needs, whatever else the file holds
  return '/* Wigglefeast: the network of the network bots (#260), written by tools/neural/ship.js. Don\'t edit. */\n' +
    `(typeof window !== 'undefined' ? window : globalThis).WormMind.load(${JSON.stringify({ networks })});\n`;
}

if (require.main === module) {
  const [from, to = FILE] = process.argv.slice(2);
  if (!from) { console.error('Usage: node tools/neural/ship.js networks/network.json'); process.exit(1); }
  try {
    const text = shipped(fs.readFileSync(from, 'utf8'));
    fs.writeFileSync(to, text);
    console.log(`Wrote ${path.relative(process.cwd(), to)}, ${Math.round(text.length / 1000)} KB. Once it is pushed, this network is public.`);
  } catch (err) { console.error(`${from}: ${err.message}. Nothing was written.`); process.exit(1); }
}

module.exports = { shipped };
