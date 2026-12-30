// The engine's own maths (#242): as good as Math, and the only maths world code uses.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('../engine.js');
const { Exact, CFG } = globalThis.WormEngine;

const close = (got, want, what) => assert.ok(Math.abs(got - want) <= 1e-14 * Math.max(1, Math.abs(want)), `${what}: ${got}, Math says ${want}`);

test('the engine\'s maths agrees with Math (#242)', () => {
  let s = 1;
  const rnd = () => { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  for (let i = 0; i < 50000; i++) {
    const a = (rnd() - 0.5) * 2000, small = (rnd() - 0.5) * 8, x = (rnd() - 0.5) * 20000, y = (rnd() - 0.5) * 20000;
    for (const v of [a, small]) { close(Exact.sin(v), Math.sin(v), `sin ${v}`); close(Exact.cos(v), Math.cos(v), `cos ${v}`); }
    close(Exact.atan2(y, x), Math.atan2(y, x), `atan2 ${y} ${x}`);
    close(Exact.atan2(small, x), Math.atan2(small, x), `atan2 ${small} ${x}`);
    close(Exact.hypot(x, y), Math.hypot(x, y), `hypot ${x} ${y}`);
    const m = Math.exp(rnd() * 19); // masses up to 1e8
    close(Exact.log(m), Math.log(m), `log ${m}`);
    close(Exact.log(1 / m), Math.log(1 / m), `log ${1 / m}`);
    close(Exact.log10(m), Math.log10(m), `log10 ${m}`);
    close(Exact.exp(-rnd() * 50), Math.exp(-(s / 0x7fffffff) * 50), 'exp');
    for (const p of [0.08, 0.3, 0.4, CFG.GROWTH_POWER, 0.72, 2]) close(Exact.pow(m, p), Math.pow(m, p), `pow ${m} ${p}`);
    close(Exact.pow(0.5, m), Math.pow(0.5, m), `pow 0.5 ${m}`);
  }
});

test('the engine\'s maths handles the special cases like Math (#242)', () => {
  const axes = [0, -0, 1, -1, 5, -5, 1e-300, -1e-300];
  for (const y of axes) for (const x of axes) {
    const got = Exact.atan2(y, x), want = Math.atan2(y, x);
    close(got, want, `atan2 ${y} ${x}`);
    if (want === 0) assert.ok(Object.is(got, want), `sign of atan2 ${y} ${x}`);
  }
  assert.equal(Exact.sin(0), 0);
  assert.equal(Exact.cos(0), 1);
  close(Exact.sin(Math.PI / 2), 1, 'sin pi/2');
  close(Exact.cos(Math.PI), -1, 'cos pi');
  assert.equal(Exact.exp(0), 1);
  assert.equal(Exact.exp(-1e6), 0);
  assert.equal(Exact.log(1), 0);
  assert.equal(Exact.log(0), -Infinity);
  assert.equal(Exact.pow(0, 0.3), 0);
  assert.equal(Exact.pow(7, 0), 1);
  assert.equal(Exact.pow(-3, 2), 9);
  assert.equal(Exact.hypot(3, -4), 5);
  for (const f of ['sin', 'cos', 'exp', 'log']) assert.ok(Number.isNaN(Exact[f](NaN)), `${f} NaN`);
  assert.ok(Number.isNaN(Exact.atan2(NaN, 1)));
});

test('world code uses only maths that is the same everywhere (#242)', () => {
  const code = fs.readFileSync(path.join(__dirname, '..', 'engine.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  const used = [...new Set(code.match(/\bMath\.\w+/g).map((m) => m.slice(5)))].sort();
  const exact = ['PI', 'abs', 'ceil', 'floor', 'imul', 'max', 'min', 'round', 'sign', 'sqrt']; // defined to the last digit
  assert.deepEqual(used.filter((f) => !exact.includes(f)), ['random'], 'Math.random only seeds worlds; anything else belongs in Exact');
  assert.ok(!/\*\*/.test(code), 'the ** operator is as loose as Math.pow');
});
