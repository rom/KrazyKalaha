// Game room: a basement rec room in the evening.
// back = the whole room (drop ceiling, knotty-pine panelling, dark upper wall,
//        retro neon-squiggle carpet, posters, dartboard with scoreboard,
//        board-game shelves, pinball, two arcade cabinets, jukebox, vending
//        machine, foosball table and a pool table corner in the foreground);
// top  = animated attract screens (invaders / maze chase), pinball and
//        jukebox lights with bubbles and a spinning record, a lava lamp,
//        neon signs that hum and flicker, twinkling string lights, the pool
//        lamp's light, coloured light spill on the carpet. Lights pulse with
//        opts.beat.

import {
  css, mix, lighten, darken, linear, radial, glow, glowEllipse, roundRect, makeCanvas, makeSprite,
  drawSprite, catenary,
} from './kit.js';

const TAU = Math.PI * 2;
const NEON_FONT = '"Brush Script MT", "Segoe Script", "Lucida Handwriting", "Snell Roundhand", cursive';
const SANS = '"Arial Black", "Arial Rounded MT Bold", "Trebuchet MS", Arial, sans-serif';
const PIXEL = '"Courier New", ui-monospace, monospace';
const BULBS = ['#ff4060', '#ffc030', '#40e070', '#40a0ff', '#ff70d0', '#ff8a30'];

export default {
  id: 'gameroom',
  name: { en: 'Game Room', sv: 'Spelrummet' },
  mood: 'dusk',
  vignette: 0.62,

  setup(env) {
    const { W, H, s, cx, rng } = env;
    const portrait = H > W;
    const wallTop = H * (portrait ? 0.07 : 0.08);
    const floorY = H * (portrait ? 0.6 : 0.7);
    const ey = H * (portrait ? 0.42 : 0.46);
    const st = { portrait, wallTop, floorY, ey, P: { cx, ey, f: (floorY - ey) * 10 } };
    st.rail = floorY - 190 * s;

    const front = floorY + 26 * s; // bases of things standing against the wall
    const k = (front - floorY) / (front - ey);
    st.k = k;
    const cab1 = cx - Math.min(470 * s, W * 0.33);
    st.cabs = [
      { cx: cab1, w: 172 * s, h: 560 * s, base: front, game: 'invaders', hue: '#ff3aa8', name: 'GALAXY RAID' },
      { cx: cab1 - 192 * s, w: 172 * s, h: 560 * s, base: front, game: 'maze', hue: '#30e0ff', name: 'DOT DASH' },
    ];
    {
      const base = floorY + 80 * s;
      const kk = Math.min(0.55, (base - floorY + 6 * s) / (base - ey));
      const target = st.cabs[1].cx - st.cabs[1].w / 2 - 8 * s;
      const x1 = (target - cx * kk) / (1 - kk);
      st.pin = { cx: x1 - 66 * s, w: 132 * s, base };
    }
    st.juke = { cx: cx + Math.min(520 * s, W * 0.34), w: 210 * s, h: 380 * s, base: front };
    st.vend = { cx: st.juke.cx + 262 * s, w: 240 * s, h: 600 * s, base: front };
    st.dart = { x: cx + Math.min(290 * s, W * 0.2), y: wallTop + 150 * s, r: 62 * s };
    st.poster = { x: cx - Math.min(318 * s, W * 0.22), y: wallTop + 70 * s, w: 128 * s, h: 176 * s };
    st.neon = { x: cx, y: wallTop + 100 * s };
    st.bean = !portrait ? { x: st.cabs[1].cx - st.cabs[1].w * 0.45, y: floorY + 118 * s, r: 92 * s } : null;
    st.pool = !portrait ? { x1: Math.min(480 * s, W * 0.3), top: H - 165 * s } : null;
    st.foos = !portrait ? { cx: Math.max(cx + 560 * s, W - 330 * s), top: H - 200 * s, w: 420 * s } : null;

    // string lights hanging in a few swags along the top of the wall
    st.bulbs = [];
    const sw = 300 * s;
    for (let x = -sw * 0.3; x < W + sw; x += sw) {
      const pts = catenary(x, wallTop + 14 * s, x + sw, wallTop + 14 * s, 34 * s, 10);
      for (let i = 1; i < pts.length; i++) st.bulbs.push({ x: pts[i][0], y: pts[i][1] + 6 * s, c: BULBS[(st.bulbs.length) % BULBS.length], ph: rng() * TAU });
    }
    st.wire = [];
    for (let x = -sw * 0.3; x < W + sw; x += sw) st.wire.push(catenary(x, wallTop + 14 * s, x + sw, wallTop + 14 * s, 34 * s, 16));

    // pixel sprites for the attract screens
    st.inv = ['#ff60c0', '#60e0ff', '#ffe060', '#80ff80'].map((c) => [0, 1].map((fr) => pixelSprite(INVADER[fr], c, env.dpr)));
    st.ship = pixelSprite(SHIP, '#60ff80', env.dpr);
    st.maze = mazeSprite(env, 40, 30);
    st.scan = scanlines(env);
    // neon sign sprites (lit tubes with bloom)
    st.neonSp = neonSprite(env, 'Game On!', 64 * s, '#ff4fb8', '#30e8ff');
    st.flick = { a: 1, t: 0 };
    // lava lamp blobs
    st.lava = [];
    for (let i = 0; i < 5; i++) st.lava.push({ ph: rng() * TAU, sp: rng.range(0.12, 0.25), r: rng.range(0.18, 0.32), x: rng.range(-0.2, 0.2) });
    st.bubbles = [];
    for (let i = 0; i < 18; i++) st.bubbles.push({ side: i % 2 ? 1 : -1, u: rng(), sp: rng.range(0.08, 0.18), r: rng.range(1.2, 2.6) * s });
    st.rng = rng;
    return st;
  },

  bake(g, env, st) {
    const { W, s } = env;
    drawCeiling(g, env, st);
    drawWalls(g, env, st);
    drawCarpet(g, env, st);
    drawPoster(g, env, st);
    drawNeonTubesOff(g, env, st);
    if (!st.portrait) drawDartboard(g, env, st);
    drawGameShelves(g, env, st);
    if (st.pin.cx + st.pin.w > 0) drawPinball(g, env, st);
    // outermost first: each machine's inner side panel tucks behind its neighbour
    for (let i = st.cabs.length - 1; i >= 0; i--) if (st.cabs[i].cx + st.cabs[i].w > 0) drawCabinet(g, env, st, st.cabs[i]);
    if (st.vend.cx - st.vend.w < W) drawVending(g, env, st);
    if (st.juke.cx - st.juke.w < W) drawJukebox(g, env, st);
    if (st.bean) drawBeanbag(g, env, st);
    if (st.foos) drawFoosball(g, env, st);
    if (st.pool) drawPoolTable(g, env, st);
    env.grade(g);
    bakeLights(g, env, st);
  },

  update(dt, env, st) {
    const f = st.flick;
    f.t -= dt;
    if (f.t < 0) {
      // the neon tube hiccups now and then
      f.a = f.a < 1 ? 1 : st.rng() < 0.25 ? 0.25 : 1;
      f.t = f.a < 1 ? st.rng.range(0.04, 0.12) : st.rng.range(1.5, 6);
    }
  },

  drawTop(g, env, st) {
    const { s, t, W } = env;
    const beat = env.beat();
    // ---- arcade screens + marquees
    for (const c of st.cabs) {
      if (!c.scr) continue;
      drawScreen(g, env, st, c);
      const m = c.marq;
      void m;
      // coin door lights
      for (const p of c.coins) glow(g, p[0], p[1], 9 * s, '#ff3020', 0.7 + 0.3 * Math.sin(t * 3 + p[0]), true);
    }
    // ---- pinball lights
    if (st.pinLights) {
      for (let i = 0; i < st.pinLights.length; i++) {
        const L = st.pinLights[i];
        const on = Math.sin(t * 5 - i * 0.7) > 0.2;
        if (on) glow(g, L.x, L.y, L.r * 3, L.c, 0.8, true);
      }
      const d = st.pinDisp;
      if (d) {
        g.fillStyle = css('#ff9a20');
        g.font = `700 ${d.h * 0.7}px ${PIXEL}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const score = String(Math.floor(1234560 + t * 3170) % 9999990).padStart(7, '0');
        g.fillText(score, d.x + d.w / 2, d.y + d.h / 2 + 1 * s);
        glow(g, d.x + d.w / 2, d.y + d.h / 2, d.w * 0.7, '#ff8a20', 0.25);
      }
    }
    // ---- jukebox
    const J = st.jk;
    if (J) {
      const pulse = 0.65 + 0.35 * beat;
      const ph = Math.floor(t * 3);
      for (let i = ph % 2; i < J.arch.length; i += 2) {
        const p = J.arch[i];
        glow(g, p[0], p[1], 15 * s, BULBS[(i + ph) % BULBS.length], 0.5 * pulse, true);
      }
      // bubbles rising in the side tubes
      g.strokeStyle = css('#ffffff', 0.7);
      g.lineWidth = 0.8 * s;
      g.beginPath();
      for (const b of st.bubbles) {
        const u = (b.u + t * b.sp) % 1;
        const tube = J.tubes[b.side < 0 ? 0 : 1];
        const x = tube.x + Math.sin(u * 20 + b.r) * 1.5 * s, y = tube.y1 - (tube.y1 - tube.y0) * u;
        g.moveTo(x + b.r, y);
        g.arc(x, y, b.r, 0, TAU);
      }
      g.stroke();
      for (const tb of J.tubes) {
        const c = BULBS[Math.floor(t * 0.7 + tb.x) % BULBS.length];
        glowEllipse(g, tb.x, (tb.y0 + tb.y1) / 2, 14 * s, (tb.y1 - tb.y0) * 0.6, c, 0.35 * pulse);
      }
      // spinning record behind the dome glass
      const r = J.rec;
      g.save();
      g.translate(r.x, r.y);
      g.scale(1, 0.32);
      g.fillStyle = css(env.nc('#101014'));
      g.beginPath();
      g.arc(0, 0, r.r, 0, TAU);
      g.fill();
      g.strokeStyle = css('#3a3a48', 0.8);
      g.lineWidth = 1 * s;
      for (let k = 0.45; k < 1; k += 0.12) {
        g.beginPath();
        g.arc(0, 0, r.r * k, 0, TAU);
        g.stroke();
      }
      const a = t * 3.5;
      g.strokeStyle = css('#ffffff', 0.25);
      g.lineWidth = 3 * s;
      g.beginPath();
      g.arc(0, 0, r.r * 0.75, a, a + 0.6);
      g.stroke();
      g.beginPath();
      g.arc(0, 0, r.r * 0.75, a + Math.PI, a + Math.PI + 0.6);
      g.stroke();
      g.fillStyle = css(env.nc('#e8403a'));
      g.beginPath();
      g.arc(0, 0, r.r * 0.32, 0, TAU);
      g.fill();
      g.restore();
      glow(g, J.cx, J.y0 + J.h * 0.3, J.w * 0.8, '#ff9a40', 0.2 * pulse);
    }
    // ---- vending machine light
    const V = st.vm;
    if (V) {
      glow(g, V.gx + V.gw / 2, V.gy + V.gh / 2, V.gw * 0.9, '#c8f0ff', 0.14);
      glow(g, V.hx, V.hy, V.gw * 0.6, '#ff4040', 0.2 + 0.05 * Math.sin(t * 1.3));
    }
    // ---- lava lamp
    if (st.lavaLamp) drawLava(g, env, st);
    // ---- neon sign
    const N = st.neon;
    const fl = st.flick.a * (0.92 + 0.08 * Math.sin(t * 50)) * (0.85 + 0.15 * beat);
    drawSprite(g, st.neonSp, N.x, N.y, 0, 1, fl);
    glowEllipse(g, N.x, N.y, st.neonSp.w * 0.55, 110 * s, '#ff3aa8', 0.18 * fl);
    if (st.boltPath) {
      const bp = st.boltPath;
      const a = 0.75 + 0.25 * Math.sin(t * 1.7);
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.strokeStyle = css('#ffe040', a);
      g.lineWidth = 3 * s;
      g.lineJoin = 'round';
      g.stroke(bp.path);
      g.restore();
      glow(g, bp.x, bp.y, 90 * s, '#ffc020', 0.3 * a);
    }
    // ---- string lights
    for (let i = 0; i < st.bulbs.length; i++) {
      const b = st.bulbs[i];
      if (b.x < -20 || b.x > W + 20) continue;
      const tw = 0.6 + 0.4 * Math.sin(t * 1.6 + b.ph) * (env.reduced ? 0.3 : 1);
      glow(g, b.x, b.y, 18 * s, b.c, 0.55 * tw, true);
    }
  },
};

// ===================================================================== pixels

const INVADER = [
  ['..X.....X..', '...X...X...', '..XXXXXXX..', '.XX.XXX.XX.', 'XXXXXXXXXXX', 'X.XXXXXXX.X', 'X.X.....X.X', '...XX.XX...'],
  ['..X.....X..', 'X..X...X..X', 'X.XXXXXXX.X', 'XXX.XXX.XXX', 'XXXXXXXXXXX', '.XXXXXXXXX.', '..X.....X..', '.X.......X.'],
];
const SHIP = ['.....X.....', '....XXX....', '.XXXXXXXXX.', 'XXXXXXXXXXX', 'XXXXXXXXXXX'];

function pixelSprite(rows, col, dpr) {
  const h = rows.length, w = rows[0].length;
  const c = makeCanvas(w, h);
  const g = c.getContext('2d');
  g.fillStyle = col;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (rows[y][x] === 'X') g.fillRect(x, y, 1, 1);
  return c;
}

function mazeSprite(env, cw, ch) {
  // a symmetric maze on a cw x ch cell grid, walls in blue, pellets in cream
  const c = makeCanvas(cw * 4, ch * 4);
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  const rng = env.rng;
  const walls = [];
  // border
  walls.push([0, 0, cw, 1], [0, ch - 1, cw, 1], [0, 0, 1, ch], [cw - 1, 0, 1, ch]);
  // blocks mirrored left / right
  for (let i = 0; i < 9; i++) {
    const bw = rng.int(2, 5), bh = rng.int(1, 3);
    const x = rng.int(3, cw / 2 - bw - 1), y = rng.int(3, ch - bh - 3);
    walls.push([x, y, bw, bh], [cw - x - bw, y, bw, bh]);
  }
  walls.push([cw / 2 - 4, ch / 2 - 2, 8, 4]); // ghost house
  g.strokeStyle = '#2a4cff';
  g.lineWidth = 1;
  for (const [x, y, w, h] of walls) {
    g.strokeRect(x * 4 + 1.5, y * 4 + 1.5, w * 4 - 3, h * 4 - 3);
  }
  const blocked = (x, y) => walls.some(([wx, wy, ww, wh]) => x >= wx && x < wx + ww && y >= wy && y < wy + wh);
  g.fillStyle = '#ffd8b0';
  for (let y = 2; y < ch - 1; y += 2) for (let x = 2; x < cw - 1; x += 2) if (!blocked(x, y)) g.fillRect(x * 4 + 1, y * 4 + 1, 2, 2);
  for (const [x, y] of [[2, 2], [cw - 3, 2], [2, ch - 3], [cw - 3, ch - 3]]) {
    g.beginPath();
    g.arc(x * 4 + 2, y * 4 + 2, 2.5, 0, TAU);
    g.fill();
  }
  return c;
}

function scanlines(env) {
  const c = makeCanvas(4, 4);
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.fillRect(0, 0, 4, 2);
  return c;
}

function neonSprite(env, text, size, tube, outline) {
  const { s, dpr } = env;
  const probe = makeCanvas(4, 4).getContext('2d');
  probe.font = `${size}px ${NEON_FONT}`;
  const tw = probe.measureText(text).width;
  const w = tw + 120 * s, h = size * 2.1;
  return makeSprite(w, h, w / 2, h / 2, dpr, (g) => {
    // rounded border tube
    const bw = tw + 70 * s, bh = size * 1.45;
    for (const [lw, a, blur, col] of [[7, 0.5, 22, outline], [3, 1, 6, outline], [1.2, 1, 0, '#e8ffff']]) {
      g.save();
      g.shadowColor = css(col);
      g.shadowBlur = blur * s * dpr;
      g.strokeStyle = css(col, a);
      g.lineWidth = lw * s;
      roundRect(g, -bw / 2, -bh / 2, bw, bh, 26 * s);
      g.stroke();
      g.restore();
    }
    g.font = `${size}px ${NEON_FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const [lw, a, blur, col] of [[8, 0.45, 26, tube], [4, 1, 8, tube], [1.6, 1, 0, '#fff0fa']]) {
      g.save();
      g.shadowColor = css(col);
      g.shadowBlur = blur * s * dpr;
      g.strokeStyle = css(col, a);
      g.lineWidth = lw * s;
      g.lineJoin = 'round';
      g.strokeText(text, 0, 2 * s);
      g.restore();
    }
  });
}

// ===================================================================== helpers

function perspPlane(g, env, P, tex, X0, X1, Zf, Zn) {
  const yTop = P.ey + P.f / Zf, yBot = Math.min(env.H, P.ey + P.f / Zn);
  const step = 1 / env.dpr;
  const th = tex.height;
  for (let y = yTop; y < yBot; y += step) {
    const Z = P.f / (y + step * 0.5 - P.ey);
    const v = Math.max(0, Math.min(th - 1, ((Zf - Z) / (Zf - Zn)) * th));
    const x0 = P.cx + (P.f * X0) / Z, x1 = P.cx + (P.f * X1) / Z;
    g.drawImage(tex, 0, v, tex.width, 1, x0, y, x1 - x0, step + 0.6 / env.dpr);
  }
}

/** Point moved a fraction k of the way towards the vanishing point. */
function vp(env, st, x, y, k) {
  return [x + (env.cx - x) * k, y + (st.ey - y) * k];
}

/**
 * Box against the back wall: front face rect, plus the side facing the
 * centre and (when below eye level) the top, receding to the vanishing point.
 */
function box(g, env, st, x0, x1, y0, y1, k, cols) {
  const left = x1 < env.cx; // left of centre: right side visible
  const sx = left ? x1 : x0;
  if ((left && x1 < env.cx) || (!left && x0 > env.cx)) {
    const a = vp(env, st, sx, y0, k), b = vp(env, st, sx, y1, k);
    g.fillStyle = cols.side;
    g.beginPath();
    g.moveTo(sx, y0);
    g.lineTo(a[0], a[1]);
    g.lineTo(b[0], b[1]);
    g.lineTo(sx, y1);
    g.closePath();
    g.fill();
  }
  if (y0 > st.ey && cols.top) {
    const a = vp(env, st, x0, y0, k), b = vp(env, st, x1, y0, k);
    g.fillStyle = cols.top;
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y0);
    g.lineTo(b[0], b[1]);
    g.lineTo(a[0], a[1]);
    g.closePath();
    g.fill();
  } else if (y1 < st.ey && cols.bottom) {
    const a = vp(env, st, x0, y1, k), b = vp(env, st, x1, y1, k);
    g.fillStyle = cols.bottom;
    g.beginPath();
    g.moveTo(x0, y1);
    g.lineTo(x1, y1);
    g.lineTo(b[0], b[1]);
    g.lineTo(a[0], a[1]);
    g.closePath();
    g.fill();
  }
  if (cols.front) {
    g.fillStyle = cols.front;
    g.fillRect(x0, y0, x1 - x0, y1 - y0);
  }
}

function floorShadow(g, x, y, rx, ry, a = 0.5) {
  g.save();
  g.translate(x, y);
  g.scale(1, ry / rx);
  g.fillStyle = radial(g, 0, 0, 0, rx, [[0, '#000000', a], [0.6, '#000000', a * 0.5], [1, '#000000', 0]]);
  g.beginPath();
  g.arc(0, 0, rx, 0, TAU);
  g.fill();
  g.restore();
}

// ===================================================================== shell

function drawCeiling(g, env, st) {
  const { W, s, cx } = env;
  const { wallTop, ey } = st;
  g.fillStyle = linear(g, 0, 0, 0, wallTop, [[0, '#2a2a32'], [1, '#4a4a54']]);
  g.fillRect(0, 0, W, wallTop);
  // drop ceiling grid receding to the vanishing point
  const fc = (ey - wallTop) * 10;
  const Zn = fc / (ey);
  g.strokeStyle = css('#1a1a20', 0.8);
  g.lineWidth = 1.5 * s;
  const tile = 0.5;
  const Xmax = ((W / 2) * Zn) / fc + 1;
  for (let X = -Math.ceil(Xmax / tile) * tile; X <= Xmax; X += tile) {
    g.beginPath();
    g.moveTo(cx + (fc * X) / 10, wallTop);
    g.lineTo(cx + (fc * X) / Zn, 0);
    g.stroke();
  }
  for (let Z = 10; Z > Zn; Z -= tile) {
    const y = ey - fc / Z;
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(W, y);
    g.stroke();
  }
  // an air vent grille in one tile
  const vy0 = ey - fc / 10, vy1 = ey - fc / 9.5;
  const vx = cx + (fc * 1.5) / 9.75;
  g.fillStyle = css('#5a5a64');
  g.beginPath();
  g.moveTo(vx - (fc * 0.22) / 10, vy0);
  g.lineTo(vx + (fc * 0.22) / 10, vy0);
  g.lineTo(vx + (fc * 0.22) / 9.5, vy1);
  g.lineTo(vx - (fc * 0.22) / 9.5, vy1);
  g.fill();
  g.strokeStyle = css('#2a2a30');
  g.lineWidth = 1 * s;
  for (let k = 1; k < 5; k++) {
    const yy = vy0 + ((vy1 - vy0) * k) / 5;
    g.beginPath();
    g.moveTo(vx - 30 * s, yy);
    g.lineTo(vx + 30 * s, yy);
    g.stroke();
  }
  // soffit / beam
  g.fillStyle = linear(g, 0, wallTop - 10 * s, 0, wallTop + 4 * s, [[0, '#3a3a42'], [1, '#18181e']]);
  g.fillRect(0, wallTop - 10 * s, W, 14 * s);
}

function drawWalls(g, env, st) {
  const { W, s, rng, cx } = env;
  const { wallTop, floorY, rail } = st;
  const y0 = wallTop + 4 * s;
  // upper wall: deep indigo paint with roller texture
  g.fillStyle = linear(g, 0, y0, 0, rail, [[0, '#14162c'], [1, '#262a4a']]);
  g.fillRect(0, y0, W, rail - y0);
  for (let i = 0; i < W / (6 * s); i++) {
    g.fillStyle = css(rng() < 0.5 ? '#000000' : '#5060a0', 0.05);
    g.fillRect(rng() * W, y0 + rng() * (rail - y0), rng.range(20, 80) * s, rng.range(1, 3) * s);
  }
  // lower wall: knotty pine panelling with V-grooves
  g.fillStyle = linear(g, 0, rail, 0, floorY, [[0, '#8a5430'], [1, '#5a3418']]);
  g.fillRect(0, rail, W, floorY - rail);
  const bw = 30 * s;
  for (let x = (cx % bw) - bw; x < W; x += bw) {
    const c = mix('#9a6238', '#6a3e20', rng());
    g.fillStyle = linear(g, x, 0, x + bw, 0, [[0, lighten(c, 0.1)], [0.5, c], [1, darken(c, 0.15)]]);
    g.fillRect(x, rail, bw, floorY - rail);
    g.strokeStyle = css(darken(c, 0.3), 0.35);
    g.lineWidth = 0.8 * s;
    for (let k = 0; k < 4; k++) {
      const gx = x + rng() * bw;
      g.beginPath();
      g.moveTo(gx, rail);
      g.bezierCurveTo(gx + rng.range(-4, 4) * s, rail + 60 * s, gx + rng.range(-4, 4) * s, floorY - 60 * s, gx, floorY);
      g.stroke();
    }
    if (rng() < 0.6) {
      const kx = x + rng.range(0.2, 0.8) * bw, ky = rail + rng() * (floorY - rail);
      g.fillStyle = radial(g, kx, ky, 0, 6 * s, [[0, '#2a1408'], [0.5, '#5a3018'], [1, c]]);
      g.beginPath();
      g.ellipse(kx, ky, 4 * s, 7 * s, 0, 0, TAU);
      g.fill();
    }
    g.fillStyle = css('#1a0a04', 0.7);
    g.fillRect(x, rail, 1.5 * s, floorY - rail);
  }
  // chair rail & baseboard
  g.fillStyle = linear(g, 0, rail - 6 * s, 0, rail + 10 * s, [[0, '#b07a48'], [0.4, '#6a3e20'], [1, '#2a160a']]);
  g.fillRect(0, rail - 6 * s, W, 16 * s);
  g.fillStyle = linear(g, 0, floorY - 20 * s, 0, floorY, [[0, '#4a2a14'], [1, '#1a0c04']]);
  g.fillRect(0, floorY - 20 * s, W, 20 * s);
  // shadow from the soffit
  g.fillStyle = linear(g, 0, y0, 0, y0 + 60 * s, [[0, '#000000', 0.5], [1, '#000000', 0]]);
  g.fillRect(0, y0, W, 60 * s);
}

function drawCarpet(g, env, st) {
  const { W, H, s, rng } = env;
  const { P, floorY } = st;
  const Zf = 10, Zn = P.f / (H - P.ey);
  const Xf = ((W / 2 + 20) * Zf) / P.f;
  const tw = 2048, th = 1024;
  const tex = makeCanvas(tw, th);
  const t = tex.getContext('2d');
  t.fillStyle = '#12102a';
  t.fillRect(0, 0, tw, th);
  // world-isotropic drawing: 1 unit = ax px horizontally, az px vertically
  const ax = tw / (2 * Xf), az = th / (Zf - Zn);
  const cols = ['#ff3aa8', '#30e0ff', '#ffd040', '#8a50ff', '#40ff90'];
  const n = Math.round(2 * Xf * (Zf - Zn) * 18);
  for (let i = 0; i < n; i++) {
    const X = rng() * 2 * Xf, Z = rng() * (Zf - Zn);
    t.save();
    t.setTransform(ax, 0, 0, az, X * ax, Z * az);
    t.rotate(rng() * TAU);
    const c = rng.pick(cols);
    const kind = rng.int(0, 4);
    const u = 0.05;
    t.strokeStyle = c;
    t.fillStyle = c;
    t.lineWidth = u * 0.28;
    t.lineCap = 'round';
    if (kind === 0) {
      t.beginPath();
      for (let k = 0; k <= 12; k++) t.lineTo(k * u * 0.25 - u * 1.5, Math.sin(k * 1.2) * u * 0.4);
      t.stroke();
    } else if (kind === 1) {
      t.beginPath();
      t.moveTo(0, -u);
      t.lineTo(u * 0.9, u * 0.6);
      t.lineTo(-u * 0.9, u * 0.6);
      t.closePath();
      t.stroke();
    } else if (kind === 2) {
      t.beginPath();
      t.arc(0, 0, u * 0.6, 0, TAU);
      t.stroke();
      t.beginPath();
      t.arc(0, 0, u * 0.2, 0, TAU);
      t.fill();
    } else if (kind === 3) {
      t.beginPath();
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TAU, b = a + TAU / 10;
        t.lineTo(Math.cos(a) * u * 0.6, Math.sin(a) * u * 0.6);
        t.lineTo(Math.cos(b) * u * 0.25, Math.sin(b) * u * 0.25);
      }
      t.closePath();
      t.fill();
    } else {
      t.beginPath();
      t.moveTo(-u, 0);
      t.lineTo(-u * 0.5, -u * 0.5);
      t.lineTo(0, 0);
      t.lineTo(u * 0.5, -u * 0.5);
      t.lineTo(u, 0);
      t.stroke();
    }
    t.restore();
  }
  // pile speckle
  for (let i = 0; i < 9000; i++) {
    t.fillStyle = rng() < 0.5 ? 'rgba(0,0,0,0.18)' : 'rgba(120,120,200,0.08)';
    t.fillRect(rng() * tw, rng() * th, 2, 2);
  }
  perspPlane(g, env, P, tex, -Xf, Xf, Zf, Zn);
  // dim the far carpet (it's a basement), slightly brighter centre
  g.fillStyle = linear(g, 0, floorY, 0, H, [[0, '#000000', 0.62], [0.4, '#000000', 0.38], [1, '#000000', 0.45]]);
  g.fillRect(0, floorY, W, H - floorY);
}

// ===================================================================== wall decor

function drawPoster(g, env, st) {
  const { s, rng } = env;
  const p = st.poster;
  const x = p.x - p.w / 2, y = p.y, w = p.w, h = p.h;
  g.fillStyle = css('#000000', 0.4);
  g.fillRect(x + 5 * s, y + 7 * s, w, h);
  g.fillStyle = css('#e8e4d8');
  g.fillRect(x, y, w, h);
  // synthwave sunset with a rocket
  const ix = x + 6 * s, iy = y + 6 * s, iw = w - 12 * s, ih = h - 34 * s;
  g.save();
  g.beginPath();
  g.rect(ix, iy, iw, ih);
  g.clip();
  g.fillStyle = linear(g, 0, iy, 0, iy + ih, [[0, '#1a0a3a'], [0.5, '#8a2a8a'], [0.62, '#ff6a6a'], [0.62, '#20103a'], [1, '#0a0420']]);
  g.fillRect(ix, iy, iw, ih);
  const sy = iy + ih * 0.62;
  g.fillStyle = linear(g, 0, sy - iw * 0.35, 0, sy, [[0, '#ffe060'], [1, '#ff4a8a']]);
  g.beginPath();
  g.arc(ix + iw / 2, sy, iw * 0.32, Math.PI, 0);
  g.fill();
  g.fillStyle = css('#8a2a8a');
  for (let k = 0; k < 4; k++) g.fillRect(ix, sy - (6 + k * 7) * s, iw, (1 + k * 0.5) * s);
  g.strokeStyle = css('#ff4ad8', 0.8);
  g.lineWidth = 1 * s;
  for (let k = -6; k <= 6; k++) {
    g.beginPath();
    g.moveTo(ix + iw / 2 + k * 4 * s, sy);
    g.lineTo(ix + iw / 2 + k * 22 * s, iy + ih);
    g.stroke();
  }
  for (let k = 1; k < 6; k++) {
    const yy = sy + (ih - (sy - iy)) * (k / 6) ** 1.6;
    g.beginPath();
    g.moveTo(ix, yy);
    g.lineTo(ix + iw, yy);
    g.stroke();
  }
  for (let i = 0; i < 30; i++) {
    g.fillStyle = css('#ffffff', rng.range(0.3, 1));
    g.fillRect(ix + rng() * iw, iy + rng() * ih * 0.4, 1 * s, 1 * s);
  }
  // rocket
  const rx = ix + iw * 0.68, ry = iy + ih * 0.3;
  g.save();
  g.translate(rx, ry);
  g.rotate(0.5);
  g.fillStyle = css('#e8e8f0');
  g.beginPath();
  g.ellipse(0, 0, 6 * s, 16 * s, 0, 0, TAU);
  g.fill();
  g.fillStyle = css('#ff4040');
  g.beginPath();
  g.moveTo(-6 * s, 8 * s);
  g.lineTo(-11 * s, 18 * s);
  g.lineTo(-3 * s, 13 * s);
  g.moveTo(6 * s, 8 * s);
  g.lineTo(11 * s, 18 * s);
  g.lineTo(3 * s, 13 * s);
  g.fill();
  g.fillStyle = css('#40c0ff');
  g.beginPath();
  g.arc(0, -4 * s, 2.5 * s, 0, TAU);
  g.fill();
  g.fillStyle = linear(g, 0, 15 * s, 0, 34 * s, [[0, '#fff0a0'], [1, '#ff6020', 0]]);
  g.beginPath();
  g.moveTo(-4 * s, 15 * s);
  g.lineTo(0, 34 * s);
  g.lineTo(4 * s, 15 * s);
  g.fill();
  g.restore();
  g.restore();
  g.fillStyle = css('#1a1030');
  g.font = `900 ${15 * s}px ${SANS}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('LEVEL UP', x + w / 2, y + h - 15 * s);
  // pins
  for (const [px, py] of [[x + 5 * s, y + 5 * s], [x + w - 5 * s, y + 5 * s]]) {
    g.fillStyle = css('#e83a3a');
    g.beginPath();
    g.arc(px, py, 3 * s, 0, TAU);
    g.fill();
  }
  // a second, smaller poster: pixel heart "1UP"
  const x2 = x - 20 * s - 84 * s, y2 = y + 40 * s, w2 = 84 * s, h2 = 110 * s;
  if (x2 > st.cabs[0].cx + st.cabs[0].w * 0.6) {
    g.fillStyle = css('#000000', 0.4);
    g.fillRect(x2 + 4 * s, y2 + 6 * s, w2, h2);
    g.fillStyle = css('#101828');
    g.fillRect(x2, y2, w2, h2);
    const HEART = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'];
    const u = 7 * s;
    for (let r = 0; r < HEART.length; r++) {
      for (let c = 0; c < 7; c++) {
        if (HEART[r][c] !== 'X') continue;
        g.fillStyle = css(r < 2 && c === 1 ? '#ffb0c0' : '#ff3050');
        g.fillRect(x2 + w2 / 2 - 3.5 * u + c * u, y2 + 18 * s + r * u, u - 0.5 * s, u - 0.5 * s);
      }
    }
    g.fillStyle = css('#40ff90');
    g.font = `700 ${16 * s}px ${PIXEL}`;
    g.fillText('1UP', x2 + w2 / 2, y2 + h2 - 22 * s);
  }
}

function drawNeonTubesOff(g, env, st) {
  // the backing plate the neon tubes are mounted on + the dim tubes themselves
  const { s, cx } = env;
  const N = st.neon;
  const w = st.neonSp.w - 70 * s, h = st.neonSp.h - 30 * s;
  g.fillStyle = css('#000000', 0.35);
  roundRect(g, N.x - w / 2 + 6 * s, N.y - h / 2 + 8 * s, w, h, 18 * s);
  g.fill();
  g.fillStyle = css('#1a1a24', 0.5);
  roundRect(g, N.x - w / 2, N.y - h / 2, w, h, 18 * s);
  g.fill();
  g.strokeStyle = css('#8a8aa0', 0.3);
  g.lineWidth = 1 * s;
  g.stroke();
  // a lightning bolt neon over the arcade corner
  const bx = st.cabs[1].cx + st.cabs[1].w * 0.55, by = st.wallTop + 70 * s;
  if (bx > -40 * s) {
    const p = new Path2D();
    const pts = [[0, -34], [-16, 4], [-2, 4], [-10, 34], [16, -6], [2, -6], [10, -34]];
    pts.forEach(([x, y], i) => (i ? p.lineTo(bx + x * s, by + y * s) : p.moveTo(bx + x * s, by + y * s)));
    p.closePath();
    st.boltPath = { path: p, x: bx, y: by };
    g.strokeStyle = css('#6a5a20');
    g.lineWidth = 3 * s;
    g.stroke(p);
  }
  void cx;
}

function drawDartboard(g, env, st) {
  const { s } = env;
  const { x, y, r } = st.dart;
  // cabinet with open doors
  const cw = r * 2.5, chh = r * 2.6;
  g.fillStyle = css('#000000', 0.45);
  g.fillRect(x - cw / 2 + 6 * s, y - chh / 2 + 8 * s, cw, chh);
  g.fillStyle = linear(g, x - cw / 2, 0, x + cw / 2, 0, [[0, '#3a1c0c'], [0.5, '#6a3a1c'], [1, '#2a1408']]);
  g.fillRect(x - cw / 2, y - chh / 2, cw, chh);
  g.fillStyle = css('#121212');
  g.fillRect(x - cw / 2 + 8 * s, y - chh / 2 + 8 * s, cw - 16 * s, chh - 16 * s);
  for (const sd of [-1, 1]) {
    const dx0 = x + sd * cw / 2, dx1 = dx0 + sd * cw * 0.42;
    g.fillStyle = linear(g, Math.min(dx0, dx1), 0, Math.max(dx0, dx1), 0, [[0, '#5a2e14'], [1, '#2a1408']]);
    g.beginPath();
    g.moveTo(dx0, y - chh / 2);
    g.lineTo(dx1, y - chh / 2 + 10 * s);
    g.lineTo(dx1, y + chh / 2 - 10 * s);
    g.lineTo(dx0, y + chh / 2);
    g.fill();
    // chalk score panel on the right door
    if (sd > 0) {
      g.fillStyle = css('#1e2a24');
      g.beginPath();
      g.moveTo(dx0 + 6 * s, y - chh / 2 + 12 * s);
      g.lineTo(dx1 - 4 * s, y - chh / 2 + 20 * s);
      g.lineTo(dx1 - 4 * s, y + chh / 2 - 20 * s);
      g.lineTo(dx0 + 6 * s, y + chh / 2 - 12 * s);
      g.fill();
      g.strokeStyle = css('#e8e8e0', 0.7);
      g.lineWidth = 1 * s;
      for (let k = 0; k < 6; k++) {
        const yy = y - chh / 2 + 30 * s + k * 18 * s;
        for (let j = 0; j < 3; j++) {
          g.beginPath();
          g.moveTo(dx0 + (10 + j * 6) * s, yy);
          g.lineTo(dx0 + (12 + j * 6) * s, yy + 9 * s);
          g.stroke();
        }
      }
    }
  }
  // board
  g.fillStyle = css('#0a0a0a');
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
  const rr = r * 0.8;
  for (let k = 0; k < 20; k++) {
    const a0 = (k / 20) * TAU - Math.PI / 2 - TAU / 40, a1 = a0 + TAU / 20;
    const dark = k % 2 === 0;
    for (const [r0, r1, c] of [[rr * 0.95, rr, dark ? '#c8202a' : '#1a8a3a'], [rr * 0.6, rr * 0.95, dark ? '#141414' : '#f0e2c0'], [rr * 0.55, rr * 0.6, dark ? '#c8202a' : '#1a8a3a'], [rr * 0.1, rr * 0.55, dark ? '#141414' : '#f0e2c0']]) {
      g.fillStyle = css(c);
      g.beginPath();
      g.arc(x, y, r1, a0, a1);
      g.arc(x, y, r0, a1, a0, true);
      g.closePath();
      g.fill();
    }
  }
  g.fillStyle = css('#1a8a3a');
  g.beginPath();
  g.arc(x, y, rr * 0.1, 0, TAU);
  g.fill();
  g.fillStyle = css('#c8202a');
  g.beginPath();
  g.arc(x, y, rr * 0.045, 0, TAU);
  g.fill();
  // wire & numbers
  g.strokeStyle = css('#c8c8c8', 0.5);
  g.lineWidth = 0.6 * s;
  for (const k of [0.1, 0.55, 0.6, 0.95, 1]) {
    g.beginPath();
    g.arc(x, y, rr * k, 0, TAU);
    g.stroke();
  }
  const nums = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
  g.fillStyle = css('#f0f0f0');
  g.font = `700 ${Math.max(5, r * 0.13)}px ${SANS}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let k = 0; k < 20; k++) {
    const a = (k / 20) * TAU - Math.PI / 2;
    g.fillText(String(nums[k]), x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9);
  }
  // darts
  for (const [dx, dy, a, c] of [[0.05, -0.02, -0.5, '#ff3a3a'], [-0.22, 0.3, -0.8, '#3a8aff'], [0.3, -0.42, -0.2, '#ffd030']]) {
    const px = x + dx * r, py = y + dy * r;
    g.save();
    g.translate(px, py);
    g.rotate(a);
    g.fillStyle = css('#c0c0c8');
    g.fillRect(0, -1.5 * s, 16 * s, 3 * s);
    g.fillStyle = css('#202020');
    g.fillRect(16 * s, -1 * s, 10 * s, 2 * s);
    g.fillStyle = css(c);
    g.beginPath();
    g.moveTo(24 * s, 0);
    g.lineTo(36 * s, -7 * s);
    g.lineTo(34 * s, 0);
    g.lineTo(36 * s, 7 * s);
    g.closePath();
    g.fill();
    g.restore();
  }
  // board shine
  g.fillStyle = radial(g, x - r * 0.3, y - r * 0.4, 0, r, [[0, '#ffffff', 0.1], [1, '#ffffff', 0]]);
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
  // little spot lamp above
  g.fillStyle = css('#2a2a30');
  g.fillRect(x - 3 * s, y - chh / 2 - 34 * s, 6 * s, 22 * s);
  g.fillStyle = linear(g, x - 14 * s, 0, x + 14 * s, 0, [[0, '#3a3a40'], [0.5, '#8a8a90'], [1, '#2a2a30']]);
  roundRect(g, x - 14 * s, y - chh / 2 - 18 * s, 28 * s, 14 * s, 4 * s);
  g.fill();
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = radial(g, x, y - r * 0.4, 0, r * 1.5, [[0, '#fff0d0', 0.18], [1, '#fff0d0', 0]]);
  g.fillRect(x - r * 1.6, y - r * 2, r * 3.2, r * 3.4);
  g.restore();
  // throw line on the carpet is implied; a stool would block the view
}

function drawGameShelves(g, env, st) {
  const { s, rng, W } = env;
  const J = st.juke;
  const x0 = J.cx - 170 * s, x1 = Math.min(W + 10 * s, J.cx + 170 * s);
  const top = J.base - J.h - 30 * s;
  const shelfYs = [top - 20 * s, top - 120 * s];
  for (const sy of shelfYs) {
    if (sy < st.wallTop + 40 * s) continue;
    // keep clear of the neon sign (narrow portrait screens)
    const N = st.neon, nw = st.neonSp.w / 2 - 30 * s, nh = st.neonSp.h / 2 - 10 * s;
    if (x0 < N.x + nw && sy - 90 * s < N.y + nh && sy > N.y - nh) continue;
    // brackets + board
    g.fillStyle = css('#000000', 0.4);
    g.fillRect(x0 + 6 * s, sy + 8 * s, x1 - x0, 10 * s);
    let x = x0 + 8 * s;
    while (x < x1 - 30 * s) {
      const r = rng();
      if (r < 0.62) {
        // stack of board game boxes lying flat
        const n = rng.int(2, 5);
        let yy = sy;
        const bw = rng.range(70, 110) * s;
        for (let i = 0; i < n && yy > sy - 90 * s; i++) {
          const bh = rng.range(12, 20) * s;
          const c = rng.pick(['#c8302a', '#2a6ac8', '#e8b030', '#3a9a4a', '#8a3ab8', '#e86a20', '#20a0a0', '#f0e8d0', '#1a1a2a']);
          const off = rng.range(-6, 6) * s;
          g.fillStyle = linear(g, 0, yy - bh, 0, yy, [[0, lighten(c, 0.25)], [1, darken(c, 0.3)]]);
          g.fillRect(x + off, yy - bh, bw, bh);
          g.fillStyle = css(rng() < 0.5 ? '#ffffff' : '#101010', 0.7);
          g.fillRect(x + off + bw * 0.12, yy - bh * 0.68, bw * rng.range(0.3, 0.55), bh * 0.36);
          g.fillStyle = css(lighten(c, 0.5), 0.6);
          g.fillRect(x + off + bw * 0.78, yy - bh * 0.75, bw * 0.12, bh * 0.5);
          g.fillStyle = css('#000000', 0.3);
          g.fillRect(x + off, yy - 1.5 * s, bw, 1.5 * s);
          yy -= bh;
        }
        x += bw + rng.range(8, 16) * s;
      } else if (r < 0.75) {
        // upright game boxes
        const n = rng.int(2, 4);
        for (let i = 0; i < n; i++) {
          const bw = rng.range(14, 22) * s, bh = rng.range(60, 80) * s;
          const c = rng.pick(['#d8402a', '#2a5ab8', '#e8c040', '#2a8a5a', '#6a2a8a']);
          g.fillStyle = linear(g, x, 0, x + bw, 0, [[0, lighten(c, 0.2)], [1, darken(c, 0.35)]]);
          g.fillRect(x, sy - bh, bw, bh);
          g.fillStyle = css('#ffffff', 0.75);
          g.fillRect(x + bw * 0.3, sy - bh * 0.8, bw * 0.4, bh * 0.5);
          x += bw + 1 * s;
        }
        x += 10 * s;
      } else if (r < 0.85 && !st.lavaLamp) {
        // lava lamp (animated in drawTop)
        const lh = 78 * s;
        st.lavaLamp = { x: x + 14 * s, base: sy, h: lh };
        g.fillStyle = linear(g, x, 0, x + 28 * s, 0, [[0, '#6a6a70'], [0.5, '#d8d8e0'], [1, '#4a4a50']]);
        g.beginPath();
        g.moveTo(x + 2 * s, sy);
        g.lineTo(x + 8 * s, sy - lh * 0.28);
        g.lineTo(x + 20 * s, sy - lh * 0.28);
        g.lineTo(x + 26 * s, sy);
        g.fill();
        g.beginPath();
        g.moveTo(x + 10 * s, sy - lh);
        g.lineTo(x + 18 * s, sy - lh);
        g.lineTo(x + 21 * s, sy - lh * 1.08);
        g.lineTo(x + 7 * s, sy - lh * 1.08);
        g.fill();
        x += 40 * s;
      } else {
        // trophy
        const tx = x + 14 * s;
        g.fillStyle = linear(g, tx - 14 * s, 0, tx + 14 * s, 0, [[0, '#8a6420'], [0.4, '#fff0a0'], [1, '#7a5418']]);
        g.fillRect(tx - 12 * s, sy - 10 * s, 24 * s, 10 * s);
        g.fillRect(tx - 3 * s, sy - 26 * s, 6 * s, 16 * s);
        g.beginPath();
        g.moveTo(tx - 14 * s, sy - 50 * s);
        g.lineTo(tx + 14 * s, sy - 50 * s);
        g.quadraticCurveTo(tx + 12 * s, sy - 26 * s, tx, sy - 26 * s);
        g.quadraticCurveTo(tx - 12 * s, sy - 26 * s, tx - 14 * s, sy - 50 * s);
        g.fill();
        g.strokeStyle = css('#d8b050');
        g.lineWidth = 2.5 * s;
        for (const sd of [-1, 1]) {
          g.beginPath();
          g.arc(tx + sd * 15 * s, sy - 42 * s, 6 * s, 0, TAU);
          g.stroke();
        }
        x += 40 * s;
      }
    }
    g.fillStyle = linear(g, 0, sy, 0, sy + 12 * s, [[0, '#b07a48'], [0.3, '#6a3e20'], [1, '#2a160a']]);
    g.fillRect(x0, sy, x1 - x0, 12 * s);
    for (const bx of [x0 + 30 * s, x1 - 40 * s]) {
      g.fillStyle = css('#2a2a30');
      g.beginPath();
      g.moveTo(bx, sy + 12 * s);
      g.lineTo(bx + 6 * s, sy + 12 * s);
      g.lineTo(bx + 6 * s, sy + 34 * s);
      g.closePath();
      g.fill();
    }
  }
}

function drawLava(g, env, st) {
  const { s, t } = env;
  const L = st.lavaLamp;
  const x = L.x, y0 = L.base - L.h, y1 = L.base - L.h * 0.28;
  g.save();
  g.beginPath();
  g.moveTo(x - 4 * s, y0);
  g.lineTo(x + 4 * s, y0);
  g.lineTo(x + 10 * s, y1);
  g.lineTo(x - 10 * s, y1);
  g.closePath();
  g.fillStyle = linear(g, 0, y0, 0, y1, [[0, '#ff5a20'], [1, '#ffb040']]);
  g.fill();
  g.clip();
  for (const b of st.lava) {
    const u = 0.5 + 0.5 * Math.sin(t * b.sp * TAU * 0.3 + b.ph);
    const by = y1 - 4 * s - u * (y1 - y0 - 8 * s);
    const r = b.r * 22 * s * (0.8 + 0.2 * Math.sin(t + b.ph));
    g.fillStyle = radial(g, x + b.x * 14 * s, by, 0, r, [[0, '#ff2a6a'], [0.7, '#e8104a'], [1, '#e8104a', 0]]);
    g.beginPath();
    g.ellipse(x + b.x * 14 * s, by, r * 0.55, r * 0.75, 0, 0, TAU);
    g.fill();
  }
  g.restore();
  glow(g, x, (y0 + y1) / 2, 50 * s, '#ff6a30', 0.35);
}

// ===================================================================== machines

function drawCabinet(g, env, st, c) {
  const { s, rng } = env;
  const w = c.w, h = c.h, x0 = c.cx - w / 2, x1 = c.cx + w / 2, yb = c.base, yt = yb - h;
  const k = st.k * 1.2;
  floorShadow(g, c.cx + 10 * s, yb, w * 0.8, 16 * s, 0.6);
  const body = '#18181e';
  box(g, env, st, x0, x1, yt, yb, k, { side: css('#101016'), top: css('#2a2a34'), bottom: css('#08080a') });
  // side art: diagonal colour stripes on the visible side panel
  {
    const left = x1 < env.cx;
    const sx = left ? x1 : x0;
    const a = vp(env, st, sx, yt, k), b = vp(env, st, sx, yb, k);
    g.save();
    g.beginPath();
    g.moveTo(sx, yt + h * 0.02);
    g.lineTo(a[0], a[1] + h * 0.02);
    g.lineTo(b[0], b[1]);
    g.lineTo(sx, yb);
    g.closePath();
    g.clip();
    const cols = [c.hue, '#ffd040', '#8a50ff', '#ffffff'];
    for (let i = 0; i < 4; i++) {
      g.strokeStyle = css(cols[i], 0.75);
      g.lineWidth = 10 * s;
      g.beginPath();
      g.moveTo(Math.min(sx, a[0]) - 20 * s, yt + h * (0.35 + i * 0.09));
      g.lineTo(Math.max(sx, a[0]) + 20 * s, yt + h * (0.15 + i * 0.09));
      g.stroke();
    }
    g.restore();
    // glowing T-molding on the front edge
    g.strokeStyle = css(c.hue, 0.9);
    g.lineWidth = 2.5 * s;
    g.beginPath();
    g.moveTo(sx, yt);
    g.lineTo(sx, yb);
    g.stroke();
  }
  // front face
  g.fillStyle = linear(g, x0, 0, x1, 0, [[0, '#0e0e12'], [0.5, '#24242c'], [1, '#0e0e12']]);
  g.fillRect(x0, yt, w, h);
  // marquee
  const mh = h * 0.12;
  const m = { x: x0 + 6 * s, y: yt + 6 * s, w: w - 12 * s, h: mh };
  c.marq = m;
  drawMarquee(g, env, c);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  // screen bezel (slanted look: lighter top) + screen
  const by0 = m.y + m.h + 10 * s, bh = h * 0.34;
  g.fillStyle = linear(g, 0, by0, 0, by0 + bh, [[0, '#30303a'], [1, '#121216']]);
  g.fillRect(x0 + 8 * s, by0, w - 16 * s, bh);
  // bezel art: stars and 1UP / 2UP
  g.fillStyle = css(c.hue, 0.8);
  g.font = `700 ${9 * s}px ${PIXEL}`;
  g.fillText('1UP', x0 + 26 * s, by0 + 10 * s);
  g.fillText('2UP', x1 - 26 * s, by0 + 10 * s);
  const scr = { x: x0 + 18 * s, y: by0 + 20 * s, w: w - 36 * s, h: bh - 32 * s };
  c.scr = scr;
  g.fillStyle = css('#000000');
  roundRect(g, scr.x - 3 * s, scr.y - 3 * s, scr.w + 6 * s, scr.h + 6 * s, 10 * s);
  g.fill();
  // control panel (protrudes, top visible)
  const cpY = by0 + bh + 6 * s, cpH = h * 0.075;
  const out = 14 * s;
  g.fillStyle = linear(g, 0, cpY, 0, cpY + cpH, [[0, '#3a3a46'], [1, '#202028']]);
  g.beginPath();
  g.moveTo(x0 + 2 * s, cpY);
  g.lineTo(x1 - 2 * s, cpY);
  g.lineTo(x1 + out * 0.5, cpY + cpH);
  g.lineTo(x0 - out * 0.5, cpY + cpH);
  g.closePath();
  g.fill();
  // control panel art strip
  g.fillStyle = css(c.hue, 0.5);
  g.fillRect(x0 + 6 * s, cpY + cpH * 0.15, w - 12 * s, 2 * s);
  g.fillStyle = linear(g, 0, cpY + cpH, 0, cpY + cpH + 16 * s, [[0, '#2a2a34'], [1, '#0a0a0e']]);
  g.fillRect(x0 - out * 0.5, cpY + cpH, w + out, 16 * s);
  g.fillStyle = css(c.hue, 0.8);
  g.fillRect(x0 - out * 0.5, cpY + cpH + 7 * s, w + out, 2 * s);
  // joysticks + buttons for two players
  for (const pl of [-1, 1]) {
    const jx = c.cx + pl * w * 0.24 - w * 0.08, jy = cpY + cpH * 0.6;
    g.fillStyle = css('#0a0a0a');
    g.beginPath();
    g.ellipse(jx, jy, 7 * s, 3 * s, 0, 0, TAU);
    g.fill();
    g.strokeStyle = css('#c8c8d0');
    g.lineWidth = 2 * s;
    g.beginPath();
    g.moveTo(jx, jy);
    g.lineTo(jx + 1 * s, jy - 14 * s);
    g.stroke();
    g.fillStyle = radial(g, jx - 2 * s, jy - 17 * s, 0, 7 * s, [[0, '#ffb0b0'], [0.5, '#e82030'], [1, '#6a0a10']]);
    g.beginPath();
    g.arc(jx + 1 * s, jy - 15 * s, 5.5 * s, 0, TAU);
    g.fill();
    for (let b = 0; b < 3; b++) {
      const bx = jx + (13 + b * 9) * s, byy = jy - (b === 1 ? 2 : 0) * s;
      const bc = ['#ffd030', '#30a0ff', '#40e070'][b];
      g.fillStyle = css(darken(bc, 0.5));
      g.beginPath();
      g.ellipse(bx, byy + 1 * s, 4 * s, 2.2 * s, 0, 0, TAU);
      g.fill();
      g.fillStyle = css(bc);
      g.beginPath();
      g.ellipse(bx, byy, 3.5 * s, 1.8 * s, 0, 0, TAU);
      g.fill();
    }
  }
  // speaker grille
  const sy = cpY + cpH + 30 * s;
  g.fillStyle = css('#0a0a0e');
  roundRect(g, c.cx - w * 0.3, sy, w * 0.6, 22 * s, 4 * s);
  g.fill();
  g.fillStyle = css('#3a3a44');
  for (let i = 0; i < 9; i++) g.fillRect(c.cx - w * 0.27 + i * w * 0.067, sy + 4 * s, w * 0.03, 14 * s);
  // coin door
  const cdy = sy + 40 * s, cdw = w * 0.55, cdh = 78 * s;
  g.fillStyle = linear(g, c.cx - cdw / 2, 0, c.cx + cdw / 2, 0, [[0, '#4a4a54'], [0.5, '#9a9aa8'], [1, '#3a3a44']]);
  roundRect(g, c.cx - cdw / 2, cdy, cdw, cdh, 4 * s);
  g.fill();
  c.coins = [];
  for (const sd of [-1, 1]) {
    const px = c.cx + sd * cdw * 0.22, py = cdy + cdh * 0.3;
    g.fillStyle = css('#7a0a08');
    g.fillRect(px - 9 * s, py - 12 * s, 18 * s, 24 * s);
    g.fillStyle = css('#ffb0a0');
    g.font = `700 ${7 * s}px ${PIXEL}`;
    g.fillText('25¢', px, py - 4 * s);
    g.fillStyle = css('#101010');
    g.fillRect(px - 1 * s, py + 2 * s, 2 * s, 8 * s);
    c.coins.push([px, py]);
  }
  g.fillStyle = css('#1a1a20');
  g.fillRect(c.cx - cdw * 0.3, cdy + cdh * 0.7, cdw * 0.6, 8 * s);
  // kick plate
  g.fillStyle = linear(g, 0, yb - 24 * s, 0, yb, [[0, '#5a5a66'], [1, '#1a1a20']]);
  g.fillRect(x0, yb - 24 * s, w, 24 * s);
  g.fillStyle = css(c.hue, 0.8);
  g.fillRect(x0, yt, 2.5 * s, h);
  g.fillRect(x1 - 2.5 * s, yt, 2.5 * s, h);
  void body;
  void rng;
}

function drawMarquee(g, env, c) {
  const { s } = env;
  const m = c.marq;
  g.fillStyle = linear(g, 0, m.y, 0, m.y + m.h, [[0, lighten(c.hue, 0.3)], [0.5, c.hue], [1, darken(c.hue, 0.4)]]);
  g.fillRect(m.x, m.y, m.w, m.h);
  g.fillStyle = css('#ffffff', 0.3);
  g.fillRect(m.x, m.y, m.w, m.h * 0.25);
  g.font = `900 ${Math.min(m.h * 0.42, (m.w / c.name.length) * 1.5)}px ${SANS}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 3 * s;
  g.strokeStyle = css('#1a0a2a');
  g.strokeText(c.name, c.cx, m.y + m.h / 2);
  g.fillStyle = linear(g, 0, m.y, 0, m.y + m.h, [[0, '#fff8a0'], [1, '#ff9a20']]);
  g.fillText(c.name, c.cx, m.y + m.h / 2);
}

function drawScreen(g, env, st, c) {
  const { s, t } = env;
  const r = c.scr;
  g.save();
  roundRect(g, r.x, r.y, r.w, r.h, 8 * s);
  g.clip();
  g.fillStyle = css('#020208');
  g.fillRect(r.x, r.y, r.w, r.h);
  g.imageSmoothingEnabled = false;
  if (c.game === 'invaders') {
    const u = r.w / 70;
    const off = Math.sin(t * 0.8) * 8 * u;
    const fr = Math.floor(t * 2) % 2;
    const descend = (t * 0.6) % 12;
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 6; col++) {
        const x = r.x + r.w / 2 - 3 * 10 * u + col * 10 * u + off;
        const y = r.y + 10 * u + row * 8 * u + descend * u * 0.5;
        g.drawImage(st.inv[row][fr], x, y, 11 * u * 0.8, 8 * u * 0.8);
      }
    }
    // player ship + shots
    const sx = r.x + r.w / 2 + Math.sin(t * 1.3) * r.w * 0.32;
    g.drawImage(st.ship, sx - 5.5 * u, r.y + r.h - 9 * u, 11 * u, 5 * u);
    for (let k = 0; k < 3; k++) {
      const ph = (t * 1.6 + k / 3) % 1;
      g.fillStyle = css('#ffffff');
      g.fillRect(r.x + r.w / 2 + Math.sin((t - ph * 0.6) * 1.3) * r.w * 0.32 - 0.5 * u, r.y + r.h - 10 * u - ph * r.h * 0.7, 1 * u, 3 * u);
    }
    // shields
    g.fillStyle = css('#40ff60');
    for (let k = 0; k < 3; k++) g.fillRect(r.x + r.w * (0.2 + k * 0.3) - 4 * u, r.y + r.h - 16 * u, 8 * u, 3 * u);
    g.fillStyle = css('#ffffff');
    g.font = `700 ${4 * u}px ${PIXEL}`;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillText('SCORE ' + String(Math.floor(t * 37) % 99999).padStart(5, '0'), r.x + 3 * u, r.y + 2 * u);
  } else {
    const mz = st.maze;
    g.drawImage(mz, r.x, r.y, r.w, r.h);
    // chomper running around a loop, chased by two ghosts
    const path = (p) => {
      p = ((p % 1) + 1) % 1;
      const L = 2 * (r.w * 0.8 + r.h * 0.76);
      let d = p * L;
      const x0 = r.x + r.w * 0.1, y0 = r.y + r.h * 0.12, w = r.w * 0.8, h = r.h * 0.76;
      if (d < w) return [x0 + d, y0, 0];
      d -= w;
      if (d < h) return [x0 + w, y0 + d, 1];
      d -= h;
      if (d < w) return [x0 + w - d, y0 + h, 2];
      d -= w;
      return [x0, y0 + h - d, 3];
    };
    const p = t * 0.06;
    const [px, py, dir] = path(p);
    const rr = r.w * 0.045;
    const mouth = 0.25 + 0.25 * Math.abs(Math.sin(t * 10));
    g.fillStyle = css('#ffe030');
    g.beginPath();
    g.moveTo(px, py);
    g.arc(px, py, rr, dir * Math.PI / 2 + mouth, dir * Math.PI / 2 - mouth + TAU);
    g.closePath();
    g.fill();
    for (const [lag, gc] of [[0.08, '#ff3040'], [0.14, '#40e0ff']]) {
      const [gx, gy] = path(p - lag);
      g.fillStyle = css(gc);
      g.beginPath();
      g.arc(gx, gy - rr * 0.1, rr, Math.PI, 0);
      g.lineTo(gx + rr, gy + rr * 0.9);
      for (let k = 0; k < 3; k++) {
        g.lineTo(gx + rr - (k + 0.5) * (rr * 2 / 3), gy + rr * (k % 2 ? 0.9 : 0.5) + Math.sin(t * 12) * rr * 0.1);
      }
      g.lineTo(gx - rr, gy + rr * 0.9);
      g.closePath();
      g.fill();
      g.fillStyle = css('#ffffff');
      g.beginPath();
      g.arc(gx - rr * 0.35, gy - rr * 0.2, rr * 0.28, 0, TAU);
      g.arc(gx + rr * 0.35, gy - rr * 0.2, rr * 0.28, 0, TAU);
      g.fill();
      g.fillStyle = css('#1a2aff');
      g.beginPath();
      g.arc(gx - rr * 0.28, gy - rr * 0.2, rr * 0.13, 0, TAU);
      g.arc(gx + rr * 0.42, gy - rr * 0.2, rr * 0.13, 0, TAU);
      g.fill();
    }
    if (Math.floor(t * 1.5) % 2) {
      g.fillStyle = css('#ffffff');
      g.font = `700 ${r.w * 0.07}px ${PIXEL}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('INSERT COIN', r.x + r.w / 2, r.y + r.h * 0.5);
    }
  }
  g.imageSmoothingEnabled = true;
  // CRT: scanlines, vignette, glass glare (pre-rendered)
  if (!c.crt) c.crt = crtSprite(env, st, r);
  g.drawImage(c.crt, r.x, r.y, r.w, r.h);
  g.restore();
  glow(g, r.x + r.w / 2, r.y + r.h / 2, r.w * 1.1, c.game === 'maze' ? '#3a60ff' : '#40ff90', 0.2 + 0.04 * Math.sin(t * 9));
}

function crtSprite(env, st, r) {
  const { dpr } = env;
  const c = makeCanvas(r.w * dpr, r.h * dpr);
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  g.fillStyle = g.createPattern(st.scan, 'repeat');
  g.fillRect(0, 0, r.w, r.h);
  g.fillStyle = radial(g, r.w / 2, r.h / 2, r.w * 0.3, r.w * 0.75, [[0, '#000000', 0], [1, '#000000', 0.55]]);
  g.fillRect(0, 0, r.w, r.h);
  g.fillStyle = linear(g, 0, 0, r.w * 0.6, r.h, [[0, '#ffffff', 0.14], [0.4, '#ffffff', 0.02], [1, '#ffffff', 0]]);
  g.fillRect(0, 0, r.w, r.h);
  return c;
}

/** Light spill that does not animate: baked after the night grade so it stays bright. */
function bakeLights(g, env, st) {
  const { s } = env;
  for (const c of st.cabs) {
    if (!c.scr) continue;
    if (env.night) drawMarquee(g, env, c);
    glowEllipse(g, c.cx, c.base + 30 * s, c.w * 0.9, 40 * s, c.game === 'maze' ? '#3070ff' : '#40ff90', 0.16);
    glow(g, c.marq.x + c.marq.w / 2, c.marq.y + c.marq.h / 2, c.marq.w * 0.9, c.hue, 0.2);
  }
  if (st.vm) {
    const V = st.vm;
    glowEllipse(g, V.cx, V.base + 24 * s, V.w * 0.8, 34 * s, '#a0e0ff', 0.14);
    if (env.night) {
      vendHeader(g, s, V.x0, V.w, V.cx, V.hy0);
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.fillStyle = css('#80b0d0', 0.22);
      g.fillRect(V.gx, V.gy, V.gw, V.gh);
      g.restore();
    }
  }
  if (st.jk) glowEllipse(g, st.jk.cx, st.jk.base + 20 * s, st.jk.w * 0.9, 34 * s, '#ff70c0', 0.18);
  if (st.poolLamp) glowEllipse(g, st.poolLamp.tx, st.poolLamp.ty, st.poolLamp.w * 0.8, 70 * s, '#f8ffd0', 0.14);
  // string-light wire, sockets and bulbs (their glow twinkles in drawTop)
  g.strokeStyle = css('#0a0a10');
  g.lineWidth = 1.4 * s;
  for (const w of st.wire) {
    g.beginPath();
    g.moveTo(w[0][0], w[0][1]);
    for (const p of w) g.lineTo(p[0], p[1]);
    g.stroke();
  }
  for (const b of st.bulbs) {
    g.fillStyle = css('#202024');
    g.fillRect(b.x - 1.5 * s, b.y - 7 * s, 3 * s, 4 * s);
    g.fillStyle = css(lighten(b.c, 0.4));
    g.beginPath();
    g.ellipse(b.x, b.y, 3.2 * s, 4.5 * s, 0, 0, TAU);
    g.fill();
  }
}

function drawPinball(g, env, st) {
  // front-facing pinball machine standing out from the wall: the near end
  // with the coin door faces us, the playfield slopes back to the backbox
  const { s, rng } = env;
  const p = st.pin;
  const w = p.w, x0 = p.cx - w / 2, x1 = p.cx + w / 2;
  const baseF = p.base, legH = 110 * s, bodyH = 62 * s;
  const bodyTop = baseF - legH - bodyH, bodyBot = baseF - legH;
  const kk = Math.min(0.55, (baseF - st.floorY + 6 * s) / (baseF - st.ey));
  const V = (x, y) => vp(env, st, x, y, kk);
  floorShadow(g, p.cx + 30 * s, baseF - 20 * s, w, 40 * s, 0.6);
  // back legs
  g.fillStyle = css('#8a8a98');
  for (const lx of [x0 + 8 * s, x1 - 8 * s]) {
    const a = V(lx, bodyBot), b = V(lx, baseF);
    g.fillRect(a[0] - 3 * s, a[1], 6 * s, b[1] - a[1]);
  }
  // right side panel of the cabinet with flame art
  const sA = [x1, bodyTop], sB = V(x1, bodyTop - 16 * s), sC = V(x1, bodyBot), sD = [x1, bodyBot];
  g.fillStyle = linear(g, x1, 0, sB[0], 0, [[0, '#4a0c5a'], [1, '#1e0428']]);
  g.beginPath();
  g.moveTo(...sA);
  g.lineTo(...sB);
  g.lineTo(...sC);
  g.lineTo(...sD);
  g.closePath();
  g.fill();
  g.save();
  g.clip();
  for (let i = 0; i < 7; i++) {
    const bx = x1 + (sB[0] - x1) * (i / 7);
    g.fillStyle = css(i % 2 ? '#ff6a20' : '#ffd040', 0.65);
    g.beginPath();
    g.moveTo(bx, bodyBot);
    g.quadraticCurveTo(bx + 10 * s, bodyBot - 40 * s, bx + 26 * s, bodyTop - 10 * s);
    g.quadraticCurveTo(bx + 18 * s, bodyBot - 20 * s, bx + 22 * s, bodyBot);
    g.fill();
  }
  g.restore();
  // playfield under glass (top surface, rising towards the back)
  const pf = [[x0, bodyTop], [x1, bodyTop], V(x1, bodyTop - 16 * s), V(x0, bodyTop - 16 * s)];
  g.fillStyle = linear(g, 0, pf[2][1], 0, bodyTop, [[0, '#0a1a5a'], [0.5, '#2a3ab8'], [1, '#3a1a8a']]);
  g.beginPath();
  pf.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
  g.closePath();
  g.fill();
  const at = (u, v) => {
    const ax = pf[0][0] + (pf[1][0] - pf[0][0]) * u, ay = pf[0][1];
    const bx = pf[3][0] + (pf[2][0] - pf[3][0]) * u, by = pf[3][1];
    return [ax + (bx - ax) * v, ay + (by - ay) * v];
  };
  // bumpers, lanes, flippers
  for (const [u, v, c] of [[0.3, 0.7, '#ff3a3a'], [0.6, 0.75, '#3a9aff'], [0.45, 0.85, '#ffd030']]) {
    const [bx, by] = at(u, v);
    const r = w * 0.09 * (1 - v * kk);
    g.fillStyle = css('#101010');
    g.beginPath();
    g.ellipse(bx, by + r * 0.3, r, r * 0.45, 0, 0, TAU);
    g.fill();
    g.fillStyle = radial(g, bx, by - r * 0.2, 0, r, [[0, lighten(c, 0.5)], [1, c]]);
    g.beginPath();
    g.ellipse(bx, by, r, r * 0.45, 0, 0, TAU);
    g.fill();
  }
  g.strokeStyle = css('#f0f0f0');
  g.lineWidth = 4 * s;
  g.lineCap = 'round';
  for (const sd of [-1, 1]) {
    const [fx, fy] = at(0.5 + sd * 0.22, 0.1);
    g.beginPath();
    g.moveTo(fx, fy);
    g.lineTo(fx - sd * w * 0.14, fy + 3 * s);
    g.stroke();
  }
  st.pinLights = [];
  for (let i = 0; i < 12; i++) {
    const u = rng.range(0.12, 0.88), v = rng.range(0.15, 0.95);
    const [lx, ly] = at(u, v);
    const c = rng.pick(['#ff4040', '#ffd040', '#40ff80', '#40c0ff', '#ff60e0']);
    g.fillStyle = css(darken(c, 0.4));
    g.beginPath();
    g.ellipse(lx, ly, 3 * s, 1.5 * s, 0, 0, TAU);
    g.fill();
    st.pinLights.push({ x: lx, y: ly, r: 2.5 * s, c });
  }
  g.fillStyle = css('#ffffff', 0.12);
  g.beginPath();
  g.moveTo(pf[0][0] + w * 0.1, pf[0][1]);
  g.lineTo(pf[0][0] + w * 0.3, pf[0][1]);
  g.lineTo(pf[3][0] + w * 0.5, pf[3][1]);
  g.lineTo(pf[3][0] + w * 0.35, pf[3][1]);
  g.fill();
  // chrome side rails
  g.strokeStyle = css('#d8d8e0');
  g.lineWidth = 3 * s;
  for (const q of [[pf[0], pf[3]], [pf[1], pf[2]]]) {
    g.beginPath();
    g.moveTo(...q[0]);
    g.lineTo(...q[1]);
    g.stroke();
  }
  // backbox at the far end
  const bb0 = pf[3], bb1 = pf[2];
  const bbw = bb1[0] - bb0[0], bbh = 190 * s * (1 - kk);
  g.fillStyle = css('#1a0628');
  g.fillRect(bb0[0] - 4 * s, bb0[1] - bbh, bbw + 8 * s, bbh + 6 * s);
  g.fillStyle = linear(g, 0, bb0[1] - bbh, 0, bb0[1], [[0, '#ff3a8a'], [0.55, '#8a3aff'], [1, '#2a8aff']]);
  g.fillRect(bb0[0] + 4 * s, bb0[1] - bbh + 6 * s, bbw - 8 * s, bbh * 0.62);
  // backglass art: a starburst and a planet
  const ax = bb0[0] + bbw / 2, ay = bb0[1] - bbh + 6 * s + bbh * 0.3;
  g.fillStyle = css('#fff0a0', 0.8);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    g.beginPath();
    g.moveTo(ax, ay);
    g.lineTo(ax + Math.cos(a) * bbw * 0.5, ay + Math.sin(a) * bbw * 0.5);
    g.lineTo(ax + Math.cos(a + 0.12) * bbw * 0.5, ay + Math.sin(a + 0.12) * bbw * 0.5);
    g.fill();
  }
  g.fillStyle = radial(g, ax - 4 * s, ay - 4 * s, 0, bbw * 0.22, [[0, '#ffe0a0'], [1, '#e86a20']]);
  g.beginPath();
  g.arc(ax, ay, bbw * 0.18, 0, TAU);
  g.fill();
  g.strokeStyle = css('#ffffff', 0.8);
  g.lineWidth = 2 * s;
  g.beginPath();
  g.ellipse(ax, ay, bbw * 0.32, bbw * 0.08, -0.3, 0, TAU);
  g.stroke();
  g.fillStyle = css('#ffffff');
  g.font = `900 ${Math.max(6, bbw * 0.13)}px ${SANS}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('ORBIT', ax, bb0[1] - bbh + 6 * s + bbh * 0.56);
  st.pinDisp = { x: bb0[0] + 6 * s, y: bb0[1] - bbh * 0.3, w: bbw - 12 * s, h: Math.min(18 * s, bbh * 0.18) };
  g.fillStyle = css('#100800');
  g.fillRect(st.pinDisp.x, st.pinDisp.y, st.pinDisp.w, st.pinDisp.h);
  // front panel (lockdown bar, coin door) + front legs
  g.fillStyle = linear(g, x0, 0, x1, 0, [[0, '#2a0838'], [0.5, '#5a1a6a'], [1, '#2a0838']]);
  g.fillRect(x0, bodyTop, w, bodyH);
  g.fillStyle = linear(g, 0, bodyTop - 3 * s, 0, bodyTop + 6 * s, [[0, '#ffffff'], [1, '#6a6a78']]);
  g.fillRect(x0 - 2 * s, bodyTop - 3 * s, w + 4 * s, 9 * s);
  g.fillStyle = css('#8a8a98');
  roundRect(g, p.cx - w * 0.25, bodyTop + 16 * s, w * 0.5, bodyH - 24 * s, 3 * s);
  g.fill();
  for (const sd of [-1, 1]) {
    g.fillStyle = css('#8a0a08');
    g.fillRect(p.cx + sd * w * 0.12 - 6 * s, bodyTop + 22 * s, 12 * s, 16 * s);
    st.pinLights.push({ x: p.cx + sd * w * 0.12, y: bodyTop + 30 * s, r: 3 * s, c: '#ff3020' });
  }
  for (const sd of [-1, 1]) {
    g.fillStyle = css('#e8e8f0');
    g.fillRect(sd < 0 ? x0 - 4 * s : x1 - 4 * s, bodyTop + 24 * s, 8 * s, 12 * s);
  }
  g.fillStyle = linear(g, 0, bodyBot, 0, baseF, [[0, '#c8c8d0'], [1, '#6a6a78']]);
  for (const lx of [x0 + 8 * s, x1 - 8 * s]) {
    g.fillRect(lx - 4 * s, bodyBot, 8 * s, legH);
    g.fillRect(lx - 7 * s, baseF - 5 * s, 14 * s, 5 * s);
  }
}

function drawJukebox(g, env, st) {
  const { s } = env;
  const J = st.juke;
  const w = J.w, h = J.h, cx = J.cx, base = J.base, y0 = base - h;
  const x0 = cx - w / 2, x1 = cx + w / 2;
  floorShadow(g, cx - 6 * s, base, w * 0.75, 16 * s, 0.6);
  box(g, env, st, x0, x1, y0 + w * 0.3, base, st.k * 0.6, { side: css('#24100a'), top: null });
  // body: wood with an arched top
  const arch = () => {
    g.beginPath();
    g.moveTo(x0, base);
    g.lineTo(x0, y0 + w * 0.5);
    g.arc(cx, y0 + w * 0.5, w / 2, Math.PI, 0);
    g.lineTo(x1, base);
    g.closePath();
  };
  arch();
  g.fillStyle = linear(g, x0, 0, x1, 0, [[0, '#3a1808'], [0.3, '#8a4a1c'], [0.7, '#6a3412'], [1, '#2a1004']]);
  g.fill();
  // coloured light tubes along the arch + side pilasters
  const tubeW = 16 * s;
  const ri = w / 2 - 12 * s;
  g.lineWidth = tubeW;
  g.lineCap = 'butt';
  const tg = linear(g, x0, 0, x1, 0, [[0, '#ff4030'], [0.25, '#ffc030'], [0.5, '#40e070'], [0.75, '#30a0ff'], [1, '#ff50c0']]);
  g.strokeStyle = tg;
  g.beginPath();
  g.moveTo(cx - ri, base - 90 * s);
  g.lineTo(cx - ri, y0 + w * 0.5);
  g.arc(cx, y0 + w * 0.5, ri, Math.PI, 0);
  g.lineTo(cx + ri, base - 90 * s);
  g.stroke();
  g.strokeStyle = css('#ffffff', 0.35);
  g.lineWidth = 3 * s;
  g.beginPath();
  g.moveTo(cx - ri - 4 * s, base - 90 * s);
  g.lineTo(cx - ri - 4 * s, y0 + w * 0.5);
  g.arc(cx, y0 + w * 0.5, ri + 4 * s, Math.PI, Math.PI * 1.5);
  g.stroke();
  const archPts = [];
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI + (i / 12) * Math.PI;
    archPts.push([cx + Math.cos(a) * ri, y0 + w * 0.5 + Math.sin(a) * ri]);
  }
  for (let i = 1; i <= 3; i++) {
    archPts.push([cx - ri, y0 + w * 0.5 + i * 50 * s]);
    archPts.push([cx + ri, y0 + w * 0.5 + i * 50 * s]);
  }
  // chrome crown
  g.fillStyle = linear(g, 0, y0, 0, y0 + 20 * s, [[0, '#ffffff'], [0.5, '#9aa0b0'], [1, '#4a4a58']]);
  g.beginPath();
  g.ellipse(cx, y0 + 12 * s, 30 * s, 10 * s, 0, 0, TAU);
  g.fill();
  // glass dome with the record mechanism
  const dr = ri - 16 * s, dcy = y0 + w * 0.5 + 10 * s;
  g.fillStyle = radial(g, cx, dcy - dr * 0.3, 0, dr * 1.2, [[0, '#ffe8c0'], [0.6, '#c8783a'], [1, '#4a1a08']]);
  g.beginPath();
  g.moveTo(cx - dr, dcy + 30 * s);
  g.lineTo(cx - dr, dcy);
  g.arc(cx, dcy, dr, Math.PI, 0);
  g.lineTo(cx + dr, dcy + 30 * s);
  g.closePath();
  g.fill();
  // record stack holders
  g.fillStyle = css('#2a2a30');
  g.fillRect(cx - dr * 0.8, dcy + 14 * s, dr * 1.6, 4 * s);
  // title strips
  const ty = dcy + 36 * s, tw = dr * 1.8, th = 46 * s;
  g.fillStyle = css('#c8c8d0');
  g.fillRect(cx - tw / 2 - 3 * s, ty - 3 * s, tw + 6 * s, th + 6 * s);
  g.fillStyle = css('#fffaf0');
  g.fillRect(cx - tw / 2, ty, tw, th);
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 4; c++) {
      const sx = cx - tw / 2 + 3 * s + c * (tw / 4), sy = ty + 3 * s + r * (th / 5);
      g.fillStyle = css(['#e83a3a', '#3a6ae8'][(r + c) % 2], 0.8);
      g.fillRect(sx, sy, tw / 4 - 6 * s, 1.2 * s);
      g.fillStyle = css('#333', 0.6);
      g.fillRect(sx + 2 * s, sy + 3 * s, tw / 4 - 12 * s, 1 * s);
    }
  }
  // selector buttons
  for (let c = 0; c < 10; c++) {
    g.fillStyle = css(c < 5 ? '#f0f0f0' : '#e8c040');
    roundRect(g, cx - tw / 2 + c * (tw / 10) + 2 * s, ty + th + 8 * s, tw / 10 - 4 * s, 8 * s, 2 * s);
    g.fill();
  }
  // speaker grille with chrome bars
  const gy0 = ty + th + 24 * s, gy1 = base - 30 * s;
  g.fillStyle = css('#1a0a04');
  roundRect(g, cx - dr, gy0, dr * 2, gy1 - gy0, 8 * s);
  g.fill();
  g.fillStyle = css('#7a3a1a', 0.6);
  for (let yy = gy0 + 4 * s; yy < gy1 - 2 * s; yy += 5 * s) g.fillRect(cx - dr + 4 * s, yy, dr * 2 - 8 * s, 2 * s);
  for (let i = 0; i < 5; i++) {
    const bx = cx - dr + ((i + 0.5) * 2 * dr) / 5;
    g.fillStyle = linear(g, bx - 3 * s, 0, bx + 3 * s, 0, [[0, '#6a6a78'], [0.5, '#ffffff'], [1, '#5a5a66']]);
    g.fillRect(bx - 2.5 * s, gy0, 5 * s, gy1 - gy0);
  }
  // base plinth
  g.fillStyle = linear(g, 0, base - 26 * s, 0, base, [[0, '#d0d0d8'], [0.4, '#6a6a78'], [1, '#2a2a30']]);
  g.fillRect(x0 - 4 * s, base - 26 * s, w + 8 * s, 26 * s);
  // side bubble tubes (animated bubbles in drawTop)
  const tubes = [];
  for (const sd of [-1, 1]) {
    const tx = cx + sd * (ri + 0.5 * s);
    tubes.push({ x: tx, y0: y0 + w * 0.5 + 4 * s, y1: base - 92 * s });
  }
  st.jk = { cx, w, h, base, y0, arch: archPts, tubes, rec: { x: cx, y: dcy + 4 * s, r: dr * 0.6 } };
}

function drawVending(g, env, st) {
  const { s, rng } = env;
  const V = st.vend;
  const w = V.w, h = V.h, cx = V.cx, base = V.base, y0 = base - h;
  const x0 = cx - w / 2, x1 = cx + w / 2;
  floorShadow(g, cx - 10 * s, base, w * 0.8, 18 * s, 0.6);
  const k = st.k * 1.2;
  box(g, env, st, x0, x1, y0, base, k, { side: css('#6a0a12'), top: null, bottom: css('#3a0408') });
  // body
  g.fillStyle = linear(g, x0, 0, x1, 0, [[0, '#8a0a18'], [0.4, '#d8202e'], [1, '#6a0812']]);
  roundRect(g, x0, y0, w, h, 6 * s);
  g.fill();
  // lit header
  const hy = y0 + 14 * s;
  vendHeader(g, s, x0, w, cx, hy);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  // glass window with rows of goodies
  const gx = x0 + 12 * s, gy = hy + 58 * s, gw = w * 0.66, gh = h * 0.6;
  g.fillStyle = linear(g, 0, gy, 0, gy + gh, [[0, '#2a3a4a'], [1, '#101820']]);
  g.fillRect(gx, gy, gw, gh);
  const rows = 6, cols = 5;
  for (let r = 0; r < rows; r++) {
    const ry = gy + (gh * (r + 1)) / rows - 6 * s;
    for (let c = 0; c < cols; c++) {
      const ix = gx + 6 * s + (c * (gw - 12 * s)) / cols, iw = (gw - 12 * s) / cols - 6 * s;
      const kind = (r + c * 3 + rng.int(0, 2)) % 4;
      const col = rng.pick(['#e83a3a', '#3a8ae8', '#f0c030', '#40b860', '#a050e0', '#ff8a30', '#f4f0e8']);
      const ih = (gh / rows) * 0.66;
      if (kind === 0) {
        // can
        g.fillStyle = linear(g, ix, 0, ix + iw * 0.6, 0, [[0, darken(col, 0.3)], [0.4, lighten(col, 0.4)], [1, darken(col, 0.4)]]);
        roundRect(g, ix + iw * 0.2, ry - ih, iw * 0.6, ih, 3 * s);
        g.fill();
        g.fillStyle = css('#ffffff', 0.6);
        g.fillRect(ix + iw * 0.25, ry - ih * 0.6, iw * 0.5, ih * 0.15);
      } else if (kind === 1) {
        // chip bag
        g.fillStyle = linear(g, ix, 0, ix + iw, 0, [[0, darken(col, 0.2)], [0.5, lighten(col, 0.3)], [1, darken(col, 0.3)]]);
        g.beginPath();
        g.moveTo(ix + 2 * s, ry);
        g.lineTo(ix, ry - ih);
        g.lineTo(ix + iw, ry - ih);
        g.lineTo(ix + iw - 2 * s, ry);
        g.fill();
        g.fillStyle = css('#ffe060');
        g.beginPath();
        g.arc(ix + iw / 2, ry - ih * 0.5, iw * 0.18, 0, TAU);
        g.fill();
      } else if (kind === 2) {
        // candy bar
        g.fillStyle = css(col);
        g.fillRect(ix, ry - ih * 0.5, iw, ih * 0.5);
        g.fillStyle = css('#ffffff', 0.8);
        g.fillRect(ix + iw * 0.2, ry - ih * 0.38, iw * 0.6, ih * 0.15);
      } else {
        // bottle
        g.fillStyle = linear(g, ix, 0, ix + iw, 0, [[0, darken(col, 0.3), 0.9], [0.4, lighten(col, 0.4), 0.9], [1, darken(col, 0.4), 0.9]]);
        g.beginPath();
        g.moveTo(ix + iw * 0.3, ry);
        g.lineTo(ix + iw * 0.3, ry - ih * 0.6);
        g.lineTo(ix + iw * 0.42, ry - ih);
        g.lineTo(ix + iw * 0.58, ry - ih);
        g.lineTo(ix + iw * 0.7, ry - ih * 0.6);
        g.lineTo(ix + iw * 0.7, ry);
        g.fill();
      }
      // spiral coil
      g.strokeStyle = css('#c8c8d0', 0.6);
      g.lineWidth = 1 * s;
      g.beginPath();
      for (let q = 0; q < 6; q++) g.ellipse(ix + iw * (q / 5), ry + 1 * s, 2 * s, 3 * s, 0, 0, TAU);
      g.stroke();
      // price tag
      g.fillStyle = css('#f0f0e0');
      g.fillRect(ix + iw * 0.2, ry + 1 * s, iw * 0.6, 4 * s);
    }
    g.fillStyle = css('#8a8a98');
    g.fillRect(gx, ry + 1 * s, gw, 2 * s);
  }
  // light inside + glass reflections
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = linear(g, gx, 0, gx + gw, 0, [[0, '#a0d8ff', 0.18], [0.5, '#a0d8ff', 0.05], [1, '#a0d8ff', 0.15]]);
  g.fillRect(gx, gy, gw, gh);
  g.restore();
  g.fillStyle = css('#ffffff', 0.1);
  g.beginPath();
  g.moveTo(gx + gw * 0.1, gy);
  g.lineTo(gx + gw * 0.35, gy);
  g.lineTo(gx + gw * 0.05, gy + gh);
  g.lineTo(gx, gy + gh);
  g.lineTo(gx, gy + gh * 0.4);
  g.fill();
  g.strokeStyle = css('#3a3a44');
  g.lineWidth = 4 * s;
  g.strokeRect(gx, gy, gw, gh);
  // keypad column
  const kx = gx + gw + 10 * s, kw = x1 - 12 * s - kx;
  g.fillStyle = css('#1a1a20');
  roundRect(g, kx, gy, kw, gh, 4 * s);
  g.fill();
  g.fillStyle = css('#102a10');
  g.fillRect(kx + 6 * s, gy + 10 * s, kw - 12 * s, 20 * s);
  g.fillStyle = css('#60ff60');
  g.font = `700 ${11 * s}px ${PIXEL}`;
  g.fillText('$1.25', kx + kw / 2, gy + 21 * s);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 3; c++) {
      g.fillStyle = linear(g, 0, gy + 44 * s + r * 22 * s, 0, gy + 60 * s + r * 22 * s, [[0, '#e0e0e8'], [1, '#8a8a98']]);
      roundRect(g, kx + 6 * s + c * ((kw - 12 * s) / 3), gy + 44 * s + r * 22 * s, (kw - 12 * s) / 3 - 4 * s, 16 * s, 3 * s);
      g.fill();
    }
  }
  g.fillStyle = css('#c8c8d0');
  g.fillRect(kx + kw / 2 - 10 * s, gy + 150 * s, 20 * s, 30 * s);
  g.fillStyle = css('#101010');
  g.fillRect(kx + kw / 2 - 1.5 * s, gy + 156 * s, 3 * s, 18 * s);
  // pickup flap
  const fy = gy + gh + 22 * s;
  g.fillStyle = css('#1a1a20');
  roundRect(g, gx, fy, gw, 50 * s, 4 * s);
  g.fill();
  g.fillStyle = linear(g, 0, fy + 4 * s, 0, fy + 46 * s, [[0, '#4a4a58'], [1, '#22222a']]);
  roundRect(g, gx + 6 * s, fy + 6 * s, gw - 12 * s, 38 * s, 3 * s);
  g.fill();
  g.fillStyle = css('#ffffff', 0.85);
  g.font = `700 ${10 * s}px ${SANS}`;
  g.fillText('PUSH', gx + gw / 2, fy + 25 * s);
  // body highlight
  g.fillStyle = css('#ffffff', 0.12);
  g.fillRect(x0 + 4 * s, y0, 4 * s, h);
  st.vm = { cx, w, base, gx, gy, gw, gh, hx: cx, hy: hy + 23 * s, x0, hy0: hy };
}

function drawBeanbag(g, env, st) {
  const { s } = env;
  const { x, y, r } = st.bean;
  floorShadow(g, x + 10 * s, y + 4 * s, r * 1.3, r * 0.3, 0.7);
  // squashed teardrop sack with a seated dent and seams
  g.fillStyle = radial(g, x - r * 0.35, y - r * 0.7, 0, r * 1.5, [[0, '#c070ff'], [0.45, '#7a2ab8'], [1, '#2a0a48']]);
  g.beginPath();
  g.moveTo(x - r * 1.15, y);
  g.bezierCurveTo(x - r * 1.3, y - r * 0.7, x - r * 0.6, y - r * 1.25, x - r * 0.1, y - r * 1.1);
  g.bezierCurveTo(x + r * 0.5, y - r * 1.0, x + r * 1.3, y - r * 0.6, x + r * 1.15, y);
  g.quadraticCurveTo(x, y + r * 0.18, x - r * 1.15, y);
  g.fill();
  g.fillStyle = radial(g, x + r * 0.15, y - r * 0.45, 0, r * 0.6, [[0, '#1a0430', 0.55], [1, '#1a0430', 0]]);
  g.beginPath();
  g.ellipse(x + r * 0.15, y - r * 0.45, r * 0.6, r * 0.3, 0, 0, TAU);
  g.fill();
  g.strokeStyle = css('#2a0a48', 0.6);
  g.lineWidth = 1.5 * s;
  for (const [a, b] of [[-0.6, 0.1], [0.5, 0.2]]) {
    g.beginPath();
    g.moveTo(x + a * r, y - r * 1.0);
    g.quadraticCurveTo(x + (a + b) * r * 0.8, y - r * 0.5, x + (a + b * 2) * r, y - r * 0.02);
    g.stroke();
  }
  g.fillStyle = css('#ffffff', 0.18);
  g.beginPath();
  g.ellipse(x - r * 0.55, y - r * 0.75, r * 0.22, r * 0.1, -0.6, 0, TAU);
  g.fill();
  // a game controller left on it
  const cx = x + r * 0.3, cy = y - r * 0.52;
  g.save();
  g.translate(cx, cy);
  g.rotate(0.25);
  g.fillStyle = css('#1a1a20');
  roundRect(g, -20 * s, -8 * s, 40 * s, 16 * s, 8 * s);
  g.fill();
  g.beginPath();
  g.ellipse(-14 * s, 6 * s, 7 * s, 9 * s, 0.3, 0, TAU);
  g.ellipse(14 * s, 6 * s, 7 * s, 9 * s, -0.3, 0, TAU);
  g.fill();
  g.fillStyle = css('#6a6a78');
  g.fillRect(-15 * s, -2 * s, 8 * s, 2.5 * s);
  g.fillRect(-12.2 * s, -5 * s, 2.5 * s, 8 * s);
  for (const [bx, by, c] of [[11, -4, '#40e070'], [15, 0, '#e84040'], [7, 0, '#4080ff'], [11, 3, '#ffd030']]) {
    g.fillStyle = css(c);
    g.beginPath();
    g.arc(bx * s, by * s, 1.8 * s, 0, TAU);
    g.fill();
  }
  g.restore();
}

function vendHeader(g, s, x0, w, cx, hy) {
  g.fillStyle = linear(g, 0, hy, 0, hy + 46 * s, [[0, '#ffffff'], [1, '#ffd8d0']]);
  roundRect(g, x0 + 12 * s, hy, w - 24 * s, 46 * s, 6 * s);
  g.fill();
  g.fillStyle = css('#c8101e');
  g.font = `900 ${24 * s}px ${SANS}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('SNACKS', cx, hy + 18 * s);
  g.font = `700 ${11 * s}px ${SANS}`;
  g.fillStyle = css('#3a3a48');
  g.fillText('& SODA • ICE COLD', cx, hy + 37 * s);
}

function drawFoosball(g, env, st) {
  const { s, rng, W } = env;
  const F = st.foos;
  const w = F.w, cx = F.cx, top = F.top;
  const x0 = cx - w / 2, x1 = cx + w / 2;
  const depth = 70 * s; // apparent depth of the playfield (seen from above)
  const bodyH = 80 * s;
  const legH = 120 * s;
  const yFieldFar = top, yFieldNear = top + depth;
  const shrink = 0.9; // far edge is narrower (perspective)
  const fx0 = cx - (w * shrink) / 2, fx1 = cx + (w * shrink) / 2;
  floorShadow(g, cx, yFieldNear + bodyH + legH, w * 0.65, 22 * s, 0.6);
  // legs
  for (const lx of [x0 + 20 * s, x1 - 20 * s]) {
    g.fillStyle = linear(g, lx - 12 * s, 0, lx + 12 * s, 0, [[0, '#2a1a0c'], [0.5, '#6a4020'], [1, '#1a0c04']]);
    g.fillRect(lx - 11 * s, yFieldNear + bodyH - 4 * s, 22 * s, legH + 4 * s);
    g.fillStyle = css('#101010');
    g.fillRect(lx - 14 * s, yFieldNear + bodyH + legH - 8 * s, 28 * s, 8 * s);
  }
  // playfield (top surface)
  g.fillStyle = linear(g, 0, yFieldFar, 0, yFieldNear, [[0, '#1a6a32'], [1, '#2a9a4a']]);
  g.beginPath();
  g.moveTo(fx0, yFieldFar);
  g.lineTo(fx1, yFieldFar);
  g.lineTo(x1 - 10 * s, yFieldNear);
  g.lineTo(x0 + 10 * s, yFieldNear);
  g.closePath();
  g.fill();
  g.strokeStyle = css('#ffffff', 0.7);
  g.lineWidth = 1.5 * s;
  g.beginPath();
  g.moveTo(cx, yFieldFar);
  g.lineTo(cx, yFieldNear);
  g.stroke();
  g.beginPath();
  g.ellipse(cx, (yFieldFar + yFieldNear) / 2, 24 * s, depth * 0.3, 0, 0, TAU);
  g.stroke();
  // ball
  g.fillStyle = radial(g, cx + 30 * s, (yFieldFar + yFieldNear) / 2 + 6 * s, 0, 5 * s, [[0, '#ffffff'], [1, '#c8c8c8']]);
  g.beginPath();
  g.arc(cx + 32 * s, (yFieldFar + yFieldNear) / 2 + 8 * s, 4.5 * s, 0, TAU);
  g.fill();
  // far wall of the box
  g.fillStyle = linear(g, 0, yFieldFar - 22 * s, 0, yFieldFar, [[0, '#8a5a30'], [1, '#4a2a14']]);
  g.fillRect(fx0 - 8 * s, yFieldFar - 22 * s, fx1 - fx0 + 16 * s, 22 * s);
  // rods with players (8 rods across the depth)
  const nr = 8;
  for (let i = 0; i < nr; i++) {
    const u = (i + 0.5) / nr;
    const rxF = fx0 + (fx1 - fx0) * u, rxN = x0 + 10 * s + (w - 20 * s) * u;
    const team = [0, 0, 1, 0, 1, 0, 1, 1][i];
    const col = team ? '#2a5ae8' : '#e8302a';
    // rod
    g.strokeStyle = linear(g, rxF, yFieldFar - 18 * s, rxN, yFieldNear + 40 * s, [[0, '#8a8a98'], [1, '#e0e0e8']]);
    g.lineWidth = 3 * s;
    g.beginPath();
    g.moveTo(rxF, yFieldFar - 14 * s);
    g.lineTo(rxN + (rxN - rxF) * 0.5, yFieldNear + 34 * s);
    g.stroke();
    // players
    const np = [1, 2, 3, 5, 5, 3, 2, 1][i];
    for (let p = 0; p < np; p++) {
      const v = (p + 0.5) / np;
      const px = rxF + (rxN - rxF) * v, py = yFieldFar + depth * v - 4 * s;
      g.fillStyle = css(darken(col, 0.4));
      g.fillRect(px - 2 * s, py, 4 * s, 10 * s);
      g.fillStyle = linear(g, px - 4 * s, 0, px + 4 * s, 0, [[0, lighten(col, 0.3)], [1, darken(col, 0.3)]]);
      roundRect(g, px - 4 * s, py - 10 * s, 8 * s, 12 * s, 3 * s);
      g.fill();
      g.fillStyle = css('#f0c8a0');
      g.beginPath();
      g.arc(px, py - 13 * s, 3.5 * s, 0, TAU);
      g.fill();
    }
  }
  // near body panel (front of the table)
  g.fillStyle = linear(g, 0, yFieldNear, 0, yFieldNear + bodyH, [[0, '#a8703c'], [0.15, '#7a4a24'], [1, '#3a200c']]);
  g.fillRect(x0 - 8 * s, yFieldNear, w + 16 * s, bodyH);
  g.fillStyle = css('#e8c070', 0.6);
  g.fillRect(x0 - 8 * s, yFieldNear, w + 16 * s, 3 * s);
  // goals + score counters
  for (const sd of [-1, 1]) {
    const gx = cx + sd * (w / 2 + 2 * s);
    g.fillStyle = css('#101010');
    g.fillRect(gx - 8 * s, yFieldNear + 20 * s, 16 * s, 30 * s);
    for (let b = 0; b < 5; b++) {
      g.fillStyle = css(b < (sd < 0 ? 3 : 2) ? '#f0f0f0' : '#5a5a5a');
      g.beginPath();
      g.arc(cx + sd * w * 0.3 + b * 9 * s - 18 * s, yFieldNear + 14 * s, 3 * s, 0, TAU);
      g.fill();
    }
  }
  // rod handles sticking out towards us
  for (let i = 0; i < nr; i++) {
    const u = (i + 0.5) / nr;
    const rxF = fx0 + (fx1 - fx0) * u, rxN = x0 + 10 * s + (w - 20 * s) * u;
    const hx = rxN + (rxN - rxF) * 0.5, hy = yFieldNear + 34 * s;
    const ex = hx + (rxN - rxF) * 0.35, ey = hy + 26 * s;
    g.strokeStyle = css('#d0d0d8');
    g.lineWidth = 3 * s;
    g.beginPath();
    g.moveTo(rxN + (rxN - rxF) * 0.1, yFieldNear + 10 * s);
    g.lineTo(hx, hy);
    g.stroke();
    g.strokeStyle = css('#1a1a1a');
    g.lineWidth = 7 * s;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(hx, hy);
    g.lineTo(ex, ey);
    g.stroke();
  }
  // brand plate
  g.fillStyle = css('#e8c070');
  roundRect(g, cx - 40 * s, yFieldNear + bodyH * 0.55, 80 * s, 18 * s, 3 * s);
  g.fill();
  g.fillStyle = css('#3a200c');
  g.font = `900 ${10 * s}px ${SANS}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('KICK-OFF', cx, yFieldNear + bodyH * 0.55 + 9 * s);
  void rng;
  void W;
}

function drawPoolTable(g, env, st) {
  const { s, H, rng } = env;
  const T = st.pool;
  const x1 = T.x1, top = T.top;
  // table corner: felt plane seen from above, extending off-screen to the left and bottom
  const railW = 34 * s;
  // far rail runs to the left, near-right rail comes towards us
  const farY = top, rightXFar = x1, rightXNear = x1 + 70 * s;
  // felt
  g.fillStyle = linear(g, 0, farY, 0, H, [[0, '#0e5a3a'], [1, '#1a7a4a']]);
  g.beginPath();
  g.moveTo(-10 * s, farY + railW);
  g.lineTo(rightXFar - railW, farY + railW);
  g.lineTo(rightXNear - railW, H + 10 * s);
  g.lineTo(-10 * s, H + 10 * s);
  g.closePath();
  g.fill();
  // felt nap texture
  for (let i = 0; i < 400; i++) {
    g.fillStyle = css(rng() < 0.5 ? '#000000' : '#40a070', 0.06);
    g.fillRect(rng() * rightXFar, farY + railW + rng() * (H - farY), 3 * s, 1 * s);
  }
  // lamp light pool on the felt
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = radial(g, rightXFar * 0.45, farY + 80 * s, 0, 260 * s, [[0, '#d8ffb0', 0.25], [1, '#d8ffb0', 0]]);
  g.fillRect(-10 * s, farY, rightXNear + 10 * s, H - farY);
  g.restore();
  // balls
  const balls = [['#f4f0e8', 0], ['#e8c020', 1], ['#2a3ac8', 2], ['#c82020', 3], ['#6a2a8a', 12], ['#e86a20', 13], ['#1a1a1a', 8]];
  balls.forEach(([c, n], i) => {
    const bx = rightXFar * (0.1 + 0.12 * i) + rng.range(-10, 10) * s, by = farY + railW + rng.range(20, 100) * s;
    const r = 11 * s * (1 + (by - farY) / (H - farY) * 0.4);
    g.fillStyle = css('#000000', 0.35);
    g.beginPath();
    g.ellipse(bx + r * 0.3, by + r * 0.85, r, r * 0.35, 0, 0, TAU);
    g.fill();
    g.fillStyle = radial(g, bx - r * 0.35, by - r * 0.4, 0, r * 1.4, [[0, lighten(c, 0.6)], [0.4, c], [1, darken(c, 0.6)]]);
    g.beginPath();
    g.arc(bx, by, r, 0, TAU);
    g.fill();
    if (n > 8) {
      g.save();
      g.clip();
      g.fillStyle = css('#f4f0e8');
      g.fillRect(bx - r, by - r, r * 2, r * 0.55);
      g.fillRect(bx - r, by + r * 0.45, r * 2, r * 0.55);
      g.restore();
    }
    if (n) {
      g.fillStyle = css('#ffffff');
      g.beginPath();
      g.arc(bx, by, r * 0.38, 0, TAU);
      g.fill();
      g.fillStyle = css('#111');
      g.font = `700 ${r * 0.5}px ${SANS}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(n), bx, by + 0.5 * s);
    }
    g.fillStyle = css('#ffffff', 0.7);
    g.beginPath();
    g.arc(bx - r * 0.4, by - r * 0.45, r * 0.18, 0, TAU);
    g.fill();
  });
  // rails (wood + cushion)
  const wood = (pts, c0, c1) => {
    g.fillStyle = linear(g, pts[0][0], pts[0][1], pts[2][0], pts[2][1], [[0, c0], [1, c1]]);
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
    g.closePath();
    g.fill();
  };
  wood([[-10 * s, farY], [rightXFar, farY], [rightXFar - railW, farY + railW], [-10 * s, farY + railW]], '#8a4a1c', '#4a2008');
  wood([[rightXFar, farY], [rightXNear, H + 10 * s], [rightXNear - railW, H + 10 * s], [rightXFar - railW, farY + railW]], '#a85a24', '#3a1806');
  g.fillStyle = css('#0a4a2a');
  g.beginPath();
  g.moveTo(-10 * s, farY + railW);
  g.lineTo(rightXFar - railW, farY + railW);
  g.lineTo(rightXFar - railW - 6 * s, farY + railW + 8 * s);
  g.lineTo(-10 * s, farY + railW + 8 * s);
  g.fill();
  // diamond sights
  g.fillStyle = css('#f0e8d0');
  for (let k = 1; k < 5; k++) {
    const x = (rightXFar * k) / 5;
    g.beginPath();
    g.ellipse(x, farY + railW * 0.45, 4 * s, 2 * s, 0, 0, TAU);
    g.fill();
  }
  // corner pocket
  g.fillStyle = radial(g, rightXFar - railW * 0.5, farY + railW * 0.5, 0, railW, [[0, '#000000'], [0.8, '#1a1a1a'], [1, '#5a3a20']]);
  g.beginPath();
  g.ellipse(rightXFar - railW * 0.6, farY + railW * 0.6, railW * 0.55, railW * 0.45, 0, 0, TAU);
  g.fill();
  // apron (side of the table) below the right rail
  g.fillStyle = linear(g, rightXNear - 10 * s, 0, rightXNear + 40 * s, 0, [[0, '#5a2a0c'], [1, '#2a1004']]);
  g.beginPath();
  g.moveTo(rightXFar, farY);
  g.lineTo(rightXFar + 24 * s, farY + 50 * s);
  g.lineTo(rightXNear + 30 * s, H + 10 * s);
  g.lineTo(rightXNear, H + 10 * s);
  g.closePath();
  g.fill();
  // cue lying on the table + chalk
  g.save();
  g.translate(rightXFar * 0.2, farY + railW + 60 * s);
  g.rotate(-0.12);
  g.fillStyle = linear(g, 0, 0, 420 * s, 0, [[0, '#2a1004'], [0.35, '#6a3a14'], [0.4, '#f0e0c0'], [0.98, '#e8d8b8'], [1, '#3a7ab8']]);
  g.beginPath();
  g.moveTo(0, -5 * s);
  g.lineTo(420 * s, -2 * s);
  g.lineTo(420 * s, 2 * s);
  g.lineTo(0, 5 * s);
  g.fill();
  g.restore();
  g.fillStyle = linear(g, 0, farY - 12 * s, 0, farY, [[0, '#6a9ad8'], [1, '#2a5a9a']]);
  g.fillRect(rightXFar - 80 * s, farY + 4 * s, 14 * s, 12 * s);
  const lx = rightXFar * 0.45;
  st.poolLamp = { tx: lx, ty: farY + 90 * s, w: rightXFar };
}
