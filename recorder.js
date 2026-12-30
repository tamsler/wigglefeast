/* Wigglefeast — records the player's runs on their device when they ask for it (#242): the format,
   its checkpoints, exact replay and the storage. The page and tools/neural/replay.js share this
   file. Only openStore() and create() need a browser. */
(function (root) {
  'use strict';

  const CFG = {
    PIECE: 5, // seconds of game time per stored piece; each piece ends with a checkpoint
    LIMIT: 200e6, // bytes of recordings kept on the device; at the limit recording stops, nothing is deleted
    PIECE_UPDATES: 3000, // most updates in one piece, whatever the frame rate
  };
  const FORMAT = 1;
  const BYTES = 21; // per update: h and targetAngle (float64), zoom (float32), flags (1 byte), little-endian
  const FLAG = { boost: 1, eye: 2 }; // the rest of the flags byte: STEERING << 2
  const STEERING = ['mouse', 'keys', 'touch'];
  const ENDS = ['died', 'time', 'quit', 'stopped'];

  // ---------------------------------------------------------------------------
  // A checkpoint: a hash over the exact bits of what the world has come to. Any difference in a
  // worm's id, head, heading or mass, in the amount of food or in the time changes it.
  const f64 = new Float64Array(1), u32 = new Uint32Array(f64.buffer);
  function checkpoint(g) {
    let h = 2166136261;
    const add = (v) => {
      f64[0] = v;
      h = Math.imul(h ^ u32[0], 16777619);
      h = Math.imul(h ^ u32[1], 16777619);
    };
    for (const w of g.worms) { add(w.id); add(w.sx[0]); add(w.sy[0]); add(w.angle); add(w.mass); }
    add(g.food.length);
    add(g.time);
    return h >>> 0;
  }

  // ---------------------------------------------------------------------------
  // Format. A recording: { v, engine, date, run, part, seed, habits, spawn, world, sizes, checks,
  // end, data }. sizes: [update, width, height] whenever the window changed; checks: [updates done,
  // checkpoint]; end: one of ENDS, or null if it was cut off; data: BYTES per update. In an export
  // `data` is base64; in memory it is a Uint8Array.
  function toBase64(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function fromBase64(text) {
    const s = atob(text), out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }
  const viewOf = (bytes) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  function writeUpdate(view, i, u) {
    const o = i * BYTES;
    view.setFloat64(o, u.h, true);
    view.setFloat64(o + 8, u.targetAngle, true);
    view.setFloat32(o + 16, u.zoom, true);
    view.setUint8(o + 20, (u.boost ? FLAG.boost : 0) | (u.eye ? FLAG.eye : 0) | (Math.max(0, STEERING.indexOf(u.steering)) << 2));
  }
  function readUpdate(view, i) {
    const o = i * BYTES, flags = view.getUint8(o + 20);
    return { h: view.getFloat64(o, true), targetAngle: view.getFloat64(o + 8, true), zoom: view.getFloat32(o + 16, true), boost: (flags & FLAG.boost) !== 0, eye: (flags & FLAG.eye) !== 0, steering: STEERING[flags >> 2] };
  }

  const encode = (rec) => ({ ...rec, data: toBase64(rec.data) });

  // Export files are untrusted: every field is checked, and only known fields are kept. The world and
  // the habits are checked by the engine that made them, in replay().
  function decode(r) {
    const fail = (what) => { throw new Error('Not a valid recording: ' + what); };
    const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
    const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
    if (!isObj(r)) fail('not an object');
    if (r.v !== FORMAT) fail('unknown format version');
    if (typeof r.engine !== 'string' || !/^[0-9a-f]{16}$/.test(r.engine)) fail('engine');
    if (!int(r.date, 0, 1e15)) fail('date');
    if (!validRun(r.run)) fail('run id');
    if (!int(r.part, 1, 1e6)) fail('part');
    if (!int(r.seed, 0, 4294967295)) fail('seed');
    if (!isObj(r.habits)) fail('habits');
    if (!isObj(r.world)) fail('world');
    if (r.spawn !== null && !(isObj(r.spawn) && typeof r.spawn.name === 'string' && r.spawn.name.length <= 40 && int(r.spawn.skin, 0, 1000))) fail('spawn');
    if (r.end !== null && !ENDS.includes(r.end)) fail('end');
    if (typeof r.data !== 'string') fail('data');
    let data;
    try { data = fromBase64(r.data); } catch { fail('data is not base64'); }
    if (!data.length || data.length % BYTES !== 0) fail('data is cut off');
    const n = data.length / BYTES, view = viewOf(data);
    for (let i = 0; i < n; i++) {
      const u = readUpdate(view, i);
      if (!(u.h >= 0 && u.h <= 0.2)) fail(`time step of update ${i}`);
      if (!(Math.abs(u.targetAngle) <= 1e6)) fail(`heading of update ${i}`);
      if (!(u.zoom > 0 && u.zoom < 1e3)) fail(`zoom of update ${i}`);
      if (!u.steering) fail(`flags of update ${i}`);
    }
    if (!Array.isArray(r.sizes) || r.sizes.some((s) => !Array.isArray(s) || s.length !== 3 || !int(s[0], 0, n) || !int(s[1], 0, 1e5) || !int(s[2], 0, 1e5))) fail('window sizes');
    if (!Array.isArray(r.checks) || !r.checks.length || r.checks.some((c, i) => !Array.isArray(c) || c.length !== 2 || !int(c[0], i ? r.checks[i - 1][0] : 1, n) || !int(c[1], 0, 4294967295))) fail('checkpoints');
    if (r.checks[r.checks.length - 1][0] !== n) fail('no checkpoint at the end');
    return { v: r.v, engine: r.engine, date: r.date, run: r.run, part: r.part, seed: r.seed, habits: r.habits, spawn: r.spawn && { name: r.spawn.name, skin: r.spawn.skin }, world: r.world, sizes: r.sizes, checks: r.checks, end: r.end, data };
  }
  const validRun = (run) => typeof run === 'string' && /^[a-z0-9]{1,40}$/.test(run);

  // The recordings of an export file's text, each still to be decoded.
  function parseExport(text) {
    let d;
    try { d = JSON.parse(text); } catch { throw new Error('Not a recordings file: not valid JSON'); }
    if (d === null || typeof d !== 'object' || d.app !== 'wigglefeast' || d.kind !== 'recordings') throw new Error('Not a recordings file');
    if (d.v !== FORMAT) throw new Error('Unknown version of the recordings file');
    if (!Array.isArray(d.recordings)) throw new Error('Not a recordings file: no recordings');
    return d.recordings;
  }

  // ---------------------------------------------------------------------------
  // Plays a decoded recording back with engine E and compares every checkpoint. each(game, update,
  // i), if given, sees the world as the player did when they made that input. Stops at the first
  // difference: from there on it is another run.
  function replay(rec, E = root.WormEngine, each = null) {
    if (!E.validHabits(rec.habits)) throw new Error('Not a valid recording: habits');
    const g = new E.Game(null, rec.world, { seed: rec.seed, habits: { ...rec.habits } }); // checks the world
    if (rec.spawn) {
      if (g.player) throw new Error('Not a valid recording: two players');
      g.spawnPlayer(rec.spawn.name, rec.spawn.skin);
    }
    if (!g.player) throw new Error('Not a valid recording: no player');
    const view = viewOf(rec.data), updates = rec.data.length / BYTES, from = g.time;
    const out = { ok: true, updates, seconds: 0, checks: rec.checks.length, matched: 0, differsBy: null, end: rec.end };
    let k = 0;
    for (let i = 0; i < updates && out.ok; i++) {
      const u = readUpdate(view, i), p = g.player;
      if (p) {
        p.targetAngle = u.targetAngle;
        p.wantBoost = u.boost;
        if (each) each(g, u, i);
      }
      g.update(u.h);
      for (; k < rec.checks.length && rec.checks[k][0] === i + 1; k++) {
        if (checkpoint(g) === rec.checks[k][1]) { out.matched++; continue; }
        out.ok = false;
        out.differsBy = g.time - from;
        break;
      }
    }
    out.seconds = g.time - from;
    return out;
  }

  // ---------------------------------------------------------------------------
  // Storage (IndexedDB). `starts` holds how each recording begins, `pieces` its updates in order, and
  // `meta` the totals, always changed in the same transaction as what they count. Every github.io
  // page of this account can write here, so nothing read back is trusted or shown as markup.
  const DB_NAME = 'wormarena.recordings';
  const done = (tx) => new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error || new Error('storage failed')); // a failed request aborts it, and only then is tx.error set
  });
  const got = (req) => new Promise((resolve, reject) => { req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });
  function openStore() {
    let db = null;
    const open = () => db || (db = new Promise((resolve, reject) => {
      const req = root.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        req.result.createObjectStore('starts', { keyPath: 'id' });
        req.result.createObjectStore('pieces', { keyPath: ['rec', 'n'] });
        req.result.createObjectStore('meta');
      };
      req.onsuccess = () => {
        req.result.onversionchange = () => { req.result.close(); db = null; };
        req.result.onclose = () => { db = null; };
        resolve(req.result);
      };
      req.onerror = () => { db = null; reject(req.error); };
    }));
    const num = (v) => (Number.isFinite(v) && v >= 0 ? v : 0);
    const clean = (t) => ({ count: num(t && t.count), bytes: num(t && t.bytes), full: !!(t && t.full) });
    return {
      async totals() {
        return clean(await got((await open()).transaction('meta').objectStore('meta').get('totals')));
      },
      // Adds one piece, and with the first one the start. Resolves to the new totals; at the limit
      // nothing is written and totals.full is set.
      async add(start, piece) {
        const tx = (await open()).transaction(['starts', 'pieces', 'meta'], 'readwrite'), end = done(tx);
        end.catch(() => {}); // reported below; an abort during the read must not go unhandled
        const meta = tx.objectStore('meta'), t = clean(await got(meta.get('totals')));
        const size = piece.data.length + (start ? start.world.length : 0) + 200;
        try {
          if (t.full || t.bytes + size > CFG.LIMIT) t.full = true;
          else {
            if (start) { tx.objectStore('starts').add(start); t.count++; }
            tx.objectStore('pieces').add(piece);
            t.bytes += size;
          }
          meta.put(t, 'totals');
        } catch (err) { // all of it or nothing
          try { tx.abort(); } catch { /* it has already */ }
          throw err;
        }
        await end;
        return t;
      },
      async markFull() {
        const tx = (await open()).transaction('meta', 'readwrite'), end = done(tx), meta = tx.objectStore('meta');
        const t = clean(await got(meta.get('totals')));
        t.full = true;
        meta.put(t, 'totals');
        await end;
        return t;
      },
      async clear() {
        const tx = (await open()).transaction(['starts', 'pieces', 'meta'], 'readwrite');
        for (const s of ['starts', 'pieces', 'meta']) tx.objectStore(s).clear();
        await done(tx);
      },
      ids: async () => got((await open()).transaction('starts').objectStore('starts').getAllKeys()),
      // One whole recording, its pieces joined.
      async read(id) {
        const tx = (await open()).transaction(['starts', 'pieces']);
        const [start, pieces] = await Promise.all([
          got(tx.objectStore('starts').get(id)),
          got(tx.objectStore('pieces').getAll(root.IDBKeyRange.bound([id, 0], [id, Infinity]))),
        ]);
        const { id: _, world, ...rest } = start;
        const rec = { ...rest, sizes: [], checks: [], end: null, world: JSON.parse(world), data: new Uint8Array(pieces.reduce((s, p) => s + p.data.length, 0)) };
        let at = 0;
        for (const p of pieces) {
          rec.data.set(p.data, at);
          at += p.data.length;
          rec.sizes.push(...p.sizes);
          rec.checks.push(p.check);
          rec.end = p.end;
        }
        return rec;
      },
    };
  }

  // ---------------------------------------------------------------------------
  // Records runs for the page. Writes run in the background, one after another; a failed one ends
  // the recording and never the run. info is what Settings shows; changed() is called when it changes.
  function create(changed = () => {}) {
    const store = openStore();
    // failed: the last write didn't work; it stays until one does, or everything is deleted.
    const info = { available: true, count: 0, bytes: 0, full: false, failed: false };
    let live = null; // the recording being made
    let queue = Promise.resolve();
    const show = (t) => { Object.assign(info, t); changed(); };
    // Runs job after everything already queued. Its failure is the caller's; the queue goes on.
    const enqueue = (job) => { const p = queue.then(job); queue = p.catch(() => {}); return p; };
    const refresh = () => enqueue(async () => show({ ...(await store.totals()), available: true })).catch(() => show({ available: false }));
    const failed = async (err, rec) => {
      if (live === rec) live = null;
      console.warn('Recording stopped:', err);
      if (err && err.name === 'QuotaExceededError') { try { show(await store.markFull()); } catch { show({ full: true }); } } else show({ failed: true });
    };

    // Hands the updates so far to the storage, with a checkpoint of the world after them.
    function flush(g, end) {
      const L = live;
      if (!L.n && !(end && L.pieces)) return; // nothing new; an end right after a piece is still written
      L.done += L.n;
      const piece = { rec: L.start.id, n: L.pieces++, data: L.data.slice(0, L.n * BYTES), sizes: L.sizes, check: [L.done, checkpoint(g)], end };
      const start = piece.n === 0 ? L.start : null;
      L.n = 0;
      L.sizes = [];
      L.next = g.time + CFG.PIECE;
      enqueue(async () => {
        if (L.lost) return; // an earlier piece is missing: the rest would not replay
        try {
          const t = await store.add(start, piece);
          if (t.full) { L.lost = true; if (live === L) live = null; }
          show({ ...t, available: true, failed: false });
        } catch (err) { L.lost = true; await failed(err, L); }
      });
    }

    return {
      info,
      refresh,
      get live() { return live !== null; },
      ready: () => info.available && !info.full,
      // start: { run, part, seed, habits, spawn, world }, as the live game g was just built from it.
      begin(start, g) {
        const data = new Uint8Array(CFG.PIECE_UPDATES * BYTES);
        const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`; // sorts by date
        live = {
          start: { id, v: FORMAT, engine: root.WormEngine.engineId(), date: Date.now(), ...start, world: JSON.stringify(start.world) },
          data, view: viewOf(data), n: 0, done: 0, pieces: 0, sizes: [], w: -1, h: -1, next: g.time + CFG.PIECE, busy: false, end: null, lost: false,
        };
      },
      // Around every update of a recorded run: the input just before it, then the world after it.
      // size: [width, height] of the window.
      before(update, size) {
        const L = live;
        if (!L) return;
        if (size[0] !== L.w || size[1] !== L.h) { L.w = size[0]; L.h = size[1]; L.sizes.push([L.done + L.n, L.w, L.h]); }
        writeUpdate(L.view, L.n++, update);
        L.busy = true;
      },
      after(g) {
        const L = live;
        if (!L) return;
        L.busy = false;
        if (L.end) { flush(g, L.end); live = null; } else if (g.time >= L.next || L.n >= CFG.PIECE_UPDATES) flush(g, null);
      },
      // Ends the recording. Called during an update (a death), it waits until the update is over, so
      // the last checkpoint sees a finished world.
      finish(end, g) {
        const L = live;
        if (!L) return;
        L.end = L.end || end;
        if (L.busy) return;
        flush(g, L.end);
        live = null;
      },
      clear: () => {
        if (live) { live.lost = true; live = null; }
        return enqueue(async () => { await store.clear(); show({ count: 0, bytes: 0, full: false, available: true, failed: false }); });
      },
      // All recordings as one file. Put together one recording at a time, so no single string has to
      // hold everything. One that can't be read is left out and counted in `skipped`.
      export: () => enqueue(async () => {
        const parts = [`{"app":"wigglefeast","kind":"recordings","v":${FORMAT},"recordings":[`];
        let skipped = 0;
        for (const id of await store.ids()) {
          let text;
          try { text = JSON.stringify(encode(await store.read(id))); } catch (err) { console.warn('Unreadable recording:', err); skipped++; continue; }
          parts.push(new Blob([(parts.length > 1 ? ',\n' : '\n') + text]));
        }
        parts.push('\n]}');
        const blob = new Blob(parts, { type: 'application/json' });
        if (typeof CompressionStream === 'undefined') return { blob, ext: 'json', skipped };
        return { blob: await new Response(blob.stream().pipeThrough(new CompressionStream('gzip'))).blob(), ext: 'json.gz', skipped };
      }),
      idle: () => queue,
    };
  }

  root.WormRecorder = { CFG, BYTES, ENDS, checkpoint, encode, decode, parseExport, validRun, readUpdate, writeUpdate, viewOf, replay, create };
})(typeof window !== 'undefined' ? window : globalThis);
