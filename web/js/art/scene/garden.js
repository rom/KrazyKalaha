// English cottage garden on a sunny afternoon.
// back = sky, sun, rolling patchwork hills with a village church;
// mid = drifting clouds, hot-air balloon, swallows, a walker on the hill path,
//       chimney smoke;
// front = tree line, greenhouse, picket fence, flower borders, apple tree,
//         potting shed, lawn, lily pond with fountain, gnome, wheelbarrow;
// top = bunting (fairy lights at night), cat on the fence, fountain water,
//       pond ripples, butterflies, bees, drifting petals, fireflies.

import {
  css, mix, lighten, darken, linear, radial, glow, glowEllipse, makeSprite, drawSprite, drawCloud, drawFoliage,
  drawFlower, drawBird, drawPerson, drawDog, ridge, catenary, roundRect,
} from './kit.js';

const TAU = Math.PI * 2;

export default {
  id: 'garden',
  name: { en: 'Garden', sv: 'Trädgården' },
  mood: 'day',
  vignette: 0.45,

  setup(env) {
    const { W, H, s, rng, cx } = env;
    const portrait = H > W;
    const hy = Math.round(H * (portrait ? 0.36 : 0.43));
    const fenceY = hy + 66 * s;
    const fenceH = 80 * s;
    const st = { portrait, hy, fenceY, fenceH };
    st.sun = { x: portrait ? W * 0.72 : W * 0.33, y: H * (portrait ? 0.07 : 0.1) };
    st.moon = { x: portrait ? W * 0.74 : W * 0.66, y: H * (portrait ? 0.08 : 0.11) };
    // side anchors (keep the centre calm for the board and opponent)
    st.shedR = portrait ? W * 0.2 : Math.min(cx - 430 * s, W * 0.27);
    st.shedY = fenceY + 46 * s;
    st.ghX = portrait ? W * 0.8 : Math.max(cx + 440 * s, W * 0.72);
    st.ghW = 380 * s;
    st.ghY = fenceY - 6 * s;
    st.tree = { x: portrait ? -30 * s : Math.max(40 * s, st.shedR - 420 * s), y: fenceY + 24 * s, k: portrait ? 0.72 : 1 };
    st.tree.cx = st.tree.x + 80 * s * st.tree.k;
    st.tree.cy = st.tree.y - 260 * s * st.tree.k;
    st.pond = {
      x: portrait ? W * 0.78 : Math.min(W - 190 * s, st.ghX + 170 * s),
      y: fenceY + (H - fenceY) * (portrait ? 0.62 : 0.56),
      rx: 190 * s, ry: 52 * s,
    };
    st.pond.fx = st.pond.x - st.pond.rx * 0.18;
    st.pond.fy = st.pond.y - st.pond.ry * 0.25;
    st.cottage = { x: portrait ? W * 0.18 : W * 0.6, y: hy };
    st.church = { x: portrait ? W * 0.62 : W * 0.78 };

    // clouds drift across the sky
    st.clouds = [];
    const nCl = portrait ? 4 : 7;
    for (let i = 0; i < nCl; i++) {
      const w = rng.range(180, 380) * s, h = w * rng.range(0.3, 0.42);
      const sp = makeSprite(w * 1.7, h * 2.3, w * 0.85, h * 2, env.dpr, (g) =>
        drawCloud(g, 0, 0, w, h, rng, { light: env.nc('#ffffff'), mid: env.nc('#f3f1ea'), shade: env.nc('#bcc6d8'), highlight: env.nc('#fffaf0'), lightDir: -1 }));
      st.clouds.push({ sp, w, x: rng() * (W + w) - w / 2, y: rng.range(0.14, 0.62) * (hy - 40 * s) + h * 0.6, v: rng.range(3, 8) * s });
    }
    st.balloon = { x: rng() * W, y: hy * rng.range(0.28, 0.4), v: 4 * s, ph: rng() * 6 };
    st.swallows = [0, 1, 2, 3].map(() => ({ x: rng() * W, y: rng.range(0.15, 0.55) * hy, v: rng.range(40, 70) * s * rng.sign(), ph: rng() * 6, dip: rng() * 6 }));
    // a walker with a dog on the hill footpath (path y computed at bake time)
    st.walker = { u: rng(), v: 0.006, ph: 0 };
    st.smoke = [];

    // cat on the fence
    st.cat = {
      x: portrait ? W * 0.9 : Math.min(cx + 330 * s, st.ghX - 60 * s),
      y: fenceY - fenceH + 9 * s, ph: rng() * 6, blink: 3,
    };
    st.catK = 1.35;
    st.catSprite = makeSprite(130 * s, 110 * s, 65 * s, 100 * s, env.dpr, (g) => { g.scale(st.catK, st.catK); drawCatBody(g, s, env); });
    st.gnomeX = st.pond.x - st.pond.rx * 1.05;

    // bunting from the apple tree to the greenhouse ridge
    const bx0 = portrait ? W * 0.06 : st.tree.cx + 140 * s;
    const bx1 = portrait ? W * 1.02 : st.ghX + st.ghW * 0.45;
    const by0 = portrait ? H * 0.16 : st.tree.cy - 40 * s;
    const by1 = st.ghY - 235 * s;
    st.bunting = { x0: bx0, y0: by0, x1: bx1, y1: by1, sag: (portrait ? 60 : 80) * s };
    const nFlags = Math.max(10, Math.round((bx1 - bx0) / (34 * s)));
    st.flags = [];
    const fc = ['#e23a4a', '#ffffff', '#2f5fb0', '#f2c23a', '#3aa060', '#f07ab0'];
    for (let i = 0; i < nFlags; i++) st.flags.push({ t: (i + 0.5) / nFlags, c: fc[i % fc.length], ph: rng() * 6 });

    // insects
    const bloom = flowerZones(env, st);
    st.zones = bloom;
    st.flies = [];
    const nB = Math.max(2, Math.round((portrait ? 5 : 9) * env.pm + 1));
    for (let i = 0; i < nB; i++) {
      const z = rng.pick(bloom);
      st.flies.push({
        kind: 'butterfly', x: z.x + rng.range(-z.w, z.w), y: z.y - rng.range(20, 90) * s, z,
        ph: rng() * 6, ph2: rng() * 6, sp: rng.range(0.4, 0.8), flap: rng.range(9, 13),
        c: rng.pick([['#ffffff', '#c8c8c0'], ['#f08a24', '#2a1a10'], ['#6ab0ff', '#2a4a8a'], ['#ffe04a', '#a08020'], ['#e8484a', '#201010']]),
      });
    }
    const nBee = Math.round((portrait ? 4 : 8) * env.pm);
    for (let i = 0; i < nBee; i++) {
      const z = rng.pick(bloom);
      st.flies.push({ kind: 'bee', x: z.x, y: z.y, z, ph: rng() * 6, ph2: rng() * 6, sp: rng.range(1.5, 2.6), flap: 60 });
    }
    st.petals = [];
    for (let i = 0; i < Math.round(10 * env.pm); i++) st.petals.push(newPetal(env, st, rng, true));
    st.fireflies = [];
    if (env.night) {
      for (let i = 0; i < Math.round(46 * env.pm); i++) {
        st.fireflies.push({ x: rng() * W, y: rng.range(fenceY - 120 * s, H * 0.95), ph: rng() * 6, sp: rng.range(0.3, 0.8), r: rng.range(0.6, 1.4) });
      }
    }
    st.ripples = [];
    st.drops = [];
    for (let i = 0; i < Math.round(40 * env.pm); i++) st.drops.push({ t: rng(), a: rng() * TAU, v: rng.range(0.8, 1.2) });
    st.rng = rng;
    return st;
  },

  // ------------------------------------------------------------------ back
  bake(g, env, st) {
    const { W, H, s, rng } = env;
    const { hy, sun } = st;
    // afternoon sky
    g.fillStyle = linear(g, 0, 0, 0, hy, [[0, '#3f86cf'], [0.45, '#84bce6'], [0.82, '#cfe4ef'], [1, '#f6ebcf']]);
    g.fillRect(0, 0, W, H);
    if (!env.night) {
      glow(g, sun.x, sun.y, 520 * s, '#fff0c0', 0.45);
      glow(g, sun.x, sun.y, 150 * s, '#ffffff', 0.85);
      glow(g, sun.x, sun.y, 40 * s, '#ffffff', 1, true);
    }
    // thin high cirrus streaks
    for (let i = 0; i < 14; i++) {
      const x = rng() * W, y = rng.range(0.05, 0.4) * hy, w = rng.range(120, 320) * s;
      g.fillStyle = linear(g, x - w / 2, 0, x + w / 2, 0, [[0, '#ffffff', 0], [0.5, '#ffffff', 0.22], [1, '#ffffff', 0]]);
      g.beginPath();
      g.ellipse(x, y, w / 2, rng.range(2, 5) * s, rng.range(-0.05, 0.05), 0, TAU);
      g.fill();
    }
    // far blue hills
    ridge(g, -10, W + 10, hy - 50 * s, 80 * s, rng, linear(g, 0, hy - 110 * s, 0, hy, [[0, '#9fb8cf'], [1, '#c7d6d8']]), hy + 20 * s, 0.6);
    // mid hills
    const mid = ridge(g, -10, W + 10, hy - 26 * s, 62 * s, rng, linear(g, 0, hy - 80 * s, 0, hy, [[0, '#8fb27a'], [1, '#9fbf86']]), hy + 20 * s, 0.8);
    // haze between the layers
    g.fillStyle = linear(g, 0, hy - 70 * s, 0, hy + 10 * s, [[0, '#f6ebcf', 0], [1, '#f6ebcf', 0.35]]);
    g.fillRect(0, hy - 70 * s, W, 80 * s);
    // near hill with patchwork fields
    g.save();
    const near = ridge(g, -10, W + 10, hy + 6 * s, 44 * s, rng, linear(g, 0, hy - 40 * s, 0, hy + 20 * s, [[0, '#7fae55'], [1, '#6a9a48']]), hy + 40 * s, 0.7);
    g.beginPath();
    g.moveTo(-10, hy + 40 * s);
    for (const p of near) g.lineTo(p[0], p[1]);
    g.lineTo(W + 10, hy + 40 * s);
    g.closePath();
    g.clip();
    const fieldCols = ['#8cbf5a', '#a9c766', '#d8c873', '#c9b45a', '#78a84c', '#9cc46a', '#e0d488'];
    for (let x = -40 * s; x < W; x += rng.range(90, 200) * s) {
      const w = rng.range(90, 210) * s;
      for (let y = hy - 50 * s; y < hy + 40 * s; y += rng.range(14, 26) * s) {
        const c = rng.pick(fieldCols);
        g.fillStyle = css(c, 0.7);
        g.beginPath();
        const sk = rng.range(-14, 14) * s;
        g.moveTo(x, y);
        g.lineTo(x + w, y + sk * 0.3);
        g.lineTo(x + w + sk, y + 24 * s);
        g.lineTo(x + sk, y + 24 * s);
        g.fill();
        // furrows on ploughed / wheat fields
        if (c === '#d8c873' || c === '#c9b45a') {
          g.strokeStyle = css(darken(c, 0.15), 0.5);
          g.lineWidth = 0.6 * s;
          for (let k = 0; k < 6; k++) {
            g.beginPath();
            g.moveTo(x + k * w / 6, y);
            g.lineTo(x + sk + k * w / 6, y + 24 * s);
            g.stroke();
          }
        }
      }
      // hedgerow along the field edge
      g.fillStyle = css('#3f6a32');
      for (let y = hy - 50 * s; y < hy + 40 * s; y += 3 * s) {
        g.beginPath();
        g.arc(x + rng.range(-1, 1) * s, y, rng.range(1.5, 3) * s, 0, TAU);
        g.fill();
      }
      // a hedge tree now and then
      if (rng() < 0.6) {
        const ty = ridgeY(near, x) + rng.range(8, 20) * s;
        drawFoliage(g, x, ty - 8 * s, 11 * s, 9 * s, rng, { dark: '#2f5428', mid: '#4f7a3a', light: '#86ad5a' }, { leaf: 2.2 * s, max: 200 });
      }
    }
    // grazing sheep
    for (let i = 0; i < 26; i++) {
      const x = rng() * W;
      const y = ridgeY(near, x) + rng.range(6, 30) * s;
      g.fillStyle = css('#f6f4ea');
      g.beginPath();
      g.ellipse(x, y, 3 * s, 2 * s, 0, 0, TAU);
      g.fill();
      g.fillStyle = css('#333');
      g.fillRect(x + 2.5 * s, y - 1.4 * s, 1.4 * s, 1.6 * s);
    }
    // the footpath winding over the hill
    st.path = [];
    g.strokeStyle = css('#e8dcb0', 0.8);
    g.lineWidth = 2 * s;
    g.beginPath();
    for (let x = -10; x <= W + 10; x += 8 * s) {
      const y = ridgeY(near, x) + 10 * s + Math.sin(x / (160 * s)) * 4 * s;
      st.path.push([x, y]);
      if (x <= -10) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
    g.restore();
    // village on the mid hill: church with spire + cottages
    drawVillage(g, env, st, mid, rng);
    env.grade(g);
    if (env.night) {
      // stars and moon stay bright after the grade
      for (let i = 0; i < 220; i++) {
        const x = rng() * W, y = Math.pow(rng(), 1.4) * (hy - 60 * s);
        const r = rng.range(0.4, 1.4) * s;
        g.fillStyle = css('#ffffff', rng.range(0.4, 0.95));
        g.fillRect(x, y, r, r);
      }
      const m = st.moon;
      glow(g, m.x, m.y, 300 * s, '#8ea8ff', 0.35);
      glow(g, m.x, m.y, 80 * s, '#e8eeff', 0.6);
      g.fillStyle = radial(g, m.x - 8 * s, m.y - 8 * s, 0, 34 * s, [[0, '#ffffff'], [1, '#d8e0f0']]);
      g.beginPath();
      g.arc(m.x, m.y, 30 * s, 0, TAU);
      g.fill();
      g.fillStyle = css('#b8c4dc', 0.6);
      for (const [dx, dy, r] of [[-9, -6, 7], [8, 6, 5], [4, -12, 3.5], [-4, 12, 4]]) {
        g.beginPath();
        g.arc(m.x + dx * s, m.y + dy * s, r * s, 0, TAU);
        g.fill();
      }
      // lit cottage windows in the village
      for (const w of st.villageWindows) glow(g, w[0], w[1], 8 * s, '#ffc860', 0.9);
    }
  },

  // ----------------------------------------------------------------- front
  bakeFront(g, env, st) {
    const { W, H, s, rng, cx } = env;
    const { hy, fenceY } = st;
    // tree line along the horizon
    for (let x = -30 * s; x < W + 30 * s; x += rng.range(30, 60) * s) {
      if (rng() < 0.4) { x += rng.range(40, 160) * s; continue; }
      const r = rng.range(20, 40) * s;
      const tall = rng() < 0.25;
      drawFoliage(g, x, hy + 16 * s - r * (tall ? 1.3 : 0.7), r * (tall ? 0.6 : 1), r * (tall ? 1.4 : 0.85), rng,
        { dark: '#3d6634', mid: '#5f8c46', light: '#9cc26a' }, { leaf: 3.5 * s, max: 500 });
    }
    // back meadow
    g.fillStyle = linear(g, 0, hy, 0, fenceY, [[0, '#7fae4e'], [1, '#6a9c3c']]);
    g.fillRect(0, hy + 10 * s, W, fenceY - hy);
    for (let i = 0; i < Math.min(5000, (W * (fenceY - hy)) / (18 * s * s)); i++) {
      const x = rng() * W, y = rng.range(hy + 12 * s, fenceY);
      g.strokeStyle = css(rng() < 0.5 ? '#a8d070' : '#4f7f30', 0.5);
      g.lineWidth = 0.8 * s;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + rng.range(-1.5, 1.5) * s, y - rng.range(2, 6) * s);
      g.stroke();
    }
    // tall poplars / birches behind the greenhouse
    const gx = st.ghX;
    for (let i = 0; i < 3; i++) {
      const x = gx + st.ghW * (0.15 + i * 0.38) + rng.range(-20, 20) * s, base = fenceY - 30 * s, hh = rng.range(240, 320) * s;
      g.fillStyle = css('#e8e4da');
      g.fillRect(x - 4 * s, base - hh * 0.5, 8 * s, hh * 0.5);
      g.fillStyle = css('#3a3a34');
      for (let k = 0; k < 8; k++) g.fillRect(x - 4 * s, base - rng() * hh * 0.5, rng.range(3, 7) * s, 1.6 * s);
      drawFoliage(g, x, base - hh * 0.62, 56 * s, hh * 0.42, rng, { dark: '#2f5a2c', mid: '#4f8a3c', light: '#a6cc6a' }, { leaf: 5 * s, max: 1400 });
    }
    // greenhouse (behind the fence)
    drawGreenhouse(g, env, st, rng);
    // lawn
    const lawnTop = fenceY - 4 * s;
    g.fillStyle = linear(g, 0, lawnTop, 0, H, [[0, '#7fb54e'], [0.45, '#5e9a38'], [1, '#3c7426']]);
    g.fillRect(0, lawnTop, W, H - lawnTop);
    // mowing stripes radiating from the vanishing point
    const vpY = hy - 40 * s;
    const kB = (H - vpY) / (lawnTop - vpY);
    for (let i = -40; i < 40; i++) {
      if (i % 2) continue;
      const xa = cx + i * 70 * s, xb = xa + 70 * s;
      g.fillStyle = css('#d8f090', 0.09);
      g.beginPath();
      g.moveTo(xa, lawnTop);
      g.lineTo(xb, lawnTop);
      g.lineTo(cx + (xb - cx) * kB, H);
      g.lineTo(cx + (xa - cx) * kB, H);
      g.fill();
    }
    // soft cloud shadows and sunny patches
    for (let i = 0; i < 9; i++) {
      const x = rng() * W, y = rng.range(lawnTop + 40 * s, H), r = rng.range(120, 300) * s;
      const dark = rng() < 0.55;
      g.save();
      g.translate(x, y);
      g.scale(1, 0.32);
      g.fillStyle = radial(g, 0, 0, 0, r, [[0, dark ? '#1a4a12' : '#e8ffa0', 0.16], [1, dark ? '#1a4a12' : '#e8ffa0', 0]]);
      g.fillRect(-r, -r, r * 2, r * 2);
      g.restore();
    }
    // grass blades
    const nGrass = Math.min(14000, (W * (H - lawnTop)) / (22 * s * s));
    for (let i = 0; i < nGrass; i++) {
      const x = rng() * W, y = rng.range(lawnTop, H);
      const d = (y - lawnTop) / (H - lawnTop);
      g.strokeStyle = css(rng() < 0.55 ? '#a6d86a' : '#2c5f20', 0.35 + d * 0.25);
      g.lineWidth = (0.6 + d * 1.2) * s;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + rng.range(-2, 2) * s * (1 + d), y - (2 + d * 9) * s);
      g.stroke();
    }
    // daisies and clover in the lawn
    for (let i = 0; i < 260; i++) {
      const x = rng() * W, y = rng.range(lawnTop + 30 * s, H);
      const d = (y - lawnTop) / (H - lawnTop);
      const r = (1 + d * 2.6) * s;
      g.fillStyle = css('#ffffff', 0.9);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU;
        g.beginPath();
        g.ellipse(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.5, r * 0.8, r * 0.35, a, 0, TAU);
        g.fill();
      }
      g.fillStyle = css('#ffd23a');
      g.beginPath();
      g.arc(x, y, r * 0.45, 0, TAU);
      g.fill();
    }
    // picket fence
    drawFence(g, env, st, rng);
    // flower border in front of the fence
    drawBorder(g, env, st, rng);
    // apple tree, then the shed in front of it
    drawAppleTree(g, env, st, rng);
    drawShed(g, env, st, rng);
    // stepping stones at the sides
    for (const side of [-1, 1]) {
      for (let k = 0; k < 4; k++) {
        const y = fenceY + 70 * s + k * k * 26 * s + k * 30 * s;
        if (y > H) break;
        const d = (y - fenceY) / (H - fenceY);
        const x = cx + side * (260 * s + d * 520 * s) + rng.range(-10, 10) * s;
        const rx = (22 + d * 40) * s, ry = rx * 0.38;
        g.fillStyle = css('#000000', 0.25);
        g.beginPath();
        g.ellipse(x + 3 * s, y + 3 * s, rx, ry, 0, 0, TAU);
        g.fill();
        g.fillStyle = linear(g, 0, y - ry, 0, y + ry, [[0, '#d6d0c2'], [1, '#9a9488']]);
        g.beginPath();
        g.ellipse(x, y, rx, ry, rng.range(-0.1, 0.1), 0, TAU);
        g.fill();
        g.fillStyle = css('#6a8a3a', 0.5);
        g.beginPath();
        g.ellipse(x - rx * 0.4, y + ry * 0.2, rx * 0.25, ry * 0.3, 0, 0, TAU);
        g.fill();
      }
    }
    drawPond(g, env, st, rng);
    drawGnome(g, env, st);
    drawWheelbarrow(g, env, st, rng);
    // soft cast shadow of the apple tree over the lawn
    g.fillStyle = radial(g, st.tree.cx + 160 * s, fenceY + 150 * s, 0, 320 * s, [[0, '#0a2a10', 0.28], [1, '#0a2a10', 0]]);
    g.fillRect(st.tree.cx - 200 * s, fenceY - 200 * s, 720 * s, 700 * s);
    // warm afternoon light from the upper left
    if (!env.night) {
      g.fillStyle = linear(g, 0, 0, W, H, [[0, '#ffe8a0', 0.12], [0.5, '#ffe8a0', 0], [1, '#203050', 0.1]]);
      g.fillRect(0, hy, W, H - hy);
    }
    env.grade(g);
    if (env.night) {
      // lit windows stay warm
      const w = st.shedWin;
      if (w) {
        g.fillStyle = css('#ffcf70', 0.75);
        g.fillRect(w.x, w.y, w.w, w.h);
        glow(g, w.x + w.w / 2, w.y + w.h / 2, 120 * s, '#ffb050', 0.6);
      }
      glowEllipse(g, st.ghX + st.ghW * 0.5, st.ghY - 80 * s, st.ghW * 0.6, 120 * s, '#ffc070', 0.35);
    }
  },

  update(dt, env, st) {
    const { W, H, s } = env;
    const rng = st.rng;
    for (const c of st.clouds) {
      c.x += c.v * dt;
      if (c.x - c.w > W) c.x = -c.w;
    }
    const b = st.balloon;
    b.x += b.v * dt;
    b.ph += dt;
    if (b.x > W + 80 * s) b.x = -80 * s;
    for (const sw of st.swallows) {
      sw.x += sw.v * dt;
      sw.ph += dt * 14;
      sw.dip += dt * 1.3;
      if (sw.x > W + 40 * s) sw.x = -40 * s;
      if (sw.x < -40 * s) sw.x = W + 40 * s;
    }
    st.walker.u += st.walker.v * dt;
    st.walker.ph += dt * 6;
    if (st.walker.u > 1.05) st.walker.u = -0.05;
    // chimney smoke
    if (st.chimney && st.smoke.length < 14 && rng() < dt * 2.5) st.smoke.push({ x: st.chimney[0], y: st.chimney[1], a: 0 });
    for (const p of st.smoke) {
      p.a += dt;
      p.x += 3 * s * dt;
      p.y -= 6 * s * dt;
    }
    st.smoke = st.smoke.filter((p) => p.a < 5);
    // cat
    const c = st.cat;
    c.ph += dt;
    c.blink -= dt;
    if (c.blink < -0.15) c.blink = rng.range(2, 6);
    // insects
    for (const f of st.flies) {
      f.ph += dt * f.sp;
      f.ph2 += dt * f.sp * 1.37;
      if (f.kind === 'butterfly') {
        f.x = f.z.x + Math.sin(f.ph) * f.z.w + Math.sin(f.ph2 * 2.1) * 20 * s;
        f.y = f.z.y - 50 * s + Math.sin(f.ph2) * 40 * s + Math.sin(f.ph * 3.3) * 10 * s;
      } else {
        f.x = f.z.x + Math.sin(f.ph) * f.z.w * 0.8 + Math.sin(f.ph2 * 5.3) * 6 * s;
        f.y = f.z.y - 18 * s + Math.sin(f.ph2 * 1.7) * 18 * s + Math.cos(f.ph * 4.1) * 4 * s;
      }
    }
    for (let i = 0; i < st.petals.length; i++) {
      const p = st.petals[i];
      p.y += p.vy * dt;
      p.x += (p.vx + Math.sin(env.t * 1.3 + p.ph) * 14 * s) * dt;
      p.rot += p.vr * dt;
      if (p.y > p.floor || p.x > W + 20 * s) st.petals[i] = newPetal(env, st, rng, false);
    }
    // fountain ripples
    if (!env.reduced && rng() < dt * 3) st.ripples.push({ x: st.pond.fx + rng.range(-34, 34) * s, y: st.pond.fy + rng.range(-3, 6) * s, a: 0 });
    for (const r of st.ripples) r.a += dt;
    st.ripples = st.ripples.filter((r) => r.a < 2.2);
    for (const d of st.drops) {
      d.t += dt * 0.9 * d.v;
      if (d.t > 1) { d.t -= 1; d.a = rng() * TAU; }
    }
    for (const f of st.fireflies) f.ph += dt * f.sp;
    void H;
  },

  drawMid(g, env, st) {
    const { s, t, W } = env;
    for (const c of st.clouds) drawSprite(g, c.sp, c.x, c.y);
    drawBalloon(g, env, st.balloon.x, st.balloon.y + Math.sin(st.balloon.ph * 0.4) * 6 * s, 26 * s);
    for (const sw of st.swallows) drawBird(g, sw.x, sw.y + Math.sin(sw.dip) * 18 * s, 13 * s, sw.ph, env.nc('#26283a'), Math.sign(sw.v));
    // chimney smoke
    for (const p of st.smoke) {
      const a = Math.min(1, p.a) * (1 - p.a / 5);
      g.fillStyle = css(env.nc('#e8e8ec'), a * 0.35);
      g.beginPath();
      g.arc(p.x + Math.sin(p.a * 2) * 2 * s, p.y, (2 + p.a * 2.2) * s, 0, TAU);
      g.fill();
    }
    // walker with dog on the hill path
    if (st.path && st.path.length > 2) {
      const u = st.walker.u;
      const i = Math.max(0, Math.min(st.path.length - 1, Math.round(u * (st.path.length - 1))));
      const [x, y] = st.path[i];
      if (x > -20 && x < W + 20) {
        drawPerson(g, x, y, 11 * s, st.walker.ph, 1, { body: env.nc('#c23a3a'), legs: env.nc('#3a3a4a'), skin: env.nc('#e8b890'), hair: env.nc('#5a3a20'), dir: 1 });
        drawDog(g, x + 9 * s, y, 7 * s, st.walker.ph * 1.6, env.nc('#2a1a10'), 1);
      }
    }
    void t;
  },

  drawTop(g, env, st) {
    const { s, t } = env;
    drawFountainWater(g, env, st);
    // cat on the fence
    drawCat(g, env, st);
    // butterflies & bees
    for (const f of env.night ? [] : st.flies) {
      if (f.kind === 'butterfly') drawButterfly(g, f.x, f.y, 9 * s, Math.sin(t * f.flap + f.ph * 7), f.c, env);
      else drawBee(g, f.x, f.y, 3.4 * s, t * f.flap, env);
    }
    // drifting blossom petals
    for (const p of st.petals) {
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.rot);
      g.scale(1, Math.abs(Math.sin(p.rot * 1.7)) * 0.7 + 0.3);
      g.fillStyle = css(env.nc(p.c));
      g.beginPath();
      g.ellipse(0, 0, p.r, p.r * 0.6, 0, 0, TAU);
      g.fill();
      g.restore();
    }
    drawBunting(g, env, st);
    // fireflies
    if (env.night) {
      for (const f of st.fireflies) {
        const a = Math.max(0, Math.sin(f.ph * 3)) ** 2;
        if (a < 0.05) continue;
        const x = f.x + Math.sin(f.ph * 1.3) * 30 * s, y = f.y + Math.sin(f.ph * 0.9) * 14 * s;
        glow(g, x, y, 16 * s * f.r, '#d8ff70', a * 0.8);
        g.fillStyle = css('#f4ffc0', a);
        g.fillRect(x - s, y - s, 2 * s, 2 * s);
      }
    }
  },
};

// ---------------------------------------------------------------- helpers

function ridgeY(pts, x) {
  if (!pts.length) return 0;
  const step = pts.length > 1 ? pts[1][0] - pts[0][0] : 1;
  const i = Math.max(0, Math.min(pts.length - 1, Math.round((x - pts[0][0]) / step)));
  return pts[i][1];
}

function flowerZones(env, st) {
  const { W, s, cx } = env;
  const z = [];
  const y = st.fenceY + 10 * s;
  z.push({ x: Math.max(40 * s, st.shedR - 140 * s), y: st.shedY - 120 * s, w: 80 * s });
  z.push({ x: Math.min(W - 40 * s, st.ghX + 80 * s), y, w: 120 * s });
  z.push({ x: cx - 330 * s, y, w: 70 * s });
  z.push({ x: cx + 300 * s, y, w: 90 * s });
  z.push({ x: st.pond.x, y: st.pond.y - 20 * s, w: 90 * s });
  return z.filter((q) => q.x > -20 * s && q.x < W + 20 * s);
}

function newPetal(env, st, rng, anywhere) {
  const { s, H } = env;
  const tr = st.tree;
  return {
    x: tr.cx + rng.range(-200, 260) * s,
    y: anywhere ? rng.range(tr.cy, H * 0.8) : tr.cy + rng.range(-60, 100) * s,
    vx: rng.range(8, 26) * s, vy: rng.range(16, 34) * s, rot: rng() * 6, vr: rng.range(-2, 2),
    r: rng.range(2.4, 4) * s, ph: rng() * 6, floor: st.fenceY + rng.range(20, 300) * s,
    c: rng.pick(['#ffe4ee', '#ffffff', '#f8c8d8', '#9ac860']),
  };
}

function drawVillage(g, env, st, mid, rng) {
  const { s } = env;
  st.villageWindows = [];
  const cxv = st.church.x;
  const base = ridgeY(mid, cxv) + 6 * s;
  // cottages around the church
  for (let i = -3; i <= 3; i++) {
    if (!i) continue;
    const x = cxv + i * 22 * s + rng.range(-5, 5) * s, y = ridgeY(mid, x) + 8 * s;
    const w = rng.range(14, 20) * s, h = rng.range(8, 11) * s;
    g.fillStyle = css(rng.pick(['#e8dcc0', '#f2ead6', '#d8c4a0']));
    g.fillRect(x - w / 2, y - h, w, h);
    g.fillStyle = css(rng.pick(['#8a4a34', '#6a5a4a', '#9a6a3a']));
    g.beginPath();
    g.moveTo(x - w / 2 - 2 * s, y - h);
    g.lineTo(x, y - h - 7 * s);
    g.lineTo(x + w / 2 + 2 * s, y - h);
    g.fill();
    g.fillStyle = css('#4a4a5a');
    g.fillRect(x - w * 0.25, y - h * 0.6, 2.4 * s, 2.4 * s);
    g.fillRect(x + w * 0.12, y - h * 0.6, 2.4 * s, 2.4 * s);
    st.villageWindows.push([x - w * 0.25 + 1.2 * s, y - h * 0.6 + 1.2 * s]);
  }
  // church: nave + tower + spire
  g.fillStyle = css('#c8c0ae');
  g.fillRect(cxv - 4 * s, base - 16 * s, 30 * s, 16 * s);
  g.fillStyle = css('#7a6a5a');
  g.beginPath();
  g.moveTo(cxv - 6 * s, base - 16 * s);
  g.lineTo(cxv + 11 * s, base - 26 * s);
  g.lineTo(cxv + 28 * s, base - 16 * s);
  g.fill();
  g.fillStyle = linear(g, cxv - 12 * s, 0, cxv, 0, [[0, '#ddd4c0'], [1, '#a8a090']]);
  g.fillRect(cxv - 12 * s, base - 40 * s, 12 * s, 40 * s);
  g.fillStyle = css('#8a8478');
  g.beginPath();
  g.moveTo(cxv - 13 * s, base - 40 * s);
  g.lineTo(cxv - 6 * s, base - 70 * s);
  g.lineTo(cxv + 1 * s, base - 40 * s);
  g.fill();
  g.fillStyle = css('#4a4a52');
  g.fillRect(cxv - 7.5 * s, base - 34 * s, 3 * s, 5 * s);
  g.fillStyle = css('#e0c060');
  g.fillRect(cxv - 6.5 * s, base - 74 * s, 1 * s, 5 * s);
  // trees beside the village
  for (const dx of [-80, -60, 70, 95]) {
    const x = cxv + dx * s;
    drawFoliage(g, x, ridgeY(mid, x) + 2 * s, 10 * s, 12 * s, rng, { dark: '#3a5a3a', mid: '#5a7f4a', light: '#8aaa6a' }, { leaf: 2 * s, max: 200 });
  }
  // a cottage with a smoking chimney on the near side
  const hx = st.cottage.x, hy = ridgeY(mid, hx) + 10 * s;
  g.fillStyle = css('#f0e6d0');
  g.fillRect(hx - 14 * s, hy - 12 * s, 28 * s, 12 * s);
  g.fillStyle = css('#c8a860');
  g.beginPath();
  g.moveTo(hx - 17 * s, hy - 11 * s);
  g.quadraticCurveTo(hx, hy - 26 * s, hx + 17 * s, hy - 11 * s);
  g.fill();
  g.fillStyle = css('#9a5a40');
  g.fillRect(hx + 7 * s, hy - 24 * s, 4 * s, 8 * s);
  st.chimney = [hx + 9 * s, hy - 25 * s];
  st.villageWindows.push([hx - 6 * s, hy - 6 * s], [hx + 6 * s, hy - 6 * s]);
  g.fillStyle = css('#4a4a5a');
  g.fillRect(hx - 7.5 * s, hy - 7.5 * s, 3 * s, 3 * s);
  g.fillRect(hx + 4.5 * s, hy - 7.5 * s, 3 * s, 3 * s);
}

function drawFence(g, env, st, rng) {
  const { W, s } = env;
  const { fenceY, fenceH } = st;
  const pw = 13 * s, gap = 9 * s;
  const top = fenceY - fenceH;
  // shadow on the lawn (sun upper-left -> shadow to the lower right)
  g.fillStyle = css('#0a3010', 0.18);
  for (let x = -pw; x < W + pw; x += pw + gap) {
    g.beginPath();
    g.moveTo(x, fenceY);
    g.lineTo(x + pw, fenceY);
    g.lineTo(x + pw + 34 * s, fenceY + 26 * s);
    g.lineTo(x + 34 * s, fenceY + 26 * s);
    g.fill();
  }
  // rails
  for (const ry of [top + 16 * s, fenceY - 22 * s]) {
    g.fillStyle = linear(g, 0, ry, 0, ry + 8 * s, [[0, '#e8e4da'], [1, '#a8a498']]);
    g.fillRect(0, ry, W, 8 * s);
  }
  let i = 0;
  for (let x = -pw; x < W + pw; x += pw + gap, i++) {
    const post = i % 9 === 0;
    const w = post ? pw * 1.5 : pw;
    const h = post ? fenceH + 6 * s : fenceH - (rng() < 0.3 ? rng.range(0, 3) * s : 0);
    const x0 = post ? x - pw * 0.25 : x;
    const tone = rng.range(-0.05, 0.05);
    g.fillStyle = linear(g, x0, 0, x0 + w, 0, [[0, lighten('#f2efe6', 0.4 + tone)], [0.55, mix('#f2efe6', '#d8d4c8', 0.3 + tone)], [1, '#b8b4a8']]);
    g.beginPath();
    g.moveTo(x0, fenceY);
    g.lineTo(x0, fenceY - h + w * 0.6);
    if (post) {
      g.lineTo(x0 + w / 2, fenceY - h - 1 * s);
    } else {
      g.lineTo(x0 + w / 2, fenceY - h);
    }
    g.lineTo(x0 + w, fenceY - h + w * 0.6);
    g.lineTo(x0 + w, fenceY);
    g.closePath();
    g.fill();
    if (post) {
      g.fillStyle = css('#ffffff');
      g.beginPath();
      g.arc(x0 + w / 2, fenceY - h - 1 * s, w * 0.38, 0, TAU);
      g.fill();
    }
    // weathering: peeling paint, wood grain, moss at the foot
    g.strokeStyle = css('#8a8270', 0.25);
    g.lineWidth = 0.6 * s;
    g.beginPath();
    g.moveTo(x0 + w * 0.4, fenceY - h * 0.85);
    g.lineTo(x0 + w * 0.45, fenceY - h * 0.2);
    g.stroke();
    if (rng() < 0.25) {
      g.fillStyle = css('#a08a68', 0.5);
      g.fillRect(x0 + w * rng.range(0.1, 0.6), fenceY - h * rng.range(0.2, 0.8), w * 0.3, rng.range(2, 6) * s);
    }
    g.fillStyle = css('#4f7a30', 0.55);
    g.fillRect(x0, fenceY - rng.range(3, 9) * s, w, 9 * s);
    // nail heads on the rails
    g.fillStyle = css('#6a6a68');
    g.fillRect(x0 + w / 2 - 0.8 * s, top + 19 * s, 1.6 * s, 1.6 * s);
    g.fillRect(x0 + w / 2 - 0.8 * s, fenceY - 19 * s, 1.6 * s, 1.6 * s);
  }
}

function drawBorder(g, env, st, rng) {
  const { W, s, cx } = env;
  const y0 = st.fenceY;
  // soil bed
  g.fillStyle = linear(g, 0, y0 - 6 * s, 0, y0 + 30 * s, [[0, '#4a3220'], [1, '#6a4a2c']]);
  g.beginPath();
  g.moveTo(0, y0 - 6 * s);
  for (let x = 0; x <= W + 20 * s; x += 20 * s) g.lineTo(x, y0 + 22 * s + Math.sin(x / (80 * s)) * 5 * s);
  g.lineTo(W, y0 - 6 * s);
  g.fill();
  // collect plants, sorted back to front
  const items = [];
  for (let x = rng.range(-10, 10) * s; x < W + 20 * s; x += rng.range(16, 30) * s) {
    const dc = Math.abs(x - cx);
    const calm = dc < 230 * s; // only low plants behind the opponent
    const y = y0 + rng.range(-4, 16) * s;
    const k = rng();
    if (calm) items.push({ kind: k < 0.5 ? 'lavender' : k < 0.8 ? 'rose' : 'daisy', x, y });
    else if (k < 0.24) items.push({ kind: 'lavender', x, y });
    else if (k < 0.44) items.push({ kind: 'rose', x, y });
    else if (k < 0.6) items.push({ kind: 'foxglove', x, y });
    else if (k < 0.72) items.push({ kind: 'delphinium', x, y });
    else if (k < 0.84) items.push({ kind: 'hollyhock', x, y });
    else items.push({ kind: 'daisy', x, y });
  }
  // sunflowers beside the shed and the greenhouse
  const sfx = [st.shedR + 30 * s, st.shedR + 60 * s, st.ghX - 30 * s, st.ghX - 64 * s, st.ghX + st.ghW + 30 * s];
  for (const x of sfx) items.push({ kind: 'sunflower', x, y: y0 + rng.range(4, 14) * s });
  items.sort((a, b) => a.y - b.y);
  for (const it of items) {
    const { x, y } = it;
    switch (it.kind) {
      case 'lavender': drawLavender(g, x, y, rng.range(40, 60) * s, rng, s); break;
      case 'rose':
        drawFoliage(g, x, y - 22 * s, rng.range(24, 34) * s, rng.range(20, 26) * s, rng, { dark: '#1f4a1c', mid: '#3a7a2c', light: '#7ab04a' },
          { leaf: 4 * s, max: 600, flowers: { colors: rng.pick([['#e8304a', '#c01a38', '#ff6a7a'], ['#ffb0c8', '#ff8aa8', '#fff0f4'], ['#fff2c0', '#ffe080', '#ffffff']]), density: 0.12, size: 1.6 } });
        break;
      case 'foxglove': drawSpike(g, x, y, rng.range(90, 130) * s, rng.pick(['#d870b8', '#f0a0d0', '#ffffff', '#b050a0']), rng, s, 'bell'); break;
      case 'delphinium': drawSpike(g, x, y, rng.range(90, 140) * s, rng.pick(['#4a6ad8', '#6a8af0', '#8a6ae0']), rng, s, 'star'); break;
      case 'hollyhock': drawSpike(g, x, y, rng.range(130, 170) * s, rng.pick(['#ff7aa0', '#e8405a', '#ffd0e0', '#f0e060']), rng, s, 'cup'); break;
      case 'sunflower': drawSunflower(g, x, y, rng.range(170, 230) * s, rng, s); break;
      default:
        for (let k = 0; k < 6; k++) {
          const px = x + rng.range(-14, 14) * s, py = y - rng.range(6, 30) * s;
          g.strokeStyle = css('#3a7a2c');
          g.lineWidth = 1 * s;
          g.beginPath();
          g.moveTo(px, y);
          g.lineTo(px, py);
          g.stroke();
          drawFlower(g, px, py, rng.range(4, 6) * s, rng.pick(['#ffffff', '#fff4a0', '#ffb070']), rng);
        }
    }
  }
}

function drawLavender(g, x, y, h, rng, s) {
  const n = 18;
  for (let i = 0; i < n; i++) {
    const a = (i / (n - 1) - 0.5) * 1.1 + rng.range(-0.08, 0.08);
    const l = h * rng.range(0.75, 1);
    const ex = x + Math.sin(a) * l, ey = y - Math.cos(a) * l;
    g.strokeStyle = css(mix('#6a8a5a', '#9ab08a', rng()));
    g.lineWidth = 1 * s;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.sin(a) * l * 0.3, y - l * 0.5, ex, ey);
    g.stroke();
    for (let k = 0; k < 6; k++) {
      const t = 0.72 + k * 0.05;
      const px = x + Math.sin(a) * l * t, py = y - Math.cos(a) * l * t;
      g.fillStyle = css(mix('#7a5ac8', '#b8a0f0', rng() * 0.7));
      g.beginPath();
      g.ellipse(px, py, 2 * s, 3 * s, a, 0, TAU);
      g.fill();
    }
  }
}

function drawSpike(g, x, y, h, color, rng, s, kind) {
  // leaves at the base
  for (let k = 0; k < 5; k++) {
    const a = rng.range(-1.2, 1.2);
    g.fillStyle = css(mix('#2f6a2a', '#5a9a3a', rng()));
    g.beginPath();
    g.ellipse(x + Math.sin(a) * 12 * s, y - 8 * s, 14 * s, 5 * s, a * 0.6, 0, TAU);
    g.fill();
  }
  const lean = rng.range(-8, 8) * s;
  g.strokeStyle = css('#3a6a2a');
  g.lineWidth = 2 * s;
  g.beginPath();
  g.moveTo(x, y);
  g.quadraticCurveTo(x, y - h * 0.5, x + lean, y - h);
  g.stroke();
  const n = Math.round(h / (7 * s));
  for (let i = n; i >= 0; i--) {
    const t = 0.35 + (i / n) * 0.65;
    const px = x + lean * t * t, py = y - h * t;
    const sz = (1 - t) * 1.3 + 0.35;
    if (t > 0.95) {
      g.fillStyle = css('#6a9a4a');
      g.beginPath();
      g.ellipse(px, py, 2 * s, 3.5 * s, 0, 0, TAU);
      g.fill();
      continue;
    }
    for (const side of [-1, 1]) {
      if (rng() < 0.2) continue;
      const c = mix(color, rng() < 0.5 ? '#ffffff' : darken(color, 0.4), rng() * 0.3);
      const bx = px + side * sz * 5 * s;
      if (kind === 'bell') {
        g.fillStyle = css(c);
        g.beginPath();
        g.ellipse(bx, py + 2 * s, 3.4 * s * sz + 1.5 * s, 5.5 * s * sz + 1.5 * s, side * 0.4, 0, TAU);
        g.fill();
        g.fillStyle = css(darken(c, 0.45));
        g.beginPath();
        g.arc(bx + side * 1 * s, py + 5 * s * sz + 1 * s, 1.4 * s, 0, TAU);
        g.fill();
      } else if (kind === 'cup') {
        g.fillStyle = css(c);
        g.beginPath();
        g.arc(bx, py, (4.5 * sz + 2) * s, 0, TAU);
        g.fill();
        g.fillStyle = css(lighten('#ffe080', 0.2));
        g.beginPath();
        g.arc(bx, py, 1.4 * s, 0, TAU);
        g.fill();
      } else {
        drawFlower(g, bx, py, (3.4 * sz + 1.4) * s, c, rng);
      }
    }
  }
}

function drawSunflower(g, x, y, h, rng, s) {
  const lean = rng.range(-10, 14) * s;
  const hx = x + lean, hy = y - h;
  g.strokeStyle = css('#4a7a2a');
  g.lineWidth = 4 * s;
  g.beginPath();
  g.moveTo(x, y);
  g.quadraticCurveTo(x - lean * 0.2, y - h * 0.5, hx, hy);
  g.stroke();
  for (let k = 0; k < 5; k++) {
    const t = 0.2 + k * 0.14, side = k % 2 ? 1 : -1;
    const lx = x + lean * t * t, ly = y - h * t;
    g.fillStyle = css(mix('#3a7a2a', '#6aa040', rng()));
    g.beginPath();
    g.moveTo(lx, ly);
    g.quadraticCurveTo(lx + side * 18 * s, ly - 14 * s, lx + side * 30 * s, ly + 2 * s);
    g.quadraticCurveTo(lx + side * 16 * s, ly + 8 * s, lx, ly);
    g.fill();
  }
  const r = rng.range(20, 26) * s;
  // petals: back ring darker, front ring brighter
  for (let ring = 0; ring < 2; ring++) {
    const n = 20;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + ring * 0.15;
      g.fillStyle = css(ring ? mix('#ffd22a', '#ffe870', rng()) : '#e0a010');
      g.beginPath();
      g.ellipse(hx + Math.cos(a) * r * 0.95, hy + Math.sin(a) * r * 0.85, r * 0.45, r * 0.16, a, 0, TAU);
      g.fill();
    }
  }
  g.fillStyle = radial(g, hx - r * 0.15, hy - r * 0.15, 0, r * 0.62, [[0, '#7a4a1a'], [0.7, '#4a2a10'], [1, '#2a1808']]);
  g.beginPath();
  g.ellipse(hx, hy, r * 0.58, r * 0.54, 0, 0, TAU);
  g.fill();
  g.fillStyle = css('#a07030', 0.7);
  for (let k = 0; k < 40; k++) {
    const a = k * 2.39996, d = Math.sqrt(k / 40) * r * 0.52;
    g.fillRect(hx + Math.cos(a) * d, hy + Math.sin(a) * d * 0.93, 1.2 * s, 1.2 * s);
  }
}

function drawAppleTree(g, env, st, rng) {
  const { s } = env;
  const tr0 = st.tree;
  const tk = tr0.k;
  // drawn in an unscaled local frame, then scaled about the trunk foot
  const tr = { x: tr0.x, y: tr0.y, cx: tr0.x + 80 * s, cy: tr0.y - 260 * s };
  g.save();
  g.translate(tr.x, tr.y);
  g.scale(tk, tk);
  g.translate(-tr.x, -tr.y);
  // trunk with a couple of main boughs
  const bark = { light: '#8a7058', mid: '#5f4a38', dark: '#3a2a20' };
  const tx = tr.x, ty = tr.y;
  g.fillStyle = css('#0a2a10', 0.3);
  g.beginPath();
  g.ellipse(tx + 30 * s, ty + 4 * s, 90 * s, 14 * s, 0, 0, TAU);
  g.fill();
  const bough = (x0, y0, x1, y1, w0, w1, bend) => {
    g.fillStyle = linear(g, x0 - w0, 0, x0 + w0, 0, [[0, bark.light], [0.5, bark.mid], [1, bark.dark]]);
    g.beginPath();
    g.moveTo(x0 - w0 / 2, y0);
    g.quadraticCurveTo((x0 + x1) / 2 + bend - w0 / 2, (y0 + y1) / 2, x1 - w1 / 2, y1);
    g.lineTo(x1 + w1 / 2, y1);
    g.quadraticCurveTo((x0 + x1) / 2 + bend + w0 / 2, (y0 + y1) / 2, x0 + w0 / 2, y0);
    g.fill();
  };
  bough(tx, ty, tx + 20 * s, ty - 170 * s, 44 * s, 30 * s, -20 * s);
  bough(tx + 20 * s, ty - 160 * s, tr.cx + 180 * s, tr.cy + 10 * s, 26 * s, 10 * s, 30 * s);
  bough(tx + 16 * s, ty - 160 * s, tr.cx - 120 * s, tr.cy - 40 * s, 24 * s, 9 * s, -10 * s);
  bough(tx + 18 * s, ty - 165 * s, tr.cx + 20 * s, tr.cy - 120 * s, 22 * s, 8 * s, 0);
  // bark texture
  g.strokeStyle = css('#2a1a10', 0.4);
  g.lineWidth = 1 * s;
  for (let k = 0; k < 14; k++) {
    const yy = ty - rng() * 160 * s;
    g.beginPath();
    g.moveTo(tx + rng.range(-16, 16) * s, yy);
    g.lineTo(tx + rng.range(-16, 16) * s, yy - rng.range(10, 30) * s);
    g.stroke();
  }
  // canopy: several overlapping leaf masses with blossom and apples
  const masses = [
    [tr.cx - 60 * s, tr.cy + 20 * s, 210 * s, 130 * s],
    [tr.cx + 140 * s, tr.cy + 40 * s, 150 * s, 100 * s],
    [tr.cx + 30 * s, tr.cy - 70 * s, 200 * s, 120 * s],
    [tr.cx - 140 * s, tr.cy - 90 * s, 170 * s, 110 * s],
  ];
  // ragged outline: small clumps around the edge of each mass
  const edge = [];
  for (const [x, y, rx, ry] of masses) {
    for (let k = 0; k < 9; k++) {
      const a = rng() * TAU;
      edge.push([x + Math.cos(a) * rx * 0.92, y + Math.sin(a) * ry * 0.9, rng.range(26, 46) * s]);
    }
  }
  const leafCol = { dark: '#22461e', mid: '#3f7a2e', light: '#8cc456' };
  const blossom = { colors: ['#fff4f6', '#ffd6e2', '#ffffff'], density: 0.04, size: 0.9 };
  for (const [x, y, r] of edge) drawFoliage(g, x, y, r, r * 0.8, rng, leafCol, { leaf: 6 * s, max: 300, flowers: blossom });
  for (const [x, y, rx, ry] of masses) drawFoliage(g, x, y, rx, ry, rng, leafCol, { leaf: 7 * s, max: 2400, flowers: blossom });
  // dappled sunlight on the canopy
  for (let k = 0; k < 40; k++) {
    const m = rng.pick(masses);
    const a = rng() * TAU, d = Math.sqrt(rng()) * 0.8;
    const x = m[0] + Math.cos(a) * m[2] * d - m[2] * 0.2, y = m[1] + Math.sin(a) * m[3] * d - m[3] * 0.3;
    g.fillStyle = css('#d8f08a', 0.18);
    g.beginPath();
    g.ellipse(x, y, rng.range(8, 20) * s, rng.range(5, 10) * s, rng() * 3, 0, TAU);
    g.fill();
  }
  // apples
  for (let k = 0; k < 46; k++) {
    const m = rng.pick(masses);
    const a = rng() * TAU, d = Math.sqrt(rng()) * 0.85;
    const x = m[0] + Math.cos(a) * m[2] * d, y = m[1] + Math.sin(a) * m[3] * d;
    const r = rng.range(5, 7.5) * s;
    g.fillStyle = radial(g, x - r * 0.35, y - r * 0.35, 0, r, [[0, '#ff8a6a'], [0.5, '#d8282a'], [1, '#7a1010']]);
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
    g.strokeStyle = css('#4a3020');
    g.lineWidth = 1 * s;
    g.beginPath();
    g.moveTo(x, y - r * 0.8);
    g.lineTo(x + 1 * s, y - r * 1.4);
    g.stroke();
  }
  // a bird box and a hanging lantern
  const bx = tx + 6 * s, by = ty - 120 * s;
  g.fillStyle = css('#8a5a3a');
  g.fillRect(bx - 12 * s, by - 26 * s, 24 * s, 28 * s);
  g.fillStyle = css('#5a3a24');
  g.beginPath();
  g.moveTo(bx - 15 * s, by - 24 * s);
  g.lineTo(bx, by - 36 * s);
  g.lineTo(bx + 15 * s, by - 24 * s);
  g.fill();
  g.fillStyle = css('#1a100a');
  g.beginPath();
  g.arc(bx, by - 14 * s, 4 * s, 0, TAU);
  g.fill();
  st.lantern = { x: tr.x + (tr.cx + 170 * s - tr.x) * tk, y: tr.y + (tr.cy + 90 * s - tr.y) * tk };
  // fallen apples on the lawn
  for (let k = 0; k < 6; k++) {
    const x = tx + rng.range(-30, 150) * s, y = ty + rng.range(4, 50) * s;
    g.fillStyle = radial(g, x - 2 * s, y - 2 * s, 0, 6 * s, [[0, '#ff9a6a'], [1, '#a01818']]);
    g.beginPath();
    g.arc(x, y, 5.5 * s, 0, TAU);
    g.fill();
  }
  g.restore();
}

function drawShed(g, env, st, rng) {
  const { s, cx } = env;
  const { hy } = st;
  const x1 = st.shedR, w = 290 * s, x0 = x1 - w, by = st.shedY;
  const wh = 165 * s, ph = 80 * s, xm = (x0 + x1) / 2;
  const k = 0.18;
  const back = (x, y) => [x + (cx - x) * k, y + (hy - y) * k];
  // ground shadow
  const [sbx, sby] = back(x1, by);
  g.fillStyle = css('#0a2a10', 0.3);
  g.beginPath();
  g.moveTo(x0, by);
  g.lineTo(x1, by);
  g.lineTo(sbx + 60 * s, sby + 20 * s);
  g.lineTo(x1 + 90 * s, by + 30 * s);
  g.lineTo(x0 + 40 * s, by + 26 * s);
  g.fill();
  // side wall (in shade)
  const bt = back(x1, by - wh);
  g.fillStyle = linear(g, x1, 0, sbx, 0, [[0, '#5a6a5a'], [1, '#3a4840']]);
  g.beginPath();
  g.moveTo(x1, by);
  g.lineTo(x1, by - wh);
  g.lineTo(bt[0], bt[1]);
  g.lineTo(sbx, sby);
  g.fill();
  g.strokeStyle = css('#2a3430', 0.6);
  g.lineWidth = 1 * s;
  for (let i = 1; i < 10; i++) {
    const t = i / 10;
    const ya = by - wh * t, [xb, yb] = back(x1, ya);
    g.beginPath();
    g.moveTo(x1, ya);
    g.lineTo(xb, yb);
    g.stroke();
  }
  // tools leaning on the side wall
  g.lineCap = 'round';
  g.strokeStyle = css('#8a6a40');
  g.lineWidth = 3 * s;
  for (const [dx, top] of [[10, 140], [26, 150]]) {
    g.beginPath();
    g.moveTo(x1 + dx * s + 14 * s, by + 4 * s);
    g.lineTo(x1 + dx * s, by - top * s);
    g.stroke();
  }
  g.strokeStyle = css('#6a6a6a');
  g.lineWidth = 2 * s;
  g.beginPath(); // rake head
  g.moveTo(x1 + 2 * s, by - 140 * s);
  g.lineTo(x1 + 20 * s, by - 142 * s);
  g.stroke();
  for (let q = 0; q < 6; q++) {
    g.beginPath();
    g.moveTo(x1 + 3 * s + q * 3.2 * s, by - 141 * s);
    g.lineTo(x1 + 3 * s + q * 3.2 * s, by - 133 * s);
    g.stroke();
  }
  g.fillStyle = linear(g, x1 + 34 * s, 0, x1 + 46 * s, 0, [[0, '#c8ccd0'], [1, '#7a7e84']]); // spade blade
  roundRect(g, x1 + 34 * s, by - 12 * s, 14 * s, 18 * s, 3 * s);
  g.fill();
  // roof slope (right, receding)
  const eave = 14 * s;
  const fe = [x1 + eave, by - wh + 6 * s], fp = [xm, by - wh - ph];
  const be = back(fe[0], fe[1]), bp = back(fp[0], fp[1]);
  g.fillStyle = linear(g, fp[0], fp[1], be[0], be[1], [[0, '#4a3a3a'], [1, '#2a2226']]);
  g.beginPath();
  g.moveTo(fp[0], fp[1]);
  g.lineTo(fe[0], fe[1]);
  g.lineTo(be[0], be[1]);
  g.lineTo(bp[0], bp[1]);
  g.fill();
  g.strokeStyle = css('#1a1418', 0.6);
  g.lineWidth = 1 * s;
  for (let i = 1; i < 8; i++) {
    const t = i / 8;
    g.beginPath();
    g.moveTo(fp[0] + (fe[0] - fp[0]) * t, fp[1] + (fe[1] - fp[1]) * t);
    g.lineTo(bp[0] + (be[0] - bp[0]) * t, bp[1] + (be[1] - bp[1]) * t);
    g.stroke();
  }
  // moss on the roof
  for (let i = 0; i < 30; i++) {
    const t = rng(), u = rng();
    const px = fp[0] + (fe[0] - fp[0]) * t + (bp[0] - fp[0]) * u, py = fp[1] + (fe[1] - fp[1]) * t + (bp[1] - fp[1]) * u;
    g.fillStyle = css('#6a8a3a', 0.6);
    g.beginPath();
    g.arc(px, py, rng.range(1.5, 4) * s, 0, TAU);
    g.fill();
  }
  // front gable face (sage green planks)
  g.save();
  g.beginPath();
  g.moveTo(x0, by);
  g.lineTo(x0, by - wh);
  g.lineTo(xm, by - wh - ph + 6 * s);
  g.lineTo(x1, by - wh);
  g.lineTo(x1, by);
  g.closePath();
  g.clip();
  const plank = 18 * s;
  for (let x = x0; x < x1; x += plank) {
    const c = mix('#8fae94', '#7a9a82', rng());
    g.fillStyle = linear(g, 0, by - wh - ph, 0, by, [[0, lighten(c, 0.12)], [1, darken(c, 0.12)]]);
    g.fillRect(x, by - wh - ph, plank, wh + ph);
    g.fillStyle = css('#3a4a40', 0.5);
    g.fillRect(x + plank - 1.2 * s, by - wh - ph, 1.2 * s, wh + ph);
    g.fillStyle = css('#ffffff', 0.12);
    g.fillRect(x, by - wh - ph, 1.2 * s, wh + ph);
    // knots and paint wear
    if (rng() < 0.5) {
      g.fillStyle = css('#5a6a58', 0.5);
      g.beginPath();
      g.ellipse(x + plank / 2, by - rng() * wh, 2 * s, 3 * s, 0, 0, TAU);
      g.fill();
    }
  }
  // sunlight warmth on the face
  g.fillStyle = linear(g, x0, 0, x1, 0, [[0, '#fff0b0', 0.18], [1, '#000000', 0.06]]);
  g.fillRect(x0, by - wh - ph, w, wh + ph);
  g.restore();
  // barge boards
  g.strokeStyle = css('#f2efe6');
  g.lineWidth = 7 * s;
  g.lineCap = 'square';
  g.beginPath();
  g.moveTo(x0 - eave, by - wh + 6 * s);
  g.lineTo(xm, by - wh - ph);
  g.lineTo(x1 + eave, by - wh + 6 * s);
  g.stroke();
  // corner boards
  g.fillStyle = css('#ece8de');
  g.fillRect(x0, by - wh, 8 * s, wh);
  g.fillRect(x1 - 8 * s, by - wh, 8 * s, wh);
  // door with Z brace
  const dx = x0 + 34 * s, dw = 86 * s, dh = 140 * s, dy = by - dh;
  g.fillStyle = linear(g, dx, 0, dx + dw, 0, [[0, '#4a6a8a'], [1, '#3a5672']]);
  g.fillRect(dx, dy, dw, dh);
  g.strokeStyle = css('#2a3a4a', 0.7);
  g.lineWidth = 1.2 * s;
  for (let x = dx + 14 * s; x < dx + dw; x += 14 * s) {
    g.beginPath();
    g.moveTo(x, dy);
    g.lineTo(x, by);
    g.stroke();
  }
  g.strokeStyle = css('#5a7a9a');
  g.lineWidth = 10 * s;
  g.lineCap = 'butt';
  g.beginPath();
  g.moveTo(dx, dy + 18 * s);
  g.lineTo(dx + dw, dy + 18 * s);
  g.moveTo(dx, by - 18 * s);
  g.lineTo(dx + dw, by - 18 * s);
  g.moveTo(dx + 4 * s, by - 22 * s);
  g.lineTo(dx + dw - 4 * s, dy + 22 * s);
  g.stroke();
  g.strokeStyle = css('#2a3440');
  g.lineWidth = 3 * s;
  for (const yy of [dy + 18 * s, by - 18 * s]) {
    g.beginPath();
    g.moveTo(dx - 4 * s, yy);
    g.lineTo(dx + 26 * s, yy);
    g.stroke();
  }
  g.fillStyle = css('#c8a040');
  g.beginPath();
  g.arc(dx + dw - 12 * s, dy + dh * 0.52, 4 * s, 0, TAU);
  g.fill();
  // horseshoe
  g.strokeStyle = css('#7a7a80');
  g.lineWidth = 3 * s;
  g.beginPath();
  g.arc(dx + dw / 2, dy - 12 * s, 7 * s, Math.PI * 0.1, Math.PI * 0.9, true);
  g.stroke();
  // window with gingham curtains and a window box
  const wx = x0 + 150 * s, ww = 100 * s, wy = by - 128 * s, whh = 66 * s;
  st.shedWin = { x: wx, y: wy, w: ww, h: whh };
  g.fillStyle = css('#f2efe6');
  g.fillRect(wx - 6 * s, wy - 6 * s, ww + 12 * s, whh + 12 * s);
  g.fillStyle = linear(g, wx, wy, wx + ww, wy + whh, [[0, '#a8c8e0'], [0.5, '#3a4a5a'], [1, '#2a3440']]);
  g.fillRect(wx, wy, ww, whh);
  // shelves with pots inside
  g.fillStyle = css('#6a4a2a');
  g.fillRect(wx, wy + whh * 0.62, ww, 3 * s);
  for (let k = 0; k < 4; k++) {
    g.fillStyle = css('#b8603a');
    g.fillRect(wx + 18 * s + k * 20 * s, wy + whh * 0.62 - 10 * s, 10 * s, 10 * s);
    g.fillStyle = css('#4a8a3a');
    g.beginPath();
    g.arc(wx + 23 * s + k * 20 * s, wy + whh * 0.62 - 13 * s, 6 * s, 0, TAU);
    g.fill();
  }
  for (const side of [0, 1]) {
    const cxw = side ? wx + ww - 16 * s : wx;
    g.fillStyle = css('#e8e0d8');
    g.beginPath();
    g.moveTo(cxw, wy);
    g.lineTo(cxw + 16 * s, wy);
    g.quadraticCurveTo(cxw + (side ? -4 : 20) * s, wy + whh * 0.6, cxw + 16 * s, wy + whh);
    g.lineTo(cxw, wy + whh);
    g.fill();
    g.fillStyle = css('#d84a4a', 0.5);
    for (let yy = wy; yy < wy + whh; yy += 6 * s) g.fillRect(cxw, yy, 16 * s, 2.5 * s);
  }
  g.fillStyle = css('#ffffff', 0.25);
  g.beginPath();
  g.moveTo(wx + 20 * s, wy);
  g.lineTo(wx + 40 * s, wy);
  g.lineTo(wx + 10 * s, wy + whh);
  g.lineTo(wx - 10 * s + 20 * s, wy + whh);
  g.fill();
  g.fillStyle = css('#f2efe6');
  g.fillRect(wx + ww / 2 - 2.5 * s, wy, 5 * s, whh);
  g.fillRect(wx, wy + whh / 2 - 2.5 * s, ww, 5 * s);
  // window box with trailing flowers
  g.fillStyle = linear(g, 0, wy + whh + 6 * s, 0, wy + whh + 26 * s, [[0, '#8a5a3a'], [1, '#5a3a24']]);
  g.fillRect(wx - 10 * s, wy + whh + 6 * s, ww + 20 * s, 20 * s);
  drawFoliage(g, wx + ww / 2, wy + whh + 4 * s, ww * 0.6, 12 * s, rng, { dark: '#24501e', mid: '#3f8a2e', light: '#86c450' },
    { leaf: 3.5 * s, max: 400, flowers: { colors: ['#e8304a', '#ff6aa0', '#ffffff', '#8a5ae0'], density: 0.3, size: 1.5 } });
  for (let k = 0; k < 7; k++) {
    const sx = wx - 6 * s + k * (ww + 12 * s) / 6;
    const l = rng.range(14, 34) * s;
    g.strokeStyle = css('#3f7a2e');
    g.lineWidth = 1.2 * s;
    g.beginPath();
    g.moveTo(sx, wy + whh + 20 * s);
    g.quadraticCurveTo(sx + 4 * s, wy + whh + 20 * s + l * 0.6, sx + 2 * s, wy + whh + 20 * s + l);
    g.stroke();
    drawFlower(g, sx + 2 * s, wy + whh + 20 * s + l, 3.5 * s, rng.pick(['#e8304a', '#ff6aa0', '#8a5ae0']), rng);
  }
  // climbing rose on the left corner
  for (let k = 0; k < 9; k++) {
    const y = by - k * 18 * s - 10 * s;
    drawFoliage(g, x0 + 4 * s + Math.sin(k) * 6 * s, y, 14 * s, 12 * s, rng, { dark: '#1f4a1c', mid: '#3a7a2c', light: '#7ab04a' },
      { leaf: 3 * s, max: 120, flowers: { colors: ['#ff8aa8', '#ffb0c8', '#e8406a'], density: 0.2, size: 1.8 } });
  }
  // water butt, watering can and stacked pots in front of the shed
  const bx = x1 + 60 * s, bby = by + 10 * s;
  g.fillStyle = linear(g, bx - 26 * s, 0, bx + 26 * s, 0, [[0, '#3a5a3a'], [0.4, '#5a8a5a'], [1, '#1a2a1a']]);
  roundRect(g, bx - 26 * s, bby - 78 * s, 52 * s, 78 * s, 8 * s);
  g.fill();
  g.fillStyle = css('#2a3a2a');
  for (const yy of [bby - 60 * s, bby - 20 * s]) g.fillRect(bx - 26 * s, yy, 52 * s, 4 * s);
  g.fillStyle = css('#1a2a1a');
  g.beginPath();
  g.ellipse(bx, bby - 78 * s, 26 * s, 6 * s, 0, 0, TAU);
  g.fill();
  drawWateringCan(g, x0 + 140 * s, by + 18 * s, 30 * s);
  for (let k = 0; k < 3; k++) {
    const px = x0 + 230 * s - k * 6 * s, py = by + 22 * s - k * 12 * s;
    g.fillStyle = linear(g, px - 14 * s, 0, px + 14 * s, 0, [[0, '#d8805a'], [1, '#8a3a1e']]);
    g.beginPath();
    g.moveTo(px - 14 * s, py - 18 * s);
    g.lineTo(px + 14 * s, py - 18 * s);
    g.lineTo(px + 10 * s, py);
    g.lineTo(px - 10 * s, py);
    g.fill();
    g.fillStyle = css('#c8704a');
    g.fillRect(px - 15 * s, py - 20 * s, 30 * s, 4 * s);
  }
}

function drawWateringCan(g, x, y, sz) {
  const u = sz / 30;
  g.fillStyle = linear(g, x - 14 * u, 0, x + 14 * u, 0, [[0, '#9ac0a0'], [0.4, '#d0e8d0'], [1, '#4a6a50']]);
  roundRect(g, x - 14 * u, y - 26 * u, 28 * u, 26 * u, 4 * u);
  g.fill();
  g.strokeStyle = css('#5a7a60');
  g.lineWidth = 3 * u;
  g.beginPath();
  g.moveTo(x + 12 * u, y - 8 * u);
  g.lineTo(x + 32 * u, y - 30 * u);
  g.stroke();
  g.beginPath();
  g.arc(x, y - 28 * u, 10 * u, Math.PI, 0);
  g.stroke();
  g.fillStyle = css('#4a6a50');
  g.beginPath();
  g.ellipse(x + 33 * u, y - 31 * u, 5 * u, 3 * u, -0.8, 0, TAU);
  g.fill();
}

function drawGreenhouse(g, env, st, rng) {
  const { s, cx } = env;
  const { hy } = st;
  const x0 = st.ghX, w = st.ghW, x1 = x0 + w, by = st.ghY;
  const wh = 120 * s, ph = 80 * s, xm = (x0 + x1) / 2;
  const k = 0.2;
  const back = (x, y) => [x + (cx - x) * k, y + (hy - y) * k];
  const frame = '#f4f2ec', frameD = '#b8b8b0';
  // left side wall, receding toward the centre
  const lb = back(x0, by), lt = back(x0, by - wh);
  g.fillStyle = linear(g, lb[0], 0, x0, 0, [[0, '#8ab0a8'], [1, '#b8d4d0']]);
  g.globalAlpha = 0.9;
  g.beginPath();
  g.moveTo(x0, by);
  g.lineTo(x0, by - wh);
  g.lineTo(lt[0], lt[1]);
  g.lineTo(lb[0], lb[1]);
  g.fill();
  g.globalAlpha = 1;
  // plants seen through the side glass
  for (let i = 0; i < 4; i++) {
    const t = (i + 0.5) / 4;
    const px = x0 + (lb[0] - x0) * t, py = by + (lb[1] - by) * t - 30 * s;
    drawFoliage(g, px, py, 18 * s * (1 - t * 0.2), 26 * s, rng, { dark: '#2a5a2a', mid: '#4a8a3a', light: '#8ac060' }, { leaf: 3 * s, max: 150 });
  }
  g.strokeStyle = css(frameD);
  g.lineWidth = 2.2 * s;
  for (let i = 0; i <= 4; i++) {
    const t = i / 4;
    const a = [x0 + (lb[0] - x0) * t, by + (lb[1] - by) * t], b = [x0 + (lt[0] - x0) * t, by - wh + (lt[1] - by + wh) * t];
    g.beginPath();
    g.moveTo(a[0], a[1]);
    g.lineTo(b[0], b[1]);
    g.stroke();
  }
  // roof slope (left), glass
  const fe = [x0 - 6 * s, by - wh], fp = [xm, by - wh - ph];
  const be = back(fe[0], fe[1]), bp = back(fp[0], fp[1]);
  g.fillStyle = linear(g, be[0], be[1], fp[0], fp[1], [[0, '#d8ecf0'], [1, '#a8c8d0']]);
  g.globalAlpha = 0.92;
  g.beginPath();
  g.moveTo(fp[0], fp[1]);
  g.lineTo(fe[0], fe[1]);
  g.lineTo(be[0], be[1]);
  g.lineTo(bp[0], bp[1]);
  g.fill();
  g.globalAlpha = 1;
  g.strokeStyle = css(frame);
  g.lineWidth = 2 * s;
  for (let i = 0; i <= 5; i++) {
    const t = i / 5;
    g.beginPath();
    g.moveTo(fe[0] + (fp[0] - fe[0]) * t, fe[1] + (fp[1] - fe[1]) * t);
    g.lineTo(be[0] + (bp[0] - be[0]) * t, be[1] + (bp[1] - be[1]) * t);
    g.stroke();
  }
  // front: interior first, then glass
  g.save();
  g.beginPath();
  g.moveTo(x0, by);
  g.lineTo(x0, by - wh);
  g.lineTo(xm, by - wh - ph);
  g.lineTo(x1, by - wh);
  g.lineTo(x1, by);
  g.closePath();
  g.clip();
  g.fillStyle = linear(g, 0, by - wh - ph, 0, by, [[0, '#cfe6e8'], [1, '#6a8a80']]);
  g.fillRect(x0, by - wh - ph, w, wh + ph);
  // staging bench with pots and tomato plants
  g.fillStyle = css('#8a6a48');
  g.fillRect(x0, by - 48 * s, w, 5 * s);
  for (let x = x0 + 20 * s; x < x1 - 10 * s; x += 34 * s) {
    g.fillStyle = css('#c0603a');
    g.fillRect(x - 8 * s, by - 60 * s, 16 * s, 12 * s);
    const tall = rng() < 0.55;
    drawFoliage(g, x, by - (tall ? 100 : 74) * s, 16 * s, (tall ? 38 : 16) * s, rng, { dark: '#2a5a24', mid: '#4a8a34', light: '#9ad060' }, { leaf: 3 * s, max: 200 });
    if (tall) {
      for (let q = 0; q < 5; q++) {
        g.fillStyle = css(rng() < 0.7 ? '#e8302a' : '#f0a030');
        g.beginPath();
        g.arc(x + rng.range(-12, 12) * s, by - rng.range(70, 130) * s, 3.4 * s, 0, TAU);
        g.fill();
      }
      g.strokeStyle = css('#a08a60');
      g.lineWidth = 1.2 * s;
      g.beginPath();
      g.moveTo(x, by - 60 * s);
      g.lineTo(x, by - 146 * s);
      g.stroke();
    }
  }
  // hanging basket
  drawFoliage(g, xm, by - wh - 10 * s, 18 * s, 12 * s, rng, { dark: '#2a5a24', mid: '#4a8a34', light: '#9ad060' },
    { leaf: 3 * s, max: 150, flowers: { colors: ['#ff6aa0', '#ffffff'], density: 0.3, size: 1.4 } });
  // glass tint + reflections
  g.fillStyle = css('#e8f6ff', 0.18);
  g.fillRect(x0, by - wh - ph, w, wh + ph);
  for (let i = 0; i < 5; i++) {
    const rx = x0 + rng() * w;
    g.fillStyle = css('#ffffff', rng.range(0.1, 0.25));
    g.beginPath();
    g.moveTo(rx, by - wh - ph);
    g.lineTo(rx + 26 * s, by - wh - ph);
    g.lineTo(rx - 50 * s, by);
    g.lineTo(rx - 76 * s, by);
    g.fill();
  }
  g.restore();
  // frame: dwarf brick wall, mullions, gable, door
  g.fillStyle = css('#a8583a');
  g.fillRect(x0, by - 24 * s, w, 24 * s);
  for (let r = 0; r < 4; r++) {
    for (let x = x0 + (r % 2) * 9 * s; x < x1; x += 18 * s) {
      g.fillStyle = css(mix('#b8603a', '#8a3a24', rng()));
      g.fillRect(x + 0.6 * s, by - 24 * s + r * 6 * s + 0.6 * s, Math.min(16.8 * s, x1 - x), 4.8 * s);
    }
  }
  g.strokeStyle = css(frame);
  g.lineWidth = 3 * s;
  g.lineCap = 'butt';
  g.beginPath();
  for (let i = 0; i <= 8; i++) {
    const x = x0 + (w * i) / 8;
    const topY = by - wh - ph * (1 - Math.abs((x - xm) / (w / 2)));
    g.moveTo(x, by - 24 * s);
    g.lineTo(x, topY);
  }
  g.moveTo(x0, by - wh);
  g.lineTo(x1, by - wh);
  g.moveTo(x0, by - 70 * s);
  g.lineTo(x1, by - 70 * s);
  g.stroke();
  g.lineWidth = 5 * s;
  g.beginPath();
  g.moveTo(x0 - 6 * s, by - wh);
  g.lineTo(xm, by - wh - ph - 3 * s);
  g.lineTo(x1 + 6 * s, by - wh);
  g.stroke();
  g.strokeStyle = css(frameD, 0.8);
  g.lineWidth = 1.2 * s;
  g.strokeRect(x0, by - wh, w, wh);
  // roof vent propped open
  g.fillStyle = css('#e0f0f4', 0.8);
  g.beginPath();
  g.moveTo(xm - 40 * s, by - wh - ph * 0.55);
  g.lineTo(xm - 4 * s, by - wh - ph - 2 * s);
  g.lineTo(xm - 2 * s, by - wh - ph - 16 * s);
  g.lineTo(xm - 44 * s, by - wh - ph * 0.55 - 14 * s);
  g.fill();
  g.strokeStyle = css(frame);
  g.lineWidth = 2 * s;
  g.stroke();
  // finial
  g.fillStyle = css(frame);
  g.beginPath();
  g.arc(xm, by - wh - ph - 8 * s, 5 * s, 0, TAU);
  g.fill();
}

function drawPond(g, env, st, rng) {
  const { s } = env;
  const p = st.pond;
  const { x, y, rx, ry } = p;
  // rim stones
  g.fillStyle = css('#0a2a10', 0.3);
  g.beginPath();
  g.ellipse(x + 10 * s, y + 8 * s, rx * 1.12, ry * 1.3, 0, 0, TAU);
  g.fill();
  // water
  g.save();
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, TAU);
  g.clip();
  g.fillStyle = linear(g, 0, y - ry, 0, y + ry, [[0, '#1a3a3a'], [0.35, '#3a7a8a'], [1, '#8ac8d8']]);
  g.fillRect(x - rx, y - ry, rx * 2, ry * 2);
  // sky reflection band
  g.fillStyle = linear(g, 0, y, 0, y + ry, [[0, '#cfe8f4', 0], [1, '#cfe8f4', 0.5]]);
  g.fillRect(x - rx, y, rx * 2, ry);
  // fountain reflection
  g.fillStyle = css('#a8a8a0', 0.35);
  g.fillRect(p.fx - 8 * s, p.fy, 16 * s, 40 * s);
  // lily pads
  for (let i = 0; i < 12; i++) {
    const a = rng() * TAU, d = Math.sqrt(rng()) * 0.85;
    const lx = x + Math.cos(a) * rx * d, ly = y + Math.sin(a) * ry * d;
    if (Math.abs(lx - p.fx) < 40 * s && Math.abs(ly - p.fy) < 16 * s) continue;
    const r = rng.range(12, 20) * s;
    const notch = rng() * TAU;
    g.fillStyle = css(mix('#3a7a2a', '#6aaa40', rng()));
    g.beginPath();
    g.moveTo(lx, ly);
    g.ellipse(lx, ly, r, r * 0.38, 0, notch + 0.35, notch + TAU - 0.35);
    g.closePath();
    g.fill();
    g.strokeStyle = css('#2a5a1a', 0.6);
    g.lineWidth = 0.8 * s;
    g.stroke();
    if (rng() < 0.35) {
      // water lily
      const fc = rng.pick(['#ffffff', '#ffc8dc', '#ff9ac0']);
      for (let k = 0; k < 8; k++) {
        const pa = (k / 8) * TAU;
        g.fillStyle = css(k % 2 ? fc : lighten(fc, 0.3));
        g.beginPath();
        g.ellipse(lx + Math.cos(pa) * 5 * s, ly - 3 * s + Math.sin(pa) * 2 * s, 5 * s, 2.4 * s, pa, 0, TAU);
        g.fill();
      }
      g.fillStyle = css('#ffd23a');
      g.beginPath();
      g.arc(lx, ly - 4 * s, 2.4 * s, 0, TAU);
      g.fill();
    }
  }
  g.restore();
  // stones around the edge
  const n = 34;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rng.range(-0.05, 0.05);
    const sx = x + Math.cos(a) * rx * 1.04, sy = y + Math.sin(a) * ry * 1.08;
    const r = rng.range(12, 18) * s * (0.8 + 0.4 * Math.max(0, Math.sin(a)));
    g.fillStyle = linear(g, 0, sy - r * 0.6, 0, sy + r * 0.6, [[0, mix('#d8d2c4', '#b8b0a0', rng())], [1, '#6a6458']]);
    g.beginPath();
    g.ellipse(sx, sy, r, r * 0.55, rng.range(-0.3, 0.3), 0, TAU);
    g.fill();
  }
  // irises and reeds at the right end
  for (let i = 0; i < 16; i++) {
    const bx = x + rx * rng.range(0.7, 1.1), byy = y - ry * rng.range(-0.2, 0.6);
    const h = rng.range(50, 110) * s, lean = rng.range(-14, 14) * s;
    g.strokeStyle = css(mix('#3a7a2a', '#7aaa4a', rng()));
    g.lineWidth = 2.4 * s;
    g.beginPath();
    g.moveTo(bx, byy);
    g.quadraticCurveTo(bx, byy - h * 0.5, bx + lean, byy - h);
    g.stroke();
    if (rng() < 0.3) {
      g.fillStyle = css('#6a2a10');
      roundRect(g, bx + lean * 0.8 - 2.5 * s, byy - h * 0.9, 5 * s, 18 * s, 2.5 * s);
      g.fill();
    } else if (rng() < 0.4) {
      drawFlower(g, bx + lean, byy - h, 7 * s, rng.pick(['#5a4ad8', '#7a5ae8', '#f0d040']), rng);
    }
  }
  // tiered stone fountain
  const fx = p.fx, fy = p.fy;
  const stone = (y0, y1, w0, w1) => {
    g.fillStyle = linear(g, fx - w0, 0, fx + w0, 0, [[0, '#e8e2d4'], [0.5, '#c8c0b0'], [1, '#7a7468']]);
    g.beginPath();
    g.moveTo(fx - w0, y0);
    g.lineTo(fx - w1, y1);
    g.lineTo(fx + w1, y1);
    g.lineTo(fx + w0, y0);
    g.fill();
  };
  stone(fy + 4 * s, fy - 60 * s, 14 * s, 8 * s);
  const bowl = (by, r) => {
    g.fillStyle = linear(g, 0, by - r * 0.2, 0, by + r * 0.45, [[0, '#e8e2d4'], [1, '#8a8478']]);
    g.beginPath();
    g.ellipse(fx, by, r, r * 0.22, 0, 0, Math.PI);
    g.quadraticCurveTo(fx - r * 0.6, by + r * 0.5, fx, by + r * 0.5);
    g.quadraticCurveTo(fx + r * 0.6, by + r * 0.5, fx + r, by);
    g.fill();
    g.fillStyle = css('#6aa8b8');
    g.beginPath();
    g.ellipse(fx, by, r * 0.92, r * 0.18, 0, 0, TAU);
    g.fill();
    g.strokeStyle = css('#f2eee4');
    g.lineWidth = 2 * s;
    g.beginPath();
    g.ellipse(fx, by, r, r * 0.22, 0, 0, TAU);
    g.stroke();
  };
  bowl(fy - 60 * s, 42 * s);
  stone(fy - 62 * s, fy - 96 * s, 6 * s, 4 * s);
  bowl(fy - 96 * s, 20 * s);
  g.fillStyle = css('#d8d2c4');
  g.beginPath();
  g.arc(fx, fy - 106 * s, 6 * s, 0, TAU);
  g.fill();
  p.top = [fx, fy - 112 * s];
  p.b1 = fy - 60 * s;
  p.b2 = fy - 96 * s;
}

function drawGnome(g, env, st) {
  const { s } = env;
  const x = st.gnomeX, y = st.pond.y + 10 * s;
  const u = 1.1 * s;
  g.fillStyle = css('#0a2a10', 0.3);
  g.beginPath();
  g.ellipse(x + 6 * u, y, 22 * u, 5 * u, 0, 0, TAU);
  g.fill();
  // boots, coat, belt, beard, face, hat
  g.fillStyle = css('#3a2a1a');
  g.fillRect(x - 12 * u, y - 6 * u, 10 * u, 6 * u);
  g.fillRect(x + 2 * u, y - 6 * u, 10 * u, 6 * u);
  g.fillStyle = linear(g, x - 16 * u, 0, x + 16 * u, 0, [[0, '#4a7ad8'], [1, '#2a4a9a']]);
  g.beginPath();
  g.moveTo(x - 16 * u, y - 6 * u);
  g.quadraticCurveTo(x - 16 * u, y - 40 * u, x, y - 42 * u);
  g.quadraticCurveTo(x + 16 * u, y - 40 * u, x + 16 * u, y - 6 * u);
  g.fill();
  g.fillStyle = css('#2a1a10');
  g.fillRect(x - 15 * u, y - 22 * u, 30 * u, 4 * u);
  g.fillStyle = css('#e8c040');
  g.fillRect(x - 3 * u, y - 23 * u, 6 * u, 6 * u);
  g.fillStyle = css('#f4f0e8');
  g.beginPath();
  g.moveTo(x - 10 * u, y - 44 * u);
  g.quadraticCurveTo(x - 8 * u, y - 22 * u, x, y - 18 * u);
  g.quadraticCurveTo(x + 8 * u, y - 22 * u, x + 10 * u, y - 44 * u);
  g.fill();
  g.fillStyle = css('#f4c0a0');
  g.beginPath();
  g.arc(x, y - 47 * u, 8 * u, 0, TAU);
  g.fill();
  g.fillStyle = css('#e88a7a');
  g.beginPath();
  g.arc(x + 1 * u, y - 45 * u, 3 * u, 0, TAU);
  g.fill();
  g.fillStyle = css('#1a1a1a');
  g.fillRect(x - 4 * u, y - 50 * u, 1.6 * u, 1.6 * u);
  g.fillRect(x + 3 * u, y - 50 * u, 1.6 * u, 1.6 * u);
  g.fillStyle = linear(g, x - 10 * u, 0, x + 10 * u, 0, [[0, '#f04a3a'], [1, '#a01a1a']]);
  g.beginPath();
  g.moveTo(x - 11 * u, y - 51 * u);
  g.quadraticCurveTo(x - 2 * u, y - 70 * u, x + 8 * u, y - 82 * u);
  g.quadraticCurveTo(x + 6 * u, y - 64 * u, x + 11 * u, y - 51 * u);
  g.fill();
  // fishing rod out over the pond
  g.strokeStyle = css('#6a4a2a');
  g.lineWidth = 2 * u;
  g.beginPath();
  g.moveTo(x + 10 * u, y - 26 * u);
  g.lineTo(x + 64 * u, y - 70 * u);
  g.stroke();
  g.strokeStyle = css('#ffffff', 0.6);
  g.lineWidth = 0.6 * u;
  g.beginPath();
  g.moveTo(x + 64 * u, y - 70 * u);
  g.quadraticCurveTo(x + 70 * u, y - 30 * u, x + 72 * u, y - 4 * u);
  g.stroke();
  g.fillStyle = css('#e8302a');
  g.beginPath();
  g.arc(x + 72 * u, y - 4 * u, 2.2 * u, 0, TAU);
  g.fill();
  // hands
  g.fillStyle = css('#f4c0a0');
  g.beginPath();
  g.arc(x + 10 * u, y - 26 * u, 3.5 * u, 0, TAU);
  g.fill();
}

function drawWheelbarrow(g, env, st, rng) {
  const { s, H } = env;
  const x = Math.max(90 * s, st.shedR - 120 * s), y = H - 40 * s;
  const u = 1.7 * s;
  g.fillStyle = css('#0a2a10', 0.3);
  g.beginPath();
  g.ellipse(x + 10 * u, y + 4 * u, 80 * u, 10 * u, 0, 0, TAU);
  g.fill();
  // handles and legs
  g.strokeStyle = css('#7a5a3a');
  g.lineWidth = 5 * u;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x - 80 * u, y - 46 * u);
  g.lineTo(x + 40 * u, y - 30 * u);
  g.moveTo(x - 20 * u, y - 34 * u);
  g.lineTo(x - 24 * u, y);
  g.stroke();
  // wheel
  g.fillStyle = css('#2a2a2a');
  g.beginPath();
  g.arc(x + 52 * u, y - 14 * u, 15 * u, 0, TAU);
  g.fill();
  g.fillStyle = css('#c03a2a');
  g.beginPath();
  g.arc(x + 52 * u, y - 14 * u, 6 * u, 0, TAU);
  g.fill();
  // tray
  g.fillStyle = linear(g, 0, y - 64 * u, 0, y - 24 * u, [[0, '#e04a3a'], [1, '#8a2018']]);
  g.beginPath();
  g.moveTo(x - 50 * u, y - 64 * u);
  g.lineTo(x + 56 * u, y - 60 * u);
  g.lineTo(x + 34 * u, y - 26 * u);
  g.lineTo(x - 30 * u, y - 28 * u);
  g.fill();
  g.fillStyle = css('#ffffff', 0.18);
  g.fillRect(x - 46 * u, y - 62 * u, 98 * u, 4 * u);
  // overflowing flowers
  drawFoliage(g, x + 2 * u, y - 68 * u, 52 * u, 20 * u, rng, { dark: '#24501e', mid: '#3f8a2e', light: '#86c450' },
    { leaf: 4 * u, max: 600, flowers: { colors: ['#ff6a3a', '#ffd23a', '#e8304a', '#ffffff', '#c86ae0'], density: 0.35, size: 1.6 } });
}

function drawCatBody(g, s, env) {
  const c = env.nc('#e8913a'), d = env.nc('#a8561a'), l = env.nc('#ffd8a0');
  const u = s;
  // sitting cat, seen from the side, facing left; origin at the fence top
  g.fillStyle = css('#000000', 0.18);
  g.beginPath();
  g.ellipse(2 * u, 1 * u, 22 * u, 3 * u, 0, 0, TAU);
  g.fill();
  // haunch + torso
  g.fillStyle = linear(g, -20 * u, -50 * u, 20 * u, 0, [[0, l], [0.45, c], [1, d]]);
  g.beginPath();
  g.ellipse(7 * u, -14 * u, 15 * u, 14 * u, 0, 0, TAU);
  g.fill();
  g.beginPath();
  g.ellipse(-3 * u, -26 * u, 12 * u, 18 * u, -0.25, 0, TAU);
  g.fill();
  // tabby stripes on haunch and back
  g.strokeStyle = css(d, 0.75);
  g.lineCap = 'round';
  g.lineWidth = 2.2 * u;
  for (let k = 0; k < 3; k++) {
    g.beginPath();
    g.arc(8 * u, -14 * u, (5 + k * 4) * u, -2.2, -0.9);
    g.stroke();
  }
  for (let k = 0; k < 3; k++) {
    g.beginPath();
    g.moveTo((2 + k * 3) * u, (-40 + k * 7) * u);
    g.quadraticCurveTo((7 + k * 3) * u, (-36 + k * 7) * u, (8 + k * 3) * u, (-30 + k * 7) * u);
    g.stroke();
  }
  // back paw
  g.fillStyle = css(env.nc('#fff4e8'));
  g.beginPath();
  g.ellipse(14 * u, -1.5 * u, 6 * u, 2.4 * u, 0, 0, TAU);
  g.fill();
  // chest
  g.fillStyle = css(env.nc('#fff4e8'));
  g.beginPath();
  g.ellipse(-8 * u, -22 * u, 7 * u, 12 * u, 0.2, 0, TAU);
  g.fill();
  // front paws
  g.fillStyle = css(c);
  g.fillRect(-12 * u, -14 * u, 7 * u, 14 * u);
  g.fillStyle = css(env.nc('#fff4e8'));
  g.beginPath();
  g.ellipse(-8.5 * u, -1.5 * u, 4.5 * u, 2.4 * u, 0, 0, TAU);
  g.fill();
  // head
  g.fillStyle = linear(g, -24 * u, -60 * u, 0, -36 * u, [[0, l], [1, c]]);
  g.beginPath();
  g.ellipse(-8 * u, -46 * u, 13 * u, 11.5 * u, 0, 0, TAU);
  g.fill();
  // ears
  for (const [ex, dir] of [[-17, -1], [-2, 1]]) {
    g.fillStyle = css(c);
    g.beginPath();
    g.moveTo(ex * u - 5 * u, -52 * u);
    g.lineTo(ex * u + dir * 2 * u, -64 * u);
    g.lineTo(ex * u + 6 * u, -54 * u);
    g.fill();
    g.fillStyle = css(env.nc('#f0a0a0'));
    g.beginPath();
    g.moveTo(ex * u - 2.5 * u, -53 * u);
    g.lineTo(ex * u + dir * 1.6 * u, -61 * u);
    g.lineTo(ex * u + 3.5 * u, -54 * u);
    g.fill();
  }
  // muzzle
  g.fillStyle = css(env.nc('#fff4e8'));
  g.beginPath();
  g.ellipse(-12 * u, -41 * u, 6 * u, 4 * u, 0, 0, TAU);
  g.fill();
  g.fillStyle = css(env.nc('#d86a7a'));
  g.beginPath();
  g.moveTo(-14 * u, -44 * u);
  g.lineTo(-10 * u, -44 * u);
  g.lineTo(-12 * u, -42 * u);
  g.fill();
  g.strokeStyle = css(env.nc('#ffffff'), 0.8);
  g.lineWidth = 0.6 * u;
  for (const k of [-1, 0, 1]) {
    g.beginPath();
    g.moveTo(-14 * u, -42 * u);
    g.lineTo(-28 * u, -43 * u + k * 3 * u);
    g.moveTo(-10 * u, -42 * u);
    g.lineTo(4 * u, -43 * u + k * 3 * u);
    g.stroke();
  }
}

function drawCat(g, env, st) {
  const { s, t } = env;
  const c = st.cat;
  const ck = st.catK;
  g.save();
  g.translate(c.x, c.y);
  g.scale(ck, ck);
  g.translate(-c.x, -c.y);
  // tail hangs over the fence front and swishes
  const sw = Math.sin(c.ph * 1.6) * 0.5 + Math.sin(c.ph * 0.7) * 0.3;
  g.strokeStyle = css(env.nc('#d0782a'));
  g.lineWidth = 6 * s;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(c.x + 16 * s, c.y - 6 * s);
  g.bezierCurveTo(c.x + 26 * s, c.y + 10 * s, c.x + 22 * s + sw * 10 * s, c.y + 30 * s, c.x + 18 * s + sw * 22 * s, c.y + 44 * s);
  g.stroke();
  g.strokeStyle = css(env.nc('#8a4a14'));
  g.lineWidth = 6.4 * s;
  g.beginPath();
  g.moveTo(c.x + 18 * s + sw * 22 * s, c.y + 44 * s);
  g.lineTo(c.x + 18 * s + sw * 24 * s, c.y + 48 * s);
  g.stroke();
  g.restore();
  drawSprite(g, st.catSprite, c.x, c.y);
  g.save();
  g.translate(c.x, c.y);
  g.scale(ck, ck);
  g.translate(-c.x, -c.y);
  // eyes (blink now and then)
  const hx = c.x - 8 * s, hy = c.y - 46 * s;
  const open = c.blink > 0 ? 1 : 0.1;
  for (const ex of [-6, 1]) {
    g.fillStyle = css(env.night ? '#e8f070' : env.nc('#7ab030'));
    g.beginPath();
    g.ellipse(hx + ex * s, hy - 2 * s, 2.4 * s, 2.4 * s * open, 0, 0, TAU);
    g.fill();
    if (open > 0.5) {
      g.fillStyle = css('#101010');
      g.beginPath();
      g.ellipse(hx + ex * s - 0.3 * s, hy - 2 * s, 0.7 * s, 2 * s, 0, 0, TAU);
      g.fill();
    }
  }
  if (env.night) {
    glow(g, hx - 6 * s, hy - 2 * s, 6 * s, '#e8f070', 0.5);
    glow(g, hx + 1 * s, hy - 2 * s, 6 * s, '#e8f070', 0.5);
  }
  g.restore();
  void t;
}

function drawFountainWater(g, env, st) {
  const { s, t } = env;
  const p = st.pond;
  if (!p.top) return;
  const [tx, ty] = p.top;
  g.save();
  // central jet
  g.strokeStyle = css(env.nc('#e8f8ff'), 0.7);
  g.lineWidth = 2.2 * s;
  g.beginPath();
  g.moveTo(tx, ty + 6 * s);
  g.lineTo(tx, ty - 24 * s - Math.sin(t * 9) * 2 * s);
  g.stroke();
  // droplets arcing into the top bowl and overflow curtains
  g.fillStyle = css(env.nc('#ffffff'), 0.8);
  for (const d of st.drops) {
    const dir = Math.cos(d.a);
    const x = tx + dir * 20 * s * d.t;
    const y = ty - 24 * s + (-40 * d.t + 60 * d.t * d.t) * s;
    if (y > p.b2) continue;
    g.fillRect(x - 0.8 * s, y - 0.8 * s, 1.6 * s, 1.6 * s);
  }
  // overflow sheets from the bowls
  for (const [by, r, drop] of [[p.b2, 20 * s, p.b1 - p.b2], [p.b1, 42 * s, p.fy - p.b1]]) {
    for (let k = 0; k < 9; k++) {
      const f = (k / 8) * 2 - 1;
      const x = p.fx + f * r * 0.98;
      const yb = by + Math.sqrt(Math.max(0, 1 - f * f)) * r * 0.22;
      const a = 0.25 + 0.2 * Math.sin(t * 8 + k * 1.7);
      g.strokeStyle = css(env.nc('#dff4ff'), a);
      g.lineWidth = 1.4 * s;
      g.beginPath();
      g.moveTo(x, yb);
      g.quadraticCurveTo(x + f * 6 * s, yb + drop * 0.3, x + f * 8 * s, by + drop - 2 * s);
      g.stroke();
    }
  }
  // ripples on the pond
  for (const r of st.ripples) {
    const k = r.a / 2.2;
    g.strokeStyle = css(env.nc('#ffffff'), (1 - k) * 0.5);
    g.lineWidth = 1 * s;
    g.beginPath();
    g.ellipse(r.x, r.y, (4 + k * 50) * s, (1.4 + k * 14) * s, 0, 0, TAU);
    g.stroke();
  }
  // sparkles on the water
  if (!env.night) {
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 12; i++) {
      const a = Math.sin(t * 2.3 + i * 1.9);
      if (a < 0.5) continue;
      const x = p.x + Math.sin(i * 7.1) * p.rx * 0.8, y = p.y + Math.cos(i * 3.3) * p.ry * 0.6;
      g.fillStyle = css('#fff8e0', (a - 0.5) * 1.6);
      g.fillRect(x - 3 * s, y - 0.5 * s, 6 * s, 1 * s);
    }
  }
  g.restore();
}

function drawButterfly(g, x, y, sz, flap, col, env) {
  const w = Math.abs(flap) * 0.85 + 0.15;
  const c0 = env.nc(col[0]), c1 = env.nc(col[1]);
  g.save();
  g.translate(x, y);
  g.rotate(Math.sin(flap * 0.5) * 0.15);
  for (const side of [-1, 1]) {
    g.save();
    g.scale(side * w, 1);
    g.fillStyle = css(c0);
    g.beginPath();
    g.ellipse(sz * 0.55, -sz * 0.35, sz * 0.6, sz * 0.45, -0.5, 0, TAU);
    g.fill();
    g.beginPath();
    g.ellipse(sz * 0.4, sz * 0.25, sz * 0.38, sz * 0.32, 0.5, 0, TAU);
    g.fill();
    g.fillStyle = css(c1);
    g.beginPath();
    g.arc(sz * 0.85, -sz * 0.55, sz * 0.14, 0, TAU);
    g.fill();
    g.restore();
  }
  g.fillStyle = css(env.nc('#2a2018'));
  g.beginPath();
  g.ellipse(0, 0, sz * 0.1, sz * 0.5, 0, 0, TAU);
  g.fill();
  g.restore();
}

function drawBee(g, x, y, sz, ph, env) {
  g.save();
  g.translate(x, y);
  g.fillStyle = css(env.nc('#ffffff'), 0.5);
  const fl = Math.abs(Math.sin(ph));
  g.beginPath();
  g.ellipse(-sz * 0.2, -sz * 0.9, sz * 0.7, sz * 0.4 * fl + sz * 0.1, -0.4, 0, TAU);
  g.ellipse(sz * 0.4, -sz * 0.9, sz * 0.7, sz * 0.4 * fl + sz * 0.1, 0.4, 0, TAU);
  g.fill();
  g.fillStyle = css(env.nc('#f2c020'));
  g.beginPath();
  g.ellipse(0, 0, sz, sz * 0.7, 0, 0, TAU);
  g.fill();
  g.fillStyle = css(env.nc('#1a1410'));
  g.fillRect(-sz * 0.3, -sz * 0.65, sz * 0.3, sz * 1.3);
  g.fillRect(sz * 0.3, -sz * 0.6, sz * 0.25, sz * 1.2);
  g.beginPath();
  g.arc(-sz * 0.9, 0, sz * 0.4, 0, TAU);
  g.fill();
  g.restore();
}

function drawBalloon(g, env, x, y, r) {
  const cols = ['#e8302a', '#f2c23a', '#2f6ab0', '#ffffff'];
  g.save();
  g.translate(x, y);
  // envelope with vertical gores
  g.beginPath();
  g.moveTo(0, r * 1.35);
  g.bezierCurveTo(-r * 1.4, r * 0.4, -r * 1.1, -r * 1.05, 0, -r * 1.05);
  g.bezierCurveTo(r * 1.1, -r * 1.05, r * 1.4, r * 0.4, 0, r * 1.35);
  g.save();
  g.clip();
  for (let i = 0; i < 8; i++) {
    g.fillStyle = css(env.nc(cols[i % cols.length]));
    g.fillRect(-r * 1.2 + i * r * 0.3, -r * 1.2, r * 0.3, r * 2.6);
  }
  g.fillStyle = radial(g, -r * 0.4, -r * 0.4, 0, r * 1.5, [[0, '#ffffff', 0.35], [0.5, '#ffffff', 0], [1, '#000000', 0.35]]);
  g.fillRect(-r * 1.4, -r * 1.4, r * 2.8, r * 2.8);
  g.restore();
  g.strokeStyle = css(env.nc('#5a4a3a'));
  g.lineWidth = 0.8 * env.s;
  g.beginPath();
  g.moveTo(-r * 0.25, r * 1.3);
  g.lineTo(-r * 0.2, r * 1.75);
  g.moveTo(r * 0.25, r * 1.3);
  g.lineTo(r * 0.2, r * 1.75);
  g.stroke();
  g.fillStyle = css(env.nc('#8a5a2a'));
  g.fillRect(-r * 0.22, r * 1.72, r * 0.44, r * 0.32);
  if (env.night) glow(g, 0, r * 1.4, r * 0.8, '#ffa040', 0.6);
  g.restore();
}

function drawBunting(g, env, st) {
  const { s, t } = env;
  const b = st.bunting;
  const wind = Math.sin(t * 0.9) * 0.5 + Math.sin(t * 2.1) * 0.25;
  const sag = b.sag * (1 + wind * 0.04);
  const pts = catenary(b.x0, b.y0, b.x1, b.y1, sag, 60);
  g.strokeStyle = css(env.nc('#f4f0e4'), 0.9);
  g.lineWidth = 1.4 * s;
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (const p of pts) g.lineTo(p[0], p[1]);
  g.stroke();
  const at = (u) => {
    const f = u * 60, i = Math.min(59, Math.floor(f)), k = f - i;
    return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k];
  };
  const fw = 13 * s, fh = 24 * s;
  for (const f of st.flags) {
    const [x, y] = at(f.t);
    const [x2, y2] = at(Math.min(1, f.t + 0.012));
    const ang = Math.atan2(y2 - y, x2 - x);
    const flutter = Math.sin(t * 3 + f.ph) * 0.12 + wind * 0.15;
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    g.fillStyle = css(env.nc(f.c));
    g.beginPath();
    g.moveTo(-fw, 0);
    g.lineTo(fw, 0);
    g.lineTo(Math.sin(flutter) * fh, fh * Math.cos(flutter));
    g.closePath();
    g.fill();
    g.fillStyle = css('#000000', 0.15);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(fw, 0);
    g.lineTo(Math.sin(flutter) * fh, fh * Math.cos(flutter));
    g.closePath();
    g.fill();
    g.restore();
  }
  // fairy lights between the flags
  const beat = env.beat();
  for (let i = 0; i < st.flags.length; i++) {
    const u = (i + 1) / st.flags.length;
    if (u >= 1) continue;
    const [x, y] = at(u);
    const tw = 0.8 + 0.2 * Math.sin(t * 2.4 + i);
    g.fillStyle = css(env.night ? '#fff0b0' : '#fff8e0');
    g.beginPath();
    g.arc(x, y + 3 * s, 2.4 * s, 0, TAU);
    g.fill();
    if (env.night) glow(g, x, y + 3 * s, (30 + beat * 6) * s * tw, i % 3 ? '#ffd27a' : '#ffb0d0', 0.85);
  }
  // jam-jar lantern hanging in the apple tree
  if (st.lantern) {
    const l = st.lantern;
    const sw = Math.sin(t * 1.1) * 4 * s;
    g.strokeStyle = css(env.nc('#4a4a4a'));
    g.lineWidth = 1 * s;
    g.beginPath();
    g.moveTo(l.x, l.y - 40 * s);
    g.lineTo(l.x + sw, l.y);
    g.stroke();
    g.fillStyle = css(env.night ? '#ffe0a0' : env.nc('#d8ecf0'), env.night ? 0.95 : 0.7);
    roundRect(g, l.x + sw - 7 * s, l.y, 14 * s, 18 * s, 3 * s);
    g.fill();
    g.fillStyle = css(env.nc('#8a8a8a'));
    g.fillRect(l.x + sw - 7.5 * s, l.y - 2 * s, 15 * s, 4 * s);
    if (env.night) glow(g, l.x + sw, l.y + 10 * s, 90 * s * (0.9 + 0.1 * Math.sin(t * 7)), '#ffb050', 0.9);
  }
}
