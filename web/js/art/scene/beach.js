// Tropical sandy beach in the bright midday sun.
// back = sky, sun, far island and ship, layered ocean, sand with wet band;
// mid = drifting clouds, sun glitter, sailboats, parasail, surfer, rolling
//       breakers, swash and foam over the sand, swimmers, distant strollers, kite;
// front = palm trunks, tiki beach bar, lifeguard tower, umbrellas, towels,
//         deck chair, sandcastle, shells, fire pit;
// top = swaying palm crowns, string lights, torch flames, lifeguard flag,
//       crabs, gulls, bonfire sparks at night.

import {
  css, mix, lighten, darken, linear, radial, glow, glowEllipse, makeSprite, drawSprite, drawCloud, drawPalmCrown,
  drawTrunk, drawBird, drawPerson, catenary, strokePts, roundRect, drawFoliage, drawFlower,
} from './kit.js';

const TAU = Math.PI * 2;

export default {
  id: 'beach',
  name: { en: 'Beach', sv: 'Stranden' },
  mood: 'day',
  vignette: 0.4,

  setup(env) {
    const { W, H, s, rng, cx } = env;
    const portrait = H > W;
    const hy = Math.round(H * (portrait ? 0.33 : 0.4));
    const shore = hy + (portrait ? 120 : 130) * s; // mean water line on the sand
    const st = { portrait, hy, shore };
    st.swashLen = 70 * s;
    st.sun = { x: portrait ? W * 0.78 : W * 0.7, y: H * (portrait ? 0.07 : 0.1) };
    st.moon = { x: portrait ? W * 0.72 : W * 0.62, y: H * (portrait ? 0.08 : 0.12) };
    // side anchors
    st.bar = { x1: portrait ? W * 0.3 : Math.min(cx - 400 * s, W * 0.29), by: shore + (portrait ? 150 : 170) * s };
    st.bar.x0 = st.bar.x1 - 400 * s;
    st.tower = { x: portrait ? W * 0.84 : Math.max(cx + 500 * s, W * 0.76), by: shore + 92 * s };
    st.fire = { x: portrait ? W * 0.2 : Math.min(W - 150 * s, st.tower.x + 160 * s), y: H - (portrait ? 230 : 110) * s };

    // palms: two clusters at the sides, leaning towards the centre
    st.palms = [];
    const half = Math.max(W / 2, 280 * s);
    const spots = portrait
      ? [[-1, 0.88, 0], [1, 0.95, 0]]
      : [[-1, 0.97, 0], [-1, 0.74, 1], [1, 0.95, 0], [1, 0.62, 1]];
    for (const [side, f, back] of spots) {
      const x = cx + side * half * f;
      const baseY = back ? shore + 64 * s : shore + 260 * s;
      const topY = Math.max(70 * s, hy - (back ? 210 : 290) * s + rng.range(-20, 20) * s);
      const size = (back ? 150 : 200) * s * rng.range(0.92, 1.08);
      st.palms.push({ x, baseY, topY, lean: -side * rng.range(70, 120) * s, size, ph: rng() * 6, sp: rng.range(0.5, 0.8), back });
    }
    st.palmSprites = st.palms.map((p) => p.back ? null :
      makeSprite(p.size * 2.6, p.size * 2.2, p.size * 1.3, p.size * 0.9, env.dpr, (g) => {
        drawPalmCrown(g, rng, p.size, { leaf: env.nc('#2f8a3a'), light: env.nc('#a8dc6a'), dark: env.nc('#14401e'), stem: env.nc('#6a9a40') }, { fronds: 18 });
        for (let k = 0; k < 5; k++) {
          const cx2 = (k - 2) * p.size * 0.055, cy2 = p.size * 0.06 + (k % 2) * p.size * 0.035;
          g.fillStyle = radial(g, cx2 - p.size * 0.015, cy2 - p.size * 0.015, 0, p.size * 0.05, [[0, env.nc('#a89a4a')], [1, env.nc('#4a3a1a')]]);
          g.beginPath();
          g.arc(cx2, cy2, p.size * 0.048, 0, TAU);
          g.fill();
        }
      }));

    // drifting clouds (the low cumulus bank on the horizon is baked)
    st.clouds = [];
    for (let i = 0; i < (portrait ? 3 : 4); i++) {
      const w = rng.range(170, 330) * s, h = w * rng.range(0.3, 0.42);
      const sp = makeSprite(w * 1.7, h * 2.3, w * 0.85, h * 2, env.dpr, (g) =>
        drawCloud(g, 0, 0, w, h, rng, { light: env.nc('#ffffff'), mid: env.nc('#f2f6fa'), shade: env.nc('#b4c4dc'), highlight: env.nc('#ffffff'), lightDir: 1 }));
      let x = ((i + rng.range(0, 0.6)) / 4) * (W + w) - w / 2;
      // keep the moon clear at the start (clouds still drift past it later)
      if (env.night && Math.abs(x - st.moon.x) < w * 0.7 + 60 * s) x = st.moon.x + (x < st.moon.x ? -1 : 1) * (w * 0.7 + 60 * s);
      st.clouds.push({ sp, w, x, y: rng.range(0.22, 0.62) * hy, v: rng.range(3, 7) * s });
    }
    st.glints = [];
    for (let i = 0; i < Math.round(220 * env.pm); i++) {
      const d = Math.pow(rng(), 1.5);
      const y = hy + 2 * s + d * (shore - hy - 30 * s);
      const spread = (20 + d * 260) * s;
      const sx = env.night ? st.moon.x : st.sun.x;
      st.glints.push({ x: sx + rng.range(-1, 1) * spread * Math.sqrt(rng()), y, ph: rng() * 6, sp: rng.range(2, 5), r: (1 + d * 3.5) * s });
    }
    st.boats = [
      { x: rng() * W, y: hy + 8 * s, L: 40 * s, v: 5 * s, sail: '#ffffff', hull: '#f4f4f0' },
      { x: rng() * W, y: hy + 22 * s, L: 56 * s, v: -7 * s, sail: '#ff7a5a', hull: '#2a4a7a' },
    ];
    st.para = { x: rng() * W, v: 14 * s, ph: 0 };
    st.surfer = { x: rng() * W, v: 40 * s, dir: 1, ph: 0 };
    // breakers roll towards the beach
    st.breakers = [];
    for (let k = 0; k < 4; k++) st.breakers.push({ p: k / 4, ph: rng() * 6 });
    st.swash = [{ ph: 0, seed: rng() * 6 }, { ph: 0.5, seed: rng() * 6 }];
    st.swimmers = [];
    for (let i = 0; i < (portrait ? 3 : 6); i++) {
      let x = rng() * W;
      if (Math.abs(x - cx) < 200 * s) x += 400 * s * rng.sign();
      st.swimmers.push({ x, y: rng.range(hy + 40 * s, shore - 30 * s), ph: rng() * 6, c: rng.pick(['#f24a3a', '#ffd23a', '#3a8af0', '#ffffff', '#2a2a2a']) });
    }
    st.walkers = [];
    for (let i = 0; i < 3; i++) st.walkers.push(newWalker(env, st, rng, true));
    st.gulls = [0, 1, 2, 3, 4].map(() => ({ x: rng() * W, y: rng.range(0.15, 0.7) * hy, v: rng.range(22, 40) * s * rng.sign(), ph: rng() * 6, glide: rng() * 6 }));
    st.kite = { x: portrait ? W * 0.66 : Math.min(cx + 380 * s, W * 0.7), y: hy * 0.3, ph: rng() * 6 };
    st.crabs = [];
    for (let i = 0; i < Math.max(1, Math.round(3 * env.pm)); i++) st.crabs.push(newCrab(env, st, rng));
    st.sparks = [];
    st.rng = rng;
    return st;
  },

  // ------------------------------------------------------------------ back
  bake(g, env, st) {
    const { W, H, s, rng } = env;
    const { hy, shore, sun } = st;
    g.fillStyle = linear(g, 0, 0, 0, hy, [[0, '#1662c8'], [0.45, '#3f9ee6'], [0.85, '#9ad8f2'], [1, '#e2f6f6']]);
    g.fillRect(0, 0, W, hy + 2);
    if (!env.night) {
      glow(g, sun.x, sun.y, 560 * s, '#fff6d0', 0.45);
      glow(g, sun.x, sun.y, 160 * s, '#ffffff', 0.85);
      glow(g, sun.x, sun.y, 44 * s, '#ffffff', 1, true);
    }
    // low cumulus bank sitting on the horizon
    for (let i = 0; i < (st.portrait ? 3 : 6); i++) {
      const w = rng.range(160, 360) * s, h = w * rng.range(0.28, 0.4);
      const x = ((i + rng.range(0.1, 0.9)) / (st.portrait ? 3 : 6)) * W;
      drawCloud(g, x, hy - rng.range(4, 26) * s, w, h, rng, { light: '#ffffff', mid: '#eef4fa', shade: '#b8cadc', highlight: '#ffffff', lightDir: 1, alpha: 0.95 });
    }
    // far island with palms on the left of the horizon
    const ix = W * (st.portrait ? 0.18 : 0.1), iw = 420 * s;
    g.fillStyle = linear(g, 0, hy - 40 * s, 0, hy, [[0, '#5f9a8a'], [1, '#7fb0a0']]);
    g.beginPath();
    g.moveTo(ix - iw / 2, hy + 1);
    g.bezierCurveTo(ix - iw * 0.3, hy - 10 * s, ix - iw * 0.2, hy - 46 * s, ix, hy - 44 * s);
    g.bezierCurveTo(ix + iw * 0.15, hy - 42 * s, ix + iw * 0.25, hy - 14 * s, ix + iw / 2, hy + 1);
    g.fill();
    for (let i = 0; i < 12; i++) {
      const px = ix - iw * 0.35 + i * iw * 0.06 + rng.range(-4, 4) * s;
      const py = hy - 10 * s - 30 * s * Math.sin(Math.PI * (i + 1) / 13);
      g.strokeStyle = css('#4a7a6a');
      g.lineWidth = 1.4 * s;
      g.beginPath();
      g.moveTo(px, py + 8 * s);
      g.quadraticCurveTo(px + 2 * s, py - 6 * s, px + 3 * s, py - 16 * s);
      g.stroke();
      g.fillStyle = css('#4a7a6a');
      for (let k = 0; k < 6; k++) {
        const a = Math.PI + (k / 5) * Math.PI;
        g.beginPath();
        g.ellipse(px + 3 * s + Math.cos(a) * 6 * s, py - 15 * s + Math.sin(a) * 2 * s + 3 * s, 6 * s, 1.4 * s, a, 0, TAU);
        g.fill();
      }
    }
    // lighthouse on the island
    const lx = ix + iw * 0.12, ly = hy - 40 * s;
    g.fillStyle = css('#f4f0ea');
    g.fillRect(lx - 3 * s, ly - 26 * s, 6 * s, 26 * s);
    g.fillStyle = css('#d84040');
    g.fillRect(lx - 3 * s, ly - 18 * s, 6 * s, 4 * s);
    g.fillRect(lx - 3 * s, ly - 8 * s, 6 * s, 4 * s);
    st.lighthouse = [lx, ly - 29 * s];
    g.fillStyle = css('#333');
    g.fillRect(lx - 3.5 * s, ly - 32 * s, 7 * s, 6 * s);
    // a cruise ship far out
    const sx = W * (st.portrait ? 0.7 : 0.58), sy = hy;
    g.fillStyle = css('#e8eef4');
    g.beginPath();
    g.moveTo(sx - 46 * s, sy - 8 * s);
    g.lineTo(sx + 50 * s, sy - 8 * s);
    g.lineTo(sx + 44 * s, sy);
    g.lineTo(sx - 42 * s, sy);
    g.fill();
    g.fillRect(sx - 34 * s, sy - 14 * s, 62 * s, 6 * s);
    g.fillRect(sx - 22 * s, sy - 19 * s, 40 * s, 5 * s);
    g.fillStyle = css('#2a4a7a');
    g.fillRect(sx - 44 * s, sy - 4 * s, 90 * s, 2 * s);
    g.fillStyle = css('#d84a3a');
    g.fillRect(sx + 4 * s, sy - 26 * s, 7 * s, 7 * s);
    g.fillStyle = css('#5a6a7a', 0.6);
    for (let k = 0; k < 14; k++) g.fillRect(sx - 32 * s + k * 4.4 * s, sy - 12 * s, 2 * s, 1.6 * s);
    // horizon haze
    g.fillStyle = linear(g, 0, hy - 50 * s, 0, hy + 4 * s, [[0, '#e8f8f8', 0], [1, '#e8f8f8', 0.5]]);
    g.fillRect(0, hy - 50 * s, W, 54 * s);
    // ocean
    const sea = shore + 10 * s;
    g.fillStyle = linear(g, 0, hy, 0, sea, [[0, '#0d4c8c'], [0.25, '#0f6aa8'], [0.6, '#14a0b8'], [0.86, '#2ec8c0'], [1, '#7ae4d0']]);
    g.fillRect(0, hy, W, sea - hy);
    g.fillStyle = linear(g, 0, hy, 0, hy + 24 * s, [[0, '#d8f0f4', 0.5], [1, '#d8f0f4', 0]]);
    g.fillRect(0, hy, W, 24 * s);
    // dark reef patches and sandbars under the turquoise
    for (let i = 0; i < 10; i++) {
      const y = rng.range(hy + (shore - hy) * 0.45, shore - 20 * s);
      const d = (y - hy) / (shore - hy);
      const x = rng() * W, rx = rng.range(60, 200) * s * d, ry = rx * 0.12;
      g.fillStyle = radial(g, x, y, 0, rx, [[0, rng() < 0.5 ? '#0a5a6a' : '#9ae8d8', 0.35], [1, '#0a5a6a', 0]]);
      g.save();
      g.translate(x, y);
      g.scale(1, ry / rx);
      g.translate(-x, -y);
      g.fillRect(x - rx, y - rx, rx * 2, rx * 2);
      g.restore();
    }
    // swell lines
    for (let i = 0; i < 110; i++) {
      const d = rng();
      const y = hy + 3 * s + d * d * (shore - hy - 24 * s);
      const len = (16 + d * 160) * s;
      const x = rng() * W;
      g.strokeStyle = css(rng() < 0.5 ? '#0a3f74' : '#a8f0f0', 0.18 + d * 0.22);
      g.lineWidth = (0.6 + d * 1.8) * s;
      g.beginPath();
      g.moveTo(x - len / 2, y);
      g.quadraticCurveTo(x, y - 2.5 * s * d, x + len / 2, y);
      g.stroke();
    }
    // sand
    g.fillStyle = linear(g, 0, shore - 10 * s, 0, H, [[0, '#e0c290'], [0.12, '#f2dcae'], [0.6, '#f6e2b8'], [1, '#e8cc98']]);
    g.beginPath();
    g.moveTo(0, H);
    for (let x = 0; x <= W + 20 * s; x += 20 * s) g.lineTo(x, shore - 6 * s + Math.sin(x / (140 * s)) * 4 * s);
    g.lineTo(W, H);
    g.fill();
    // wet sand band
    g.fillStyle = linear(g, 0, shore - 6 * s, 0, shore + st.swashLen + 20 * s, [[0, '#a8946c', 0.85], [0.5, '#c8ae80', 0.6], [1, '#d8c090', 0]]);
    g.fillRect(0, shore - 6 * s, W, st.swashLen + 26 * s);
    // ripple marks and wind texture
    for (let i = 0; i < 260; i++) {
      const y = rng.range(shore + st.swashLen, H);
      const d = (y - shore) / (H - shore);
      const x = rng() * W, len = (14 + d * 60) * s;
      g.strokeStyle = css(rng() < 0.5 ? '#c8a874' : '#fff4d8', 0.35);
      g.lineWidth = (0.8 + d * 1.2) * s;
      g.beginPath();
      g.moveTo(x - len / 2, y);
      g.quadraticCurveTo(x, y - (2 + d * 3) * s, x + len / 2, y);
      g.stroke();
    }
    const nDots = Math.min(9000, (W * (H - shore)) / (14 * s * s));
    for (let i = 0; i < nDots; i++) {
      const y = rng.range(shore, H);
      const d = (y - shore) / (H - shore);
      g.fillStyle = css(rng() < 0.5 ? '#b89868' : '#fffaf0', 0.45);
      const r = (0.8 + d * 1.4) * s;
      g.fillRect(rng() * W, y, r, r);
    }
    // footprints wandering along the beach
    let fx = -20 * s, fy = shore + st.swashLen + 40 * s;
    for (let k = 0; fx < W + 20 * s; k++) {
      const d = (fy - shore) / (H - shore);
      const side = k % 2 ? 1 : -1;
      g.fillStyle = css('#b8945e', 0.45);
      g.beginPath();
      g.ellipse(fx, fy + side * 4 * s * (1 + d), (3 + d * 4) * s, (1.4 + d * 2) * s, 0.1, 0, TAU);
      g.fill();
      fx += (16 + d * 14) * s;
      fy += Math.sin(k * 0.21) * 3 * s;
    }
    env.grade(g);
    if (env.night) {
      for (let i = 0; i < 260; i++) {
        const x = rng() * W, y = Math.pow(rng(), 1.3) * (hy - 30 * s);
        const r = rng.range(0.4, 1.5) * s;
        g.fillStyle = css('#ffffff', rng.range(0.4, 1));
        g.fillRect(x, y, r, r);
      }
      // milky way band
      g.save();
      g.translate(W * 0.3, 0);
      g.rotate(0.5);
      g.fillStyle = linear(g, -90 * s, 0, 90 * s, 0, [[0, '#b0c0ff', 0], [0.5, '#b0c0ff', 0.12], [1, '#b0c0ff', 0]]);
      g.fillRect(-90 * s, -100 * s, 180 * s, hy * 1.6);
      g.restore();
      const m = st.moon;
      glow(g, m.x, m.y, 320 * s, '#8ea8ff', 0.35);
      glow(g, m.x, m.y, 90 * s, '#e8eeff', 0.6);
      g.fillStyle = radial(g, m.x - 8 * s, m.y - 8 * s, 0, 36 * s, [[0, '#ffffff'], [1, '#d8e0f0']]);
      g.beginPath();
      g.arc(m.x, m.y, 32 * s, 0, TAU);
      g.fill();
      g.fillStyle = css('#b8c4dc', 0.55);
      for (const [dx, dy, r] of [[-10, -6, 7], [9, 7, 5], [5, -13, 3.5], [-4, 13, 4]]) {
        g.beginPath();
        g.arc(m.x + dx * s, m.y + dy * s, r * s, 0, TAU);
        g.fill();
      }
      if (st.lighthouse) glow(g, st.lighthouse[0], st.lighthouse[1], 14 * s, '#fff0b0', 0.9);
      // cruise ship lights
      const shx = W * (st.portrait ? 0.7 : 0.58);
      for (let k = 0; k < 14; k++) glow(g, shx - 32 * s + k * 4.4 * s, hy - 11 * s, 4 * s, '#ffe0a0', 0.8);
    }
  },

  // ----------------------------------------------------------------- front
  bakeFront(g, env, st) {
    const { W, H, s, rng, cx } = env;
    const { shore } = st;
    // palm trunks (back ones first)
    const palms = [...st.palms].sort((a, b) => a.baseY - b.baseY);
    for (const p of palms) {
      g.fillStyle = css('#6a4a20', 0.25);
      g.beginPath();
      g.ellipse(p.x + 40 * s, p.baseY + 4 * s, 80 * s, 12 * s, 0, 0, TAU);
      g.fill();
      drawTrunk(g, p.x, p.baseY, p.x + p.lean, p.topY, (p.back ? 26 : 36) * s, (p.back ? 15 : 20) * s,
        { light: '#c8a87a', mid: '#9a7a50', dark: '#5a4028' }, { bend: -p.lean * 0.6, rings: 2, bulge: true });
      if (p.back) {
        // distant palms: crown baked (only the near ones sway)
        g.save();
        g.translate(p.x + p.lean, p.topY);
        drawPalmCrown(g, rng, p.size, { leaf: '#2f8a3a', light: '#a8dc6a', dark: '#14401e', stem: '#6a9a40' }, { fronds: 16 });
        g.restore();
      }
      // sand heaped around the foot, and a fallen coconut
      g.fillStyle = radial(g, p.x, p.baseY, 0, 40 * s, [[0, '#c8a470', 0.7], [1, '#c8a470', 0]]);
      g.beginPath();
      g.ellipse(p.x, p.baseY, 40 * s, 10 * s, 0, 0, TAU);
      g.fill();
      const ccx = p.x + (p.lean > 0 ? 34 : -34) * s * (p.back ? 0.7 : 1), ccr = (p.back ? 6 : 9) * s;
      g.fillStyle = radial(g, ccx - ccr * 0.4, p.baseY - ccr * 0.4, 0, ccr * 1.2, [[0, '#a8904a'], [1, '#4a3a1a']]);
      g.beginPath();
      g.ellipse(ccx, p.baseY + 2 * s, ccr, ccr * 0.85, 0, 0, TAU);
      g.fill();
    }
    drawBar(g, env, st, rng);
    drawTower(g, env, st, rng);
    // dune grass tufts at the far sides
    for (let x = 0; x < W; x += rng.range(20, 60) * s) {
      if (Math.abs(x - cx) < Math.max(W * 0.36, 300 * s) || rng() < 0.4) continue;
      const y = rng.range(shore + 100 * s, H);
      const d = (y - shore) / (H - shore);
      drawTuft(g, x, y, (20 + d * 40) * s, rng, s);
    }
    // umbrellas, towels, chair, cooler
    const um = [];
    if (!st.portrait) um.push({ x: st.bar.x1 + 70 * s, y: H - 120 * s, c: ['#e8303a', '#ffffff'], r: 120 * s });
    um.push({ x: Math.min(W - 60 * s, st.tower.x - (st.portrait ? 30 : 120) * s), y: H - (st.portrait ? 210 : 150) * s, c: ['#2a7ad8', '#ffe04a'], r: 130 * s });
    for (const u of um) drawTowel(g, u.x - u.r * 0.3, u.y + 34 * s, 120 * s, 50 * s, rng.pick([['#ff7a3a', '#ffd23a'], ['#3ac0b0', '#ffffff'], ['#e83a8a', '#ffffff']]), s);
    if (um[0]) drawDeckChair(g, um[0].x + 50 * s, um[0].y + 20 * s, s);
    for (const u of um) drawUmbrella(g, u.x, u.y, u.r, u.c, s, env);
    drawCooler(g, (um[1] || um[0]).x + 80 * s, (um[1] || um[0]).y + 40 * s, s);
    // sandcastle with bucket and spade
    const scx = st.portrait ? W * 0.12 : Math.max(120 * s, st.bar.x1 - 120 * s), scy = H - (st.portrait ? 60 : 50) * s;
    drawSandcastle(g, scx, scy, s);
    // beach ball
    const bx = st.portrait ? W * 0.3 : st.bar.x1 + 200 * s, byy = H - 60 * s;
    g.fillStyle = css('#000000', 0.2);
    g.beginPath();
    g.ellipse(bx + 10 * s, byy + 22 * s, 30 * s, 6 * s, 0, 0, TAU);
    g.fill();
    const bc = ['#e8303a', '#ffffff', '#2a7ad8', '#ffffff', '#ffd23a', '#ffffff'];
    for (let k = 0; k < 6; k++) {
      g.fillStyle = css(bc[k]);
      g.beginPath();
      g.moveTo(bx, byy);
      g.arc(bx, byy, 24 * s, (k / 6) * TAU - 0.4, ((k + 1) / 6) * TAU - 0.4);
      g.fill();
    }
    g.fillStyle = radial(g, bx - 8 * s, byy - 8 * s, 0, 26 * s, [[0, '#ffffff', 0.5], [0.5, '#ffffff', 0], [1, '#000000', 0.3]]);
    g.beginPath();
    g.arc(bx, byy, 24 * s, 0, TAU);
    g.fill();
    // shells & starfish scattered on the sand
    for (let i = 0; i < 40; i++) {
      const y = rng.range(shore + st.swashLen * 0.6, H);
      const d = (y - shore) / (H - shore);
      let x = rng() * W;
      if (Math.abs(x - cx) < 200 * s && rng() < 0.6) x += 400 * s * rng.sign();
      const r = (3 + d * 7) * s;
      const k = rng();
      if (k < 0.2) drawStarfish(g, x, y, r * 1.5, rng.pick(['#f07a3a', '#e8503a', '#f0a050']), rng);
      else if (k < 0.6) drawScallop(g, x, y, r, rng.pick(['#fff0e0', '#f8c8b0', '#f0d8c0', '#e8a890']));
      else {
        g.fillStyle = linear(g, x - r, y - r, x + r, y + r, [[0, '#fff8f0'], [1, '#c8a890']]);
        g.beginPath();
        g.ellipse(x, y, r, r * 0.45, rng.range(-0.6, 0.6), 0, TAU);
        g.fill();
        g.strokeStyle = css('#a88870', 0.6);
        g.lineWidth = 0.6 * s;
        g.stroke();
      }
    }
    // fire pit (lit at night)
    const f = st.fire;
    g.fillStyle = css('#000000', 0.25);
    g.beginPath();
    g.ellipse(f.x, f.y + 6 * s, 60 * s, 12 * s, 0, 0, TAU);
    g.fill();
    for (let k = 0; k < 11; k++) {
      const a = (k / 11) * TAU;
      g.fillStyle = linear(g, 0, f.y - 8 * s, 0, f.y + 8 * s, [[0, '#a8a098'], [1, '#5a5450']]);
      g.beginPath();
      g.ellipse(f.x + Math.cos(a) * 46 * s, f.y + Math.sin(a) * 12 * s, 12 * s, 7 * s, 0, 0, TAU);
      g.fill();
    }
    g.strokeStyle = css('#4a2a14');
    g.lineCap = 'round';
    g.lineWidth = 9 * s;
    for (const [a, b] of [[-30, 20], [30, -18], [-20, -10]]) {
      g.beginPath();
      g.moveTo(f.x + a * s, f.y + 4 * s);
      g.lineTo(f.x + b * s, f.y - 14 * s);
      g.stroke();
    }
    g.fillStyle = css(env.night ? '#ff7a2a' : '#3a2a20');
    g.beginPath();
    g.ellipse(f.x, f.y, 26 * s, 6 * s, 0, 0, TAU);
    g.fill();
    // sun warmth / shade gradient
    if (!env.night) {
      g.fillStyle = linear(g, W, 0, 0, H, [[0, '#fff0c0', 0.1], [0.6, '#fff0c0', 0], [1, '#402010', 0.1]]);
      g.fillRect(0, shore, W, H - shore);
    }
    env.grade(g);
    if (env.night) {
      glowEllipse(g, f.x, f.y - 10 * s, 260 * s, 120 * s, '#ff8a30', 0.35);
      const b = st.bar;
      glowEllipse(g, (b.x0 + b.x1) / 2, b.by - 90 * s, 300 * s, 140 * s, '#ffb050', 0.35);
    }
  },

  update(dt, env, st) {
    const { W, H, s } = env;
    const rng = st.rng;
    for (const c of st.clouds) {
      c.x += c.v * dt;
      if (c.x - c.w > W) c.x = -c.w;
    }
    for (const p of st.palms) p.ph += dt * p.sp;
    for (const b of st.boats) {
      b.x += b.v * dt;
      if (b.x > W + 80 * s) b.x = -80 * s;
      if (b.x < -80 * s) b.x = W + 80 * s;
    }
    st.para.x += st.para.v * dt;
    st.para.ph += dt;
    if (st.para.x > W + 300 * s) st.para.x = -200 * s;
    const sf = st.surfer;
    sf.x += sf.v * sf.dir * dt;
    sf.ph += dt;
    if (sf.x > W + 60 * s) sf.x = -60 * s;
    for (const b of st.breakers) {
      b.p += dt * 0.055;
      if (b.p > 1) b.p -= 1;
    }
    for (const w of st.swash) {
      w.ph += dt / 8;
      if (w.ph > 1) { w.ph -= 1; w.seed = rng() * 6; }
    }
    for (const sw of st.swimmers) sw.ph += dt;
    for (let i = 0; i < st.walkers.length; i++) {
      const w = st.walkers[i];
      w.x += w.v * dt;
      w.ph += dt * 5.5;
      if (w.x < -60 * s || w.x > W + 60 * s) st.walkers[i] = newWalker(env, st, rng, false);
    }
    for (const b of st.gulls) {
      b.x += b.v * dt;
      b.glide += dt * 0.6;
      b.ph += dt * (Math.sin(b.glide) > 0.3 ? 0.6 : 7);
      if (b.x > W + 30 * s) b.x = -30 * s;
      if (b.x < -30 * s) b.x = W + 30 * s;
    }
    st.kite.ph += dt;
    for (let i = 0; i < st.crabs.length; i++) {
      const c = st.crabs[i];
      c.t += dt;
      // scuttle in bursts
      const go = Math.sin(c.t * 1.3 + c.ph) > -0.2 ? 1 : 0;
      c.x += c.v * go * dt;
      c.walk += dt * 14 * go;
      if (c.x < -40 * s || c.x > W + 40 * s) st.crabs[i] = newCrab(env, st, rng);
    }
    if (env.night) {
      if (st.sparks.length < 40 * env.pm && rng() < dt * 14) {
        st.sparks.push({ x: st.fire.x + rng.range(-14, 14) * s, y: st.fire.y - 20 * s, vx: rng.range(-10, 10) * s, vy: -rng.range(40, 90) * s, a: 0, l: rng.range(1, 2.4) });
      }
      for (const p of st.sparks) {
        p.a += dt;
        p.x += (p.vx + Math.sin(p.a * 5) * 10 * s) * dt;
        p.y += p.vy * dt;
      }
      st.sparks = st.sparks.filter((p) => p.a < p.l);
    }
    void H;
  },

  drawMid(g, env, st) {
    const { W, s, t } = env;
    const { hy, shore } = st;
    for (const c of st.clouds) drawSprite(g, c.sp, c.x, c.y);
    // parasail: boat on the water towing a chute
    const pa = st.para;
    const pby = hy + 30 * s, pcx = pa.x - 220 * s, pcy = hy * 0.45 + Math.sin(pa.ph * 0.5) * 8 * s;
    g.strokeStyle = css(env.nc('#ffffff'), 0.6);
    g.lineWidth = 0.8 * s;
    g.beginPath();
    g.moveTo(pa.x - 10 * s, pby - 4 * s);
    g.quadraticCurveTo(pcx + 120 * s, pcy + 140 * s, pcx, pcy + 32 * s);
    g.stroke();
    drawParachute(g, pcx, pcy, 30 * s, env);
    drawSpeedboat(g, pa.x, pby, 26 * s, env, t);
    // sun glitter / moon path
    g.save();
    g.globalCompositeOperation = 'lighter';
    const gc = env.night ? '#c8d8ff' : '#fff8e0';
    for (const gl of st.glints) {
      const a = Math.sin(t * gl.sp + gl.ph);
      if (a <= 0.25) continue;
      g.fillStyle = css(gc, (a - 0.25) * (env.night ? 0.7 : 0.95));
      g.fillRect(gl.x - gl.r * 1.6, gl.y - gl.r * 0.22, gl.r * 3.2, gl.r * 0.45);
    }
    g.restore();
    for (const b of st.boats) drawSailboat(g, b.x, b.y + Math.sin(t * 1.2 + b.x) * 0.8 * s, b.L, Math.sin(t * 0.9 + b.L) * 0.04, b, env);
    // swimmers bobbing
    for (const sw of st.swimmers) {
      const y = sw.y + Math.sin(sw.ph * 1.6) * 2 * s;
      const d = (sw.y - hy) / (shore - hy);
      const r = (2 + d * 5) * s;
      g.fillStyle = css(env.nc('#ffffff'), 0.35);
      g.beginPath();
      g.ellipse(sw.x, y + r * 0.6, r * 2.4, r * 0.5, 0, 0, TAU);
      g.fill();
      g.fillStyle = css(env.nc('#c68a5a'));
      g.beginPath();
      g.arc(sw.x, y, r, 0, TAU);
      g.fill();
      g.fillStyle = css(env.nc(sw.c));
      g.beginPath();
      g.arc(sw.x, y - r * 0.2, r * 1.02, Math.PI, 0);
      g.fill();
      // arm stroke
      const arm = Math.sin(sw.ph * 2.2);
      if (arm > 0.3) {
        g.strokeStyle = css(env.nc('#c68a5a'));
        g.lineWidth = r * 0.5;
        g.beginPath();
        g.moveTo(sw.x + r, y);
        g.lineTo(sw.x + r * 2.2, y - r * 1.6 * arm);
        g.stroke();
      }
    }
    // rolling breakers
    const y0 = hy + (shore - hy) * 0.3, y1 = shore - 4 * s;
    for (const b of st.breakers) {
      const p = b.p;
      const y = y0 + (y1 - y0) * Math.pow(p, 1.3);
      const d = (y - hy) / (shore - hy);
      const a = Math.sin(p * Math.PI) * (0.5 + 0.5 * p);
      const amp = (1 + d * 4) * s;
      const step = (22 + d * 14) * s;
      const pts = [];
      for (let x = -step; x <= W + step; x += step) {
        pts.push([x, y + Math.sin(x / ((60 + d * 90) * s) + b.ph + t * 0.4) * amp + Math.sin(x / (27 * s) + b.ph * 2) * amp * 0.4]);
      }
      // lighter face of the swell behind the crest
      g.fillStyle = css(env.nc('#7ae8e0'), a * 0.35);
      g.beginPath();
      g.moveTo(pts[0][0], pts[0][1]);
      for (const q of pts) g.lineTo(q[0], q[1]);
      for (let i = pts.length - 1; i >= 0; i--) g.lineTo(pts[i][0], pts[i][1] - (3 + d * 12) * s);
      g.closePath();
      g.fill();
      // foam crest
      g.strokeStyle = css(env.nc('#ffffff'), a * 0.85);
      g.lineWidth = (1 + d * 3.5) * s;
      g.setLineDash([(30 + d * 90) * s, (8 + d * 20) * s]);
      g.lineDashOffset = -b.ph * 100 * s;
      strokePts(g, pts);
      g.setLineDash([]);
      // surfer rides the wave in its prime
      if (p > 0.35 && p < 0.7 && b === st.breakers[0]) drawSurfer(g, st.surfer.x, y - 2 * s, (16 + d * 22) * s, env, t);
    }
    // swash running up the sand and draining back
    for (const w of st.swash) {
      const ph = w.ph;
      const reach = ph < 0.45 ? Math.sin((ph / 0.45) * Math.PI / 2) : Math.cos(((ph - 0.45) / 0.55) * Math.PI / 2);
      const edge = (x) => shore - 6 * s + reach * st.swashLen * (0.75 + 0.25 * Math.sin(x / (110 * s) + w.seed) + 0.08 * Math.sin(x / (31 * s) + w.seed * 3));
      const step = 16 * s;
      const pts = [];
      for (let x = -step; x <= W + step; x += step) pts.push([x, edge(x)]);
      const incoming = ph < 0.45;
      g.fillStyle = linear(g, 0, shore - 14 * s, 0, shore + st.swashLen, [[0, env.nc('#5ad8c8'), 0.7], [1, env.nc('#c8f4ec'), 0.35]]);
      g.beginPath();
      g.moveTo(-step, shore - 14 * s);
      for (const q of pts) g.lineTo(q[0], q[1]);
      g.lineTo(W + step, shore - 14 * s);
      g.closePath();
      g.fill();
      // lacy foam edge
      g.strokeStyle = css(env.nc('#ffffff'), incoming ? 0.95 : 0.5 * reach);
      g.lineWidth = (incoming ? 3.4 : 1.6) * s;
      strokePts(g, pts);
      g.strokeStyle = css(env.nc('#ffffff'), 0.35 * reach);
      g.lineWidth = 1.2 * s;
      g.setLineDash([6 * s, 9 * s]);
      g.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const q = pts[i];
        const yy = q[1] - (6 + 4 * Math.sin(i * 1.7 + w.seed)) * s * reach;
        if (!i) g.moveTo(q[0], yy); else g.lineTo(q[0], yy);
      }
      g.stroke();
      g.setLineDash([]);
    }
    // distant strollers along the waterline
    for (const w of st.walkers) drawPerson(g, w.x, w.y, w.h, w.ph, 1, w.look);
    // seagulls
    for (const b of st.gulls) drawBird(g, b.x, b.y + Math.sin(b.glide * 2) * 6 * s, 20 * s, b.ph, env.nc('#f8f8f8'), Math.sign(b.v));
    // kite
    const k = st.kite;
    const kx = k.x + Math.sin(k.ph * 0.7) * 20 * s, ky = k.y + Math.sin(k.ph * 1.1) * 12 * s;
    drawKite(g, kx, ky, 34 * s, Math.sin(k.ph * 0.9) * 0.2, env, t);
    g.strokeStyle = css(env.nc('#ffffff'), 0.5);
    g.lineWidth = 0.8 * s;
    g.beginPath();
    g.moveTo(kx, ky + 30 * s);
    g.quadraticCurveTo(kx + 30 * s, ky + 220 * s, k.x + 80 * s, env.H * 0.8);
    g.stroke();
  },

  drawTop(g, env, st) {
    const { s, t } = env;
    // palm crowns swaying in the sea breeze
    st.palms.forEach((p, i) => {
      if (!st.palmSprites[i]) return;
      const sway = Math.sin(p.ph) * 0.045 + Math.sin(p.ph * 2.3) * 0.012;
      drawSprite(g, st.palmSprites[i], p.x + p.lean + sway * 20 * s, p.topY, sway);
    });
    // bar string lights
    const b = st.bar;
    if (b.cable) {
      g.strokeStyle = css(env.nc('#2a2a2a'), 0.8);
      g.lineWidth = 1.2 * s;
      for (const c of b.cable) strokePts(g, c);
      const beat = env.beat();
      for (const l of b.bulbs) {
        const tw = 0.8 + 0.2 * Math.sin(t * 2.2 + l.ph);
        g.fillStyle = css(env.night ? lighten(l.c, 0.5) : mix(l.c, '#ffffff', 0.4));
        g.beginPath();
        g.ellipse(l.x, l.y + 6 * s, 3.4 * s, 4.6 * s, 0, 0, TAU);
        g.fill();
        glow(g, l.x, l.y + 6 * s, (env.night ? 36 + beat * 8 : 14) * s * tw, l.c, env.night ? 0.9 : 0.5);
      }
    }
    // tiki torch flames
    for (const tc of b.torches || []) drawFlame(g, tc[0], tc[1], 16 * s, t, env, tc[2]);
    // lifeguard flag
    const tw = st.tower;
    if (tw.flag) {
      const [fx, fy] = tw.flag;
      g.fillStyle = css(env.nc('#e8302a'));
      g.beginPath();
      g.moveTo(fx, fy);
      const L = 46 * s, Hh = 28 * s;
      for (let i = 0; i <= 8; i++) {
        const u = i / 8;
        g.lineTo(fx + L * u, fy + Math.sin(t * 6 - u * 4) * 4 * s * u);
      }
      for (let i = 8; i >= 0; i--) {
        const u = i / 8;
        g.lineTo(fx + L * u, fy + Hh - u * 4 * s + Math.sin(t * 6 - u * 4 + 0.6) * 4 * s * u);
      }
      g.closePath();
      g.fill();
      g.fillStyle = css(env.nc('#ffd23a'));
      g.beginPath();
      g.arc(fx + 16 * s, fy + 14 * s + Math.sin(t * 6 - 1.4) * 1.4 * s, 5 * s, 0, TAU);
      g.fill();
    }
    // crabs
    for (const c of st.crabs) drawCrab(g, c.x, c.y, c.r, c.walk, env);
    // camp fire at night
    if (env.night) {
      const f = st.fire;
      drawFlame(g, f.x - 8 * s, f.y - 4 * s, 34 * s, t, env, 0);
      drawFlame(g, f.x + 10 * s, f.y - 2 * s, 28 * s, t + 1.3, env, 1);
      drawFlame(g, f.x, f.y - 6 * s, 44 * s, t + 2.1, env, 2);
      glow(g, f.x, f.y - 30 * s, 180 * s * (0.92 + 0.08 * Math.sin(t * 9)), '#ff8a30', 0.55);
      for (const p of st.sparks) {
        const a = 1 - p.a / p.l;
        g.fillStyle = css('#ffd070', a);
        g.fillRect(p.x - s, p.y - s, 2 * s, 2 * s);
      }
    }
  },
};

// ---------------------------------------------------------------- helpers

function newWalker(env, st, rng, anywhere) {
  const { W, s } = env;
  const dir = rng.sign();
  const y = st.shore + rng.range(8, st.swashLen + 30) * s;
  const d = (y - st.hy) / (env.H - st.hy);
  return {
    x: anywhere ? rng() * W : dir > 0 ? -50 * s : W + 50 * s,
    y, h: (40 + d * 30) * s, v: dir * rng.range(16, 26) * s, ph: rng() * 6,
    look: {
      dir, body: env.nc(rng.pick(['#ffffff', '#e8303a', '#ffd23a', '#3ac0b0', '#f08ab0', '#2a7ad8'])),
      legs: env.nc(rng.pick(['#c68a5a', '#e8b890', '#8a5a3a'])),
      skin: env.nc(rng.pick(['#c68a5a', '#8a5a3a', '#e8b890', '#a86a40'])),
      hair: env.nc(rng.pick(['#1a1210', '#3a2418', '#c8a050', '#6a4a2a'])),
      dress: rng() < 0.4, long: rng() < 0.4, hat: rng() < 0.4 ? env.nc(rng.pick(['#f4e8c8', '#ffffff', '#e8303a'])) : null,
    },
  };
}

function newCrab(env, st, rng) {
  const { W, H, s, cx } = env;
  const dir = rng.sign();
  let y = rng.range(st.shore + st.swashLen + 40 * s, H - 20 * s);
  const d = (y - st.shore) / (H - st.shore);
  void cx;
  return { x: dir > 0 ? -30 * s - rng() * W * 0.5 : W + 30 * s + rng() * W * 0.5, y, v: dir * rng.range(30, 60) * s, r: (8 + d * 8) * s, t: 0, ph: rng() * 6, walk: 0 };
}

function drawTuft(g, x, y, h, rng, s) {
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / (n - 1) - 0.5) * 1.4 + rng.range(-0.1, 0.1);
    const l = h * rng.range(0.6, 1);
    g.strokeStyle = css(mix('#8a9a4a', '#c8c070', rng()));
    g.lineWidth = Math.max(0.8, h * 0.04);
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.sin(a) * l * 0.3, y - l * 0.6, x + Math.sin(a) * l, y - Math.cos(a) * l);
    g.stroke();
  }
  g.fillStyle = css('#b89868', 0.5);
  g.beginPath();
  g.ellipse(x, y, h * 0.4, h * 0.08, 0, 0, TAU);
  g.fill();
  void s;
}

function drawBar(g, env, st, rng) {
  const { s } = env;
  const b = st.bar;
  const x0 = b.x0, x1 = b.x1, by = b.by, w = x1 - x0;
  const deckH = 22 * s, counterH = 100 * s, roofY = by - 250 * s;
  // shadow
  g.fillStyle = css('#6a4a20', 0.28);
  g.beginPath();
  g.moveTo(x0 - 20 * s, by + 4 * s);
  g.lineTo(x1 + 40 * s, by + 4 * s);
  g.lineTo(x1 + 110 * s, by + 40 * s);
  g.lineTo(x0 + 20 * s, by + 40 * s);
  g.fill();
  // deck
  g.fillStyle = linear(g, 0, by - deckH, 0, by, [[0, '#b8875a'], [1, '#6a4428']]);
  g.fillRect(x0 - 20 * s, by - deckH, w + 50 * s, deckH);
  g.strokeStyle = css('#4a2a14', 0.6);
  g.lineWidth = 1 * s;
  for (let yy = by - deckH + 7 * s; yy < by; yy += 7 * s) {
    g.beginPath();
    g.moveTo(x0 - 20 * s, yy);
    g.lineTo(x1 + 30 * s, yy);
    g.stroke();
  }
  // back wall: woven reed mat with shelves of bottles
  const wallTop = roofY + 40 * s, wallBot = by - deckH - counterH + 10 * s;
  g.fillStyle = linear(g, 0, wallTop, 0, by, [[0, '#7a5a34'], [1, '#a8844e']]);
  g.fillRect(x0 + 10 * s, wallTop, w - 20 * s, by - deckH - wallTop);
  g.strokeStyle = css('#5a3a1e', 0.4);
  g.lineWidth = 1 * s;
  for (let yy = wallTop; yy < by - deckH; yy += 5 * s) {
    g.beginPath();
    g.moveTo(x0 + 10 * s, yy);
    g.lineTo(x1 - 10 * s, yy);
    g.stroke();
  }
  // shelves with bottles
  for (let r = 0; r < 2; r++) {
    const sy = wallTop + 40 * s + r * 46 * s;
    if (sy > wallBot) break;
    g.fillStyle = css('#4a2a14');
    g.fillRect(x0 + 24 * s, sy, w - 48 * s, 5 * s);
    for (let x = x0 + 34 * s; x < x1 - 34 * s; x += rng.range(13, 20) * s) {
      const c = rng.pick(['#2a8a4a', '#a8402a', '#e8c040', '#5a3a1a', '#3a6ad8', '#e8e8f0', '#d86a2a']);
      const bh = rng.range(22, 34) * s;
      g.fillStyle = linear(g, x - 4 * s, 0, x + 4 * s, 0, [[0, lighten(c, 0.3)], [0.4, c], [1, darken(c, 0.4)]]);
      roundRect(g, x - 4.5 * s, sy - bh, 9 * s, bh, 2 * s);
      g.fill();
      g.fillRect(x - 2 * s, sy - bh - 8 * s, 4 * s, 9 * s);
      g.fillStyle = css('#ffffff', 0.55);
      g.fillRect(x - 3 * s, sy - bh * 0.6, 6 * s, bh * 0.25);
    }
  }
  // sign
  const sgx = Math.max((x0 + x1) / 2, 96 * s), sgy = roofY + 6 * s;
  // bamboo posts
  for (const px of [x0 + 4 * s, x1 - 4 * s]) bamboo(g, px, by - deckH, roofY + 20 * s, 12 * s, s);
  // counter front: vertical bamboo
  const cy0 = by - deckH - counterH;
  for (let x = x0 + 14 * s; x < x1 - 14 * s; x += 11 * s) bamboo(g, x, by - deckH, cy0 + 6 * s, 10 * s, s, true);
  g.fillStyle = css('#3a2010', 0.35);
  g.fillRect(x0 + 10 * s, by - deckH - 14 * s, w - 20 * s, 14 * s);
  // counter top
  g.fillStyle = linear(g, 0, cy0 - 6 * s, 0, cy0 + 12 * s, [[0, '#d8a870'], [0.4, '#9a6a3a'], [1, '#5a3a1e']]);
  roundRect(g, x0 - 2 * s, cy0 - 4 * s, w + 4 * s, 16 * s, 4 * s);
  g.fill();
  // drinks on the counter
  const drinks = [['coconut', 0.25], ['glass', 0.42], ['glass', 0.6], ['coconut', 0.78]];
  for (const [kind, f] of drinks) {
    const dx = x0 + w * f, dy = cy0 - 4 * s;
    if (kind === 'coconut') {
      g.fillStyle = radial(g, dx - 4 * s, dy - 14 * s, 0, 14 * s, [[0, '#a8804a'], [1, '#4a2a10']]);
      g.beginPath();
      g.arc(dx, dy - 10 * s, 11 * s, 0, TAU);
      g.fill();
      g.fillStyle = css('#f4f0e0');
      g.beginPath();
      g.ellipse(dx, dy - 18 * s, 8 * s, 2.5 * s, 0, 0, TAU);
      g.fill();
    } else {
      g.fillStyle = linear(g, 0, dy - 26 * s, 0, dy, [[0, '#ffb04a'], [0.6, '#ff6a3a'], [1, '#e8303a']]);
      g.beginPath();
      g.moveTo(dx - 8 * s, dy - 26 * s);
      g.lineTo(dx + 8 * s, dy - 26 * s);
      g.lineTo(dx + 5 * s, dy);
      g.lineTo(dx - 5 * s, dy);
      g.fill();
      g.fillStyle = css('#ffffff', 0.4);
      g.fillRect(dx - 6 * s, dy - 24 * s, 2.4 * s, 20 * s);
      g.fillStyle = css('#ffd23a');
      g.beginPath();
      g.arc(dx + 7 * s, dy - 26 * s, 4 * s, 0, TAU);
      g.fill();
    }
    // paper umbrella + straw
    g.strokeStyle = css('#f4f0e8');
    g.lineWidth = 1 * s;
    g.beginPath();
    g.moveTo(dx, dy - 20 * s);
    g.lineTo(dx - 6 * s, dy - 36 * s);
    g.stroke();
    g.fillStyle = css(rng.pick(['#ff4a8a', '#4ac8f0', '#ffd23a', '#6ad84a']));
    g.beginPath();
    g.moveTo(dx - 16 * s, dy - 34 * s);
    g.quadraticCurveTo(dx - 6 * s, dy - 46 * s, dx + 4 * s, dy - 38 * s);
    g.closePath();
    g.fill();
  }
  // thatched roof
  const ov = 40 * s;
  const rl = x0 - ov, rr = x1 + ov, rb = roofY + 46 * s, rt = roofY - 60 * s;
  g.fillStyle = linear(g, 0, rt, 0, rb, [[0, '#e0b868'], [0.6, '#b88a44'], [1, '#8a6430']]);
  g.beginPath();
  g.moveTo(rl, rb);
  g.lineTo(x0 + w * 0.2, rt);
  g.lineTo(x1 - w * 0.2, rt);
  g.lineTo(rr, rb);
  g.closePath();
  g.fill();
  // straw strokes
  for (let i = 0; i < 700; i++) {
    const v = rng();
    const yy = rt + v * (rb - rt);
    const xl = rl + (x0 + w * 0.2 - rl) * (1 - v), xr = rr - (rr - (x1 - w * 0.2)) * (1 - v);
    const x = rng.range(xl, xr);
    g.strokeStyle = css(rng() < 0.5 ? '#f4d890' : '#7a5424', rng.range(0.35, 0.7));
    g.lineWidth = rng.range(0.6, 1.6) * s;
    g.beginPath();
    g.moveTo(x, yy);
    g.lineTo(x + (x - (x0 + x1) / 2) * 0.04, yy + rng.range(8, 20) * s);
    g.stroke();
  }
  // shaggy fringe
  for (let x = rl; x < rr; x += 4 * s) {
    const l = rng.range(10, 26) * s;
    g.strokeStyle = css(mix('#c89a50', '#6a4a20', rng()));
    g.lineWidth = 2 * s;
    g.beginPath();
    g.moveTo(x, rb - 4 * s);
    g.lineTo(x + rng.range(-3, 3) * s, rb + l);
    g.stroke();
  }
  // a ridge band
  g.fillStyle = css('#6a4a20');
  g.fillRect(x0 + w * 0.2, rt - 4 * s, w * 0.6, 8 * s);
  // carved tiki sign
  g.fillStyle = linear(g, 0, sgy - 30 * s, 0, sgy + 10 * s, [[0, '#8a5a2a'], [1, '#4a2a10']]);
  roundRect(g, sgx - 80 * s, sgy - 28 * s, 160 * s, 40 * s, 8 * s);
  g.fill();
  g.strokeStyle = css('#2a1408');
  g.lineWidth = 2 * s;
  g.stroke();
  g.font = `bold ${26 * s}px "Trebuchet MS", "Segoe UI", sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = css('#2a1408');
  g.fillText('TIKI BAR', sgx + 1.5 * s, sgy - 6 * s);
  g.fillStyle = css('#ffd890');
  g.fillText('TIKI BAR', sgx, sgy - 8 * s);
  // hibiscus garland on the sign
  for (const dx of [-86, 86]) drawFlower(g, sgx + dx * s, sgy - 8 * s, 9 * s, '#ff4a6a', rng);
  // bar stools in front
  for (let k = 0; k < 4; k++) {
    const sx = x0 + w * (0.17 + k * 0.22), sy = by + 22 * s;
    g.strokeStyle = css('#4a2a14');
    g.lineWidth = 4 * s;
    g.beginPath();
    g.moveTo(sx - 12 * s, sy);
    g.lineTo(sx - 6 * s, sy - 66 * s);
    g.moveTo(sx + 12 * s, sy);
    g.lineTo(sx + 6 * s, sy - 66 * s);
    g.moveTo(sx - 10 * s, sy - 24 * s);
    g.lineTo(sx + 10 * s, sy - 24 * s);
    g.stroke();
    g.fillStyle = linear(g, 0, sy - 76 * s, 0, sy - 64 * s, [[0, '#e8b870'], [1, '#8a5a2a']]);
    g.beginPath();
    g.ellipse(sx, sy - 68 * s, 20 * s, 7 * s, 0, 0, TAU);
    g.fill();
  }
  // surfboards leaning on the bar's right side
  const boards = [['#ff6a3a', '#ffffff'], ['#3ac0e0', '#ffd23a'], ['#f4f0e0', '#e8303a']];
  boards.forEach(([c, stripe], k) => {
    const bx = x1 + (24 + k * 30) * s, bby = by + 10 * s;
    g.save();
    g.translate(bx, bby);
    g.rotate(0.12 + k * 0.05);
    g.fillStyle = linear(g, -12 * s, 0, 12 * s, 0, [[0, lighten(c, 0.3)], [0.5, c], [1, darken(c, 0.3)]]);
    g.beginPath();
    g.ellipse(0, -90 * s, 14 * s, 92 * s, 0, 0, TAU);
    g.fill();
    g.fillStyle = css(stripe);
    g.fillRect(-2 * s, -176 * s, 4 * s, 170 * s);
    g.restore();
  });
  // string lights along the roof edge and torches
  b.cable = [];
  b.bulbs = [];
  const segs = 4;
  for (let k = 0; k < segs; k++) {
    const xa = rl + 10 * s + (k * (rr - rl - 20 * s)) / segs, xb = rl + 10 * s + ((k + 1) * (rr - rl - 20 * s)) / segs;
    const c = catenary(xa, rb + 4 * s, xb, rb + 4 * s, 18 * s, 12);
    b.cable.push(c);
    for (let i = 2; i < c.length - 1; i += 3) b.bulbs.push({ x: c[i][0], y: c[i][1], ph: rng() * 6, c: rng.pick(['#ffd27a', '#ff8a5a', '#8ae0ff', '#ffb0e0', '#b0ff8a']) });
  }
  b.torches = [];
  for (const tx of [x0 - 50 * s, x1 + 130 * s]) {
    const ty = by + 30 * s;
    g.strokeStyle = css('#5a3a1a');
    g.lineWidth = 6 * s;
    g.beginPath();
    g.moveTo(tx, ty);
    g.lineTo(tx, ty - 150 * s);
    g.stroke();
    g.fillStyle = linear(g, tx - 9 * s, 0, tx + 9 * s, 0, [[0, '#c8a060'], [1, '#6a4a20']]);
    g.beginPath();
    g.moveTo(tx - 10 * s, ty - 176 * s);
    g.lineTo(tx + 10 * s, ty - 176 * s);
    g.lineTo(tx + 6 * s, ty - 146 * s);
    g.lineTo(tx - 6 * s, ty - 146 * s);
    g.fill();
    g.strokeStyle = css('#3a2410');
    g.lineWidth = 1.2 * s;
    for (let q = 0; q < 4; q++) {
      g.beginPath();
      g.moveTo(tx - 9 * s, ty - 172 * s + q * 7 * s);
      g.lineTo(tx + 9 * s, ty - 168 * s + q * 7 * s);
      g.stroke();
    }
    b.torches.push([tx, ty - 176 * s, b.torches.length]);
  }
}

function bamboo(g, x, y0, y1, w, s, thin) {
  g.fillStyle = linear(g, x - w / 2, 0, x + w / 2, 0, [[0, '#e8d890'], [0.35, '#c8b060'], [1, '#7a6a30']]);
  g.fillRect(x - w / 2, y1, w, y0 - y1);
  g.fillStyle = css('#6a5a24');
  const step = (thin ? 26 : 38) * s;
  for (let y = y0 - step * 0.6; y > y1; y -= step) {
    g.fillRect(x - w / 2 - 0.5 * s, y, w + 1 * s, 2.2 * s);
    g.fillStyle = css('#fff4c0', 0.4);
    g.fillRect(x - w / 2, y - 2 * s, w * 0.4, 1.2 * s);
    g.fillStyle = css('#6a5a24');
  }
}

function drawTower(g, env, st, rng) {
  const { s } = env;
  const tw = st.tower;
  const x = tw.x, by = tw.by;
  const legH = 120 * s, cabW = 120 * s, cabH = 80 * s, floorY = by - legH;
  // shadow
  g.fillStyle = css('#6a4a20', 0.25);
  g.beginPath();
  g.ellipse(x + 40 * s, by + 6 * s, 110 * s, 14 * s, 0, 0, TAU);
  g.fill();
  // ramp
  g.fillStyle = linear(g, 0, floorY, 0, by + 30 * s, [[0, '#d8c8a8'], [1, '#a8987a']]);
  g.beginPath();
  g.moveTo(x - cabW * 0.45, floorY + 6 * s);
  g.lineTo(x - cabW * 0.2, floorY + 6 * s);
  g.lineTo(x - cabW * 0.95, by + 30 * s);
  g.lineTo(x - cabW * 1.3, by + 30 * s);
  g.fill();
  g.strokeStyle = css('#8a7a5a');
  g.lineWidth = 1 * s;
  for (let k = 1; k < 10; k++) {
    const u = k / 10;
    g.beginPath();
    g.moveTo(x - cabW * (0.45 + 0.85 * u), floorY + 6 * s + (by + 24 * s - floorY) * u);
    g.lineTo(x - cabW * (0.2 + 0.75 * u), floorY + 6 * s + (by + 24 * s - floorY) * u);
    g.stroke();
  }
  // legs with cross bracing
  g.strokeStyle = css('#e8e4dc');
  g.lineCap = 'butt';
  g.lineWidth = 9 * s;
  for (const dx of [-0.42, 0.42]) {
    g.beginPath();
    g.moveTo(x + dx * cabW * 1.15, by);
    g.lineTo(x + dx * cabW, floorY);
    g.stroke();
  }
  g.strokeStyle = css('#b8b4a8');
  g.lineWidth = 4 * s;
  g.beginPath();
  g.moveTo(x - cabW * 0.46, by - 10 * s);
  g.lineTo(x + cabW * 0.42, floorY + 10 * s);
  g.moveTo(x + cabW * 0.46, by - 10 * s);
  g.lineTo(x - cabW * 0.42, floorY + 10 * s);
  g.stroke();
  // platform
  g.fillStyle = linear(g, 0, floorY - 4 * s, 0, floorY + 12 * s, [[0, '#f4f0e8'], [1, '#a8a498']]);
  g.fillRect(x - cabW * 0.62, floorY - 4 * s, cabW * 1.24, 14 * s);
  // railing
  g.strokeStyle = css('#f4f0e8');
  g.lineWidth = 3 * s;
  g.beginPath();
  g.moveTo(x - cabW * 0.62, floorY - 30 * s);
  g.lineTo(x + cabW * 0.62, floorY - 30 * s);
  for (let k = 0; k <= 8; k++) {
    const px = x - cabW * 0.62 + (k * cabW * 1.24) / 8;
    g.moveTo(px, floorY - 30 * s);
    g.lineTo(px, floorY - 4 * s);
  }
  g.stroke();
  // cabin (pastel, Miami style)
  const cx0 = x - cabW / 2, cy0 = floorY - cabH;
  g.fillStyle = linear(g, cx0, 0, cx0 + cabW, 0, [[0, '#8ae0e8'], [0.6, '#6ac8d8'], [1, '#3a98a8']]);
  g.fillRect(cx0, cy0, cabW, cabH - 4 * s);
  g.fillStyle = css('#ff6a8a');
  g.fillRect(cx0, cy0 + cabH * 0.55, cabW, 9 * s);
  g.fillStyle = css('#ffd23a');
  g.fillRect(cx0, cy0 + cabH * 0.55 + 9 * s, cabW, 5 * s);
  // windows
  g.fillStyle = linear(g, 0, cy0 + 10 * s, 0, cy0 + 40 * s, [[0, '#2a4a6a'], [1, '#1a2a3a']]);
  g.fillRect(cx0 + 12 * s, cy0 + 12 * s, cabW - 24 * s, 28 * s);
  g.fillStyle = css('#ffffff', 0.25);
  g.beginPath();
  g.moveTo(cx0 + 30 * s, cy0 + 12 * s);
  g.lineTo(cx0 + 46 * s, cy0 + 12 * s);
  g.lineTo(cx0 + 34 * s, cy0 + 40 * s);
  g.lineTo(cx0 + 18 * s, cy0 + 40 * s);
  g.fill();
  g.fillStyle = css('#f4f0e8');
  for (let k = 1; k < 3; k++) g.fillRect(cx0 + 12 * s + (k * (cabW - 24 * s)) / 3 - 1.5 * s, cy0 + 12 * s, 3 * s, 28 * s);
  // lifebuoy
  const lbx = cx0 + cabW - 22 * s, lby = cy0 + cabH * 0.45;
  g.lineWidth = 7 * s;
  for (let k = 0; k < 8; k++) {
    g.strokeStyle = css(k % 2 ? '#ffffff' : '#e8302a');
    g.beginPath();
    g.arc(lbx, lby + 18 * s, 13 * s, (k / 8) * TAU, ((k + 1) / 8) * TAU);
    g.stroke();
  }
  // roof
  g.fillStyle = linear(g, 0, cy0 - 30 * s, 0, cy0, [[0, '#ff8aa0'], [1, '#d84a6a']]);
  g.beginPath();
  g.moveTo(cx0 - 18 * s, cy0 + 2 * s);
  g.lineTo(x, cy0 - 30 * s);
  g.lineTo(cx0 + cabW + 18 * s, cy0 + 2 * s);
  g.fill();
  g.fillStyle = css('#ffffff');
  g.fillRect(cx0 - 18 * s, cy0, cabW + 36 * s, 4 * s);
  // lettering
  g.font = `bold ${13 * s}px "Trebuchet MS", "Segoe UI", sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = css('#ffffff');
  g.fillText('LIFEGUARD', x - 8 * s, cy0 + cabH * 0.55 + 4.5 * s);
  // flag pole
  g.strokeStyle = css('#d8d8d8');
  g.lineWidth = 2.4 * s;
  g.beginPath();
  g.moveTo(x, cy0 - 28 * s);
  g.lineTo(x, cy0 - 110 * s);
  g.stroke();
  tw.flag = [x + 1 * s, cy0 - 108 * s];
  void rng;
}

function drawUmbrella(g, x, y, r, cols, s, env) {
  const top = y - r * 1.25;
  // shadow on the sand
  g.fillStyle = css('#6a4a20', 0.22);
  g.beginPath();
  g.ellipse(x + r * 0.35, y + 8 * s, r * 0.95, r * 0.22, 0, 0, TAU);
  g.fill();
  g.strokeStyle = css('#e8e4dc');
  g.lineWidth = 4 * s;
  g.beginPath();
  g.moveTo(x, y + 6 * s);
  g.lineTo(x - r * 0.08, top);
  g.stroke();
  // canopy: scalloped dome, seen slightly from below
  const px = x - r * 0.08, py = top;
  const n = 8;
  const apex = [px, py - r * 0.34];
  const rim = [];
  for (let k = 0; k <= n; k++) {
    const th = (k / n) * Math.PI;
    rim.push([px - Math.cos(th) * r, py + r * 0.12 + Math.sin(th) * r * 0.14]);
  }
  for (let k = 0; k < n; k++) {
    const a0 = rim[k], a1 = rim[k + 1];
    const c = cols[k % 2];
    const shade = 0.28 * Math.max(0, (k + 0.5) / n - 0.35);
    g.fillStyle = linear(g, 0, apex[1], 0, a0[1], [[0, lighten(c, 0.15)], [1, darken(c, shade)]]);
    g.beginPath();
    g.moveTo(apex[0], apex[1]);
    g.quadraticCurveTo(apex[0] + (a0[0] - apex[0]) * 0.95, apex[1] + (a0[1] - apex[1]) * 0.12, a0[0], a0[1]);
    g.quadraticCurveTo((a0[0] + a1[0]) / 2, (a0[1] + a1[1]) / 2 + r * 0.09, a1[0], a1[1]);
    g.quadraticCurveTo(apex[0] + (a1[0] - apex[0]) * 0.95, apex[1] + (a1[1] - apex[1]) * 0.12, apex[0], apex[1]);
    g.fill();
  }
  // valance fringe
  for (let k = 0; k < n; k++) {
    const a0 = rim[k], a1 = rim[k + 1];
    g.fillStyle = css(darken(cols[(k + 1) % 2], 0.08));
    g.beginPath();
    g.moveTo(a0[0], a0[1]);
    g.quadraticCurveTo((a0[0] + a1[0]) / 2, (a0[1] + a1[1]) / 2 + r * 0.09, a1[0], a1[1]);
    g.lineTo(a1[0], a1[1] + r * 0.05);
    g.quadraticCurveTo((a0[0] + a1[0]) / 2, (a0[1] + a1[1]) / 2 + r * 0.16, a0[0], a0[1] + r * 0.05);
    g.fill();
  }
  g.fillStyle = radial(g, px - r * 0.35, py - r * 0.2, 0, r * 0.9, [[0, '#ffffff', 0.3], [1, '#ffffff', 0]]);
  g.beginPath();
  g.ellipse(px, py, r, r * 0.4, 0, Math.PI, 0);
  g.fill();
  g.fillStyle = css('#e8e4dc');
  g.beginPath();
  g.arc(apex[0], apex[1] - 2 * s, 4 * s, 0, TAU);
  g.fill();
  void env;
}

function drawTowel(g, x, y, w, h, cols, s) {
  g.save();
  g.translate(x, y);
  g.transform(1, 0, -0.35, 1, 0, 0);
  for (let k = 0; k < 6; k++) {
    g.fillStyle = css(cols[k % 2]);
    g.fillRect((k * w) / 6, 0, w / 6 + 0.5, h);
  }
  g.fillStyle = css('#000000', 0.08);
  g.fillRect(0, h * 0.7, w, h * 0.3);
  g.strokeStyle = css('#ffffff', 0.7);
  g.lineWidth = 1 * s;
  g.strokeRect(0, 0, w, h);
  g.restore();
}

function drawDeckChair(g, x, y, s0) {
  const s = s0 * 1.6;
  g.strokeStyle = css('#8a5a2a');
  g.lineWidth = 4 * s;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x - 40 * s, y);
  g.lineTo(x + 30 * s, y - 70 * s);
  g.moveTo(x + 40 * s, y);
  g.lineTo(x - 10 * s, y - 40 * s);
  g.stroke();
  g.fillStyle = css('#ffffff');
  g.beginPath();
  g.moveTo(x - 30 * s, y - 14 * s);
  g.quadraticCurveTo(x - 6 * s, y - 20 * s, x + 26 * s, y - 64 * s);
  g.lineTo(x + 36 * s, y - 60 * s);
  g.quadraticCurveTo(x + 4 * s, y - 10 * s, x - 22 * s, y - 4 * s);
  g.fill();
  g.fillStyle = css('#2a7ad8');
  g.beginPath();
  g.moveTo(x - 27 * s, y - 12 * s);
  g.quadraticCurveTo(x - 4 * s, y - 18 * s, x + 28 * s, y - 62 * s);
  g.lineTo(x + 31 * s, y - 61 * s);
  g.quadraticCurveTo(x, y - 13 * s, x - 25 * s, y - 8 * s);
  g.fill();
}

function drawCooler(g, x, y, s) {
  g.fillStyle = css('#6a4a20', 0.25);
  g.beginPath();
  g.ellipse(x + 10 * s, y + 3 * s, 34 * s, 6 * s, 0, 0, TAU);
  g.fill();
  g.fillStyle = linear(g, x - 26 * s, 0, x + 26 * s, 0, [[0, '#4a9ae8'], [1, '#1a5ab0']]);
  roundRect(g, x - 26 * s, y - 34 * s, 52 * s, 34 * s, 4 * s);
  g.fill();
  g.fillStyle = css('#ffffff');
  roundRect(g, x - 28 * s, y - 40 * s, 56 * s, 10 * s, 3 * s);
  g.fill();
  g.fillStyle = css('#e8e4dc');
  g.fillRect(x - 10 * s, y - 44 * s, 20 * s, 4 * s);
}

function drawSandcastle(g, x, y, s) {
  const sand = '#e8c88a', dark = '#b8945a', light = '#fbe4b0';
  g.fillStyle = css('#6a4a20', 0.2);
  g.beginPath();
  g.ellipse(x + 20 * s, y + 4 * s, 90 * s, 12 * s, 0, 0, TAU);
  g.fill();
  const tower = (tx, tw, th) => {
    g.fillStyle = linear(g, tx - tw / 2, 0, tx + tw / 2, 0, [[0, light], [0.5, sand], [1, dark]]);
    g.beginPath();
    g.moveTo(tx - tw / 2, y);
    g.lineTo(tx - tw * 0.42, y - th);
    g.lineTo(tx + tw * 0.42, y - th);
    g.lineTo(tx + tw / 2, y);
    g.fill();
    for (let k = 0; k < 3; k++) g.fillRect(tx - tw * 0.42 + k * tw * 0.33, y - th - 7 * s, tw * 0.17, 7 * s);
    g.fillStyle = css('#6a4a24', 0.7);
    roundRect(g, tx - 4 * s, y - th * 0.6, 8 * s, 12 * s, 4 * s);
    g.fill();
  };
  g.fillStyle = linear(g, 0, y - 30 * s, 0, y, [[0, light], [1, dark]]);
  g.fillRect(x - 56 * s, y - 30 * s, 112 * s, 30 * s);
  tower(x - 50 * s, 30 * s, 50 * s);
  tower(x + 50 * s, 30 * s, 50 * s);
  tower(x, 40 * s, 76 * s);
  g.fillStyle = css('#6a4a24', 0.8);
  g.beginPath();
  g.arc(x, y, 12 * s, Math.PI, 0);
  g.fill();
  // flag
  g.strokeStyle = css('#ffffff');
  g.lineWidth = 1.4 * s;
  g.beginPath();
  g.moveTo(x, y - 83 * s);
  g.lineTo(x, y - 110 * s);
  g.stroke();
  g.fillStyle = css('#e8303a');
  g.beginPath();
  g.moveTo(x, y - 110 * s);
  g.lineTo(x + 16 * s, y - 104 * s);
  g.lineTo(x, y - 98 * s);
  g.fill();
  // bucket and spade
  const bx = x + 96 * s;
  g.fillStyle = linear(g, bx - 18 * s, 0, bx + 18 * s, 0, [[0, '#ff8a3a'], [1, '#c84a10']]);
  g.beginPath();
  g.moveTo(bx - 18 * s, y - 34 * s);
  g.lineTo(bx + 18 * s, y - 34 * s);
  g.lineTo(bx + 13 * s, y);
  g.lineTo(bx - 13 * s, y);
  g.fill();
  g.strokeStyle = css('#ffd23a');
  g.lineWidth = 2 * s;
  g.beginPath();
  g.arc(bx, y - 34 * s, 16 * s, Math.PI, 0);
  g.stroke();
  g.strokeStyle = css('#2a8ad8');
  g.lineWidth = 3 * s;
  g.beginPath();
  g.moveTo(bx + 30 * s, y + 2 * s);
  g.lineTo(bx + 46 * s, y - 40 * s);
  g.stroke();
  g.fillStyle = css('#2a8ad8');
  g.beginPath();
  g.ellipse(bx + 28 * s, y + 4 * s, 8 * s, 5 * s, 0.4, 0, TAU);
  g.fill();
}

function drawStarfish(g, x, y, r, c, rng) {
  const rot = rng() * TAU;
  g.fillStyle = css(c);
  g.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = rot + (k / 10) * TAU;
    const rr = k % 2 ? r * 0.4 : r;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.55);
  }
  g.closePath();
  g.fill();
  g.fillStyle = css(lighten(c, 0.4));
  for (let k = 0; k < 5; k++) {
    const a = rot + (k / 5) * TAU;
    g.beginPath();
    g.arc(x + Math.cos(a) * r * 0.45, y + Math.sin(a) * r * 0.25, Math.max(0.6, r * 0.07), 0, TAU);
    g.fill();
  }
}

function drawScallop(g, x, y, r, c) {
  g.fillStyle = linear(g, 0, y - r, 0, y + r * 0.4, [[0, lighten(c, 0.3)], [1, darken(c, 0.2)]]);
  g.beginPath();
  g.moveTo(x, y + r * 0.35);
  g.arc(x, y + r * 0.35, r, Math.PI * 1.15, Math.PI * 1.85);
  g.closePath();
  g.fill();
  g.strokeStyle = css(darken(c, 0.3), 0.6);
  g.lineWidth = Math.max(0.5, r * 0.08);
  for (let k = 1; k < 5; k++) {
    const a = Math.PI * (1.15 + (k / 5) * 0.7);
    g.beginPath();
    g.moveTo(x, y + r * 0.35);
    g.lineTo(x + Math.cos(a) * r, y + r * 0.35 + Math.sin(a) * r);
    g.stroke();
  }
}

function drawSailboat(g, x, y, L, tilt, b, env) {
  g.save();
  g.translate(x, y);
  g.rotate(tilt);
  g.fillStyle = css(env.nc(b.hull));
  g.beginPath();
  g.moveTo(-L * 0.5, -L * 0.08);
  g.lineTo(L * 0.5, -L * 0.08);
  g.lineTo(L * 0.35, L * 0.06);
  g.lineTo(-L * 0.38, L * 0.06);
  g.fill();
  g.strokeStyle = css(env.nc('#555555'));
  g.lineWidth = L * 0.02;
  g.beginPath();
  g.moveTo(0, -L * 0.08);
  g.lineTo(0, -L * 1.05);
  g.stroke();
  g.fillStyle = css(env.nc(b.sail));
  g.beginPath();
  g.moveTo(L * 0.02, -L * 1.02);
  g.quadraticCurveTo(L * 0.34, -L * 0.5, L * 0.38, -L * 0.12);
  g.lineTo(L * 0.02, -L * 0.12);
  g.fill();
  g.fillStyle = css(env.nc(mix(b.sail, '#ffffff', 0.5)));
  g.beginPath();
  g.moveTo(-L * 0.02, -L * 0.9);
  g.quadraticCurveTo(-L * 0.25, -L * 0.45, -L * 0.42, -L * 0.12);
  g.lineTo(-L * 0.02, -L * 0.12);
  g.fill();
  g.restore();
  g.fillStyle = css(env.nc('#ffffff'), 0.18);
  g.fillRect(x - L * 0.3, y + L * 0.08, L * 0.6, L * 0.2);
}

function drawSpeedboat(g, x, y, L, env, t) {
  g.fillStyle = css(env.nc('#ffffff'), 0.5);
  g.beginPath();
  g.moveTo(x - L * 0.5, y);
  g.lineTo(x - L * 3, y + L * 0.12);
  g.lineTo(x - L * 3, y + L * 0.2);
  g.fill();
  g.fillStyle = css(env.nc('#f4f4f0'));
  g.beginPath();
  g.moveTo(x - L * 0.5, y - L * 0.2);
  g.lineTo(x + L * 0.5, y - L * 0.2);
  g.lineTo(x + L * 0.3, y + L * 0.05);
  g.lineTo(x - L * 0.5, y + L * 0.05);
  g.fill();
  g.fillStyle = css(env.nc('#e8302a'));
  g.fillRect(x - L * 0.5, y - L * 0.08, L * 0.95, L * 0.06);
  g.fillStyle = css(env.nc('#2a3a5a'));
  g.fillRect(x - L * 0.1, y - L * 0.36, L * 0.25, L * 0.16);
  void t;
}

function drawParachute(g, x, y, r, env) {
  const cols = ['#ffd23a', '#e8302a', '#ffffff', '#2a7ad8', '#ffd23a', '#e8302a'];
  for (let k = 0; k < 6; k++) {
    g.fillStyle = css(env.nc(cols[k]));
    g.beginPath();
    g.moveTo(x, y + r * 0.1);
    g.arc(x, y + r * 0.1, r, Math.PI + (k / 6) * Math.PI, Math.PI + ((k + 1) / 6) * Math.PI);
    g.closePath();
    g.fill();
  }
  g.strokeStyle = css(env.nc('#ffffff'), 0.6);
  g.lineWidth = 0.6 * env.s;
  g.beginPath();
  for (const f of [-1, -0.5, 0.5, 1]) {
    g.moveTo(x + f * r, y + r * 0.1);
    g.lineTo(x, y + r * 1.1);
  }
  g.stroke();
  g.fillStyle = css(env.nc('#2a2a3a'));
  g.fillRect(x - r * 0.06, y + r * 1.05, r * 0.12, r * 0.28);
}

function drawSurfer(g, x, y, h, env, t) {
  const u = h / 10;
  g.save();
  g.translate(x, y);
  g.rotate(Math.sin(t * 1.7) * 0.08);
  // spray
  g.fillStyle = css(env.nc('#ffffff'), 0.7);
  for (let k = 0; k < 6; k++) {
    g.beginPath();
    g.arc(-u * (5 + k * 1.6), -u * (0.6 + Math.sin(t * 9 + k) * 0.6), u * (0.9 - k * 0.1), 0, TAU);
    g.fill();
  }
  g.fillStyle = css(env.nc('#ffd23a'));
  g.beginPath();
  g.ellipse(0, 0, u * 5, u * 0.7, 0, 0, TAU);
  g.fill();
  g.strokeStyle = css(env.nc('#8a5a3a'));
  g.lineCap = 'round';
  g.lineWidth = u * 0.9;
  g.beginPath();
  g.moveTo(-u * 1.6, -u * 0.4);
  g.lineTo(-u * 0.6, -u * 3);
  g.lineTo(u * 0.2, -u * 4.8);
  g.moveTo(u * 1.6, -u * 0.4);
  g.lineTo(u * 1.2, -u * 2.8);
  g.lineTo(u * 0.2, -u * 4.8);
  g.stroke();
  g.strokeStyle = css(env.nc('#1a1a2a'));
  g.lineWidth = u * 1.5;
  g.beginPath();
  g.moveTo(u * 0.2, -u * 4.8);
  g.lineTo(u * 0.6, -u * 7.4);
  g.stroke();
  g.strokeStyle = css(env.nc('#8a5a3a'));
  g.lineWidth = u * 0.6;
  g.beginPath();
  g.moveTo(u * 0.5, -u * 7);
  g.lineTo(-u * 2.6, -u * 6.2);
  g.moveTo(u * 0.5, -u * 7);
  g.lineTo(u * 3.2, -u * 7.6);
  g.stroke();
  g.fillStyle = css(env.nc('#8a5a3a'));
  g.beginPath();
  g.arc(u * 0.8, -u * 8.4, u * 0.9, 0, TAU);
  g.fill();
  g.restore();
}

function drawKite(g, x, y, sz, rot, env, t) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  const quad = [['#e8302a', 0, -1, -0.7, 0], ['#ffd23a', 0, -1, 0.7, 0], ['#2a7ad8', -0.7, 0, 0, 1], ['#3ac060', 0.7, 0, 0, 1]];
  for (const [c, ax, ay, bx, by] of quad) {
    g.fillStyle = css(env.nc(c));
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(ax * sz, ay * sz);
    g.lineTo(bx * sz, by * sz);
    g.closePath();
    g.fill();
  }
  // tail with bows
  g.strokeStyle = css(env.nc('#ffffff'), 0.8);
  g.lineWidth = 1 * env.s;
  g.beginPath();
  g.moveTo(0, sz);
  const pts = [];
  for (let i = 1; i <= 10; i++) {
    const px = Math.sin(t * 3 + i * 0.7) * 6 * env.s * (i / 10), py = sz + i * 7 * env.s;
    pts.push([px, py]);
    g.lineTo(px, py);
  }
  g.stroke();
  g.fillStyle = css(env.nc('#ff6aa0'));
  for (let i = 1; i < pts.length; i += 3) {
    const [px, py] = pts[i];
    g.beginPath();
    g.moveTo(px - 4 * env.s, py - 2 * env.s);
    g.lineTo(px + 4 * env.s, py + 2 * env.s);
    g.lineTo(px + 4 * env.s, py - 2 * env.s);
    g.lineTo(px - 4 * env.s, py + 2 * env.s);
    g.fill();
  }
  g.restore();
}

function drawCrab(g, x, y, r, walk, env) {
  const c = env.nc('#e8503a'), d = env.nc('#a82a1a');
  g.fillStyle = css('#6a4a20', 0.25);
  g.beginPath();
  g.ellipse(x, y + r * 0.5, r * 1.3, r * 0.25, 0, 0, TAU);
  g.fill();
  g.strokeStyle = css(d);
  g.lineWidth = r * 0.14;
  g.lineCap = 'round';
  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const lift = Math.sin(walk + k * 2 + (side > 0 ? 1 : 0)) * r * 0.2;
      g.beginPath();
      g.moveTo(x + side * r * 0.5, y + (k - 1) * r * 0.15);
      g.lineTo(x + side * r * (1 + k * 0.1), y - r * 0.2 + lift);
      g.lineTo(x + side * r * (1.2 + k * 0.12), y + r * 0.5);
      g.stroke();
    }
  }
  g.fillStyle = linear(g, 0, y - r * 0.6, 0, y + r * 0.4, [[0, lighten(c, 0.2)], [1, d]]);
  g.beginPath();
  g.ellipse(x, y, r * 0.8, r * 0.5, 0, 0, TAU);
  g.fill();
  // claws
  for (const side of [-1, 1]) {
    const cw = Math.sin(walk * 0.5 + side) * r * 0.08;
    g.strokeStyle = css(c);
    g.lineWidth = r * 0.16;
    g.beginPath();
    g.moveTo(x + side * r * 0.5, y - r * 0.2);
    g.lineTo(x + side * r * 0.9, y - r * 0.7);
    g.stroke();
    g.fillStyle = css(c);
    g.beginPath();
    g.ellipse(x + side * r * 0.95, y - r * 0.85 + cw, r * 0.3, r * 0.22, side * 0.5, 0, TAU);
    g.fill();
  }
  // eye stalks
  for (const side of [-1, 1]) {
    g.strokeStyle = css(d);
    g.lineWidth = r * 0.08;
    g.beginPath();
    g.moveTo(x + side * r * 0.2, y - r * 0.4);
    g.lineTo(x + side * r * 0.25, y - r * 0.75);
    g.stroke();
    g.fillStyle = css('#111');
    g.beginPath();
    g.arc(x + side * r * 0.25, y - r * 0.78, r * 0.1, 0, TAU);
    g.fill();
  }
}

function drawFlame(g, x, y, h, t, env, seed) {
  const night = env.night;
  const f = 1 + 0.15 * Math.sin(t * 13 + seed * 3) + 0.1 * Math.sin(t * 21 + seed);
  const sway = Math.sin(t * 5 + seed) * h * 0.12;
  const layer = (c, k, a) => {
    g.fillStyle = css(c, a);
    g.beginPath();
    g.moveTo(x - h * 0.28 * k, y);
    g.quadraticCurveTo(x - h * 0.32 * k, y - h * 0.5 * k * f, x + sway, y - h * k * f);
    g.quadraticCurveTo(x + h * 0.32 * k, y - h * 0.5 * k * f, x + h * 0.28 * k, y);
    g.quadraticCurveTo(x, y + h * 0.12 * k, x - h * 0.28 * k, y);
    g.fill();
  };
  layer('#ff5a1a', 1, night ? 0.95 : 0.75);
  layer('#ffb030', 0.7, night ? 1 : 0.85);
  layer('#fff4b0', 0.38, 1);
  glow(g, x, y - h * 0.4, h * (night ? 3.2 : 1.6), '#ff9a40', night ? 0.7 : 0.25);
}
