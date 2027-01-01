// Menus stay usable on short screens (#21). Run with `node --test "tests/**/*.test.js"`.
const test = require('node:test');
const assert = require('node:assert/strict');
const { launch, gameUrl } = require('../helpers/browser');

const MEASURE = `(() => {
  const out = {};
  for (const [name, ids] of [['menu', ['#name', '#play', '#openStats', '#version']], ['stats', ['#totals', '#exportSave', '#closeStats']]]) {
    if (name === 'stats') document.getElementById('openStats').click();
    const panel = document.querySelector(name === 'menu' ? '#menu .panel' : '#statsScreen .panel');
    const p = panel.getBoundingClientRect();
    out[name] = {
      inView: p.top >= 0 && p.bottom <= innerHeight + 0.5,
      scrolls: panel.scrollHeight > panel.clientHeight,
      reachable: ids.every((id) => { const r = document.querySelector(id).getBoundingClientRect(); return r.top - p.top + panel.scrollTop >= 0 && r.bottom - p.top + panel.scrollTop <= panel.scrollHeight + 1; }),
    };
  }
  return out;
})()`;

// Phone landscape sizes, a typical laptop browser viewport, and a larger desktop.
for (const [width, height] of [[844, 390], [667, 375], [1280, 713], [1440, 900]]) {
  test(`menus fit and every control is reachable at ${width}x${height}`, async (t) => {
    let page;
    t.after(() => page && page.close());
    page = await launch({ width, height });
    await page.goto(gameUrl());
    await page.frames(5);
    const m = await page.eval(MEASURE);
    for (const name of ['menu', 'stats']) {
      assert.ok(m[name].inView, `${name} panel fits the screen`);
      assert.ok(m[name].reachable, `${name} controls reachable`);
      if (width >= 1000) assert.equal(m[name].scrolls, false, `${name} panel should not scroll on desktop`);
    }
  });
}

// Phones in portrait with touch (#165): the main menu fits without scrolling, and shows the touch
// hint instead of the mouse and keyboard hints. (Very short phones like 375x667 may still scroll.)
for (const [width, height] of [[390, 844], [412, 915], [360, 740]]) {
  test(`main menu fits a ${width}x${height} phone without scrolling`, async (t) => {
    const page = await launch({ width, height, mobile: true });
    t.after(() => page.close());
    await page.coarsePointer();
    await page.goto(gameUrl());
    await page.frames(3);
    const m = await page.eval(`(() => {
      const p = document.querySelector('#menu .panel'), shown = (s) => [...document.querySelectorAll(s)].some((e) => e.getClientRects().length > 0);
      return { over: p.scrollHeight - p.clientHeight, touch: shown('.help .touch'), desk: shown('.help .desk'), wide: document.documentElement.scrollWidth > innerWidth };
    })()`);
    assert.equal(m.over, 0, `menu panel scrolls by ${m.over}px`);
    assert.equal(m.touch, true, 'touch hint shows');
    assert.equal(m.desk, false, 'mouse and keyboard hints hidden');
    assert.equal(m.wide, false, 'no sideways scrolling');
  });
}

// Tablets and touch laptops may have a keyboard, so they keep the mouse and keyboard hints (#165 review).
test('a touch tablet keeps the keyboard hints', async (t) => {
  const page = await launch({ width: 820, height: 1180 });
  t.after(() => page.close());
  await page.coarsePointer();
  await page.goto(gameUrl());
  const shown = (s) => page.eval(`[...document.querySelectorAll(${JSON.stringify(s)})].some((e) => e.getClientRects().length > 0)`);
  assert.equal(await shown('.help .desk'), true, 'keyboard hints show');
  assert.equal(await shown('.help .touch'), true, 'touch hint shows');
});

// In-game HUD on touch screens (#11): the touch buttons and every HUD element fit
// inside the screen without overlapping, in portrait and landscape. The feed is
// transient and ignores taps, so it is left out.
const HUD = ['#boostBtn', '#pauseBtn', '#stats', '#leaderboard', '#minimap', '#powerups'];
const MEASURE_HUD = `(() => Object.fromEntries(${JSON.stringify(HUD)}.map((s) => {
  const el = document.querySelector(s), r = el.getBoundingClientRect();
  return [s, { shown: el.getClientRects().length > 0, left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }];
})))()`;

async function startTouchRun(t, width, height, coarse, mode = 'classic') {
  const page = await launch({ width, height });
  t.after(() => page.close());
  if (coarse) await page.coarsePointer();
  await page.goto(gameUrl());
  if (mode !== 'classic') await page.click(`#modePick button[data-v="${mode}"]`);
  await page.startRun();
  // Shielded, with every power-up running so their badges take the most space in the HUD.
  // Not x10 as well: one picked up by chance would make a seventh badge, so none are left lying around.
  await page.eval(`window.__game.powerups.length = 0; window.__game.powerupTarget = 0;
    Object.assign(window.__player, { shield: 1e9 }); Object.assign(window.__player.pw, { magnet: 15, x2: 15, x5: 15, x10: 0, speed: 15, zoom: 15, turn: 15 })`);
  await page.waitFor(`document.querySelectorAll('#powerups .badge:not(.hidden)').length === 6`, 'power-up badges');
  // Boosting, so the BOOST badge next to the score takes its space too (#37).
  await page.eval('window.__player.mass = 300');
  await page.key('keyDown', 'Space');
  await page.waitFor(`!document.getElementById('boostBadge').classList.contains('hidden')`, 'boost badge');
  // Freeze the world and fill the HUD with its widest realistic content, so it is measured at one
  // stable moment, at its worst, instead of while 30 bots keep changing it (#71). Frames still draw.
  // Bot names reach 16 characters once names run out (above 68 bots, "Name NN"), masses reach six
  // digits now that worms can grow massive (#82), and the player row shows a 16-character name.
  await page.eval(`(() => {
    const g = window.__game, p = window.__player;
    g.update = () => {};
    g.worms.filter((w) => w.ai).forEach((b, i) => { b.name = 'Captain Slurp 99'; b.mass = 199999 - i; });
    p.name = 'WWWWWWWWWWWWWWWW';
    if (g.settings.mode === 'survival') g.time = p.born + 59 * 60 + 59; // the clock's widest text: 59:59 · Level 60
    g.updateLeaderboard();
  })()`);
  await page.frames(15);
  return page;
}

// Includes widths just above the 600px breakpoint, where the badges once ran under Pause
// and into the leaderboard (#73).
for (const [width, height] of [[390, 844], [360, 640], [844, 390], [667, 375], [640, 360], [601, 844], [610, 844], [640, 844], [667, 844], [700, 844], [759, 1000], [760, 1000], [768, 1024]]) {
  test(`touch HUD fits without overlaps at ${width}x${height}`, async (t) => {
    const page = await startTouchRun(t, width, height, true);
    const m = await page.eval(MEASURE_HUD);
    assert.ok(await page.eval(`document.getElementById('boostBadge').getClientRects().length > 0`), 'boost badge shown');
    for (const s of HUD) {
      const r = m[s];
      assert.ok(r.shown, `${s} is shown`);
      assert.ok(r.left >= 0 && r.top >= 0 && r.right <= width + 0.5 && r.bottom <= height + 0.5, `${s} inside the screen: ${JSON.stringify(r)}`);
    }
    for (const s of ['#boostBtn', '#pauseBtn']) assert.ok(m[s].width >= 44 && m[s].height >= 44, `${s} at least 44px`);
    for (let i = 0; i < HUD.length; i++) {
      for (let j = i + 1; j < HUD.length; j++) {
        const a = m[HUD[i]], b = m[HUD[j]];
        const overlap = a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        assert.ok(!overlap, `${HUD[i]} overlaps ${HUD[j]}: ${JSON.stringify(a)} ${JSON.stringify(b)}`);
      }
    }
  });
}

// Includes narrow mouse-driven windows above the 600px breakpoint (#73).
for (const [width, height] of [[1280, 713], [1440, 900], [601, 600], [640, 360], [700, 500], [800, 600]]) {
  test(`desktop HUD fits without overlaps and has no touch buttons at ${width}x${height}`, async (t) => {
    const page = await startTouchRun(t, width, height, false);
    const m = await page.eval(MEASURE_HUD);
    assert.equal(m['#boostBtn'].shown, false, 'boost button hidden');
    assert.equal(m['#pauseBtn'].shown, false, 'pause button hidden');
    // The rest of the HUD fits without overlaps on desktop too (#63).
    const DESK = HUD.filter((s) => !s.endsWith('Btn'));
    for (const s of DESK) assert.ok(m[s].shown && m[s].left >= 0 && m[s].top >= 0 && m[s].right <= width + 0.5 && m[s].bottom <= height + 0.5, `${s} inside the screen`);
    for (let i = 0; i < DESK.length; i++) {
      for (let j = i + 1; j < DESK.length; j++) {
        const a = m[DESK[i]], b = m[DESK[j]];
        assert.ok(!(a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom), `${DESK[i]} overlaps ${DESK[j]}`);
      }
    }
  });
}

// The Timed and Survival clock (#12) sits above the score and must overlap nothing, with every power-up
// running, the player outside the top 10, the boost badge showing and (on touch) the buttons in place.
for (const mode of ['timed', 'survival']) {
  for (const [width, height, coarse] of [[390, 844, true], [360, 640, true], [844, 390, true], [640, 360, true], [1280, 713, false], [1440, 900, false]]) {
    test(`the ${mode} clock fits without overlaps at ${width}x${height}`, async (t) => {
      const page = await startTouchRun(t, width, height, coarse, mode);
      const shown = mode === 'timed' ? /^\d:\d\d$/ : /^\d+:\d\d · Level \d+$/;
      await page.waitFor(`${shown}.test(document.getElementById('clock').textContent)`, 'the clock text');
      const m = await page.eval(MEASURE_HUD);
      const c = await page.eval(`(() => { const e = document.getElementById('clock'), r = e.getBoundingClientRect(); return { shown: e.getClientRects().length > 0, left: r.left, top: r.top, right: r.right, bottom: r.bottom, clipped: e.scrollWidth > e.clientWidth }; })()`);
      assert.ok(c.shown, 'the clock is shown');
      assert.ok(c.left >= 0 && c.top >= 0 && c.right <= width + 0.5 && c.bottom <= height + 0.5, `the clock is inside the screen: ${JSON.stringify(c)}`);
      assert.equal(c.clipped, false, 'the clock text is not cut off');
      // The clock is part of the score area (#stats), so that area, clock included, is what must stay clear of the rest.
      const parts = HUD.filter((s) => coarse || !s.endsWith('Btn'));
      for (const s of parts) assert.ok(m[s].shown, `${s} is shown`);
      const inStats = (r) => r.left >= m['#stats'].left - 0.5 && r.right <= m['#stats'].right + 0.5 && r.top >= m['#stats'].top - 0.5 && r.bottom <= m['#stats'].bottom + 0.5;
      assert.ok(inStats(c), 'the clock is inside the score area');
      for (let i = 0; i < parts.length; i++) {
        for (let j = i + 1; j < parts.length; j++) {
          const a = m[parts[i]], b = m[parts[j]];
          assert.ok(!(a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom), `${parts[i]} overlaps ${parts[j]}: ${JSON.stringify(a)} ${JSON.stringify(b)}`);
        }
      }
    });
  }
}

// The Settings screen (#13) fits phones and desktops: every control can be reached, nothing scrolls
// sideways, no control overlaps its label or another control, and each can be pressed with a finger.
for (const [width, height, mobile] of [[1280, 713, false], [360, 640, true], [640, 360, true], [844, 390, true]]) {
  test(`Settings fits and every control is usable at ${width}x${height} (#13)`, async (t) => {
    const page = await launch({ width, height, mobile });
    t.after(() => page.close());
    if (mobile) await page.coarsePointer();
    await page.goto(gameUrl());
    await page.frames(3);
    await page.click('#openSettings');
    await page.frames(3);
    const line = await page.eval(`document.querySelector('#advanced summary').getBoundingClientRect().height`);
    assert.ok(line >= 28, `the Advanced line is ${line}px high`);
    await page.eval(`document.querySelector('#settingsScreen .panel').scrollTop = 1e6`); // down to the line, as a player gets there
    await page.click('#advanced summary');
    await page.frames(3);
    const seen = await page.eval(`(() => { const r = document.getElementById('recordPick').getBoundingClientRect(), p = document.querySelector('#settingsScreen .panel').getBoundingClientRect(); return [r.top - p.top, p.bottom - r.bottom]; })()`);
    assert.ok(Math.min(...seen) >= 0, `its first control is in view once it opens (#267): ${seen}`);
    await page.eval(`document.querySelector('#settingsScreen .panel').scrollTop = 0`);
    const m = await page.eval(`(() => {
      const panel = document.querySelector('#settingsScreen .panel'), p = panel.getBoundingClientRect();
      const controls = [...panel.querySelectorAll('button, input[type=range]')];
      const rects = controls.map((c) => ({ id: c.id || c.dataset.v, r: c.getBoundingClientRect() }));
      const overlap = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
      const clashes = [];
      for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) if (overlap(rects[i].r, rects[j].r)) clashes.push(rects[i].id + '/' + rects[j].id);
      for (const row of panel.querySelectorAll('.setting')) { // a label never runs into its control
        const [label, ctl] = [row.querySelector('.label').getBoundingClientRect(), row.querySelector('.seg, input').getBoundingClientRect()];
        if (overlap(label, ctl)) clashes.push('label/' + (row.querySelector('input') || row.querySelector('.seg')).id);
        if (row.querySelector('.label').scrollWidth > row.querySelector('.label').clientWidth + 1) clashes.push('label cut off: ' + row.querySelector('.label').textContent);
      }
      return {
        inView: p.top >= 0 && p.bottom <= innerHeight + 0.5 && p.left >= 0 && p.right <= innerWidth + 0.5,
        reachable: rects.every(({ r }) => r.left >= p.left - 1 && r.right <= p.right + 1 && r.top - p.top + panel.scrollTop >= 0 && r.bottom - p.top + panel.scrollTop <= panel.scrollHeight + 1),
        sideways: document.documentElement.scrollWidth > innerWidth || panel.scrollWidth > panel.clientWidth + 1,
        clashes,
        smallest: Math.min(...rects.map(({ r }) => r.height)),
        count: controls.length,
      };
    })()`);
    assert.ok(m.inView, 'the panel fits the screen');
    assert.ok(m.reachable, 'every control is inside the panel');
    assert.equal(m.sideways, false, 'no sideways scrolling');
    assert.deepEqual(m.clashes, [], 'nothing overlaps');
    assert.ok(m.count >= 8, `${m.count} controls`);
    assert.ok(m.smallest >= 28, `the smallest control is ${m.smallest}px high`);
    // Back stays reachable even when the panel scrolls.
    await page.eval(`document.querySelector('#settingsScreen .panel').scrollTop = 1e6`);
    assert.ok(await page.eval(`(() => { const r = document.getElementById('closeSettings').getBoundingClientRect(); return r.bottom <= innerHeight + 0.5 && r.top >= 0; })()`), 'Back can be scrolled into view');
  });
}
