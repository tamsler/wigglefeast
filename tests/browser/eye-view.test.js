// Eye view (#225): V switches between the top view and a 3D view from inside the player's head,
// with mirrors and a lane guide; steering is relative to the worm there.
// Run with `node --test "tests/**/*.test.js"`.
const test = require('node:test');
const assert = require('node:assert/strict');
const { launch, gameUrl } = require('../helpers/browser');

const hidden = (id) => `document.getElementById('${id}').classList.contains('hidden')`;
const view = (page) => page.eval('window.wigglefeastDebug.view()');
// Keeps every message about the view. The feed itself shows only the newest few, and a power-up or a
// kill can add one at any moment, so its last message need not be the one a key press caused.
const logViewFeed = (page) => page.eval(`(() => {
  window.__viewFeed = [];
  new MutationObserver((changes) => {
    for (const c of changes) for (const n of c.addedNodes) if (/^(👀|🗺)/u.test(n.textContent)) window.__viewFeed.push(n.textContent);
  }).observe(document.getElementById('feed'), { childList: true });
})()`);
const viewFeed = (page) => page.eval('window.__viewFeed.splice(0)'); // the messages since the last call
const pressV = (page, extra = {}) => page.send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyV', key: 'v', windowsVirtualKeyCode: 86, ...extra })
  .then(() => page.send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyV', key: 'v', windowsVirtualKeyCode: 86 }));
// Starts a step in a running game with the eye view on or off, whatever the step before left behind,
// so one failure doesn't make the next steps fail too.
async function inView(page, eye) {
  await page.eval('window.__tap = false');
  for (const code of ['ArrowLeft', 'ArrowRight']) await page.key('keyUp', code);
  if (!(await page.eval(hidden('death')))) { await page.click('#again'); await page.waitFor(`${hidden('death')} && window.__player && !window.__player.dead`, 'new run'); }
  if (!(await page.eval(hidden('paused')))) { await page.press('KeyP'); await page.waitFor(hidden('paused'), 'resumed'); }
  await page.frames(2);
  if ((await view(page)).eye !== eye) { await pressV(page); await page.waitFor(`window.wigglefeastDebug.view().eye === ${eye}`, eye ? 'eye view on' : 'top view'); }
}
const hasWebGL2 = (page) => page.eval(`!!document.createElement('canvas').getContext('webgl2')`);

test('eye view: switching and when it shows (#225)', async (t) => {
  let page;
  t.after(() => page && page.close());
  page = await launch({ webgl: true });
  await page.goto(gameUrl());
  if (!(await hasWebGL2(page))) { t.skip('this Chrome has no WebGL 2, even in software'); return; }
  await logViewFeed(page);
  await page.startRun();
  await page.eval('window.__player.shield = 1e9');

  await t.test('V turns the eye view on and off, with a message each time', async () => {
    assert.equal((await view(page)).eye, false, 'a run starts in the top view');
    await pressV(page);
    await page.waitFor('window.wigglefeastDebug.view().eye', 'eye view on');
    assert.deepEqual(await viewFeed(page), ['👀 Eye view']);
    assert.equal(await page.eval(`document.body.classList.contains('eye')`), true);
    assert.ok((await view(page)).stats.spheres > 0, 'the 3D view drew something');
    await pressV(page);
    await page.waitFor('!window.wigglefeastDebug.view().eye', 'top view again');
    assert.deepEqual(await viewFeed(page), ['🗺 Top view']);
    assert.equal(await page.eval(`document.body.classList.contains('eye')`), false);
  });

  await t.test('holding V switches once; Ctrl+V does nothing', async () => {
    await inView(page, false);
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
    await inView(page, true);
    await page.press('KeyP');
    await page.waitFor(`!${hidden('paused')}`, 'paused');
    await page.frames(3);
    assert.equal((await view(page)).eye, true, 'eye view behind the pause panel');
    await page.press('KeyP');
    await page.waitFor(hidden('paused'), 'resumed');
    assert.equal((await view(page)).eye, true);
  });

  await t.test('dying returns to the top view, and the next run starts there', async () => {
    await inView(page, true);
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
    await inView(page, true);
    await viewFeed(page);
    await page.eval(`window.__lose = document.getElementById('eye').getContext('webgl2').getExtension('WEBGL_lose_context'); window.__lose.loseContext()`);
    await page.waitFor('!window.wigglefeastDebug.view().eye', 'top view after the context is lost');
    assert.deepEqual(await viewFeed(page), ['🗺 Top view (eye view stopped)']);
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
  await logViewFeed(page);
  await page.startRun();
  await pressV(page);
  await page.frames(5);
  assert.deepEqual([(await view(page)).eye, (await view(page)).pick], [false, 'top']);
  assert.deepEqual(await viewFeed(page), ['🗺 Top view (eye view needs WebGL 2)']);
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

// Records the player's heading after every frame of a running game, and the frame at which a key went down
// or up. The tests below count frames and game time, never the clock: a busy machine can go without a
// frame for longer than any fixed wait, and the game counts at most 0.1 s a frame.
const RECORD = `(() => {
  const rec = [{ angle: window.__player.angle, target: window.__player.targetAngle, dt: 0, time: 0 }];
  let last = null;
  window.__tap = false; // true: let go of the left arrow after the first frame with it down
  const f = (t) => {
    requestAnimationFrame(f);
    const p = window.__player, dt = last === null ? 0 : Math.max(0, Math.min(0.1, (t - last) / 1000));
    last = t;
    if (!p || p.dead || !document.getElementById('paused').classList.contains('hidden')) return;
    rec.push({ angle: p.angle, target: p.targetAngle, dt, time: rec[rec.length - 1].time + dt });
    if (window.__tap && window.__up < window.__down) { window.__tap = false; window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowLeft' })); }
  };
  requestAnimationFrame(f);
  // The game handles a key in the next frame, so the frames from __down up to __up had it down.
  window.__down = window.__up = 0;
  window.addEventListener('keydown', (e) => { if (!e.repeat) window.__down = rec.length; }, true);
  window.addEventListener('keyup', () => { if (window.__up <= window.__down) window.__up = rec.length; }, true);
  // Waits for that many seconds of game time (0.1 s is at least one frame); returns the next frame's number.
  window.__play = (seconds) => new Promise((resolve, reject) => {
    const from = rec[rec.length - 1].time;
    const timer = setTimeout(() => reject(new Error('the game stood still')), 30000);
    const check = () => {
      if (rec[rec.length - 1].time - from >= seconds - 1e-9) { clearTimeout(timer); resolve(rec.length); } else requestAnimationFrame(check);
    };
    requestAnimationFrame(check);
  });
  // How far (radians, + is to the right) the heading or the target turned in each frame from i up to j.
  const turns = (i, j, what) => rec.slice(i, j).map((r, k) => {
    const d = r[what] - rec[i + k - 1][what];
    return { d: d - 2 * Math.PI * Math.round(d / (2 * Math.PI)), dt: r.dt };
  });
  window.__turn = (i, j) => turns(i, j, 'angle').reduce((sum, r) => sum + r.d, 0);
  // The same as turn rates, in radians per second of game time.
  window.__rates = (i, j, what = 'angle') => turns(i, j, what).filter((r) => r.dt > 0).map((r) => r.d / r.dt);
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
  const play = (seconds) => page.eval(`window.__play(${seconds})`);
  const turn = (from, to) => page.eval(`window.__turn(${from}, ${to})`);
  const rates = (from, to, what = 'angle') => page.eval(`window.__rates(${from}, ${to}, '${what}')`);
  // Turn rates over 0.3 s of game time, once the last input has had 0.2 s to take effect.
  const steadyRates = async () => { const from = await play(0.2); return rates(from, await play(0.3)); };
  const list = (r, digits = 2) => r.map((x) => x.toFixed(digits)).join(', ');

  await t.test('top view: keys turn the target as before, about 4.2 rad/s (times the level\'s pace) while held', async () => {
    await inView(page, false);
    await page.key('keyDown', 'ArrowRight'); // the keyboard takes over from the mouse, in the first frame that sees it
    await play(0.1);
    await page.key('keyUp', 'ArrowRight');
    await play(0.1);
    await page.key('keyDown', 'ArrowRight');
    await play(0.3);
    await page.key('keyUp', 'ArrowRight');
    await page.frames(2);
    const [down, up] = await page.eval('[window.__down, window.__up]');
    const held = await rates(down, up, 'target'), full = 4.2 * (await page.eval('window.__game.pace'));
    assert.ok(held.length >= 3 && held.every((r) => Math.abs(r - full) < 0.05), `target turn rates (rad/s): ${list(held)}`);
  });

  await t.test('eye view: a short tap turns a few degrees and holds the new heading', async () => {
    await inView(page, true);
    await play(0.2);
    // The shortest tap: the page lets go after one frame, which no key event sent from here can time.
    await page.eval('window.__tap = true');
    await page.key('keyDown', 'ArrowLeft');
    const end = await play(0.5);
    await page.key('keyUp', 'ArrowLeft');
    const [down, up] = await page.eval('[window.__down, window.__up]');
    const during = await rates(down, up), after = (await turn(up, end)) * DEG;
    assert.equal(during.length, 1, 'the key was down for one frame');
    // A rate, so it holds at any frame rate; at most 0.1 s a frame, so at most 9°.
    assert.ok(during[0] < 0 && during[0] > -1.5, `turn rate during the tap (rad/s): ${list(during)}`);
    assert.ok(Math.abs(after) < 1, `no turning once released: ${after.toFixed(2)}°`);
  });

  await t.test('eye view: holding a key turns slowly at first, then faster, and stops on release', async () => {
    await inView(page, true);
    await page.key('keyDown', 'ArrowRight');
    await play(1);
    await page.key('keyUp', 'ArrowRight');
    const end = await play(0.5);
    const [down, up] = await page.eval('[window.__down, window.__up]');
    const held = await rates(down, up);
    const first = held[0], last = held[held.length - 1];
    const after = (await turn(up, end)) * DEG;
    assert.ok(held.length >= 4 && first > 0 && last > 2 * first, `turn rates (°/s) while held: ${held.map((r) => Math.round(r * DEG)).join(', ')}`);
    assert.ok(Math.abs(after) < 1, `stops on release: ${after.toFixed(2)}°`);
  });

  await t.test('eye view: the mouse a little off the middle turns more slowly than far off', async () => {
    await inView(page, true);
    const median = (r) => r.slice().sort((a, b) => a - b)[r.length >> 1];
    const rateAt = async (x) => { await page.mouse('mouseMoved', x, 400, 0); return median(await steadyRates()); };
    const near = await rateAt(700), farOff = await rateAt(1100);
    assert.ok(near > 0 && near < farOff * 0.5, `60 px right ${near.toFixed(2)} rad/s, 460 px right ${farOff.toFixed(2)} rad/s`);
  });

  await t.test('eye view: the mouse right of the middle keeps turning right; in the middle, straight on', async () => {
    await inView(page, true);
    await page.mouse('mouseMoved', 1100, 400, 0);
    const right = await steadyRates();
    assert.ok(right.length >= 3 && right.every((r) => r > 2), `turning right (rad/s): ${list(right)}`);
    await page.mouse('mouseMoved', 640, 400, 0);
    const straight = await steadyRates();
    assert.ok(straight.length >= 3 && straight.every((r) => Math.abs(r) < 0.05), `straight on (rad/s): ${list(straight, 3)}`);
  });

  await t.test('keys and the eye view turn the worm equally tightly on every level (#265)', async () => {
    const circle = {}; // radius: speed / turn rate
    for (const level of ['easy', 'normal', 'hard']) {
      const speed = await page.eval(`(() => {
        const pace = window.WormEngine.DIFFICULTY.${level}.pace;
        window.__game.pace = window.__player.pace = pace;
        return window.WormEngine.CFG.BASE_SPEED * pace;
      })()`);
      const radius = async () => { const r = await steadyRates(); return speed / (r.reduce((a, b) => a + b, 0) / r.length); };
      await inView(page, false);
      await page.key('keyDown', 'ArrowRight');
      const top = await radius();
      await page.key('keyUp', 'ArrowRight');
      await inView(page, true);
      await page.key('keyDown', 'ArrowRight');
      await play(0.6); // up to full speed
      const keys = await radius();
      await page.key('keyUp', 'ArrowRight');
      await page.mouse('mouseMoved', 1090, 400, 0);
      await page.mouse('mouseMoved', 1100, 400, 0);
      circle[level] = { top, keys, pointer: await radius() };
    }
    for (const level of ['normal', 'hard']) {
      for (const [how, r] of Object.entries(circle[level])) {
        assert.ok(Math.abs(r / circle.easy[how] - 1) < 0.03, `${level}, ${how}: a radius of ${r.toFixed(1)}, on easy ${circle.easy[how].toFixed(1)}`);
      }
    }
    await page.eval('window.__game.pace = window.__player.pace = window.WormEngine.DIFFICULTY[window.__game.settings.difficulty].pace');
  });

  await t.test('switching to eye view holds the heading until the mouse moves', async () => {
    await inView(page, false);
    await page.mouse('mouseMoved', 1100, 300, 0); // top view: steer toward the pointer, far to the right
    await play(0.2);
    await inView(page, true);
    const held = await steadyRates();
    assert.ok(held.length >= 3 && held.every((r) => Math.abs(r) < 0.05), `heading held (rad/s): ${list(held, 3)}`);
    await page.mouse('mouseMoved', 1100, 310, 0); // the mouse moves: it steers again, as a wheel
    const turning = await steadyRates();
    assert.ok(turning.length >= 3 && turning.every((r) => r > 2), `turning right again (rad/s): ${list(turning)}`);
  });
});
