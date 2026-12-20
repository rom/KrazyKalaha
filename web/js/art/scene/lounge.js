// Sky lounge: an elegant high-rise cocktail & jazz lounge at dusk, the final
// venue of the campaign.
// back = dusk sky with moon and afterglow clouds, far skyline, the city
// carpet far below (street grid, river, bridges, near towers), floor-to-ceiling
// windows with bronze mullions and velvet drapes, art-deco ceiling and
// frieze, backlit onyx bar wall with bottles, marble floor and rug, stage with
// a grand piano; mid = (clipped to the glass) stars, searchlights, plane,
// twinkling windows, beacons, traffic; then the jazz trio and the bartender;
// front = bar counter with stools and glasses, velvet sofa and armchair,
// cocktail tables; top = chandeliers (swaying, sparkling crystals), the
// singer's spotlight with dust, candle flames, bar lamps, a guest at the bar.

import {
  css, mix, lighten, darken, linear, radial, glow, glowEllipse, lightCone, makeLayer, makeSprite, drawSprite,
  roundRect, floorQuads, fillQuad,
} from './kit.js';

const WARM = ['#ffd890', '#ffe8b0', '#ffc070', '#fff4d8', '#ffb060'];
const COOL = ['#bfe0ff', '#d8f0ff', '#a0c8ff'];
const BRASS = '#c8a050';
const BRASS_L = '#f4dc98';
const BRASS_D = '#6a4a1a';
const DARK = '#0b0810';
const EMERALD = { light: '#2f8a72', mid: '#0f5446', dark: '#05241e', button: '#c8a050' };
const PLUM = { light: '#8a3a6a', mid: '#4e1a3e', dark: '#1e0818', button: '#d8b060' };

export default {
  id: 'lounge',
  name: { en: 'Lounge', sv: 'Loungen' },
  mood: 'dusk',
  vignette: 0.55,

  setup(env) {
    const { W, H, s, rng, cx } = env;
    const portrait = H > W;
    const st = { portrait };
    st.ceilY = Math.round(H * (portrait ? 0.07 : 0.075));
    st.soffit = st.ceilY + 34 * s;
    st.floorY = Math.round(H * (portrait ? 0.6 : 0.66));
    st.hy = Math.round(H * (portrait ? 0.4 : 0.42));
    st.D = st.floorY - st.hy;
    st.barX0 = Math.round(Math.min(W - 46 * s, cx + Math.min(W * 0.33, 620 * s)));
    st.drapeW = (portrait ? 44 : 78) * s;
    st.zMax = 34;

    // bronze mullions; the centre pane is centred behind the opponent
    const pane = (portrait ? 210 : 300) * s;
    st.mullW = 8 * s;
    st.mullions = [];
    const lim0 = st.drapeW * 0.7, lim1 = st.barX0 - st.drapeW * 0.7;
    for (let k = -14; k <= 14; k++) {
      const x = cx + (k + 0.5) * pane;
      if (x > lim0 && x < lim1) st.mullions.push(x);
    }
    const edges = [st.drapeW * 0.5];
    for (const x of st.mullions) edges.push(x - st.mullW / 2, x + st.mullW / 2);
    edges.push(st.barX0 - st.drapeW * 0.5);
    st.glass = new Path2D();
    for (let i = 0; i < edges.length; i += 2) st.glass.rect(edges[i], st.soffit, edges[i + 1] - edges[i], st.floorY - st.soffit);

    st.moon = {
      x: portrait ? cx + W * 0.18 : cx + Math.min(W * 0.17, 330 * s),
      y: st.soffit + (st.hy - st.soffit) * (portrait ? 0.22 : 0.3),
      r: (portrait ? 24 : 34) * s,
    };

    buildCity(env, st);

    // stars where the sky is open
    st.stars = [];
    for (let i = 0; i < Math.round(160 * env.pm) + 30; i++) {
      const x = rng() * st.barX0, y = st.soffit + rng() * (st.hy - st.soffit) * 0.7;
      if (Math.hypot(x - st.moon.x, y - st.moon.y) < st.moon.r * 3) continue;
      if (y > skyTop(st, x) - 4 * s) continue;
      st.stars.push({ x, y, r: rng.range(0.6, 1.7) * s, ph: rng() * 6, sp: rng.range(0.8, 2.5) });
    }
    // two searchlights sweeping from the far city
    st.search = [
      { x: cx - W * (portrait ? 0.22 : 0.16), ph: rng() * 6, sp: 0.21 },
      { x: cx + W * (portrait ? 0.12 : 0.13), ph: rng() * 6, sp: 0.16 },
    ];
    st.plane = { x: rng() * W, y: st.soffit + (st.hy - st.soffit) * 0.14, v: 18 * s };

    // stage (left, against the glass) with the jazz trio
    const stx = portrait ? cx - W * 0.31 : cx - Math.min(W * 0.34, 640 * s);
    st.stage = { x: stx, y: st.floorY + 24 * s, rx: (portrait ? 170 : 290) * s, ry: 22 * s, cxo: (portrait ? -10 : 40) * s };
    st.piano = { tail: stx - 205 * s, key: stx + 28 * s };
    st.pianist = { x: stx + 62 * s, ph: rng() * 6 };
    // the piano's outline, so the animated city never paints over it
    {
      const x0 = st.piano.tail, x1 = st.piano.key, y = st.stage.y + 4 * s, ct = y - 92 * s;
      st.pianoMask = new Path2D();
      st.pianoMask.rect(-10, -10, W + 20, H + 20);
      st.pianoMask.moveTo(x0 - 2 * s, y);
      for (const [px, py] of [[x0 - 2 * s, ct], [x0 + 28 * s, ct - 126 * s], [x0 + (x1 - x0) * 0.4, ct - 116 * s], [x1 - 66 * s, ct - 10 * s],
        [x1 - 24 * s, ct - 40 * s], [x1 + 26 * s, ct], [x1 + 26 * s, y]]) st.pianoMask.lineTo(px, py);
      st.pianoMask.closePath();
    }
    if (portrait) {
      st.singer = { x: stx - 82 * s, y: st.stage.y + 8 * s, ph: rng() * 6, lean: true };
    } else {
      st.bass = { x: stx + 150 * s, ph: rng() * 6 };
      st.singer = { x: stx + 258 * s, y: st.stage.y + 2 * s, ph: rng() * 6, lean: false };
    }
    st.sequins = [];
    for (let i = 0; i < 26; i++) st.sequins.push({ u: rng.range(-1, 1), v: rng.range(0.1, 0.72), ph: rng() * 6, sp: rng.range(2, 5) });
    st.motes = [];
    for (let i = 0; i < Math.round(50 * env.pm); i++) st.motes.push({ u: rng(), v: rng(), ph: rng() * 6, r: rng.range(0.6, 1.6) * s });

    // bar: counter, bartender, guest
    st.counter = { x0: Math.min(st.barX0 - 40 * s, cx + Math.min(W * 0.25, 480 * s)), top: st.floorY - 44 * s, bot: st.floorY + 82 * s };
    st.bartender = { x: (Math.max(st.counter.x0, st.barX0 - 60 * s) + W) / 2 + (portrait ? 0 : 20 * s), ph: rng() * 7 };
    st.lamps = [];
    st.candles = [];
    st.guest = portrait ? null : { x: Math.min(W - 70 * s, st.counter.x0 + 330 * s), ph: rng() * 9 };

    // chandeliers
    st.chand = [];
    const cs = portrait ? 0.68 : 1;
    for (const side of [-1, 1]) {
      st.chand.push({ x: cx + side * Math.min(W * 0.28, 530 * s), top: st.ceilY * 0.45, len: (portrait ? 70 : 96) * s, ph: rng() * 6, sc: cs });
    }
    st.chSprite = makeChandelier(env, cs);
    return st;
  },

  // ---------------------------------------------------------------------------
  bake(g, env, st) {
    const { W, H, s, rng, cx } = env;
    const { hy, floorY, soffit } = st;

    // ---- dusk sky
    g.fillStyle = linear(g, 0, soffit, 0, hy, [[0, '#0a0a24'], [0.32, '#1a1846'], [0.58, '#3a2462'], [0.78, '#83396c'], [0.92, '#df6e78'], [1, '#ffb27a']]);
    g.fillRect(0, 0, W, hy + 2);
    glowEllipse(g, cx - W * 0.12, hy, W * 0.7, (hy - soffit) * 0.35, '#ff9a6a', 0.35);
    // afterglow cloud streaks, pink underneath, violet above
    for (let i = 0; i < 16; i++) {
      const y = soffit + (hy - soffit) * rng.range(0.35, 0.9);
      const k = (y - soffit) / (hy - soffit);
      const x = rng() * W, w = rng.range(120, 420) * s, h = rng.range(3, 9) * s;
      g.fillStyle = css(mix('#4a3070', '#f08a8a', k), 0.25 + 0.25 * k);
      g.beginPath();
      g.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = css('#ffd0a0', 0.18 * k);
      g.beginPath();
      g.ellipse(x + w * 0.1, y + h * 0.5, w * 0.7, h * 0.35, 0, 0, Math.PI * 2);
      g.fill();
    }
    // moon with halo and maria
    const m = st.moon;
    glow(g, m.x, m.y, m.r * 7, '#8a90d0', 0.3);
    glow(g, m.x, m.y, m.r * 2.4, '#f0eeff', 0.45);
    g.fillStyle = radial(g, m.x - m.r * 0.3, m.y - m.r * 0.3, 0, m.r * 1.25, [[0, '#fffdf4'], [0.7, '#ecE6d8'], [1, '#c8c0c8']]);
    g.beginPath();
    g.arc(m.x, m.y, m.r, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = css('#b0a8b8', 0.4);
    for (const [dx, dy, r] of [[-0.3, -0.15, 0.24], [0.22, 0.12, 0.17], [-0.05, 0.42, 0.12], [0.36, -0.36, 0.1], [0.05, -0.05, 0.08]]) {
      g.beginPath();
      g.arc(m.x + dx * m.r, m.y + dy * m.r, r * m.r, 0, Math.PI * 2);
      g.fill();
    }
    // a thin cloud crossing the moon
    g.fillStyle = css('#5a4a7a', 0.45);
    g.beginPath();
    g.ellipse(m.x + m.r * 0.6, m.y + m.r * 0.5, m.r * 2.2, m.r * 0.16, -0.05, 0, Math.PI * 2);
    g.fill();

    // ---- far skyline on the horizon
    for (const b of st.far) {
      g.fillStyle = css(b.c);
      g.fillRect(b.x, b.top, b.w, hy - b.top + 2 * s);
      if (b.spire) g.fillRect(b.x + b.w / 2 - 1 * s, b.top - b.spire, 2 * s, b.spire);
      if (b.step) g.fillRect(b.x + b.w * 0.2, b.top - b.step, b.w * 0.6, b.step);
      for (const w of b.wins) {
        g.fillStyle = css(w[3], 0.75);
        g.fillRect(w[0], w[1], w[2], w[2]);
      }
    }
    // horizon haze
    g.fillStyle = linear(g, 0, hy - 60 * s, 0, hy + 30 * s, [[0, '#ff9a7a', 0], [0.7, '#ff9a7a', 0.28], [1, '#40284a', 0.4]]);
    g.fillRect(0, hy - 60 * s, W, 90 * s);

    // ---- city carpet far below
    g.fillStyle = linear(g, 0, hy, 0, floorY, [[0, '#3a2440'], [0.15, '#1a1230'], [1, '#07060e']]);
    g.fillRect(0, hy, W, floorY - hy);
    // dark block texture: rooftops between the streets
    for (let i = 0; i < 260; i++) {
      const y = hy + rng() * (floorY - hy);
      const Z = st.D / (y - hy);
      const w = (rng.range(0.15, 0.4) * st.D) / Z, h = (rng.range(0.03, 0.1) * st.D) / Z;
      g.fillStyle = css(rng() < 0.5 ? '#000000' : '#3a2a50', rng.range(0.12, 0.3));
      g.fillRect(rng() * W, y, w, h);
    }
    drawRiver(g, env, st);
    // street glow lines (avenues and cross highways)
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const r of st.roads) {
      g.strokeStyle = css('#ff9a40', r.major ? 0.3 : 0.12);
      g.lineWidth = (r.major ? 1.6 : 0.8) * s;
      g.beginPath();
      if (r.av) {
        const p0 = proj(st, env, r.X, 1.02), p1 = proj(st, env, r.X, st.zMax);
        g.moveTo(p0[0], p0[1]);
        g.lineTo(p1[0], p1[1]);
      } else {
        const y = hy + st.D / r.Z;
        g.moveTo(0, y);
        g.lineTo(W, y);
      }
      g.stroke();
    }
    g.restore();
    drawCityLights(g, env, st, false);
    glowEllipse(g, cx, hy + 6 * s, W * 0.7, 30 * s, '#ffb070', 0.22);
    // near towers rising from the street far below
    for (const b of st.near) drawTower(g, env, st, b);
    if (env.night) {
      // boss night: grade the city, then switch its lights back on
      env.grade(g);
      drawCityLights(g, env, st, true);
      for (const b of st.far) for (const w of b.wins) {
        g.fillStyle = css(w[3], 0.75);
        g.fillRect(w[0], w[1], w[2], w[2]);
      }
      for (const b of st.near) for (const wn of b.wins) {
        g.fillStyle = css(wn[4], 0.9);
        g.fillRect(wn[0], wn[1], wn[2], wn[3]);
      }
      glow(g, st.moon.x, st.moon.y, st.moon.r * 1.4, '#f0f0ff', 0.6);
    }

    // the room is painted on its own layer so the night grade leaves the city lights alone
    const room = makeLayer(W, H, env.dpr);
    paintRoom(room.g, env, st);
    env.grade(room.g);
    g.drawImage(room.canvas, 0, 0, W, H);
    if (env.night) {
      // the backlit onyx keeps glowing
      const px0 = st.barX0 + 26 * s, py0 = soffit + 54 * s, py1 = floorY - 80 * s;
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.fillStyle = radial(g, (px0 + W) / 2, (py0 + py1) / 2, 0, Math.max(W - px0, py1 - py0) * 0.8, [[0, '#ffb050', 0.45], [1, '#a85a20', 0.15]]);
      g.fillRect(px0, py0, W - px0, py1 - py0);
      g.restore();
      glowEllipse(g, W / 2, soffit + 2 * s, W * 0.7, 8 * s, '#ffc070', 0.4);
    }
  },

  // ---------------------------------------------------------------------------
  bakeFront(g, env, st) {
    const { W, H, s, cx } = env;
    drawCounter(g, env, st);
    // foreground: sofa bottom-left, armchair bottom-right, each with a table
    const off = Math.min(W * 0.5, 900 * s);
    const sc = st.portrait ? 0.8 : 1;
    drawSofa(g, env, cx - off + 40 * s, H - 8 * s, 360 * s * sc, 2, EMERALD, 1);
    drawSofa(g, env, cx + off - 10 * s, H - 8 * s, 250 * s * sc, 1, PLUM, -1);
    for (const side of [-1, 1]) {
      const tx = cx + side * Math.min(W * 0.36, 650 * s);
      drawTable(g, env, st, tx, H - 24 * s, 120 * s * sc, side);
    }
    env.grade(g);
    if (env.night) glowEllipse(g, (st.counter.x0 + W) / 2, st.counter.bot + 6 * s, (W - st.counter.x0) * 0.6, 22 * s, '#ffb060', 0.35);
  },


  // ---------------------------------------------------------------------------
  update(dt, env, st) {
    const { W, s } = env;
    for (const c of st.cars) {
      if (c.av) {
        c.Z += c.dir * c.v * dt;
        if (c.Z < 1.02) c.Z = st.zMax * 0.7;
        else if (c.Z > st.zMax * 0.7) c.Z = 1.02;
      } else {
        c.X += c.dir * c.v * dt;
        const lim = (W * 0.6 + 40 * s) * c.Z / st.D;
        if (c.X > lim) c.X = -lim;
        if (c.X < -lim) c.X = lim;
      }
    }
    st.plane.x += st.plane.v * dt;
    if (st.plane.x > W + 60 * s) st.plane.x = -60 * s;
  },

  // ---------------------------------------------------------------------------
  drawMid(g, env, st) {
    const { W, s, t, cx } = env;
    const { hy } = st;
    g.save();
    g.clip(st.glass);
    g.clip(st.pianoMask, 'evenodd');
    // stars
    for (const p of st.stars) {
      const a = 0.3 + 0.7 * Math.abs(Math.sin(t * p.sp + p.ph));
      g.fillStyle = css('#ffffff', a * 0.9);
      g.fillRect(p.x, p.y, p.r, p.r);
    }
    // searchlights sweeping slowly (behind the near towers)
    if (!env.reduced || env.quality > 0) {
      g.save();
      g.clip(st.nearMask, 'evenodd');
      for (const sl of st.search) {
        const a = Math.PI + Math.sin(t * sl.sp + sl.ph) * 0.42;
        lightCone(g, sl.x, hy - 2 * s, a, (hy - st.soffit) * 1.4, 0.035, '#d8e4ff', 0.13);
        glow(g, sl.x, hy - 2 * s, 10 * s, '#f0f4ff', 0.6, true);
      }
      g.restore();
    }
    // a plane drifting across, navigation lights blinking
    const pl = st.plane;
    g.fillStyle = css('#ff3030', Math.sin(t * 5) > 0.6 ? 1 : 0.2);
    g.fillRect(pl.x, pl.y, 2.5 * s, 2.5 * s);
    g.fillStyle = css('#ffffff', Math.sin(t * 5 + 2.5) > 0.75 ? 1 : 0.15);
    g.fillRect(pl.x + 9 * s, pl.y + 1 * s, 2 * s, 2 * s);
    // twinkling office windows on the near towers
    for (const tw of st.twinkle) {
      const on = Math.sin(t * tw.sp + tw.ph) > -0.2;
      g.fillStyle = on ? css(tw.w[4]) : css('#0c0c1c', 0.92);
      g.fillRect(tw.w[0], tw.w[1], tw.w[2], tw.w[3]);
    }
    // tower crowns breathing gold, red beacons
    for (const b of st.near) {
      if (b.crown) {
        const p = 0.55 + 0.45 * Math.sin(t * 0.7 + b.ph);
        glowEllipse(g, b.x + b.w / 2, b.top + 4 * s, b.w * 0.7, 12 * s, b.crown, 0.25 * p);
      }
      if (b.ant && Math.sin(t * 2 + b.ph) > 0.3) glow(g, b.x + b.w / 2, b.top - b.ant, 8 * s, '#ff2a2a', 0.95, true);
    }
    // traffic far below: headlights coming, tail lights going
    g.globalCompositeOperation = 'lighter';
    for (const c of st.cars) {
      const Z = c.Z, X = c.X + (c.av ? c.dir * 0.03 * (st.D / (W * 0.5)) * 8 : 0);
      const x = cx + (X * st.D) / Z, y = hy + st.D / Z + (c.av ? 0 : c.dir * 0.6 * s);
      if (x < 0 || x > W) continue;
      if (behindTower(st, x, y)) continue;
      const sz = Math.max(1, (2.6 * s) / Math.sqrt(Z));
      const col = c.head ? '#fff4d8' : '#ff3a2a';
      g.fillStyle = css(col, 0.95);
      g.fillRect(x - sz / 2, y - sz / 2, sz * (c.av ? 1 : 2), sz * 0.8);
      if (Z < 4) glow(g, x, y, sz * 4, col, 0.35);
    }
    g.restore();

    // ---- the jazz trio
    const b = env.beat();
    drawPianist(g, env, st, t, b);
    if (st.bass) drawBassist(g, env, st, t, b);
    drawSinger(g, env, st, t, b);
    drawBartender(g, env, st, t);
  },

  // ---------------------------------------------------------------------------
  drawTop(g, env, st) {
    const { s, t } = env;
    // singer's spotlight from the ceiling, with drifting dust
    const sg = st.singer;
    const sx = sg.x, sy = sg.y;
    const lx = sx + (st.portrait ? 40 : 90) * s, ly = st.ceilY;
    const ang = Math.atan2(-(sx - lx), sy - ly);
    const len = Math.hypot(sx - lx, sy - ly) + 30 * s;
    const fl = 0.92 + 0.08 * Math.sin(t * 0.9);
    if (env.quality > 0) lightCone(g, lx, ly, ang, len, 0.17, '#ffd8a0', 0.12 * fl);
    glowEllipse(g, sx, sy, 80 * s, 16 * s, '#ffd0a0', 0.4 * fl);
    if (env.quality > 0) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      for (const m of st.motes) {
        const v = (m.v + t * 0.012) % 1;
        const x = lx + (sx - lx) * v + (m.u - 0.5) * 140 * s * v + Math.sin(t * 0.6 + m.ph) * 6 * s;
        const y = ly + (sy - ly) * v;
        g.fillStyle = css('#fff0d0', 0.35 * (0.5 + 0.5 * Math.sin(t * 1.3 + m.ph)));
        g.fillRect(x, y, m.r, m.r);
      }
      g.restore();
    }
    // the guest at the bar, sipping now and then
    if (st.guest) drawGuest(g, env, st, t);
    // bar lamps and candles
    for (const l of st.lamps) {
      const f = 0.94 + 0.06 * Math.sin(t * 3 + l.x);
      glow(g, l.x, l.y, 70 * s * l.sc, '#ffc070', 0.45 * f);
    }
    for (const c of st.candles) {
      const f = 0.85 + 0.15 * Math.sin(t * 9 + c.ph) * Math.sin(t * 3.7 + c.ph);
      glow(g, c.x, c.y - 6 * s * c.sc, 70 * s * c.sc * f, '#ff9a40', 0.5);
      const fx = c.x + Math.sin(t * 4 + c.ph) * 0.8 * s;
      g.fillStyle = css('#fff0b0', 0.95);
      g.beginPath();
      g.ellipse(fx, c.y - 5 * s * c.sc, 2.2 * s * c.sc, 5 * s * c.sc * f, 0, 0, Math.PI * 2);
      g.fill();
      glow(g, fx, c.y - 5 * s * c.sc, 10 * s * c.sc, '#ffd070', 0.9, true);
    }
    // chandeliers: gentle sway, warm bulbs, sparkling crystals
    for (const c of st.chand) {
      const a = env.reduced ? 0 : Math.sin(t * 0.55 + c.ph) * 0.012;
      g.save();
      g.translate(c.x, c.top);
      g.rotate(a);
      g.strokeStyle = css(env.nc('#3a2a14'));
      g.lineWidth = 2.5 * s * c.sc;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, c.len);
      g.stroke();
      drawSprite(g, st.chSprite, 0, c.len);
      const sp = st.chSprite;
      for (const bl of sp.bulbs) glow(g, bl[0], c.len + bl[1], 26 * s * c.sc, '#ffd090', 0.5, true);
      glow(g, 0, c.len + sp.mid, 150 * s * c.sc, '#ffc070', 0.3);
      for (let i = 0; i < sp.crystals.length; i++) {
        const cr = sp.crystals[i];
        const k = Math.sin(t * 2.2 + i * 1.7) * Math.sin(t * 0.9 + i * 0.37);
        if (k > 0.82) glow(g, cr[0], c.len + cr[1], 7 * s * c.sc, '#ffffff', (k - 0.82) * 5, true);
      }
      g.restore();
    }
  },
};

// =============================================================================
// City
// =============================================================================

/** Ground point (X across, Z depth) of the city far below -> screen [x, y]. */
function proj(st, env, X, Z) {
  return [env.cx + (X * st.D) / Z, st.hy + st.D / Z];
}

function riverX(Z) {
  return Math.sin(Z * 0.33 + 0.6) * (0.35 + Z * 0.16);
}

function buildCity(env, st) {
  const { W, s, rng, cx } = env;
  const { hy, D } = st;
  // the river: world X centre line shifted to the left of the view
  st.riverX0 = -(W * (st.portrait ? 0.3 : 0.3)) / D - riverX(1) - 0.2;
  st.riverW = 0.5;
  const inRiver = (X, Z) => Math.abs(X - (st.riverX0 + riverX(Z))) < st.riverW + 0.05;

  // far skyline
  st.far = [];
  let x = -rng.range(0, 30) * s;
  while (x < st.barX0) {
    const w = rng.range(14, 40) * s;
    const d1 = (x - (cx - W * 0.24)) / (W * 0.12), d2 = (x - (cx + W * 0.36)) / (W * 0.1);
    const bump = Math.max(Math.exp(-d1 * d1), 0.8 * Math.exp(-d2 * d2));
    const h = (rng.range(6, 26) + bump * rng.range(20, 90)) * s;
    const b = {
      x, w, top: hy - h, c: mix('#3a2850', '#5a3a62', rng()),
      spire: bump > 0.4 && rng() < 0.3 ? rng.range(8, 26) * s : 0,
      step: rng() < 0.25 ? rng.range(4, 10) * s : 0, wins: [],
    };
    for (let k = 0; k < (w * h) / (60 * s * s); k++) {
      if (rng() < 0.6) b.wins.push([x + rng() * (w - 2 * s), b.top + rng() * h, 1.2 * s, rng.pick(WARM)]);
    }
    st.far.push(b);
    x += w + rng.range(-3, 5) * s;
  }

  // roads: avenues converge on the vanishing point, highways run across
  st.roads = [];
  const span = (W * 0.75) / D;
  for (let X = -Math.ceil(span / 0.7) * 0.7; X <= span; X += 0.7) {
    if (inRiver(X, 1.5)) continue;
    st.roads.push({ av: true, X, major: Math.abs(Math.round(X / 0.7)) % 3 === 1 });
  }
  for (const Z of [1.6, 2.6, 4.2, 7, 12]) st.roads.push({ av: false, Z, major: Z === 2.6 || Z === 7 });

  // city lights: uniform in the world, so they crowd towards the horizon
  st.lights = [];
  const n = Math.round(4200 * Math.max(0.5, env.pm));
  for (let i = 0; i < n; i++) {
    let Z = Math.sqrt(1 + rng() * (st.zMax * st.zMax - 1));
    let X = (rng() * 2 - 1) * ((W * 0.62) * Z) / D;
    const r = rng();
    if (r < 0.35) Z = Math.max(1.02, Math.round(Z / 0.35) * 0.35);
    else if (r < 0.7) X = Math.round(X / 0.35) * 0.35 + rng.range(-0.02, 0.02);
    if (inRiver(X, Z)) continue;
    const [px, py] = proj(st, env, X, Z);
    if (px < -4 || px > W + 4) continue;
    const near = 1 - Z / st.zMax;
    const c = rng() < 0.6 ? rng.pick(['#ffb050', '#ffa040', '#ffc070']) : rng() < 0.75 ? rng.pick(WARM) : rng.pick(COOL);
    st.lights.push([px, py, Math.max(0.7 * s, (2.4 * s) / Math.sqrt(Z)), c, rng.range(0.45, 1) * (0.45 + 0.55 * near)]);
  }
  // plus lit blocks spread evenly over the screen, so the near city is busy too
  const n2 = Math.round(2600 * Math.max(0.5, env.pm));
  for (let i = 0; i < n2; i++) {
    const py = hy + 2 * s + rng() * (st.floorY - hy);
    const Z = D / (py - hy);
    if (Z > st.zMax) continue;
    const px = rng() * W;
    let X = ((px - cx) * Z) / D;
    if (rng() < 0.5) X = Math.round(X / 0.35) * 0.35 + rng.range(-0.03, 0.03);
    if (inRiver(X, Z)) continue;
    const q = proj(st, env, X, Z);
    const c = rng() < 0.5 ? rng.pick(['#ffb050', '#ffc070']) : rng() < 0.7 ? rng.pick(WARM) : rng.pick(COOL);
    st.lights.push([q[0], q[1], Math.max(0.7 * s, (2.2 * s) / Math.sqrt(Z)) * rng.range(0.7, 1.2), c, rng.range(0.35, 0.95)]);
  }
  // street lamps along the avenues
  for (const r of st.roads) {
    if (!r.av) continue;
    for (let Z = 1.05; Z < st.zMax; Z *= 1.07) {
      for (const d of [-0.05, 0.05]) {
        const q = proj(st, env, r.X + d, Z);
        if (q[0] < 0 || q[0] > W) continue;
        st.lights.push([q[0], q[1], Math.max(0.7 * s, (2 * s) / Math.sqrt(Z)), '#ffd080', 0.85]);
      }
    }
  }
  // bridges over the river: lines of lamps
  st.bridges = [2.1, 4.8, 9.5];
  for (const Z of st.bridges) {
    const xc = st.riverX0 + riverX(Z);
    for (let X = xc - st.riverW - 0.12; X <= xc + st.riverW + 0.12; X += 0.06) {
      const [px, py] = proj(st, env, X, Z);
      st.lights.push([px, py - 1 * s, Math.max(0.8 * s, (2.2 * s) / Math.sqrt(Z)), '#fff0c0', 0.95]);
    }
  }

  // near towers at the sides, keeping the centre open
  st.near = [];
  st.twinkle = [];
  const keep = W * (st.portrait ? 0.3 : 0.2);
  x = st.drapeW * 0.2 - rng.range(0, 30) * s;
  while (x < st.barX0) {
    const w = rng.range(70, 150) * s * (st.portrait ? 0.75 : 1);
    if (Math.abs(x + w / 2 - cx) < keep + w / 2) { x += 30 * s; continue; }
    if (rng() < 0.28) { x += w * 0.6; continue; }
    const top = hy - rng.range(-70, 230) * s;
    const b = {
      x, w, top, ph: rng() * 6,
      base: mix('#141632', '#2a2248', rng() * 0.6),
      ant: top < hy - 80 * s && rng() < 0.5 ? rng.range(18, 50) * s : 0,
      crown: top < hy && rng() < 0.45 ? rng.pick(['#ffd890', '#ffe8c0', '#c8e0ff']) : null,
      roof: top > hy - 10 * s ? (top - hy + 10 * s) * 0.18 + 6 * s : 0,
      heli: false, wins: [],
    };
    b.heli = b.roof > 10 * s && rng() < 0.5;
    if (rng() < 0.3) b.base = mix(b.base, '#1a4060', 0.5);
    const cw = 9 * s, rh = 11 * s;
    const style = rng.int(0, 2);
    const pLit = rng.range(0.25, 0.55);
    const warm = rng() < 0.6;
    for (let yy = top + 14 * s; yy < st.floorY; yy += rh) {
      if (style === 1) {
        if (rng() > pLit + 0.1) continue;
        b.wins.push([x + 4 * s, yy, w - 8 * s, rh * 0.4, warm ? rng.pick(WARM) : rng.pick(COOL)]);
        continue;
      }
      for (let xx = x + cw * 0.6; xx < x + w - cw * 0.8; xx += cw) {
        if (rng() > pLit) continue;
        b.wins.push([xx, yy, style === 2 ? cw * 0.3 : cw * 0.55, rh * 0.55, warm ? rng.pick(WARM) : rng.pick(COOL)]);
      }
    }
    for (let i = 0; i < b.wins.length; i += 17) st.twinkle.push({ w: b.wins[i], ph: rng() * 100, sp: rng.range(0.05, 0.18) });
    st.near.push(b);
    x += w + rng.range(16, 90) * s;
  }
  st.nearMask = new Path2D();
  st.nearMask.rect(-10, -10, W + 20, st.floorY + 20);
  for (const b of st.near) st.nearMask.rect(b.x, b.top - b.ant, b.w, st.floorY - b.top + b.ant + 10);

  // traffic
  st.cars = [];
  const majors = st.roads.filter((r) => r.av && r.major);
  const highways = st.roads.filter((r) => !r.av && r.major);
  const nc = Math.round(70 * Math.max(0.4, env.pm));
  for (let i = 0; i < nc; i++) {
    if (rng() < 0.55 && majors.length) {
      const r = rng.pick(majors);
      const dir = rng.sign();
      st.cars.push({ av: true, X: r.X, Z: rng.range(1.05, st.zMax * 0.7), dir, head: dir < 0, v: rng.range(0.25, 0.5) });
    } else if (highways.length) {
      const r = rng.pick(highways);
      const dir = rng.sign();
      st.cars.push({ av: false, X: rng.range(-1, 1) * (W * 0.6 * r.Z) / D, Z: r.Z, dir, head: dir > 0, v: rng.range(0.6, 1.1) });
    }
  }
}

function drawCityLights(g, env, st, occlude) {
  const { s } = env;
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const p of st.lights) {
    if (occlude && behindTower(st, p[0], p[1])) continue;
    g.fillStyle = css(p[3], p[4]);
    g.fillRect(p[0], p[1], p[2], p[2]);
  }
  for (const p of st.lights) {
    if (p[2] > 2 * s && p[4] > 0.6 && !(occlude && behindTower(st, p[0], p[1]))) glow(g, p[0], p[1], p[2] * 4, p[3], 0.1);
  }
  g.restore();
}

/** Top of the skyline (far and near) at screen x. */
function skyTop(st, x) {
  let top = st.hy;
  for (const b of st.far) if (x >= b.x && x <= b.x + b.w) top = Math.min(top, b.top - b.spire);
  for (const b of st.near) if (x >= b.x && x <= b.x + b.w) top = Math.min(top, b.top - b.ant);
  return top;
}

function behindTower(st, x, y) {
  for (const b of st.near) if (x >= b.x && x <= b.x + b.w && y >= b.top) return true;
  return false;
}

function drawRiver(g, env, st) {
  const { s } = env;
  const left = [], right = [];
  for (let Z = 1; Z <= st.zMax; Z *= 1.08) {
    const xc = st.riverX0 + riverX(Z);
    left.push(proj(st, env, xc - st.riverW, Z));
    right.push(proj(st, env, xc + st.riverW, Z));
  }
  g.beginPath();
  g.moveTo(left[0][0], left[0][1] + 40 * s);
  for (const p of left) g.lineTo(p[0], p[1]);
  for (let i = right.length - 1; i >= 0; i--) g.lineTo(right[i][0], right[i][1]);
  g.lineTo(right[0][0], right[0][1] + 40 * s);
  g.closePath();
  g.fillStyle = linear(g, 0, st.hy, 0, st.floorY, [[0, '#e0808a'], [0.12, '#8a4a78'], [0.5, '#2a1a48'], [1, '#100c22']]);
  g.fill();
  // ripples catching the sky
  g.save();
  g.clip();
  for (let i = 0; i < 140; i++) {
    const Z = 1 + env.rng() * 14;
    const xc = st.riverX0 + riverX(Z) + env.rng.range(-st.riverW, st.riverW) * 0.8;
    const [px, py] = proj(st, env, xc, Z);
    g.fillStyle = css('#ffc8b0', 0.25 / Math.sqrt(Z));
    g.fillRect(px - (8 * s) / Math.sqrt(Z), py, (16 * s) / Math.sqrt(Z), Math.max(0.6, s / Z));
  }
  g.restore();
  // embankment lights
  for (const arr of [left, right]) {
    g.strokeStyle = css('#ffb860', 0.35);
    g.lineWidth = 1.2 * s;
    g.beginPath();
    g.moveTo(arr[0][0], arr[0][1]);
    for (const p of arr) g.lineTo(p[0], p[1]);
    g.stroke();
  }
}

function drawTower(g, env, st, b) {
  const { s } = env;
  const { x, w, top } = b;
  const bot = st.floorY + 4;
  g.fillStyle = linear(g, x, 0, x + w, 0, [[0, lighten(b.base, 0.14)], [0.3, b.base], [1, darken(b.base, 0.4)]]);
  g.fillRect(x, top, w, bot - top);
  // roof seen from above when below eye level, with plant and helipad
  if (b.roof) {
    g.fillStyle = css(lighten(b.base, 0.2));
    g.beginPath();
    g.moveTo(x, top);
    g.lineTo(x + w, top);
    g.lineTo(x + w - 6 * s, top - b.roof);
    g.lineTo(x + 6 * s, top - b.roof);
    g.closePath();
    g.fill();
    if (b.heli) {
      g.strokeStyle = css('#e8e8f0', 0.6);
      g.lineWidth = 1 * s;
      g.beginPath();
      g.ellipse(x + w / 2, top - b.roof / 2, w * 0.22, b.roof * 0.32, 0, 0, Math.PI * 2);
      g.stroke();
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        glow(g, x + w / 2 + Math.cos(a) * w * 0.26, top - b.roof / 2 + Math.sin(a) * b.roof * 0.38, 3 * s, '#a0ff80', 0.8, true);
      }
    } else {
      g.fillStyle = css(darken(b.base, 0.3));
      g.fillRect(x + w * 0.2, top - b.roof * 0.7 - 6 * s, w * 0.22, 8 * s);
      g.fillRect(x + w * 0.55, top - b.roof * 0.5 - 4 * s, w * 0.15, 5 * s);
    }
  }
  if (b.ant) {
    g.strokeStyle = css('#4a4a6a');
    g.lineWidth = 1.5 * s;
    g.beginPath();
    g.moveTo(x + w / 2, top);
    g.lineTo(x + w / 2, top - b.ant);
    g.stroke();
  }
  if (b.crown) {
    // art-deco lit crown: stepped outline
    g.strokeStyle = css(b.crown, 0.8);
    g.lineWidth = 1.5 * s;
    g.beginPath();
    g.moveTo(x, top + 8 * s);
    g.lineTo(x + w * 0.2, top + 8 * s);
    g.lineTo(x + w * 0.2, top + 3 * s);
    g.lineTo(x + w * 0.8, top + 3 * s);
    g.lineTo(x + w * 0.8, top + 8 * s);
    g.lineTo(x + w, top + 8 * s);
    g.stroke();
  }
  for (const wn of b.wins) {
    g.fillStyle = css(wn[4], 0.9);
    g.fillRect(wn[0], wn[1], wn[2], wn[3]);
  }
  // dusk rim on the sunset side, darker towards the street
  g.fillStyle = css('#ff9a8a', 0.22);
  g.fillRect(x, top, 2 * s, bot - top);
  g.fillStyle = linear(g, 0, top, 0, bot, [[0, '#000000', 0], [1, '#000000', 0.5]]);
  g.fillRect(x, top, w, bot - top);
}

// =============================================================================
// Interior
// =============================================================================

/** Everything inside the lounge that sits behind the performers. */
function paintRoom(g, env, st) {
  const { W, s, cx } = env;
  const { floorY, soffit } = st;
  // ---- the glass: faint tint, interior reflections, cove glow
  g.save();
  g.clip(st.glass);
  g.fillStyle = css('#1a2040', 0.12);
  g.fillRect(0, soffit, W, floorY - soffit);
  g.fillStyle = css('#ffffff', 0.035);
  for (const x of st.mullions) {
    g.beginPath();
    g.moveTo(x + 30 * s, soffit);
    g.lineTo(x + 110 * s, soffit);
    g.lineTo(x - 20 * s, floorY);
    g.lineTo(x - 100 * s, floorY);
    g.fill();
  }
  for (const c of st.chand) glow(g, c.x + (c.x - cx) * 0.08, soffit + c.len + 60 * s, 90 * s * c.sc, '#ffd8a0', 0.12);
  g.fillStyle = linear(g, 0, soffit, 0, soffit + 60 * s, [[0, '#ffc880', 0.22], [1, '#ffc880', 0]]);
  g.fillRect(0, soffit, W, 60 * s);
  g.restore();

  // ---- mullions and the low marble sill
  for (const x of st.mullions) {
    g.fillStyle = linear(g, x - st.mullW / 2, 0, x + st.mullW / 2, 0, [[0, '#1a120c'], [0.35, '#8a6a40'], [0.55, '#3a2a1a'], [1, '#120c08']]);
    g.fillRect(x - st.mullW / 2, soffit, st.mullW, floorY - soffit);
  }
  g.fillStyle = linear(g, 0, floorY - 10 * s, 0, floorY, [[0, '#3a3038'], [1, '#141016']]);
  g.fillRect(0, floorY - 10 * s, st.barX0, 10 * s);
  g.fillStyle = css(BRASS, 0.8);
  g.fillRect(0, floorY - 11 * s, st.barX0, 1.5 * s);

  // ---- ceiling, fascia with art-deco frieze
  drawCeiling(g, env, st);

  // ---- velvet drapes at the window edges
  drawDrape(g, env, st, 0, st.drapeW, 1);
  drawDrape(g, env, st, st.barX0 - st.drapeW, st.barX0, -1);

  // ---- bar wall with backlit onyx and bottles
  drawBarWall(g, env, st);

  // ---- marble floor, reflections and rug
  drawFloor(g, env, st);

  // ---- stage platform and the grand piano
  drawStage(g, env, st);
  drawPiano(g, env, st);
}

function drawCeiling(g, env, st) {
  const { W, s, cx } = env;
  const { ceilY, soffit, hy } = st;
  g.fillStyle = linear(g, 0, 0, 0, ceilY, [[0, '#120a10'], [1, '#2a1a1e']]);
  g.fillRect(0, 0, W, ceilY);
  // coffer lines in perspective
  const k = hy / (hy - ceilY);
  g.strokeStyle = css(BRASS, 0.45);
  g.lineWidth = 1.5 * s;
  for (let i = -16; i <= 16; i++) {
    const xb = cx + i * 170 * s;
    g.beginPath();
    g.moveTo(xb, ceilY);
    g.lineTo(cx + (xb - cx) * k, 0);
    g.stroke();
  }
  for (const f of [0.35, 0.68]) {
    g.beginPath();
    g.moveTo(0, ceilY * f);
    g.lineTo(W, ceilY * f);
    g.stroke();
  }
  // recessed downlights
  for (let i = -8; i <= 8; i++) {
    const x = cx + (i + 0.5) * 170 * s;
    glowEllipse(g, x, ceilY * 0.84, 10 * s, 3 * s, '#fff0d0', 0.6);
  }
  // fascia with a sunburst frieze
  g.fillStyle = linear(g, 0, ceilY, 0, soffit, [[0, '#3a2818'], [0.5, '#24180e'], [1, '#140c08']]);
  g.fillRect(0, ceilY, W, soffit - ceilY);
  g.fillStyle = css(BRASS);
  g.fillRect(0, ceilY, W, 2 * s);
  g.fillRect(0, soffit - 3 * s, W, 3 * s);
  const fh = soffit - ceilY - 8 * s;
  const fw = fh * 2.2;
  g.strokeStyle = css(BRASS, 0.75);
  g.lineWidth = 1.1 * s;
  for (let x = (cx % fw) - fw; x < W + fw; x += fw) {
    const bx = x + fw / 2, by = soffit - 5 * s;
    g.beginPath();
    g.arc(bx, by, fh * 0.9, Math.PI, 0);
    g.stroke();
    for (let r = 0; r < 7; r++) {
      const a = Math.PI + ((r + 0.5) / 7) * Math.PI;
      g.beginPath();
      g.moveTo(bx + Math.cos(a) * fh * 0.25, by + Math.sin(a) * fh * 0.25);
      g.lineTo(bx + Math.cos(a) * fh * 0.85, by + Math.sin(a) * fh * 0.85);
      g.stroke();
    }
    g.fillStyle = css(BRASS_L, 0.8);
    g.beginPath();
    g.arc(bx, by, fh * 0.18, Math.PI, 0);
    g.fill();
    g.beginPath();
    g.moveTo(x, by);
    g.lineTo(x, ceilY + 5 * s);
    g.stroke();
  }
  // cove light under the fascia
  g.fillStyle = css('#ffe0a0', 0.9);
  g.fillRect(0, soffit, W, 1.4 * s);
  glowEllipse(g, W / 2, soffit + 2 * s, W * 0.7, 10 * s, '#ffc070', 0.35);
}

function drawDrape(g, env, st, x0, x1, dir) {
  const { s, rng } = env;
  const { soffit, floorY } = st;
  const w = x1 - x0;
  const tieY = soffit + (floorY - soffit) * 0.58;
  // the drape is gathered to the outer side (dir = +1: gathered to the left edge)
  const outer = dir > 0 ? x0 : x1;
  const inner = dir > 0 ? x1 : x0;
  const pinch = outer + (inner - outer) * 0.52;
  g.save();
  g.beginPath();
  g.moveTo(outer, soffit - 4 * s);
  g.lineTo(inner + dir * 8 * s, soffit - 4 * s);
  g.bezierCurveTo(inner + dir * 4 * s, soffit + (tieY - soffit) * 0.5, pinch, tieY - 60 * s, pinch, tieY);
  g.bezierCurveTo(pinch, tieY + 50 * s, inner + dir * 14 * s, floorY - 70 * s, inner + dir * 18 * s, floorY + 4 * s);
  g.lineTo(outer, floorY + 4 * s);
  g.closePath();
  g.fillStyle = css('#0a2a2a');
  g.fill();
  g.clip();
  // vertical velvet folds
  const n = Math.max(4, Math.round(w / (12 * s)));
  for (let i = 0; i < n + 2; i++) {
    const fx = outer + (dir * (i * w)) / n - (dir > 0 ? 0 : w / n);
    const fw = w / n;
    g.fillStyle = linear(g, fx, 0, fx + fw, 0, [[0, '#04181a'], [0.4, rng() < 0.5 ? '#1e6a64' : '#18584f'], [0.6, '#2a7a70'], [1, '#05191a']]);
    g.fillRect(Math.min(fx, fx + fw) - 1, soffit - 6 * s, Math.abs(fw) + 2, floorY - soffit + 14 * s);
  }
  // light from the window on the inner edge, shadow at the top
  g.fillStyle = linear(g, inner, 0, outer, 0, [[0, '#ffb0a0', 0.18], [0.3, '#ffb0a0', 0], [1, '#000000', 0.4]]);
  g.fillRect(Math.min(x0, x1) - 30 * s, soffit - 6 * s, w + 60 * s, floorY - soffit + 14 * s);
  g.fillStyle = linear(g, 0, soffit, 0, soffit + 60 * s, [[0, '#000000', 0.5], [1, '#000000', 0]]);
  g.fillRect(Math.min(x0, x1) - 30 * s, soffit - 6 * s, w + 60 * s, 66 * s);
  g.restore();
  // gold tieback with tassel
  g.strokeStyle = css(BRASS);
  g.lineWidth = 4 * s;
  g.beginPath();
  g.moveTo(outer, tieY - 4 * s);
  g.quadraticCurveTo((outer + pinch) / 2, tieY + 10 * s, pinch + dir * 4 * s, tieY);
  g.stroke();
  g.fillStyle = linear(g, 0, tieY, 0, tieY + 40 * s, [[0, BRASS_L], [1, BRASS_D]]);
  g.beginPath();
  g.moveTo(pinch + dir * 2 * s, tieY + 2 * s);
  g.lineTo(pinch + dir * 9 * s, tieY + 36 * s);
  g.lineTo(pinch - dir * 5 * s, tieY + 36 * s);
  g.closePath();
  g.fill();
  g.beginPath();
  g.arc(pinch + dir * 2 * s, tieY + 2 * s, 4 * s, 0, Math.PI * 2);
  g.fill();
  // rod finial above
  g.fillStyle = css(BRASS);
  g.fillRect(Math.min(x0, x1) - 6 * s, soffit - 2 * s, w + 12 * s, 4 * s);
}

function drawBarWall(g, env, st) {
  const { W, s, rng } = env;
  const { ceilY, soffit, floorY, barX0 } = st;
  const x0 = barX0;
  // walnut wall
  g.fillStyle = linear(g, x0, 0, W, 0, [[0, '#2a1810'], [0.5, '#3a2216'], [1, '#1e120a']]);
  g.fillRect(x0, soffit, W - x0, floorY - soffit);
  g.strokeStyle = css('#000000', 0.25);
  g.lineWidth = 1 * s;
  for (let i = 0; i < 40; i++) {
    const x = rng.range(x0, W);
    g.beginPath();
    g.moveTo(x, soffit);
    g.bezierCurveTo(x + rng.range(-8, 8) * s, soffit + 100 * s, x + rng.range(-8, 8) * s, floorY - 100 * s, x + rng.range(-6, 6) * s, floorY);
    g.stroke();
  }
  // backlit onyx panel
  const px0 = x0 + 26 * s, px1 = W + 4 * s;
  const py0 = soffit + 54 * s, py1 = floorY - 80 * s;
  g.fillStyle = radial(g, (px0 + px1) / 2, (py0 + py1) / 2, 0, Math.max(px1 - px0, py1 - py0) * 0.8, [[0, '#ffe0a0'], [0.5, '#f0a850'], [1, '#a85a20']]);
  g.fillRect(px0, py0, px1 - px0, py1 - py0);
  g.save();
  g.beginPath();
  g.rect(px0, py0, px1 - px0, py1 - py0);
  g.clip();
  for (let i = 0; i < 26; i++) {
    g.strokeStyle = css(rng() < 0.5 ? '#fff4d0' : '#8a4010', rng.range(0.15, 0.4));
    g.lineWidth = rng.range(0.6, 3) * s;
    let x = rng.range(px0, px1), y = py0 - 10 * s;
    g.beginPath();
    g.moveTo(x, y);
    while (y < py1 + 10 * s) {
      const nx = x + rng.range(-30, 30) * s, ny = y + rng.range(20, 60) * s;
      g.quadraticCurveTo(x + rng.range(-20, 20) * s, (y + ny) / 2, nx, ny);
      x = nx;
      y = ny;
    }
    g.stroke();
  }
  g.restore();
  // glass shelves with backlit bottles
  const shelves = 3;
  for (let k = 0; k < shelves; k++) {
    const sy = py0 + (py1 - py0) * ((k + 1) / (shelves + 0.25));
    for (let x = px0 + 6 * s; x < px1 - 10 * s; x += rng.range(13, 21) * s) {
      const h = rng.range(32, 56) * s, w = rng.range(9, 15) * s;
      const c = rng.pick(['#5a2a08', '#2a4a1a', '#7a5a30', '#4a1010', '#1a2a3a', '#8a5010', '#d8c8a0']);
      g.fillStyle = css(c, 0.88);
      roundRect(g, x, sy - h * 0.7, w, h * 0.7, 3 * s);
      g.fill();
      g.beginPath();
      g.moveTo(x + w * 0.2, sy - h * 0.68);
      g.quadraticCurveTo(x + w * 0.35, sy - h * 0.8, x + w * 0.38, sy - h);
      g.lineTo(x + w * 0.62, sy - h);
      g.quadraticCurveTo(x + w * 0.65, sy - h * 0.8, x + w * 0.8, sy - h * 0.68);
      g.fill();
      g.fillStyle = css('#fff0c0', 0.5);
      g.fillRect(x + 1.5 * s, sy - h * 0.62, 1.5 * s, h * 0.5);
      g.fillStyle = css(rng.pick(['#f4ecd8', '#1a1a1a', '#c8a050']), 0.75);
      g.fillRect(x + 1 * s, sy - h * 0.42, w - 2 * s, h * 0.16);
    }
    g.fillStyle = css('#ffffff', 0.55);
    g.fillRect(px0, sy, px1 - px0, 2 * s);
    g.fillStyle = css('#000000', 0.25);
    g.fillRect(px0, sy + 2 * s, px1 - px0, 4 * s);
  }
  // brass frame and sunburst crest
  g.strokeStyle = css(BRASS);
  g.lineWidth = 4 * s;
  g.strokeRect(px0, py0, px1 - px0 + 10 * s, py1 - py0);
  const sbx = (px0 + Math.min(px1, W)) / 2, sby = py0 - 6 * s;
  g.lineWidth = 1.4 * s;
  for (let r = 0; r < 11; r++) {
    const a = Math.PI + ((r + 0.5) / 11) * Math.PI;
    g.beginPath();
    g.moveTo(sbx + Math.cos(a) * 10 * s, sby + Math.sin(a) * 10 * s);
    g.lineTo(sbx + Math.cos(a) * 40 * s, sby + Math.sin(a) * 40 * s);
    g.stroke();
  }
  g.fillStyle = css(BRASS_L);
  g.beginPath();
  g.arc(sbx, sby, 9 * s, Math.PI, 0);
  g.fill();
  // fluted brass pilaster at the corner
  const pw = 22 * s;
  g.fillStyle = linear(g, x0 - pw / 2, 0, x0 + pw / 2, 0, [[0, BRASS_D], [0.3, BRASS_L], [0.6, BRASS], [1, BRASS_D]]);
  g.fillRect(x0 - pw / 2, ceilY, pw, floorY - ceilY);
  g.fillStyle = css(BRASS_D, 0.6);
  for (let k = -2; k <= 2; k++) g.fillRect(x0 + k * 4 * s - 0.7 * s, soffit + 20 * s, 1.4 * s, floorY - soffit - 40 * s);
  // back cabinet under the panel
  g.fillStyle = linear(g, 0, py1, 0, floorY, [[0, '#1a0e08'], [1, '#0a0604']]);
  g.fillRect(x0 + pw / 2, py1 + 4 * s, W - x0, floorY - py1);
  g.fillStyle = css(BRASS, 0.8);
  g.fillRect(x0 + pw / 2, py1 + 4 * s, W - x0, 2 * s);
  // the panel's warm spill onto the window glass and floor
  glowEllipse(g, x0, (py0 + py1) / 2, 140 * s, (py1 - py0) * 0.7, '#ffb060', 0.18);
}

function drawFloor(g, env, st) {
  const { W, H, s, cx } = env;
  const { floorY, hy } = st;
  floorQuads(W, H, cx, hy, floorY, 120 * s, (q, c, r) => {
    const k = ((c * 7 + r * 13) % 5) / 5;
    g.fillStyle = css((c + r) % 2 ? mix('#1a1418', '#221a20', k) : mix('#2c2228', '#362a30', k));
    fillQuad(g, q);
    g.strokeStyle = css(BRASS, 0.2);
    g.lineWidth = Math.max(0.6, 0.9 * s);
    g.stroke();
  });
  // marble veins
  const rng = env.rng;
  g.strokeStyle = css('#ffffff', 0.05);
  g.lineWidth = 1 * s;
  for (let i = 0; i < 50; i++) {
    const x = rng() * W, y = rng.range(floorY, H);
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + rng.range(-40, 40) * s, y + rng.range(-6, 6) * s, x + rng.range(-90, 90) * s, y + rng.range(-10, 10) * s);
    g.stroke();
  }
  // polished reflections: dusk sky through the glass, bar glow, chandeliers
  g.fillStyle = linear(g, 0, floorY, 0, H, [[0, '#d07080', 0.22], [0.35, '#40305a', 0.12], [1, '#000000', 0.4]]);
  g.fillRect(0, floorY, st.barX0, H - floorY);
  g.fillStyle = linear(g, 0, floorY, 0, H, [[0, '#000000', 0.2], [1, '#000000', 0.45]]);
  g.fillRect(st.barX0, floorY, W - st.barX0, H - floorY);
  glowEllipse(g, (st.barX0 + W) / 2, floorY + 110 * s, (W - st.barX0) * 0.8 + 60 * s, 120 * s, '#ffa050', 0.16);
  for (const c of st.chand) glowEllipse(g, c.x, floorY + (H - floorY) * 0.35, 40 * s, (H - floorY) * 0.3, '#ffd090', 0.12);
  glowEllipse(g, st.moon.x, floorY + (H - floorY) * 0.3, 30 * s, (H - floorY) * 0.3, '#d8d8ff', 0.08);
  // round deco rug in the middle: fringe, border bands, fan medallions
  const ry = floorY + (H - floorY) * 0.56, rx = Math.min(W * 0.4, 680 * s), rh = (H - floorY) * 0.27;
  const ell = (f) => {
    g.beginPath();
    g.ellipse(cx, ry, rx * f, rh * f, 0, 0, Math.PI * 2);
  };
  g.fillStyle = css('#000000', 0.35);
  g.beginPath();
  g.ellipse(cx, ry + 6 * s, rx * 1.02, rh * 1.04, 0, 0, Math.PI * 2);
  g.fill();
  // fringe
  g.strokeStyle = css('#d8c8a0', 0.5);
  g.lineWidth = 1 * s;
  for (let i = 0; i < 160; i++) {
    const a = (i / 160) * Math.PI * 2;
    const x1 = cx + Math.cos(a) * rx, y1 = ry + Math.sin(a) * rh;
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x1 + Math.cos(a) * 7 * s, y1 + Math.sin(a) * 3 * s);
    g.stroke();
  }
  ell(1);
  g.fillStyle = css('#0c2a2c');
  g.fill();
  ell(0.9);
  g.fillStyle = css('#6a1e2e');
  g.fill();
  ell(0.84);
  g.fillStyle = radial(g, cx, ry, 0, rx * 0.84, [[0, '#164446'], [0.75, '#0f3436'], [1, '#0a2628']]);
  g.fill();
  // fan medallions in the border band
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const bx = cx + Math.cos(a) * rx * 0.87, by = ry + Math.sin(a) * rh * 0.87;
    g.fillStyle = css(BRASS, 0.55);
    g.beginPath();
    g.ellipse(bx, by, 7 * s, 3 * s * (rh / rx) * 3, a, 0, Math.PI * 2);
    g.fill();
  }
  // inner sunburst
  g.strokeStyle = css(BRASS, 0.35);
  g.lineWidth = 1 * s;
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * rx * 0.22, ry + Math.sin(a) * rh * 0.22);
    g.lineTo(cx + Math.cos(a) * rx * (i % 2 ? 0.6 : 0.72), ry + Math.sin(a) * rh * (i % 2 ? 0.6 : 0.72));
    g.stroke();
  }
  for (const [f, al, lw] of [[1, 0.9, 2], [0.9, 0.8, 1.4], [0.84, 0.9, 2], [0.74, 0.5, 1], [0.22, 0.6, 1.4]]) {
    ell(f);
    g.strokeStyle = css(BRASS, al);
    g.lineWidth = lw * s;
    g.stroke();
  }
  ell(1);
  g.fillStyle = linear(g, 0, ry - rh, 0, ry + rh, [[0, '#d07080', 0.1], [1, '#000000', 0.3]]);
  g.fill();
}

function drawStage(g, env, st) {
  const { s } = env;
  const sg = st.stage;
  const x = sg.x + sg.cxo;
  // front face
  g.fillStyle = linear(g, 0, sg.y, 0, sg.y + 16 * s, [[0, '#2a1a14'], [1, '#0a0606']]);
  g.beginPath();
  g.ellipse(x, sg.y + 14 * s, sg.rx, sg.ry, 0, 0, Math.PI);
  g.lineTo(x - sg.rx, sg.y);
  g.ellipse(x, sg.y, sg.rx, sg.ry, 0, Math.PI, 0, true);
  g.closePath();
  g.fill();
  // top: dark parquet with brass edge
  g.fillStyle = linear(g, 0, sg.y - sg.ry, 0, sg.y + sg.ry, [[0, '#3a2418'], [1, '#5a3a24']]);
  g.beginPath();
  g.ellipse(x, sg.y, sg.rx, sg.ry, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = css(BRASS);
  g.lineWidth = 2 * s;
  g.stroke();
  // little lights along the edge
  for (let i = 0; i <= 14; i++) {
    const a = Math.PI * (i / 14);
    glow(g, x + Math.cos(a) * sg.rx, sg.y + 8 * s + Math.sin(a) * sg.ry, 6 * s, '#ffd080', 0.8, true);
  }
  // mic stand for the singer (vintage chrome)
  const m = st.singer;
  if (!m.lean) {
    const mx = m.x + 26 * s;
    g.strokeStyle = css('#8a8a90');
    g.lineWidth = 2 * s;
    g.beginPath();
    g.moveTo(mx, m.y);
    g.lineTo(mx, m.y - 150 * s);
    g.lineTo(mx - 10 * s, m.y - 158 * s);
    g.stroke();
    g.fillStyle = css('#2a2a2e');
    g.beginPath();
    g.ellipse(mx, m.y, 16 * s, 3.5 * s, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = linear(g, mx - 18 * s, 0, mx - 6 * s, 0, [[0, '#606068'], [0.5, '#f0f0f8'], [1, '#505058']]);
    roundRect(g, mx - 18 * s, m.y - 168 * s, 12 * s, 17 * s, 5 * s);
    g.fill();
  }
}

/** Grand piano in profile on the stage, lid open; keyboard end on the right. */
function drawPiano(g, env, st) {
  const { s } = env;
  const y = st.stage.y + 4 * s;
  const x0 = st.piano.tail, x1 = st.piano.key;
  const caseTop = y - 92 * s, caseBot = y - 62 * s;
  // legs with brass casters + lyre
  for (const lx of [x0 + 30 * s, x1 - 24 * s]) {
    g.fillStyle = css('#060408');
    g.beginPath();
    g.moveTo(lx - 7 * s, caseBot);
    g.lineTo(lx + 7 * s, caseBot);
    g.lineTo(lx + 4 * s, y - 6 * s);
    g.lineTo(lx - 4 * s, y - 6 * s);
    g.fill();
    g.fillStyle = css(BRASS);
    g.fillRect(lx - 5 * s, y - 7 * s, 10 * s, 5 * s);
  }
  g.fillStyle = css('#060408');
  g.fillRect(x1 - 70 * s, caseBot, 5 * s, y - caseBot - 14 * s);
  g.fillStyle = css(BRASS);
  for (const dx of [-75, -67, -59]) g.fillRect(x1 + dx * s, y - 14 * s, 5 * s, 2 * s);
  // open lid (seen edge-on from the side), prop stick
  g.fillStyle = linear(g, 0, caseTop - 130 * s, 0, caseTop, [[0, '#1a1420'], [1, '#050306']]);
  g.beginPath();
  g.moveTo(x0 + 6 * s, caseTop - 2 * s);
  g.lineTo(x0 + 30 * s, caseTop - 122 * s);
  g.quadraticCurveTo(x0 + (x1 - x0) * 0.4, caseTop - 112 * s, x1 - 70 * s, caseTop - 8 * s);
  g.lineTo(x1 - 70 * s, caseTop);
  g.closePath();
  g.fill();
  g.strokeStyle = css('#ffd8b0', 0.35);
  g.lineWidth = 1.4 * s;
  g.beginPath();
  g.moveTo(x0 + 30 * s, caseTop - 122 * s);
  g.quadraticCurveTo(x0 + (x1 - x0) * 0.4, caseTop - 112 * s, x1 - 70 * s, caseTop - 8 * s);
  g.stroke();
  g.strokeStyle = css('#2a2028');
  g.lineWidth = 2 * s;
  g.beginPath();
  g.moveTo(x0 + (x1 - x0) * 0.45, caseTop);
  g.lineTo(x0 + (x1 - x0) * 0.3, caseTop - 96 * s);
  g.stroke();
  // inside: golden harp glimpsed under the lid
  g.fillStyle = css('#c89a50', 0.35);
  g.beginPath();
  g.moveTo(x0 + 20 * s, caseTop - 3 * s);
  g.lineTo(x1 - 80 * s, caseTop - 3 * s);
  g.lineTo(x1 - 90 * s, caseTop - 12 * s);
  g.lineTo(x0 + 36 * s, caseTop - 20 * s);
  g.fill();
  // glossy black case with rounded tail
  g.fillStyle = linear(g, 0, caseTop, 0, caseBot, [[0, '#2a2430'], [0.3, '#0c0a10'], [1, '#040306']]);
  g.beginPath();
  g.moveTo(x0 + 24 * s, caseTop);
  g.lineTo(x1, caseTop);
  g.lineTo(x1, caseBot);
  g.lineTo(x0 + 24 * s, caseBot);
  g.quadraticCurveTo(x0 - 4 * s, caseBot, x0, (caseTop + caseBot) / 2);
  g.quadraticCurveTo(x0 + 2 * s, caseTop, x0 + 24 * s, caseTop);
  g.fill();
  g.fillStyle = css('#ffe0c0', 0.5);
  g.fillRect(x0 + 24 * s, caseTop + 3 * s, x1 - x0 - 30 * s, 1.5 * s);
  g.fillStyle = css('#a8b0ff', 0.25);
  g.fillRect(x0 + 24 * s, caseBot - 4 * s, x1 - x0 - 30 * s, 1.2 * s);
  // keyboard and music stand at the right end
  g.fillStyle = css('#f4f0e4');
  g.fillRect(x1 - 4 * s, caseTop + 6 * s, 26 * s, 5 * s);
  g.fillStyle = css('#111');
  g.fillRect(x1 - 4 * s, caseTop + 4 * s, 26 * s, 2 * s);
  g.fillStyle = css('#08060a');
  g.fillRect(x1 + 18 * s, caseTop + 3 * s, 6 * s, caseBot - caseTop - 3 * s);
  g.beginPath();
  g.moveTo(x1 - 6 * s, caseTop);
  g.lineTo(x1 - 22 * s, caseTop - 34 * s);
  g.lineTo(x1 - 16 * s, caseTop - 36 * s);
  g.lineTo(x1, caseTop - 2 * s);
  g.fill();
  g.fillStyle = css('#f4ecd8', 0.8);
  g.beginPath();
  g.moveTo(x1 - 8 * s, caseTop - 8 * s);
  g.lineTo(x1 - 20 * s, caseTop - 32 * s);
  g.lineTo(x1 - 28 * s, caseTop - 28 * s);
  g.lineTo(x1 - 16 * s, caseTop - 5 * s);
  g.fill();
  // piano bench
  const bx = st.pianist.x;
  g.fillStyle = css('#0a0608');
  roundRect(g, bx - 22 * s, y - 50 * s, 44 * s, 9 * s, 3 * s);
  g.fill();
  for (const dx of [-18, 16]) g.fillRect(bx + dx * s, y - 42 * s, 3 * s, 38 * s);
}

function drawCounter(g, env, st) {
  const { W, s, rng } = env;
  const { x0, top, bot } = st.counter;
  // LED glow on the floor under the foot of the counter
  glowEllipse(g, (x0 + W) / 2, bot + 6 * s, (W - x0) * 0.6, 22 * s, '#ffb060', 0.35);
  // front: fluted walnut with brass bands
  g.fillStyle = linear(g, 0, top, 0, bot, [[0, '#3a2214'], [1, '#140a06']]);
  g.fillRect(x0, top + 10 * s, W - x0, bot - top - 10 * s);
  for (let x = x0 + 4 * s; x < W; x += 11 * s) {
    g.fillStyle = linear(g, x, 0, x + 11 * s, 0, [[0, '#000000', 0.35], [0.45, '#ffffff', 0.06], [1, '#000000', 0.25]]);
    g.fillRect(x, top + 22 * s, 11 * s, bot - top - 34 * s);
  }
  g.fillStyle = css(BRASS);
  g.fillRect(x0, top + 18 * s, W - x0, 3 * s);
  g.fillRect(x0, bot - 12 * s, W - x0, 3 * s);
  g.fillStyle = css('#ffd890');
  g.fillRect(x0, bot - 3 * s, W - x0, 2 * s);
  // brass foot rail
  g.fillStyle = linear(g, 0, bot - 30 * s, 0, bot - 22 * s, [[0, BRASS_L], [1, BRASS_D]]);
  g.fillRect(x0 + 6 * s, bot - 30 * s, W - x0, 7 * s);
  // black marble top with a brass nosing
  g.fillStyle = linear(g, 0, top, 0, top + 12 * s, [[0, '#3a3440'], [1, '#141018']]);
  g.fillRect(x0 - 10 * s, top, W - x0 + 10 * s, 12 * s);
  g.fillStyle = css(BRASS_L);
  g.fillRect(x0 - 10 * s, top + 10 * s, W - x0 + 10 * s, 2.5 * s);
  g.fillStyle = css('#ffffff', 0.15);
  g.fillRect(x0 - 10 * s, top, W - x0 + 10 * s, 1.5 * s);
  // rounded end of the counter
  g.fillStyle = linear(g, x0 - 16 * s, 0, x0 + 6 * s, 0, [[0, '#1a0e08'], [1, '#3a2214']]);
  roundRect(g, x0 - 14 * s, top + 8 * s, 22 * s, bot - top - 8 * s, 8 * s);
  g.fill();
  // things on the counter
  let x = x0 + 30 * s;
  let i = 0;
  while (x < W - 20 * s) {
    const kind = i === 1 ? 'lamp' : rng.pick(['martini', 'coupe', 'shaker', 'martini', 'rocks']);
    drawGlassware(g, env, st, kind, x, top, 1);
    x += rng.range(60, 110) * s;
    i++;
  }
  // stools in front
  for (let sx = x0 + 60 * s; sx < W + 20 * s; sx += 120 * s) {
    if (st.guest && Math.abs(sx - st.guest.x) < 60 * s) continue;
    drawStool(g, env, sx, bot + 34 * s);
  }
}

function drawStool(g, env, x, footY) {
  const { s } = env;
  const seatY = footY - 104 * s;
  g.fillStyle = css('#000000', 0.35);
  g.beginPath();
  g.ellipse(x, footY, 30 * s, 6 * s, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = linear(g, x - 22 * s, 0, x + 22 * s, 0, [[0, BRASS_D], [0.4, BRASS_L], [1, BRASS_D]]);
  g.beginPath();
  g.ellipse(x, footY - 3 * s, 22 * s, 5 * s, 0, 0, Math.PI * 2);
  g.fill();
  g.fillRect(x - 2.5 * s, seatY, 5 * s, footY - seatY);
  g.strokeStyle = css(BRASS);
  g.lineWidth = 2.5 * s;
  g.beginPath();
  g.ellipse(x, footY - 40 * s, 18 * s, 4 * s, 0, 0, Math.PI * 2);
  g.stroke();
  // velvet seat
  g.fillStyle = linear(g, 0, seatY - 14 * s, 0, seatY + 6 * s, [[0, EMERALD.light], [0.5, EMERALD.mid], [1, EMERALD.dark]]);
  g.beginPath();
  g.ellipse(x, seatY - 4 * s, 26 * s, 9 * s, 0, 0, Math.PI * 2);
  g.fill();
  g.fillRect(x - 26 * s, seatY - 4 * s, 52 * s, 7 * s);
  g.beginPath();
  g.ellipse(x, seatY + 3 * s, 26 * s, 6 * s, 0, 0, Math.PI);
  g.fill();
  g.fillStyle = css(BRASS);
  g.fillRect(x - 26 * s, seatY + 2 * s, 52 * s, 1.5 * s);
}

/** Barware standing on y (scale k). Registers lamp/candle glows in st. */
function drawGlassware(g, env, st, kind, x, y, k) {
  const s = env.s * k;
  g.lineCap = 'round';
  if (kind === 'martini') {
    g.strokeStyle = css('#ffffff', 0.7);
    g.lineWidth = 1.2 * s;
    g.beginPath();
    g.moveTo(x - 11 * s, y - 30 * s);
    g.lineTo(x, y - 16 * s);
    g.lineTo(x + 11 * s, y - 30 * s);
    g.moveTo(x, y - 16 * s);
    g.lineTo(x, y - 1 * s);
    g.moveTo(x - 6 * s, y);
    g.lineTo(x + 6 * s, y);
    g.stroke();
    g.fillStyle = css('#e8f0d8', 0.6);
    g.beginPath();
    g.moveTo(x - 9 * s, y - 28 * s);
    g.lineTo(x, y - 18 * s);
    g.lineTo(x + 9 * s, y - 28 * s);
    g.fill();
    g.fillStyle = css('#6a8a2a');
    g.beginPath();
    g.arc(x + 2 * s, y - 24 * s, 2.6 * s, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = css('#c8a050');
    g.lineWidth = 0.8 * s;
    g.beginPath();
    g.moveTo(x - 4 * s, y - 32 * s);
    g.lineTo(x + 5 * s, y - 21 * s);
    g.stroke();
  } else if (kind === 'coupe') {
    g.strokeStyle = css('#ffffff', 0.7);
    g.lineWidth = 1.2 * s;
    g.beginPath();
    g.moveTo(x - 12 * s, y - 26 * s);
    g.quadraticCurveTo(x, y - 12 * s, x + 12 * s, y - 26 * s);
    g.moveTo(x, y - 18 * s);
    g.lineTo(x, y - 1 * s);
    g.moveTo(x - 6 * s, y);
    g.lineTo(x + 6 * s, y);
    g.stroke();
    g.fillStyle = css('#e84a5a', 0.75);
    g.beginPath();
    g.moveTo(x - 11 * s, y - 25 * s);
    g.quadraticCurveTo(x, y - 13 * s, x + 11 * s, y - 25 * s);
    g.fill();
    g.fillStyle = css('#c8102a');
    g.beginPath();
    g.arc(x + 5 * s, y - 27 * s, 2.6 * s, 0, Math.PI * 2);
    g.fill();
  } else if (kind === 'rocks') {
    g.fillStyle = css('#ffffff', 0.18);
    g.fillRect(x - 7 * s, y - 16 * s, 14 * s, 16 * s);
    g.fillStyle = css('#c87a20', 0.85);
    g.fillRect(x - 6 * s, y - 9 * s, 12 * s, 8 * s);
    g.fillStyle = css('#ffffff', 0.5);
    g.fillRect(x - 4 * s, y - 12 * s, 5 * s, 5 * s);
    g.strokeStyle = css('#ffffff', 0.6);
    g.lineWidth = 1 * s;
    g.strokeRect(x - 7 * s, y - 16 * s, 14 * s, 16 * s);
  } else if (kind === 'shaker') {
    g.fillStyle = linear(g, x - 8 * s, 0, x + 8 * s, 0, [[0, '#606068'], [0.4, '#f4f4fc'], [1, '#505058']]);
    g.beginPath();
    g.moveTo(x - 8 * s, y);
    g.lineTo(x - 6 * s, y - 30 * s);
    g.lineTo(x + 6 * s, y - 30 * s);
    g.lineTo(x + 8 * s, y);
    g.fill();
    roundRect(g, x - 5 * s, y - 40 * s, 10 * s, 11 * s, 3 * s);
    g.fill();
  } else if (kind === 'lamp') {
    // small brass table lamp with a pleated shade
    g.fillStyle = css(BRASS);
    g.fillRect(x - 1.5 * s, y - 34 * s, 3 * s, 34 * s);
    g.beginPath();
    g.ellipse(x, y - 1 * s, 9 * s, 2.5 * s, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = linear(g, 0, y - 52 * s, 0, y - 32 * s, [[0, '#fff0c8'], [1, '#e8a050']]);
    g.beginPath();
    g.moveTo(x - 8 * s, y - 52 * s);
    g.lineTo(x + 8 * s, y - 52 * s);
    g.lineTo(x + 15 * s, y - 32 * s);
    g.lineTo(x - 15 * s, y - 32 * s);
    g.fill();
    g.strokeStyle = css('#c88040', 0.5);
    g.lineWidth = 0.8 * s;
    for (let i = -3; i <= 3; i++) {
      g.beginPath();
      g.moveTo(x + i * 2.2 * s, y - 52 * s);
      g.lineTo(x + i * 4.2 * s, y - 32 * s);
      g.stroke();
    }
    st.lamps.push({ x, y: y - 40 * s, sc: k });
  } else if (kind === 'candle') {
    g.fillStyle = css('#c87a30', 0.7);
    roundRect(g, x - 7 * s, y - 14 * s, 14 * s, 14 * s, 3 * s);
    g.fill();
    g.fillStyle = css('#fff0d0', 0.9);
    g.fillRect(x - 4 * s, y - 10 * s, 8 * s, 8 * s);
    g.strokeStyle = css('#ffffff', 0.4);
    g.lineWidth = 1 * s;
    g.strokeRect(x - 7 * s, y - 14 * s, 14 * s, 14 * s);
    st.candles.push({ x, y: y - 10 * s, sc: k, ph: env.rng() * 6 });
  }
}

/**
 * Tufted velvet sofa (seats = 2) or armchair (seats = 1) seen from the front,
 * turned slightly towards the room (dir). (x, y) is the centre of the floor line.
 */
function drawSofa(g, env, x, y, w, seats, col, dir) {
  const { s } = env;
  const h = w * (seats > 1 ? 0.5 : 0.78);
  const legH = 14 * s;
  const seatY = y - legH - h * 0.32;
  const backTop = y - h;
  // shadow
  g.fillStyle = css('#000000', 0.45);
  g.beginPath();
  g.ellipse(x, y, w * 0.56, 14 * s, 0, 0, Math.PI * 2);
  g.fill();
  // tapered brass legs
  for (const f of [-0.42, 0.42]) {
    g.fillStyle = linear(g, x + f * w - 4 * s, 0, x + f * w + 4 * s, 0, [[0, BRASS_D], [0.5, BRASS_L], [1, BRASS_D]]);
    g.beginPath();
    g.moveTo(x + f * w - 5 * s, y - legH);
    g.lineTo(x + f * w + 5 * s, y - legH);
    g.lineTo(x + f * w + 2 * s, y);
    g.lineTo(x + f * w - 2 * s, y);
    g.fill();
  }
  // back: shell shape with channel tufting
  g.save();
  g.beginPath();
  g.moveTo(x - w * 0.46, seatY + 10 * s);
  g.lineTo(x - w * 0.46, backTop + h * 0.22);
  g.bezierCurveTo(x - w * 0.44, backTop - h * 0.04, x + w * 0.44, backTop - h * 0.04, x + w * 0.46, backTop + h * 0.22);
  g.lineTo(x + w * 0.46, seatY + 10 * s);
  g.closePath();
  g.fillStyle = linear(g, 0, backTop, 0, seatY, [[0, col.light], [0.35, col.mid], [1, col.dark]]);
  g.fill();
  g.clip();
  const ch = Math.max(5, Math.round(w / (34 * s)));
  for (let i = 0; i <= ch; i++) {
    const cxl = x - w * 0.46 + (i / ch) * w * 0.92;
    g.fillStyle = linear(g, cxl - (w * 0.46) / ch, 0, cxl + (w * 0.46) / ch, 0, [[0, '#000000', 0.32], [0.5, '#ffffff', 0.07], [1, '#000000', 0.32]]);
    g.fillRect(cxl - (w * 0.46) / ch, backTop - 10 * s, (w * 0.92) / ch, seatY - backTop + 20 * s);
  }
  // buttons in a diamond pattern
  g.fillStyle = css(col.button);
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i < ch; i++) {
      const bx = x - w * 0.46 + ((i + (r % 2 ? 0.5 : 0)) / ch) * w * 0.92 + (w * 0.46) / ch;
      const by = backTop + h * 0.16 + r * h * 0.12;
      g.beginPath();
      g.arc(bx, by, 2 * s, 0, Math.PI * 2);
      g.fill();
    }
  }
  // warm light from the room on the top edge, rim of dusk on one side
  g.fillStyle = linear(g, 0, backTop, 0, backTop + h * 0.2, [[0, '#ffc890', 0.25], [1, '#ffc890', 0]]);
  g.fillRect(x - w, backTop - 20 * s, w * 2, h * 0.3);
  g.restore();
  // piping on the back edge
  g.strokeStyle = css(lighten(col.light, 0.2), 0.6);
  g.lineWidth = 2 * s;
  g.beginPath();
  g.moveTo(x - w * 0.46, backTop + h * 0.22);
  g.bezierCurveTo(x - w * 0.44, backTop - h * 0.04, x + w * 0.44, backTop - h * 0.04, x + w * 0.46, backTop + h * 0.22);
  g.stroke();
  // seat cushions
  const sw = (w * 0.78) / seats;
  for (let k = 0; k < seats; k++) {
    const sx = x - w * 0.39 + k * sw;
    g.fillStyle = linear(g, 0, seatY - 8 * s, 0, seatY + 26 * s, [[0, lighten(col.light, 0.1)], [0.4, col.mid], [1, col.dark]]);
    roundRect(g, sx + 2 * s, seatY - 8 * s, sw - 4 * s, 34 * s, 10 * s);
    g.fill();
    g.fillStyle = css('#ffffff', 0.08);
    roundRect(g, sx + 8 * s, seatY - 6 * s, sw - 16 * s, 6 * s, 3 * s);
    g.fill();
  }
  // base skirt
  g.fillStyle = linear(g, 0, seatY + 24 * s, 0, y - legH, [[0, col.mid], [1, col.dark]]);
  roundRect(g, x - w * 0.47, seatY + 22 * s, w * 0.94, y - legH - seatY - 22 * s, 8 * s);
  g.fill();
  g.fillStyle = css(BRASS, 0.9);
  g.fillRect(x - w * 0.47, y - legH - 4 * s, w * 0.94, 2.5 * s);
  // rolled arms
  for (const side of [-1, 1]) {
    const ax = x + side * w * 0.45;
    g.fillStyle = linear(g, ax - 24 * s, 0, ax + 24 * s, 0, side < 0 ? [[0, col.dark], [0.5, col.light], [1, col.mid]] : [[0, col.mid], [0.5, col.light], [1, col.dark]]);
    roundRect(g, ax - 22 * s, seatY - 36 * s, 44 * s, y - legH - seatY + 36 * s, 18 * s);
    g.fill();
    g.fillStyle = css(col.dark, 0.6);
    g.beginPath();
    g.ellipse(ax, seatY - 20 * s, 12 * s, 14 * s, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = css(lighten(col.light, 0.2), 0.45);
    g.lineWidth = 1.5 * s;
    g.beginPath();
    g.ellipse(ax, seatY - 20 * s, 12 * s, 14 * s, 0, 0, Math.PI * 2);
    g.stroke();
  }
  // a cushion with a gold tassel on the sofa
  if (seats > 1) {
    const cxp = x + dir * w * 0.24, cyp = seatY - 30 * s;
    g.fillStyle = linear(g, 0, cyp - 26 * s, 0, cyp + 26 * s, [[0, '#f0d890'], [1, '#a87a30']]);
    g.beginPath();
    g.moveTo(cxp - 30 * s, cyp - 22 * s);
    g.quadraticCurveTo(cxp, cyp - 14 * s, cxp + 30 * s, cyp - 24 * s);
    g.quadraticCurveTo(cxp + 22 * s, cyp, cxp + 30 * s, cyp + 26 * s);
    g.quadraticCurveTo(cxp, cyp + 18 * s, cxp - 30 * s, cyp + 26 * s);
    g.quadraticCurveTo(cxp - 22 * s, cyp, cxp - 30 * s, cyp - 22 * s);
    g.fill();
    g.strokeStyle = css('#6a4a1a', 0.5);
    g.lineWidth = 1 * s;
    for (let r = 0; r < 4; r++) {
      g.beginPath();
      g.arc(cxp, cyp + 2 * s, (5 + r * 5) * s, Math.PI * 1.1, Math.PI * 1.9);
      g.stroke();
    }
  }
}

function drawTable(g, env, st, x, y, w, side) {
  const { s } = env;
  const k = w / (120 * s);
  const topY = y - 74 * s * k;
  g.fillStyle = css('#000000', 0.4);
  g.beginPath();
  g.ellipse(x, y, w * 0.45, 8 * s, 0, 0, Math.PI * 2);
  g.fill();
  // brass pedestal
  g.fillStyle = linear(g, x - 30 * s * k, 0, x + 30 * s * k, 0, [[0, BRASS_D], [0.4, BRASS_L], [1, BRASS_D]]);
  g.beginPath();
  g.ellipse(x, y - 3 * s, w * 0.3, 6 * s * k, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.moveTo(x - 4 * s * k, topY);
  g.lineTo(x + 4 * s * k, topY);
  g.lineTo(x + 12 * s * k, y - 4 * s);
  g.lineTo(x - 12 * s * k, y - 4 * s);
  g.fill();
  // black lacquer top with a brass rim
  g.fillStyle = css('#0a080c');
  g.beginPath();
  g.ellipse(x, topY + 4 * s * k, w * 0.5, w * 0.12, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = linear(g, 0, topY - w * 0.12, 0, topY + w * 0.12, [[0, '#2a2430'], [1, '#08060a']]);
  g.beginPath();
  g.ellipse(x, topY, w * 0.5, w * 0.12, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = css(BRASS);
  g.lineWidth = 2 * s * k;
  g.stroke();
  glowEllipse(g, x, topY, w * 0.35, w * 0.06, '#ffa040', 0.25);
  // candle, cocktails, a little dish of nuts or a bucket
  drawGlassware(g, env, st, 'candle', x, topY + 2 * s * k, k);
  drawGlassware(g, env, st, side < 0 ? 'martini' : 'coupe', x - side * w * 0.22, topY + 4 * s * k, k);
  drawGlassware(g, env, st, side < 0 ? 'coupe' : 'martini', x + side * w * 0.26, topY + 1 * s * k, k);
}

// =============================================================================
// Chandelier sprite
// =============================================================================

function makeChandelier(env, sc) {
  const { s, dpr } = env;
  const R = 72 * s * sc;
  const w = R * 2.6, h = R * 2.4;
  const bulbs = [];
  const crystals = [];
  const tiers = [[R * 0.32, R * 0.22], [R * 0.62, R * 0.62], [R, R * 1.02]];
  const sp = makeSprite(w, h, w / 2, R * 0.1, dpr, (g) => {
    // central stem and finial
    g.fillStyle = linear(g, -4 * s, 0, 4 * s, 0, [[0, BRASS_D], [0.5, BRASS_L], [1, BRASS_D]]);
    g.fillRect(-3 * s * sc, 0, 6 * s * sc, R * 1.35);
    g.beginPath();
    g.arc(0, R * 1.4, 7 * s * sc, 0, Math.PI * 2);
    g.fill();
    // crystal strands draped between tiers (drawn behind the rings)
    for (let t = 0; t < tiers.length; t++) {
      const [rr, yy] = tiers[t];
      const n = Math.round(10 + t * 6);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const cx = Math.cos(a) * rr, cy = yy + Math.sin(a) * rr * 0.18;
        const front = Math.sin(a) > -0.2;
        const len = (t === 2 ? 0.42 : 0.24) * R;
        for (let k = 0; k < 4; k++) {
          const py = cy + 6 * s * sc + (k / 3) * len;
          g.fillStyle = css(front ? '#fff8f0' : '#c8b8a8', front ? 0.85 : 0.5);
          g.beginPath();
          g.moveTo(cx, py - 3 * s * sc);
          g.lineTo(cx + 2 * s * sc, py);
          g.lineTo(cx, py + 3.5 * s * sc);
          g.lineTo(cx - 2 * s * sc, py);
          g.fill();
          if (front && k === 3) crystals.push([cx, py]);
        }
      }
    }
    // brass rings in perspective and their arms
    for (const [rr, yy] of tiers) {
      g.strokeStyle = css(BRASS);
      g.lineWidth = 3 * s * sc;
      g.beginPath();
      g.ellipse(0, yy, rr, rr * 0.18, 0, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = css(BRASS_L, 0.8);
      g.lineWidth = 1 * s * sc;
      g.beginPath();
      g.ellipse(0, yy - 1 * s, rr, rr * 0.18, 0, Math.PI * 0.05, Math.PI * 0.95);
      g.stroke();
      g.strokeStyle = css(BRASS, 0.8);
      g.lineWidth = 1.5 * s * sc;
      for (const a of [0.3, 1.2, 1.95, 2.85]) {
        g.beginPath();
        g.moveTo(0, yy - rr * 0.35);
        g.lineTo(Math.cos(a) * rr, yy + Math.sin(a) * rr * 0.18);
        g.stroke();
      }
      // candle bulbs on the ring
      const nb = Math.max(3, Math.round(rr / (14 * s * sc)));
      for (let i = 0; i < nb; i++) {
        const a = (i / nb) * Math.PI * 2 + 0.2;
        if (Math.sin(a) < -0.5) continue;
        const bx = Math.cos(a) * rr, by = yy + Math.sin(a) * rr * 0.18;
        g.fillStyle = css('#f4ecd8');
        g.fillRect(bx - 2 * s * sc, by - 12 * s * sc, 4 * s * sc, 12 * s * sc);
        g.fillStyle = css('#fff4d0');
        g.beginPath();
        g.ellipse(bx, by - 16 * s * sc, 2.6 * s * sc, 4.5 * s * sc, 0, 0, Math.PI * 2);
        g.fill();
        bulbs.push([bx, by - 16 * s * sc]);
      }
    }
    // canopy cap
    g.fillStyle = css(BRASS);
    g.beginPath();
    g.ellipse(0, 0, 14 * s * sc, 5 * s * sc, 0, 0, Math.PI * 2);
    g.fill();
  });
  sp.bulbs = bulbs;
  sp.crystals = crystals;
  sp.mid = R * 0.6;
  return sp;
}

// =============================================================================
// Figures
// =============================================================================

function rim(g, col, a, lw) {
  g.strokeStyle = css(col, a);
  g.lineWidth = lw;
  g.stroke();
}

/** Pianist seated at the keyboard (to his left), head nodding, hands running. */
function drawPianist(g, env, st, t, b) {
  const { s } = env;
  const x = st.pianist.x;
  const y = st.stage.y + 4 * s;
  const seat = y - 50 * s;
  const dark = css(env.nc(DARK));
  const nod = Math.sin(t * 2.4 + st.pianist.ph) * 2 * s + b * 2 * s;
  const keyY = y - 92 * s + 8 * s;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  // legs: thigh forward to the left, shin down
  g.strokeStyle = dark;
  g.lineWidth = 11 * s;
  g.beginPath();
  g.moveTo(x + 4 * s, seat - 4 * s);
  g.lineTo(x - 30 * s, seat - 2 * s);
  g.lineTo(x - 34 * s, y - 6 * s);
  g.stroke();
  g.fillStyle = dark;
  g.beginPath();
  g.ellipse(x - 40 * s, y - 4 * s, 9 * s, 3.5 * s, 0, 0, Math.PI * 2);
  g.fill();
  // torso leaning in
  g.beginPath();
  g.moveTo(x + 14 * s, seat - 2 * s);
  g.lineTo(x - 8 * s, seat - 2 * s);
  g.lineTo(x - 14 * s + nod * 0.3, seat - 66 * s);
  g.lineTo(x + 10 * s + nod * 0.3, seat - 70 * s);
  g.closePath();
  g.fill();
  // head
  const hx = x - 4 * s + nod, hy = seat - 84 * s + Math.abs(nod) * 0.3;
  g.beginPath();
  g.ellipse(hx, hy, 10 * s, 11.5 * s, 0, 0, Math.PI * 2);
  g.fill();
  // arms to the keys
  const h1 = Math.sin(t * 5.1) * 6 * s, h2 = Math.sin(t * 4.3 + 1) * 6 * s;
  g.lineWidth = 7 * s;
  for (const hh of [h1, h2]) {
    g.beginPath();
    g.moveTo(x - 4 * s + nod * 0.3, seat - 60 * s);
    g.lineTo(x - 10 * s, seat - 30 * s);
    g.lineTo(st.piano.key + 4 * s + hh, keyY - 2 * s - Math.max(0, hh) * 0.3);
    g.stroke();
  }
  // rim lights: city behind (cool) and the stage (warm)
  g.beginPath();
  g.arc(hx, hy, 10 * s, Math.PI * 1.1, Math.PI * 1.7);
  rim(g, '#a8c0ff', 0.6, 1.5 * s);
  g.beginPath();
  g.moveTo(x + 10 * s + nod * 0.3, seat - 70 * s);
  g.lineTo(x + 14 * s, seat - 2 * s);
  rim(g, '#ffc080', 0.55, 1.5 * s);
}

/** Double-bass player, swaying, plucking on the beat. */
function drawBassist(g, env, st, t, b) {
  const { s } = env;
  const x = st.bass.x, y = st.stage.y + 2 * s;
  const h = 196 * s;
  const sway = Math.sin(t * 1.2 + st.bass.ph) * 0.03;
  const dark = css(env.nc(DARK));
  g.save();
  g.translate(x, y);
  g.rotate(sway);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.fillStyle = dark;
  g.strokeStyle = dark;
  // legs
  g.lineWidth = 12 * s;
  for (const dx of [-8, 10]) {
    g.beginPath();
    g.moveTo(dx * 0.5 * s, -h * 0.5);
    g.lineTo(dx * s, -4 * s);
    g.stroke();
  }
  // torso and head
  g.beginPath();
  g.moveTo(-17 * s, -h * 0.83);
  g.lineTo(17 * s, -h * 0.83);
  g.lineTo(13 * s, -h * 0.47);
  g.lineTo(-13 * s, -h * 0.47);
  g.closePath();
  g.fill();
  g.beginPath();
  g.ellipse(2 * s, -h * 0.92, 10 * s, 12 * s, 0, 0, Math.PI * 2);
  g.fill();
  // hat
  g.beginPath();
  g.ellipse(2 * s, -h * 0.955, 17 * s, 3.5 * s, 0, 0, Math.PI * 2);
  g.fill();
  g.fillRect(-7 * s, -h * 1.0 - 4 * s, 18 * s, 12 * s);
  // the double bass in front of him (body, waist, neck, scroll)
  const bx = -16 * s, by = -h * 0.28;
  g.fillStyle = linear(g, bx - 30 * s, 0, bx + 30 * s, 0, [[0, env.nc('#3a1808')], [0.45, env.nc('#a85a24')], [1, env.nc('#2a1006')]]);
  g.beginPath();
  g.ellipse(bx, by + 16 * s, 30 * s, 34 * s, 0, 0, Math.PI * 2);
  g.ellipse(bx, by - 30 * s, 23 * s, 24 * s, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = css(env.nc('#120804'));
  g.fillRect(bx - 2.5 * s, -h * 0.98, 5 * s, h * 0.65);
  g.beginPath();
  g.arc(bx, -h * 0.99, 6 * s, 0, Math.PI * 2);
  g.fill();
  g.fillRect(bx - 1.5 * s, by + 48 * s, 3 * s, -by - 50 * s);
  // f-holes and bridge
  g.strokeStyle = css(env.nc('#120804'));
  g.lineWidth = 1.5 * s;
  for (const d of [-1, 1]) {
    g.beginPath();
    g.moveTo(bx + d * 10 * s, by - 4 * s);
    g.quadraticCurveTo(bx + d * 6 * s, by + 8 * s, bx + d * 11 * s, by + 20 * s);
    g.stroke();
  }
  g.fillStyle = css(env.nc('#e8d8b0'));
  g.fillRect(bx - 8 * s, by + 6 * s, 16 * s, 2.5 * s);
  // warm rim on the bass body from the stage lights
  g.beginPath();
  g.ellipse(bx, by + 16 * s, 30 * s, 34 * s, 0, -0.6, 0.8);
  rim(g, '#ffc080', 0.6, 1.5 * s);
  // arms: left on the neck sliding, right plucking
  g.strokeStyle = dark;
  g.lineWidth = 8 * s;
  const slide = Math.sin(t * 0.9 + st.bass.ph) * 10 * s;
  g.beginPath();
  g.moveTo(-14 * s, -h * 0.8);
  g.lineTo(-26 * s, -h * 0.68);
  g.lineTo(bx + 2 * s, -h * 0.76 + slide);
  g.stroke();
  const pluck = Math.sin(t * 7.5) * 5 * s + b * 4 * s;
  g.beginPath();
  g.moveTo(14 * s, -h * 0.8);
  g.lineTo(16 * s, -h * 0.58);
  g.lineTo(bx + 8 * s + pluck, by - 12 * s);
  g.stroke();
  // cool rim from the city behind
  g.beginPath();
  g.ellipse(2 * s, -h * 0.92, 10 * s, 12 * s, 0, Math.PI * 1.05, Math.PI * 1.6);
  rim(g, '#a8c0ff', 0.6, 1.5 * s);
  g.restore();
}

/** The singer: sequined mermaid gown, swaying; one hand on the mic. */
function drawSinger(g, env, st, t, b) {
  const { s } = env;
  const m = st.singer;
  const x = m.x, y = m.y;
  const h = 196 * s;
  const sway = Math.sin(t * 0.9 + m.ph) * 4 * s;
  const dark = css(env.nc('#1a0a1a'));
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  // gown: fitted to the knee, flaring to a train
  const shY = y - h * 0.8, waist = y - h * 0.56, knee = y - h * 0.2;
  g.fillStyle = linear(g, x - 30 * s, 0, x + 30 * s, 0, [[0, env.nc('#2a0a22')], [0.55, env.nc('#6a1a4a')], [1, env.nc('#1a0614')]]);
  g.beginPath();
  g.moveTo(x - 12 * s + sway, shY);
  g.lineTo(x + 12 * s + sway, shY);
  g.quadraticCurveTo(x + 8 * s + sway, waist, x + 15 * s + sway * 0.6, waist + h * 0.12);
  g.quadraticCurveTo(x + 9 * s + sway * 0.3, knee, x + 12 * s, knee + h * 0.05);
  g.quadraticCurveTo(x + 30 * s, y - 6 * s, x + 40 * s, y);
  g.lineTo(x - 34 * s, y);
  g.quadraticCurveTo(x - 22 * s, y - 8 * s, x - 11 * s, knee + h * 0.05);
  g.quadraticCurveTo(x - 9 * s + sway * 0.3, knee, x - 15 * s + sway * 0.6, waist + h * 0.12);
  g.quadraticCurveTo(x - 8 * s + sway, waist, x - 12 * s + sway, shY);
  g.closePath();
  g.fill();
  // sequins catching the spotlight
  for (const q of st.sequins) {
    const k = Math.sin(t * q.sp + q.ph);
    if (k < 0.75) continue;
    const yy = shY + q.v * (y - shY);
    const half = yy < knee ? 10 * s : 10 * s + ((yy - knee) / (y - knee)) * 26 * s;
    glow(g, x + q.u * half + sway * (1 - q.v), yy, 4 * s, '#ffe8d0', (k - 0.75) * 4, true);
  }
  // bare shoulders, neck, head with an updo
  const hx = x + 2 * s + sway, hy = shY - 20 * s;
  g.fillStyle = dark;
  g.fillRect(hx - 3.5 * s, shY - 10 * s, 7 * s, 12 * s);
  g.beginPath();
  g.ellipse(hx, hy, 9 * s, 11 * s, 0.1, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.arc(hx - 5 * s, hy - 10 * s, 7 * s, 0, Math.PI * 2);
  g.fill();
  // arms: one to the mic, the other drifting with the phrase
  g.strokeStyle = dark;
  g.lineWidth = 5.5 * s;
  const mx = m.lean ? x - 10 * s : x + 16 * s;
  g.beginPath();
  g.moveTo(x + 10 * s + sway, shY + 4 * s);
  g.lineTo(x + 18 * s + sway * 0.5, shY + 28 * s);
  g.lineTo(mx, hy + 12 * s);
  g.stroke();
  const lift = (0.5 + 0.5 * Math.sin(t * 0.45 + m.ph)) * 0.9 + b * 0.1;
  g.beginPath();
  g.moveTo(x - 10 * s + sway, shY + 4 * s);
  g.lineTo(x - 26 * s + sway, shY + 26 * s - lift * 24 * s);
  g.lineTo(x - 44 * s + sway, shY + 14 * s - lift * 50 * s);
  g.stroke();
  if (m.lean) {
    // handheld vintage mic
    g.fillStyle = css('#d8d8e0');
    g.beginPath();
    g.arc(mx, hy + 8 * s, 4 * s, 0, Math.PI * 2);
    g.fill();
  }
  // warm rim from the spotlight
  g.beginPath();
  g.ellipse(hx, hy, 9 * s, 11 * s, 0.1, -1.2, 0.6);
  rim(g, '#ffd0a0', 0.8, 1.6 * s);
  g.beginPath();
  g.moveTo(x + 12 * s + sway, shY);
  g.quadraticCurveTo(x + 8 * s + sway, waist, x + 15 * s + sway * 0.6, waist + h * 0.12);
  rim(g, '#ffb080', 0.6, 1.4 * s);
  // earring sparkle
  glow(g, hx + 6 * s, hy + 6 * s, 5 * s, '#ffffff', 0.5 + 0.5 * Math.sin(t * 3), true);
  g.restore();
}

/** Bartender behind the counter, shaking a cocktail every few seconds. */
function drawBartender(g, env, st, t) {
  const { s } = env;
  const bt = st.bartender;
  const x = bt.x, base = st.counter.top + 30 * s;
  const cyc = (t + bt.ph) % 8;
  const shaking = cyc < 3.2;
  const shake = shaking ? Math.sin(t * 22) * 6 * s : 0;
  const shY = base - 120 * s;
  // shirt sleeves + vest
  g.lineCap = 'round';
  g.fillStyle = css(env.nc('#e8e0d8'));
  g.beginPath();
  g.moveTo(x - 24 * s, shY);
  g.lineTo(x + 24 * s, shY);
  g.lineTo(x + 20 * s, base);
  g.lineTo(x - 20 * s, base);
  g.closePath();
  g.fill();
  g.fillStyle = css(env.nc('#141018'));
  g.beginPath();
  g.moveTo(x - 20 * s, shY + 4 * s);
  g.lineTo(x - 4 * s, shY + 4 * s);
  g.lineTo(x, shY + 40 * s);
  g.lineTo(x + 4 * s, shY + 4 * s);
  g.lineTo(x + 20 * s, shY + 4 * s);
  g.lineTo(x + 18 * s, base);
  g.lineTo(x - 18 * s, base);
  g.closePath();
  g.fill();
  // bow tie, neck, head
  g.fillStyle = css(env.nc('#d8b8a0'));
  g.fillRect(x - 5 * s, shY - 12 * s, 10 * s, 14 * s);
  g.beginPath();
  g.ellipse(x, shY - 24 * s, 11 * s, 13 * s, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = css(env.nc('#1a1210'));
  g.beginPath();
  g.ellipse(x, shY - 31 * s, 12 * s, 8 * s, 0, Math.PI, 0);
  g.fill();
  g.fillStyle = css(env.nc('#8a1a2a'));
  g.beginPath();
  g.moveTo(x, shY + 1 * s);
  g.lineTo(x - 8 * s, shY - 4 * s);
  g.lineTo(x - 8 * s, shY + 6 * s);
  g.closePath();
  g.moveTo(x, shY + 1 * s);
  g.lineTo(x + 8 * s, shY - 4 * s);
  g.lineTo(x + 8 * s, shY + 6 * s);
  g.closePath();
  g.fill();
  // arms: shaking above the shoulder, or polishing a glass
  g.strokeStyle = css(env.nc('#e8e0d8'));
  g.lineWidth = 8 * s;
  if (shaking) {
    const hx = x + 30 * s, hy = shY - 14 * s + shake;
    g.beginPath();
    g.moveTo(x + 20 * s, shY + 6 * s);
    g.lineTo(x + 34 * s, shY + 22 * s);
    g.lineTo(hx, hy + 6 * s);
    g.moveTo(x - 20 * s, shY + 6 * s);
    g.lineTo(x - 2 * s, shY + 20 * s);
    g.lineTo(hx - 4 * s, hy - 10 * s);
    g.stroke();
    g.fillStyle = linear(g, hx - 7 * s, 0, hx + 7 * s, 0, [[0, '#606068'], [0.45, '#f4f4fc'], [1, '#505058']]);
    g.save();
    g.translate(hx, hy);
    g.rotate(0.5);
    roundRect(g, -6 * s, -26 * s, 12 * s, 34 * s, 4 * s);
    g.fill();
    g.restore();
  } else {
    const wob = Math.sin(t * 6) * 3 * s;
    g.beginPath();
    g.moveTo(x + 20 * s, shY + 6 * s);
    g.lineTo(x + 26 * s, shY + 40 * s);
    g.lineTo(x + 6 * s + wob, shY + 46 * s);
    g.moveTo(x - 20 * s, shY + 6 * s);
    g.lineTo(x - 24 * s, shY + 40 * s);
    g.lineTo(x - 4 * s, shY + 50 * s);
    g.stroke();
    g.strokeStyle = css('#ffffff', 0.7);
    g.lineWidth = 1.2 * s;
    g.strokeRect(x - 6 * s + wob * 0.5, shY + 38 * s, 12 * s, 16 * s);
  }
  // amber backlight rim
  g.strokeStyle = css('#ffc070', 0.6);
  g.lineWidth = 1.5 * s;
  g.beginPath();
  g.ellipse(x, shY - 24 * s, 11 * s, 13 * s, 0, Math.PI * 1.1, Math.PI * 1.9);
  g.stroke();
}

const NO_LIGHTS = { lamps: [], candles: [] };

/** A guest perched on a bar stool, back three-quarters to us, sipping. */
function drawGuest(g, env, st, t) {
  const { s } = env;
  const gs = st.guest;
  const footY = st.counter.bot + 34 * s;
  drawStool(g, env, gs.x, footY);
  const seat = footY - 112 * s;
  const cyc = (t + gs.ph) % 10;
  const sip = cyc < 2 ? Math.sin((cyc / 2) * Math.PI) : 0;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  // legs crossed, dangling, heels hooked on the ring
  const skin = css(env.nc('#c89070'));
  g.strokeStyle = skin;
  g.lineWidth = 6 * s;
  g.beginPath();
  g.moveTo(gs.x - 10 * s, seat + 8 * s);
  g.lineTo(gs.x - 30 * s, seat + 14 * s);
  g.lineTo(gs.x - 28 * s, seat + 62 * s);
  g.moveTo(gs.x - 2 * s, seat + 8 * s);
  g.lineTo(gs.x - 26 * s, seat + 8 * s);
  g.lineTo(gs.x - 14 * s, seat + 50 * s);
  g.stroke();
  g.fillStyle = css(env.nc('#8a1020'));
  for (const [fx, fy] of [[-28, 64], [-13, 52]]) {
    g.beginPath();
    g.ellipse(gs.x + (fx - 4) * s, seat + fy * s, 6 * s, 2.6 * s, -0.2, 0, Math.PI * 2);
    g.fill();
  }
  // cocktail dress with an open back, turned towards the bar
  g.fillStyle = linear(g, gs.x - 26 * s, 0, gs.x + 26 * s, 0, [[0, env.nc('#0a2c2c')], [0.55, env.nc('#1e6a64')], [1, env.nc('#061a1a')]]);
  g.beginPath();
  g.moveTo(gs.x - 14 * s, seat - 66 * s);
  g.quadraticCurveTo(gs.x + 2 * s, seat - 72 * s, gs.x + 16 * s, seat - 66 * s);
  g.quadraticCurveTo(gs.x + 8 * s, seat - 40 * s, gs.x + 14 * s, seat - 30 * s);
  g.quadraticCurveTo(gs.x + 26 * s, seat - 10 * s, gs.x + 22 * s, seat + 6 * s);
  g.quadraticCurveTo(gs.x + 2 * s, seat + 22 * s, gs.x - 30 * s, seat + 16 * s);
  g.quadraticCurveTo(gs.x - 26 * s, seat - 12 * s, gs.x - 12 * s, seat - 32 * s);
  g.quadraticCurveTo(gs.x - 8 * s, seat - 46 * s, gs.x - 14 * s, seat - 66 * s);
  g.closePath();
  g.fill();
  // bare back
  g.fillStyle = skin;
  g.beginPath();
  g.moveTo(gs.x - 8 * s, seat - 66 * s);
  g.quadraticCurveTo(gs.x + 2 * s, seat - 69 * s, gs.x + 10 * s, seat - 66 * s);
  g.quadraticCurveTo(gs.x + 2 * s, seat - 52 * s, gs.x + 1 * s, seat - 44 * s);
  g.quadraticCurveTo(gs.x - 2 * s, seat - 54 * s, gs.x - 8 * s, seat - 66 * s);
  g.fill();
  // head with a sleek bob
  const hx = gs.x + 2 * s, hy = seat - 88 * s;
  g.fillStyle = css(env.nc('#c89070'));
  g.fillRect(hx - 4 * s, hy + 6 * s, 8 * s, 12 * s);
  g.beginPath();
  g.ellipse(hx + 2 * s, hy, 10 * s, 12 * s, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = css(env.nc('#1a0e0a'));
  g.beginPath();
  g.ellipse(hx - 2 * s, hy - 2 * s, 11 * s, 12 * s, 0, Math.PI * 0.6, Math.PI * 2.1);
  g.fill();
  g.fillRect(hx - 13 * s, hy - 2 * s, 9 * s, 14 * s);
  // arm raising the glass
  const gx = gs.x + 22 * s - sip * 8 * s, gy = seat - 40 * s - sip * 40 * s;
  g.strokeStyle = css(env.nc('#c89070'));
  g.lineWidth = 5 * s;
  g.beginPath();
  g.moveTo(gs.x + 14 * s, seat - 64 * s);
  g.lineTo(gs.x + 26 * s, seat - 36 * s);
  g.lineTo(gx, gy);
  g.stroke();
  drawGlassware(g, env, NO_LIGHTS, 'coupe', gx, gy + 14 * s, 1);
  // warm rim from the bar
  g.strokeStyle = css('#ffc070', 0.55);
  g.lineWidth = 1.5 * s;
  g.beginPath();
  g.moveTo(gs.x + 18 * s, seat - 70 * s);
  g.lineTo(gs.x + 24 * s, seat + 6 * s);
  g.stroke();
}
