// Eye view (#225): V switches between the top view and a 3D view from inside the player's head,
// with mirrors and a lane guide; steering is relative to the worm there.
// Run with `node --test "tests/**/*.test.js"`.
const test = require('node:test');
const assert = require('node:assert/strict');
const { launch, gameUrl, sleep } = require('../helpers/browser');

const hidden = (id) => `document.getElementById('${id}').classList.contains('hidden')`;
const view = (page) => page.eval('window.wigglefeastDebug.view()');
const lastFeed = (page) => page.eval(`(() => { const d = [...document.querySelectorAll('#feed div')]; return d.length ? d[d.length - 1].textContent : ''; })()`);
const pressV = (page, extra = {}) => page.send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyV', key: 'v', windowsVirtualKeyCode: 86, ...extra })
  .then(() => page.send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyV', key: 'v', windowsVirtualKeyCode: 86 }));
const hasWebGL2 = (page) => page.eval(`!!document.createElement('canvas').getContext('webgl2')`);

test('eye view: switching and when it shows (#225)', async (t) => {
  let page;
  t.after(() => page && page.close());
  page = await launch({ webgl: true });
  await page.goto(gameUrl());
  if (!(await hasWebGL2(page))) { t.skip('this Chrome has no WebGL 2, even in software'); return; }
  await page.startRun();
  await page.eval('window.__player.shield = 1e9');

  await t.test('V turns the eye view on and off, with a message each time', async () => {
    assert.equal((await view(page)).eye, false, 'a run starts in the top view');
    await pressV(page);
    await page.waitFor('window.wigglefeastDebug.view().eye', 'eye view on');
    assert.equal(await lastFeed(page), '👀 Eye view');
    assert.equal(await page.eval(`document.body.classList.contains('eye')`), true);
    assert.ok((await view(page)).stats.spheres > 0, 'the 3D view drew something');
    await pressV(page);
    await page.waitFor('!window.wigglefeastDebug.view().eye', 'top view again');
    assert.equal(await lastFeed(page), '🗺 Top view');
    assert.equal(await page.eval(`document.body.classList.contains('eye')`), false);
  });

  await t.test('holding V switches once; Ctrl+V does nothing', async () => {
    await page.send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyV', key: 'v', windowsVirtualKeyCode: 86 });
    for (let i = 0; i < 5; i++) await page.send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyV', key: 'v', windowsVirtualKeyCode: 86, autoRepeat: true });
    await page.send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyV', key: 'v', windowsVirtualKeyCode: 86 });
    await page.frames(5);
    assert.equal((await view(page)).eye, true, 'one switch while held');
    await pressV(page, { modifiers: 2 }); // Ctrl
    await page.frames(5);
    assert.equal((await view(page)).eye, true, 'Ctrl+V leaves the view alone');
  });

  await t.test('pausing keeps the eye view; resuming continues in it', async () => {
    await page.press('KeyP');
    await page.waitFor(`!${hidden('paused')}`, 'paused');
    await page.frames(3);
    assert.equal((await view(page)).eye, true, 'eye view behind the pause panel');
    await page.press('KeyP');
    await page.waitFor(hidden('paused'), 'resumed');
    assert.equal((await view(page)).eye, true);
  });

  await t.test('dying returns to the top view, and the next run starts there', async () => {
    await page.eval('window.__game.kill(window.__player, null)');
    await page.waitFor(`!${hidden('death')}`, 'death screen');
    await page.frames(3);
    assert.deepEqual([(await view(page)).eye, (await view(page)).pick], [false, 'top']);
    await page.click('#again');
    await page.waitFor(`${hidden('death')} && window.__player && !window.__player.dead`, 'new run');
    await page.frames(5);
    assert.equal((await view(page)).eye, false, 'the new run is in the top view');
  });

  await t.test('losing the 3D context drops to the top view; V brings it back once restored', async () => {
    await page.eval('window.__player.shield = 1e9');
    await pressV(page);
    await page.waitFor('window.wigglefeastDebug.view().eye', 'eye view on');
    await page.eval(`window.__lose = document.getElementById('eye').getContext('webgl2').getExtension('WEBGL_lose_context'); window.__lose.loseContext()`);
    await page.waitFor('!window.wigglefeastDebug.view().eye', 'top view after the context is lost');
    assert.equal(await lastFeed(page), '🗺 Top view (eye view stopped)');
    await page.eval(`new Promise((r) => { document.getElementById('eye').addEventListener('webglcontextrestored', r, { once: true }); window.__lose.restoreContext(); })`);
    await pressV(page);
    await page.waitFor('window.wigglefeastDebug.view().eye', 'eye view again');
    assert.equal(page.exceptions.length, 0, page.exceptions.join('\n'));
  });
});

test('eye view: V in the menu and while typing does nothing (#225)', async (t) => {
  let page;
  t.after(() => page && page.close());
  page = await launch({ webgl: true });
  await page.goto(gameUrl());
  await page.eval(`document.getElementById('name').value = ''; document.getElementById('name').focus()`);
  await page.send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyV', key: 'v', text: 'v', windowsVirtualKeyCode: 86 });
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyV', key: 'v', windowsVirtualKeyCode: 86 });
  assert.equal(await page.eval(`document.getElementById('name').value`), 'v', 'the letter is typed');
  assert.equal((await view(page)).pick, 'top');
});

test('eye view: without WebGL 2 the top view stays, with a message (#225)', async (t) => {
  let page;
  t.after(() => page && page.close());
  page = await launch();
  // Some Chromes (Linux CI) still offer WebGL 2 in software with the GPU off: take it away
  // before the game's scripts run, as a browser without WebGL 2 would be.
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `{
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) { return type === 'webgl2' ? null : get.call(this, type, ...rest); };
  }` });
  await page.goto(gameUrl());
  assert.equal(await hasWebGL2(page), false, 'this page has no WebGL 2');
  await page.startRun();
  await pressV(page);
  await page.frames(5);
  assert.deepEqual([(await view(page)).eye, (await view(page)).pick], [false, 'top']);
  assert.equal(await lastFeed(page), '🗺 Top view (eye view needs WebGL 2)');
  assert.equal(await page.eval(`getComputedStyle(document.getElementById('mirrorRear')).display`), 'none', 'no mirrors');
  assert.equal(page.exceptions.length, 0, page.exceptions.join('\n'));
});

// A paused run still draws the eye view but the world stands still, so a scene set up here stays put.
const SCENE = `(() => {
  const g = window.__game, p = window.__player, { SKINS } = window.WormEngine;
  window.__skin = (name) => SKINS.find((s) => s.name === name);
  // Everything else far away: other worms, food, power-ups and specials.
  window.__clear = () => {
    for (const w of g.worms) if (w !== p) { w.sx = w.sx.map((x) => x + 30000); w.updateBounds(); }
    for (const f of g.food) f.x += 30000;
    g.powerups.length = 0;
    g.specials.length = 0;
  };
  // A point 'ahead' along the player's heading and 'right' of it, in world units.
  window.__at = (ahead, right) => { const a = p.angle; return [p.sx[0] + Math.cos(a) * ahead - Math.sin(a) * right, p.sy[0] + Math.sin(a) * ahead + Math.cos(a) * right]; };
  // A frozen bot with its head there, heading at 'rel' to the player's heading.
  window.__bot = (ahead, right, rel, skin = 'Cherry Pop') => {
    const b = g.spawnBot(false), ba = p.angle + rel, [hx, hy] = window.__at(ahead, right);
    Object.assign(b, { shield: 1e9, mass: p.mass, thinkT: 1e9, angle: ba, targetAngle: ba, skin: window.__skin(skin) });
    const sp = b.r * 0.42;
    b.sx = b.sx.map((_, i) => hx - Math.cos(ba) * i * sp); b.sy = b.sy.map((_, i) => hy - Math.sin(ba) * i * sp); b.updateBounds();
    return b;
  };
  window.__away = (b) => { b.sx = b.sx.map((x) => x + 30000); b.updateBounds(); };
})()`;
const bright = (c) => c[0] + c[1] + c[2];
const far = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);

test('eye view: what it shows, mirrors and lane (#225)', async (t) => {
  let page;
  t.after(() => page && page.close());
  page = await launch({ webgl: true, width: 1280, height: 800 });
  await page.goto(gameUrl());
  if (!(await hasWebGL2(page))) { t.skip('this Chrome has no WebGL 2, even in software'); return; }
  await page.startRun();
  await page.eval(`window.__player.shield = 1e9; window.__player.mass = 60`);
  await pressV(page);
  await page.waitFor('window.wigglefeastDebug.view().eye', 'eye view on');
  await page.press('KeyP');
  await page.waitFor(`!${hidden('paused')}`, 'paused');
  await page.eval(SCENE);
  await page.eval(`window.__clear(); window.__player.skin = window.__skin('Tangerine')`);
  await page.frames(2);
  const project = (expr, i = 0) => page.eval(`(() => { const [x, y] = ${expr}; return window.wigglefeastDebug.eyeProject(x, y, window.__player.r, ${i}); })()`);
  const sampleAt = (exprs) => page.eval(`(() => { const d = window.wigglefeastDebug, r = window.__player.r;
    return d.eyeSample([${exprs.join(', ')}].map(([x, y, h = 0.5]) => d.eyeProject(x, y, h, 0))); })()`);

  await t.test("the player's own head doesn't block the view", async () => {
    const [c] = await page.eval('window.wigglefeastDebug.eyeSample([[256, 680]])');
    assert.ok(c[0] < 150, `floor, not the orange head, low on the left: ${c}`);
  });

  await t.test('a sphere near the side of the screen keeps its round outline', async () => {
    // In a wide window, a white orb 45° to the left and about 10 orb radii away: a point 90% of
    // the way out to its outline, on the side away from the middle, is still white. A quad lying
    // flat in the view plane instead of facing the camera cuts that part off with a straight edge.
    // The left mirror would cover that spot, so the side mirrors are hidden meanwhile.
    const sideMirrors = (shown) => page.eval(`for (const id of ['mirrorLeft', 'mirrorRight']) document.getElementById(id).style.display = ${shown ? "''" : "'none'"}`);
    await sideMirrors(false);
    await page.send('Emulation.setDeviceMetricsOverride', { width: 2400, height: 1000, deviceScaleFactor: 1, mobile: false });
    try {
      await page.waitFor(`document.getElementById('eye').width === 2400 && document.getElementById('eye').height === 1000`, 'wide eye view');
      const pts = await page.eval(`(() => {
        const g = window.__game, p = window.__player, rad = 1.5 + 20 * 0.55, h = rad * 1.3; // orb size and height (eye.js)
        const e = window.__at(0.3 * p.r, 0), d = 10 * rad, a = p.angle - Math.PI / 4; // the eye; 45° left of ahead
        const x = e[0] + Math.cos(a) * d, y = e[1] + Math.sin(a) * d;
        g.food.push({ x, y, v: 400, r: 20, c: '#ffffff', life: Infinity, ph: 0, dead: false, natural: false });
        const out = [Math.sin(a), -Math.cos(a)]; // square to the line of sight, away from the middle
        return [[x + out[0] * rad * 0.9, y + out[1] * rad * 0.9, h], [x, y, h]];
      })()`);
      await page.frames(2);
      const at = await page.eval(`${JSON.stringify(pts)}.map(([x, y, h]) => window.wigglefeastDebug.eyeProject(x, y, h))`);
      assert.ok(at[0][0] > 0 && at[0][0] < at[1][0], `the rim point is on screen, left of the orb's centre: ${JSON.stringify(at)}`);
      const [c, mid] = await page.eval(`window.wigglefeastDebug.eyeSample(${JSON.stringify(at.map((q) => q.slice(0, 2)))})`);
      assert.ok(bright(c) > 450, `the orb's outer edge is drawn: ${c} (its centre: ${mid}; at ${JSON.stringify(at)}; ${JSON.stringify((await view(page)).stats)})`);
    } finally {
      await sideMirrors(true);
      await page.eval('window.__clear()');
      await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
      await page.waitFor(`document.getElementById('eye').width === 1280 && document.getElementById('eye').height === 800`, 'eye view back to 1280');
    }
  });

  await t.test('a bot ahead and to the right shows on the right; ahead-left on the left', async () => {
    await page.eval('window.__b = window.__bot(400, 160, 0)');
    await page.frames(2);
    const [x] = await project('[window.__b.sx[0], window.__b.sy[0]]');
    assert.ok(x > 640, `ahead-right lands right of the middle: ${x}`);
    await page.eval('window.__away(window.__b); window.__b = window.__bot(400, -160, 0)');
    await page.frames(2);
    const [x2] = await project('[window.__b.sx[0], window.__b.sy[0]]');
    assert.ok(x2 < 640, `ahead-left lands left of the middle: ${x2}`);
    await page.eval('window.__away(window.__b)');
  });

  await t.test('a bot crossing to the right has its head at the right end', async () => {
    await page.eval('window.__b = window.__bot(300, 60, Math.PI / 2)');
    await page.frames(2);
    const [head] = await project('[window.__b.sx[0], window.__b.sy[0]]');
    const [tail] = await project('[window.__b.sx[window.__b.sx.length - 1], window.__b.sy[window.__b.sy.length - 1]]');
    assert.ok(head > tail, `head ${head} right of tail ${tail}`);
    await page.eval('window.__away(window.__b)');
  });

  await t.test('the lane: lines one body width apart and chevrons, lighter than the floor beside them', async () => {
    await page.frames(2);
    const [line, beside, chevron, between] = await sampleAt([
      'window.__at(8 * r, r)', 'window.__at(8 * r, 1.8 * r)', 'window.__at(6 * r, 0)', 'window.__at(7.5 * r, 0)',
    ]);
    assert.ok(bright(line) > bright(beside) + 60, `line ${line} vs floor ${beside}`);
    assert.ok(bright(chevron) > bright(between) + 60, `chevron ${chevron} vs floor ${between}`);
  });

  await t.test('a worm across the path hides the lane behind it', async () => {
    const point = 'window.__at(14 * r, r)';
    const [before] = await sampleAt([point]);
    await page.eval('window.__b = window.__bot(8 * window.__player.r, 3 * window.__player.r, Math.PI / 2)'); // its body trails left, across the lane
    await page.frames(2);
    const [after] = await sampleAt([point]);
    assert.ok(after[0] > after[2] + 40 && far(before, after) > 60, `the red worm, not the lane: ${before} -> ${after}`);
    await page.eval('window.__away(window.__b)');
  });

  await t.test('a bot behind shows in the rear mirror, not in the main view', async () => {
    const rect = await page.eval(`(() => { const m = document.getElementById('mirrorRear'), b = m.getBoundingClientRect(); return [b.left + m.clientLeft, b.top + m.clientTop]; })()`);
    await page.eval('window.__b = window.__bot(-400, 0, 0)');
    await page.frames(2);
    const p = await project('[window.__b.sx[3], window.__b.sy[3]]', 1);
    assert.ok(p, 'in front of the rear camera');
    const at = [rect[0] + p[0], rect[1] + p[1]];
    const [withBot, centre] = await page.eval(`window.wigglefeastDebug.eyeSample([${JSON.stringify(at)}, [640, 380]])`);
    await page.eval('window.__away(window.__b)');
    await page.frames(2);
    const [without, centre2] = await page.eval(`window.wigglefeastDebug.eyeSample([${JSON.stringify(at)}, [640, 380]])`);
    assert.ok(far(withBot, without) > 60, `the mirror shows the bot: ${withBot} vs ${without}`);
    assert.ok(far(centre, centre2) < 20, `the windscreen doesn't: ${centre} vs ${centre2}`);
  });

  await t.test('a bot behind on the left shows in the left mirror, not the right one', async () => {
    await page.eval('window.__b = window.__bot(-300, -250, 0)');
    await page.frames(2);
    const size = await page.eval(`(() => { const m = document.getElementById('mirrorLeft'); return [m.clientWidth, m.clientHeight]; })()`);
    const left = await project('[window.__b.sx[0], window.__b.sy[0]]', 2);
    const right = await project('[window.__b.sx[0], window.__b.sy[0]]', 3);
    assert.ok(left && left[0] > 0 && left[0] < size[0] && left[1] > 0 && left[1] < size[1], `inside the left mirror: ${left}`);
    assert.ok(!right || right[0] < 0 || right[0] > size[0], `outside the right mirror: ${right}`);
    await page.eval('window.__away(window.__b)');
  });

  await t.test('mirror frames show only in eye view; messages sit below the rear mirror', async () => {
    const layout = () => page.eval(`(() => { const m = document.getElementById('mirrorRear'), f = document.getElementById('feed');
      return { mirrors: [...document.querySelectorAll('.mirror')].map((e) => getComputedStyle(e).display), mirrorBottom: m.getBoundingClientRect().bottom, feedTop: f.getBoundingClientRect().top }; })()`);
    const on = await layout();
    assert.deepEqual(on.mirrors, ['block', 'block', 'block']);
    assert.ok(on.feedTop >= on.mirrorBottom, `feed ${on.feedTop} below mirror ${on.mirrorBottom}`);
    await page.press('KeyP');
    await page.waitFor(hidden('paused'), 'resumed');
    await pressV(page);
    await page.waitFor('!window.wigglefeastDebug.view().eye', 'top view');
    assert.deepEqual((await layout()).mirrors, ['none', 'none', 'none']);
    await pressV(page);
    await page.waitFor('window.wigglefeastDebug.view().eye', 'eye view again');
  });

  await t.test('on a short laptop window the side mirrors stay clear of the leaderboard', async () => {
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false });
    await page.frames(5);
    const [lb, mirror] = await page.eval(`['leaderboard', 'mirrorRight'].map((id) => { const b = document.getElementById(id).getBoundingClientRect(); return [b.top, b.bottom, b.left, b.right]; })`);
    assert.ok(mirror[0] >= lb[1], `mirror top ${mirror[0]} below the leaderboard's bottom ${lb[1]}`);
    assert.ok(mirror[1] <= 657, `mirror inside the window: ${mirror[1]}`);
  });

  await t.test('resizing the window resizes the eye view', async () => {
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1100, height: 700, deviceScaleFactor: 1, mobile: false });
    await page.waitFor(`document.getElementById('eye').width === 1100 && document.getElementById('eye').height === 700`, 'eye canvas at the new size');
    await page.frames(3);
    assert.ok((await view(page)).stats.spheres > 0, 'still drawing');
    assert.equal(page.exceptions.length, 0, page.exceptions.join('\n'));
  });
});

// Records the player's heading every frame, by the frame's own timestamp (the one the game's dt
// comes from), and when keys go down and up.
const RECORD = `(() => {
  window.__rec = [];
  const f = (t) => { const p = window.__player; if (p && !p.dead) window.__rec.push([t, p.angle, p.targetAngle]); requestAnimationFrame(f); };
  requestAnimationFrame(f);
  window.addEventListener('keydown', (e) => { if (!e.repeat) window.__down = performance.now(); }, true);
  window.addEventListener('keyup', () => { window.__up = performance.now(); }, true);
  // Signed turn (radians, + is to the right) between two page times.
  window.__turn = (t0, t1) => {
    let s = 0;
    for (let i = 1; i < window.__rec.length; i++) {
      const [t, a] = window.__rec[i];
      if (t <= t0 || t > t1) continue;
      let d = a - window.__rec[i - 1][1];
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      s += d;
    }
    return s;
  };
  // Each frame's turn rate (radians per second of game time; the game counts at most 0.1 s a frame)
  // for the frames between two page times: of the heading (k = 1) or of the target heading (k = 2).
  window.__rates = (t0, t1, k = 1) => {
    const out = [];
    for (let i = 1; i < window.__rec.length; i++) {
      const t = window.__rec[i][0], tp = window.__rec[i - 1][0], a = window.__rec[i][k], ap = window.__rec[i - 1][k];
      if (t <= t0 || t > t1) continue;
      let d = a - ap;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      out.push(d / Math.min(0.1, (t - tp) / 1000));
    }
    return out;
  };
})()`;
const DEG = 180 / Math.PI;

test('eye view: steering (#225)', async (t) => {
  let page;
  t.after(() => page && page.close());
  page = await launch({ webgl: true });
  await page.goto(gameUrl());
  if (!(await hasWebGL2(page))) { t.skip('this Chrome has no WebGL 2, even in software'); return; }
  await page.startRun();
  await page.eval(`window.__player.shield = 1e9; window.__player.mass = 60`);
  await page.eval(RECORD);
  const tapKey = async (code, ms) => { await page.key('keyDown', code); await sleep(ms); await page.key('keyUp', code); };
  const turn = (from, to) => page.eval(`window.__turn(${from}, ${to})`);

  await t.test('top view: keys turn the target as before, about 4.2 rad/s while held', async () => {
    await tapKey('ArrowRight', 30); // the keyboard takes over from the mouse
    await page.frames(10);
    await page.key('keyDown', 'ArrowRight');
    await sleep(250);
    await page.key('keyUp', 'ArrowRight');
    await page.frames(2);
    const [down, up] = await page.eval('[window.__down, window.__up]');
    // Per frame in game time, so a slow, busy machine reads the same.
    const rates = (await page.eval(`window.__rates(${down}, ${up}, 2)`)).filter((r) => r !== 0);
    assert.ok(rates.length > 0 && rates.every((r) => Math.abs(r - 4.2) < 0.05), `target turn rates (rad/s): ${rates.map((r) => r.toFixed(2)).join(', ')}`);
  });

  await pressV(page);
  await page.waitFor('window.wigglefeastDebug.view().eye', 'eye view on');

  await t.test('eye view: a short tap turns a few degrees and holds the new heading', async () => {
    await page.frames(10);
    // One drawn frame with the key down: software WebGL draws about every 0.1 s, so this is a
    // tap of about a tenth of a second however fast the test machine is.
    await page.key('keyDown', 'ArrowLeft');
    await page.frames(1);
    await page.key('keyUp', 'ArrowLeft');
    await sleep(500);
    const [down, up, now] = await page.eval('[window.__down, window.__up, performance.now()]');
    const during = (await turn(down, up)) * DEG, after = (await turn(up + 50, now)) * DEG;
    assert.ok(during < 0 && during > -10, `a tap of ${Math.round(up - down)} ms turned ${during.toFixed(1)}°`);
    assert.ok(Math.abs(after) < 1, `no turning once released: ${after.toFixed(2)}°`);
  });

  await t.test('eye view: holding a key turns slowly at first, then faster, and stops on release', async () => {
    await page.key('keyDown', 'ArrowRight');
    await sleep(1200);
    await page.key('keyUp', 'ArrowRight');
    await sleep(500);
    const [down, up, now] = await page.eval('[window.__down, window.__up, performance.now()]');
    // Frame by frame, so it holds however unevenly a busy machine draws.
    const rates = (await page.eval(`window.__rates(${down}, ${up})`)).filter((r) => r !== 0);
    const first = rates[0], last = rates[rates.length - 1];
    const after = await turn(up + 50, now);
    assert.ok(rates.length >= 4 && first > 0 && last > 2 * first, `turn rates (°/s) while held: ${rates.map((r) => Math.round(r * DEG)).join(', ')}`);
    assert.ok(Math.abs(after * DEG) < 1, `stops on release: ${(after * DEG).toFixed(2)}°`);
  });

  await t.test('eye view: the mouse a little off the middle turns more slowly than far off', async () => {
    const median = (r) => r.slice().sort((a, b) => a - b)[r.length >> 1];
    const rateAt = async (x) => {
      await page.mouse('mouseMoved', x, 400, 0);
      await sleep(500);
      const now = await page.eval('performance.now()');
      return median(await page.eval(`window.__rates(${now - 300}, ${now})`));
    };
    const near = await rateAt(700), farOff = await rateAt(1100);
    assert.ok(near > 0 && near < farOff * 0.5, `60 px right ${near.toFixed(2)} rad/s, 460 px right ${farOff.toFixed(2)} rad/s`);
  });

  await t.test('eye view: the mouse right of the middle keeps turning right; in the middle, straight on', async () => {
    // Per frame in game time, so a slow, busy machine reads the same.
    await page.mouse('mouseMoved', 1100, 400, 0);
    await sleep(500);
    let now = await page.eval('performance.now()');
    const right = await page.eval(`window.__rates(${now - 300}, ${now})`);
    assert.ok(right.length > 0 && right.every((r) => r > 2), `turning right (rad/s): ${right.map((r) => r.toFixed(2)).join(', ')}`);
    await page.mouse('mouseMoved', 640, 400, 0);
    await sleep(500);
    now = await page.eval('performance.now()');
    const straight = await page.eval(`window.__rates(${now - 250}, ${now})`);
    assert.ok(straight.length > 0 && straight.every((r) => Math.abs(r) < 0.05), `straight on (rad/s): ${straight.map((r) => r.toFixed(3)).join(', ')}`);
  });

  await t.test('switching to eye view holds the heading until the mouse moves', async () => {
    await pressV(page);
    await page.waitFor('!window.wigglefeastDebug.view().eye', 'top view');
    await page.mouse('mouseMoved', 1100, 300, 0); // top view: steer toward the pointer, far to the right
    await sleep(200);
    await pressV(page);
    await page.waitFor('window.wigglefeastDebug.view().eye', 'eye view');
    await sleep(500);
    let now = await page.eval('performance.now()');
    const held = await page.eval(`window.__rates(${now - 300}, ${now})`);
    assert.ok(held.length > 0 && held.every((r) => Math.abs(r) < 0.05), `heading held (rad/s): ${held.map((r) => r.toFixed(3)).join(', ')}`);
    await page.mouse('mouseMoved', 1100, 310, 0); // the mouse moves: it steers again, as a wheel
    await sleep(500);
    now = await page.eval('performance.now()');
    const turning = await page.eval(`window.__rates(${now - 300}, ${now})`);
    assert.ok(turning.length > 0 && turning.every((r) => r > 2), `turning right again (rad/s): ${turning.map((r) => r.toFixed(2)).join(', ')}`);
  });
});
