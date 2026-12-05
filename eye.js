/* Wigglefeast — eye view (#225): the arena seen from inside the player's head, in WebGL 2.
   No libraries, so it still works from file://. window.WormEye.create(canvas) returns a renderer,
   or null when the browser can't draw it; main.js decides when it shows and where the cameras are.
   Worms are chains of shaded spheres (one per body segment, ray-traced on camera-facing quads so
   neighbours blend into a round, ridged tube); food and power-ups are glowing orbs; the floor is a
   hexagon grid that fades into distance fog; the arena's edge is a glowing wall. The same scene is
   drawn once per view: the windscreen, then each mirror into its own rectangle, flipped.
   Game x maps to GL x, game y (down the screen) to GL z, and GL y is height above the floor. */
(function () {
  'use strict';

  const SPHERE_VS = `#version 300 es
layout(location = 0) in vec2 corner;
layout(location = 1) in vec4 sph; // centre x, height, z; radius
layout(location = 2) in vec4 col; // rgb; how much it glows
uniform mat4 uView, uProj;
out vec3 vPos; out vec3 vC; out float vR; out vec4 vCol;
void main() {
  vec3 c = (uView * vec4(sph.xyz, 1.0)).xyz;
  float r = sph.w, d2 = dot(c, c);
  // Skip a sphere the eye is inside (the worm's own head) and one wholly behind the eye.
  if (d2 < r * r * 1.21 || c.z > r) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  // A quad square to the ray through the centre, at the centre: the sphere's outline there is a
  // circle of radius r / sqrt(1 - r^2 / d^2), wherever on screen it is.
  vec3 f = normalize(c), side = cross(f, vec3(0.0, 1.0, 0.0));
  side = dot(side, side) < 1e-6 ? vec3(1.0, 0.0, 0.0) : normalize(side); // straight up or down
  vec3 up = cross(side, f);
  float s = 1.05 * r / sqrt(max(0.05, 1.0 - r * r / d2));
  vec3 p = c + (corner.x * side + corner.y * up) * s;
  vPos = p; vC = c; vR = r; vCol = col;
  gl_Position = uProj * vec4(p, 1.0);
}`;
  const SPHERE_FS = `#version 300 es
precision highp float;
in vec3 vPos; in vec3 vC; in float vR; in vec4 vCol;
uniform mat4 uProj;
uniform vec3 uLight, uFog;
uniform vec2 uFogRange;
out vec4 o;
void main() {
  vec3 rd = normalize(vPos);
  float b = dot(rd, vC), h = b * b - dot(vC, vC) + vR * vR;
  if (h < 0.0) discard;
  float t = b - sqrt(h);
  vec3 p = rd * t, n = (p - vC) / vR;
  vec4 clip = uProj * vec4(p, 1.0);
  gl_FragDepth = clip.z / clip.w * 0.5 + 0.5;
  vec3 base = vCol.rgb;
  float diff = max(dot(n, uLight), 0.0);
  float spec = pow(max(dot(reflect(-uLight, n), -rd), 0.0), 28.0);
  float rim = pow(1.0 - max(dot(n, -rd), 0.0), 2.5);
  vec3 c = base * (0.32 + 0.78 * diff) + vec3(spec * 0.4) + base * rim * 0.25;
  c = mix(c, base * 1.25 + 0.25 * rim, vCol.a);
  o = vec4(mix(c, uFog, smoothstep(uFogRange.x, uFogRange.y, t)), 1.0);
}`;
  const FLOOR_VS = `#version 300 es
layout(location = 0) in vec2 corner;
uniform mat4 uViewProj;
uniform vec3 uEye;
uniform float uSize;
out vec2 vW;
void main() {
  vW = uEye.xz + corner * uSize;
  gl_Position = uViewProj * vec4(vW.x, 0.0, vW.y, 1.0);
}`;
  const FLOOR_FS = `#version 300 es
precision highp float;
in vec2 vW;
uniform vec3 uEye, uFog;
uniform vec2 uFogRange;
uniform float uR, uHex;
out vec4 o;
float hexDist(vec2 p) { p = abs(p); return max(dot(p, vec2(0.5, 0.8660254)), p.x); }
void main() {
  // Flat-top hexagons like the top view's floor: distance to the nearest cell centre's edge.
  vec2 uv = vW / uHex, r = vec2(1.7320508, 1.0), hh = r * 0.5;
  vec2 a = mod(uv, r) - hh, b = mod(uv - hh, r) - hh;
  vec2 g = dot(a, a) < dot(b, b) ? a : b;
  float edge = 0.5 - hexDist(g.yx), w = fwidth(edge);
  float groove = 1.0 - smoothstep(0.015, 0.015 + 1.5 * w, edge);
  float lit = (1.0 - smoothstep(0.03, 0.06 + 1.5 * w, edge)) - groove;
  float d = distance(vW, uEye.xz);
  float fade = 1.0 - smoothstep(uFogRange.x * 0.6, uFogRange.y * 0.8, d); // no shimmer far off
  vec3 c = mix(vec3(0.075, 0.095, 0.17), vec3(0.03, 0.04, 0.08), groove * fade);
  c += vec3(0.05, 0.06, 0.1) * lit * fade;
  c *= 0.85 + 0.3 * smoothstep(0.5, 0.0, edge); // soft shade toward each cell's edge
  if (length(vW) > uR) c = mix(c, vec3(0.3, 0.0, 0.07), 0.6); // outside the arena
  o = vec4(mix(c, uFog, smoothstep(uFogRange.x, uFogRange.y, d)), 1.0);
}`;
  const SKY_VS = `#version 300 es
layout(location = 0) in vec2 corner;
out vec2 vN;
void main() { vN = corner; gl_Position = vec4(corner, 0.999, 1.0); }`;
  const SKY_FS = `#version 300 es
precision highp float;
in vec2 vN;
uniform vec3 uFwd, uUp, uFog;
uniform float uTanY;
out vec4 o;
void main() {
  float y = normalize(uFwd + vN.y * uTanY * uUp + vec3(0.0)).y; // the ray's height; x doesn't change it
  o = vec4(mix(uFog, vec3(0.02, 0.025, 0.06), smoothstep(0.0, 0.45, y)), 1.0);
}`;
  const WALL_VS = `#version 300 es
layout(location = 0) in vec2 av; // angle, 0 at the floor to 1 at the top
uniform mat4 uViewProj;
uniform float uR, uH;
out float vV; out vec3 vP;
void main() {
  vV = av.y;
  vP = vec3(cos(av.x) * uR, av.y * uH, sin(av.x) * uR);
  gl_Position = uViewProj * vec4(vP, 1.0);
}`;
  const WALL_FS = `#version 300 es
precision highp float;
in float vV; in vec3 vP;
uniform vec3 uEye, uFog;
uniform vec2 uFogRange;
uniform float uPulse;
out vec4 o;
void main() {
  float a = (1.0 - vV) * (0.55 + 0.2 * uPulse);
  float f = smoothstep(uFogRange.x, uFogRange.y * 1.3, distance(vP, uEye));
  o = vec4(vec3(1.0, 0.24, 0.4) * a * (1.0 - f), a * (1.0 - f));
}`;
  // The lane ahead (main view only): two faint lines one body width apart, so you can judge
  // whether you fit through a gap, and two chevrons between them pointing straight ahead.
  // Laid on the floor in front of the head; u runs ahead, v across, both in world units.
  const GUIDE_VS = `#version 300 es
layout(location = 0) in vec2 corner;
uniform mat4 uViewProj;
uniform vec2 uHead, uFwd;
uniform float uHalf, uFrom, uTo;
out vec2 vUV;
void main() {
  float u = mix(uFrom, uTo, corner.y * 0.5 + 0.5), v = corner.x * uHalf * 1.4;
  vec2 w = uHead + uFwd * u + vec2(-uFwd.y, uFwd.x) * v;
  vUV = vec2(u, v);
  gl_Position = uViewProj * vec4(w.x, 0.4, w.y, 1.0);
}`;
  const GUIDE_FS = `#version 300 es
precision highp float;
in vec2 vUV;
uniform float uHalf, uFrom, uTo, uAlpha;
out vec4 o;
float band(float d, float w) { float aa = fwidth(d); return 1.0 - smoothstep(w, w + aa * 1.5, abs(d)); }
void main() {
  float u = vUV.x, v = vUV.y, av = abs(v);
  float lines = band(av - uHalf, uHalf * 0.05);
  float chev = 0.0; // a ^ shape: the tip is ahead, the arms reach back across the lane
  for (int k = 0; k < 2; k++) {
    float c = uFrom + uHalf * (5.0 + 3.0 * float(k));
    if (av < uHalf * 0.75) chev = max(chev, band(u - c + av * 0.9, uHalf * 0.11) * (1.0 - 0.35 * float(k)));
  }
  float fade = smoothstep(uFrom, uFrom + uHalf * 1.5, u) * (1.0 - smoothstep(uFrom + (uTo - uFrom) * 0.45, uTo, u));
  float a = max(lines * 0.55, chev * 0.7) * fade * uAlpha;
  o = vec4(vec3(0.85, 0.95, 1.0) * a, a);
}`;

  function compile(gl, vs, fs) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
      const name = gl.getActiveUniform(p, i).name;
      u[name] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  }

  // Column-major 4x4 matrices.
  function perspective(fovY, aspect, near, far, flip) {
    const f = 1 / Math.tan(fovY / 2), nf = 1 / (near - far);
    return new Float32Array([(flip ? -f : f) / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
  }
  // Camera at e looking along unit vector d, world up (0, 1, 0). Returns the matrix and its axes.
  function lookAlong(e, d) {
    let rx = -d[2], rz = d[0]; // right = d x up
    const rl = Math.hypot(rx, rz) || 1;
    rx /= rl; rz /= rl;
    const ux = -rz * d[1], uy = rz * d[0] - rx * d[2], uz = rx * d[1]; // up = right x d
    const m = new Float32Array([
      rx, ux, -d[0], 0,
      0, uy, -d[1], 0,
      rz, uz, -d[2], 0,
      -(rx * e[0] + rz * e[2]), -(ux * e[0] + uy * e[1] + uz * e[2]), d[0] * e[0] + d[1] * e[1] + d[2] * e[2], 1,
    ]);
    return { m, up: [ux, uy, uz] };
  }
  function mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      o[c * 4 + r] = s;
    }
    return o;
  }

  // Colours: CSS hex strings to [r, g, b] in 0..1, cached (food and skins use a small, fixed set).
  const rgbCache = new Map();
  const probe = document.createElement('canvas').getContext('2d');
  function rgb(css) {
    let v = rgbCache.get(css);
    if (v) return v;
    let hex = css;
    if (!/^#[0-9a-f]{6}$/i.test(css)) { probe.fillStyle = '#000'; probe.fillStyle = css; hex = probe.fillStyle; }
    v = /^#[0-9a-f]{6}$/i.test(hex) ? [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) : [1, 1, 1];
    if (rgbCache.size > 512) rgbCache.clear();
    rgbCache.set(css, v);
    return v;
  }
  // A skin's colour for segment i of n, close to how the top view paints it.
  function segColor(skin, i, n) {
    const cs = skin.colors;
    switch (skin.finish) {
      case 'gradient': {
        const x = (i / Math.max(1, n - 1)) * (cs.length - 1), k = Math.min(cs.length - 2, Math.floor(x)), f = x - k;
        const a = rgb(cs[k]), b = rgb(cs[k + 1]);
        return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
      }
      case 'neon': return rgb(cs[1 + (Math.floor(i / 6) % (cs.length - 1))]);
      case 'metallic': case 'spots': case 'holo': case 'ghost': return rgb(cs[0]);
      default: return rgb(cs[Math.floor(i / 3) % cs.length]);
    }
  }

  const FLOAT = 8; // floats per sphere: x, height, z, radius, r, g, b, glow
  function create(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
    if (!gl) return null;
    let sphere, floor, sky, wall, guide;
    try {
      sphere = compile(gl, SPHERE_VS, SPHERE_FS);
      floor = compile(gl, FLOOR_VS, FLOOR_FS);
      sky = compile(gl, SKY_VS, SKY_FS);
      wall = compile(gl, WALL_VS, WALL_FS);
      guide = compile(gl, GUIDE_VS, GUIDE_FS);
    } catch (err) { console.warn('Eye view unavailable:', err); return null; }

    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const WALL_N = 256, wallData = [];
    for (let i = 0; i <= WALL_N; i++) { const a = (i / WALL_N) * Math.PI * 2; wallData.push(a, 0, a, 1); }
    const wallBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, wallBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(wallData), gl.STATIC_DRAW);
    const inst = gl.createBuffer();
    let data = new Float32Array(FLOAT * 4096), count = 0;
    const push = (x, h, z, r, c, glow) => {
      if (count * FLOAT >= data.length) { const d = new Float32Array(data.length * 2); d.set(data); data = d; }
      const o = count++ * FLOAT;
      data[o] = x; data[o + 1] = h; data[o + 2] = z; data[o + 3] = r;
      data[o + 4] = c[0]; data[o + 5] = c[1]; data[o + 6] = c[2]; data[o + 7] = glow;
    };
    const WHITE = [1, 1, 1], PUPIL = [0.06, 0.06, 0.07];

    // Everything within `reach` of (ex, ez), once per frame for all views. The player's own body
    // comes first, so a mirror can leave out the part right behind its camera.
    // lod: how far apart the thinning distances are (bigger for bigger worms, who see further).
    function collect(game, player, ex, ez, reach, extras, t, lod) {
      const far2 = (1400 * lod) ** 2, mid2 = (600 * lod) ** 2;
      count = 0;
      const r2 = reach * reach;
      const addWorm = (w, own) => {
        if (w.maxX < ex - reach || w.minX > ex + reach || w.maxY < ez - reach || w.minY > ez + reach) return;
        const sx = w.sx, sy = w.sy, n = sx.length, r = w.r;
        for (let i = 0; i < n;) {
          const dx = sx[i] - ex, dz = sy[i] - ez, d2 = dx * dx + dz * dz;
          if (d2 < r2) push(sx[i], r, sy[i], r, segColor(w.skin, i, n), w.skin.finish === 'neon' ? 0.5 : 0);
          i += d2 > far2 ? 3 : d2 > mid2 ? 2 : 1; // fewer, still overlapping (spacing 0.42 r), far off
        }
        if (own) return;
        // Eyes on top of the head's front, pupils looking where the worm steers.
        const a = w.angle, fx = Math.cos(a), fz = Math.sin(a), lx = Math.cos(w.targetAngle), lz = Math.sin(w.targetAngle);
        for (const side of [-1, 1]) {
          const cx = sx[0] + fx * r * 0.4 - fz * side * r * 0.4, cz = sy[0] + fz * r * 0.4 + fx * side * r * 0.4, ch = r * 1.75;
          push(cx, ch, cz, r * 0.42, WHITE, 0.15);
          push(cx + lx * r * 0.3, ch + r * 0.05, cz + lz * r * 0.3, r * 0.2, PUPIL, 0);
        }
      };
      let own = 0;
      if (player && !player.dead) { addWorm(player, true); own = count; }
      for (const w of game.worms) if (w !== player && !w.dead) addWorm(w, false);
      for (const f of game.food) {
        const dx = f.x - ex, dz = f.y - ez;
        if (dx * dx + dz * dz > r2) continue;
        const s = 1.5 + f.r * 0.55, a = f.life < 3 ? Math.max(0.2, f.life / 3) : 1; // small, just above the floor
        push(f.x, s * 1.3 + Math.sin(t * 3 + f.ph) * s * 0.25, f.y, s * a, rgb(f.c), 0.85);
      }
      for (const e of extras) {
        const dx = e.x - ex, dz = e.y - ez;
        if (dx * dx + dz * dz < r2) push(e.x, e.r * 1.5 + Math.sin(t * 2 + (e.ph || 0)) * 6, e.y, e.r, rgb(e.c), 0.7);
      }
      return own;
    }

    function bindSpheres(from) {
      gl.bindBuffer(gl.ARRAY_BUFFER, inst);
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, FLOAT * 4, from * FLOAT * 4);
      gl.vertexAttribPointer(2, 4, gl.FLOAT, false, FLOAT * 4, from * FLOAT * 4 + 16);
    }

    // scene: { game, player, t, extras: [{ x, y, r, c, ph }], fog: [r, g, b], fogRange: [start, end], scale }
    // views: [{ x, y, w, h (device pixels, y from the bottom), cssW, cssH, eye: [x, height, z], yaw,
    //   pitch, fovY, flip, near, skipOwn (own body spheres to leave out), guide (the lane, or none) }];
    // the first is the main view, and everything is collected around its eye.
    // Returns how many spheres were drawn and how many of them are the player's own body.
    function render(scene, views) {
      const { game, player, t, extras, fog, fogRange, scale = 1 } = scene;
      const v0 = views[0];
      const own = collect(game, player, v0.eye[0], v0.eye[2], fogRange[1] * 1.15, extras, t, scale);
      gl.bindBuffer(gl.ARRAY_BUFFER, inst);
      gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, count * FLOAT), gl.DYNAMIC_DRAW);

      gl.enable(gl.SCISSOR_TEST);
      gl.disable(gl.CULL_FACE); // a mirror's flipped projection reverses the winding
      for (const v of views) {
        gl.viewport(v.x, v.y, v.w, v.h);
        gl.scissor(v.x, v.y, v.w, v.h);
        gl.clearColor(fog[0], fog[1], fog[2], 1);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        const cp = Math.cos(v.pitch), d = [Math.cos(v.yaw) * cp, Math.sin(v.pitch), Math.sin(v.yaw) * cp];
        const cam = lookAlong(v.eye, d), view = cam.m;
        const proj = perspective(v.fovY, v.w / v.h, Math.max(0.5, v.near), fogRange[1] * 1.3, v.flip);
        const vp = mul(proj, view);
        // Sky
        gl.disable(gl.DEPTH_TEST);
        gl.useProgram(sky.p);
        gl.uniform3fv(sky.u.uFwd, d);
        gl.uniform3fv(sky.u.uUp, cam.up);
        gl.uniform3fv(sky.u.uFog, fog);
        gl.uniform1f(sky.u.uTanY, Math.tan(v.fovY / 2));
        gl.bindBuffer(gl.ARRAY_BUFFER, quad);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        // Floor
        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(true);
        gl.useProgram(floor.p);
        gl.uniformMatrix4fv(floor.u.uViewProj, false, vp);
        gl.uniform3fv(floor.u.uEye, v.eye);
        gl.uniform3fv(floor.u.uFog, fog);
        gl.uniform2fv(floor.u.uFogRange, fogRange);
        gl.uniform1f(floor.u.uSize, fogRange[1] * 1.3);
        gl.uniform1f(floor.u.uR, game.R);
        gl.uniform1f(floor.u.uHex, 140);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        // Worms, eyes, food
        gl.useProgram(sphere.p);
        gl.uniformMatrix4fv(sphere.u.uView, false, view);
        gl.uniformMatrix4fv(sphere.u.uProj, false, proj);
        const L = [0.35, 0.85, 0.3], ll = Math.hypot(...L); // light from above, in view space
        gl.uniform3f(sphere.u.uLight, (view[0] * L[0] + view[4] * L[1] + view[8] * L[2]) / ll, (view[1] * L[0] + view[5] * L[1] + view[9] * L[2]) / ll, (view[2] * L[0] + view[6] * L[1] + view[10] * L[2]) / ll);
        gl.uniform3fv(sphere.u.uFog, fog);
        gl.uniform2fv(sphere.u.uFogRange, fogRange);
        gl.enableVertexAttribArray(1);
        gl.enableVertexAttribArray(2);
        gl.vertexAttribDivisor(1, 1);
        gl.vertexAttribDivisor(2, 1);
        const skip = Math.min(own, v.skipOwn || 0);
        if (own > skip) { bindSpheres(skip); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, own - skip); }
        if (count > own) { bindSpheres(own); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count - own); }
        gl.vertexAttribDivisor(1, 0);
        gl.vertexAttribDivisor(2, 0);
        gl.disableVertexAttribArray(1);
        gl.disableVertexAttribArray(2);
        // Arena wall: see-through glow, no depth writes
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        gl.useProgram(wall.p);
        gl.uniformMatrix4fv(wall.u.uViewProj, false, vp);
        gl.uniform1f(wall.u.uR, game.R);
        gl.uniform1f(wall.u.uH, 90);
        gl.uniform3fv(wall.u.uEye, v.eye);
        gl.uniform3fv(wall.u.uFog, fog);
        gl.uniform2fv(wall.u.uFogRange, fogRange);
        gl.uniform1f(wall.u.uPulse, Math.sin(t * 3));
        gl.bindBuffer(gl.ARRAY_BUFFER, wallBuf);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, (WALL_N + 1) * 2);
        if (v.guide) { // the lane ahead: under any worm in front of it, over the floor
          const gd = v.guide;
          gl.useProgram(guide.p);
          gl.uniformMatrix4fv(guide.u.uViewProj, false, vp);
          gl.uniform2f(guide.u.uHead, gd.x, gd.z);
          gl.uniform2f(guide.u.uFwd, Math.cos(gd.angle), Math.sin(gd.angle));
          gl.uniform1f(guide.u.uHalf, gd.half);
          gl.uniform1f(guide.u.uFrom, gd.from);
          gl.uniform1f(guide.u.uTo, gd.to);
          gl.uniform1f(guide.u.uAlpha, gd.alpha);
          gl.bindBuffer(gl.ARRAY_BUFFER, quad);
          gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }
      gl.disable(gl.SCISSOR_TEST);
      return { spheres: count, own };
    }

    // Where a world point lands in a view, in CSS pixels from the view's top-left (for labels);
    // null when it is behind the camera.
    function project(v, x, h, z) {
      const cp = Math.cos(v.pitch), d = [Math.cos(v.yaw) * cp, Math.sin(v.pitch), Math.sin(v.yaw) * cp];
      const m = mul(perspective(v.fovY, v.w / v.h, 1, 10000, v.flip), lookAlong(v.eye, d).m);
      const cx = m[0] * x + m[4] * h + m[8] * z + m[12], cy = m[1] * x + m[5] * h + m[9] * z + m[13], cw = m[3] * x + m[7] * h + m[11] * z + m[15];
      if (cw <= 1) return null;
      return [(cx / cw * 0.5 + 0.5) * v.cssW, (0.5 - cy / cw * 0.5) * v.cssH, cw];
    }

    return { gl, render, project };
  }

  window.WormEye = { create };
})();
