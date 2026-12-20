// Jungle: an ancient flagstone court deep in the rainforest.
// back = humid haze, layered misty canopies with emergent giants, a stepped
// temple on the left, a cliff with a waterfall and pool on the right, the
// mossy stone court in the middle; mid = light beams, falling water, foam,
// spray and ripples, perched macaws and a toucan; front = a carved stela, a
// stone head, giant monstera and banana leaves, heliconias, bromeliads,
// orchids; top = swaying lianas, a swinging monkey, morpho butterflies, a
// passing parrot, drifting mist (fireflies at night).

import {
  css, mix, lighten, darken, linear, radial, glow, glowEllipse, lightCone, makeLayer, drawFoliage, drawFrond,
  floorQuads, fillQuad, makeSprite, drawSprite,
} from './kit.js';

const TAU = Math.PI * 2;
const HAZE = '#d4e8c4';

export default {
  id: 'jungle',
  name: { en: 'Jungle', sv: 'Djungeln' },
  mood: 'day',
  vignette: 0.6,

  setup(env) {
    const { W, H, s, rng, cx } = env;
    const portrait = H > W * 1.1;
    const hz = Math.round(H * (portrait ? 0.45 : 0.5));
    const st = { portrait, hz };
    const side = Math.min(W * 0.5, 980 * s);
    // waterfall on the right
    const wx = cx + side * (portrait ? 0.62 : 0.6);
    st.fall = { x: wx, top: H * (portrait ? 0.16 : 0.13), bot: hz + 18 * s, w0: 40 * s, w1: 66 * s };
    st.pool = { x: wx, y: hz + 34 * s, rx: Math.min(230 * s, side * 0.5), ry: 26 * s };
    st.temple = { x: cx - side * (portrait ? 0.62 : 0.56), y: hz + 4 * s, w: 380 * s, h: 300 * s };
    st.light = { x: cx + side * 0.12, y: -H * 0.1 };

    // waterfall streaks
    st.streaks = [];
    for (let i = 0; i < Math.round(46 * env.pm) + 12; i++) st.streaks.push({ u: rng(), ph: rng(), sp: rng.range(0.7, 1.3), len: rng.range(0.08, 0.22), a: rng.range(0.25, 0.7) });
    st.spray = [];
    st.ripples = [];
    for (let i = 0; i < 5; i++) st.ripples.push({ life: i / 5 * 3, max: 3, dx: rng.range(-0.5, 0.5) });

    // perched birds
    st.macaws = [
      { x: cx - side * 0.66, y: H * 0.29, dir: 1, ph: rng() * 6, look: 0, timer: 1, col: 'red' },
      { x: cx - side * 0.66 + 34 * s, y: H * 0.29 + 2 * s, dir: -1, ph: rng() * 6, look: 0, timer: 3, col: 'blue' },
    ];
    st.branchL = { x0: -20 * s, y0: H * 0.31, x1: cx - side * 0.5, y1: H * 0.285 };
    st.toucan = { x: cx + side * 0.86, y: H * 0.36, dir: -1, look: 0, timer: 2, tilt: 0 };
    st.branchR = { x0: W + 20 * s, y0: H * 0.37, x1: cx + side * 0.74, y1: H * 0.355 };

    // swinging monkey on a liana
    st.monkey = { px: cx - side * (portrait ? 0.52 : 0.4), py: -20 * s, len: H * (portrait ? 0.36 : 0.44), ph: rng() * 6 };

    // lianas swaying in front
    st.vines = [];
    const vx = portrait ? [0.08, 0.3, 0.86] : [0.05, 0.16, 0.27, 0.78, 0.9];
    for (const f of vx) st.vines.push({ x: W * f + rng.range(-20, 20) * s, len: H * rng.range(0.3, 0.62), ph: rng() * 6, sp: rng.range(0.5, 0.9), leaves: [] });
    for (const v of st.vines) {
      for (let d = 18 * s; d < v.len; d += rng.range(12, 22) * s) v.leaves.push({ d, sd: rng.sign(), sz: rng.range(5, 9) * s, c: rng() });
    }

    // hanging leaf sprites (sway)
    const lL = Math.min(300 * s, W * 0.45);
    st.leafTL = {
      sp: makeSprite(lL * 1.3, lL * 1.4, lL * 0.35, lL * 0.1, env.dpr, (g) => {
        drawMonstera(g, 0, 0, lL, 1.25, rng, env, 0.15);
        drawMonstera(g, lL * 0.2, -lL * 0.05, lL * 0.8, 0.75, rng, env, 0);
      }),
      x: W * (portrait ? 0.02 : 0.06), y: -12 * s, ph: rng() * 6,
    };
    const lR = Math.min(380 * s, W * 0.55);
    st.leafTR = {
      sp: makeSprite(lR * 1.2, lR * 1.0, lR * 1.05, lR * 0.1, env.dpr, (g) => {
        drawBanana(g, 0, 0, lR, 2.35, rng, env, 0.45);
        drawBanana(g, -lR * 0.1, 0, lR * 0.85, 1.95, rng, env, 0.6);
      }),
      x: W + 8 * s, y: -14 * s, ph: rng() * 6,
    };

    // butterflies, mist puffs, motes / fireflies
    st.flies = [];
    for (let i = 0; i < Math.max(2, Math.round(6 * env.pm)); i++) {
      st.flies.push({ x: rng() * W, y: rng.range(0.35, 0.85) * H, a: rng() * TAU, v: rng.range(30, 60) * s, ph: rng() * 6, c: rng.pick(['#2a7cff', '#3ab0ff', '#ffb020', '#ff6a2a']) });
    }
    st.mists = [];
    for (let i = 0; i < Math.round(8 * env.pm) + 2; i++) st.mists.push({ x: rng() * W, y: rng.range(hz - 0.15 * H, hz + 0.1 * H), r: rng.range(120, 260) * s, v: rng.range(4, 12) * s, a: rng.range(0.08, 0.16) });
    st.motes = [];
    for (let i = 0; i < Math.round(55 * env.pm); i++) st.motes.push({ x: rng() * W, y: rng() * H, ph: rng() * TAU, sp: rng.range(0.3, 1), r: rng.range(0.6, 1.6) });
    st.parrot = { x: -100, y: 0, wait: rng.range(4, 9), active: false, dir: 1, ph: 0 };
    st.beams = [];
    for (let i = 0; i < 6; i++) st.beams.push({ x: st.light.x + rng.range(-0.3, 0.3) * W, a: rng.range(-0.35, 0.15), w: rng.range(0.04, 0.1), ph: rng() * 6, al: rng.range(0.5, 1) });
    return st;
  },

  bake(g, env, st) {
    const { W, H, s, rng, cx } = env;
    const { hz } = st;
    // ----- humid sky glow
    g.fillStyle = linear(g, 0, 0, 0, hz + 40 * s, [[0, '#e4f0c8'], [0.45, '#cfe6b8'], [1, '#a2cca0']]);
    g.fillRect(0, 0, W, H);
    if (!env.night) glow(g, st.light.x, H * 0.08, H * 0.6, '#fff8d0', 0.45);
    let L = null;
    if (env.night) {
      env.grade(g);
      const m = { x: st.light.x + 60 * s, y: H * 0.12 };
      glow(g, m.x, m.y, 220 * s, '#9ab8ff', 0.4);
      g.fillStyle = radial(g, m.x - 6 * s, m.y - 6 * s, 0, 30 * s, [[0, '#fffef4'], [1, '#d0d8ea']]);
      g.beginPath();
      g.arc(m.x, m.y, 26 * s, 0, TAU);
      g.fill();
      L = makeLayer(W, H, env.dpr);
    }
    const lg = L ? L.g : g;
    paintJungle(lg, env, st, rng);
    if (L) {
      env.grade(lg);
      g.drawImage(L.canvas, 0, 0, W, H);
      // braziers on the temple stairs
      const T = st.temple;
      for (const k of [-1, 1]) {
        const bx = T.x + k * T.w * 0.13, by = T.y - T.h * 0.2;
        glow(g, bx, by, 90 * s, '#ff8a30', 0.6);
        glow(g, bx, by, 14 * s, '#ffe0a0', 1, true);
      }
      void cx;
    }
  },

  bakeFront(g, env, st) {
    const { W, H, s, rng } = env;
    drawFrontJungle(g, env, st, rng);
    env.grade(g);
    if (env.night) {
      // bioluminescent fungi on the stela & stone head
      const pts = st.fungi || [];
      for (const p of pts) {
        glow(g, p[0], p[1], 26 * s, '#60ffd0', 0.45);
        g.fillStyle = css('#c8fff0', 0.9);
        g.beginPath();
        g.ellipse(p[0], p[1], 4 * s, 2 * s, 0, 0, TAU);
        g.fill();
      }
      void W; void H;
    }
  },

  update(dt, env, st) {
    const { W, H, s, rng, t } = env;
    const calm = env.reduced ? 0.4 : 1;
    // spray particles at the waterfall foot
    const f = st.fall;
    if (st.spray.length < 30 * env.pm + 6 && rng() < dt * 14) {
      st.spray.push({ x: f.x + rng.range(-0.6, 0.6) * f.w1, y: f.bot, vx: rng.range(-14, 14) * s, vy: -rng.range(10, 30) * s, r: rng.range(10, 24) * s, life: 0, max: rng.range(1.5, 3) });
    }
    for (let i = st.spray.length - 1; i >= 0; i--) {
      const p = st.spray[i];
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += 10 * s * dt;
      if (p.life > p.max) st.spray.splice(i, 1);
    }
    for (const r of st.ripples) {
      r.life += dt;
      if (r.life > r.max) {
        r.life -= r.max;
        r.dx = rng.range(-0.5, 0.5);
      }
    }
    // birds idle behaviour
    for (const m of st.macaws) {
      m.timer -= dt;
      if (m.timer < 0) {
        m.look = rng() < 0.5 ? 0 : rng.range(-1, 1);
        m.timer = rng.range(1, 4);
      }
      m.ph += dt;
    }
    const tc = st.toucan;
    tc.timer -= dt;
    if (tc.timer < 0) {
      tc.dir = rng() < 0.3 ? -tc.dir : tc.dir;
      tc.tilt = rng.range(-0.25, 0.2);
      tc.timer = rng.range(1.5, 4);
    }
    // butterflies wander
    for (const b of st.flies) {
      b.a += (Math.sin(t * 1.3 + b.ph) * 1.6 + Math.sin(t * 3.1 + b.ph * 2)) * dt;
      b.x += Math.cos(b.a) * b.v * dt * calm;
      b.y += Math.sin(b.a) * b.v * dt * 0.6 * calm;
      if (b.x < -30 * s) b.a = 0;
      if (b.x > W + 30 * s) b.a = Math.PI;
      if (b.y < H * 0.25) b.a = Math.PI / 2;
      if (b.y > H * 0.95) b.a = -Math.PI / 2;
      b.ph += dt * 14;
    }
    for (const m of st.mists) {
      m.x += m.v * dt;
      if (m.x - m.r > W) m.x = -m.r;
    }
    // occasional parrot flying across
    const p = st.parrot;
    if (!p.active) {
      p.wait -= dt;
      if (p.wait < 0) {
        p.active = true;
        p.dir = rng.sign();
        p.x = p.dir > 0 ? -80 * s : W + 80 * s;
        p.y0 = rng.range(0.12, 0.3) * H;
        p.v = rng.range(160, 230) * s;
      }
    } else {
      p.x += p.dir * p.v * dt;
      p.ph += dt * 11;
      p.y = p.y0 + Math.sin(p.x / (140 * s)) * 16 * s;
      if ((p.dir > 0 && p.x > W + 100 * s) || (p.dir < 0 && p.x < -100 * s)) {
        p.active = false;
        p.wait = rng.range(9, 18);
      }
    }
  },

  drawMid(g, env, st) {
    const { W, H, s, t } = env;
    // humid light beams through the canopy
    if (env.quality > 0) {
      const col = env.night ? '#a0c0ff' : '#fff4c0';
      const k = env.night ? 0.4 : 1;
      for (const b of st.beams) {
        const al = (0.08 + 0.04 * Math.sin(t * 0.33 + b.ph)) * b.al * k;
        lightCone(g, b.x, -20 * s, b.a, H * 1.15, b.w, col, al);
      }
    }
    drawWaterfall(g, env, st);
    for (const m of st.macaws) drawMacaw(g, env, m, t);
    drawToucan(g, env, st.toucan, t);
  },

  drawTop(g, env, st) {
    const { W, H, s, t } = env;
    const sway = env.reduced ? 0.35 : 1;
    // drifting mist
    for (const m of st.mists) glowEllipse(g, m.x, m.y, m.r, m.r * 0.28, env.night ? '#5a6a8a' : '#e8f4e0', m.a);
    // hanging leaves
    const a = st.leafTL, b = st.leafTR;
    drawSprite(g, a.sp, a.x, a.y, (Math.sin(t * 0.6 + a.ph) * 0.025 + Math.sin(t * 1.7 + a.ph) * 0.008) * sway);
    drawSprite(g, b.sp, b.x, b.y, (Math.sin(t * 0.5 + b.ph) * 0.02 + Math.sin(t * 1.4) * 0.007) * sway);
    // lianas
    for (const v of st.vines) drawVine(g, env, v, t, sway);
    drawMonkey(g, env, st.monkey, t, sway);
    // butterflies
    for (const f of st.flies) drawButterfly(g, env, f);
    // parrot
    const p = st.parrot;
    if (p.active) drawFlyingParrot(g, env, p);
    // sparkling motes / fireflies
    if (env.night) {
      for (const m of st.motes) {
        const x = m.x + Math.sin(t * 0.4 * m.sp + m.ph) * 40 * s;
        const y = m.y + Math.sin(t * 0.3 * m.sp + m.ph * 2) * 26 * s;
        const bl = Math.max(0, Math.sin(t * 1.2 * m.sp + m.ph * 3));
        if (bl < 0.05) continue;
        glow(g, x, y, 13 * s * m.r, '#b0ff70', 0.5 * bl);
        g.fillStyle = css('#f0ffc8', bl);
        g.fillRect(x - s, y - s, 2 * s, 2 * s);
      }
    } else if (env.quality > 0) {
      for (const m of st.motes) {
        const x = m.x + Math.sin(t * 0.2 * m.sp + m.ph) * 30 * s;
        const y = (m.y + t * 6 * s * m.sp) % H;
        const a2 = Math.max(0, Math.sin(t * 0.9 * m.sp + m.ph)) * 0.5;
        if (a2 < 0.03) continue;
        g.fillStyle = css('#fffbe0', a2);
        g.beginPath();
        g.arc(x, y, m.r * s, 0, TAU);
        g.fill();
      }
    }
    void W;
  },
};

// ---------------------------------------------------------------------------
// Back layer
// ---------------------------------------------------------------------------

function paintJungle(g, env, st, rng) {
  const { W, H, s, cx } = env;
  const { hz } = st;
  // far canopy layers fading into the haze
  const layers = [
    { base: hz - 60 * s, amp: 70 * s, r: [30, 70], col: '#a9cca6', emerg: 5 },
    { base: hz - 30 * s, amp: 90 * s, r: [36, 90], col: '#7fac84', emerg: 4 },
    { base: hz - 6 * s, amp: 110 * s, r: [40, 110], col: '#5a8a62', emerg: 3 },
  ];
  layers.forEach((Lr, i) => {
    canopyLayer(g, env, rng, Lr, i);
    mist(g, env, Lr.base - Lr.amp * 1.4, Lr.base + 10 * s, HAZE, 0.4);
  });

  // stepped temple on the left, half in mist
  drawTemple(g, env, st, rng);
  // cliff + waterfall backdrop on the right
  drawCliff(g, env, st, rng);
  mist(g, env, hz - 80 * s, hz + 30 * s, HAZE, 0.3);

  // ----- jungle floor
  g.fillStyle = linear(g, 0, hz, 0, H, [[0, '#4a6a3a'], [0.4, '#2e4a26'], [1, '#18281a']]);
  g.fillRect(0, hz, W, H - hz);
  // leaf litter and seedlings
  const litter = ['#3a5a2a', '#4a6a30', '#5a5a2a', '#6a5a30', '#2a4a24', '#7a8a3a'];
  for (let i = 0; i < [600, 1400, 2400][env.quality]; i++) {
    const p = Math.pow(rng(), 0.8);
    const y = hz + (H - hz) * p, x = rng() * W;
    const r = (1.5 + 7 * p) * s * rng.range(0.6, 1.3);
    g.fillStyle = css(rng.pick(litter), 0.7);
    g.beginPath();
    g.ellipse(x, y, r, r * 0.4, rng.range(-0.5, 0.5), 0, TAU);
    g.fill();
  }

  // the pool under the waterfall
  const P = st.pool;
  g.fillStyle = css('#24402e');
  g.beginPath();
  g.ellipse(P.x, P.y, P.rx * 1.06, P.ry * 1.25, 0, 0, TAU);
  g.fill();
  g.fillStyle = linear(g, 0, P.y - P.ry, 0, P.y + P.ry, [[0, '#9ad0c4'], [0.5, '#4a9090'], [1, '#2a6a6a']]);
  g.beginPath();
  g.ellipse(P.x, P.y, P.rx, P.ry, 0, 0, TAU);
  g.fill();
  // reflection of the falls
  g.fillStyle = linear(g, 0, P.y - P.ry, 0, P.y + P.ry, [[0, '#e8fff8', 0.5], [1, '#e8fff8', 0]]);
  g.fillRect(P.x - st.fall.w1 * 0.6, P.y - P.ry, st.fall.w1 * 1.2, P.ry * 2);
  // rocks around the pool
  for (let i = 0; i < 14; i++) {
    const a = rng.range(0.1, Math.PI - 0.1) * (rng() < 0.5 ? 1 : -1);
    const r = rng.range(6, 18) * s;
    rock(g, P.x + Math.cos(a) * P.rx * rng.range(0.9, 1.05), P.y + Math.sin(a) * P.ry * 1.05, r, rng);
  }

  // ----- ancient flagstone court in the centre
  drawCourt(g, env, st, rng);

  // mid jungle at the sides: big trees with buttress roots
  const sideTrees = [];
  const half = Math.min(W * 0.5, 980 * s);
  for (const sd of [-1, 1]) {
    const n = st.portrait ? 1 : 3;
    for (let i = 0; i < n; i++) {
      const x = cx + sd * half * rng.range(0.42 + i * 0.18, 0.5 + i * 0.18);
      sideTrees.push({ x, by: hz + rng.range(14, 40) * s + i * 12 * s, w: rng.range(26, 40) * s * (1 + i * 0.25), sd });
    }
  }
  sideTrees.sort((a, b) => a.by - b.by);
  for (const tr of sideTrees) {
    if (tr.sd > 0 && Math.abs(tr.x - st.fall.x) < st.fall.w1 * 2) continue;
    if (tr.sd < 0 && Math.abs(tr.x - st.temple.x) < st.temple.w * 0.42) continue;
    jungleTree(g, env, tr, rng);
  }
  jungleWall(g, env, st, rng, -1);
  jungleWall(g, env, st, rng, 1);
  // branches for the perched birds
  for (const br of [st.branchL, st.branchR]) {
    const n = 24, pts = [];
    const mx = (br.x0 + br.x1) / 2, my = Math.max(br.y0, br.y1) + 16 * s;
    for (let i = 0; i <= n; i++) {
      const t = i / n, it = 1 - t;
      pts.push([it * it * br.x0 + 2 * it * t * mx + t * t * br.x1, it * it * br.y0 + 2 * it * t * my + t * t * br.y1, (12 - 8 * t) * s]);
    }
    g.fillStyle = linear(g, 0, br.y1 - 10 * s, 0, br.y1 + 20 * s, [[0, '#7a6448'], [0.5, '#4a3a28'], [1, '#2a2016']]);
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1] - p[2] / 2) : g.moveTo(p[0], p[1] - p[2] / 2)));
    for (let i = n; i >= 0; i--) g.lineTo(pts[i][0], pts[i][1] + pts[i][2] / 2);
    g.closePath();
    g.fill();
    // moss on top, a few epiphytes and dangling roots
    for (const p of pts) {
      g.fillStyle = css(rng.pick(['#5a8a32', '#7aa848', '#3e6a28']), 0.9);
      g.beginPath();
      g.ellipse(p[0] + rng.range(-4, 4) * s, p[1] - p[2] * 0.45, rng.range(4, 9) * s, rng.range(1.5, 3) * s, 0, 0, TAU);
      g.fill();
      if (rng() < 0.25) {
        g.strokeStyle = css('#4a4020', 0.8);
        g.lineWidth = 1 * s;
        g.beginPath();
        g.moveTo(p[0], p[1] + p[2] * 0.4);
        g.lineTo(p[0] + rng.range(-3, 3) * s, p[1] + rng.range(14, 50) * s);
        g.stroke();
      }
    }
    const tip = pts[n];
    drawFoliage(g, tip[0], tip[1] - 6 * s, 40 * s, 20 * s, rng, { dark: '#1a3a1e', mid: '#3a6a2e', light: '#7aa84a' }, { leaf: 4 * s, max: 220 });
    drawBromeliad(g, pts[Math.round(n * 0.3)][0], pts[Math.round(n * 0.3)][1] - 4 * s, 22 * s, rng, { inner: '#ff5a3a', outer: '#3a7a2a', flower: '#ffd040' });
  }

  // undergrowth along the court edges
  for (let i = 0; i < 26; i++) {
    const sd = rng.sign();
    const y = hz + rng.range(10, 0.4 * (H - hz));
    const p = (y - hz) / (H - hz);
    const edge = courtHalf(env, st, y);
    const x = cx + sd * (edge + rng.range(0, 160) * s * (0.4 + p));
    if (Math.hypot((x - st.pool.x) / st.pool.rx, (y - st.pool.y) / st.pool.ry) < 1.1) continue;
    if (rng() < 0.5) {
      const n = 6;
      for (let k = 0; k < n; k++) {
        const a = -Math.PI / 2 + (k / (n - 1) - 0.5) * 2.4;
        drawFrond(g, x, y, a, (40 + 80 * p) * s * rng.range(0.7, 1.1), '#2a5a2a', '#7ab04a', '#1e3a1a', { droop: 0.7, width: 0.25, lw: Math.max(0.5, 0.8 * s) });
      }
    } else {
      drawFoliage(g, x, y - (14 + 30 * p) * s * 0.5, (24 + 50 * p) * s, (14 + 30 * p) * s, rng, { dark: '#14301a', mid: '#2e5a2a', light: '#6a9a40' }, { leaf: (3 + 3 * p) * s, max: 350 });
    }
  }
  mist(g, env, hz - 20 * s, hz + 40 * s, HAZE, 0.12);
  if (!env.night) {
    // pool of light on the court
    glowEllipse(g, cx + W * 0.04, hz + (H - hz) * 0.35, W * 0.32, (H - hz) * 0.18, '#fff0b0', 0.18);
  }
}

function mist(g, env, y0, y1, col, a) {
  g.fillStyle = linear(g, 0, y0, 0, y1, [[0, col, 0], [0.7, col, a * 0.7], [1, col, a]]);
  g.fillRect(0, y0, env.W, y1 - y0);
}

function canopyLayer(g, env, rng, Lr, idx) {
  const { W, H, s } = env;
  g.fillStyle = css(Lr.col);
  g.beginPath();
  let x = -60 * s;
  while (x < W + 60 * s) {
    const r = rng.range(Lr.r[0], Lr.r[1]) * s;
    const y = Lr.base - Lr.amp * (0.3 + 0.7 * rng());
    g.moveTo(x + r, y);
    g.arc(x, y, r, 0, TAU);
    // fill down to the base
    g.rect(x - r, y, r * 2, Lr.base - y + 2);
    x += r * rng.range(0.7, 1.2);
  }
  g.rect(-10, Lr.base, W + 20, H - Lr.base);
  g.fill();
  // emergent giants: thin trunks and umbrella crowns
  for (let i = 0; i < Lr.emerg; i++) {
    const ex = rng() * W, h = (Lr.amp * 1.6 + rng.range(40, 120) * s) * (1 + idx * 0.2);
    const top = Lr.base - h;
    g.strokeStyle = css(Lr.col);
    g.lineWidth = (3 + idx * 2) * s;
    g.beginPath();
    g.moveTo(ex, Lr.base);
    g.quadraticCurveTo(ex + rng.range(-20, 20) * s, top + h * 0.5, ex, top);
    g.stroke();
    g.beginPath();
    for (let k = 0; k < 6; k++) {
      const ox = rng.range(-1, 1) * h * 0.28, r = h * rng.range(0.08, 0.14);
      g.moveTo(ex + ox + r * 1.6, top + Math.abs(ox) * 0.15);
      g.ellipse(ex + ox, top + Math.abs(ox) * 0.15, r * 1.6, r * 0.7, 0, 0, TAU);
    }
    g.fillStyle = css(Lr.col);
    g.fill();
  }
  // leafy texture: lit highlights and shadowed hollows
  for (let i = 0; i < 380; i++) {
    const x2 = rng() * W, y2 = Lr.base - rng() * Lr.amp * 1.3;
    g.fillStyle = css(rng() < 0.6 ? lighten(Lr.col, 0.14) : darken(Lr.col, 0.12), 0.45);
    g.beginPath();
    g.ellipse(x2, y2, rng.range(4, 12) * s * (1 + idx * 0.3), rng.range(2, 6) * s * (1 + idx * 0.3), 0, 0, TAU);
    g.fill();
  }
}

function drawTemple(g, env, st, rng) {
  const { s } = env;
  const T = st.temple;
  const hazeK = 0.22;
  const stone = mix('#a39c80', HAZE, hazeK), stoneD = mix('#6a6650', HAZE, hazeK), stoneL = mix('#d8d0b0', HAZE, hazeK);
  const n = 5;
  const th = (T.h * 0.78) / n;
  for (let i = 0; i < n; i++) {
    const w = T.w * (1 - i * 0.15);
    const y1 = T.y - i * th, y0 = y1 - th;
    g.fillStyle = linear(g, T.x - w / 2, 0, T.x + w / 2, 0, [[0, stoneD], [0.4, stone], [1, mix(stone, stoneD, 0.3)]]);
    g.fillRect(T.x - w / 2, y0, w, th);
    g.fillStyle = css(stoneL);
    g.fillRect(T.x - w / 2, y0, w, 2.5 * s);
    // block joints
    g.strokeStyle = css(stoneD, 0.6);
    g.lineWidth = Math.max(0.5, 0.8 * s);
    for (let r = 1; r < 3; r++) {
      g.beginPath();
      g.moveTo(T.x - w / 2, y0 + (th * r) / 3);
      g.lineTo(T.x + w / 2, y0 + (th * r) / 3);
      g.stroke();
    }
    for (let bx = T.x - w / 2 + rng.range(8, 20) * s; bx < T.x + w / 2; bx += rng.range(14, 26) * s) {
      g.beginPath();
      const r = rng.int(0, 2);
      g.moveTo(bx, y0 + (th * r) / 3);
      g.lineTo(bx, y0 + (th * (r + 1)) / 3);
      g.stroke();
    }
  }
  // central stairway
  const sw = T.w * 0.17, top = T.y - n * th;
  g.fillStyle = css(mix(stone, stoneL, 0.3));
  g.beginPath();
  g.moveTo(T.x - sw * 0.7, T.y);
  g.lineTo(T.x + sw * 0.7, T.y);
  g.lineTo(T.x + sw * 0.45, top);
  g.lineTo(T.x - sw * 0.45, top);
  g.closePath();
  g.fill();
  g.strokeStyle = css(stoneD, 0.7);
  g.lineWidth = Math.max(0.5, 1 * s);
  const steps = 18;
  for (let k = 1; k < steps; k++) {
    const y = T.y - (T.y - top) * (k / steps), hw = sw * (0.7 - 0.25 * (k / steps));
    g.beginPath();
    g.moveTo(T.x - hw, y);
    g.lineTo(T.x + hw, y);
    g.stroke();
  }
  // shrine with roof comb
  const shW = T.w * 0.3, shH = T.h * 0.17;
  g.fillStyle = css(stone);
  g.fillRect(T.x - shW / 2, top - shH, shW, shH);
  g.fillStyle = css(mix('#1e2018', HAZE, 0.25));
  g.beginPath();
  g.moveTo(T.x - shW * 0.14, top);
  g.lineTo(T.x - shW * 0.14, top - shH * 0.55);
  g.lineTo(T.x, top - shH * 0.75);
  g.lineTo(T.x + shW * 0.14, top - shH * 0.55);
  g.lineTo(T.x + shW * 0.14, top);
  g.closePath();
  g.fill();
  g.fillStyle = css(stoneD);
  g.fillRect(T.x - shW * 0.32, top - shH - T.h * 0.12, shW * 0.64, T.h * 0.12);
  g.fillStyle = css(mix('#2a2a20', HAZE, 0.4));
  for (let k = 0; k < 4; k++) g.fillRect(T.x - shW * 0.26 + k * shW * 0.15, top - shH - T.h * 0.1, shW * 0.07, T.h * 0.06);
  // overgrowth: foliage on the corners, trees on top, hanging vines
  const col = { dark: mix('#24402a', HAZE, 0.3), mid: mix('#4a7a40', HAZE, 0.3), light: mix('#9ac070', HAZE, 0.3) };
  for (let i = 0; i < 10; i++) {
    const tier = rng.int(0, n - 1), w = T.w * (1 - tier * 0.15), sd = rng.sign();
    drawFoliage(g, T.x + sd * w * rng.range(0.32, 0.5), T.y - tier * th - th * 0.9, rng.range(14, 34) * s, rng.range(8, 18) * s, rng, col, { leaf: 3 * s, max: 200 });
  }
  drawFoliage(g, T.x + shW * 0.7, top - shH * 0.6, 44 * s, 34 * s, rng, col, { leaf: 3.5 * s, max: 300 });
  g.strokeStyle = css(mix('#3a6030', HAZE, 0.3), 0.9);
  g.lineWidth = Math.max(0.6, 1.4 * s);
  for (let i = 0; i < 14; i++) {
    const tier = rng.int(0, n - 1), w = T.w * (1 - tier * 0.15);
    const vx = T.x + rng.range(-0.5, 0.5) * w, vy = T.y - tier * th - th;
    if (Math.abs(vx - T.x) < sw * 0.6) continue;
    g.beginPath();
    g.moveTo(vx, vy);
    g.quadraticCurveTo(vx + rng.range(-6, 6) * s, vy + th * 0.8, vx + rng.range(-4, 4) * s, vy + th * rng.range(0.8, 2));
    g.stroke();
  }
  // brazier bowls on the stairs
  for (const k of [-1, 1]) {
    const bx = T.x + k * T.w * 0.13, by = T.y - T.h * 0.2;
    g.fillStyle = css(stoneD);
    g.fillRect(bx - 5 * s, by, 10 * s, 10 * s);
    g.beginPath();
    g.ellipse(bx, by, 8 * s, 3 * s, 0, 0, Math.PI);
    g.fill();
  }
}

function drawCliff(g, env, st, rng) {
  const { W, s } = env;
  const { hz } = st;
  const F = st.fall;
  const x0 = F.x - Math.min(190 * s, env.W * 0.16);
  // jagged rock outline
  const top = [];
  for (let x = x0; x <= W + 40 * s; x += 18 * s) {
    const near = Math.abs(x - F.x) < F.w0 * 0.8;
    top.push([x, (near ? F.top : F.top - rng.range(-10, 40) * s - Math.max(0, x - F.x) * 0.06) + Math.max(0, x0 + 80 * s - x) * 0.9]);
  }
  g.beginPath();
  g.moveTo(x0 - 60 * s, hz + 40 * s);
  for (const p of top) g.lineTo(p[0], p[1]);
  g.lineTo(W + 40 * s, hz + 40 * s);
  g.closePath();
  const cg = linear(g, x0, 0, W, 0, [[0, mix('#4e5a48', HAZE, 0.3)], [0.3, mix('#6a7058', HAZE, 0.2)], [0.6, mix('#46503e', HAZE, 0.15)], [1, '#323c30']]);
  g.fillStyle = cg;
  g.fill();
  // strata & cracks
  g.save();
  g.clip();
  // vertical rock columns with lit left faces
  for (let x = x0 - 40 * s; x < W + 40 * s; x += rng.range(22, 46) * s) {
    const cw = rng.range(16, 40) * s;
    g.fillStyle = linear(g, x, 0, x + cw, 0, [[0, '#c8c8a8', 0.18], [0.3, '#000000', 0], [1, '#000000', 0.22]]);
    g.fillRect(x, F.top - 60 * s, cw, hz - F.top + 120 * s);
    // ledges
    for (let k = 0; k < 4; k++) {
      const ly = rng.range(F.top, hz);
      g.fillStyle = css('#d0d0b0', 0.2);
      g.fillRect(x, ly, cw, 2 * s);
      g.fillStyle = css('#101810', 0.3);
      g.fillRect(x, ly + 2 * s, cw, 4 * s);
    }
  }
  for (let i = 0; i < 60; i++) {
    const x = rng.range(x0, W), y = rng.range(F.top - 40 * s, hz + 30 * s);
    g.strokeStyle = css(rng() < 0.5 ? '#2a3028' : '#a8a890', rng.range(0.15, 0.35));
    g.lineWidth = rng.range(1, 3) * s;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + rng.range(-10, 10) * s, y + rng.range(20, 70) * s);
    g.stroke();
  }
  // wet dark streak behind the falls
  g.fillStyle = linear(g, F.x - F.w1, 0, F.x + F.w1, 0, [[0, '#1a2420', 0], [0.5, '#1a2420', 0.55], [1, '#1a2420', 0]]);
  g.fillRect(F.x - F.w1 * 1.2, F.top - 10 * s, F.w1 * 2.4, hz - F.top + 40 * s);
  // moss & ferns on ledges
  for (let i = 0; i < 120; i++) {
    const x = rng.range(x0, W), y = rng.range(F.top, hz + 20 * s);
    if (Math.abs(x - F.x) < F.w1 * 0.7) continue;
    g.fillStyle = css(rng.pick(['#3a6a2a', '#5a8a3a', '#2a4a22', '#7aa04a']), 0.85);
    g.beginPath();
    g.ellipse(x, y, rng.range(6, 22) * s, rng.range(2, 6) * s, 0, 0, TAU);
    g.fill();
  }
  for (let i = 0; i < 12; i++) {
    const x = rng.range(x0, W), y = rng.range(F.top + 30 * s, hz);
    if (Math.abs(x - F.x) < F.w1 * 1.2) continue;
    drawFoliage(g, x, y, rng.range(14, 30) * s, rng.range(7, 14) * s, rng, { dark: '#1e3a24', mid: '#3e6a38', light: '#8ab860' }, { leaf: 3 * s, max: 120 });
  }
  g.restore();
  // jungle crowning the cliff
  const col = { dark: '#1e3a24', mid: '#3e6a38', light: '#8ab860' };
  for (const p of top) {
    if (Math.abs(p[0] - F.x) < F.w0 * 0.7) continue;
    if (rng() < 0.55) drawFoliage(g, p[0], p[1] - 6 * s, rng.range(20, 44) * s, rng.range(12, 24) * s, rng, col, { leaf: 3.5 * s, max: 220 });
  }
  // hanging plants on the cliff face
  g.strokeStyle = css('#3a6a30');
  g.lineWidth = 1.5 * s;
  for (let i = 0; i < 16; i++) {
    const p = rng.pick(top);
    if (Math.abs(p[0] - F.x) < F.w1) continue;
    const l = rng.range(30, 120) * s;
    g.beginPath();
    g.moveTo(p[0], p[1]);
    g.quadraticCurveTo(p[0] + rng.range(-8, 8) * s, p[1] + l * 0.5, p[0] + rng.range(-4, 4) * s, p[1] + l);
    g.stroke();
  }
  // static body of the falling water (animated streaks go on top)
  g.fillStyle = linear(g, 0, F.top, 0, F.bot, [[0, '#d8f4f0'], [0.5, '#a8dcdc'], [1, '#e8fffa']]);
  g.beginPath();
  g.moveTo(F.x - F.w0 / 2, F.top);
  g.quadraticCurveTo(F.x - F.w0 / 2 - 4 * s, F.top - 6 * s, F.x, F.top - 5 * s);
  g.quadraticCurveTo(F.x + F.w0 / 2 + 4 * s, F.top - 6 * s, F.x + F.w0 / 2, F.top);
  g.lineTo(F.x + F.w1 / 2, F.bot);
  g.lineTo(F.x - F.w1 / 2, F.bot);
  g.closePath();
  g.fill();
}

function courtHalf(env, st, y) {
  const { W, H, s } = env;
  const p = Math.max(0, (y - st.hz) / (H - st.hz));
  return Math.min(W * 0.5, 980 * s) * (0.2 + 0.36 * p) * (st.portrait ? 1.35 : 1);
}

/** Irregular, worn flagstones in perspective, in rows of running bond. */
function drawCourt(g, env, st, rng) {
  const { W, H, s, cx } = env;
  const { hz } = st;
  const y0 = hz + 10 * s;
  const ey = hz - 150 * s;
  const Zf = 10, f = (y0 - ey) * Zf;
  const proj = (X, Z) => [cx + (f * X) / Z, ey + f / Z];
  const Zn = f / (H + 20 * s - ey);
  const hwAt = (y) => courtHalf(env, st, y);
  const clip = new Path2D();
  const hw0 = hwAt(y0), hw1 = hwAt(H + 20 * s);
  clip.moveTo(cx - hw0, y0);
  clip.lineTo(cx + hw0, y0);
  clip.lineTo(cx + hw1, H + 20 * s);
  clip.lineTo(cx - hw1, H + 20 * s);
  clip.closePath();
  // earthy bed with moss shows in the joints and where stones are missing
  g.fillStyle = linear(g, 0, y0, 0, H, [[0, '#4a5a3a'], [1, '#26341e']]);
  g.fill(clip);
  g.save();
  g.clip(clip);
  const tile = (46 * s) / (y0 - ey) * Zf / Zf; // world units per stone (≈ 46px at the far edge)
  const tw = (46 * s * Zf) / f;
  const joint = tw * 0.05;
  let Z = Zf;
  let row = 0;
  while (Z > Zn) {
    const dz = tw * rng.range(0.75, 1.25);
    const Z1 = Math.max(Zn * 0.9, Z - dz);
    const yMid = proj(0, (Z + Z1) / 2)[1];
    const Xmax = (hwAt(yMid) / (f / ((Z + Z1) / 2))) + tw * 2;
    let X = -Xmax - rng() * tw;
    while (X < Xmax) {
      const w = tw * rng.range(0.7, 1.7);
      const v = rng();
      if (v > 0.015) {
        const a = proj(X + joint, Z - joint), b = proj(X + w - joint, Z - joint);
        const c = proj(X + w - joint, Z1 + joint), d = proj(X + joint, Z1 + joint);
        // tiny tilt jitter makes stones look settled
        const j = (k) => k * rng.range(-0.5, 0.5) * s * (1 + (c[1] - y0) / (H - y0) * 2);
        const q = [[a[0] + j(1), a[1] + j(1)], [b[0] + j(1), b[1] + j(1)], [c[0] + j(1), c[1] + j(1)], [d[0] + j(1), d[1] + j(1)]];
        const p = (q[3][1] - y0) / (H - y0);
        const base = mix(mix('#9a9880', '#76765e', rng()), '#6a7a52', v < 0.3 ? 0.35 : 0);
        g.fillStyle = linear(g, 0, q[0][1], 0, q[3][1], [[0, lighten(base, 0.08)], [1, darken(base, 0.12)]]);
        fillQuad(g, q);
        // lit far edge, shadowed near edge (stones are slightly raised)
        g.strokeStyle = css('#e8e4c8', 0.35);
        g.lineWidth = Math.max(0.5, (0.6 + p * 1.6) * s);
        g.beginPath();
        g.moveTo(q[0][0], q[0][1]);
        g.lineTo(q[1][0], q[1][1]);
        g.stroke();
        g.strokeStyle = css('#1e2418', 0.5);
        g.beginPath();
        g.moveTo(q[3][0], q[3][1]);
        g.lineTo(q[2][0], q[2][1]);
        g.stroke();
        // speckle / pitting
        const mx = (q[0][0] + q[2][0]) / 2, my = (q[0][1] + q[2][1]) / 2;
        const sw = Math.abs(q[1][0] - q[0][0]), sh = Math.abs(q[3][1] - q[0][1]);
        for (let k = 0; k < 3; k++) {
          g.fillStyle = css(rng() < 0.5 ? '#4a4a3a' : '#c8c4a8', 0.25);
          g.beginPath();
          g.ellipse(mx + rng.range(-0.4, 0.4) * sw, my + rng.range(-0.3, 0.3) * sh, sw * 0.06, sh * 0.06, 0, 0, TAU);
          g.fill();
        }
        if (v < 0.22) {
          g.strokeStyle = css('#2a2a20', 0.55);
          g.lineWidth = Math.max(0.5, (0.5 + p) * s);
          g.beginPath();
          g.moveTo(q[0][0] + (q[1][0] - q[0][0]) * rng.range(0.2, 0.8), q[0][1]);
          g.lineTo(mx + rng.range(-0.2, 0.2) * sw, my);
          g.lineTo(q[3][0] + (q[2][0] - q[3][0]) * rng.range(0.2, 0.8), q[3][1]);
          g.stroke();
        }
        if (v > 0.55) {
          // moss creeping from the near edge
          g.fillStyle = css(rng.pick(['#4a7a2a', '#6a9a3a', '#3a5a22']), 0.6);
          g.beginPath();
          g.ellipse(q[3][0] + (q[2][0] - q[3][0]) * rng(), q[3][1] - sh * 0.1, sw * rng.range(0.15, 0.4), sh * rng.range(0.15, 0.3), 0, 0, TAU);
          g.fill();
        }
      }
      X += w;
    }
    Z = Z1;
    row++;
  }
  void tile; void row;
  // carved sun disc in the court centre (mostly hidden by the board)
  const dy = hz + (H - hz) * 0.42, ry = (H - hz) * 0.1;
  g.strokeStyle = css('#3a3a2a', 0.45);
  g.lineWidth = 3 * s;
  for (const k of [1, 0.8]) {
    g.beginPath();
    g.ellipse(cx, dy, ry * 4 * k, ry * k, 0, 0, TAU);
    g.stroke();
  }
  // vignette at the sides of the court, light pool in the middle
  g.fillStyle = linear(g, cx - hw1, 0, cx + hw1, 0, [[0, '#0e1a0a', 0.7], [0.22, '#0e1a0a', 0], [0.78, '#0e1a0a', 0], [1, '#0e1a0a', 0.7]]);
  g.fillRect(0, y0, W, H);
  g.restore();
  // grass & roots creeping over the court edges
  g.lineCap = 'round';
  for (let i = 0; i < 420; i++) {
    const sd = rng.sign();
    const y = y0 + (H - y0) * Math.pow(rng(), 0.8);
    const p = (y - y0) / (H - y0);
    const x = cx + sd * hwAt(y) + rng.range(-26, 8) * s * sd * (0.3 + p);
    const l = (4 + 26 * p) * s * rng.range(0.5, 1.2);
    g.strokeStyle = css(mix('#2a5a22', '#8ab84a', rng()));
    g.lineWidth = Math.max(0.6, (0.8 + p) * s);
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x - sd * l * 0.2, y - l * 0.6, x - sd * l * 0.5, y - l);
    g.stroke();
  }
}

/** Heart-shaped elephant-ear leaf on a stalk, tip pointing along ang. */
function elephantEar(g, x, y, L, ang, col) {
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  g.strokeStyle = css(col.stem);
  g.lineWidth = L * 0.035;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-L * 0.5, 0);
  g.lineTo(0, 0);
  g.stroke();
  g.fillStyle = linear(g, 0, -L * 0.4, 0, L * 0.4, [[0, col.light], [0.5, col.mid], [1, col.dark]]);
  g.beginPath();
  g.moveTo(0, 0);
  g.bezierCurveTo(-L * 0.15, -L * 0.45, L * 0.55, -L * 0.42, L, 0);
  g.bezierCurveTo(L * 0.55, L * 0.42, -L * 0.15, L * 0.45, 0, 0);
  g.fill();
  g.strokeStyle = css(col.vein, 0.6);
  g.lineWidth = Math.max(0.5, L * 0.012);
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(L * 0.95, 0);
  for (let k = 1; k < 6; k++) {
    const u = k / 6;
    for (const sd of [-1, 1]) {
      g.moveTo(L * u * 0.85, 0);
      g.quadraticCurveTo(L * (u * 0.85 + 0.08), sd * L * 0.12 * (1 - u * 0.5), L * (u * 0.85 + 0.15), sd * L * 0.26 * Math.sin(Math.PI * Math.min(1, u + 0.15)));
    }
  }
  g.stroke();
  g.restore();
}

/** A dense wall of jungle undergrowth on one side. */
function jungleWall(g, env, st, rng, sd) {
  const { W, H, s, cx } = env;
  const { hz } = st;
  const cols = [
    { dark: '#183a20', mid: '#2e5e30', light: '#6a9a48' },
    { dark: '#1e3a1a', mid: '#3e6a2a', light: '#8ab050' },
    { dark: '#12301c', mid: '#24503a', light: '#5a8a5a' },
  ];
  const ec = { dark: '#1a4a22', mid: '#3a7a32', light: '#7ab04a', stem: '#2a5a22', vein: '#a8d070' };
  for (let i = 0; i < 80; i++) {
    const y = hz - 30 * s + rng() * (H - hz) * 0.62;
    const p = Math.max(0, (y - hz) / (H - hz));
    const edge = courtHalf(env, st, Math.max(y, hz + 10 * s));
    const x = cx + sd * (edge + 20 * s + Math.pow(rng(), 1.5) * W * 0.5);
    if (sd < 0 && Math.abs(x - st.temple.x) < st.temple.w * 0.32 && y < hz + 24 * s) continue;
    if (sd > 0 && Math.hypot((x - st.pool.x) / (st.pool.rx * 1.2), (y - st.pool.y) / (st.pool.ry * 2.2)) < 1) continue;
    const r = (30 + 70 * p) * s * rng.range(0.7, 1.3);
    if (rng() < 0.3) {
      const n = rng.int(3, 5);
      for (let k = 0; k < n; k++) elephantEar(g, x, y, r * rng.range(1, 1.5), -Math.PI / 2 + sd * rng.range(-0.3, 1.2), ec);
    } else {
      drawFoliage(g, x, y - r * 0.4, r, r * 0.6, rng, rng.pick(cols), { leaf: Math.max(2, (3 + 4 * p) * s), max: 500 });
    }
  }
}

function rock(g, x, y, r, rng) {
  g.fillStyle = linear(g, x, y - r, x, y + r * 0.5, [[0, '#8a8a78'], [0.6, '#5a5a4a'], [1, '#2e3028']]);
  g.beginPath();
  g.ellipse(x, y - r * 0.3, r, r * 0.6, rng.range(-0.2, 0.2), 0, TAU);
  g.fill();
  g.fillStyle = css('#4a7a2a', 0.8);
  g.beginPath();
  g.ellipse(x - r * 0.1, y - r * 0.7, r * 0.6, r * 0.2, 0, 0, TAU);
  g.fill();
}

function jungleTree(g, env, tr, rng) {
  const { H, s } = env;
  const { x, by, w } = tr;
  const bark = '#4a3a2a', barkL = '#7a6a4a', barkD = '#2a2018';
  // trunk up and out of frame
  g.fillStyle = linear(g, x - w / 2, 0, x + w / 2, 0, [[0, barkD], [0.4, bark], [0.75, barkL], [1, barkD]]);
  g.beginPath();
  g.moveTo(x - w * 0.45, -10);
  g.lineTo(x + w * 0.45, -10);
  g.lineTo(x + w * 0.5, by - w);
  g.lineTo(x - w * 0.5, by - w);
  g.closePath();
  g.fill();
  // buttress roots
  for (const sd of [-1, 1, -0.5, 0.6]) {
    g.fillStyle = css(Math.abs(sd) < 1 ? bark : barkD);
    g.beginPath();
    g.moveTo(x + sd * w * 0.1, by - w * 3);
    g.quadraticCurveTo(x + sd * w * 0.5, by - w * 0.5, x + sd * w * rng.range(1.4, 2), by + rng.range(-2, 6) * s);
    g.lineTo(x + sd * w * 0.2, by + 4 * s);
    g.closePath();
    g.fill();
  }
  // bark texture: vertical fissures
  g.strokeStyle = css(barkD, 0.5);
  g.lineWidth = Math.max(0.5, 1 * s);
  for (let i = 0; i < 10; i++) {
    const u = rng.range(-0.4, 0.4);
    g.beginPath();
    g.moveTo(x + u * w, rng.range(0, by));
    g.lineTo(x + u * w + rng.range(-2, 2) * s, rng.range(0, by));
    g.stroke();
  }
  // liana spiralling up the trunk
  g.strokeStyle = css('#4a5a2a');
  g.lineWidth = 2.5 * s;
  g.beginPath();
  for (let y = by; y > 0; y -= 6 * s) {
    const xx = x + Math.sin(y / (40 * s)) * w * 0.5;
    if (y === by) g.moveTo(xx, y); else g.lineTo(xx, y);
  }
  g.stroke();
  // epiphytes: a few leaf clumps on the trunk
  for (let i = 0; i < 3; i++) {
    const y = rng.range(0.15, 0.7) * H;
    drawFoliage(g, x + rng.range(-0.5, 0.5) * w, y, rng.range(12, 24) * s, rng.range(6, 12) * s, rng, { dark: '#1e3a22', mid: '#3e6a38', light: '#8ab860' }, { leaf: 3 * s, max: 120 });
  }
}

// ---------------------------------------------------------------------------
// Waterfall (animated, mid layer)
// ---------------------------------------------------------------------------

function drawWaterfall(g, env, st) {
  const { s, t } = env;
  const F = st.fall;
  const h = F.bot - F.top;
  g.save();
  g.beginPath();
  g.moveTo(F.x - F.w0 / 2, F.top - 4 * s);
  g.lineTo(F.x + F.w0 / 2, F.top - 4 * s);
  g.lineTo(F.x + F.w1 / 2, F.bot);
  g.lineTo(F.x - F.w1 / 2, F.bot);
  g.closePath();
  g.clip();
  g.lineCap = 'round';
  for (const k of st.streaks) {
    const v = (k.ph + t * 0.45 * k.sp) % 1;
    const y = F.top + v * v * h * 1.1 - k.len * h * 0.5;
    const ww = F.w0 + (F.w1 - F.w0) * v;
    const x = F.x + (k.u - 0.5) * ww;
    g.strokeStyle = css(env.night ? '#c0d0ff' : '#ffffff', k.a);
    g.lineWidth = (1.2 + v * 2.5) * s;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x, y + k.len * h * (0.5 + v));
    g.stroke();
  }
  // shading at the edges for volume
  g.fillStyle = linear(g, F.x - F.w1 / 2, 0, F.x + F.w1 / 2, 0, [[0, '#1a3a3a', 0.35], [0.3, '#1a3a3a', 0], [0.7, '#1a3a3a', 0], [1, '#1a3a3a', 0.4]]);
  g.fillRect(F.x - F.w1, F.top - 10 * s, F.w1 * 2, h + 20 * s);
  g.restore();
  // lip highlight at the top
  g.strokeStyle = css(env.night ? '#d0dcff' : '#ffffff', 0.8);
  g.lineWidth = 2 * s;
  g.beginPath();
  g.moveTo(F.x - F.w0 / 2, F.top - 1 * s);
  g.quadraticCurveTo(F.x, F.top - 6 * s, F.x + F.w0 / 2, F.top - 1 * s);
  g.stroke();
  // pool ripples
  const P = st.pool;
  for (const r of st.ripples) {
    const k = r.life / r.max;
    g.strokeStyle = css(env.night ? '#b0c8ff' : '#f0fffa', 0.45 * (1 - k));
    g.lineWidth = 1.2 * s;
    g.beginPath();
    g.ellipse(P.x + r.dx * F.w1 * 0.5, F.bot + 4 * s, F.w1 * 0.4 + k * P.rx * 0.8, (3 + k * P.ry * 0.7), 0, 0, TAU);
    g.stroke();
  }
  // foam and spray
  for (let i = 0; i < 7; i++) {
    const fx = F.x + Math.sin(t * 3 + i * 1.7) * F.w1 * 0.4;
    glowEllipse(g, fx, F.bot + 2 * s, (16 + 6 * Math.sin(t * 5 + i)) * s, 7 * s, env.night ? '#8090b0' : '#ffffff', 0.35);
  }
  for (const p of st.spray) {
    const a = Math.sin((p.life / p.max) * Math.PI) * 0.22;
    g.fillStyle = radial(g, p.x, p.y, 0, p.r, [[0, env.night ? '#a0b0d0' : '#ffffff', a], [1, '#ffffff', 0]]);
    g.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
  }
  // rainbow in the spray (day only)
  if (!env.night && env.quality > 0) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    const rcols = ['#ff4040', '#ffa040', '#ffff60', '#60ff60', '#4080ff', '#a060ff'];
    const ra = 0.05 + 0.02 * Math.sin(t * 0.5);
    rcols.forEach((c, i) => {
      g.strokeStyle = css(c, ra);
      g.lineWidth = 2.2 * s;
      g.beginPath();
      g.arc(F.x + F.w1 * 0.2, F.bot + 30 * s, (70 - i * 2.4) * s, Math.PI * 1.15, Math.PI * 1.75);
      g.stroke();
    });
    g.restore();
  }
}

// ---------------------------------------------------------------------------
// Foliage
// ---------------------------------------------------------------------------

/** Split monstera leaf from (x,y), petiole pointing at angle ang (0 = right). */
function drawMonstera(g, x, y, L, ang, rng, env, shade) {
  const nc = (c) => env.nc(mix(c, '#0a1a0a', shade));
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  // petiole
  g.strokeStyle = css(nc('#3a6a2a'));
  g.lineWidth = L * 0.03;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(L * 0.2, -L * 0.04, L * 0.38, 0);
  g.stroke();
  g.translate(L * 0.38, 0);
  const len = L * 0.75;
  const wid = (u) => {
    const t = (u + 0.18) / 1.18;
    return len * 0.5 * Math.pow(Math.max(0, Math.sin(Math.PI * t)), 0.7) * (1 - 0.15 * t);
  };
  const dark = nc('#1e4a22'), mid = nc('#2f7a32'), light = nc('#6ab84a');
  const segs = 7;
  for (const sd of [-1, 1]) {
    for (let k = 0; k < segs; k++) {
      const u0 = -0.18 + (1.18 * k) / segs, u1 = -0.18 + (1.18 * (k + 1)) / segs;
      const gap = 0.022;
      const mid0 = [Math.max(0, u0) * len, 0], mid1 = [Math.max(0, u1) * len, 0];
      const edge = (u) => [u * len + wid(u) * 0.45, sd * wid(u)];
      const e0 = edge(u0 + gap), e1 = edge(u1 - gap);
      const em = edge((u0 + u1) / 2);
      const lit = sd < 0 ? 0.7 : 0.35;
      g.fillStyle = linear(g, 0, 0, em[0] * 0.3, em[1], [[0, mix(mid, light, lit * 0.6)], [1, mix(dark, mid, lit)]]);
      g.beginPath();
      g.moveTo(mid0[0], mid0[1]);
      g.lineTo(e0[0], e0[1]);
      g.quadraticCurveTo(em[0] + sd * 0 + wid((u0 + u1) / 2) * 0.05, em[1] * 1.04, e1[0], e1[1]);
      g.lineTo(mid1[0], mid1[1]);
      g.closePath();
      g.fill();
      // vein
      g.strokeStyle = css(lighten(mid, 0.3), 0.5);
      g.lineWidth = Math.max(0.5, L * 0.004);
      g.beginPath();
      g.moveTo((mid0[0] + mid1[0]) / 2, 0);
      g.lineTo(em[0] - (em[0] - (mid0[0] + mid1[0]) / 2) * 0.1, em[1] * 0.92);
      g.stroke();
    }
  }
  // fenestration holes along the midrib: drawn as dark shadowed ovals
  for (let k = 1; k < segs - 1; k++) {
    if (rng() < 0.4) continue;
    const u = -0.18 + (1.18 * (k + 0.5)) / segs;
    if (u < 0.1) continue;
    for (const sd of [-1, 1]) {
      g.fillStyle = css(nc('#0e2410'), 0.85);
      g.beginPath();
      g.ellipse(u * len + wid(u) * 0.12, sd * wid(u) * 0.32, len * 0.025, len * 0.012, sd * 0.6, 0, TAU);
      g.fill();
    }
  }
  // midrib
  g.strokeStyle = css(lighten(mid, 0.35));
  g.lineWidth = Math.max(0.8, L * 0.012);
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(len * 1.02, 0);
  g.stroke();
  // glossy sheen
  g.fillStyle = css('#ffffff', 0.08);
  g.beginPath();
  g.ellipse(len * 0.45, -len * 0.12, len * 0.3, len * 0.08, -0.1, 0, TAU);
  g.fill();
  g.restore();
}

/** Tattered banana leaf from (x,y) heading at ang, drooping under its weight. */
function drawBanana(g, x, y, L, ang, rng, env, droop) {
  const nc = (c) => env.nc(c);
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const ex = x + ca * L, ey = y + sa * L + L * droop * 0.6;
  const cxp = x + ca * L * 0.5, cyp = y + sa * L * 0.5 - L * droop * 0.1;
  const n = Math.max(20, Math.round(L / (3 * (env.s || 1))));
  const pt = (t) => {
    const it = 1 - t;
    return [it * it * x + 2 * it * t * cxp + t * t * ex, it * it * y + 2 * it * t * cyp + t * t * ey];
  };
  const tan = (t) => {
    const it = 1 - t;
    const tx = 2 * it * (cxp - x) + 2 * t * (ex - cxp), ty = 2 * it * (cyp - y) + 2 * t * (ey - cyp);
    const l = Math.hypot(tx, ty) || 1;
    return [tx / l, ty / l];
  };
  const W = L * 0.2;
  const light = nc('#9ccc4a'), mid = nc('#5a9a34'), dark = nc('#2e5a22'), dry = nc('#a08a3a');
  const t0 = 0.12; // bare petiole
  for (const sd of [-1, 1]) {
    let skip = 0;
    for (let k = 0; k < n; k++) {
      const u0 = t0 + ((1 - t0) * k) / n, u1 = t0 + ((1 - t0) * (k + 1)) / n;
      if (skip > 0) { skip--; continue; }
      if (rng() < 0.05) { skip = 1; continue; } // a tear
      const w0 = W * Math.pow(Math.sin(Math.PI * Math.min(1, (u0 - t0) / (1 - t0) * 0.95 + 0.05)), 0.5);
      const w1 = W * Math.pow(Math.sin(Math.PI * Math.min(1, (u1 - t0) / (1 - t0) * 0.95 + 0.05)), 0.5);
      const p0 = pt(u0), p1 = pt(u1), d0 = tan(u0), d1 = tan(u1);
      const n0 = [-d0[1] * sd, d0[0] * sd], n1 = [-d1[1] * sd, d1[0] * sd];
      // veins slant towards the tip; the far half (sd>0) hangs down & is darker
      const e0 = [p0[0] + n0[0] * w0 + d0[0] * w0 * 0.35, p0[1] + n0[1] * w0 + d0[1] * w0 * 0.35 + (sd > 0 ? w0 * 0.25 : 0)];
      const e1 = [p1[0] + n1[0] * w1 + d1[0] * w1 * 0.35, p1[1] + n1[1] * w1 + d1[1] * w1 * 0.35 + (sd > 0 ? w1 * 0.25 : 0)];
      const v = rng();
      let c = sd < 0 ? mix(mid, light, 0.3 + v * 0.5) : mix(dark, mid, 0.3 + v * 0.5);
      g.fillStyle = css(c);
      g.beginPath();
      g.moveTo(p0[0], p0[1]);
      g.lineTo(e0[0], e0[1]);
      g.lineTo(e1[0], e1[1]);
      g.lineTo(p1[0], p1[1]);
      g.closePath();
      g.fill();
      // dry brown edge
      if (rng() < 0.3) {
        c = dry;
        g.fillStyle = css(c, 0.8);
        g.beginPath();
        g.moveTo(e0[0], e0[1]);
        g.lineTo(e1[0], e1[1]);
        g.lineTo(e1[0] - n1[0] * w1 * 0.12, e1[1] - n1[1] * w1 * 0.12);
        g.lineTo(e0[0] - n0[0] * w0 * 0.12, e0[1] - n0[1] * w0 * 0.12);
        g.closePath();
        g.fill();
      }
    }
  }
  g.strokeStyle = css(nc('#d8e89a'));
  g.lineWidth = Math.max(1, L * 0.014);
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x, y);
  g.quadraticCurveTo(cxp, cyp, ex, ey);
  g.stroke();
}

function drawHeliconia(g, x, y, h, rng, s) {
  g.strokeStyle = css('#3a6a2a');
  g.lineWidth = 3 * s;
  g.beginPath();
  g.moveTo(x, y);
  g.quadraticCurveTo(x + h * 0.1, y - h * 0.5, x + h * 0.05, y - h);
  g.stroke();
  // zig-zag of red bracts with yellow lips
  const n = 7;
  for (let k = 0; k < n; k++) {
    const t = k / n;
    const bx = x + h * 0.05 + (k % 2 ? 1 : -1) * 4 * s, by = y - h + t * h * 0.55;
    const sz = (16 - k * 1.3) * s;
    const sd = k % 2 ? 1 : -1;
    g.fillStyle = linear(g, bx, by, bx + sd * sz, by, [[0, '#a01a1a'], [0.7, '#e8402a'], [1, '#ffd040']]);
    g.beginPath();
    g.moveTo(bx, by - sz * 0.2);
    g.quadraticCurveTo(bx + sd * sz * 0.8, by - sz * 0.5, bx + sd * sz * 1.2, by - sz * 0.6);
    g.quadraticCurveTo(bx + sd * sz * 0.7, by + sz * 0.2, bx, by + sz * 0.3);
    g.closePath();
    g.fill();
  }
  void rng;
}

function drawBromeliad(g, x, y, r, rng, col) {
  const n = 12;
  for (let k = 0; k < n; k++) {
    const a = -Math.PI / 2 + (k / (n - 1) - 0.5) * 2.6 + rng.range(-0.08, 0.08);
    const l = r * rng.range(0.75, 1.1);
    const ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l * 0.75;
    const t = Math.abs(k / (n - 1) - 0.5) * 2;
    g.fillStyle = css(mix(col.inner, col.outer, t));
    g.beginPath();
    g.moveTo(x - Math.sin(a) * r * 0.09, y + Math.cos(a) * r * 0.05);
    g.quadraticCurveTo((x + ex) / 2 - Math.sin(a) * r * 0.12, (y + ey) / 2 - r * 0.1, ex, ey + r * 0.15);
    g.quadraticCurveTo((x + ex) / 2 + Math.sin(a) * r * 0.12, (y + ey) / 2, x + Math.sin(a) * r * 0.09, y);
    g.closePath();
    g.fill();
  }
  g.fillStyle = css(col.flower);
  for (let k = 0; k < 6; k++) {
    g.beginPath();
    g.ellipse(x + rng.range(-0.1, 0.1) * r, y - r * (0.15 + k * 0.08), r * 0.08, r * 0.12, 0, 0, TAU);
    g.fill();
  }
}

function drawOrchid(g, x, y, r, c1, c2) {
  for (let k = 0; k < 5; k++) {
    const a = -Math.PI / 2 + (k / 5) * TAU;
    g.fillStyle = css(k === 2 || k === 3 ? c1 : lighten(c1, 0.25));
    g.beginPath();
    g.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.55, r * 0.28, a, 0, TAU);
    g.fill();
  }
  g.fillStyle = css(c2);
  g.beginPath();
  g.ellipse(x, y + r * 0.35, r * 0.32, r * 0.3, 0, 0, TAU);
  g.fill();
  g.fillStyle = css('#ffe060');
  g.beginPath();
  g.arc(x, y, r * 0.12, 0, TAU);
  g.fill();
}

// ---------------------------------------------------------------------------
// Front layer
// ---------------------------------------------------------------------------

function drawFrontJungle(g, env, st, rng) {
  const { W, H, s, cx } = env;
  st.fungi = [];
  const half = Math.min(W * 0.5, 980 * s);
  // ----- carved stela on the left
  const sx = cx - half * (st.portrait ? 0.74 : 0.74), sw = 112 * s, sh = H * 0.48, sb = H - 24 * s;
  g.fillStyle = css('#0e1a0e', 0.4);
  g.beginPath();
  g.ellipse(sx + 10 * s, sb, sw * 0.9, 12 * s, 0, 0, TAU);
  g.fill();
  g.fillStyle = linear(g, sx - sw / 2, 0, sx + sw / 2, 0, [[0, '#5a5a48'], [0.35, '#9a9880'], [0.8, '#7a7a64'], [1, '#4a4a3a']]);
  g.beginPath();
  g.moveTo(sx - sw / 2, sb);
  g.lineTo(sx - sw / 2, sb - sh + sw * 0.3);
  g.quadraticCurveTo(sx - sw / 2, sb - sh, sx - sw * 0.1, sb - sh);
  g.lineTo(sx + sw * 0.15, sb - sh + 12 * s); // broken corner
  g.lineTo(sx + sw * 0.3, sb - sh + 4 * s);
  g.lineTo(sx + sw / 2, sb - sh + 26 * s);
  g.lineTo(sx + sw / 2, sb);
  g.closePath();
  g.fill();
  // glyph blocks
  const gx0 = sx - sw * 0.38, gw = sw * 0.36;
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 2; c++) {
      const gx = gx0 + c * (gw + sw * 0.04), gy = sb - sh + 40 * s + r * (gw + 4 * s);
      if (gy + gw > sb - 10 * s) continue;
      g.fillStyle = css('#4a4a3a', 0.55);
      roundRectP(g, gx, gy, gw, gw, 6 * s);
      g.fill();
      g.fillStyle = css('#b0ae94', 0.6);
      roundRectP(g, gx + 2 * s, gy + 2 * s, gw - 5 * s, gw - 5 * s, 5 * s);
      g.fill();
      // glyph details: face / dots / bars
      g.fillStyle = css('#4a4a3a', 0.7);
      const kind = rng.int(0, 3);
      if (kind === 0) {
        g.beginPath();
        g.arc(gx + gw * 0.35, gy + gw * 0.4, gw * 0.1, 0, TAU);
        g.arc(gx + gw * 0.65, gy + gw * 0.4, gw * 0.1, 0, TAU);
        g.fill();
        g.fillRect(gx + gw * 0.3, gy + gw * 0.65, gw * 0.4, gw * 0.08);
      } else if (kind === 1) {
        for (let k = 0; k < 3; k++) g.fillRect(gx + gw * 0.2, gy + gw * (0.25 + k * 0.2), gw * 0.55, gw * 0.08);
      } else if (kind === 2) {
        for (let k = 0; k < 4; k++) {
          g.beginPath();
          g.arc(gx + gw * (0.25 + (k % 2) * 0.45), gy + gw * (0.3 + (k >> 1) * 0.4), gw * 0.08, 0, TAU);
          g.fill();
        }
      } else {
        g.beginPath();
        g.moveTo(gx + gw * 0.2, gy + gw * 0.75);
        g.quadraticCurveTo(gx + gw * 0.5, gy + gw * 0.1, gx + gw * 0.8, gy + gw * 0.75);
        g.lineWidth = gw * 0.08;
        g.strokeStyle = css('#4a4a3a', 0.7);
        g.stroke();
      }
    }
  }
  // moss on the stela
  for (let i = 0; i < 90; i++) {
    const t = Math.pow(rng(), 0.6);
    const px = sx + rng.range(-0.5, 0.5) * sw, py = sb - sh + rng() * sh * (rng() < 0.5 ? 0.2 : 1);
    g.fillStyle = css(rng.pick(['#4a7a2a', '#6a9a3a', '#3a5a22', '#8aaa4a']), 0.8);
    g.beginPath();
    g.ellipse(px, py, rng.range(3, 8) * s, rng.range(2, 4) * s, 0, 0, TAU);
    g.fill();
    void t;
  }
  st.fungi.push([sx + sw * 0.4, sb - sh * 0.3], [sx - sw * 0.45, sb - sh * 0.55], [sx + sw * 0.2, sb - 20 * s]);
  drawBromeliad(g, sx - sw * 0.15, sb - sh + 4 * s, 46 * s, rng, { inner: '#e8304a', outer: '#2e6a2a', flower: '#ffd040' });

  // ----- stone head on the right
  const hx = cx + half * (st.portrait ? 0.72 : 0.62), hy = H - 26 * s, hr = 118 * s;
  stoneHead(g, hx, hy, hr, rng, env);
  st.fungi.push([hx - hr * 0.8, hy - hr * 0.2], [hx + hr * 0.7, hy - hr * 0.5]);

  // ----- lianas hanging in loops across the top corners (static)
  g.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const x0 = rng() < 0.5 ? rng.range(-0.1, 0.35) * W : rng.range(0.65, 1.1) * W;
    const x1 = x0 + rng.range(-0.25, 0.25) * W, sag = rng.range(0.08, 0.25) * H;
    g.strokeStyle = css(rng.pick(['#3a3018', '#4a4020', '#2a3a18']));
    g.lineWidth = rng.range(2, 5) * s;
    g.beginPath();
    g.moveTo(x0, -10);
    g.quadraticCurveTo((x0 + x1) / 2, sag * 2, x1, -10);
    g.stroke();
  }
  // dark canopy masses top
  const canopy = { dark: '#0e2010', mid: '#1e3a1c', light: '#3e6a2e' };
  drawFoliage(g, -40 * s, -40 * s, Math.min(W * 0.32, 420 * s), 130 * s, rng, canopy, { leaf: 9 * s, max: 900 });
  drawFoliage(g, W + 40 * s, -50 * s, Math.min(W * 0.32, 420 * s), 140 * s, rng, canopy, { leaf: 9 * s, max: 900 });
  for (let x = -60 * s; x < W + 60 * s; x += rng.range(90, 150) * s) {
    if (Math.abs(x - st.light.x) < Math.min(W * 0.12, 200 * s)) continue;
    drawFoliage(g, x, rng.range(-70, -20) * s, rng.range(90, 150) * s, rng.range(50, 80) * s, rng, canopy, { leaf: 8 * s, max: 400 });
  }

  // ----- ground plants in the bottom corners
  // heliconia on the right, behind the banana leaves
  drawHeliconia(g, W - half * 0.22, H - 10 * s, 230 * s, rng, s);
  if (!st.portrait) drawHeliconia(g, half * 0.3, H, 200 * s, rng, s);
  // ferns
  const fern = (fx, fy, size, sd) => {
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI / 2 + sd * (i / 7 - 0.35) * 2 + rng.range(-0.1, 0.1);
      drawFrond(g, fx, fy, a, size * rng.range(0.7, 1.05), '#1e4a1e', '#7ab040', '#183a16', { droop: rng.range(0.5, 0.9), width: 0.22, lw: Math.max(0.6, size * 0.006) });
    }
  };
  fern(cx - half * 0.62, H + 10 * s, 170 * s, 1);
  fern(cx + half * 0.5, H + 16 * s, 150 * s, -1);
  // monsteras bottom-left
  drawMonstera(g, -20 * s, H + 20 * s, 330 * s, -0.75, rng, env, 0.25);
  drawMonstera(g, half * 0.1, H + 30 * s, 300 * s, -1.25, rng, env, 0.1);
  drawMonstera(g, -30 * s, H - 60 * s, 280 * s, -0.25, rng, env, 0);
  // banana leaves bottom-right
  drawBanana(g, W + 40 * s, H + 10 * s, 400 * s, -2.75, rng, env, 0.3);
  drawBanana(g, W + 20 * s, H + 50 * s, 330 * s, -2.1, rng, env, 0.2);
  // orchids along a liana on the stela side
  for (let k = 0; k < 5; k++) {
    drawOrchid(g, sx + sw * 0.55 + k * 6 * s, sb - sh * 0.55 + k * 18 * s, 9 * s, rng.pick(['#d070d0', '#f0f0ff']), '#a02080');
  }
  for (let k = 0; k < 4; k++) drawOrchid(g, hx - hr * 1.15 + k * 12 * s, hy - hr * 1.05 - (k % 2) * 8 * s, 8 * s, '#ffffff', '#e050a0');
}

function roundRectP(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function stoneHead(g, x, y, r, rng, env) {
  const { s } = env;
  g.fillStyle = css('#0e1a0e', 0.45);
  g.beginPath();
  g.ellipse(x, y + 6 * s, r * 1.2, r * 0.15, 0, 0, TAU);
  g.fill();
  // head mass
  g.fillStyle = radial(g, x - r * 0.35, y - r * 1.2, r * 0.1, r * 1.5, [[0, '#a8a890'], [0.6, '#76765e'], [1, '#3e4034']]);
  g.beginPath();
  g.moveTo(x - r * 0.95, y);
  g.bezierCurveTo(x - r * 1.05, y - r * 0.9, x - r * 0.9, y - r * 1.55, x, y - r * 1.6);
  g.bezierCurveTo(x + r * 0.9, y - r * 1.55, x + r * 1.05, y - r * 0.9, x + r * 0.95, y);
  g.closePath();
  g.fill();
  // helmet band
  g.fillStyle = css('#5a5a48', 0.8);
  g.beginPath();
  g.moveTo(x - r * 0.98, y - r * 0.95);
  g.quadraticCurveTo(x, y - r * 1.25, x + r * 0.98, y - r * 0.95);
  g.lineTo(x + r * 0.96, y - r * 0.8);
  g.quadraticCurveTo(x, y - r * 1.08, x - r * 0.96, y - r * 0.8);
  g.closePath();
  g.fill();
  const shade = '#3a3c30';
  // brow + eyes (heavy lids)
  for (const sd of [-1, 1]) {
    g.fillStyle = css(shade, 0.7);
    g.beginPath();
    g.ellipse(x + sd * r * 0.36, y - r * 0.62, r * 0.22, r * 0.08, sd * 0.1, 0, TAU);
    g.fill();
    g.fillStyle = css('#a0a088', 0.8);
    g.beginPath();
    g.ellipse(x + sd * r * 0.36, y - r * 0.67, r * 0.22, r * 0.05, sd * 0.1, Math.PI, TAU);
    g.fill();
    // ears
    g.fillStyle = css('#5e5e4c');
    g.beginPath();
    g.ellipse(x + sd * r * 0.98, y - r * 0.5, r * 0.1, r * 0.22, 0, 0, TAU);
    g.fill();
  }
  // broad nose
  g.fillStyle = css('#8a8a72');
  g.beginPath();
  g.moveTo(x, y - r * 0.62);
  g.quadraticCurveTo(x - r * 0.1, y - r * 0.4, x - r * 0.24, y - r * 0.28);
  g.quadraticCurveTo(x, y - r * 0.2, x + r * 0.24, y - r * 0.28);
  g.quadraticCurveTo(x + r * 0.1, y - r * 0.4, x, y - r * 0.62);
  g.fill();
  g.fillStyle = css(shade, 0.6);
  for (const sd of [-1, 1]) {
    g.beginPath();
    g.ellipse(x + sd * r * 0.12, y - r * 0.27, r * 0.06, r * 0.03, 0, 0, TAU);
    g.fill();
  }
  // thick lips
  g.fillStyle = css('#6a6a56');
  g.beginPath();
  g.ellipse(x, y - r * 0.12, r * 0.3, r * 0.08, 0, 0, TAU);
  g.fill();
  g.strokeStyle = css(shade, 0.8);
  g.lineWidth = 2 * s;
  g.beginPath();
  g.moveTo(x - r * 0.28, y - r * 0.12);
  g.quadraticCurveTo(x, y - r * 0.08, x + r * 0.28, y - r * 0.12);
  g.stroke();
  // moss cap & dripping moss
  for (let i = 0; i < 140; i++) {
    const a = rng.range(-Math.PI * 0.95, -Math.PI * 0.05);
    const d = rng.range(0.8, 1);
    const px = x + Math.cos(a) * r * 0.98 * d, py = y - r * 0.8 + Math.sin(a) * r * 0.8 * d;
    if (py > y - r * 0.9 && rng() < 0.7) continue;
    g.fillStyle = css(rng.pick(['#4a7a2a', '#6a9a3a', '#3a5a22', '#8ab04a']), 0.9);
    g.beginPath();
    g.ellipse(px, py, rng.range(4, 10) * s, rng.range(2, 5) * s, 0, 0, TAU);
    g.fill();
  }
  g.strokeStyle = css('#4a6a2a', 0.8);
  g.lineWidth = 1.5 * s;
  for (let i = 0; i < 10; i++) {
    const px = x + rng.range(-0.9, 0.9) * r;
    const py = y - r * 1.2 + Math.abs(px - x) / r * r * 0.4;
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(px + rng.range(-3, 3) * s, py + rng.range(10, 40) * s);
    g.stroke();
  }
  // crack
  g.strokeStyle = css('#2a2a20', 0.7);
  g.lineWidth = 1.5 * s;
  g.beginPath();
  g.moveTo(x + r * 0.5, y - r * 1.4);
  g.lineTo(x + r * 0.42, y - r * 1.1);
  g.lineTo(x + r * 0.55, y - r * 0.9);
  g.lineTo(x + r * 0.5, y - r * 0.7);
  g.stroke();
}

// ---------------------------------------------------------------------------
// Animated creatures
// ---------------------------------------------------------------------------

function drawVine(g, env, v, t, sway) {
  const { s } = env;
  const n = 18;
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const off = (Math.sin(t * v.sp + v.ph) * 18 + Math.sin(t * v.sp * 2.3 + v.ph * 2) * 5) * s * u * u * sway;
    pts.push([v.x + off, -10 * s + v.len * u]);
  }
  g.strokeStyle = css(env.nc('#3a4a1e'));
  g.lineWidth = 3 * s;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (const p of pts) g.lineTo(p[0], p[1]);
  g.stroke();
  g.strokeStyle = css(env.nc('#6a7a32'), 0.7);
  g.lineWidth = 1 * s;
  g.stroke();
  for (const l of v.leaves) {
    const u = l.d / v.len, i = Math.min(n - 1, (u * n) | 0);
    const fr = u * n - i;
    const x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * fr, y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * fr;
    const c = env.nc(mix('#2e6a2a', '#8ac04a', l.c));
    g.fillStyle = css(c);
    g.beginPath();
    g.ellipse(x + l.sd * l.sz * 0.8, y + l.sz * 0.3, l.sz, l.sz * 0.55, l.sd * 0.7, 0, TAU);
    g.fill();
  }
}

function drawMonkey(g, env, m, t, sway) {
  const { s } = env;
  const amp = 0.38 * (0.5 + 0.5 * sway);
  const th = Math.sin(t * 1.25 + m.ph) * amp;
  const u = 9 * s;
  g.save();
  g.translate(m.px, m.py);
  g.rotate(th);
  // the liana it swings on
  g.strokeStyle = css(env.nc('#4a4020'));
  g.lineWidth = 3.5 * s;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(0, m.len);
  g.stroke();
  g.translate(0, m.len);
  // counter-rotate a little so the body lags behind the swing
  g.rotate(-th * 0.35);
  const fur = env.nc('#5a3a22'), furD = env.nc('#3a2414'), face = env.nc('#e0b890');
  g.lineCap = 'round';
  // tail curled
  g.strokeStyle = css(furD);
  g.lineWidth = 0.9 * u;
  g.beginPath();
  g.moveTo(-0.3 * u, 4.2 * u);
  g.bezierCurveTo(-2.5 * u, 6 * u, -3.5 * u, 3.5 * u, -2.2 * u, 2.6 * u);
  g.quadraticCurveTo(-1.4 * u, 2.2 * u, -1.6 * u, 3.1 * u);
  g.stroke();
  // gripping arm up to the vine
  g.strokeStyle = css(fur);
  g.lineWidth = 0.9 * u;
  g.beginPath();
  g.moveTo(0.3 * u, 1.6 * u);
  g.quadraticCurveTo(0.6 * u, 0.6 * u, 0, -0.2 * u);
  g.stroke();
  g.fillStyle = css(furD);
  g.beginPath();
  g.arc(0, -0.2 * u, 0.5 * u, 0, TAU);
  g.fill();
  // legs dangling, swinging with the motion
  const kick = Math.cos(t * 1.25 + m.ph) * 0.4;
  for (const [lx, k] of [[-0.4, 1], [0.5, -1]]) {
    g.strokeStyle = css(k > 0 ? furD : fur);
    g.lineWidth = 0.9 * u;
    g.beginPath();
    g.moveTo(lx * u, 4 * u);
    g.lineTo(lx * u + (0.8 + kick * k) * u, 5.4 * u);
    g.lineTo(lx * u + (0.6 + kick) * u, 6.8 * u);
    g.stroke();
  }
  // body
  g.fillStyle = css(fur);
  g.beginPath();
  g.ellipse(0, 3 * u, 1.3 * u, 1.9 * u, 0.1, 0, TAU);
  g.fill();
  g.fillStyle = css(env.nc('#8a6040'));
  g.beginPath();
  g.ellipse(0.25 * u, 3.3 * u, 0.7 * u, 1.2 * u, 0.1, 0, TAU);
  g.fill();
  // free arm waving
  const wave = Math.sin(t * 2.5 + m.ph) * 0.5;
  g.strokeStyle = css(fur);
  g.lineWidth = 0.85 * u;
  g.beginPath();
  g.moveTo(-0.5 * u, 2.2 * u);
  g.lineTo(-1.8 * u, (3 + wave) * u);
  g.lineTo(-2.4 * u, (2 + wave * 1.5) * u);
  g.stroke();
  // head
  const hx = 0.6 * u, hy = 1.1 * u;
  g.fillStyle = css(fur);
  g.beginPath();
  g.arc(hx, hy, 1.05 * u, 0, TAU);
  g.fill();
  for (const sd of [-1, 1]) {
    g.beginPath();
    g.arc(hx + sd * 1 * u, hy, 0.38 * u, 0, TAU);
    g.fill();
  }
  g.fillStyle = css(face);
  g.beginPath();
  g.ellipse(hx + 0.15 * u, hy + 0.15 * u, 0.72 * u, 0.7 * u, 0, 0, TAU);
  g.fill();
  g.fillStyle = css('#1a1008');
  for (const sd of [-1, 1]) {
    g.beginPath();
    g.arc(hx + 0.15 * u + sd * 0.28 * u, hy - 0.05 * u, 0.13 * u, 0, TAU);
    g.fill();
  }
  g.fillStyle = css('#ffffff', 0.8);
  g.fillRect(hx + 0.15 * u - 0.26 * u, hy - 0.12 * u, 0.06 * u, 0.06 * u);
  g.strokeStyle = css('#6a3a20');
  g.lineWidth = 0.12 * u;
  g.beginPath();
  g.arc(hx + 0.15 * u, hy + 0.35 * u, 0.25 * u, 0.2, Math.PI - 0.2);
  g.stroke();
  g.restore();
}

function drawMacaw(g, env, m, t) {
  const { s } = env;
  const u = 6 * s;
  const red = m.col === 'red';
  const body = env.nc(red ? '#d8241e' : '#1e7ad8');
  const wing1 = env.nc(red ? '#f0c020' : '#2aa8e0');
  const wing2 = env.nc(red ? '#2a5ad8' : '#1e4aa8');
  const belly = env.nc(red ? '#c01a16' : '#f0c020');
  g.save();
  g.translate(m.x, m.y);
  g.scale(m.dir, 1);
  const bob = Math.sin(m.ph * 2) * 0.15 * u;
  // long tail hanging down
  g.fillStyle = css(body);
  g.beginPath();
  g.moveTo(-0.6 * u, -1 * u);
  g.lineTo(-1.2 * u, 6.5 * u);
  g.lineTo(-0.5 * u, 6.8 * u);
  g.lineTo(0.3 * u, -0.8 * u);
  g.closePath();
  g.fill();
  g.fillStyle = css(wing2);
  g.beginPath();
  g.moveTo(-0.9 * u, 3 * u);
  g.lineTo(-1.2 * u, 6.5 * u);
  g.lineTo(-0.8 * u, 6.6 * u);
  g.closePath();
  g.fill();
  // body
  g.fillStyle = css(belly);
  g.beginPath();
  g.ellipse(0, -2.2 * u + bob, 1.3 * u, 2.1 * u, 0.15, 0, TAU);
  g.fill();
  // wing with coloured bands
  g.fillStyle = css(body);
  g.beginPath();
  g.ellipse(-0.4 * u, -2.2 * u + bob, 1.1 * u, 2 * u, 0.3, 0, TAU);
  g.fill();
  g.fillStyle = css(wing1);
  g.beginPath();
  g.ellipse(-0.5 * u, -1.6 * u + bob, 0.9 * u, 1.1 * u, 0.3, 0, TAU);
  g.fill();
  g.fillStyle = css(wing2);
  g.beginPath();
  g.ellipse(-0.75 * u, -0.6 * u + bob, 0.7 * u, 1.1 * u, 0.3, 0, TAU);
  g.fill();
  // head turns now and then
  g.save();
  g.translate(0.4 * u, -4.3 * u + bob);
  g.rotate(m.look * 0.35);
  g.fillStyle = css(body);
  g.beginPath();
  g.arc(0, 0, 1 * u, 0, TAU);
  g.fill();
  g.fillStyle = css(env.nc('#f4f0e8'));
  g.beginPath();
  g.ellipse(0.45 * u, 0.1 * u, 0.5 * u, 0.6 * u, 0, 0, TAU);
  g.fill();
  g.fillStyle = css('#111111');
  g.beginPath();
  g.arc(0.45 * u, 0, 0.16 * u, 0, TAU);
  g.fill();
  // hooked beak
  g.fillStyle = css(env.nc('#e8e0d0'));
  g.beginPath();
  g.moveTo(0.8 * u, -0.4 * u);
  g.quadraticCurveTo(2 * u, -0.3 * u, 1.6 * u, 0.9 * u);
  g.quadraticCurveTo(1.3 * u, 0.4 * u, 0.8 * u, 0.5 * u);
  g.closePath();
  g.fill();
  g.fillStyle = css('#222222');
  g.beginPath();
  g.moveTo(0.85 * u, 0.4 * u);
  g.quadraticCurveTo(1.3 * u, 0.5 * u, 1.4 * u, 0.9 * u);
  g.lineTo(0.9 * u, 0.7 * u);
  g.closePath();
  g.fill();
  g.restore();
  // feet on the branch
  g.fillStyle = css('#4a4a4a');
  g.fillRect(-0.3 * u, -0.3 * u, 0.6 * u, 0.4 * u);
  g.restore();
  void t;
}

function drawToucan(g, env, tc, t) {
  const { s } = env;
  const u = 6.5 * s;
  g.save();
  g.translate(tc.x, tc.y);
  g.scale(tc.dir, 1);
  const black = env.nc('#141414');
  // tail
  g.fillStyle = css(black);
  g.beginPath();
  g.moveTo(-0.8 * u, -1 * u);
  g.lineTo(-1.6 * u, 3.4 * u);
  g.lineTo(-0.4 * u, 3.4 * u);
  g.lineTo(0.2 * u, -0.6 * u);
  g.closePath();
  g.fill();
  // body
  g.beginPath();
  g.ellipse(0, -2.3 * u, 1.4 * u, 2.2 * u, 0.15, 0, TAU);
  g.fill();
  // red undertail
  g.fillStyle = css(env.nc('#d82020'));
  g.beginPath();
  g.ellipse(0.2 * u, -0.5 * u, 0.6 * u, 0.4 * u, 0, 0, TAU);
  g.fill();
  // throat bib
  g.fillStyle = css(env.nc('#f8e060'));
  g.beginPath();
  g.ellipse(0.8 * u, -3.5 * u, 0.7 * u, 0.95 * u, 0.2, 0, TAU);
  g.fill();
  g.save();
  g.translate(0.5 * u, -4.4 * u);
  g.rotate(tc.tilt + Math.sin(t * 0.8) * 0.04);
  g.fillStyle = css(black);
  g.beginPath();
  g.arc(0, 0, 1 * u, 0, TAU);
  g.fill();
  // eye ring
  g.fillStyle = css(env.nc('#60c0f0'));
  g.beginPath();
  g.arc(0.35 * u, -0.1 * u, 0.32 * u, 0, TAU);
  g.fill();
  g.fillStyle = css('#000000');
  g.beginPath();
  g.arc(0.38 * u, -0.1 * u, 0.15 * u, 0, TAU);
  g.fill();
  // the huge bill
  g.fillStyle = linear(g, 0.8 * u, 0, 4.4 * u, 0, [[0, env.nc('#78c040')], [0.25, env.nc('#f8d030')], [0.7, env.nc('#f88a20')], [0.92, env.nc('#e04020')], [1, env.nc('#202020')]]);
  g.beginPath();
  g.moveTo(0.7 * u, -0.7 * u);
  g.bezierCurveTo(2.2 * u, -1.2 * u, 3.8 * u, -0.6 * u, 4.4 * u, 0.4 * u);
  g.quadraticCurveTo(2.6 * u, 0.3 * u, 0.8 * u, 0.6 * u);
  g.closePath();
  g.fill();
  g.strokeStyle = css('#202020', 0.6);
  g.lineWidth = 0.08 * u;
  g.beginPath();
  g.moveTo(0.85 * u, 0);
  g.quadraticCurveTo(2.6 * u, -0.1 * u, 4.3 * u, 0.35 * u);
  g.stroke();
  g.restore();
  g.restore();
}

function drawButterfly(g, env, b) {
  const { s } = env;
  const flap = Math.abs(Math.cos(b.ph));
  const sz = 9 * s;
  g.save();
  g.translate(b.x, b.y);
  g.rotate(Math.cos(b.a) > 0 ? 0.2 : -0.2);
  const c = env.nc(b.c);
  for (const sd of [-1, 1]) {
    g.save();
    g.scale(sd * (0.15 + 0.85 * flap), 1);
    g.fillStyle = css(c);
    g.beginPath();
    g.ellipse(sz * 0.55, -sz * 0.35, sz * 0.6, sz * 0.48, -0.4, 0, TAU);
    g.fill();
    g.beginPath();
    g.ellipse(sz * 0.45, sz * 0.3, sz * 0.4, sz * 0.36, 0.5, 0, TAU);
    g.fill();
    g.strokeStyle = css('#111111', 0.8);
    g.lineWidth = 0.9 * s;
    g.beginPath();
    g.ellipse(sz * 0.55, -sz * 0.35, sz * 0.6, sz * 0.48, -0.4, -1.4, 1.2);
    g.stroke();
    g.fillStyle = css('#ffffff', 0.5);
    g.beginPath();
    g.arc(sz * 0.4, -sz * 0.4, sz * 0.12, 0, TAU);
    g.fill();
    g.restore();
  }
  g.fillStyle = css('#1a1a1a');
  g.fillRect(-0.8 * s, -sz * 0.5, 1.6 * s, sz);
  if (env.night) glow(g, 0, 0, sz * 2, '#80a0ff', 0.15);
  g.restore();
}

function drawFlyingParrot(g, env, p) {
  const { s } = env;
  const u = 7 * s;
  const f = Math.sin(p.ph);
  g.save();
  g.translate(p.x, p.y);
  g.scale(p.dir, 1);
  const red = env.nc('#e02a20'), blue = env.nc('#2a5ad8'), yel = env.nc('#f0c020');
  // tail streaming behind
  g.fillStyle = css(red);
  g.beginPath();
  g.moveTo(-1.2 * u, 0);
  g.lineTo(-5.5 * u, 0.6 * u);
  g.lineTo(-5.2 * u, 1.1 * u);
  g.lineTo(-1 * u, 0.6 * u);
  g.closePath();
  g.fill();
  g.fillStyle = css(blue);
  g.beginPath();
  g.moveTo(-3.5 * u, 0.6 * u);
  g.lineTo(-5.5 * u, 0.6 * u);
  g.lineTo(-5.2 * u, 1.1 * u);
  g.closePath();
  g.fill();
  // far wing
  const wing = (k, c1, c2) => {
    g.fillStyle = css(c1);
    g.beginPath();
    g.moveTo(-0.6 * u, 0);
    g.quadraticCurveTo(-0.5 * u, -2.5 * u * k, -2.4 * u, -3.6 * u * k);
    g.quadraticCurveTo(0.2 * u, -2 * u * k, 0.8 * u, 0);
    g.closePath();
    g.fill();
    g.fillStyle = css(c2);
    g.beginPath();
    g.moveTo(-1.2 * u, -2.2 * u * k);
    g.quadraticCurveTo(-1.8 * u, -3.2 * u * k, -2.4 * u, -3.6 * u * k);
    g.quadraticCurveTo(-0.9 * u, -2.9 * u * k, -0.4 * u, -1.6 * u * k);
    g.closePath();
    g.fill();
  };
  wing(f * 0.7, darken(red, 0.2), blue);
  g.fillStyle = css(red);
  g.beginPath();
  g.ellipse(0, 0.2 * u, 1.8 * u, 0.75 * u, 0, 0, TAU);
  g.fill();
  g.beginPath();
  g.arc(1.7 * u, -0.2 * u, 0.7 * u, 0, TAU);
  g.fill();
  g.fillStyle = css(env.nc('#f4f0e8'));
  g.beginPath();
  g.arc(1.95 * u, -0.25 * u, 0.32 * u, 0, TAU);
  g.fill();
  g.fillStyle = css(env.nc('#e8e0d0'));
  g.beginPath();
  g.moveTo(2.2 * u, -0.5 * u);
  g.quadraticCurveTo(3 * u, -0.3 * u, 2.6 * u, 0.4 * u);
  g.lineTo(2.2 * u, 0.1 * u);
  g.closePath();
  g.fill();
  wing(-f, red, yel);
  g.restore();
}
