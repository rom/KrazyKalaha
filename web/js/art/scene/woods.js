// Nordic woods: a forest clearing at golden hour.
// back = hazy sky with a low sun, layered pine ridges fading into mist, a falu
// red log cabin at the far edge, a meadow with long back-lit shadows and a
// winding stream; mid = sun rays, water glitter, chimney smoke, grazing deer,
// birds; front = big pine and birch trunks, wooden footbridge, ferns, mossy
// rocks, fly agarics; top = swaying boughs, a red squirrel, falling leaves,
// pollen in the light (fireflies at night).

import {
  css, mix, lighten, darken, linear, radial, glow, glowEllipse, lightCone, makeLayer, drawFoliage, drawFrond,
  drawTrunk, drawBird, ridge, makeSprite, drawSprite,
} from './kit.js';

const TAU = Math.PI * 2;
const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const LEAF_COLS = ['#e8b030', '#f0c848', '#d87a24', '#c0461e', '#e0d060', '#b8862a'];

export default {
  id: 'woods',
  name: { en: 'Woods', sv: 'Skogen' },
  mood: 'day',
  vignette: 0.5,

  setup(env) {
    const { W, H, s, rng, cx } = env;
    const portrait = H > W * 1.1;
    const hz = Math.round(H * (portrait ? 0.43 : 0.5));
    const st = { portrait, hz };
    st.sun = { x: cx + Math.min(W * 0.17, 330 * s), y: hz - H * (portrait ? 0.1 : 0.13) };
    st.moon = { x: cx + Math.min(W * 0.24, 420 * s), y: hz - H * (portrait ? 0.27 : 0.33) };
    st.lightSrc = env.night ? st.moon : st.sun;

    // ----- the stream: far (t=0) near the horizon left of centre to the bottom-left corner
    const N = 90;
    st.stream = { x: new Float32Array(N + 1), y: new Float32Array(N + 1), w: new Float32Array(N + 1), N };
    const sx0 = portrait ? 0.02 : 0.07;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      st.stream.x[i] = cx - W * (sx0 + (0.56 - sx0) * Math.pow(t, 1.3)) + Math.sin(Math.pow(t, 0.75) * 10 + 0.4) * Math.min(W, 1600 * s) * 0.06 * (0.3 + 0.7 * t);
      st.stream.y[i] = hz + 3 * s + (H + 50 * s - hz) * Math.pow(t, 1.8);
      st.stream.w[i] = (4 + 260 * Math.pow(t, 1.7)) * s * (portrait ? 0.8 : 1) * (1 + 0.25 * Math.sin(t * 13 + 1));
    }
    const water = new Path2D();
    water.moveTo(st.stream.x[0] - st.stream.w[0] / 2, st.stream.y[0]);
    for (let i = 1; i <= N; i++) water.lineTo(st.stream.x[i] - st.stream.w[i] / 2, st.stream.y[i]);
    for (let i = N; i >= 0; i--) water.lineTo(st.stream.x[i] + st.stream.w[i] / 2, st.stream.y[i]);
    water.closePath();
    st.water = water;
    const bank = new Path2D();
    const bw = (i) => st.stream.w[i] * 0.56 + 1.5 * s;
    bank.moveTo(st.stream.x[0] - bw(0), st.stream.y[0] - 1 * s);
    for (let i = 1; i <= N; i++) bank.lineTo(st.stream.x[i] - bw(i), st.stream.y[i]);
    for (let i = N; i >= 0; i--) bank.lineTo(st.stream.x[i] + bw(i), st.stream.y[i]);
    bank.closePath();
    st.bank = bank;
    // bridge where the stream runs most nearly towards the viewer
    let bi = Math.round(N * 0.45), best = 1e9;
    for (let i = Math.round(N * 0.32); i < Math.round(N * 0.6); i++) {
      const k = Math.abs((st.stream.x[i + 1] - st.stream.x[i - 1]) / (st.stream.y[i + 1] - st.stream.y[i - 1]));
      if (k < best) { best = k; bi = i; }
    }
    st.bridge = { x: st.stream.x[bi], y: st.stream.y[bi], span: st.stream.w[bi] * 1.9 + 20 * s };

    // ----- far cabin on the right edge of the clearing
    const cw = Math.min(118 * s, W * 0.2);
    st.cabin = { x: cx + Math.min(W * (portrait ? 0.3 : 0.31), 640 * s), y: hz + 4 * s, w: cw };
    st.chimney = { x: st.cabin.x + cw * 0.26, y: st.cabin.y - cw * 0.98 };

    // ----- deer grazing at the forest edge (doe + fawn)
    const dx = cx + Math.min(W * (portrait ? 0.22 : 0.2), 400 * s);
    st.deer = [
      { x: dx, y: hz + 0.045 * H, sz: 54 * s, dir: -1, fawn: false, hd: 1, tgt: 1, timer: 2, ear: 0, tail: 0 },
      { x: dx + 58 * s, y: hz + 0.055 * H, sz: 34 * s, dir: -1, fawn: true, hd: 0.2, tgt: 0.2, timer: 1, ear: 0, tail: 0 },
    ];

    // ----- big framing trunks (front layer)
    st.pineTrunk = portrait ? { x: 14 * s, w: 64 * s } : { x: Math.max(28 * s, W * 0.035), w: 86 * s };
    st.birches = portrait ? [
      { x: W - 12 * s, w: 34 * s, lean: -8 * s },
    ] : [
      { x: W - Math.max(40 * s, W * 0.04), w: 44 * s, lean: -14 * s },
      { x: W - Math.max(128 * s, W * 0.09), w: 30 * s, lean: 10 * s },
    ];

    // ----- swaying boughs (sprites, top layer)
    const bl = Math.min(560 * s, W * 0.62);
    st.bough = {
      sp: makeSprite(bl * 1.08, bl * 0.62, bl * 0.04, bl * 0.12, env.dpr, (g) => drawPineBough(g, bl, rng, env, s)),
      x: -6 * s, y: -10 * s, ph: rng() * 6,
    };
    const rbl = Math.min(440 * s, W * 0.5);
    st.birchTop = {
      sp: makeSprite(rbl * 1.1, rbl * 0.9, rbl * 1.04, rbl * 0.08, env.dpr, (g) => drawBirchTwigs(g, rbl, rng, env, s)),
      x: W + 6 * s, y: -8 * s, ph: rng() * 6,
    };

    // ----- squirrel on the big pine trunk
    st.squirrel = { y: H * 0.55, vy: 0, tgt: H * 0.55, timer: 2, mode: 'sit', ph: 0, tail: 0 };

    // ----- particles
    st.leaves = [];
    for (let i = 0; i < Math.round(34 * env.pm); i++) st.leaves.push(newLeaf(env, rng, true));
    st.motes = [];
    const nm = Math.round((env.night ? 46 : 60) * env.pm);
    for (let i = 0; i < nm; i++) {
      st.motes.push({ x: rng() * W, y: rng.range(hz - H * 0.2, H), ph: rng() * TAU, sp: rng.range(0.3, 1), r: rng.range(0.6, 1.6) });
    }
    st.flecks = [];
    for (let i = 0; i < Math.round(90 * env.pm) + 10; i++) st.flecks.push({ u: rng(), v: rng.range(-0.9, 0.9), ph: rng() * TAU, sp: rng.range(0.7, 1.3) });
    st.smoke = [];
    st.birds = { x: -100, y: 0, n: 0, wait: rng.range(2, 6), list: [] };
    st.rays = [];
    for (let i = 0; i < 7; i++) st.rays.push({ a: -0.95 + i * 0.32 + rng.range(-0.08, 0.08), sp: rng.range(0.03, 0.07), ph: rng() * 6, al: rng.range(0.5, 1) });
    return st;
  },

  bake(g, env, st) {
    const { W, H, s, rng, cx } = env;
    const { hz, sun } = st;

    // ----- sky (graded on its own so the moon & stars stay bright at night)
    g.fillStyle = linear(g, 0, 0, 0, hz, [[0, '#5f84b8'], [0.38, '#a7b4bc'], [0.72, '#f0cf98'], [1, '#ffd994']]);
    g.fillRect(0, 0, W, H);
    if (!env.night) {
      g.fillStyle = radial(g, sun.x, sun.y, 0, H * 0.75, [[0, '#fff3c8', 0.95], [0.25, '#ffd58a', 0.45], [1, '#ffb060', 0]]);
      g.fillRect(0, 0, W, H);
    }
    // wispy golden clouds
    for (let i = 0; i < 9; i++) {
      const y = rng.range(0.06, 0.32) * hz * 1.4, x = rng() * W, w = rng.range(160, 420) * s;
      const c = mix('#ffe6b8', '#c89a90', y / hz);
      for (let k = 0; k < 5; k++) {
        glowEllipse(g, x + rng.range(-0.4, 0.4) * w, y + rng.range(-6, 6) * s, w * rng.range(0.3, 0.6), rng.range(5, 12) * s, c, 0.22);
      }
    }
    if (env.night) {
      env.grade(g);
      const sr = env.rng;
      for (let i = 0; i < 160; i++) {
        const x = sr() * W, y = sr() * hz * 0.85;
        const b = sr();
        g.fillStyle = css('#e8eeff', 0.3 + b * 0.6);
        g.fillRect(x, y, (0.6 + b) * s, (0.6 + b) * s);
        if (b > 0.93) glow(g, x, y, 6 * s, '#c8d8ff', 0.6);
      }
      const m = st.moon;
      glow(g, m.x, m.y, 260 * s, '#8ea8ff', 0.35);
      glow(g, m.x, m.y, 90 * s, '#dfe8ff', 0.5);
      g.fillStyle = radial(g, m.x - 8 * s, m.y - 8 * s, 0, 34 * s, [[0, '#fffef4'], [1, '#d6dcea']]);
      g.beginPath();
      g.arc(m.x, m.y, 30 * s, 0, TAU);
      g.fill();
      g.fillStyle = css('#a8b0c4', 0.35);
      for (const [ox, oy, r] of [[-9, -6, 7], [8, 5, 9], [-4, 12, 5], [12, -10, 4]]) {
        g.beginPath();
        g.arc(m.x + ox * s, m.y + oy * s, r * s, 0, TAU);
        g.fill();
      }
    }

    // ----- landscape (separate layer at night so it gets its own grade)
    const L = env.night ? makeLayer(W, H, env.dpr) : null;
    const lg = L ? L.g : g;
    paintLandscape(lg, env, st, rng);
    if (L) {
      env.grade(lg);
      g.drawImage(L.canvas, 0, 0, W, H);
      // cabin window warm light
      const c = st.cabin;
      glow(g, c.x + c.w * 0.18, c.y - c.w * 0.26, 70 * s, '#ffa040', 0.7);
      glow(g, c.x + c.w * 0.18, c.y - c.w * 0.26, 16 * s, '#ffe0a0', 0.9, true);
      // spill on the grass
      glowEllipse(g, c.x + c.w * 0.1, c.y + 18 * s, 90 * s, 14 * s, '#ff9a40', 0.25);
      void cx;
    }
  },

  bakeFront(g, env, st) {
    const { W, H, s, rng } = env;
    drawBridge(g, env, st, rng);
    drawFrontTrees(g, env, st, rng);
    drawUndergrowth(g, env, st, rng);
    env.grade(g);
    if (env.night) {
      const b = st.bridge;
      const lx = b.x + b.span * 0.47, ly = b.y - b.span * 0.32;
      glow(g, lx, ly, 120 * s, '#ffa040', 0.55);
      glow(g, lx, ly, 18 * s, '#fff0b0', 1, true);
      glowEllipse(g, lx, b.y + 10 * s, 120 * s, 22 * s, '#ff9a40', 0.25);
      void W; void H;
    }
  },

  update(dt, env, st) {
    const { W, H, s, rng, t } = env;
    const { hz } = st;
    const calm = env.reduced ? 0.4 : 1;
    // deer: alternate grazing and looking up
    for (const d of st.deer) {
      d.timer -= dt;
      if (d.timer < 0) {
        d.tgt = d.tgt > 0.5 ? rng.range(0, 0.25) : rng.range(0.85, 1);
        d.timer = d.tgt > 0.5 ? rng.range(3, 7) : rng.range(1.5, 4);
      }
      d.hd += (d.tgt - d.hd) * Math.min(1, dt * 2.2);
      d.ear = Math.max(0, d.ear - dt * 3);
      if (rng() < dt * 0.4) d.ear = 1;
      d.tail = Math.max(0, d.tail - dt * 4);
      if (rng() < dt * 0.25) d.tail = 1;
    }
    // squirrel: dash up/down the trunk, sit, flick the tail
    const q = st.squirrel;
    q.timer -= dt;
    q.tail = Math.max(0, q.tail - dt * 3);
    if (q.mode === 'sit') {
      if (rng() < dt * 0.6) q.tail = 1;
      if (q.timer < 0) {
        q.mode = 'run';
        q.tgt = Math.max(H * 0.22, Math.min(H * 0.86, q.y + rng.range(-0.35, 0.35) * H));
      }
    } else {
      const dir = Math.sign(q.tgt - q.y);
      q.vy = dir * 260 * s * calm;
      q.y += q.vy * dt;
      q.ph += dt * 18;
      if ((dir > 0 && q.y >= q.tgt) || (dir < 0 && q.y <= q.tgt) || dir === 0) {
        q.mode = 'sit';
        q.vy = 0;
        q.timer = rng.range(1.5, 4.5);
      }
    }
    // chimney smoke
    if (st.smoke.length < 18 * env.pm + 5 && rng() < dt * 3) {
      st.smoke.push({ x: st.chimney.x, y: st.chimney.y, r: 4 * s, life: 0, max: rng.range(4, 7) });
    }
    for (let i = st.smoke.length - 1; i >= 0; i--) {
      const p = st.smoke[i];
      p.life += dt;
      p.y -= 9 * s * dt;
      p.x += (5 + p.life * 3) * s * dt + Math.sin(t + i) * 2 * s * dt;
      p.r += 3.2 * s * dt;
      if (p.life > p.max) st.smoke.splice(i, 1);
    }
    // falling leaves
    for (const l of st.leaves) {
      l.y += l.vy * dt * calm;
      l.x += (l.vx + Math.sin(t * l.fs + l.ph) * 26 * s) * dt * calm;
      l.rot += l.vr * dt * calm;
      l.flip = Math.sin(t * l.fs * 1.7 + l.ph);
      if (l.y > H + 20 * s || l.x > W + 30 * s || l.x < -30 * s) Object.assign(l, newLeaf(env, rng, false));
    }
    // birds
    const b = st.birds;
    if (b.n === 0) {
      b.wait -= dt;
      if (b.wait < 0) {
        b.n = rng.int(3, 7);
        b.dir = rng.sign();
        b.x = b.dir > 0 ? -60 * s : W + 60 * s;
        b.y = rng.range(0.06, 0.22) * hz * (st.portrait ? 1.4 : 1);
        b.v = rng.range(55, 85) * s;
        b.list = [];
        for (let i = 0; i < b.n; i++) b.list.push({ ox: -i * rng.range(16, 26) * s, oy: (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 9 * s + rng.range(-4, 4) * s, ph: rng() * TAU, sz: rng.range(9, 13) * s });
      }
    } else {
      b.x += b.v * b.dir * dt;
      for (const p of b.list) p.ph += dt * 9;
      if ((b.dir > 0 && b.x > W + 260 * s) || (b.dir < 0 && b.x < -260 * s)) {
        b.n = 0;
        b.wait = rng.range(8, 18);
      }
    }
    for (const f of st.flecks) {
      f.u += dt * 0.035 * f.sp * calm;
      if (f.u > 1) {
        f.u -= 1;
        f.v = rng.range(-0.9, 0.9);
      }
    }
  },

  drawMid(g, env, st) {
    const { W, H, s, t } = env;
    const src = st.lightSrc;
    // light shafts from the sun (moonbeams at night)
    if (env.quality > 0) {
      const col = env.night ? '#9fb6ff' : '#ffd89a';
      const k = env.night ? 0.45 : 1;
      for (const r of st.rays) {
        const a = r.a + Math.sin(t * r.sp + r.ph) * 0.05;
        const al = (0.045 + 0.03 * Math.sin(t * 0.37 + r.ph)) * r.al * k;
        lightCone(g, src.x, src.y, a, Math.hypot(W, H) * 0.9, 0.07 + r.al * 0.05, col, al);
      }
    }
    // stream glitter
    g.save();
    g.clip(st.water);
    const S = st.stream;
    g.lineCap = 'round';
    for (const f of st.flecks) {
      const fi = f.u * S.N, i = Math.min(S.N - 1, fi | 0), fr = fi - i;
      const x = S.x[i] + (S.x[i + 1] - S.x[i]) * fr + f.v * S.w[i] * 0.5;
      const y = S.y[i] + (S.y[i + 1] - S.y[i]) * fr;
      const tx = S.x[i + 1] - S.x[i], ty = S.y[i + 1] - S.y[i];
      const tl = Math.hypot(tx, ty) || 1;
      const len = (1.5 + 12 * f.u) * s * f.sp;
      const tw = Math.sin(t * 2.4 * f.sp + f.ph);
      const a = Math.max(0, tw) * (env.night ? 0.35 : 0.65) * (1 - f.u * 0.4);
      if (a < 0.02) continue;
      g.strokeStyle = css(env.night ? '#c8d8ff' : '#fff2c0', a);
      g.lineWidth = Math.max(0.6, (0.6 + f.u * 2.2) * s);
      g.beginPath();
      g.moveTo(x - (tx / tl) * len * 0.5, y - (ty / tl) * len * 0.3);
      g.lineTo(x + (tx / tl) * len * 0.5, y + (ty / tl) * len * 0.3);
      g.stroke();
    }
    g.restore();
    // chimney smoke
    for (const p of st.smoke) {
      const a = Math.sin((p.life / p.max) * Math.PI) * 0.28;
      g.fillStyle = radial(g, p.x, p.y, 0, p.r, [[0, env.nc('#e8e4e0'), a], [1, env.nc('#c8c4c8'), 0]]);
      g.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
    }
    // deer (fawn behind)
    for (let i = st.deer.length - 1; i >= 0; i--) drawDeer(g, env, st.deer[i], t);
    // birds
    const b = st.birds;
    if (b.n) {
      for (const p of b.list) drawBird(g, b.x + p.ox * b.dir, b.y + p.oy + Math.sin(p.ph * 0.15) * 3 * s, p.sz, p.ph, env.nc('#2a2420'), b.dir);
    }
  },

  drawTop(g, env, st) {
    const { W, H, s, t } = env;
    const sway = env.reduced ? 0.4 : 1;
    // swaying boughs
    const bo = st.bough;
    drawSprite(g, bo.sp, bo.x, bo.y, (Math.sin(t * 0.7 + bo.ph) * 0.012 + Math.sin(t * 1.9 + bo.ph) * 0.004) * sway);
    const bt = st.birchTop;
    drawSprite(g, bt.sp, bt.x, bt.y, (Math.sin(t * 0.8 + bt.ph) * 0.016 + Math.sin(t * 2.3) * 0.005) * sway);
    // squirrel on the pine trunk
    drawSquirrel(g, env, st);
    // falling leaves
    for (const l of st.leaves) {
      g.save();
      g.translate(l.x, l.y);
      g.rotate(l.rot);
      g.scale(1, 0.25 + 0.75 * Math.abs(l.flip));
      g.fillStyle = css(env.nc(l.flip > 0 ? l.c : darken(l.c, 0.25)));
      g.beginPath();
      g.moveTo(-l.r, 0);
      g.quadraticCurveTo(0, -l.r * 0.75, l.r, 0);
      g.quadraticCurveTo(0, l.r * 0.75, -l.r, 0);
      g.fill();
      g.strokeStyle = css(env.nc(darken(l.c, 0.4)), 0.7);
      g.lineWidth = Math.max(0.5, l.r * 0.1);
      g.beginPath();
      g.moveTo(-l.r * 1.25, 0);
      g.lineTo(l.r * 0.8, 0);
      g.stroke();
      g.restore();
    }
    // pollen in the sunlight / fireflies at night
    if (env.night) {
      for (const m of st.motes) {
        const x = m.x + Math.sin(t * 0.4 * m.sp + m.ph) * 40 * s;
        const y = m.y + Math.sin(t * 0.3 * m.sp + m.ph * 2) * 26 * s;
        const bl = Math.max(0, Math.sin(t * 1.3 * m.sp + m.ph * 3));
        if (bl < 0.05) continue;
        glow(g, x, y, 14 * s * m.r, '#c8ff60', 0.5 * bl);
        g.fillStyle = css('#f4ffc0', bl);
        g.fillRect(x - s, y - s, 2 * s, 2 * s);
      }
    } else if (env.quality > 0) {
      const src = st.sun;
      for (const m of st.motes) {
        const x = m.x + Math.sin(t * 0.2 * m.sp + m.ph) * 30 * s + t * 3 * s * m.sp;
        const xx = ((x % (W + 40)) + W + 40) % (W + 40) - 20;
        const y = m.y + Math.sin(t * 0.25 * m.sp + m.ph * 2) * 20 * s;
        // brighter close to the sun's rays
        const near = 1 - Math.min(1, Math.abs(Math.atan2(xx - src.x, y - src.y)) / 1.2);
        const tw = 0.4 + 0.6 * Math.sin(t * 1.1 * m.sp + m.ph);
        const a = Math.max(0, tw) * (0.2 + 0.6 * near);
        if (a < 0.03) continue;
        g.fillStyle = css('#fff2c4', a);
        g.beginPath();
        g.arc(xx, y, m.r * s, 0, TAU);
        g.fill();
      }
    }
  },
};

// ---------------------------------------------------------------------------
// Back layer
// ---------------------------------------------------------------------------

function paintLandscape(g, env, st, rng) {
  const { W, H, s, cx } = env;
  const { hz, sun } = st;
  const haze = '#f2d3a0';

  // distant hills
  ridge(g, -20, W + 20, hz - 70 * s, 70 * s, rng, css('#b6a7a8'), H, 0.6);
  ridge(g, -20, W + 20, hz - 40 * s, 55 * s, rng, css('#a8998c'), H, 0.8);
  mist(g, env, hz - 110 * s, hz, haze, 0.55);

  // far ridgelines of conifers, each nearer one darker and more saturated
  const layers = [
    { base: hz - 26 * s, h: [50, 110], col: '#a19484', clear: 0, d: 0.9 },
    { base: hz - 14 * s, h: [80, 170], col: '#857d68', clear: 0.15, d: 0.95 },
    { base: hz - 5 * s, h: [120, 250], col: '#5f6249', clear: 0.45, d: 1 },
    { base: hz + 2 * s, h: [170, 330], col: '#3e4733', clear: 0.75, d: 1.1 },
  ];
  layers.forEach((L, i) => {
    forestLayer(g, env, rng, L.base, L.h[0] * s, L.h[1] * s, L.col, L.d, L.clear);
    if (i === 0 && !env.night) {
      // the sun sinks between the first ridges
      glow(g, sun.x, sun.y, 340 * s, '#ffcf80', 0.55);
      glow(g, sun.x, sun.y, 120 * s, '#fff2c8', 0.9);
      g.fillStyle = css('#fffbe8');
      g.beginPath();
      g.arc(sun.x, sun.y, 30 * s, 0, TAU);
      g.fill();
    }
    mist(g, env, L.base - L.h[1] * s * 0.5, L.base + 4 * s, haze, 0.32 + i * 0.05);
  });

  // ----- meadow
  g.fillStyle = linear(g, 0, hz, 0, H, [[0, '#a29646'], [0.1, '#86873a'], [0.4, '#566a26'], [1, '#24361a']]);
  g.fillRect(0, hz, W, H - hz);
  // forest floor darkening towards the sides
  g.fillStyle = linear(g, 0, 0, W, 0, [[0, '#1a2410', 0.6], [0.24, '#1a2410', 0], [0.76, '#1a2410', 0], [1, '#1a2410', 0.6]]);
  g.fillRect(0, hz, W, H - hz);
  // warm back-light on the far meadow
  if (!env.night) glowEllipse(g, sun.x, hz + 10 * s, W * 0.45, 70 * s, '#ffc870', 0.4);

  // cabin before the side trees
  drawCabin(g, env, st, rng);

  // mid-distance trees on the sides: detailed pines and birches
  const sides = [];
  const reach = Math.min(W * 0.5, 980 * s);
  for (const side of [-1, 1]) {
    let x = cx + side * Math.max(W * (st.portrait ? 0.3 : 0.24), 250 * s);
    while (Math.abs(x - cx) < reach + 80 * s) {
      sides.push({ x, side, birch: rng() < 0.32, h: rng.range(330, 520) * s * (0.8 + 0.4 * smooth(0.2, 0.5, Math.abs(x - cx) / W)), by: hz + rng.range(8, 34) * s });
      x += side * rng.range(60, 120) * s;
    }
  }
  sides.sort((a, b) => a.by - b.by);
  for (const tr of sides) {
    if (Math.abs(tr.x - st.cabin.x) < st.cabin.w * 0.7 && tr.side > 0) continue;
    if (tr.birch) drawBirch(g, env, tr.x, tr.by, tr.h * 0.8, rng, 0.25);
    else drawPine(g, env, tr.x, tr.by, tr.h, rng, st, 0.15);
  }
  mist(g, env, hz - 40 * s, hz + 50 * s, haze, 0.18);
  // shrubs (juniper, blueberry) along the forest edge
  for (let i = 0; i < 26; i++) {
    const x = rng() * W;
    if (Math.abs(x - cx) < W * 0.13 || Math.abs(x - st.cabin.x) < st.cabin.w * 0.6) continue;
    const y = hz + rng.range(4, 26) * s, r = rng.range(22, 60) * s;
    drawFoliage(g, x, y - r * 0.4, r, r * 0.55, rng, rng() < 0.5
      ? { dark: '#1e2c16', mid: '#3a5226', light: '#7a8a3a' }
      : { dark: '#2a3014', mid: '#5a6428', light: '#c0a848' }, { leaf: Math.max(2, 4 * s), max: 400 });
  }

  // long back-lit shadows and light stripes on the meadow
  const src = st.lightSrc;
  g.save();
  g.beginPath();
  g.rect(0, hz + 2 * s, W, H);
  g.clip();
  for (let i = 0; i < 14; i++) {
    const x0 = rng() * W, w0 = rng.range(6, 26) * s;
    const k = (H - hz) / Math.max(40 * s, hz - src.y + 60 * s);
    const lit = i % 3 === 0;
    g.fillStyle = linear(g, 0, hz, 0, H, lit ? [[0, '#ffe0a0', 0.18], [1, '#ffe0a0', 0]] : [[0, '#1e2a10', 0.28], [1, '#1e2a10', 0.05]]);
    if (lit) g.globalCompositeOperation = 'lighter';
    g.beginPath();
    g.moveTo(x0 - w0 / 2, hz);
    g.lineTo(x0 + w0 / 2, hz);
    g.lineTo(x0 + w0 * 3 + (x0 - src.x) * k, H);
    g.lineTo(x0 - w0 * 3 + (x0 - src.x) * k, H);
    g.closePath();
    g.fill();
    g.globalCompositeOperation = 'source-over';
  }
  g.restore();

  // footpath: from the cabin door over the bridge and off to the left
  const b = st.bridge, cab = st.cabin;
  footpath(g, env, [[cab.x - cab.w * 0.22, cab.y + 1 * s], [cx + W * 0.05, hz + (b.y - hz) * 0.25], [b.x + b.span * 0.9, b.y + 30 * s], [b.x + b.span * 0.5, b.y]], rng);
  footpath(g, env, [[b.x - b.span * 0.5, b.y], [b.x - b.span * 1.2, b.y - 6 * s], [b.x - b.span * 2, b.y - 20 * s], [-60 * s, b.y - 30 * s]], rng);

  // the stream
  drawStream(g, env, st, rng);

  // grass texture & wild flowers
  const q = [1800, 4000, 7000][env.quality];
  const cols = ['#9a9a44', '#7c8a30', '#5a6e24', '#b0a854', '#3e5420', '#2e4218'];
  const paths = cols.map(() => new Path2D());
  for (let i = 0; i < q; i++) {
    const p = Math.pow(rng(), 0.7);
    const y = hz + 3 * s + (H - hz) * p;
    const x = rng() * W;
    if (g.isPointInPath(st.water, x * env.dpr, y * env.dpr)) continue;
    const l = (2 + 22 * p * p) * s * rng.range(0.6, 1.2);
    const pa = paths[(rng() * cols.length) | 0];
    const lean = rng.range(-0.35, 0.35) * l;
    pa.moveTo(x, y);
    pa.quadraticCurveTo(x + lean * 0.3, y - l * 0.6, x + lean, y - l);
  }
  g.lineCap = 'round';
  cols.forEach((c, i) => {
    g.strokeStyle = css(c, 0.7);
    g.lineWidth = Math.max(0.6, 1.1 * s);
    g.stroke(paths[i]);
  });
  const fl = ['#ffffff', '#f4e060', '#b080d8', '#e86080', '#80a8f0'];
  for (let c = 0; c < 34; c++) {
    const p0 = Math.pow(rng(), 0.8);
    const cx0 = rng() * W, cy0 = hz + 6 * s + (H - hz) * p0;
    if (Math.abs(cx0 - cx) < W * 0.1) continue;
    const col = rng.pick(fl), rad = (14 + 90 * p0) * s;
    const n = rng.int(6, 20) * (env.quality ? 1 : 0.5);
    for (let i = 0; i < n; i++) {
      const x = cx0 + rng.range(-1, 1) * rad, y = cy0 + rng.range(-0.3, 0.3) * rad;
      if (y < hz + 3 * s || g.isPointInPath(st.water, x * env.dpr, y * env.dpr)) continue;
      const p = (y - hz) / (H - hz);
      const r = (0.8 + 3.2 * p) * s * rng.range(0.7, 1.2);
      g.strokeStyle = css('#3a5a1e');
      g.lineWidth = Math.max(0.5, r * 0.3);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x, y + r * 3);
      g.stroke();
      g.fillStyle = css(col, 0.95);
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
      if (r > 2.2 * s) {
        g.fillStyle = css(col === '#ffffff' ? '#f0c030' : lighten(col, 0.5));
        g.beginPath();
        g.arc(x, y, r * 0.35, 0, TAU);
        g.fill();
      }
    }
  }
  // dappled light pools
  if (!env.night) {
    for (let i = 0; i < 10; i++) {
      const p = rng.range(0.15, 0.9);
      glowEllipse(g, rng() * W, hz + (H - hz) * p, rng.range(40, 140) * s * (0.4 + p), rng.range(6, 20) * s * (0.4 + p), '#ffd890', 0.12);
    }
    // overall haze bloom around the sun
    glow(g, sun.x, sun.y + 40 * s, H * 0.7, '#ffcc80', 0.18);
  }
}

function footpath(g, env, P, rng) {
  const { H, s } = env;
  const hz = P[0][1];
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40, it = 1 - t;
    const x = it * it * it * P[0][0] + 3 * it * it * t * P[1][0] + 3 * it * t * t * P[2][0] + t * t * t * P[3][0];
    const y = it * it * it * P[0][1] + 3 * it * it * t * P[1][1] + 3 * it * t * t * P[2][1] + t * t * t * P[3][1];
    pts.push([x, y, (4 + 70 * Math.max(0, (y - env.H * 0.42) / (H * 0.58))) * s]);
  }
  void hz;
  const path = new Path2D();
  path.moveTo(pts[0][0], pts[0][1] - pts[0][2] * 0.5);
  for (const p of pts) path.lineTo(p[0], p[1] - p[2] * 0.5);
  for (let i = pts.length - 1; i >= 0; i--) path.lineTo(pts[i][0], pts[i][1] + pts[i][2] * 0.5);
  path.closePath();
  g.fillStyle = css('#4a3a22', 0.6);
  g.save();
  g.translate(0, 1.5 * s);
  g.fill(path);
  g.restore();
  g.fillStyle = linear(g, 0, P[0][1], 0, P[3][1] + 40 * s, [[0, '#b8a070'], [1, '#8a7048']]);
  g.fill(path);
  // two worn wheel/foot tracks
  g.strokeStyle = css('#c8a878', 0.6);
  g.lineWidth = Math.max(0.6, 1.2 * s);
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (const p of pts) g.lineTo(p[0], p[1] - p[2] * 0.08);
  g.stroke();
  // grass creeping in along the edges
  g.strokeStyle = css('#6a7a2a');
  for (const p of pts) {
    if (rng() < 0.4) continue;
    for (const sd of [-1, 1]) {
      g.beginPath();
      g.moveTo(p[0], p[1] + sd * p[2] * 0.5);
      g.lineTo(p[0] + rng.range(-2, 2) * s, p[1] + sd * p[2] * 0.5 - p[2] * 0.2);
      g.stroke();
    }
  }
}

function mist(g, env, y0, y1, col, a) {
  g.fillStyle = linear(g, 0, y0, 0, y1, [[0, col, 0], [0.7, col, a * 0.7], [1, col, a]]);
  g.fillRect(0, y0, env.W, y1 - y0);
}

/** A ridge of silhouetted conifers (single fill). clear lowers trees near the centre. */
function forestLayer(g, env, rng, base, hMin, hMax, col, dens, clear) {
  const { W, H, s, cx } = env;
  g.fillStyle = css(col);
  g.beginPath();
  let x = -40 * s;
  while (x < W + 40 * s) {
    const d = Math.abs(x - cx) / Math.max(W * 0.5, 300 * s);
    const k = 1 - clear + clear * smooth(0.1, 0.75, d);
    const h = rng.range(hMin, hMax) * k;
    const by = base + rng.range(-3, 3) * s;
    if (rng() < 0.84) spire(g, x, by, h, h * rng.range(0.2, 0.3), rng);
    else {
      g.moveTo(x + h * 0.28, by - h * 0.4);
      g.ellipse(x, by - h * 0.4, h * 0.28, h * 0.4, 0, 0, TAU);
    }
    x += rng.range(0.25, 0.6) * Math.max(h, hMin) * 0.28 * dens;
  }
  g.rect(-50, base, W + 100, H - base + 10);
  g.fill();
}

function spire(g, x, by, h, w, rng) {
  const m = Math.max(4, Math.round(h / (9 * (w / h + 0.6))));
  g.moveTo(x, by - h);
  for (let j = 1; j <= m; j++) {
    const f = j / m, yy = by - h + h * 0.92 * f, hw = (w / 2) * f * rng.range(0.85, 1.15);
    g.lineTo(x + hw, yy);
    g.lineTo(x + hw * 0.55, yy - h * 0.012);
  }
  g.lineTo(x + w * 0.04, by);
  g.lineTo(x - w * 0.04, by);
  for (let j = m; j >= 1; j--) {
    const f = j / m, yy = by - h + h * 0.92 * f, hw = (w / 2) * f * rng.range(0.85, 1.15);
    g.lineTo(x - hw * 0.55, yy - h * 0.012);
    g.lineTo(x - hw, yy);
  }
  g.closePath();
}

/** A detailed spruce with drooping tiers, rim-lit from the light source. */
function drawPine(g, env, x, base, h, rng, st, hazeK) {
  const { s } = env;
  const src = st.lightSrc;
  const lit = Math.sign(src.x - x) || 1;
  const haze = '#d8c098';
  const c = {
    trunk: mix('#3a2a1e', haze, hazeK),
    dark: mix('#1c2a1c', haze, hazeK),
    mid: mix('#2f4a2a', haze, hazeK),
    light: mix('#5e7a3a', haze, hazeK),
    rim: env.night ? '#8090b0' : '#f0c070',
  };
  const w = h * rng.range(0.3, 0.38);
  g.fillStyle = css(c.trunk);
  g.fillRect(x - h * 0.012, base - h * 0.9, h * 0.024, h * 0.9);
  const n = Math.max(7, Math.round(h / (22 * s)));
  for (let i = 0; i < n; i++) {
    const f = (i + 1) / n;
    const y0 = base - h + h * 0.86 * (i / n);
    const th = h * 0.86 / n * 2.1;
    const hw = (w / 2) * (0.12 + 0.88 * f) * rng.range(0.85, 1.12);
    const y1 = y0 + th;
    const teeth = Math.max(3, Math.round(hw / (5 * s)));
    const pts = [];
    for (let k = 0; k <= teeth * 2; k++) {
      const u = k / (teeth * 2);
      const px = x - hw + u * hw * 2;
      const droop = Math.pow(Math.abs(u - 0.5) * 2, 1.5) * th * 0.25;
      pts.push([px, y1 + droop - (k % 2 ? th * 0.22 : 0) * rng.range(0.6, 1.2)]);
    }
    g.beginPath();
    g.moveTo(x, y0);
    g.quadraticCurveTo(x - hw * 0.45, y0 + th * 0.35, pts[0][0], pts[0][1]);
    for (const p of pts) g.lineTo(p[0], p[1]);
    g.quadraticCurveTo(x + hw * 0.45, y0 + th * 0.35, x, y0);
    g.fillStyle = css(c.dark);
    g.fill();
    // needle texture, lighter towards the lit side
    g.lineWidth = Math.max(0.6, 1.1 * s);
    for (let k = 0; k < teeth * 3; k++) {
      const u = rng();
      const sx = x + (u - 0.5) * hw * 1.6;
      const sy = y0 + th * (0.35 + rng() * 0.45) + Math.abs(u - 0.5) * th * 0.4;
      const side = Math.sign(sx - x) || 1;
      const lf = side === lit ? 0.6 + rng() * 0.4 : rng() * 0.4;
      g.strokeStyle = css(mix(c.mid, c.light, lf));
      g.beginPath();
      g.moveTo(sx, sy);
      g.lineTo(sx + side * rng.range(3, 9) * s, sy + rng.range(2, 6) * s);
      g.stroke();
    }
    // rim light along the outer edge of the lit side
    g.strokeStyle = css(c.rim, env.night ? 0.25 : 0.55);
    g.lineWidth = Math.max(0.6, 1.3 * s);
    g.beginPath();
    const half = lit > 0 ? pts.slice(teeth) : pts.slice(0, teeth + 1).reverse();
    g.moveTo(x, y0);
    g.quadraticCurveTo(x + lit * hw * 0.45, y0 + th * 0.35, half[half.length - 1][0], half[half.length - 1][1]);
    g.stroke();
  }
}

/** Slender birch with golden autumn crown. */
function drawBirch(g, env, x, base, h, rng, hazeK) {
  const { s } = env;
  const haze = '#d8c098';
  const lean = rng.range(-0.08, 0.08) * h;
  const w = h * 0.035;
  const tr = drawTrunk(g, x, base, x + lean, base - h, w, w * 0.4, {
    light: mix('#f4efe2', haze, hazeK), mid: mix('#d6cfbf', haze, hazeK), dark: mix('#8a8274', haze, hazeK),
  }, { bend: rng.range(-0.04, 0.04) * h });
  birchMarks(g, tr, rng, mix('#2a2420', haze, hazeK), w);
  const col = { dark: mix('#4a5220', haze, hazeK), mid: mix('#a89a30', haze, hazeK), light: mix('#f0d860', haze, hazeK) };
  // thin side branches with loose leaf clumps
  g.strokeStyle = css(mix('#4a4038', haze, hazeK));
  g.lineWidth = Math.max(0.5, 1.2 * s);
  for (let i = 0; i < 12; i++) {
    const t = rng.range(0.05, 0.6);
    const bx = x + lean * (1 - t * 0.5), by = base - h * (1 - t * 0.6);
    const side = rng.sign(), bl = h * rng.range(0.06, 0.16);
    const ex = bx + side * bl, ey = by + rng.range(-0.3, 0.4) * bl;
    g.beginPath();
    g.moveTo(bx, by);
    g.quadraticCurveTo((bx + ex) / 2, by - bl * 0.3, ex, ey);
    g.stroke();
    drawFoliage(g, ex, ey + bl * 0.1, h * rng.range(0.04, 0.08), h * rng.range(0.035, 0.06), rng, col, { leaf: Math.max(1.4, 2.4 * s), max: 220 });
  }
}

function birchMarks(g, tr, rng, col, w) {
  const { left, right } = tr;
  g.fillStyle = css(col);
  for (let i = 0; i < left.length - 1; i++) {
    const n = 1 + ((rng() * 3) | 0);
    for (let k = 0; k < n; k++) {
      const t = rng(), u = rng();
      const ax = left[i][0] + (left[i + 1][0] - left[i][0]) * t, ay = left[i][1] + (left[i + 1][1] - left[i][1]) * t;
      const bx = right[i][0] + (right[i + 1][0] - right[i][0]) * t, by = right[i][1] + (right[i + 1][1] - right[i][1]) * t;
      const px = ax + (bx - ax) * u, py = ay + (by - ay) * u;
      const len = Math.hypot(bx - ax, by - ay) * rng.range(0.12, 0.45);
      g.beginPath();
      g.ellipse(px, py, len, Math.max(0.4, w * rng.range(0.02, 0.06)), Math.atan2(by - ay, bx - ax), 0, TAU);
      g.fill();
    }
    // dark rough patches near the base
    if (i < 3) {
      const ax = left[i][0], bx = right[i][0];
      g.globalAlpha = 0.6;
      g.beginPath();
      g.ellipse((ax + bx) / 2 + rng.range(-0.2, 0.2) * w, left[i][1], Math.abs(bx - ax) * 0.45, w * 0.5, 0, 0, TAU);
      g.fill();
      g.globalAlpha = 1;
    }
  }
}

function drawCabin(g, env, st, rng) {
  const { s } = env;
  const { x, y, w } = st.cabin;
  const h = w * 0.44;
  const red = '#a8382a', redD = '#6e2018', white = '#f2ece0';
  // shadow & a couple of birches behind
  g.fillStyle = css('#2a3018', 0.35);
  g.beginPath();
  g.ellipse(x, y + 2 * s, w * 0.75, 6 * s, 0, 0, TAU);
  g.fill();
  // side wall in perspective (receding to the right)
  const d = w * 0.38;
  g.fillStyle = css(redD);
  g.beginPath();
  g.moveTo(x + w / 2, y);
  g.lineTo(x + w / 2 + d, y - d * 0.28);
  g.lineTo(x + w / 2 + d, y - h - d * 0.28);
  g.lineTo(x + w / 2, y - h);
  g.closePath();
  g.fill();
  // front gable wall
  g.fillStyle = linear(g, x - w / 2, 0, x + w / 2, 0, [[0, '#8a2a20'], [0.5, red], [1, '#c24a36']]);
  g.beginPath();
  g.moveTo(x - w / 2, y);
  g.lineTo(x + w / 2, y);
  g.lineTo(x + w / 2, y - h);
  g.lineTo(x, y - h - w * 0.36);
  g.lineTo(x - w / 2, y - h);
  g.closePath();
  g.fill();
  // log seams
  g.strokeStyle = css('#4a160e', 0.55);
  g.lineWidth = Math.max(0.5, 0.8 * s);
  for (let k = 1; k < 10; k++) {
    const yy = y - (h + w * 0.36) * (k / 10);
    const half = yy > y - h ? w / 2 : (w / 2) * (1 - (y - h - yy) / (w * 0.36));
    g.beginPath();
    g.moveTo(x - half, yy);
    g.lineTo(x + half, yy);
    g.stroke();
  }
  // white corner boards
  g.fillStyle = css(white);
  g.fillRect(x - w / 2, y - h, w * 0.04, h);
  g.fillRect(x + w / 2 - w * 0.04, y - h, w * 0.04, h);
  // sod roof with grass, overhanging
  const ov = w * 0.08;
  g.fillStyle = css('#3a3a1e');
  g.beginPath();
  g.moveTo(x - w / 2 - ov, y - h + ov * 0.6);
  g.lineTo(x, y - h - w * 0.36 - ov * 0.7);
  g.lineTo(x + w / 2 + ov, y - h + ov * 0.6);
  g.lineTo(x + w / 2 + ov + d, y - h + ov * 0.6 - d * 0.28);
  g.lineTo(x + d, y - h - w * 0.36 - ov * 0.7 - d * 0.28);
  g.closePath();
  g.fill();
  g.fillStyle = css('#6a7a2e');
  for (let k = 0; k < 40; k++) {
    const u = rng();
    const px = x + u * d, py = y - h - w * 0.36 - ov * 0.7 - u * d * 0.28 + rng.range(0, w * 0.3);
    g.beginPath();
    g.ellipse(px + rng.range(0, w * 0.3), py, 2.2 * s, 1.2 * s, 0, 0, TAU);
    g.fill();
  }
  g.strokeStyle = css(white);
  g.lineWidth = Math.max(1, 2 * s);
  g.beginPath();
  g.moveTo(x - w / 2 - ov, y - h + ov * 0.6);
  g.lineTo(x, y - h - w * 0.36 - ov * 0.7);
  g.lineTo(x + w / 2 + ov, y - h + ov * 0.6);
  g.stroke();
  // stone chimney
  const ch = st.chimney;
  g.fillStyle = css('#6a6460');
  g.fillRect(ch.x - 5 * s, ch.y, 10 * s, w * 0.28);
  g.fillStyle = css('#8a8480');
  g.fillRect(ch.x - 6 * s, ch.y - 2 * s, 12 * s, 3 * s);
  // door & window with white frames
  g.fillStyle = css(white);
  g.fillRect(x - w * 0.32, y - h * 0.78, w * 0.2, h * 0.78);
  g.fillStyle = css('#3a2a1e');
  g.fillRect(x - w * 0.3, y - h * 0.75, w * 0.16, h * 0.75);
  g.fillStyle = css(white);
  g.fillRect(x + w * 0.06, y - h * 0.78, w * 0.24, h * 0.42);
  g.fillStyle = css(env.night ? '#ffc060' : '#2a3040');
  g.fillRect(x + w * 0.08, y - h * 0.76, w * 0.2, h * 0.38);
  g.fillStyle = css(white);
  g.fillRect(x + w * 0.175, y - h * 0.76, w * 0.012, h * 0.38);
  g.fillRect(x + w * 0.08, y - h * 0.58, w * 0.2, w * 0.012);
  if (!env.night) {
    g.fillStyle = css('#ffe0a0', 0.5);
    g.fillRect(x + w * 0.08, y - h * 0.76, w * 0.08, h * 0.12);
  }
  // woodpile
  const wx = x + w / 2 + d * 0.4, wy = y - 1 * s;
  for (let r = 0; r < 3; r++) {
    for (let k = 0; k < 6 - r; k++) {
      const px = wx + (k + r * 0.5) * 6 * s, py = wy - r * 5.5 * s - 3 * s;
      g.fillStyle = css('#5a3a22');
      g.beginPath();
      g.arc(px, py, 3 * s, 0, TAU);
      g.fill();
      g.fillStyle = css('#d8b080');
      g.beginPath();
      g.arc(px - 0.3 * s, py, 2 * s, 0, TAU);
      g.fill();
    }
  }
  // picket fence leading out
  g.strokeStyle = css('#e8e0d0', 0.85);
  g.lineWidth = Math.max(0.6, 1.2 * s);
  for (let k = 0; k < 9; k++) {
    const px = x - w / 2 - 14 * s - k * 9 * s, py = y + k * 0.8 * s;
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(px, py - 11 * s);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(x - w / 2 - 10 * s, y - 7 * s);
  g.lineTo(x - w / 2 - 90 * s, y - 1 * s);
  g.stroke();
}

function drawStream(g, env, st, rng) {
  const { s } = env;
  const S = st.stream;
  const y0 = S.y[0], y1 = S.y[S.N];
  // muddy banks
  g.save();
  g.fillStyle = linear(g, 0, y0, 0, y1, [[0, '#6a5a3a'], [1, '#3a3020']]);
  g.fill(st.bank);
  // water: reflects the golden sky far away, deep green-blue close by
  g.fillStyle = linear(g, 0, y0, 0, y1, [[0, '#f4d8a0'], [0.12, '#b8a888'], [0.4, '#5e7a7a'], [1, '#1c3036']]);
  g.fill(st.water);
  g.clip(st.water);
  // reflections of the dark bank trees
  for (let i = 0; i < S.N; i += 2) {
    const t = i / S.N;
    g.fillStyle = css('#1a2a20', 0.25 * (1 - t));
    g.fillRect(S.x[i] - S.w[i] * 0.5, S.y[i], S.w[i] * 0.22, (S.y[i + 1] - S.y[i]) * 2.2);
  }
  // pebbles visible in the shallows near the viewer
  for (let i = 0; i < 70; i++) {
    const t = rng.range(0.55, 1), fi = Math.min(S.N, Math.round(t * S.N));
    const px = S.x[fi] + rng.range(-0.5, 0.5) * S.w[fi], py = S.y[fi] + rng.range(-4, 4) * s;
    const r = (1.5 + t * 5) * s * rng.range(0.6, 1.3);
    g.fillStyle = css(rng.pick(['#5a5444', '#6e6650', '#48423a']), 0.45);
    g.beginPath();
    g.ellipse(px, py, r, r * 0.55, 0, 0, TAU);
    g.fill();
  }
  // dark wet margin & sky sheen in the middle
  g.strokeStyle = css('#1a261e', 0.4);
  g.lineWidth = 6 * s;
  g.stroke(st.water);
  g.restore();
  // grass hanging over the banks
  g.lineCap = 'round';
  for (let i = 2; i < S.N; i++) {
    const t = i / S.N;
    const n = 2 + Math.round(t * 8);
    for (let k = 0; k < n; k++) {
      const side = rng.sign();
      const fy = S.y[i] + (S.y[i + 1] - S.y[i]) * rng();
      const bx = S.x[i] + side * S.w[i] * rng.range(0.47, 0.56);
      const l = (2 + 20 * t) * s * rng.range(0.5, 1.2);
      g.strokeStyle = css(mix('#3a5220', '#a8a048', rng() * 0.8));
      g.lineWidth = Math.max(0.5, (0.6 + t) * s);
      g.beginPath();
      g.moveTo(bx + side * l * 0.3, fy + l * 0.2);
      g.quadraticCurveTo(bx, fy - l * 0.6, bx - side * l * 0.5, fy - l * 0.3);
      g.stroke();
    }
  }
  // stones along the banks and in the water
  for (let i = 0; i < 26; i++) {
    const t = rng.range(0.2, 1), fi = Math.min(S.N, Math.round(t * S.N));
    const side = rng.sign();
    const px = S.x[fi] + side * S.w[fi] * rng.range(0.2, 0.6), py = S.y[fi] + rng.range(-2, 2) * s;
    const r = (2 + t * 16) * s * rng.range(0.6, 1.3);
    stone(g, px, py, r, rng, env.night);
  }
}

function stone(g, x, y, r, rng, night) {
  g.fillStyle = linear(g, x, y - r, x, y + r * 0.4, [[0, '#a8a294'], [0.5, '#7a7466'], [1, '#3e3a32']]);
  g.beginPath();
  g.ellipse(x, y - r * 0.25, r, r * 0.62, rng.range(-0.2, 0.2), 0, TAU);
  g.fill();
  // moss cap
  g.fillStyle = css('#6a8a2a', 0.85);
  g.beginPath();
  g.ellipse(x - r * 0.15, y - r * 0.6, r * 0.6, r * 0.22, 0, 0, TAU);
  g.fill();
  g.fillStyle = css(night ? '#a0b0d0' : '#f4dca0', 0.35);
  g.beginPath();
  g.ellipse(x + r * 0.25, y - r * 0.68, r * 0.3, r * 0.1, 0, 0, TAU);
  g.fill();
}

// ---------------------------------------------------------------------------
// Front layer
// ---------------------------------------------------------------------------

function drawBridge(g, env, st, rng) {
  const { s } = env;
  const { x, y, span } = st.bridge;
  const rise = span * 0.16;
  const archY = (u) => y - rise * Math.sin(Math.PI * u) - 4 * s;
  const deckW = 9 * s;
  // shadow on the water
  g.fillStyle = css('#0e1a18', 0.35);
  g.beginPath();
  g.ellipse(x, y + 8 * s, span * 0.45, 7 * s, 0, 0, TAU);
  g.fill();
  // support beams (arch underside)
  g.strokeStyle = css('#3a2616');
  g.lineWidth = 5 * s;
  g.beginPath();
  for (let k = 0; k <= 20; k++) {
    const u = k / 20;
    const px = x - span / 2 + span * u, py = archY(u) + deckW;
    if (k) g.lineTo(px, py); else g.moveTo(px, py);
  }
  g.stroke();
  // planks
  const n = Math.round(span / (7 * s));
  for (let k = 0; k < n; k++) {
    const u = (k + 0.5) / n;
    const px = x - span / 2 + span * u, py = archY(u);
    g.fillStyle = css(mix('#8a5a34', '#c89058', rng() * 0.5));
    g.fillRect(px - span / n / 2 + 0.5 * s, py, span / n - 1 * s, deckW);
    g.fillStyle = css('#ffd890', 0.25);
    g.fillRect(px - span / n / 2 + 0.5 * s, py, span / n - 1 * s, 1.5 * s);
  }
  // railings with posts
  for (const off of [0, 1]) {
    const dy = off ? 3 * s : 0;
    g.strokeStyle = css(off ? '#5a3a22' : '#6e482a');
    g.lineWidth = 3 * s;
    g.beginPath();
    for (let k = 0; k <= 20; k++) {
      const u = k / 20;
      const px = x - span / 2 + span * u, py = archY(u) - 20 * s + dy;
      if (k) g.lineTo(px, py); else g.moveTo(px, py);
    }
    g.stroke();
  }
  for (let k = 0; k <= 4; k++) {
    const u = k / 4;
    const px = x - span / 2 + span * u, py = archY(u);
    g.fillStyle = css('#4a2e1a');
    g.fillRect(px - 2 * s, py - 22 * s, 4 * s, 24 * s);
  }
  // lantern on the right post
  const lx = x + span * 0.47, ly = y - span * 0.32;
  g.strokeStyle = css('#2a1a10');
  g.lineWidth = 2 * s;
  g.beginPath();
  g.moveTo(x + span / 2, archY(1) - 22 * s);
  g.lineTo(x + span / 2, ly - 12 * s);
  g.lineTo(lx, ly - 12 * s);
  g.stroke();
  g.fillStyle = css('#1e1e1e');
  g.fillRect(lx - 5 * s, ly - 12 * s, 10 * s, 3 * s);
  g.fillStyle = css(env.night ? '#ffd070' : '#d8c8a0', 0.9);
  g.fillRect(lx - 4 * s, ly - 9 * s, 8 * s, 11 * s);
  g.strokeStyle = css('#1e1e1e');
  g.lineWidth = 1 * s;
  g.strokeRect(lx - 4 * s, ly - 9 * s, 8 * s, 11 * s);
}

function drawFrontTrees(g, env, st, rng) {
  const { W, H, s } = env;
  const src = st.lightSrc;
  // ----- big pine trunk on the left with plated bark
  const P = st.pineTrunk;
  const x0 = P.x;
  g.fillStyle = linear(g, x0 - P.w / 2, 0, x0 + P.w / 2, 0, [[0, '#1e140e'], [0.35, '#4a3220'], [0.7, '#6a4428'], [0.92, '#c08048'], [1, '#3a2416']]);
  g.beginPath();
  g.moveTo(x0 - P.w * 0.42, -10);
  g.lineTo(x0 + P.w * 0.42, -10);
  g.lineTo(x0 + P.w * 0.5, H - 60 * s);
  g.quadraticCurveTo(x0 + P.w * 0.7, H - 10 * s, x0 + P.w * 1.1, H + 10);
  g.lineTo(x0 - P.w * 1.1, H + 10);
  g.quadraticCurveTo(x0 - P.w * 0.7, H - 10 * s, x0 - P.w * 0.5, H - 60 * s);
  g.closePath();
  g.fill();
  // bark: irregular plates separated by dark fissures
  const cols = 7;
  for (let c = 0; c < cols; c++) {
    const u = -0.45 + (c + 0.5) * (0.9 / cols);
    let y = -rng() * 40 * s;
    while (y < H) {
      const ph = rng.range(26, 70) * s, pw = (0.9 / cols) * P.w * rng.range(0.8, 1.15);
      const px = x0 + u * P.w + rng.range(-3, 3) * s;
      const lit = (u + 0.45) / 0.9;
      const base = mix('#2a1c12', '#9a6438', lit * lit * rng.range(0.6, 1));
      g.fillStyle = linear(g, 0, y, 0, y + ph, [[0, lighten(base, 0.12)], [1, darken(base, 0.2)]]);
      g.beginPath();
      g.moveTo(px - pw / 2 + rng.range(0, 2) * s, y + rng.range(0, 4) * s);
      g.lineTo(px + pw / 2 - rng.range(0, 2) * s, y + rng.range(0, 4) * s);
      g.lineTo(px + pw / 2 - rng.range(0, 3) * s, y + ph - rng.range(0, 4) * s);
      g.lineTo(px - pw / 2 + rng.range(0, 3) * s, y + ph - rng.range(0, 4) * s);
      g.closePath();
      g.fill();
      // flaky top edge highlight
      g.fillStyle = css(lighten(base, 0.3), 0.5);
      g.fillRect(px - pw / 2 + 2 * s, y + 1 * s, pw - 4 * s, 1.5 * s);
      y += ph + rng.range(2, 5) * s;
    }
  }
  // shading across the trunk for roundness
  g.fillStyle = linear(g, x0 - P.w / 2, 0, x0 + P.w / 2, 0, [[0, '#000000', 0.55], [0.4, '#000000', 0.1], [0.75, '#000000', 0], [1, '#000000', 0.3]]);
  g.fillRect(x0 - P.w / 2, -10, P.w, H - 50 * s);
  // golden rim light along the sun side
  g.fillStyle = linear(g, x0 + P.w * 0.3, 0, x0 + P.w * 0.5, 0, [[0, '#ffc060', 0], [1, env.night ? '#8090c0' : '#ffc060', 0.55]]);
  g.fillRect(x0 + P.w * 0.3, 0, P.w * 0.2, H - 60 * s);
  // moss at the base
  for (let i = 0; i < 160; i++) {
    const t = Math.pow(rng(), 1.5);
    const y = H - t * 160 * s, u = rng.range(-0.6, 0.6) * (1 + (1 - t) * 0.6);
    g.fillStyle = css(rng.pick(['#4a6a1e', '#6a8a2a', '#8aa83a', '#3a5418']), 0.9);
    g.beginPath();
    g.ellipse(x0 + u * P.w, y, rng.range(3, 8) * s, rng.range(2, 4) * s, 0, 0, TAU);
    g.fill();
  }
  // bracket fungi
  for (let k = 0; k < 3; k++) {
    const fy = H * 0.62 + k * 16 * s, fx = x0 + P.w * 0.46;
    g.fillStyle = linear(g, 0, fy - 6 * s, 0, fy + 4 * s, [[0, '#e8c890'], [1, '#7a5a30']]);
    g.beginPath();
    g.ellipse(fx + 6 * s, fy, (14 - k * 3) * s, 5 * s, 0, Math.PI, TAU);
    g.closePath();
    g.fill();
  }
  // a dead side branch stub for the squirrel to pause near
  g.strokeStyle = css('#3a2616');
  g.lineWidth = 7 * s;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x0 + P.w * 0.4, H * 0.36);
  g.lineTo(x0 + P.w * 1.3, H * 0.31);
  g.stroke();

  // ----- birches on the right
  for (const b of st.birches) {
    const tr = drawTrunk(g, b.x, H + 20 * s, b.x + b.lean, -20 * s, b.w, b.w * 0.72, {
      light: env.night ? '#c8ccd8' : '#fbf6ea', mid: '#dcd4c4', dark: '#7a7266',
    }, { bend: b.lean * 0.8 });
    birchMarks(g, tr, rng, '#1e1a18', b.w);
    // warm rim on the sun-facing edge
    g.strokeStyle = css(env.night ? '#a8b8e0' : '#ffd890', 0.5);
    g.lineWidth = 2 * s;
    g.beginPath();
    const edge = src.x < b.x ? tr.left : tr.right;
    g.moveTo(edge[0][0], edge[0][1]);
    for (const p of edge) g.lineTo(p[0], p[1]);
    g.stroke();
  }
}

function drawUndergrowth(g, env, st, rng) {
  const { W, H, s, cx } = env;
  // ground shadow band at the bottom
  g.fillStyle = linear(g, 0, H - 140 * s, 0, H, [[0, '#14200c', 0], [1, '#14200c', 0.55]]);
  g.fillRect(0, H - 140 * s, W, 140 * s);
  // mossy rocks
  stone(g, Math.max(110 * s, W * 0.1), H - 18 * s, 48 * s, rng, env.night);
  stone(g, Math.max(160 * s, W * 0.13), H - 6 * s, 26 * s, rng, env.night);
  stone(g, W - Math.max(200 * s, W * 0.15), H - 4 * s, 34 * s, rng, env.night);
  // ferns at both corners
  const fern = (fx, fy, size, side) => {
    const n = 9;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + side * (i / (n - 1) - 0.3) * 1.9 + rng.range(-0.1, 0.1);
      const shade = rng();
      drawFrond(g, fx, fy, a, size * rng.range(0.7, 1.05), mix('#2e5a1e', '#1a3010', shade * 0.6), mix('#9ac04a', '#4a7a26', shade * 0.6), '#2a4416',
        { droop: rng.range(0.5, 0.9), width: 0.22, lw: Math.max(0.6, size * 0.0065) });
    }
  };
  // blueberry shrubs behind the ferns
  const bush = { dark: '#16240e', mid: '#2e4a1c', light: '#5e7a2e' };
  drawFoliage(g, Math.max(60 * s, W * 0.06), H - 30 * s, 150 * s, 70 * s, rng, bush, { leaf: 5 * s, max: 900, flowers: { colors: ['#2a3a7a', '#3a4a9a'], density: 0.05, size: 0.6 } });
  drawFoliage(g, W - Math.max(90 * s, W * 0.08), H - 24 * s, 140 * s, 60 * s, rng, bush, { leaf: 5 * s, max: 900, flowers: { colors: ['#c01a20'], density: 0.04, size: 0.6 } });
  fern(Math.max(60 * s, W * 0.08), H - 4 * s, 260 * s, 1);
  fern(W - Math.max(80 * s, W * 0.08), H, 240 * s, -1);
  if (!st.portrait) {
    fern(W * 0.2, H + 14 * s, 170 * s, 1);
    fern(W * 0.8, H + 14 * s, 180 * s, -1);
  }
  // mushrooms: fly agarics and a cep on the right, a little cluster on the left
  const shrooms = [
    [W - Math.max(150 * s, W * 0.12), H - 30 * s, 22, 'agaric'],
    [W - Math.max(118 * s, W * 0.1), H - 18 * s, 15, 'agaric'],
    [W - Math.max(182 * s, W * 0.145), H - 12 * s, 12, 'agaric'],
    [W - Math.max(240 * s, W * 0.19), H - 10 * s, 18, 'cep'],
    [Math.max(170 * s, W * 0.15), H - 36 * s, 9, 'cep'],
    [Math.max(186 * s, W * 0.16), H - 32 * s, 7, 'cep'],
  ];
  for (const [mx, my, r, kind] of shrooms) mushroom(g, mx, my, r * s, kind, env.night);
  // lingonberry sprigs
  for (let i = 0; i < 40; i++) {
    const side = rng.sign();
    const x = cx + side * rng.range(0.3, 0.5) * W, y = H - rng.range(0, 50) * s;
    g.fillStyle = css('#2a4a1a');
    g.beginPath();
    g.ellipse(x, y, 4 * s, 2 * s, rng(), 0, TAU);
    g.fill();
    if (rng() < 0.4) {
      g.fillStyle = css('#d0202a');
      g.beginPath();
      g.arc(x + 2 * s, y - 2 * s, 2 * s, 0, TAU);
      g.fill();
      g.fillStyle = css('#ffffff', 0.6);
      g.fillRect(x + 1.4 * s, y - 3 * s, 0.8 * s, 0.8 * s);
    }
  }
  // grass blades along the bottom edge
  g.lineCap = 'round';
  for (let i = 0; i < W / (3 * s); i++) {
    const x = rng() * W;
    const edge = Math.abs(x - cx) / (W / 2);
    const l = (12 + 50 * edge * rng()) * s;
    g.strokeStyle = css(mix('#2a4416', '#9aa840', rng() * 0.7));
    g.lineWidth = Math.max(0.7, 1.6 * s);
    g.beginPath();
    g.moveTo(x, H + 2);
    g.quadraticCurveTo(x + rng.range(-6, 6) * s, H - l * 0.6, x + rng.range(-14, 14) * s, H - l);
    g.stroke();
  }
  // dark overhead canopy masses in the top corners
  const canopy = { dark: '#16220f', mid: '#24361a', light: '#3e5426' };
  drawFoliage(g, -20 * s, -30 * s, Math.min(W * 0.3, 380 * s), 110 * s, rng, canopy, { leaf: 7 * s, max: 900 });
  drawFoliage(g, W + 20 * s, -40 * s, Math.min(W * 0.28, 340 * s), 100 * s, rng,
    { dark: '#3a3a14', mid: '#7a7020', light: '#c8a838' }, { leaf: 6 * s, max: 900 });
}

function mushroom(g, x, y, r, kind, night) {
  const agaric = kind === 'agaric';
  // stem
  g.fillStyle = linear(g, x - r * 0.3, 0, x + r * 0.3, 0, [[0, '#d8d0bc'], [0.5, '#fbf6ea'], [1, '#bab09a']]);
  g.beginPath();
  g.moveTo(x - r * 0.22, y - r * 1.2);
  g.lineTo(x + r * 0.22, y - r * 1.2);
  g.lineTo(x + (agaric ? 0.3 : 0.45) * r, y);
  g.lineTo(x - (agaric ? 0.3 : 0.45) * r, y);
  g.closePath();
  g.fill();
  if (agaric) {
    g.fillStyle = css('#f4ecd8');
    g.beginPath();
    g.ellipse(x, y - r * 0.85, r * 0.32, r * 0.1, 0, 0, Math.PI);
    g.fill();
  }
  // cap
  const cy = y - r * 1.15;
  g.fillStyle = agaric
    ? linear(g, 0, cy - r * 0.8, 0, cy, [[0, '#ff4a2a'], [0.6, '#d0201a'], [1, '#8a1010']])
    : linear(g, 0, cy - r * 0.8, 0, cy, [[0, '#a06a3a'], [1, '#5a341a']]);
  g.beginPath();
  g.ellipse(x, cy, r, r * 0.75, 0, Math.PI, TAU);
  g.closePath();
  g.fill();
  g.fillStyle = css(agaric ? '#f4e0c8' : '#e8d4a0');
  g.beginPath();
  g.ellipse(x, cy, r, r * 0.12, 0, 0, Math.PI);
  g.fill();
  if (agaric) {
    g.fillStyle = css('#fffaf0');
    for (const [dx, dy, rr] of [[-0.5, -0.25, 0.12], [-0.15, -0.55, 0.1], [0.3, -0.4, 0.13], [0.6, -0.15, 0.08], [0.05, -0.2, 0.07], [-0.7, -0.08, 0.06]]) {
      g.beginPath();
      g.arc(x + dx * r, cy + dy * r, rr * r, 0, TAU);
      g.fill();
    }
  }
  g.fillStyle = css(night ? '#c0d0ff' : '#ffffff', 0.35);
  g.beginPath();
  g.ellipse(x - r * 0.35, cy - r * 0.45, r * 0.3, r * 0.12, -0.5, 0, TAU);
  g.fill();
}

// ---------------------------------------------------------------------------
// Sprites & animated characters
// ---------------------------------------------------------------------------

function drawPineBough(g, L, rng, env, s) {
  // main branch from the top-left corner heading right and gently down
  const pts = [];
  for (let i = 0; i <= 30; i++) {
    const t = i / 30;
    pts.push([L * t, L * 0.06 * t + L * 0.14 * t * t]);
  }
  g.strokeStyle = css(env.nc('#2e2016'));
  g.lineCap = 'round';
  g.lineWidth = 9 * s;
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (const p of pts) {
    g.lineTo(p[0], p[1]);
  }
  g.stroke();
  const cols = ['#142010', '#1e3016', '#2a4420', '#3e5a2a', '#5a7a34'].map((c) => env.nc(c));
  const paths = cols.map(() => new Path2D());
  const twigs = [];
  for (let i = 1; i < pts.length - 1; i++) {
    const t = i / pts.length;
    for (const side of [-1, 1]) {
      const len = L * 0.16 * (1 - t * 0.55) * rng.range(0.7, 1.1);
      const a = side * rng.range(0.5, 1.1) + 0.35 + t * 0.3;
      twigs.push({ x: pts[i][0], y: pts[i][1], a, len, top: side < 0 });
    }
  }
  // underside (dark) twigs first, then lit upper ones
  twigs.sort((p, q) => q.top - p.top);
  for (const tw of twigs) {
    const ex = tw.x + Math.cos(tw.a) * tw.len, ey = tw.y + Math.sin(tw.a) * tw.len + tw.len * 0.25;
    const n = Math.round(tw.len / (3 * s));
    for (let k = 0; k < n; k++) {
      const u = k / n;
      const px = tw.x + (ex - tw.x) * u, py = tw.y + (ey - tw.y) * u;
      const nl = (7 + 6 * Math.sin(Math.PI * u)) * s;
      const ci = Math.min(cols.length - 1, Math.max(0, Math.round((tw.top ? 2 : 0) + rng() * 2 + (1 - u) * 0.5)));
      const pa = paths[ci];
      for (const sd of [-1, 1]) {
        const na = tw.a + sd * 0.9 + 0.35;
        pa.moveTo(px, py);
        pa.lineTo(px + Math.cos(na) * nl, py + Math.sin(na) * nl);
      }
    }
  }
  g.lineWidth = Math.max(0.6, 1.3 * s);
  cols.forEach((c, i) => {
    g.strokeStyle = css(c);
    g.stroke(paths[i]);
  });
  // a few pine cones
  for (let k = 0; k < 4; k++) {
    const p = pts[6 + k * 5];
    g.fillStyle = linear(g, p[0], p[1], p[0] + 8 * s, p[1], [[0, env.nc('#6a4424')], [1, env.nc('#3a2414')]]);
    g.beginPath();
    g.ellipse(p[0] + 4 * s, p[1] + 16 * s, 5 * s, 12 * s, 0.1, 0, TAU);
    g.fill();
    g.strokeStyle = css(env.nc('#2a1a0e'), 0.7);
    g.lineWidth = 0.8 * s;
    for (let j = 0; j < 5; j++) {
      g.beginPath();
      g.moveTo(p[0] - 1 * s, p[1] + (8 + j * 4) * s);
      g.lineTo(p[0] + 9 * s, p[1] + (6 + j * 4) * s);
      g.stroke();
    }
  }
}

function drawBirchTwigs(g, L, rng, env, s) {
  // weeping birch: a grey-white branch along the top with curtains of twigs
  const cols = ['#5a5a1a', '#8a8424', '#c0a830', '#e8cc48', '#f6e070', '#c8801e'].map((c) => env.nc(c));
  const branch = (t) => [-L * t, -L * 0.02 + L * 0.1 * t * (1 - t)];
  g.lineCap = 'round';
  // curtains first (behind the branch)
  const n = 26;
  for (let i = 0; i < n; i++) {
    const t0 = rng.range(0.05, 0.98);
    const [x0, y0] = branch(t0);
    const len = L * rng.range(0.18, 0.62) * (1 - t0 * 0.3);
    const bend = rng.range(-0.12, 0.12) * len;
    const back = rng() < 0.4;
    g.strokeStyle = css(env.nc(back ? '#3a3024' : '#5a4632'));
    g.lineWidth = Math.max(0.5, 1.1 * s);
    g.beginPath();
    g.moveTo(x0, y0);
    g.quadraticCurveTo(x0 + bend, y0 + len * 0.5, x0 + bend * 0.5, y0 + len);
    g.stroke();
    const m = Math.round(len / (5.5 * s));
    for (let k = 1; k <= m; k++) {
      const t = k / m;
      const px = x0 + bend * 2 * t * (1 - t) + bend * 0.5 * t * t;
      const py = y0 + len * t;
      for (const sd of [-1, 1]) {
        if (rng() < 0.25) continue;
        const lf = Math.min(cols.length - 1, Math.max(0, ((back ? rng() * 3 : 1 + rng() * 5) | 0)));
        const lx = px + sd * rng.range(2, 5) * s, ly = py + rng.range(-1, 2) * s;
        g.fillStyle = css(back ? darken(cols[lf], 0.3) : cols[lf]);
        g.beginPath();
        g.moveTo(lx, ly - 4 * s);
        g.quadraticCurveTo(lx + 3.6 * s, ly, lx, ly + 4.4 * s);
        g.quadraticCurveTo(lx - 3.6 * s, ly, lx, ly - 4 * s);
        g.fill();
      }
    }
  }
  // leafy clumps along the branch
  for (let i = 0; i < 9; i++) {
    const [bx, by] = branch(rng.range(0.05, 0.95));
    drawFoliage(g, bx, by + 6 * s, rng.range(24, 46) * s, rng.range(12, 22) * s, rng,
      { dark: env.nc('#4a4a16'), mid: env.nc('#a49028'), light: env.nc('#f2d858') }, { leaf: 3.6 * s, max: 300 });
  }
}

function drawDeer(g, env, d, t) {
  const u = d.sz / 10;
  const base = env.nc(d.fawn ? '#a8683a' : '#8e5a34');
  const dark = env.nc('#4a2e1c');
  const rim = env.night ? '#8a9ac8' : '#ffc070';
  g.save();
  g.translate(d.x, d.y);
  g.scale(d.dir, 1);
  g.lineCap = 'round';
  // contact shadow
  g.fillStyle = css('#141c0a', 0.3);
  g.beginPath();
  g.ellipse(0, 0, u * 5, u * 0.6, 0, 0, TAU);
  g.fill();
  // far legs
  const leg = (x0, y0, kx, ky, fx, w, c) => {
    g.strokeStyle = css(c);
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(kx, ky);
    g.lineTo(fx, 0);
    g.stroke();
  };
  const dl = darken(base, 0.35);
  leg(3.6 * u, -5 * u, 3.9 * u, -2.6 * u, 3.7 * u, 0.6 * u, dl);
  leg(-2.6 * u, -5.6 * u, -3.4 * u, -2.6 * u, -2.9 * u, 0.7 * u, dl);
  // body
  g.fillStyle = linear(g, 0, -8.2 * u, 0, -4 * u, [[0, rim], [0.18, base], [0.8, base], [1, darken(base, 0.3)]]);
  g.beginPath();
  g.moveTo(-4.2 * u, -6.8 * u);
  g.bezierCurveTo(-4.6 * u, -4.6 * u, -2 * u, -4.2 * u, 1 * u, -4.4 * u);
  g.bezierCurveTo(3.5 * u, -4.5 * u, 4.6 * u, -5.2 * u, 4.4 * u, -6.6 * u);
  g.bezierCurveTo(4 * u, -8 * u, 1 * u, -7.8 * u, -1.5 * u, -7.6 * u);
  g.bezierCurveTo(-3.4 * u, -7.6 * u, -4.1 * u, -7.4 * u, -4.2 * u, -6.8 * u);
  g.fill();
  // pale belly
  g.fillStyle = css(env.nc('#d8b88a'), 0.6);
  g.beginPath();
  g.ellipse(0.5 * u, -4.6 * u, 2.6 * u, 0.35 * u, 0, 0, TAU);
  g.fill();
  if (d.fawn) {
    g.fillStyle = css(env.nc('#fff4e0'), 0.85);
    for (const [sx, sy] of [[-2.8, -6.6], [-1.6, -7], [-0.4, -7.1], [0.8, -7], [2, -6.8], [-2.2, -6], [-0.9, -6.3], [0.4, -6.2], [1.6, -6.1]]) {
      g.beginPath();
      g.arc(sx * u, sy * u, 0.26 * u, 0, TAU);
      g.fill();
    }
  }
  // tail (flicks)
  g.fillStyle = css(env.nc('#f4ece0'));
  g.save();
  g.translate(-4.2 * u, -7 * u);
  g.rotate(-0.4 - d.tail * 0.8);
  g.beginPath();
  g.ellipse(-0.4 * u, 0, 0.8 * u, 0.4 * u, 0, 0, TAU);
  g.fill();
  g.restore();
  // near legs
  leg(3.3 * u, -5 * u, 3.4 * u, -2.6 * u, 3.2 * u, 0.65 * u, base);
  leg(-3 * u, -5.4 * u, -3.8 * u, -2.6 * u, -3.3 * u, 0.85 * u, base);
  g.fillStyle = css(dark);
  for (const fx of [3.2, -3.3]) g.fillRect(fx * u - 0.35 * u, -0.5 * u, 0.7 * u, 0.5 * u);
  // neck + head; hd: 1 = grazing, 0 = alert
  const hd = d.hd;
  const hx = 5.6 * u + hd * 1.2 * u, hy = -10.8 * u + hd * 9.6 * u;
  g.strokeStyle = css(base);
  g.lineWidth = 2 * u;
  g.beginPath();
  g.moveTo(3 * u, -6.6 * u);
  g.quadraticCurveTo(4.8 * u + hd * 1.2 * u, -8.6 * u + hd * 4 * u, hx, hy);
  g.stroke();
  g.strokeStyle = css(rim, 0.6);
  g.lineWidth = 0.4 * u;
  g.beginPath();
  g.moveTo(2.6 * u, -7.6 * u);
  g.quadraticCurveTo(4.2 * u + hd * 1.2 * u, -9.6 * u + hd * 4 * u, hx - 0.6 * u, hy - 0.9 * u);
  g.stroke();
  g.save();
  g.translate(hx, hy);
  g.rotate(0.35 + hd * 1.05);
  // ears
  const ea = d.ear * Math.sin(t * 30) * 0.3;
  g.fillStyle = css(darken(base, 0.1));
  for (const [ex, ey, a] of [[-0.6, -1, -1.9], [-0.2, -1.1, -1.5]]) {
    g.save();
    g.translate(ex * u, ey * u);
    g.rotate(a + ea);
    g.beginPath();
    g.ellipse(0.9 * u, 0, 1 * u, (d.fawn ? 0.55 : 0.42) * u, 0, 0, TAU);
    g.fill();
    g.restore();
  }
  // head
  g.fillStyle = css(base);
  g.beginPath();
  g.moveTo(-0.9 * u, -0.8 * u);
  g.quadraticCurveTo(0.6 * u, -1.1 * u, 2.4 * u, -0.2 * u);
  g.quadraticCurveTo(2.6 * u, 0.4 * u, 2 * u, 0.6 * u);
  g.quadraticCurveTo(0 * u, 0.9 * u, -1 * u, 0.6 * u);
  g.closePath();
  g.fill();
  g.fillStyle = css(dark);
  g.beginPath();
  g.arc(2.35 * u, 0.05 * u, 0.3 * u, 0, TAU);
  g.fill();
  g.beginPath();
  g.arc(0.2 * u, -0.35 * u, 0.22 * u, 0, TAU);
  g.fill();
  g.fillStyle = css(rim, 0.7);
  g.beginPath();
  g.ellipse(0.7 * u, -0.85 * u, 1 * u, 0.15 * u, 0.1, 0, TAU);
  g.fill();
  g.restore();
  g.restore();
}

function drawSquirrel(g, env, st) {
  const { s, t } = env;
  const q = st.squirrel;
  const P = st.pineTrunk;
  const u = 7 * s;
  const run = q.mode === 'run';
  const down = q.vy > 0;
  const bound = run ? Math.sin(q.ph) : 0;
  const red = env.nc('#b8542a'), redD = env.nc('#7a3216'), redL = env.nc('#e08a4a'), belly = env.nc('#f2dcc0');
  g.save();
  g.translate(P.x + P.w * 0.47, q.y);
  if (down) g.scale(1, -1);
  // clinging to the trunk's right edge, head up; local +x = away from the trunk
  // tail: bushy S-curve away from the trunk
  const tf = q.tail * Math.sin(t * 22) * 0.35 + (run ? bound * 0.25 : 0);
  g.save();
  g.translate(0.9 * u, 1.4 * u);
  g.rotate(tf);
  g.lineCap = 'round';
  const tail = () => {
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(2.4 * u, 0.6 * u, 3.4 * u, -1.6 * u, 2.4 * u, -3.4 * u);
    g.quadraticCurveTo(1.8 * u, -4.4 * u, 2.8 * u, -4.8 * u);
  };
  g.strokeStyle = css(redD);
  g.lineWidth = 2.4 * u;
  tail();
  g.stroke();
  g.strokeStyle = css(red);
  g.lineWidth = 1.6 * u;
  tail();
  g.stroke();
  g.strokeStyle = css(redL, 0.7);
  g.lineWidth = 0.5 * u;
  g.translate(0.4 * u, -0.3 * u);
  tail();
  g.stroke();
  g.restore();
  // haunch & body
  const st2 = 1 + bound * 0.12;
  g.fillStyle = css(red);
  g.beginPath();
  g.ellipse(0.8 * u, 0.8 * u, 0.95 * u, 1.2 * u * st2, -0.2, 0, TAU);
  g.fill();
  g.beginPath();
  g.ellipse(0.7 * u, -0.6 * u, 0.8 * u, 1.6 * u * st2, 0.15, 0, TAU);
  g.fill();
  g.fillStyle = css(belly);
  g.beginPath();
  g.ellipse(1.15 * u, -0.5 * u, 0.32 * u, 1.1 * u, 0.15, 0, TAU);
  g.fill();
  // hind foot and front paws gripping the bark
  g.fillStyle = css(redD);
  g.beginPath();
  g.ellipse(0.15 * u, 1.8 * u - bound * 0.3 * u, 0.55 * u, 0.25 * u, 0.6, 0, TAU);
  g.fill();
  g.beginPath();
  g.ellipse(0.15 * u, -1.6 * u + bound * 0.3 * u, 0.45 * u, 0.22 * u, -0.5, 0, TAU);
  g.fill();
  // head, snout pointing up and out
  const hx = 0.75 * u, hy = -2.6 * u * st2;
  g.fillStyle = css(red);
  g.beginPath();
  g.ellipse(hx, hy, 0.72 * u, 0.85 * u, 0.25, 0, TAU);
  g.fill();
  g.beginPath();
  g.ellipse(hx + 0.35 * u, hy - 0.7 * u, 0.35 * u, 0.45 * u, 0.4, 0, TAU);
  g.fill();
  // tufted ears
  g.fillStyle = css(redD);
  for (const [ex, a] of [[0.1, -0.5], [0.45, -0.2]]) {
    g.save();
    g.translate(hx - 0.3 * u + ex * u, hy - 0.2 * u);
    g.rotate(a + (q.tail > 0.5 ? 0.15 : 0));
    g.beginPath();
    g.moveTo(-0.2 * u, 0);
    g.lineTo(-0.35 * u, -1.1 * u);
    g.lineTo(0.25 * u, -0.1 * u);
    g.fill();
    g.restore();
  }
  // eye with catch-light, nose
  g.fillStyle = css('#111111');
  g.beginPath();
  g.arc(hx + 0.3 * u, hy - 0.2 * u, 0.17 * u, 0, TAU);
  g.fill();
  g.fillStyle = css('#ffffff', 0.85);
  g.fillRect(hx + 0.33 * u, hy - 0.3 * u, 0.07 * u, 0.07 * u);
  g.fillStyle = css('#2a1410');
  g.beginPath();
  g.arc(hx + 0.6 * u, hy - 1.1 * u, 0.1 * u, 0, TAU);
  g.fill();
  // rim light from the low sun
  g.strokeStyle = css(env.night ? '#9aa8d8' : '#ffd080', 0.6);
  g.lineWidth = 0.18 * u;
  g.beginPath();
  g.ellipse(0.7 * u, -0.6 * u, 0.8 * u, 1.6 * u * st2, 0.15, -1.2, 0.6);
  g.stroke();
  g.restore();
}

function newLeaf(env, rng, init) {
  const { W, H, s } = env;
  return {
    x: rng() * W * 1.1 - W * 0.05,
    y: init ? rng() * H : -rng.range(10, 120) * s,
    vy: rng.range(22, 48) * s,
    vx: rng.range(4, 22) * s,
    fs: rng.range(0.8, 2),
    ph: rng() * TAU,
    rot: rng() * TAU,
    vr: rng.range(-2, 2),
    flip: 1,
    r: rng.range(3.5, 7) * s,
    c: rng.pick(LEAF_COLS),
  };
}
