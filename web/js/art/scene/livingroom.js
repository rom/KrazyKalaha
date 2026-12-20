// Living room: a cosy family living room in the late afternoon.
// back = garden / houses seen through the window, the brick firebox with the
//        back logs and the inside of the grandfather clock's trunk;
// mid  = drifting clouds, falling leaves and birds outside, the fire and its
//        sparks, the clock pendulum;
// front = the room with holes for the window glass, the fire opening and the
//        clock door: striped wallpaper, wainscot, oak floor with a Persian
//        rug, tied-back curtains with a swag valance, a bookshelf full of
//        individually drawn books, wingback armchair, floor lamp, fireplace
//        with mantel clutter and a landscape painting, grandfather clock,
//        chesterfield arm and a fiddle-leaf fig in the foreground;
// top  = sun patch and shaft with dust motes, fire light, the sleeping cat
//        (breathing, ear twitch, tail flick), candle flames, lamp glow, hands.

import {
  css, mix, lighten, darken, linear, radial, glow, glowEllipse, lightCone, roundRect, makeCanvas, makeSprite,
  drawSprite, drawCloud, drawFoliage, drawBird,
} from './kit.js';

const TAU = Math.PI * 2;
const BOOK_COLS = ['#7a2a2a', '#2a4a6a', '#3a5a3a', '#c89a48', '#5a3a6a', '#a8552e', '#e0d2b0', '#2a2a2a', '#6a8a9a',
  '#b84a4a', '#4a6a5a', '#d8a838', '#1e3048', '#8a6a4a', '#9a2e3e', '#4e5e2e'];
const SERIF = 'Georgia, "Times New Roman", serif';

export default {
  id: 'livingroom',
  name: { en: 'Living Room', sv: 'Vardagsrummet' },
  mood: 'day',
  vignette: 0.55,

  setup(env) {
    const { W, H, s, cx, rng } = env;
    const portrait = H > W;
    const wallTop = H * (portrait ? 0.055 : 0.065);
    const floorY = H * (portrait ? 0.6 : 0.68);
    const ey = H * (portrait ? 0.43 : 0.45);
    const st = { portrait, wallTop, floorY, ey, P: { cx, ey, f: (floorY - ey) * 10 } };
    st.rail = floorY - 150 * s;

    const win = { w: Math.min(400 * s, W * 0.34) };
    win.cx = cx - Math.min(440 * s, W * 0.3);
    win.x = win.cx - win.w / 2;
    win.y = wallTop + 66 * s;
    win.y1 = st.rail - 8 * s;
    win.h = win.y1 - win.y;
    st.win = win;

    const fp = { w: Math.min(380 * s, W * 0.37) };
    fp.cx = cx + Math.min(480 * s, W * 0.33);
    fp.x0 = fp.cx - fp.w / 2;
    fp.x1 = fp.cx + fp.w / 2;
    fp.top = floorY - 250 * s;
    const fb = { w: fp.w * 0.5, h: 148 * s };
    fb.x = fp.cx - fb.w / 2;
    fb.y1 = floorY - 4 * s;
    fb.y0 = fb.y1 - fb.h;
    fp.fb = fb;
    fp.pw = Math.min(fp.w * 0.78, 300 * s);
    const pBottom = fp.top - 46 * s;
    fp.ph = Math.min(fp.pw * 0.66, pBottom - wallTop - 34 * s);
    fp.px = fp.cx - fp.pw / 2;
    fp.py = pBottom - fp.ph;
    st.fp = fp;

    st.gc = { w: 104 * s, x0: fp.x1 + 64 * s, top: floorY - 612 * s, bot: floorY + 6 * s };
    st.gc.cx = st.gc.x0 + st.gc.w / 2;
    st.bs = { x1: win.x - 95 * s, w: 340 * s, top: wallTop + 26 * s, bot: floorY + 4 * s };
    st.bs.x0 = st.bs.x1 - st.bs.w;
    st.lamp = { x: win.x - 18 * s, base: floorY + 44 * s, shadeY: floorY - 410 * s, sw: 112 * s, sh: 78 * s };
    st.ac = { w: 270 * s, base: floorY + 88 * s };
    st.ac.cx = st.lamp.x - 34 * s - st.ac.w / 2;
    st.cat = { x: fp.cx - fp.w * 0.3, y: floorY + 74 * s, r: 64 * s, ear: 0, tail: 0, nextEar: 3, nextTail: 6 };
    st.plant = !portrait && W / s > 1300 ? { x: W - 62 * s, y: floorY + 210 * s } : null;

    // fire
    st.flames = [];
    const nf = 7 + env.quality * 2;
    for (let i = 0; i < nf; i++) {
      const u = (i + 0.5) / nf - 0.5;
      st.flames.push({ dx: u * 0.62 + rng.range(-0.03, 0.03), w: rng.range(0.14, 0.24), h: (0.85 - Math.abs(u) * 0.9) * rng.range(0.75, 1.05), sp: rng.range(2.2, 3.6), ph: rng() * TAU });
    }
    st.sparks = [];
    st.fl = 1;
    // outside: clouds, leaves, birds
    st.clouds = [];
    const ncl = 4;
    for (let i = 0; i < ncl; i++) {
      const cw = win.w * rng.range(0.45, 0.8), ch = cw * rng.range(0.3, 0.4);
      const col = env.night
        ? { light: '#5a6a90', mid: '#3a4870', shade: '#28324e', highlight: '#8a9ac0', alpha: 0.75 }
        : { light: '#fff8ec', mid: '#f4e2cc', shade: '#d4b4a8', highlight: '#fff4d0', lightDir: -1 };
      const sp = makeSprite(cw * 1.3, ch * 1.6, cw * 0.65, ch * 1.4, env.dpr, (gg) => drawCloud(gg, 0, 0, cw, ch, rng, col));
      st.clouds.push({ sp, x: win.x + rng() * win.w, y: win.y + win.h * rng.range(0.12, 0.42), v: rng.range(4, 9) * s, cw });
    }
    st.leaves = [];
    st.birds = [];
    st.birdT = rng.range(3, 10);
    st.motes = [];
    for (let i = 0; i < Math.round(70 * env.pm); i++) st.motes.push({ u: rng(), v: rng(), ph: rng() * TAU, r: rng.range(0.8, 2) * s });
    st.candles = [];
    st.rng = rng;

    // logs in front of the fire (drawn in the front layer) are made in bakeFront;
    // a few glowing ember spots on them are animated in drawTop
    st.embers = [];
    for (let i = 0; i < 9; i++) st.embers.push({ x: fb.x + fb.w * rng.range(0.25, 0.75), y: fb.y1 - fb.h * rng.range(0.08, 0.2), r: rng.range(3, 7) * s, ph: rng() * TAU });
    return st;
  },

  // ---------------------------------------------------------------- back
  bake(g, env, st) {
    drawOutside(g, env, st);
    drawFirebox(g, env, st);
    drawClockInterior(g, env, st);
    env.grade(g);
    if (env.night) drawOutsideLights(g, env, st);
  },

  // ---------------------------------------------------------------- front
  bakeFront(g, env, st) {
    const { W, s } = env;
    drawCeiling(g, env, st);
    drawWallpaper(g, env, st);
    drawWainscot(g, env, st);
    drawFloor(g, env, st);
    drawRug(g, env, st);
    drawWallPictures(g, env, st);
    drawWindow(g, env, st);
    if (st.bs.x1 > 0) drawBookshelf(g, env, st);
    drawFireplace(g, env, st);
    if (st.gc.x0 < W) drawGrandfatherClock(g, env, st);
    drawCurtains(g, env, st);
    if (st.ac.cx + st.ac.w / 2 > 0) drawArmchair(g, env, st);
    if (st.lamp.x > -60 * s) drawFloorLamp(g, env, st);
    drawCatBed(g, env, st);
    if (st.plant) drawFig(g, env, st);
    // late-afternoon light: warm from the window side, dimmer to the right
    // (clipped so the see-through holes stay transparent)
    g.save();
    g.beginPath();
    g.rect(0, 0, W, env.H);
    holePaths(g, env, st);
    g.clip('evenodd');
    g.globalCompositeOperation = 'soft-light';
    g.fillStyle = linear(g, 0, 0, W, 0, [[0, '#ffd8a0', 0.5], [0.45, '#ffe0b0', 0.15], [1, '#402030', 0.35]]);
    g.fillRect(0, 0, W, env.H);
    g.restore();
    env.grade(g);
    // static light from the lamp and the fire (after the grade so it stays warm at night)
    g.save();
    g.beginPath();
    g.rect(0, 0, W, env.H);
    holePaths(g, env, st);
    g.clip('evenodd');
    bakeLights(g, env, st);
    g.restore();
  },

  update(dt, env, st) {
    const { s, t } = env;
    const rng = st.rng;
    const { win, fp } = st;
    st.fl = 0.85 + 0.09 * Math.sin(t * 7.3) * Math.sin(t * 2.9 + 1) + 0.06 * Math.sin(t * 13.1);
    for (const c of st.clouds) {
      c.x += c.v * dt;
      if (c.x - c.cw * 0.7 > win.x + win.w) c.x = win.x - c.cw * 0.7;
    }
    // falling leaves outside
    if (!env.reduced && st.leaves.length < 6 * env.pm + 1 && rng() < dt * 0.6) {
      st.leaves.push({ x: win.x + win.w * rng.range(0.4, 1.05), y: win.y + win.h * 0.12, vx: rng.range(-14, -4) * s, vy: rng.range(16, 28) * s, ph: rng() * TAU, r: rng.range(3, 5) * s, c: rng.pick(['#d8782a', '#e8a838', '#b8481e', '#c8902a']) });
    }
    for (let i = st.leaves.length - 1; i >= 0; i--) {
      const l = st.leaves[i];
      l.ph += dt * 3;
      l.x += (l.vx + Math.sin(l.ph) * 18 * s) * dt;
      l.y += l.vy * dt;
      if (l.y > win.y1) st.leaves.splice(i, 1);
    }
    st.birdT -= dt;
    if (st.birdT < 0) {
      st.birdT = rng.range(7, 16);
      const dir = rng.sign();
      const n = rng.int(1, 3);
      for (let k = 0; k < n; k++) {
        st.birds.push({ x: dir > 0 ? win.x - 20 * s - k * 18 * s : win.x + win.w + 20 * s + k * 18 * s, y: win.y + win.h * rng.range(0.1, 0.35) + k * 6 * s, v: dir * rng.range(40, 60) * s, ph: rng() * TAU, size: rng.range(9, 13) * s });
      }
    }
    for (let i = st.birds.length - 1; i >= 0; i--) {
      const b = st.birds[i];
      b.x += b.v * dt;
      b.ph += dt * 11;
      b.y += Math.sin(b.ph * 0.2) * 4 * s * dt;
      if (b.x < win.x - 60 * s || b.x > win.x + win.w + 60 * s) st.birds.splice(i, 1);
    }
    // sparks
    const fb = fp.fb;
    if (st.sparks.length < 24 * env.pm + 2 && rng() < dt * 9) {
      st.sparks.push({ x: fb.x + fb.w * rng.range(0.3, 0.7), y: fb.y1 - fb.h * 0.25, vx: rng.range(-10, 10) * s, vy: -rng.range(40, 90) * s, life: 0, max: rng.range(0.6, 1.6), ph: rng() * TAU });
    }
    for (let i = st.sparks.length - 1; i >= 0; i--) {
      const p = st.sparks[i];
      p.life += dt;
      p.x += (p.vx + Math.sin(t * 6 + p.ph) * 14 * s) * dt;
      p.y += p.vy * dt;
      if (p.life > p.max) st.sparks.splice(i, 1);
    }
    // cat: ear twitch / tail flick now and then
    const c = st.cat;
    c.nextEar -= dt;
    c.nextTail -= dt;
    if (c.nextEar < 0) { c.ear = 1; c.nextEar = rng.range(4, 11); }
    if (c.nextTail < 0) { c.tail = 1; c.nextTail = rng.range(6, 14); }
    c.ear = Math.max(0, c.ear - dt * 2.5);
    c.tail = Math.max(0, c.tail - dt * 0.7);
  },

  drawMid(g, env, st) {
    const { s, t } = env;
    // outside
    for (const c of st.clouds) drawSprite(g, c.sp, c.x, c.y, 0, 1, env.night ? 0.7 : 0.95);
    for (const b of st.birds) drawBird(g, b.x, b.y, b.size, b.ph, env.nc('#2a2a34'), Math.sign(b.v));
    for (const l of st.leaves) {
      g.save();
      g.translate(l.x, l.y);
      g.rotate(l.ph);
      g.scale(1, 0.4 + 0.6 * Math.abs(Math.sin(l.ph * 0.7)));
      g.fillStyle = css(env.nc(l.c));
      g.beginPath();
      g.ellipse(0, 0, l.r, l.r * 0.55, 0, 0, TAU);
      g.fill();
      g.restore();
    }
    // fire
    const fb = st.fp.fb;
    const fx = fb.x + fb.w / 2, fy = fb.y1 - fb.h * 0.17;
    const fl = st.fl;
    glowEllipse(g, fx, fy - fb.h * 0.2, fb.w * 0.62, fb.h * 0.7, '#ff6a18', 0.55 * fl);
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const f of st.flames) {
      const ph = t * f.sp + f.ph;
      const hh = fb.h * f.h * (0.72 + 0.2 * Math.sin(ph * 1.3) + 0.1 * Math.sin(ph * 3.7)) * (0.9 + 0.1 * fl);
      const bw = fb.w * f.w;
      const bx = fx + f.dx * fb.w;
      const tipx = bx + Math.sin(ph * 1.7) * bw * 0.45 + Math.sin(ph * 0.63) * bw * 0.3;
      const tipy = fy - hh;
      g.fillStyle = linear(g, 0, fy, 0, tipy, [[0, '#fff2b0', 0.9], [0.22, '#ffc040', 0.85], [0.55, '#ff6a10', 0.55], [1, '#b01800', 0]]);
      g.beginPath();
      g.moveTo(bx - bw / 2, fy);
      g.bezierCurveTo(bx - bw * 0.62, fy - hh * 0.45, tipx - bw * 0.18, tipy + hh * 0.32, tipx, tipy);
      g.bezierCurveTo(tipx + bw * 0.18, tipy + hh * 0.32, bx + bw * 0.62, fy - hh * 0.45, bx + bw / 2, fy);
      g.closePath();
      g.fill();
    }
    // hot cores
    for (let i = 0; i < 3; i++) {
      const bx = fx + (i - 1) * fb.w * 0.16;
      const hh = fb.h * (0.22 + 0.06 * Math.sin(t * 5 + i * 2));
      g.fillStyle = linear(g, 0, fy, 0, fy - hh, [[0, '#ffffff', 0.7], [0.5, '#fff0a0', 0.5], [1, '#ffd060', 0]]);
      g.beginPath();
      g.ellipse(bx, fy - hh * 0.4, fb.w * 0.06, hh * 0.6, 0, 0, TAU);
      g.fill();
    }
    g.restore();
    for (const p of st.sparks) {
      const a = 1 - p.life / p.max;
      g.fillStyle = css('#ffd070', a);
      g.fillRect(p.x, p.y, 1.8 * s, 1.8 * s);
      glow(g, p.x, p.y, 5 * s, '#ff8020', a * 0.6);
    }
    // grandfather clock pendulum
    const gc = st.gc;
    if (gc.door) {
      const d = gc.door;
      const px = gc.cx, py = d.y - 4 * s;
      const len = d.h * 0.82;
      const a = Math.sin(t * Math.PI) * 0.09 * (env.reduced ? 0.5 : 1);
      g.save();
      g.translate(px, py);
      g.rotate(a);
      g.fillStyle = linear(g, -2 * s, 0, 2 * s, 0, [[0, env.nc('#f0d080')], [1, env.nc('#8a6420')]]);
      g.fillRect(-2 * s, 0, 4 * s, len);
      const br = Math.min(d.w * 0.3, 22 * s);
      g.fillStyle = radial(g, -br * 0.3, len - br * 0.3, 0, br * 1.2, [[0, env.nc('#fff0b0')], [0.45, env.nc('#d8a840')], [1, env.nc('#6a4a10')]]);
      g.beginPath();
      g.arc(0, len, br, 0, TAU);
      g.fill();
      g.strokeStyle = css(env.nc('#5a3a08'));
      g.lineWidth = 1.2 * s;
      g.beginPath();
      g.arc(0, len, br * 0.72, 0, TAU);
      g.stroke();
      g.restore();
    }
  },

  drawTop(g, env, st) {
    const { s, t, H } = env;
    const { win, floorY, fp } = st;
    // ---- sun through the window: patch on the floor, shaft, dust motes
    if (!env.night && env.quality > 0) {
      const cl = 0.8 + 0.2 * Math.sin(t * 0.13) * Math.sin(t * 0.07 + 1);
      g.save();
      g.globalCompositeOperation = 'lighter';
      const dx = 300 * s, top = floorY + 14 * s, bot = Math.min(H, floorY + 200 * s);
      const x0 = win.x + 30 * s, x1 = win.x + win.w + 70 * s;
      const sk = (bot - top) * 1.4;
      // window panes projected on the floor (2 x 2 with the cross bar shadows)
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 2; j++) {
          const u0 = i / 3 + 0.012, u1 = (i + 1) / 3 - 0.012, v0 = j / 2 + 0.03, v1 = (j + 1) / 2 - 0.03;
          const ya = top + (bot - top) * v0, yb = top + (bot - top) * v1;
          const xa = (u) => x0 + (x1 - x0) * u * (1 + v0 * 0.5) + sk * v0;
          const xb = (u) => x0 + (x1 - x0) * u * (1 + v1 * 0.5) + sk * v1;
          g.fillStyle = css('#ffc880', 0.11 * cl);
          g.beginPath();
          g.moveTo(xa(u0), ya);
          g.lineTo(xa(u1), ya);
          g.lineTo(xb(u1), yb);
          g.lineTo(xb(u0), yb);
          g.closePath();
          g.fill();
        }
      }
      // volumetric shaft
      g.fillStyle = linear(g, win.x, win.y, win.x + dx, floorY + 100 * s, [[0, '#ffe0a8', 0.075 * cl], [1, '#ffe0a8', 0]]);
      g.beginPath();
      g.moveTo(win.x + win.w * 0.1, win.y);
      g.lineTo(win.x + win.w, win.y);
      g.lineTo(x1 + sk, bot);
      g.lineTo(x0 + sk * 0.3, bot);
      g.lineTo(win.x, win.y1);
      g.closePath();
      g.fill();
      for (const m of st.motes) {
        const v = (m.v + t * 0.008) % 1;
        const x = win.x + win.w * m.u + v * (dx + sk * 0.6) + Math.sin(t * 0.5 + m.ph) * 8 * s;
        const y = win.y + v * (bot - win.y) + Math.cos(t * 0.3 + m.ph) * 6 * s;
        const tw = 0.5 + 0.5 * Math.sin(t * 1.3 + m.ph);
        g.fillStyle = css('#fff2cc', 0.55 * tw * cl);
        g.fillRect(x, y, m.r, m.r);
      }
      g.restore();
    }

    // ---- fire light in the room
    const fb = fp.fb;
    const fx = fb.x + fb.w / 2;
    const fl = st.fl;
    glowEllipse(g, fx, floorY + 24 * s, fp.w * 0.6, 60 * s, '#ff8a30', (env.night ? 0.3 : 0.16) * (fl - 0.7) * 3);
    for (const e of st.embers) {
      const a = 0.5 + 0.5 * Math.sin(t * 2.2 + e.ph);
      glow(g, e.x, e.y, e.r * 2.2, '#ff5010', 0.55 * a * fl, true);
    }

    drawCat(g, env, st);

    // ---- candle flames on the mantel
    for (const c of st.candles) {
      const fk = Math.sin(t * 9 + c.ph) * 0.15 + Math.sin(t * 23 + c.ph) * 0.06;
      const h = c.fh * (1 + fk * 0.6);
      glow(g, c.x, c.y - h * 0.5, 46 * s, '#ffb050', env.night ? 0.55 : 0.3);
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.translate(c.x, c.y);
      g.rotate(fk * 0.25);
      g.fillStyle = linear(g, 0, 0, 0, -h, [[0, '#6080ff', 0.5], [0.2, '#fff4c0', 0.95], [0.7, '#ffb040', 0.8], [1, '#ff6010', 0]]);
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(-c.fw, -h * 0.25, -c.fw * 0.5, -h * 0.7, 0, -h);
      g.bezierCurveTo(c.fw * 0.5, -h * 0.7, c.fw, -h * 0.25, 0, 0);
      g.fill();
      g.restore();
    }

    // ---- grandfather clock hands (afternoon, slowly advancing) + door glass
    const gc = st.gc;
    if (gc.dial) {
      const d = gc.dial;
      const mins = 16 * 60 + 35 + t / 6;
      const mn = (mins / 60) * TAU, hr = (mins / 720) * TAU;
      g.strokeStyle = css(env.nc('#14100c'));
      g.lineCap = 'round';
      g.lineWidth = 2.6 * s;
      g.beginPath();
      g.moveTo(d.x, d.y);
      g.lineTo(d.x + Math.sin(hr) * d.r * 0.5, d.y - Math.cos(hr) * d.r * 0.5);
      g.stroke();
      g.lineWidth = 1.6 * s;
      g.beginPath();
      g.moveTo(d.x, d.y);
      g.lineTo(d.x + Math.sin(mn) * d.r * 0.78, d.y - Math.cos(mn) * d.r * 0.78);
      g.stroke();
      g.fillStyle = css(env.nc('#d8b060'));
      g.beginPath();
      g.arc(d.x, d.y, 2.2 * s, 0, TAU);
      g.fill();
    }

  },
};

// ===================================================================== helpers

function hash(a, b) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * Map a texture onto the floor plane with true perspective: every screen row
 * is one texture row scaled horizontally. World X spans [X0, X1], depth Z
 * spans [Zf (far, texture top) .. Zn (near, texture bottom)].
 */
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

/** Adds the see-through holes of the front layer to the current path. */
function holePaths(g, env, st) {
  const { s } = env;
  const { win, fp, gc } = st;
  g.rect(win.x + 6 * s, win.y + 6 * s, win.w - 12 * s, win.h - 12 * s);
  g.rect(fp.fb.x, fp.fb.y0, fp.fb.w, fp.fb.h + 6 * s);
  const d = gc.door;
  if (d) {
    g.moveTo(d.x, d.y + d.h);
    g.lineTo(d.x, d.y + d.w / 2);
    g.arc(d.x + d.w / 2, d.y + d.w / 2, d.w / 2, Math.PI, 0);
    g.lineTo(d.x + d.w, d.y + d.h);
    g.closePath();
  }
}

function bakeLights(g, env, st) {
  const { s } = env;
  const { fp, floorY } = st;
  const fb = fp.fb;
  const fx = fb.x + fb.w / 2;
  glowEllipse(g, fx, floorY + 30 * s, fp.w * 0.75, 90 * s, '#ff8a30', env.night ? 0.32 : 0.16);
  glow(g, fx, fb.y0 + fb.h * 0.5, fp.w * 1.5, '#ff7020', env.night ? 0.18 : 0.07);
  const L = st.lamp;
  if (L.x > -80 * s) {
    const fk = env.night ? 1 : 0.6;
    const sy = L.shadeY;
    lightCone(g, L.x, sy + L.sh, 0, 260 * s, 0.5, '#ffc070', 0.16 * fk);
    lightCone(g, L.x, sy, Math.PI, 120 * s, 0.38, '#ffd090', 0.14 * fk);
    glow(g, L.x, sy + L.sh * 0.5, 220 * s, '#ffb050', 0.28 * fk);
    glowEllipse(g, L.x, sy + L.sh * 0.55, L.sw * 0.55, L.sh * 0.6, '#ffe0a0', 0.5 * fk);
    glowEllipse(g, L.x, L.base, 130 * s, 26 * s, '#ffc070', 0.12 * fk);
  }
}

function shadowEllipse(g, x, y, rx, ry, a = 0.35) {
  g.fillStyle = radial(g, x, y, 0, rx, [[0, '#1a0c04', a], [0.6, '#1a0c04', a * 0.5], [1, '#1a0c04', 0]]);
  g.save();
  g.translate(x, y);
  g.scale(1, ry / rx);
  g.beginPath();
  g.arc(0, 0, rx, 0, TAU);
  g.restore();
  g.fill();
}

// ===================================================================== outside

function drawOutside(g, env, st) {
  const { s, rng } = env;
  const { win } = st;
  const x = win.x - 12 * s, y = win.y - 12 * s, w = win.w + 24 * s, h = win.h + 24 * s;
  const hy = win.y + win.h * 0.6;
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.fillStyle = env.night
    ? linear(g, 0, y, 0, hy, [[0, '#0a1230'], [0.6, '#1a2650'], [1, '#34406a']])
    : linear(g, 0, y, 0, hy, [[0, '#6aa0d6'], [0.55, '#a8c6e0'], [0.85, '#f2d8b0'], [1, '#f8c890']]);
  g.fillRect(x, y, w, h);
  if (!env.night) glow(g, x - w * 0.1, hy - h * 0.05, w * 0.7, '#ffd090', 0.5);
  // distant tree line (hazy)
  for (let layer = 0; layer < 2; layer++) {
    const c = layer ? '#5a7a5a' : '#8aa08e';
    g.fillStyle = css(c);
    for (let px = x - 20 * s; px < x + w + 20 * s; px += rng.range(14, 26) * s) {
      const r = rng.range(14, 30) * s * (layer ? 1.1 : 0.8);
      g.beginPath();
      g.arc(px, hy - r * 0.5 + layer * 10 * s, r, 0, TAU);
      g.fill();
    }
    g.fillRect(x, hy + layer * 10 * s, w, h);
  }
  // houses across the street
  const ground = hy + win.h * 0.14;
  let hx = x + rng.range(-40, 0) * s;
  const cols = ['#f0e2c0', '#e8eef2', '#c8d8e4', '#f2d0b8', '#e0d8a8'];
  st.houseWins = [];
  while (hx < x + w) {
    const hw = rng.range(130, 180) * s;
    const bh = rng.range(70, 95) * s;
    const top = ground - bh;
    const c = rng.pick(cols);
    const roof = rng.pick(['#7a3a2e', '#4a4a52', '#5a3a30', '#3a4a5a']);
    // chimney
    g.fillStyle = css('#8a4a3a');
    g.fillRect(hx + hw * 0.7, top - bh * 0.62, 12 * s, bh * 0.4);
    // roof
    g.fillStyle = linear(g, hx, top - bh * 0.55, hx + hw, top, [[0, lighten(roof, 0.15)], [1, darken(roof, 0.2)]]);
    g.beginPath();
    g.moveTo(hx - 8 * s, top);
    g.lineTo(hx + hw / 2, top - bh * 0.55);
    g.lineTo(hx + hw + 8 * s, top);
    g.closePath();
    g.fill();
    // walls (siding)
    g.fillStyle = linear(g, hx, 0, hx + hw, 0, [[0, lighten(c, 0.12)], [1, darken(c, 0.12)]]);
    g.fillRect(hx, top, hw, bh);
    g.strokeStyle = css(darken(c, 0.2), 0.5);
    g.lineWidth = 0.8 * s;
    for (let yy = top + 6 * s; yy < ground; yy += 6 * s) {
      g.beginPath();
      g.moveTo(hx, yy);
      g.lineTo(hx + hw, yy);
      g.stroke();
    }
    g.fillStyle = css('#000000', 0.18);
    g.fillRect(hx, top, hw, 5 * s);
    // windows + door
    const nw = 3;
    for (let k = 0; k < nw; k++) {
      const wx = hx + hw * (0.12 + k * 0.29), wy = top + bh * 0.22;
      const ww = hw * 0.16, wh = bh * 0.34;
      if (k === 1) {
        g.fillStyle = css('#5a3a2a');
        g.fillRect(wx + ww * 0.15, top + bh * 0.42, ww * 0.7, bh * 0.58);
        continue;
      }
      g.fillStyle = css('#f8f4ec');
      g.fillRect(wx - 2 * s, wy - 2 * s, ww + 4 * s, wh + 4 * s);
      g.fillStyle = linear(g, 0, wy, 0, wy + wh, [[0, '#7a98b0'], [1, '#3a5060']]);
      g.fillRect(wx, wy, ww, wh);
      g.fillStyle = css('#f8f4ec');
      g.fillRect(wx + ww / 2 - 1 * s, wy, 2 * s, wh);
      g.fillRect(wx, wy + wh / 2 - 1 * s, ww, 2 * s);
      st.houseWins.push([wx, wy, ww, wh]);
      // shutters
      g.fillStyle = css(darken(roof, 0.05));
      g.fillRect(wx - 8 * s, wy - 2 * s, 6 * s, wh + 4 * s);
      g.fillRect(wx + ww + 2 * s, wy - 2 * s, 6 * s, wh + 4 * s);
    }
    hx += hw + rng.range(30, 60) * s;
  }
  // lawn and hedge
  g.fillStyle = linear(g, 0, ground, 0, y + h, [[0, '#6a9a4a'], [1, '#3a6a2a']]);
  g.fillRect(x, ground, w, h);
  // picket fence
  const fy = ground + win.h * 0.12;
  g.fillStyle = css('#f4f0e6');
  g.fillRect(x, fy - 26 * s, w, 4 * s);
  g.fillRect(x, fy - 12 * s, w, 4 * s);
  for (let px = x + 4 * s; px < x + w; px += 14 * s) {
    g.fillStyle = css('#f4f0e6');
    g.beginPath();
    g.moveTo(px, fy);
    g.lineTo(px, fy - 34 * s);
    g.lineTo(px + 4 * s, fy - 39 * s);
    g.lineTo(px + 8 * s, fy - 34 * s);
    g.lineTo(px + 8 * s, fy);
    g.fill();
    g.fillStyle = css('#a0a8a0', 0.6);
    g.fillRect(px + 6 * s, fy - 34 * s, 2 * s, 34 * s);
  }
  // shrubs with flowers in front of the fence
  drawFoliage(g, x + w * 0.2, fy + 6 * s, w * 0.22, 26 * s, rng, { dark: '#2a4a22', mid: '#4a7a32', light: '#8ab84a' }, { flowers: { colors: ['#e86a8a', '#f4d04a', '#ffffff'], density: 0.12 }, max: 500 });
  drawFoliage(g, x + w * 0.78, fy + 10 * s, w * 0.26, 30 * s, rng, { dark: '#2a4a22', mid: '#4a7a32', light: '#8ab84a' }, { flowers: { colors: ['#c860d0', '#f4a040'], density: 0.1 }, max: 500 });
  // autumn maple in the near garden (right side), trunk + crown
  const tx = x + w * 0.86;
  g.fillStyle = linear(g, tx - 10 * s, 0, tx + 10 * s, 0, [[0, '#6a5040'], [1, '#2a1c14']]);
  g.beginPath();
  g.moveTo(tx - 9 * s, y + h);
  g.quadraticCurveTo(tx - 4 * s, y + h * 0.45, tx - 2 * s, y + h * 0.2);
  g.lineTo(tx + 6 * s, y + h * 0.2);
  g.quadraticCurveTo(tx + 6 * s, y + h * 0.45, tx + 12 * s, y + h);
  g.fill();
  g.strokeStyle = css('#3a2a1e');
  g.lineWidth = 4 * s;
  g.beginPath();
  g.moveTo(tx, y + h * 0.35);
  g.quadraticCurveTo(tx - w * 0.1, y + h * 0.25, tx - w * 0.22, y + h * 0.2);
  g.moveTo(tx + 2 * s, y + h * 0.3);
  g.quadraticCurveTo(tx + w * 0.08, y + h * 0.2, tx + w * 0.16, y + h * 0.16);
  g.stroke();
  drawFoliage(g, tx, y + h * 0.16, w * 0.34, h * 0.2, rng, { dark: '#7a2a12', mid: '#c85a1e', light: '#f0a838' }, { max: 1000 });
  drawFoliage(g, tx - w * 0.22, y + h * 0.13, w * 0.18, h * 0.13, rng, { dark: '#8a3a12', mid: '#d8742a', light: '#f8c048' }, { max: 500 });
  g.restore();
}

function drawOutsideLights(g, env, st) {
  const { s } = env;
  const { win } = st;
  const rng = env.rng;
  g.save();
  g.beginPath();
  g.rect(win.x, win.y, win.w, win.h);
  g.clip();
  // stars and moon
  for (let i = 0; i < 40; i++) {
    g.fillStyle = css('#ffffff', rng.range(0.3, 0.9));
    g.fillRect(win.x + rng() * win.w, win.y + rng() * win.h * 0.45, 1.3 * s, 1.3 * s);
  }
  const mx = win.x + win.w * 0.28, my = win.y + win.h * 0.18;
  glow(g, mx, my, 60 * s, '#c8d8ff', 0.4);
  g.fillStyle = radial(g, mx - 4 * s, my - 4 * s, 0, 16 * s, [[0, '#ffffff'], [1, '#d8e0f0']]);
  g.beginPath();
  g.arc(mx, my, 14 * s, 0, TAU);
  g.fill();
  g.fillStyle = css('#b8c0d8', 0.5);
  for (const [dx, dy, r] of [[-4, -3, 3], [5, 2, 2.2], [-1, 6, 1.6]]) {
    g.beginPath();
    g.arc(mx + dx * s, my + dy * s, r * s, 0, TAU);
    g.fill();
  }
  // lit windows across the street
  for (const [x, y, w, h] of st.houseWins || []) {
    if (rng() < 0.3) continue;
    g.fillStyle = linear(g, 0, y, 0, y + h, [[0, '#ffe0a0'], [1, '#ffb050']]);
    g.fillRect(x, y, w, h);
    g.fillStyle = css('#3a2a20', 0.7);
    g.fillRect(x + w / 2 - 1 * s, y, 2 * s, h);
    g.fillRect(x, y + h / 2 - 1 * s, w, 2 * s);
    glow(g, x + w / 2, y + h / 2, w * 1.6, '#ffb050', 0.35);
  }
  g.restore();
}

// ===================================================================== room shell

function drawCeiling(g, env, st) {
  const { W, s } = env;
  const y = st.wallTop;
  g.fillStyle = linear(g, 0, 0, 0, y, [[0, '#c8b898'], [1, '#e8dcc4']]);
  g.fillRect(0, 0, W, y);
  // crown moulding: stacked profile bands
  const bands = [[-12, 5, '#f6efe0'], [-7, 3, '#cfc2a6'], [-4, 6, '#fbf6ea'], [2, 3, '#b8a888'], [5, 5, '#f2ead8'], [10, 2, '#9a8a6a']];
  for (const [o, h, c] of bands) {
    g.fillStyle = css(c);
    g.fillRect(0, y + o * s, W, h * s);
  }
  // dentils
  g.fillStyle = css('#ddd2ba');
  for (let x = 0; x < W; x += 12 * s) g.fillRect(x, y - 4 * s, 7 * s, 6 * s);
  g.fillStyle = css('#000000', 0.12);
  g.fillRect(0, y + 12 * s, W, 10 * s);
}

function drawWallpaper(g, env, st) {
  const { W, s, cx } = env;
  const y0 = st.wallTop + 12 * s, y1 = st.rail;
  g.fillStyle = linear(g, 0, y0, 0, y1, [[0, '#4e6858'], [0.5, '#5e7a66'], [1, '#668270']]);
  g.fillRect(0, y0, W, y1 - y0);
  const sw = 48 * s;
  const off = (cx % sw) - sw;
  for (let x = off; x < W + sw; x += sw) {
    g.fillStyle = css('#88a48c', 0.14);
    g.fillRect(x, y0, sw * 0.5, y1 - y0);
    g.fillStyle = css('#d8c078', 0.28);
    g.fillRect(x - 0.8 * s, y0, 1.2 * s, y1 - y0);
    g.fillRect(x + sw * 0.5 - 0.4 * s, y0, 1.2 * s, y1 - y0);
    let row = 0;
    for (let y = y0 + 30 * s; y < y1 - 10 * s; y += 34 * s, row++) {
      fleur(g, x + sw * 0.25, y + (row % 2 ? 0 : 0), 7 * s, row % 2 ? '#d8c078' : '#9ab89a', row % 2 ? 0.34 : 0.3);
    }
  }
  // soft patches / age and the dark corner near the ceiling
  g.fillStyle = linear(g, 0, y0, 0, y0 + 80 * s, [[0, '#1a1008', 0.3], [1, '#1a1008', 0]]);
  g.fillRect(0, y0, W, 80 * s);
}

function fleur(g, x, y, r, c, a) {
  g.fillStyle = css(c, a);
  g.beginPath();
  g.moveTo(x, y - r * 1.4);
  g.quadraticCurveTo(x + r * 0.5, y - r * 0.4, x, y + r * 0.2);
  g.quadraticCurveTo(x - r * 0.5, y - r * 0.4, x, y - r * 1.4);
  g.fill();
  for (const sd of [-1, 1]) {
    g.beginPath();
    g.moveTo(x, y - r * 0.1);
    g.quadraticCurveTo(x + sd * r * 1.2, y - r * 0.9, x + sd * r * 0.9, y + r * 0.1);
    g.quadraticCurveTo(x + sd * r * 0.7, y - r * 0.2, x, y + r * 0.2);
    g.fill();
  }
  g.fillRect(x - r * 0.6, y + r * 0.2, r * 1.2, r * 0.22);
  g.beginPath();
  g.moveTo(x - r * 0.15, y + r * 0.42);
  g.lineTo(x + r * 0.15, y + r * 0.42);
  g.lineTo(x, y + r * 1.1);
  g.fill();
}

function drawWainscot(g, env, st) {
  const { W, s, cx } = env;
  const { rail, floorY } = st;
  g.fillStyle = linear(g, 0, rail, 0, floorY, [[0, '#ece2cc'], [1, '#d4c8ae']]);
  g.fillRect(0, rail, W, floorY - rail);
  // raised panels
  const pw = 150 * s, gap = 22 * s;
  const py0 = rail + 26 * s, py1 = floorY - 40 * s;
  for (let x = (cx % (pw + gap)) - pw; x < W; x += pw + gap) {
    g.fillStyle = css('#fff8ea', 0.7);
    g.fillRect(x - 2 * s, py0 - 2 * s, pw + 2 * s, 2 * s);
    g.fillRect(x - 2 * s, py0 - 2 * s, 2 * s, py1 - py0 + 2 * s);
    g.fillStyle = css('#8a7a5a', 0.5);
    g.fillRect(x, py1, pw + 2 * s, 2.5 * s);
    g.fillRect(x + pw, py0, 2.5 * s, py1 - py0 + 2 * s);
    g.fillStyle = linear(g, x, py0, x + pw, py1, [[0, '#f6eedc'], [1, '#dcd0b6']]);
    g.fillRect(x + 8 * s, py0 + 8 * s, pw - 16 * s, py1 - py0 - 16 * s);
    g.strokeStyle = css('#a89878', 0.5);
    g.lineWidth = 1 * s;
    g.strokeRect(x + 8 * s, py0 + 8 * s, pw - 16 * s, py1 - py0 - 16 * s);
  }
  // chair rail
  g.fillStyle = css('#000000', 0.18);
  g.fillRect(0, rail + 10 * s, W, 6 * s);
  g.fillStyle = linear(g, 0, rail - 6 * s, 0, rail + 10 * s, [[0, '#fffaf0'], [0.5, '#e6dac0'], [1, '#b8a888']]);
  g.fillRect(0, rail - 6 * s, W, 16 * s);
  // baseboard
  const by = floorY - 26 * s;
  g.fillStyle = linear(g, 0, by, 0, floorY, [[0, '#fbf4e4'], [0.2, '#d8ccb0'], [0.3, '#f0e8d6'], [1, '#c8bca0']]);
  g.fillRect(0, by, W, 26 * s);
  g.fillStyle = css('#000000', 0.15);
  g.fillRect(0, by - 3 * s, W, 3 * s);
}

function drawFloor(g, env, st) {
  const { W, H, s, rng } = env;
  const { P, floorY } = st;
  const Zf = 10, Zn = P.f / (H - P.ey);
  const Xf = ((W / 2 + 20) * Zf) / P.f;
  const tw = 1536, th = 1024;
  const tex = makeCanvas(tw, th);
  const t = tex.getContext('2d');
  const pw = 0.11; // plank width (world)
  const n = Math.ceil((2 * Xf) / pw);
  const pxw = tw / n;
  const zr = th / (Zf - Zn);
  const woods = ['#a86c3a', '#b47a44', '#9a6234', '#bc864e', '#a46a3a', '#8e5a30', '#b07440'];
  for (let i = 0; i < n; i++) {
    let z = -rng() * 2;
    while (z < Zf - Zn) {
      const L = rng.range(1.2, 2.6);
      const c = rng.pick(woods);
      const y0 = z * zr, y1 = (z + L) * zr;
      t.fillStyle = css(c);
      t.fillRect(i * pxw, y0, pxw, y1 - y0);
      // grain streaks
      for (let k = 0; k < 6; k++) {
        t.fillStyle = css(rng() < 0.5 ? darken(c, 0.25) : lighten(c, 0.15), rng.range(0.2, 0.45));
        t.fillRect(i * pxw + rng() * pxw, y0, rng.range(0.6, 1.8), y1 - y0);
      }
      // a knot now and then
      if (rng() < 0.25) {
        const kx = i * pxw + rng.range(0.2, 0.8) * pxw, ky = y0 + rng() * (y1 - y0);
        t.fillStyle = css(darken(c, 0.45), 0.6);
        t.beginPath();
        t.ellipse(kx, ky, 2, 5, 0, 0, TAU);
        t.fill();
      }
      t.fillStyle = css('#2a1408', 0.8);
      t.fillRect(i * pxw, y0, pxw, 1.5);
      z += L;
    }
  }
  perspPlane(g, env, P, tex, -Xf, Xf, Zf, Zn);
  // crisp board seams converging to the vanishing point
  g.strokeStyle = css('#2a1408', 0.45);
  for (let i = 0; i <= n; i++) {
    const X = -Xf + i * ((2 * Xf) / n);
    const xa = P.cx + (P.f * X) / Zf, xb = P.cx + (P.f * X) / Zn;
    g.lineWidth = Math.max(0.6, 1.1 * s);
    g.beginPath();
    g.moveTo(xa, floorY);
    g.lineTo(xb, H);
    g.stroke();
  }
  // varnish sheen + depth shading
  g.fillStyle = linear(g, 0, floorY, 0, H, [[0, '#120804', 0.45], [0.25, '#120804', 0.1], [1, '#120804', 0.3]]);
  g.fillRect(0, floorY, W, H - floorY);
  g.save();
  g.globalCompositeOperation = 'lighter';
  const wx = st.win.cx;
  g.fillStyle = linear(g, wx - st.win.w * 0.6, 0, wx + st.win.w * 0.6, 0, [[0, '#ffd8a0', 0], [0.5, '#ffd8a0', 0.08], [1, '#ffd8a0', 0]]);
  g.fillRect(wx - st.win.w * 0.6, floorY, st.win.w * 1.2, H - floorY);
  g.restore();
}

function drawRug(g, env, st) {
  const { W, H, s } = env;
  const { P } = st;
  const yNear = st.floorY + (H - st.floorY) * 0.88;
  const yFar = st.floorY + (H - st.floorY) * 0.3;
  const Zn = P.f / (yNear - P.ey);
  const A = (Math.min(560 * s, W * 0.46) * Zn) / P.f;
  const Zf = P.f / (yFar - P.ey);
  const D = Zf - Zn;
  const fr = 0.06; // fringe (world) on the short ends (left / right)
  const tw = 900, th = Math.round((tw * D) / (2 * A + 2 * fr));
  const tex = makeCanvas(tw, th);
  const t = tex.getContext('2d');
  const ppu = tw / (2 * A + 2 * fr);
  const fx = fr * ppu;
  paintPersianRug(t, fx, 0, tw - fx * 2, th, env.rng);
  // fringe
  t.strokeStyle = css('#efe4c8');
  t.lineWidth = 1.4;
  for (let y = 4; y < th - 4; y += 4) {
    for (const [a, b] of [[fx, 2], [tw - fx, tw - 2]]) {
      t.beginPath();
      t.moveTo(a, y);
      t.lineTo(b, y + Math.sin(y) * 1.5);
      t.stroke();
    }
  }
  // soft shadow beneath the rug edges
  const q = (X, Z) => [P.cx + (P.f * X) / Z, P.ey + P.f / Z];
  const a = q(-A, Zf), b = q(A, Zf), c = q(A, Zn), d = q(-A, Zn);
  g.fillStyle = css('#120804', 0.35);
  g.beginPath();
  g.moveTo(a[0] - 3 * s, a[1] + 2 * s);
  g.lineTo(b[0] + 3 * s, b[1] + 2 * s);
  g.lineTo(c[0] + 6 * s, c[1] + 5 * s);
  g.lineTo(d[0] - 6 * s, d[1] + 5 * s);
  g.fill();
  perspPlane(g, env, P, tex, -A - fr, A + fr, Zf, Zn);
  // pile sheen: lighter towards the window side, darker far edge
  g.save();
  g.beginPath();
  g.moveTo(a[0], a[1]);
  g.lineTo(b[0], b[1]);
  g.lineTo(c[0], c[1]);
  g.lineTo(d[0], d[1]);
  g.closePath();
  g.clip();
  g.fillStyle = linear(g, 0, a[1], 0, c[1], [[0, '#000000', 0.3], [1, '#000000', 0.05]]);
  g.fill();
  g.restore();
  st.rug = { a, b, c, d };
}

function paintPersianRug(t, x, y, w, h, rng) {
  const RED = '#8a2224', NAVY = '#1e2a4a', CREAM = '#eadbb4', GOLD = '#c8963e', TEAL = '#2e6a68', ROSE = '#c8645a';
  // field with abrash (slightly varying dye bands)
  t.fillStyle = css(RED);
  t.fillRect(x, y, w, h);
  for (let i = 0; i < 14; i++) {
    t.fillStyle = css(rng() < 0.5 ? '#a03030' : '#6a1a1c', 0.25);
    t.fillRect(x + rng() * w, y, rng.range(10, 60), h);
  }
  const b = Math.min(w, h) * 0.12; // border width
  // outer guard / main border / inner guard
  t.fillStyle = css(NAVY);
  t.fillRect(x, y, w, h);
  t.fillStyle = css(GOLD);
  t.fillRect(x + b * 0.12, y + b * 0.12, w - b * 0.24, h - b * 0.24);
  t.fillStyle = css(CREAM);
  t.fillRect(x + b * 0.2, y + b * 0.2, w - b * 0.4, h - b * 0.4);
  t.fillStyle = css(NAVY);
  t.fillRect(x + b * 0.85, y + b * 0.85, w - b * 1.7, h - b * 1.7);
  t.fillStyle = css(GOLD);
  t.fillRect(x + b * 0.95, y + b * 0.95, w - b * 1.9, h - b * 1.9);
  // field
  const fx0 = x + b * 1.05, fy0 = y + b * 1.05, fw = w - b * 2.1, fh = h - b * 2.1;
  t.fillStyle = css(RED);
  t.fillRect(fx0, fy0, fw, fh);
  for (let i = 0; i < 10; i++) {
    t.fillStyle = css(rng() < 0.5 ? '#9a2a2c' : '#741c1e', 0.3);
    t.fillRect(fx0 + rng() * fw, fy0, rng.range(8, 40), fh);
  }
  // border motifs: rosettes linked by a vine
  const rosette = (cx, cy, r, c1, c2) => {
    t.fillStyle = css(c1);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      t.beginPath();
      t.ellipse(cx + Math.cos(a) * r * 0.55, cy + Math.sin(a) * r * 0.55, r * 0.42, r * 0.22, a, 0, TAU);
      t.fill();
    }
    t.fillStyle = css(c2);
    t.beginPath();
    t.arc(cx, cy, r * 0.3, 0, TAU);
    t.fill();
  };
  const bm = b * 0.52;
  t.strokeStyle = css(TEAL);
  t.lineWidth = b * 0.06;
  const step = b * 0.9;
  for (const [ax, ay, bx, by] of [[x + bm, y + bm, x + w - bm, y + bm], [x + bm, y + h - bm, x + w - bm, y + h - bm], [x + bm, y + bm, x + bm, y + h - bm], [x + w - bm, y + bm, x + w - bm, y + h - bm]]) {
    const len = Math.hypot(bx - ax, by - ay), n = Math.max(2, Math.round(len / step));
    const ux = (bx - ax) / len, uy = (by - ay) / len;
    t.beginPath();
    for (let k = 0; k <= n * 4; k++) {
      const d = (k / (n * 4)) * len;
      const o = Math.sin((k / 4) * Math.PI) * b * 0.16;
      const px = ax + ux * d - uy * o, py = ay + uy * d + ux * o;
      if (k) t.lineTo(px, py); else t.moveTo(px, py);
    }
    t.stroke();
    for (let k = 0; k <= n; k++) rosette(ax + ux * (k / n) * len, ay + uy * (k / n) * len, b * 0.24, k % 2 ? RED : NAVY, GOLD);
  }
  // field lattice of small motifs
  const cw = fw / 9, ch = fh / 6;
  for (let i = 0; i < 9; i++) {
    for (let j = 0; j < 6; j++) {
      const px = fx0 + (i + 0.5) * cw, py = fy0 + (j + 0.5) * ch;
      if ((i + j) % 2) {
        t.fillStyle = css(NAVY);
        t.beginPath();
        t.moveTo(px, py - ch * 0.22);
        t.lineTo(px + cw * 0.14, py);
        t.lineTo(px, py + ch * 0.22);
        t.lineTo(px - cw * 0.14, py);
        t.fill();
        t.fillStyle = css(GOLD);
        t.beginPath();
        t.arc(px, py, Math.min(cw, ch) * 0.05, 0, TAU);
        t.fill();
      } else {
        rosette(px, py, Math.min(cw, ch) * 0.2, CREAM, TEAL);
      }
    }
  }
  // corner spandrels
  for (const [sx, sy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const ccx = fx0 + sx * fw, ccy = fy0 + sy * fh;
    t.save();
    t.beginPath();
    t.rect(fx0, fy0, fw, fh);
    t.clip();
    t.fillStyle = css(NAVY);
    t.beginPath();
    t.ellipse(ccx, ccy, fw * 0.2, fh * 0.28, 0, 0, TAU);
    t.fill();
    t.strokeStyle = css(GOLD);
    t.lineWidth = 3;
    t.stroke();
    t.fillStyle = css(ROSE);
    t.beginPath();
    t.ellipse(ccx, ccy, fw * 0.11, fh * 0.15, 0, 0, TAU);
    t.fill();
    t.restore();
  }
  // central medallion with pendants
  const mx = fx0 + fw / 2, my = fy0 + fh / 2;
  const lozenge = (rx, ry, c) => {
    t.fillStyle = css(c);
    t.beginPath();
    for (let k = 0; k <= 32; k++) {
      const a = (k / 32) * TAU;
      const rr = 1 + 0.12 * Math.cos(a * 8);
      const px = mx + Math.cos(a) * rx * rr, py = my + Math.sin(a) * ry * rr;
      if (k) t.lineTo(px, py); else t.moveTo(px, py);
    }
    t.fill();
  };
  for (const sd of [-1, 1]) {
    t.fillStyle = css(NAVY);
    t.beginPath();
    t.moveTo(mx + sd * fw * 0.24, my - fh * 0.08);
    t.lineTo(mx + sd * fw * 0.33, my);
    t.lineTo(mx + sd * fw * 0.24, my + fh * 0.08);
    t.fill();
    rosette(mx + sd * fw * 0.3, my, fh * 0.05, GOLD, CREAM);
  }
  lozenge(fw * 0.27, fh * 0.32, GOLD);
  lozenge(fw * 0.25, fh * 0.3, NAVY);
  lozenge(fw * 0.18, fh * 0.22, CREAM);
  lozenge(fw * 0.12, fh * 0.15, RED);
  rosette(mx, my, Math.min(fw, fh) * 0.1, GOLD, NAVY);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    rosette(mx + Math.cos(a) * fw * 0.21, my + Math.sin(a) * fh * 0.26, Math.min(fw, fh) * 0.03, k % 2 ? ROSE : TEAL, CREAM);
  }
  // knotted pile speckle
  for (let i = 0; i < 2500; i++) {
    t.fillStyle = css(rng() < 0.5 ? '#000000' : '#ffffff', 0.06);
    t.fillRect(x + rng() * w, y + rng() * h, 2, 2);
  }
}

// ===================================================================== wall pieces

function frame(g, x, y, w, h, fw, col, s) {
  // drop shadow
  g.fillStyle = css('#000000', 0.25);
  g.fillRect(x + 4 * s, y + 6 * s, w, h);
  g.fillStyle = linear(g, x, y, x + w, y + h, [[0, lighten(col, 0.35)], [0.5, col], [1, darken(col, 0.35)]]);
  g.fillRect(x, y, w, h);
  g.fillStyle = linear(g, x, y, x + w, y + h, [[0, darken(col, 0.3)], [1, lighten(col, 0.25)]]);
  g.fillRect(x + fw * 0.6, y + fw * 0.6, w - fw * 1.2, h - fw * 1.2);
  g.fillStyle = css('#f0e8d4');
  g.fillRect(x + fw, y + fw, w - fw * 2, h - fw * 2);
}

function drawWallPictures(g, env, st) {
  const { s, cx, rng } = env;
  const y = st.wallTop + 46 * s;
  const items = [[-62, 80, 62, 'botanical'], [56, 112, 84, 'photo'], [172, 88, 66, 'bird']];
  for (const [dx, w0, h0, kind] of items) {
    const w = w0 * s, h = h0 * s;
    const x = cx + dx * s - w / 2;
    // hanging wire
    g.strokeStyle = css('#3a2a1a', 0.6);
    g.lineWidth = 1 * s;
    g.beginPath();
    g.moveTo(x + w * 0.2, y + 4 * s);
    g.lineTo(x + w / 2, y - 18 * s);
    g.lineTo(x + w * 0.8, y + 4 * s);
    g.stroke();
    g.fillStyle = css('#c8a050');
    g.beginPath();
    g.arc(x + w / 2, y - 18 * s, 2 * s, 0, TAU);
    g.fill();
    frame(g, x, y, w, h, 7 * s, kind === 'photo' ? '#2a1a10' : '#b8903e', s);
    const ix = x + 12 * s, iy = y + 12 * s, iw = w - 24 * s, ih = h - 24 * s;
    if (kind === 'photo') {
      g.fillStyle = linear(g, 0, iy, 0, iy + ih, [[0, '#d8c4a0'], [1, '#a88a64']]);
      g.fillRect(ix, iy, iw, ih);
      // sepia family portrait
      const figs = [[0.25, 0.85, '#5a4030'], [0.5, 1, '#4a3424'], [0.72, 0.9, '#6a4c36'], [0.4, 0.55, '#7a5a40'], [0.6, 0.5, '#5a4030']];
      for (const [fx, fh, c] of figs) {
        const px = ix + iw * fx, hh = ih * 0.75 * fh;
        g.fillStyle = css(c);
        g.beginPath();
        g.ellipse(px, iy + ih - hh * 0.3, hh * 0.24, hh * 0.38, 0, 0, TAU);
        g.fill();
        g.fillStyle = css('#e0c8a0');
        g.beginPath();
        g.arc(px, iy + ih - hh * 0.78, hh * 0.13, 0, TAU);
        g.fill();
        g.fillStyle = css(c);
        g.beginPath();
        g.arc(px, iy + ih - hh * 0.83, hh * 0.13, Math.PI, 0);
        g.fill();
      }
      g.fillStyle = radial(g, ix + iw / 2, iy + ih / 2, 0, iw * 0.7, [[0, '#000000', 0], [1, '#000000', 0.35]]);
      g.fillRect(ix, iy, iw, ih);
    } else if (kind === 'botanical') {
      g.fillStyle = css('#f4ecd8');
      g.fillRect(ix, iy, iw, ih);
      g.strokeStyle = css('#5a7a3a');
      g.lineWidth = 1.2 * s;
      g.beginPath();
      g.moveTo(ix + iw / 2, iy + ih * 0.95);
      g.quadraticCurveTo(ix + iw * 0.4, iy + ih * 0.5, ix + iw / 2, iy + ih * 0.25);
      g.stroke();
      for (let k = 0; k < 4; k++) {
        g.fillStyle = css('#6a8a4a', 0.8);
        g.beginPath();
        g.ellipse(ix + iw / 2 + (k % 2 ? 7 : -7) * s, iy + ih * (0.85 - k * 0.14), 7 * s, 3 * s, k % 2 ? 0.5 : -0.5, 0, TAU);
        g.fill();
      }
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU;
        g.fillStyle = css('#d8607a', 0.85);
        g.beginPath();
        g.ellipse(ix + iw / 2 + Math.cos(a) * 5 * s, iy + ih * 0.25 + Math.sin(a) * 5 * s, 5 * s, 3 * s, a, 0, TAU);
        g.fill();
      }
      g.fillStyle = css('#f0c040');
      g.beginPath();
      g.arc(ix + iw / 2, iy + ih * 0.25, 2.5 * s, 0, TAU);
      g.fill();
    } else {
      g.fillStyle = css('#eef0e8');
      g.fillRect(ix, iy, iw, ih);
      // little robin on a twig
      g.strokeStyle = css('#5a3a24');
      g.lineWidth = 1.5 * s;
      g.beginPath();
      g.moveTo(ix + 4 * s, iy + ih * 0.75);
      g.lineTo(ix + iw - 4 * s, iy + ih * 0.65);
      g.stroke();
      const bx = ix + iw * 0.5, by = iy + ih * 0.52;
      g.fillStyle = css('#6a5a4a');
      g.beginPath();
      g.ellipse(bx, by, 10 * s, 7 * s, -0.2, 0, TAU);
      g.fill();
      g.fillStyle = css('#d8602a');
      g.beginPath();
      g.ellipse(bx + 4 * s, by + 2 * s, 5 * s, 5 * s, 0, 0, TAU);
      g.fill();
      g.fillStyle = css('#6a5a4a');
      g.beginPath();
      g.arc(bx + 8 * s, by - 5 * s, 4.5 * s, 0, TAU);
      g.fill();
      g.beginPath();
      g.moveTo(bx - 8 * s, by);
      g.lineTo(bx - 17 * s, by - 5 * s);
      g.lineTo(bx - 15 * s, by + 2 * s);
      g.fill();
      g.fillStyle = css('#111');
      g.beginPath();
      g.arc(bx + 9 * s, by - 6 * s, 1 * s, 0, TAU);
      g.fill();
    }
    // glass glare
    g.fillStyle = css('#ffffff', 0.12);
    g.beginPath();
    g.moveTo(ix, iy);
    g.lineTo(ix + iw * 0.35, iy);
    g.lineTo(ix, iy + ih * 0.6);
    g.fill();
    rng();
  }
}

function drawWindow(g, env, st) {
  const { s, rng } = env;
  const { win } = st;
  const { x, y, w, h, y1 } = win;
  const cas = 20 * s;
  g.save();
  g.shadowColor = 'rgba(20,10,0,0.35)';
  g.shadowBlur = 14 * s;
  g.shadowOffsetX = 5 * s;
  g.shadowOffsetY = 8 * s;
  g.fillStyle = css('#efe8d8');
  g.fillRect(x - cas, y - cas, w + cas * 2, h + cas * 2);
  g.restore();
  g.fillStyle = linear(g, x - cas, y - cas, x + w + cas, y + h + cas, [[0, '#fbf6ea'], [1, '#d8ccb2']]);
  g.fillRect(x - cas, y - cas, w + cas * 2, h + cas * 2);
  g.strokeStyle = css('#b8a888', 0.7);
  g.lineWidth = 1.2 * s;
  g.strokeRect(x - cas + 5 * s, y - cas + 5 * s, w + cas * 2 - 10 * s, h + cas * 2 - 10 * s);
  // reveal (inner jamb depth)
  g.fillStyle = css('#cfc2a6');
  g.fillRect(x - 2 * s, y - 2 * s, w + 4 * s, h + 4 * s);
  g.save();
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = '#000';
  g.fillRect(x + 6 * s, y + 6 * s, w - 12 * s, h - 12 * s);
  g.restore();
  const gx = x + 6 * s, gy = y + 6 * s, gw = w - 12 * s, gh = h - 12 * s;
  // glass tint + reflections
  g.fillStyle = css('#d8ecf4', 0.07);
  g.fillRect(gx, gy, gw, gh);
  g.save();
  g.beginPath();
  g.rect(gx, gy, gw, gh);
  g.clip();
  for (const [f, wd, a] of [[0.15, 0.16, 0.1], [0.42, 0.06, 0.08], [0.75, 0.12, 0.06]]) {
    g.fillStyle = css('#ffffff', a);
    g.beginPath();
    g.moveTo(gx + gw * f, gy);
    g.lineTo(gx + gw * (f + wd), gy);
    g.lineTo(gx + gw * (f + wd - 0.35), gy + gh);
    g.lineTo(gx + gw * (f - 0.35), gy + gh);
    g.fill();
  }
  g.restore();
  // sashes (double hung, 3 x 2 panes each)
  const wood = (rx, ry, rw, rh) => {
    g.fillStyle = css('#000000', 0.2);
    g.fillRect(rx + 1.5 * s, ry + 2 * s, rw, rh);
    g.fillStyle = css('#f6f0e2');
    g.fillRect(rx, ry, rw, rh);
    g.fillStyle = css('#ffffff', 0.6);
    g.fillRect(rx, ry, rw, Math.min(rh, 1.2 * s));
  };
  const mid = gy + gh * 0.5;
  for (const [sy0, sy1] of [[gy, mid], [mid, gy + gh]]) {
    const sh = sy1 - sy0;
    for (let i = 1; i < 3; i++) wood(gx + (gw * i) / 3 - 2 * s, sy0, 4 * s, sh);
    wood(gx, sy0 + sh / 2 - 2 * s, gw, 4 * s);
    wood(gx, sy0, gw, 7 * s);
    wood(gx, sy1 - 7 * s, gw, 7 * s);
    wood(gx, sy0, 7 * s, sh);
    wood(gx + gw - 7 * s, sy0, 7 * s, sh);
  }
  wood(gx - 2 * s, mid - 6 * s, gw + 4 * s, 12 * s);
  // sash lock
  g.fillStyle = css('#c8a050');
  g.fillRect(gx + gw / 2 - 7 * s, mid - 9 * s, 14 * s, 4 * s);
  // sill (stool) and apron
  const sy = y + h + cas - 6 * s;
  g.fillStyle = css('#000000', 0.25);
  g.fillRect(x - cas - 12 * s, sy + 12 * s, w + cas * 2 + 24 * s, 8 * s);
  g.fillStyle = linear(g, 0, sy - 6 * s, 0, sy + 12 * s, [[0, '#fffaf0'], [0.45, '#e8dec8'], [1, '#b8a888']]);
  g.fillRect(x - cas - 14 * s, sy - 6 * s, w + cas * 2 + 28 * s, 18 * s);
  // things on the sill
  const base = sy - 6 * s;
  let px = x + 18 * s;
  const kinds = ['succulent', 'cactus', 'bottle', 'succulent'];
  for (let i = 0; i < kinds.length && px < x + w - 20 * s; i++) {
    px += sillThing(g, px, base, kinds[i], s, rng) + rng.range(20, 60) * s;
  }
}

function sillThing(g, x, y, kind, s, rng) {
  if (kind === 'bottle') {
    g.fillStyle = linear(g, x - 8 * s, 0, x + 8 * s, 0, [[0, '#4a8a7a', 0.7], [0.4, '#9adac8', 0.6], [1, '#2a5a4a', 0.8]]);
    g.beginPath();
    g.moveTo(x - 7 * s, y);
    g.lineTo(x - 7 * s, y - 22 * s);
    g.quadraticCurveTo(x - 7 * s, y - 28 * s, x - 2 * s, y - 30 * s);
    g.lineTo(x - 2 * s, y - 38 * s);
    g.lineTo(x + 2 * s, y - 38 * s);
    g.lineTo(x + 2 * s, y - 30 * s);
    g.quadraticCurveTo(x + 7 * s, y - 28 * s, x + 7 * s, y - 22 * s);
    g.lineTo(x + 7 * s, y);
    g.fill();
    g.strokeStyle = css('#3a6a2a');
    g.lineWidth = 1 * s;
    g.beginPath();
    g.moveTo(x, y - 38 * s);
    g.quadraticCurveTo(x + 4 * s, y - 50 * s, x + 2 * s, y - 60 * s);
    g.stroke();
    for (let k = 0; k < 5; k++) {
      g.fillStyle = css('#f4f0f8');
      g.beginPath();
      g.ellipse(x + 2 * s + Math.cos(k * 1.26) * 3.5 * s, y - 60 * s + Math.sin(k * 1.26) * 3.5 * s, 3 * s, 2 * s, k * 1.26, 0, TAU);
      g.fill();
    }
    g.fillStyle = css('#f0c030');
    g.beginPath();
    g.arc(x + 2 * s, y - 60 * s, 1.5 * s, 0, TAU);
    g.fill();
    return 14 * s;
  }
  // terracotta pot
  const pw = 22 * s, ph = 18 * s;
  g.fillStyle = linear(g, x - pw / 2, 0, x + pw / 2, 0, [[0, '#d88a5a'], [0.4, '#c06a3a'], [1, '#7a3a1a']]);
  g.beginPath();
  g.moveTo(x - pw / 2, y - ph);
  g.lineTo(x + pw / 2, y - ph);
  g.lineTo(x + pw * 0.38, y);
  g.lineTo(x - pw * 0.38, y);
  g.fill();
  g.fillStyle = css('#d8946a');
  g.fillRect(x - pw / 2 - 1 * s, y - ph - 1 * s, pw + 2 * s, 5 * s);
  if (kind === 'cactus') {
    g.fillStyle = linear(g, x - 6 * s, 0, x + 6 * s, 0, [[0, '#7aa85a'], [1, '#3a6a2a']]);
    roundRect(g, x - 6 * s, y - ph - 34 * s, 12 * s, 36 * s, 6 * s);
    g.fill();
    roundRect(g, x + 4 * s, y - ph - 24 * s, 9 * s, 6 * s, 3 * s);
    g.fill();
    roundRect(g, x + 8 * s, y - ph - 32 * s, 6 * s, 12 * s, 3 * s);
    g.fill();
    g.fillStyle = css('#f4e8c8', 0.8);
    for (let k = 0; k < 12; k++) g.fillRect(x + rng.range(-5, 5) * s, y - ph - rng.range(4, 32) * s, 1 * s, 1 * s);
    g.fillStyle = css('#e8507a');
    g.beginPath();
    g.arc(x, y - ph - 35 * s, 3 * s, 0, TAU);
    g.fill();
  } else {
    // echeveria rosette
    for (let ring = 2; ring >= 0; ring--) {
      const n = 7 + ring * 2;
      for (let k = 0; k < n; k++) {
        const a = Math.PI + (k / (n - 1)) * Math.PI;
        const r = (6 + ring * 5) * s;
        g.fillStyle = css(mix('#5a9a8a', '#b8d8c0', 1 - ring / 2.5));
        g.beginPath();
        g.ellipse(x + Math.cos(a) * r * 0.6, y - ph - 3 * s + Math.sin(a) * r * 0.45, r * 0.42, r * 0.2, a, 0, TAU);
        g.fill();
        g.fillStyle = css('#c8607a', 0.5);
        g.beginPath();
        g.arc(x + Math.cos(a) * r * 0.95, y - ph - 3 * s + Math.sin(a) * r * 0.7, 1 * s, 0, TAU);
        g.fill();
      }
    }
  }
  return pw;
}

function drawCurtains(g, env, st) {
  const { s } = env;
  const { win, floorY } = st;
  const rodY = win.y - 54 * s;
  const rx0 = win.x - 100 * s, rx1 = win.x + win.w + 100 * s;
  // rod with brackets + finials
  g.fillStyle = linear(g, 0, rodY - 4 * s, 0, rodY + 4 * s, [[0, '#f0d080'], [0.5, '#b88a30'], [1, '#6a4a10']]);
  g.fillRect(rx0, rodY - 4 * s, rx1 - rx0, 8 * s);
  for (const fx of [rx0, rx1]) {
    g.fillStyle = radial(g, fx - 3 * s, rodY - 3 * s, 0, 12 * s, [[0, '#fff0b0'], [0.5, '#c89a40'], [1, '#5a3a08']]);
    g.beginPath();
    g.arc(fx, rodY, 10 * s, 0, TAU);
    g.fill();
  }
  const C = { base: '#a2482a', light: '#d8784a', dark: '#4a1a0c' };
  for (const side of [-1, 1]) drawDrape(g, env, st, side, rodY, C);
  // swag valance
  const n = 3;
  const vw = (rx1 - rx0 - 40 * s) / n;
  for (let i = 0; i < n; i++) {
    const a = rx0 + 20 * s + i * vw, b = a + vw;
    const depth = 46 * s;
    g.fillStyle = linear(g, 0, rodY - 6 * s, 0, rodY + depth, [[0, C.dark], [0.4, C.base], [0.8, C.light], [1, C.base]]);
    g.beginPath();
    g.moveTo(a - 8 * s, rodY - 8 * s);
    g.lineTo(b + 8 * s, rodY - 8 * s);
    g.quadraticCurveTo((a + b) / 2, rodY + depth * 2, a - 8 * s, rodY - 8 * s);
    g.fill();
    g.strokeStyle = css(C.dark, 0.5);
    g.lineWidth = 2 * s;
    for (let k = 1; k <= 3; k++) {
      g.beginPath();
      g.moveTo(a, rodY - 6 * s);
      g.quadraticCurveTo((a + b) / 2, rodY + depth * 2 * (k / 4), b, rodY - 6 * s);
      g.stroke();
    }
    g.strokeStyle = css('#e8c070');
    g.lineWidth = 3 * s;
    g.beginPath();
    g.moveTo(a - 6 * s, rodY - 6 * s);
    g.quadraticCurveTo((a + b) / 2, rodY + depth * 2, b + 6 * s, rodY - 6 * s);
    g.stroke();
    // fringe
    g.strokeStyle = css('#d8a850');
    g.lineWidth = 1 * s;
    for (let k = 1; k < 20; k++) {
      const tt = k / 20;
      const px = (1 - tt) * (1 - tt) * (a - 6 * s) + 2 * (1 - tt) * tt * ((a + b) / 2) + tt * tt * (b + 6 * s);
      const py = (1 - tt) * (1 - tt) * (rodY - 6 * s) + 2 * (1 - tt) * tt * (rodY + depth * 2) + tt * tt * (rodY - 6 * s);
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(px, py + 7 * s);
      g.stroke();
    }
  }
  // jabots (cascades) at both ends
  for (const side of [-1, 1]) {
    const xo = side < 0 ? rx0 + 6 * s : rx1 - 6 * s;
    const xi = xo - side * 52 * s;
    g.fillStyle = linear(g, Math.min(xo, xi), 0, Math.max(xo, xi), 0, [[0, side < 0 ? C.dark : C.light], [1, side < 0 ? C.light : C.dark]]);
    g.beginPath();
    g.moveTo(xo, rodY - 8 * s);
    g.lineTo(xi, rodY - 8 * s);
    g.lineTo(xi, rodY + 40 * s);
    g.lineTo(xo, rodY + 120 * s);
    g.closePath();
    g.fill();
    g.strokeStyle = css('#e8c070');
    g.lineWidth = 2.5 * s;
    g.beginPath();
    g.moveTo(xi, rodY + 40 * s);
    g.lineTo(xo, rodY + 120 * s);
    g.stroke();
  }
}

function drawDrape(g, env, st, side, rodY, C) {
  const { s } = env;
  const { win, floorY } = st;
  const outer = side < 0 ? win.x - 92 * s : win.x + win.w + 92 * s;
  const inner = side < 0 ? win.x + 50 * s : win.x + win.w - 50 * s;
  const tieX = side < 0 ? win.x - 22 * s : win.x + win.w + 22 * s;
  const tieY = win.y + win.h * 0.6;
  const botX = side < 0 ? win.x + 6 * s : win.x + win.w - 6 * s;
  const bot = floorY + 6 * s;
  const N = 12;
  const xAt = (k, y) => {
    const f = k / N;
    const xt = outer + (inner - outer) * f, xm = outer + (tieX - outer) * f, xb = outer + (botX - outer) * f;
    if (y <= tieY) {
      const u = (y - rodY) / (tieY - rodY);
      const sm = u * u * (3 - 2 * u);
      return xt + (xm - xt) * sm;
    }
    const u = (y - tieY) / (bot - tieY);
    const sm = 1 - (1 - u) * (1 - u);
    return xm + (xb - xm) * sm;
  };
  const steps = 26;
  const ys = [];
  for (let i = 0; i <= steps; i++) ys.push(rodY + ((bot - rodY) * i) / steps);
  for (let k = 0; k < N; k++) {
    const shade = 0.5 + 0.5 * Math.sin(k * 1.9 + side);
    const c = shade < 0.5 ? mix(C.dark, C.base, shade * 2) : mix(C.base, C.light, (shade - 0.5) * 1.4);
    g.fillStyle = css(c);
    g.beginPath();
    for (let i = 0; i <= steps; i++) g.lineTo(xAt(k, ys[i]) - side * 0.5, ys[i]);
    for (let i = steps; i >= 0; i--) g.lineTo(xAt(k + 1, ys[i]) + side * 0.5, ys[i] + (i === steps ? (k % 2 ? 4 : -2) * s : 0));
    g.closePath();
    g.fill();
  }
  // fold shading strokes
  g.lineCap = 'round';
  for (let k = 0; k <= N; k++) {
    for (const [dk, col, a, lw] of [[0, C.dark, 0.35, 3], [0.5, C.light, 0.22, 4]]) {
      g.strokeStyle = css(col, a);
      g.lineWidth = lw * s;
      g.beginPath();
      for (let i = 0; i <= steps; i++) g.lineTo(xAt(k + dk, ys[i]), ys[i]);
      g.stroke();
    }
  }
  // damask print, clipped to the drape
  g.save();
  g.beginPath();
  for (let i = 0; i <= steps; i++) g.lineTo(xAt(0, ys[i]), ys[i]);
  for (let i = steps; i >= 0; i--) g.lineTo(xAt(N, ys[i]), ys[i]);
  g.closePath();
  g.clip();
  for (let i = 1; i < steps; i += 2) {
    for (let k = 0.5; k < N; k += 2) fleur(g, xAt(k + (i % 4 ? 1 : 0), ys[i]), ys[i], 4 * s, '#f0c070', 0.18);
  }
  // sun shining through the inner edge
  const lx = xAt(N, ys[Math.round(steps * 0.3)]);
  if (!env.night) {
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = linear(g, lx - side * 50 * s, 0, lx, 0, [[0, '#ffb060', 0], [1, '#ffb060', 0.22]]);
    g.fillRect(Math.min(lx, lx - side * 50 * s), rodY, 50 * s, bot - rodY);
  }
  g.restore();
  // tieback cord + tassel
  const tx = xAt(N * 0.5, tieY), tw = Math.abs(xAt(N, tieY) - xAt(0, tieY));
  g.strokeStyle = css('#e8c070');
  g.lineWidth = 4 * s;
  g.beginPath();
  g.ellipse(tx, tieY, tw * 0.6, 6 * s, 0, 0, Math.PI);
  g.stroke();
  g.strokeStyle = css('#a07a30');
  g.lineWidth = 1 * s;
  g.stroke();
  const qx = tx + side * tw * 0.25;
  g.fillStyle = linear(g, qx - 5 * s, 0, qx + 5 * s, 0, [[0, '#f8d888'], [1, '#a07a30']]);
  g.beginPath();
  g.arc(qx, tieY + 8 * s, 5 * s, 0, TAU);
  g.fill();
  g.beginPath();
  g.moveTo(qx - 3 * s, tieY + 10 * s);
  g.lineTo(qx - 7 * s, tieY + 38 * s);
  g.lineTo(qx + 7 * s, tieY + 38 * s);
  g.lineTo(qx + 3 * s, tieY + 10 * s);
  g.fill();
  g.strokeStyle = css('#8a6020', 0.6);
  for (let k = -6; k <= 6; k += 2) {
    g.beginPath();
    g.moveTo(qx + k * 0.4 * s, tieY + 14 * s);
    g.lineTo(qx + k * s, tieY + 38 * s);
    g.stroke();
  }
}

// ===================================================================== bookshelf

function drawBookshelf(g, env, st) {
  const { s, rng } = env;
  const { bs } = st;
  const { x0, x1, top, bot } = bs;
  const side = 18 * s, crown = 34 * s, plinth = 46 * s;
  shadowEllipse(g, (x0 + x1) / 2, bot, (x1 - x0) * 0.6, 14 * s, 0.45);
  g.fillStyle = linear(g, x1, 0, x1 + 40 * s, 0, [[0, '#000000', 0.35], [1, '#000000', 0]]);
  g.fillRect(x1, top, 40 * s, bot - top);
  const WAL = '#5a3420', WAL_L = '#8a5a34', WAL_D = '#2a160a';
  g.fillStyle = linear(g, x0, 0, x1, 0, [[0, WAL_D], [0.05, WAL], [0.5, WAL_L], [0.95, WAL], [1, WAL_D]]);
  g.fillRect(x0, top, x1 - x0, bot - top);
  // crown
  g.fillStyle = linear(g, 0, top - 14 * s, 0, top + crown, [[0, '#9a6a40'], [0.3, '#5a3420'], [0.5, '#a87a4a'], [1, '#4a2a14']]);
  g.fillRect(x0 - 12 * s, top - 14 * s, x1 - x0 + 24 * s, crown);
  g.fillStyle = css('#c89a68', 0.5);
  g.fillRect(x0 - 12 * s, top - 14 * s, x1 - x0 + 24 * s, 2 * s);
  // interior back
  const ix0 = x0 + side, ix1 = x1 - side, iy0 = top + crown - 14 * s + 6 * s, iy1 = bot - plinth;
  g.fillStyle = linear(g, 0, iy0, 0, iy1, [[0, '#2a1810'], [1, '#3a2216']]);
  g.fillRect(ix0, iy0, ix1 - ix0, iy1 - iy0);
  const nsh = 5;
  const gap = (iy1 - iy0) / nsh;
  for (let k = 0; k < nsh; k++) {
    const sy = iy0 + gap * (k + 1); // shelf top (books stand here)
    const compTop = iy0 + gap * k + (k ? 12 * s : 0);
    // books & objects
    fillShelf(g, ix0 + 4 * s, ix1 - 4 * s, sy, sy - compTop - 6 * s, rng, s);
    // shadow under the board above
    g.fillStyle = linear(g, 0, compTop, 0, compTop + 30 * s, [[0, '#000000', 0.55], [1, '#000000', 0]]);
    g.fillRect(ix0, compTop, ix1 - ix0, 30 * s);
    // side shadows inside the case
    g.fillStyle = linear(g, ix0, 0, ix0 + 24 * s, 0, [[0, '#000000', 0.45], [1, '#000000', 0]]);
    g.fillRect(ix0, compTop, 24 * s, sy - compTop);
    // shelf board
    if (k < nsh - 1) {
      g.fillStyle = linear(g, 0, sy, 0, sy + 12 * s, [[0, '#a87a4a'], [0.25, '#6a4428'], [1, '#3a2010']]);
      g.fillRect(ix0, sy, ix1 - ix0, 12 * s);
    }
  }
  // plinth
  g.fillStyle = linear(g, 0, iy1, 0, bot, [[0, '#8a5a34'], [0.2, '#5a3420'], [1, '#2a160a']]);
  g.fillRect(x0 - 6 * s, iy1, x1 - x0 + 12 * s, bot - iy1);
  g.fillStyle = css('#c89a68', 0.4);
  g.fillRect(x0 - 6 * s, iy1, x1 - x0 + 12 * s, 2 * s);
  g.strokeStyle = css('#2a160a', 0.6);
  g.lineWidth = 1.2 * s;
  g.strokeRect(x0 + 10 * s, iy1 + 10 * s, x1 - x0 - 20 * s, bot - iy1 - 20 * s);
  // stile highlights (lit from the window on the right)
  g.fillStyle = css('#ffc890', 0.2);
  g.fillRect(x1 - 4 * s, top, 3 * s, bot - top);
}

function fillShelf(g, xa, xb, y, maxH, rng, s) {
  let x = xa + rng.range(0, 8) * s;
  while (x < xb - 8 * s) {
    const r = rng();
    const room = xb - x;
    if (r < 0.1 && room > 60 * s) {
      x += shelfObject(g, x, y, maxH, rng, s) + rng.range(4, 12) * s;
    } else if (r < 0.2 && room > 50 * s) {
      // horizontal stack
      const n = rng.int(2, 5);
      let yy = y;
      const bw0 = rng.range(42, 60) * s;
      for (let i = 0; i < n; i++) {
        const bh = rng.range(6, 11) * s, bw = bw0 - rng.range(0, 10) * s;
        const c = rng.pick(BOOK_COLS);
        const bx = x + rng.range(-3, 3) * s;
        g.fillStyle = linear(g, 0, yy - bh, 0, yy, [[0, lighten(c, 0.2)], [1, darken(c, 0.3)]]);
        g.fillRect(bx, yy - bh, bw, bh);
        g.fillStyle = css('#f0e6cc', 0.8);
        g.fillRect(bx + bw - 3 * s, yy - bh + 1.5 * s, 3 * s, bh - 3 * s);
        if (rng() < 0.5) {
          g.fillStyle = css('#d8b860', 0.8);
          g.fillRect(bx + bw * 0.3, yy - bh * 0.65, bw * 0.3, bh * 0.3);
        }
        yy -= bh;
      }
      x += bw0 + rng.range(3, 8) * s;
    } else {
      // a run of upright books, the last one maybe leaning
      const n = Math.min(rng.int(3, 10), Math.floor(room / (10 * s)));
      const set = rng() < 0.3 ? rng.pick(BOOK_COLS) : null;
      for (let i = 0; i < n && x < xb - 8 * s; i++) {
        const bw = Math.min(xb - x, rng.range(8, 20) * s);
        const bh = maxH * (set ? 0.86 : rng.range(0.62, 0.97));
        const c = set ? mix(set, '#000000', (i % 2) * 0.08) : rng.pick(BOOK_COLS);
        drawBook(g, x, y, bw, bh, c, rng, s, set);
        x += bw + rng.range(0, 1.2) * s;
      }
      if (rng() < 0.35 && xb - x > 40 * s) {
        const bw = rng.range(9, 16) * s, bh = maxH * rng.range(0.7, 0.9);
        g.save();
        g.translate(x, y);
        g.rotate(0.35);
        drawBook(g, 0, 0, bw, bh, rng.pick(BOOK_COLS), rng, s, null);
        g.restore();
        x += bh * Math.sin(0.35) + bw + 4 * s;
      }
      x += rng.range(2, 14) * s;
    }
  }
}

function drawBook(g, x, y, bw, bh, c, rng, s, set) {
  g.fillStyle = linear(g, x, 0, x + bw, 0, [[0, darken(c, 0.25)], [0.18, lighten(c, 0.18)], [0.45, c], [1, darken(c, 0.4)]]);
  g.fillRect(x, y - bh, bw, bh);
  const gold = '#dcbc68';
  const deco = set ? 0.2 : rng();
  if (deco < 0.55) {
    g.fillStyle = css(gold, 0.85);
    g.fillRect(x, y - bh + bh * 0.07, bw, 1.3 * s);
    g.fillRect(x, y - bh + bh * 0.11, bw, 0.8 * s);
    g.fillRect(x, y - bh * 0.09, bw, 1.3 * s);
  }
  if (deco < 0.35 || set) {
    // leather label
    g.fillStyle = css(darken(c, 0.5));
    g.fillRect(x + 1 * s, y - bh * 0.78, bw - 2 * s, bh * 0.12);
    g.fillStyle = css(gold, 0.8);
    g.fillRect(x + bw * 0.25, y - bh * 0.74, bw * 0.5, 1 * s);
  } else if (deco < 0.8) {
    // title "text"
    g.fillStyle = css(lighten(c, 0.6), 0.7);
    const n = rng.int(2, 4);
    for (let k = 0; k < n; k++) g.fillRect(x + bw * 0.38, y - bh * (0.75 - k * 0.12), bw * 0.24, bh * 0.08);
  } else {
    g.fillStyle = css('#f0e6cc', 0.85);
    g.fillRect(x + 1.5 * s, y - bh * 0.65, bw - 3 * s, bh * 0.25);
    g.fillStyle = css(c, 0.8);
    g.fillRect(x + bw * 0.3, y - bh * 0.6, bw * 0.4, bh * 0.15);
  }
  g.fillStyle = css('#ffffff', 0.1);
  g.fillRect(x + bw * 0.15, y - bh, bw * 0.1, bh);
  g.fillStyle = css('#000000', 0.35);
  g.fillRect(x + bw - 0.8 * s, y - bh, 0.8 * s, bh);
}

function shelfObject(g, x, y, maxH, rng, s) {
  const k = rng.int(0, 4);
  if (k === 0) {
    // globe on a brass stand
    const r = Math.min(maxH * 0.32, 26 * s);
    const cx = x + r + 4 * s, cy = y - r - 14 * s;
    g.fillStyle = css('#3a2410');
    g.fillRect(cx - 12 * s, y - 4 * s, 24 * s, 4 * s);
    g.fillRect(cx - 1.5 * s, cy + r * 0.8, 3 * s, y - cy - r * 0.8);
    g.fillStyle = radial(g, cx - r * 0.35, cy - r * 0.35, 0, r * 1.3, [[0, '#c8e0e0'], [0.6, '#6a9aa8'], [1, '#2a4a58']]);
    g.beginPath();
    g.arc(cx, cy, r, 0, TAU);
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = css('#c8b070', 0.85);
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.ellipse(cx + rng.range(-r, r) * 0.7, cy + rng.range(-r, r) * 0.6, r * rng.range(0.15, 0.4), r * rng.range(0.1, 0.3), rng() * 3, 0, TAU);
      g.fill();
    }
    g.restore();
    g.strokeStyle = css('#c8a050');
    g.lineWidth = 2 * s;
    g.beginPath();
    g.arc(cx, cy, r + 3 * s, -2.4, 0.8);
    g.stroke();
    return r * 2 + 8 * s;
  }
  if (k === 1) {
    // trailing pothos in a ceramic pot
    const pw = 26 * s, ph = 22 * s;
    g.fillStyle = linear(g, x, 0, x + pw, 0, [[0, '#f4f0e8'], [1, '#a8a49a']]);
    roundRect(g, x, y - ph, pw, ph, 4 * s);
    g.fill();
    g.fillStyle = css('#2a6a8a', 0.7);
    g.fillRect(x, y - ph * 0.6, pw, 3 * s);
    for (let v = 0; v < 4; v++) {
      let px = x + pw * (0.2 + v * 0.2), py = y - ph;
      const len = rng.range(20, maxH * 0.9 + 30 * s);
      const dir = v < 2 ? -1 : 1;
      for (let d = 0; d < len; d += 6 * s) {
        const lx = px + Math.sin(d / (10 * s)) * 4 * s + dir * d * 0.15;
        const ly = py + d * (v % 2 ? 1 : -0.4);
        g.fillStyle = css(rng() < 0.5 ? '#3f8a3a' : '#7ab84a');
        g.beginPath();
        g.ellipse(lx, ly, 4.5 * s, 3 * s, rng() * 3, 0, TAU);
        g.fill();
      }
    }
    return pw;
  }
  if (k === 2) {
    // small framed photo leaning back
    const fw = 34 * s, fh = Math.min(maxH * 0.7, 44 * s);
    g.fillStyle = css('#000000', 0.3);
    g.fillRect(x + 3 * s, y - fh + 2 * s, fw, fh);
    g.fillStyle = css('#c8a050');
    g.fillRect(x, y - fh, fw, fh);
    g.fillStyle = linear(g, 0, y - fh, 0, y, [[0, '#9ac0d8'], [0.6, '#d8c8a0'], [1, '#7a9a5a']]);
    g.fillRect(x + 4 * s, y - fh + 4 * s, fw - 8 * s, fh - 8 * s);
    g.fillStyle = css('#4a3a2a');
    g.beginPath();
    g.arc(x + fw * 0.4, y - fh * 0.45, 4 * s, 0, TAU);
    g.arc(x + fw * 0.62, y - fh * 0.42, 3.5 * s, 0, TAU);
    g.fill();
    return fw;
  }
  if (k === 3) {
    // ceramic vase
    const vw = 22 * s, vh = Math.min(maxH * 0.8, 60 * s);
    const c = rng.pick(['#2a5a8a', '#c8684a', '#e8e0d0', '#4a7a5a']);
    g.fillStyle = linear(g, x, 0, x + vw, 0, [[0, darken(c, 0.3)], [0.35, lighten(c, 0.35)], [1, darken(c, 0.45)]]);
    g.beginPath();
    g.moveTo(x + vw * 0.3, y - vh);
    g.lineTo(x + vw * 0.7, y - vh);
    g.quadraticCurveTo(x + vw * 0.6, y - vh * 0.7, x + vw, y - vh * 0.4);
    g.quadraticCurveTo(x + vw * 1.1, y - vh * 0.05, x + vw * 0.75, y);
    g.lineTo(x + vw * 0.25, y);
    g.quadraticCurveTo(x - vw * 0.1, y - vh * 0.05, x, y - vh * 0.4);
    g.quadraticCurveTo(x + vw * 0.4, y - vh * 0.7, x + vw * 0.3, y - vh);
    g.fill();
    return vw + 4 * s;
  }
  // brass candlestick / small clock
  const cw = 30 * s, ch = Math.min(maxH * 0.6, 34 * s);
  g.fillStyle = linear(g, x, 0, x + cw, 0, [[0, '#4a2a14'], [0.4, '#8a5a34'], [1, '#2a160a']]);
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x, y - ch * 0.6);
  g.quadraticCurveTo(x + cw / 2, y - ch * 1.25, x + cw, y - ch * 0.6);
  g.lineTo(x + cw, y);
  g.fill();
  g.fillStyle = css('#f4ecd8');
  g.beginPath();
  g.arc(x + cw / 2, y - ch * 0.55, cw * 0.3, 0, TAU);
  g.fill();
  g.strokeStyle = css('#222');
  g.lineWidth = 1 * s;
  g.beginPath();
  g.moveTo(x + cw / 2, y - ch * 0.55);
  g.lineTo(x + cw / 2, y - ch * 0.55 - cw * 0.22);
  g.moveTo(x + cw / 2, y - ch * 0.55);
  g.lineTo(x + cw / 2 + cw * 0.15, y - ch * 0.5);
  g.stroke();
  return cw;
}

// ===================================================================== fireplace

function drawFirebox(g, env, st) {
  // back layer: brick interior + grate + back logs (seen through the opening)
  const { s } = env;
  const fb = st.fp.fb;
  const { x, w, y0, y1, h } = { ...fb, y0: fb.y0, y1: fb.y1 };
  const bx0 = x + w * 0.16, bx1 = x + w * 0.84, by0 = y0 + h * 0.1, by1 = y1 - h * 0.14;
  g.fillStyle = css('#120804');
  g.fillRect(x - 4 * s, y0 - 4 * s, w + 8 * s, h + 8 * s);
  const brick = (x0, yA, x1, yB, skew) => {
    // skew: 0 back wall, -1 left side, 1 right side (trapezoid via per-row offsets)
    const rows = 9;
    for (let r = 0; r < rows; r++) {
      const ya = yA + ((yB - yA) * r) / rows, yb = yA + ((yB - yA) * (r + 1)) / rows;
      const n = skew ? 3 : 6;
      for (let c = -1; c < n + 1; c++) {
        const off = r % 2 ? 0.5 : 0;
        const u0 = Math.max(0, (c + off) / n), u1 = Math.min(1, (c + 1 + off) / n);
        if (u1 <= u0) continue;
        const col = mix('#7a3a22', '#a0502e', hash(r * 7 + c, skew + 3));
        g.fillStyle = css(col);
        g.fillRect(x0 + (x1 - x0) * u0 + 0.8 * s, ya + 0.8 * s, (x1 - x0) * (u1 - u0) - 1.6 * s, yb - ya - 1.6 * s);
      }
    }
  };
  // side walls (simple slanted panels)
  g.save();
  g.beginPath();
  g.moveTo(x, y0);
  g.lineTo(bx0, by0);
  g.lineTo(bx0, by1);
  g.lineTo(x, y1);
  g.closePath();
  g.clip();
  brick(x, y0, bx0, y1, -1);
  g.fillStyle = css('#000000', 0.45);
  g.fillRect(x, y0, bx0 - x, y1 - y0);
  g.restore();
  g.save();
  g.beginPath();
  g.moveTo(x + w, y0);
  g.lineTo(bx1, by0);
  g.lineTo(bx1, by1);
  g.lineTo(x + w, y1);
  g.closePath();
  g.clip();
  brick(bx1, y0, x + w, y1, 1);
  g.fillStyle = css('#000000', 0.5);
  g.fillRect(bx1, y0, x + w - bx1, y1 - y0);
  g.restore();
  brick(bx0, by0, bx1, by1, 0);
  // floor of the firebox
  g.fillStyle = linear(g, 0, by1, 0, y1, [[0, '#2a1a12'], [1, '#4a2a1a']]);
  g.beginPath();
  g.moveTo(bx0, by1);
  g.lineTo(bx1, by1);
  g.lineTo(x + w, y1);
  g.lineTo(x, y1);
  g.fill();
  // soot + warm light from below
  g.fillStyle = linear(g, 0, y0, 0, y1, [[0, '#000000', 0.95], [0.45, '#000000', 0.4], [1, '#000000', 0]]);
  g.fillRect(x, y0, w, h);
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = radial(g, x + w / 2, y1 - h * 0.15, 0, w * 0.5, [[0, '#ff8030', 0.45], [1, '#ff8030', 0]]);
  g.fillRect(x, y0, w, h);
  g.restore();
  // back logs on the grate
  const gy = y1 - h * 0.2;
  log(g, x + w * 0.3, gy - h * 0.06, w * 0.44, h * 0.09, -0.08, s, '#4a3020');
  log(g, x + w * 0.55, gy - h * 0.1, w * 0.36, h * 0.08, 0.15, s, '#3a2418');
  // iron grate bars
  g.strokeStyle = css('#1a1410');
  g.lineWidth = 3 * s;
  for (let k = 0; k < 6; k++) {
    const gx = x + w * (0.25 + k * 0.1);
    g.beginPath();
    g.moveTo(gx, gy + h * 0.02);
    g.lineTo(gx, gy + h * 0.1);
    g.stroke();
  }
  g.fillStyle = css('#1a1410');
  g.fillRect(x + w * 0.22, gy + h * 0.02, w * 0.56, 3 * s);
}

function log(g, cx, cy, len, r, rot, s, col, charred = 0.4) {
  g.save();
  g.translate(cx, cy);
  g.rotate(rot);
  g.fillStyle = linear(g, 0, -r, 0, r, [[0, lighten(col, 0.25)], [0.4, col], [1, darken(col, 0.6)]]);
  roundRect(g, -len / 2, -r, len, r * 2, r * 0.6);
  g.fill();
  // bark texture
  g.strokeStyle = css(darken(col, 0.5), 0.7);
  g.lineWidth = 1 * s;
  for (let k = 0; k < 6; k++) {
    const yy = -r + (r * 2 * (k + 0.5)) / 6;
    g.beginPath();
    g.moveTo(-len / 2 + r * 0.6, yy);
    g.bezierCurveTo(-len * 0.1, yy + r * 0.15, len * 0.1, yy - r * 0.15, len / 2 - r, yy);
    g.stroke();
  }
  // charred top
  g.fillStyle = css('#120a06', charred);
  roundRect(g, -len / 2, -r, len, r * 0.8, r * 0.5);
  g.fill();
  // cut end with rings
  g.fillStyle = radial(g, len / 2 - r * 0.4, 0, 0, r, [[0, '#d8b080'], [0.7, '#a07850'], [1, '#5a3a20']]);
  g.beginPath();
  g.ellipse(len / 2 - r * 0.4, 0, r * 0.55, r * 0.95, 0, 0, TAU);
  g.fill();
  g.strokeStyle = css('#7a5030', 0.6);
  for (let k = 1; k < 3; k++) {
    g.beginPath();
    g.ellipse(len / 2 - r * 0.4, 0, r * 0.18 * k, r * 0.3 * k, 0, 0, TAU);
    g.stroke();
  }
  g.restore();
}

function drawFireplace(g, env, st) {
  const { s, rng } = env;
  const { fp, floorY } = st;
  const { fb } = fp;
  const sh = 16 * s;
  // painting above (gilded frame, landscape)
  drawPainting(g, env, st);
  // wall shadow
  g.save();
  g.shadowColor = 'rgba(20,10,0,0.4)';
  g.shadowBlur = 18 * s;
  g.shadowOffsetX = 6 * s;
  g.fillStyle = css('#efe6d2');
  g.fillRect(fp.x0, fp.top, fp.w, floorY - fp.top);
  g.restore();
  // surround (painted wood)
  g.fillStyle = linear(g, fp.x0, 0, fp.x1, 0, [[0, '#d8ccb2'], [0.3, '#f6efe0'], [1, '#d0c4a8']]);
  g.fillRect(fp.x0, fp.top, fp.w, floorY - fp.top);
  // pilasters
  const pw = fp.w * 0.13;
  for (const px of [fp.x0 + 6 * s, fp.x1 - 6 * s - pw]) {
    g.fillStyle = linear(g, px, 0, px + pw, 0, [[0, '#fffaf0'], [0.5, '#ece2cc'], [1, '#c8bca0']]);
    g.fillRect(px, fp.top + sh + 30 * s, pw, floorY - fp.top - sh - 30 * s);
    g.strokeStyle = css('#a89878', 0.6);
    g.lineWidth = 1.5 * s;
    for (let k = 1; k < 4; k++) {
      const fx = px + (pw * k) / 4;
      g.beginPath();
      g.moveTo(fx, fp.top + sh + 46 * s);
      g.lineTo(fx, floorY - 34 * s);
      g.stroke();
    }
    // capital and base blocks
    for (const [yy, hh] of [[fp.top + sh + 22 * s, 14 * s], [floorY - 26 * s, 22 * s]]) {
      g.fillStyle = linear(g, 0, yy, 0, yy + hh, [[0, '#fffaf0'], [1, '#c8bca0']]);
      g.fillRect(px - 4 * s, yy, pw + 8 * s, hh);
    }
  }
  // frieze carving: central oval plaque with garlands
  const fyc = fp.top + sh + (fb.y0 - fp.top - sh) * 0.5;
  g.fillStyle = linear(g, 0, fyc - 18 * s, 0, fyc + 18 * s, [[0, '#fffaf0'], [1, '#c8bca0']]);
  g.beginPath();
  g.ellipse(fp.cx, fyc, 30 * s, 17 * s, 0, 0, TAU);
  g.fill();
  g.strokeStyle = css('#a89878', 0.8);
  g.lineWidth = 1.5 * s;
  g.stroke();
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    g.fillStyle = css('#e8dcc4');
    g.beginPath();
    g.ellipse(fp.cx + Math.cos(a) * 9 * s, fyc + Math.sin(a) * 6 * s, 6 * s, 3 * s, a, 0, TAU);
    g.fill();
  }
  for (const sd of [-1, 1]) {
    g.strokeStyle = css('#b8a888', 0.9);
    g.lineWidth = 4 * s;
    g.beginPath();
    g.moveTo(fp.cx + sd * 34 * s, fyc - 6 * s);
    g.quadraticCurveTo(fp.cx + sd * fp.w * 0.2, fyc + 18 * s, fp.cx + sd * fp.w * 0.3, fyc - 8 * s);
    g.stroke();
    g.strokeStyle = css('#fffaf0', 0.8);
    g.lineWidth = 1.5 * s;
    g.stroke();
  }
  // glazed tile slips around the opening
  const tb = 26 * s;
  const tx0 = fb.x - tb, tx1 = fb.x + fb.w + tb, ty0 = fb.y0 - tb;
  g.fillStyle = css('#1a2a24');
  g.fillRect(tx0, ty0, tx1 - tx0, floorY - ty0);
  const ts = tb / 2;
  for (let yy = ty0; yy < floorY - 1; yy += ts) {
    for (let xx = tx0; xx < tx1 - 1; xx += ts) {
      if (xx > fb.x - 1 && xx < fb.x + fb.w && yy > fb.y0 - 1) continue;
      const c = mix('#2a5a4a', '#3a7a62', hash((xx / ts) | 0, (yy / ts) | 0));
      g.fillStyle = linear(g, xx, yy, xx + ts, yy + ts, [[0, lighten(c, 0.25)], [0.5, c], [1, darken(c, 0.3)]]);
      g.fillRect(xx + 0.7 * s, yy + 0.7 * s, ts - 1.4 * s, ts - 1.4 * s);
      g.fillStyle = css('#ffffff', 0.25);
      g.fillRect(xx + 2 * s, yy + 2 * s, ts * 0.3, 1 * s);
    }
  }
  // the opening (hole to the back layer), with a cast iron arch frame
  g.save();
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = '#000';
  g.fillRect(fb.x, fb.y0, fb.w, fb.h + 6 * s);
  g.restore();
  g.strokeStyle = css('#1a1612');
  g.lineWidth = 6 * s;
  g.strokeRect(fb.x - 3 * s, fb.y0 - 3 * s, fb.w + 6 * s, fb.h + 6 * s);
  g.strokeStyle = css('#5a5048', 0.6);
  g.lineWidth = 1.2 * s;
  g.strokeRect(fb.x - 5 * s, fb.y0 - 5 * s, fb.w + 10 * s, fb.h + 8 * s);
  // front logs + andirons (cover the base of the flames)
  const ly = fb.y1 - fb.h * 0.1;
  log(g, fb.x + fb.w * 0.42, ly - 4 * s, fb.w * 0.5, fb.h * 0.08, 0.06, s, '#5a3a22', 0.5);
  log(g, fb.x + fb.w * 0.62, ly - 2 * s, fb.w * 0.42, fb.h * 0.075, -0.1, s, '#4a3020', 0.55);
  for (const ax of [fb.x + fb.w * 0.2, fb.x + fb.w * 0.8]) {
    g.fillStyle = linear(g, ax - 6 * s, 0, ax + 6 * s, 0, [[0, '#f0d080'], [0.5, '#b88a30'], [1, '#5a3a08']]);
    g.fillRect(ax - 3 * s, fb.y1 - 30 * s, 6 * s, 30 * s);
    g.beginPath();
    g.arc(ax, fb.y1 - 33 * s, 7 * s, 0, TAU);
    g.fill();
    g.fillRect(ax - 9 * s, fb.y1 - 4 * s, 18 * s, 4 * s);
  }
  // mantel shelf
  const mx0 = fp.x0 - 18 * s, mx1 = fp.x1 + 18 * s;
  g.fillStyle = css('#000000', 0.25);
  g.fillRect(mx0 + 4 * s, fp.top + sh, mx1 - mx0, 10 * s);
  g.fillStyle = linear(g, 0, fp.top - 6 * s, 0, fp.top + sh, [[0, '#fffaf0'], [0.35, '#efe6d2'], [0.5, '#c8bca0'], [0.6, '#f6efe0'], [1, '#b8a888']]);
  g.fillRect(mx0, fp.top - 6 * s, mx1 - mx0, sh + 6 * s);
  g.fillStyle = linear(g, 0, fp.top + sh, 0, fp.top + sh + 16 * s, [[0, '#d8ccb0'], [1, '#a89878']]);
  g.fillRect(fp.x0 + 4 * s, fp.top + sh, fp.w - 8 * s, 10 * s);
  mantelItems(g, env, st, fp.top - 6 * s, mx0, mx1);
  // hearth slab on the floor
  const hy = floorY - 2 * s;
  const hw0 = fp.w * 1.08, hw1 = fp.w * 1.2, hd = 34 * s;
  g.fillStyle = linear(g, 0, hy, 0, hy + hd, [[0, '#7a7a72'], [1, '#5a5a54']]);
  g.beginPath();
  g.moveTo(fp.cx - hw0 / 2, hy);
  g.lineTo(fp.cx + hw0 / 2, hy);
  g.lineTo(fp.cx + hw1 / 2, hy + hd);
  g.lineTo(fp.cx - hw1 / 2, hy + hd);
  g.fill();
  g.save();
  g.clip();
  g.strokeStyle = css('#e8e8e0', 0.35);
  g.lineWidth = 1 * s;
  for (let k = 0; k < 7; k++) {
    g.beginPath();
    let px = fp.cx - hw1 / 2 + rng() * hw1, py = hy;
    g.moveTo(px, py);
    for (let j = 0; j < 5; j++) {
      px += rng.range(-20, 30) * s;
      py += hd / 5;
      g.lineTo(px, py);
    }
    g.stroke();
  }
  g.restore();
  g.fillStyle = css('#3a3a36');
  g.fillRect(fp.cx - hw1 / 2, hy + hd, hw1, 6 * s);
  // fire tools stand (left)
  const tx = fp.x0 - 30 * s, ty = floorY + 26 * s;
  if (tx > 0) {
    shadowEllipse(g, tx, ty, 26 * s, 6 * s, 0.5);
    g.fillStyle = css('#1e1a16');
    g.beginPath();
    g.ellipse(tx, ty - 2 * s, 18 * s, 5 * s, 0, 0, TAU);
    g.fill();
    g.strokeStyle = css('#2a2420');
    g.lineWidth = 4 * s;
    g.beginPath();
    g.moveTo(tx, ty - 2 * s);
    g.lineTo(tx, ty - 150 * s);
    g.stroke();
    g.strokeStyle = css('#c8a050');
    g.lineWidth = 3 * s;
    g.beginPath();
    g.arc(tx, ty - 158 * s, 8 * s, 0, TAU);
    g.stroke();
    for (const [dx, kind] of [[-9, 'poker'], [0, 'brush'], [9, 'shovel']]) {
      const x2 = tx + dx * s;
      g.strokeStyle = css('#2a2420');
      g.lineWidth = 2.5 * s;
      g.beginPath();
      g.moveTo(tx, ty - 138 * s);
      g.lineTo(x2, ty - 30 * s);
      g.stroke();
      g.fillStyle = css('#c8a050');
      g.beginPath();
      g.arc(tx + dx * 0.15 * s, ty - 136 * s, 3 * s, 0, TAU);
      g.fill();
      g.fillStyle = css(kind === 'brush' ? '#5a4030' : '#2a2420');
      if (kind === 'brush') roundRect(g, x2 - 5 * s, ty - 32 * s, 10 * s, 24 * s, 3 * s);
      else if (kind === 'shovel') roundRect(g, x2 - 6 * s, ty - 30 * s, 12 * s, 20 * s, 2 * s);
      else roundRect(g, x2 - 1.5 * s, ty - 30 * s, 3 * s, 22 * s, 1 * s);
      g.fill();
    }
  }
  // wicker log basket (right)
  const kx = fp.x1 + 8 * s, ky = floorY + 40 * s, kw = 70 * s, kh = 44 * s;
  shadowEllipse(g, kx + kw / 2, ky, kw * 0.7, 8 * s, 0.5);
  for (let i = 0; i < 4; i++) log(g, kx + kw * (0.3 + (i % 2) * 0.4), ky - kh - 4 * s - (i > 1 ? 12 * s : 0), kw * 0.6, 7 * s, 0.1 * (i - 1.5), s, '#7a5a3a', 0.1);
  g.fillStyle = linear(g, kx, 0, kx + kw, 0, [[0, '#8a6a3a'], [0.5, '#c8a060'], [1, '#6a4a22']]);
  g.beginPath();
  g.moveTo(kx, ky - kh);
  g.lineTo(kx + kw, ky - kh);
  g.lineTo(kx + kw * 0.92, ky);
  g.lineTo(kx + kw * 0.08, ky);
  g.fill();
  g.save();
  g.clip();
  g.strokeStyle = css('#5a3a18', 0.6);
  g.lineWidth = 1.2 * s;
  for (let yy = ky - kh; yy < ky; yy += 5 * s) {
    for (let xx = kx; xx < kx + kw; xx += 8 * s) {
      g.beginPath();
      g.moveTo(xx + ((yy / (5 * s)) % 2 ? 4 * s : 0), yy);
      g.quadraticCurveTo(xx + 4 * s, yy + 3 * s, xx + 8 * s, yy);
      g.stroke();
    }
  }
  g.restore();
  g.fillStyle = css('#a07a40');
  g.fillRect(kx - 2 * s, ky - kh - 3 * s, kw + 4 * s, 5 * s);
}

function mantelItems(g, env, st, y, mx0, mx1) {
  const { s, rng } = env;
  const { fp } = st;
  const w = mx1 - mx0;
  // candlesticks (left)
  for (const [f, hgt] of [[0.08, 70], [0.16, 56]]) {
    const x = mx0 + w * f;
    const h = hgt * s;
    g.fillStyle = linear(g, x - 10 * s, 0, x + 10 * s, 0, [[0, '#f0d080'], [0.45, '#c89a40'], [1, '#5a3a08']]);
    g.beginPath();
    g.ellipse(x, y - 2 * s, 11 * s, 3 * s, 0, 0, TAU);
    g.fill();
    g.beginPath();
    g.moveTo(x - 9 * s, y - 2 * s);
    g.quadraticCurveTo(x - 2 * s, y - 8 * s, x - 3 * s, y - h * 0.4);
    g.quadraticCurveTo(x - 6 * s, y - h * 0.48, x - 3 * s, y - h * 0.55);
    g.lineTo(x - 3 * s, y - h * 0.62);
    g.lineTo(x + 3 * s, y - h * 0.62);
    g.lineTo(x + 3 * s, y - h * 0.55);
    g.quadraticCurveTo(x + 6 * s, y - h * 0.48, x + 3 * s, y - h * 0.4);
    g.quadraticCurveTo(x + 2 * s, y - 8 * s, x + 9 * s, y - 2 * s);
    g.fill();
    g.fillRect(x - 7 * s, y - h * 0.64, 14 * s, 3 * s);
    g.fillStyle = linear(g, x - 4 * s, 0, x + 4 * s, 0, [[0, '#fffaf0'], [1, '#d8ccb0']]);
    g.fillRect(x - 4 * s, y - h, 8 * s, h * 0.36);
    g.fillStyle = css('#f4ecd8');
    g.beginPath();
    g.ellipse(x - 2 * s, y - h * 0.86, 2 * s, 5 * s, 0, 0, TAU);
    g.fill();
    g.strokeStyle = css('#222');
    g.lineWidth = 1 * s;
    g.beginPath();
    g.moveTo(x, y - h);
    g.lineTo(x, y - h - 4 * s);
    g.stroke();
    st.candles.push({ x, y: y - h - 3 * s, fh: 16 * s, fw: 4.5 * s, ph: rng() * TAU });
  }
  // mantel clock (centre-left)
  {
    const x = fp.cx - fp.w * 0.18, cw = 64 * s, ch = 52 * s;
    g.fillStyle = css('#000000', 0.25);
    g.fillRect(x - cw / 2 + 4 * s, y - ch + 4 * s, cw, ch);
    g.fillStyle = linear(g, x - cw / 2, 0, x + cw / 2, 0, [[0, '#3a1a0c'], [0.4, '#7a3e1e'], [1, '#2a1208']]);
    g.beginPath();
    g.moveTo(x - cw / 2, y);
    g.lineTo(x - cw / 2, y - ch * 0.55);
    g.bezierCurveTo(x - cw * 0.4, y - ch * 1.1, x + cw * 0.4, y - ch * 1.1, x + cw / 2, y - ch * 0.55);
    g.lineTo(x + cw / 2, y);
    g.fill();
    g.fillStyle = css('#c8a050');
    g.fillRect(x - cw / 2 - 3 * s, y - 5 * s, cw + 6 * s, 5 * s);
    g.fillStyle = radial(g, x, y - ch * 0.55, 0, 16 * s, [[0, '#fffaf0'], [0.8, '#ece2cc'], [1, '#c8a050']]);
    g.beginPath();
    g.arc(x, y - ch * 0.55, 16 * s, 0, TAU);
    g.fill();
    g.strokeStyle = css('#3a2a1a');
    g.lineWidth = 1 * s;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * TAU;
      g.beginPath();
      g.moveTo(x + Math.sin(a) * 12 * s, y - ch * 0.55 - Math.cos(a) * 12 * s);
      g.lineTo(x + Math.sin(a) * 14 * s, y - ch * 0.55 - Math.cos(a) * 14 * s);
      g.stroke();
    }
    g.lineWidth = 1.5 * s;
    g.beginPath();
    g.moveTo(x, y - ch * 0.55);
    g.lineTo(x + 6 * s, y - ch * 0.55 + 4 * s);
    g.moveTo(x, y - ch * 0.55);
    g.lineTo(x - 2 * s, y - ch * 0.55 - 10 * s);
    g.stroke();
  }
  // little porcelain dog figurine
  {
    const x = fp.cx + fp.w * 0.05, yy = y;
    g.fillStyle = linear(g, x - 10 * s, 0, x + 10 * s, 0, [[0, '#ffffff'], [1, '#c8c4bc']]);
    g.beginPath();
    g.ellipse(x, yy - 10 * s, 9 * s, 10 * s, 0, 0, TAU);
    g.fill();
    g.beginPath();
    g.arc(x + 1 * s, yy - 24 * s, 7 * s, 0, TAU);
    g.fill();
    g.fillStyle = css('#c86a3a');
    g.beginPath();
    g.ellipse(x - 6 * s, yy - 23 * s, 3 * s, 6 * s, 0.3, 0, TAU);
    g.ellipse(x + 8 * s, yy - 23 * s, 3 * s, 6 * s, -0.3, 0, TAU);
    g.fill();
    g.fillStyle = css('#222');
    g.fillRect(x - 2 * s, yy - 26 * s, 1.5 * s, 1.5 * s);
    g.fillRect(x + 3 * s, yy - 26 * s, 1.5 * s, 1.5 * s);
  }
  // framed photo
  {
    const x = fp.cx + fp.w * 0.17, fw = 36 * s, fh = 44 * s;
    g.fillStyle = css('#000000', 0.25);
    g.fillRect(x + 3 * s, y - fh + 3 * s, fw, fh);
    g.fillStyle = linear(g, x, y - fh, x + fw, y, [[0, '#e8e0d0'], [1, '#a8a090']]);
    g.fillRect(x, y - fh, fw, fh);
    g.fillStyle = linear(g, 0, y - fh, 0, y, [[0, '#a8c8e0'], [0.55, '#e8d8b0'], [1, '#c8a060']]);
    g.fillRect(x + 5 * s, y - fh + 5 * s, fw - 10 * s, fh - 10 * s);
    g.fillStyle = css('#3a5a8a');
    g.beginPath();
    g.arc(x + fw / 2, y - fh * 0.48, 5 * s, 0, TAU);
    g.fill();
    g.fillRect(x + fw / 2 - 5 * s, y - fh * 0.42, 10 * s, 12 * s);
  }
  // vase with flowers (right)
  {
    const x = mx0 + w * 0.82, vh = 48 * s, vw = 30 * s;
    // stems & blooms
    for (let k = 0; k < 9; k++) {
      const a = -Math.PI / 2 + (k / 8 - 0.5) * 1.6;
      const len = rng.range(40, 66) * s;
      const ex = x + Math.cos(a) * len, ey = y - vh + Math.sin(a) * len;
      g.strokeStyle = css('#4a7a3a');
      g.lineWidth = 1.5 * s;
      g.beginPath();
      g.moveTo(x, y - vh + 4 * s);
      g.quadraticCurveTo(x + Math.cos(a) * len * 0.3, y - vh - len * 0.5, ex, ey);
      g.stroke();
      g.fillStyle = css('#5a9a4a');
      g.beginPath();
      g.ellipse((x + ex) / 2 + 5 * s, (y - vh + ey) / 2, 6 * s, 2.5 * s, a + 0.8, 0, TAU);
      g.fill();
      const fc = rng.pick(['#f4d04a', '#f8f4f0', '#e85a6a', '#f08a3a', '#c86ad8']);
      for (let p = 0; p < 6; p++) {
        const pa = (p / 6) * TAU;
        g.fillStyle = css(fc);
        g.beginPath();
        g.ellipse(ex + Math.cos(pa) * 4 * s, ey + Math.sin(pa) * 4 * s, 4.5 * s, 2.6 * s, pa, 0, TAU);
        g.fill();
      }
      g.fillStyle = css(darken(fc, 0.5));
      g.beginPath();
      g.arc(ex, ey, 2.4 * s, 0, TAU);
      g.fill();
    }
    g.fillStyle = linear(g, x - vw / 2, 0, x + vw / 2, 0, [[0, '#1a3a6a'], [0.35, '#6a9ad8'], [1, '#0a1a3a']]);
    g.beginPath();
    g.moveTo(x - vw * 0.25, y - vh);
    g.lineTo(x + vw * 0.25, y - vh);
    g.quadraticCurveTo(x + vw * 0.2, y - vh * 0.75, x + vw * 0.5, y - vh * 0.45);
    g.quadraticCurveTo(x + vw * 0.6, y - vh * 0.1, x + vw * 0.3, y);
    g.lineTo(x - vw * 0.3, y);
    g.quadraticCurveTo(x - vw * 0.6, y - vh * 0.1, x - vw * 0.5, y - vh * 0.45);
    g.quadraticCurveTo(x - vw * 0.2, y - vh * 0.75, x - vw * 0.25, y - vh);
    g.fill();
    g.strokeStyle = css('#f4f0e8', 0.8);
    g.lineWidth = 1.2 * s;
    g.beginPath();
    g.moveTo(x - vw * 0.42, y - vh * 0.35);
    g.quadraticCurveTo(x, y - vh * 0.2, x + vw * 0.42, y - vh * 0.35);
    g.stroke();
  }
  // ivy trailing over the right end
  {
    const x = mx1 - 16 * s;
    g.fillStyle = linear(g, x - 12 * s, 0, x + 12 * s, 0, [[0, '#b0603a'], [1, '#6a3018']]);
    g.fillRect(x - 11 * s, y - 20 * s, 22 * s, 20 * s);
    for (let v = 0; v < 3; v++) {
      for (let d = 0; d < 90 * s; d += 7 * s) {
        const lx = x + 8 * s + v * 4 * s + Math.sin(d / (12 * s) + v) * 5 * s;
        const ly = y - 18 * s + d;
        g.fillStyle = css(rng() < 0.5 ? '#2e6a2e' : '#5a9a3a');
        g.beginPath();
        g.moveTo(lx, ly - 4 * s);
        g.lineTo(lx + 4 * s, ly);
        g.lineTo(lx, ly + 3 * s);
        g.lineTo(lx - 4 * s, ly);
        g.fill();
      }
    }
  }
}

function drawPainting(g, env, st) {
  const { s, rng } = env;
  const { fp } = st;
  const x = fp.px, y = fp.py, w = fp.pw, h = fp.ph;
  const fw = 16 * s;
  g.save();
  g.shadowColor = 'rgba(10,5,0,0.45)';
  g.shadowBlur = 16 * s;
  g.shadowOffsetX = 6 * s;
  g.shadowOffsetY = 10 * s;
  g.fillStyle = css('#a07a30');
  g.fillRect(x - fw, y - fw, w + fw * 2, h + fw * 2);
  g.restore();
  // gilded frame with bevels and beading
  g.fillStyle = linear(g, x - fw, y - fw, x + w + fw, y + h + fw, [[0, '#fff0b0'], [0.3, '#c89a40'], [0.6, '#e8c070'], [1, '#6a4a10']]);
  g.fillRect(x - fw, y - fw, w + fw * 2, h + fw * 2);
  g.fillStyle = linear(g, x, y, x + w, y + h, [[0, '#6a4a10'], [1, '#f0d080']]);
  g.fillRect(x - fw * 0.45, y - fw * 0.45, w + fw * 0.9, h + fw * 0.9);
  g.fillStyle = css('#fff0b0', 0.8);
  for (let k = 0; k < (w + h) * 2; k += 6 * s) {
    let px, py;
    if (k < w) { px = x + k; py = y - fw * 0.75; } else if (k < w + h) { px = x + w + fw * 0.75; py = y + k - w; } else if (k < 2 * w + h) { px = x + w - (k - w - h); py = y + h + fw * 0.75; } else { px = x - fw * 0.75; py = y + h - (k - 2 * w - h); }
    g.beginPath();
    g.arc(px, py, 1.4 * s, 0, TAU);
    g.fill();
  }
  // corner ornaments
  for (const [cx, cy] of [[x - fw * 0.5, y - fw * 0.5], [x + w + fw * 0.5, y - fw * 0.5], [x - fw * 0.5, y + h + fw * 0.5], [x + w + fw * 0.5, y + h + fw * 0.5]]) {
    g.fillStyle = radial(g, cx - 2 * s, cy - 2 * s, 0, fw * 0.8, [[0, '#fff4c0'], [1, '#8a6420']]);
    g.beginPath();
    g.arc(cx, cy, fw * 0.75, 0, TAU);
    g.fill();
  }
  // canvas: lake at sunset, hills, pines, sailboat
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  const hz = y + h * 0.56;
  g.fillStyle = linear(g, 0, y, 0, hz, [[0, '#5a6a9a'], [0.5, '#e8a07a'], [1, '#f8d890']]);
  g.fillRect(x, y, w, h);
  glow(g, x + w * 0.62, hz - h * 0.06, h * 0.3, '#fff0b0', 0.8);
  // painted clouds
  for (let i = 0; i < 14; i++) {
    g.fillStyle = css(rng() < 0.5 ? '#f8c8a0' : '#b88aa0', 0.5);
    g.beginPath();
    g.ellipse(x + rng() * w, y + rng() * h * 0.35, rng.range(10, 30) * s, rng.range(2, 5) * s, 0, 0, TAU);
    g.fill();
  }
  g.fillStyle = css('#6a6a9a');
  g.beginPath();
  g.moveTo(x, hz);
  for (let px = 0; px <= w; px += w / 10) g.lineTo(x + px, hz - h * (0.08 + 0.1 * Math.abs(Math.sin(px / w * 5 + 1))));
  g.lineTo(x + w, hz);
  g.fill();
  g.fillStyle = linear(g, 0, hz, 0, y + h, [[0, '#f0c890'], [0.4, '#8a90b0'], [1, '#3a4a6a']]);
  g.fillRect(x, hz, w, h);
  g.strokeStyle = css('#fff0c0', 0.6);
  g.lineWidth = 1 * s;
  for (let k = 0; k < 12; k++) {
    const yy = hz + 4 * s + k * 3 * s;
    const ww = (12 - k) * 2.2 * s;
    g.beginPath();
    g.moveTo(x + w * 0.62 - ww, yy);
    g.lineTo(x + w * 0.62 + ww, yy);
    g.stroke();
  }
  // pines left & right
  for (const [px, n] of [[x + w * 0.04, 4], [x + w * 0.88, 3]]) {
    for (let k = 0; k < n; k++) {
      const tx = px + k * w * 0.04, th = h * rng.range(0.35, 0.55);
      g.fillStyle = css('#1e3426');
      g.beginPath();
      g.moveTo(tx, hz + h * 0.1 - th);
      g.lineTo(tx + th * 0.22, hz + h * 0.1);
      g.lineTo(tx - th * 0.22, hz + h * 0.1);
      g.fill();
    }
  }
  g.fillStyle = css('#2a3a22');
  g.fillRect(x, hz + h * 0.08, w * 0.2, h);
  // sailboat
  const bx = x + w * 0.4, by = hz + h * 0.14;
  g.fillStyle = css('#5a3a2a');
  g.beginPath();
  g.moveTo(bx - 12 * s, by);
  g.lineTo(bx + 12 * s, by);
  g.lineTo(bx + 8 * s, by + 4 * s);
  g.lineTo(bx - 8 * s, by + 4 * s);
  g.fill();
  g.fillStyle = css('#fff4e0');
  g.beginPath();
  g.moveTo(bx, by - 2 * s);
  g.lineTo(bx, by - 26 * s);
  g.lineTo(bx + 11 * s, by - 2 * s);
  g.fill();
  g.beginPath();
  g.moveTo(bx - 1 * s, by - 2 * s);
  g.lineTo(bx - 1 * s, by - 20 * s);
  g.lineTo(bx - 9 * s, by - 2 * s);
  g.fill();
  // brush texture & varnish
  for (let i = 0; i < 300; i++) {
    g.fillStyle = css(rng() < 0.5 ? '#000000' : '#ffffff', 0.05);
    g.fillRect(x + rng() * w, y + rng() * h, rng.range(2, 6) * s, 1 * s);
  }
  g.fillStyle = linear(g, x, y, x + w, y + h, [[0, '#ffffff', 0.1], [0.4, '#ffffff', 0], [1, '#000000', 0.2]]);
  g.fillRect(x, y, w, h);
  g.restore();
  // brass picture light above
  g.fillStyle = linear(g, 0, y - fw - 18 * s, 0, y - fw - 6 * s, [[0, '#f0d080'], [1, '#6a4a10']]);
  roundRect(g, fp.cx - w * 0.25, y - fw - 18 * s, w * 0.5, 10 * s, 5 * s);
  g.fill();
  g.fillRect(fp.cx - 2 * s, y - fw - 10 * s, 4 * s, 10 * s);
}

// ===================================================================== clock

function drawClockInterior(g, env, st) {
  const { s } = env;
  const gc = st.gc;
  if (gc.x0 > env.W) return;
  const d = clockDoor(st, s);
  g.fillStyle = linear(g, d.x, 0, d.x + d.w, 0, [[0, '#1a0c06'], [0.5, '#3a2010'], [1, '#140804']]);
  g.fillRect(d.x - 4 * s, d.y - 4 * s, d.w + 8 * s, d.h + 8 * s);
  // weights on chains
  for (const f of [0.22, 0.5, 0.78]) {
    const wx = d.x + d.w * f;
    g.strokeStyle = css('#a08040');
    g.lineWidth = 1 * s;
    g.setLineDash([2 * s, 1.5 * s]);
    g.beginPath();
    g.moveTo(wx, d.y);
    g.lineTo(wx, d.y + d.h * 0.25);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = linear(g, wx - 6 * s, 0, wx + 6 * s, 0, [[0, '#fff0b0'], [0.4, '#c89a40'], [1, '#5a3a08']]);
    roundRect(g, wx - 6 * s, d.y + d.h * 0.25, 12 * s, d.h * 0.26, 3 * s);
    g.fill();
  }
}

function clockDoor(st, s) {
  const gc = st.gc;
  const hood = 190 * s;
  return { x: gc.x0 + gc.w * 0.25, y: gc.top + hood + 30 * s, w: gc.w * 0.5, h: 230 * s };
}

function drawGrandfatherClock(g, env, st) {
  const { s } = env;
  const gc = st.gc;
  const { x0, w, top, bot } = gc;
  const cx = gc.cx;
  const MAH = '#5a2414', MAH_L = '#8a3e22', MAH_D = '#2a0e06';
  const hood = 190 * s;
  shadowEllipse(g, cx, bot, w * 0.9, 12 * s, 0.5);
  g.save();
  g.shadowColor = 'rgba(10,5,0,0.45)';
  g.shadowBlur = 16 * s;
  g.shadowOffsetX = 8 * s;
  g.fillStyle = css(MAH);
  g.fillRect(x0 + w * 0.12, top + hood, w * 0.76, bot - top - hood);
  g.restore();
  const wood = (x, y, ww, hh) => {
    g.fillStyle = linear(g, x, 0, x + ww, 0, [[0, MAH_D], [0.3, MAH_L], [0.6, MAH], [1, MAH_D]]);
    g.fillRect(x, y, ww, hh);
  };
  // trunk
  wood(x0 + w * 0.12, top + hood, w * 0.76, bot - top - hood);
  // base plinth with bracket feet
  wood(x0, bot - 110 * s, w, 104 * s);
  g.strokeStyle = css('#c8783a', 0.35);
  g.lineWidth = 1.5 * s;
  g.strokeRect(x0 + 10 * s, bot - 98 * s, w - 20 * s, 78 * s);
  g.fillStyle = css(MAH_D);
  g.fillRect(x0 - 4 * s, bot - 10 * s, 18 * s, 10 * s);
  g.fillRect(x0 + w - 14 * s, bot - 10 * s, 18 * s, 10 * s);
  g.fillStyle = linear(g, 0, bot - 118 * s, 0, bot - 106 * s, [[0, MAH_L], [1, MAH_D]]);
  g.fillRect(x0 - 4 * s, bot - 118 * s, w + 8 * s, 10 * s);
  // hood
  wood(x0, top + 30 * s, w, hood - 30 * s);
  g.fillStyle = linear(g, 0, top + hood - 12 * s, 0, top + hood, [[0, MAH_L], [1, MAH_D]]);
  g.fillRect(x0 - 5 * s, top + hood - 12 * s, w + 10 * s, 12 * s);
  // broken pediment with finials
  g.fillStyle = css(MAH);
  for (const sd of [-1, 1]) {
    g.beginPath();
    g.moveTo(cx + sd * (w / 2 + 6 * s), top + 34 * s);
    g.quadraticCurveTo(cx + sd * w * 0.4, top - 10 * s, cx + sd * w * 0.12, top + 2 * s);
    g.lineTo(cx + sd * w * 0.12, top + 16 * s);
    g.quadraticCurveTo(cx + sd * w * 0.36, top + 8 * s, cx + sd * (w / 2 - 4 * s), top + 34 * s);
    g.fill();
  }
  g.fillStyle = linear(g, x0 - 6 * s, 0, x0 + w + 6 * s, 0, [[0, MAH_D], [0.4, MAH_L], [1, MAH_D]]);
  g.fillRect(x0 - 6 * s, top + 30 * s, w + 12 * s, 8 * s);
  for (const fx of [x0 + 4 * s, cx, x0 + w - 4 * s]) {
    g.fillStyle = radial(g, fx - 2 * s, top - 4 * s, 0, 9 * s, [[0, '#fff0b0'], [1, '#8a6420']]);
    g.beginPath();
    g.arc(fx, top - (fx === cx ? 8 : -22) * s, 5 * s, 0, TAU);
    g.fill();
    g.fillRect(fx - 2 * s, top - (fx === cx ? 4 : -26) * s, 4 * s, 8 * s);
  }
  // columns on the hood
  for (const px of [x0 + 6 * s, x0 + w - 14 * s]) {
    g.fillStyle = linear(g, px, 0, px + 8 * s, 0, [[0, '#f0d080'], [1, '#6a4a10']]);
    g.fillRect(px, top + 44 * s, 8 * s, hood - 60 * s);
  }
  // brass dial with arched moon-phase
  const dx = cx, dw = w * 0.66, dTop = top + 46 * s, dH = hood - 70 * s;
  g.fillStyle = linear(g, dx - dw / 2, dTop, dx + dw / 2, dTop + dH, [[0, '#fff0b0'], [0.5, '#c89a40'], [1, '#7a5418']]);
  g.beginPath();
  g.moveTo(dx - dw / 2, dTop + dH);
  g.lineTo(dx - dw / 2, dTop + dw * 0.4);
  g.arc(dx, dTop + dw * 0.4, dw / 2, Math.PI, 0);
  g.lineTo(dx + dw / 2, dTop + dH);
  g.fill();
  // moon dial
  g.save();
  g.beginPath();
  g.arc(dx, dTop + dw * 0.42, dw * 0.38, Math.PI, 0);
  g.closePath();
  g.clip();
  g.fillStyle = css('#1e3a7a');
  g.fillRect(dx - dw / 2, dTop, dw, dw);
  g.fillStyle = css('#ffffff', 0.9);
  for (let k = 0; k < 8; k++) g.fillRect(dx + Math.cos(k * 2.3) * dw * 0.3, dTop + dw * 0.42 - Math.abs(Math.sin(k * 1.7)) * dw * 0.3, 1.2 * s, 1.2 * s);
  g.fillStyle = radial(g, dx - dw * 0.12, dTop + dw * 0.28, 0, dw * 0.14, [[0, '#fff8e0'], [1, '#e8c880']]);
  g.beginPath();
  g.arc(dx - dw * 0.12, dTop + dw * 0.3, dw * 0.12, 0, TAU);
  g.fill();
  g.restore();
  // chapter ring
  const R = dw * 0.4, dcy = dTop + dH - R - 6 * s;
  g.fillStyle = radial(g, dx, dcy, 0, R, [[0, '#fbf6ea'], [0.85, '#efe6d0'], [1, '#c8b890']]);
  g.beginPath();
  g.arc(dx, dcy, R, 0, TAU);
  g.fill();
  g.strokeStyle = css('#2a1a0a');
  g.lineWidth = 0.8 * s;
  g.beginPath();
  g.arc(dx, dcy, R * 0.92, 0, TAU);
  g.arc(dx, dcy, R * 0.7, 0, TAU);
  g.stroke();
  g.fillStyle = css('#2a1a0a');
  g.font = `${Math.max(6, R * 0.22)}px ${SERIF}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const roman = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    if (R > 18 * s) g.fillText(roman[k], dx + Math.sin(a) * R * 0.8, dcy - Math.cos(a) * R * 0.8);
    g.fillRect(dx + Math.sin(a) * R * 0.94 - 0.6 * s, dcy - Math.cos(a) * R * 0.94 - 0.6 * s, 1.2 * s, 1.2 * s);
  }
  gc.dial = { x: dx, y: dcy, r: R * 0.85 };
  // hood glass glare
  g.fillStyle = css('#ffffff', 0.08);
  g.beginPath();
  g.moveTo(dx - dw / 2, dTop + dH);
  g.lineTo(dx - dw * 0.1, dTop);
  g.lineTo(dx + dw * 0.05, dTop);
  g.lineTo(dx - dw * 0.35, dTop + dH);
  g.fill();
  // trunk door with glass window (hole to the back layer)
  const d = clockDoor(st, s);
  gc.door = d;
  g.fillStyle = linear(g, d.x - 10 * s, 0, d.x + d.w + 10 * s, 0, [[0, MAH_L], [1, MAH_D]]);
  roundRect(g, d.x - 10 * s, d.y - 12 * s, d.w + 20 * s, d.h + 24 * s, 6 * s);
  g.fill();
  g.save();
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = '#000';
  g.beginPath();
  g.moveTo(d.x, d.y + d.h);
  g.lineTo(d.x, d.y + d.w / 2);
  g.arc(d.x + d.w / 2, d.y + d.w / 2, d.w / 2, Math.PI, 0);
  g.lineTo(d.x + d.w, d.y + d.h);
  g.closePath();
  g.fill();
  g.restore();
  g.fillStyle = css('#ffffff', 0.07);
  g.fillRect(d.x + d.w * 0.15, d.y + d.w * 0.2, d.w * 0.12, d.h * 0.8);
  g.fillStyle = css('#c8a050');
  g.fillRect(d.x + d.w + 3 * s, d.y + d.h * 0.5, 3 * s, 10 * s);
  // grain sheen
  g.fillStyle = css('#ffffff', 0.06);
  g.fillRect(x0 + w * 0.22, top + hood, 2 * s, bot - top - hood - 110 * s);
}

// ===================================================================== furniture

function drawFloorLamp(g, env, st) {
  const { s } = env;
  const L = st.lamp;
  shadowEllipse(g, L.x, L.base, 50 * s, 10 * s, 0.5);
  g.fillStyle = linear(g, L.x - 26 * s, 0, L.x + 26 * s, 0, [[0, '#5a3a08'], [0.4, '#f0d080'], [1, '#4a2a04']]);
  g.beginPath();
  g.ellipse(L.x, L.base - 4 * s, 26 * s, 7 * s, 0, 0, TAU);
  g.fill();
  g.fillRect(L.x - 26 * s, L.base - 8 * s, 52 * s, 4 * s);
  const poleTop = L.shadeY + L.sh * 0.4;
  g.fillStyle = linear(g, L.x - 3 * s, 0, L.x + 3 * s, 0, [[0, '#7a5418'], [0.4, '#fff0b0'], [1, '#5a3a08']]);
  g.fillRect(L.x - 2.5 * s, poleTop, 5 * s, L.base - poleTop - 6 * s);
  for (const yy of [L.base - 60 * s, (L.base + poleTop) / 2]) {
    g.beginPath();
    g.ellipse(L.x, yy, 5 * s, 3 * s, 0, 0, TAU);
    g.fill();
  }
  // drum shade
  const tw = L.sw * 0.82, bw = L.sw, y0 = L.shadeY, y1 = L.shadeY + L.sh;
  g.fillStyle = linear(g, L.x - bw / 2, 0, L.x + bw / 2, 0, [[0, '#c8b08a'], [0.35, '#fff4dc'], [0.7, '#f0dcb8'], [1, '#b8986a']]);
  g.beginPath();
  g.moveTo(L.x - tw / 2, y0);
  g.lineTo(L.x + tw / 2, y0);
  g.lineTo(L.x + bw / 2, y1);
  g.lineTo(L.x - bw / 2, y1);
  g.closePath();
  g.fill();
  g.save();
  g.clip();
  g.strokeStyle = css('#a8906a', 0.25);
  g.lineWidth = 0.8 * s;
  for (let k = -10; k <= 10; k++) {
    g.beginPath();
    g.moveTo(L.x + (k * tw) / 20, y0);
    g.lineTo(L.x + (k * bw) / 20, y1);
    g.stroke();
  }
  g.restore();
  g.fillStyle = css('#8a6a40');
  g.fillRect(L.x - tw / 2, y0 - 1.5 * s, tw, 3 * s);
  g.fillRect(L.x - bw / 2, y1 - 1.5 * s, bw, 3 * s);
  g.fillStyle = css('#fff8e0');
  g.beginPath();
  g.ellipse(L.x, y1, bw / 2 - 2 * s, 6 * s, 0, 0, Math.PI);
  g.fill();
  // pull chain
  g.strokeStyle = css('#c8a050');
  g.lineWidth = 1 * s;
  g.beginPath();
  g.moveTo(L.x + 8 * s, y1);
  g.lineTo(L.x + 8 * s, y1 + 26 * s);
  g.stroke();
  g.fillStyle = css('#c8a050');
  g.beginPath();
  g.arc(L.x + 8 * s, y1 + 28 * s, 2.5 * s, 0, TAU);
  g.fill();
  // finial
  g.beginPath();
  g.arc(L.x, y0 - 6 * s, 4 * s, 0, TAU);
  g.fill();
}

function drawArmchair(g, env, st) {
  const { s, rng } = env;
  const { ac } = st;
  const w = ac.w, cx = ac.cx, b = ac.base;
  const V = '#2f5d62', VL = '#5a9a9a', VD = '#122a2e';
  shadowEllipse(g, cx, b, w * 0.62, 18 * s, 0.55);
  // legs
  for (const [lx, lw] of [[-0.36, 1], [0.36, 1], [-0.28, 0.7], [0.28, 0.7]]) {
    g.fillStyle = linear(g, cx + lx * w - 6 * s, 0, cx + lx * w + 6 * s, 0, [[0, '#7a4a24'], [1, '#2a1408']]);
    g.beginPath();
    g.moveTo(cx + lx * w - 6 * s * lw, b - 30 * s);
    g.lineTo(cx + lx * w + 6 * s * lw, b - 30 * s);
    g.lineTo(cx + lx * w + 3 * s * lw, b - (lw < 1 ? 8 : 0) * s);
    g.lineTo(cx + lx * w - 3 * s * lw, b - (lw < 1 ? 8 : 0) * s);
    g.fill();
  }
  const velvet = (x0, x1, y0, y1) => linear(g, x0, y0, x1, y1, [[0, VL], [0.35, V], [1, VD]]);
  // back with wings
  const bt = b - w * 1.12, bTop = bt;
  g.fillStyle = velvet(cx - w * 0.4, cx + w * 0.4, bTop, b);
  g.beginPath();
  g.moveTo(cx - w * 0.34, b - w * 0.4);
  g.lineTo(cx - w * 0.36, bTop + w * 0.14);
  g.bezierCurveTo(cx - w * 0.3, bTop - w * 0.04, cx - w * 0.12, bTop + w * 0.02, cx, bTop - w * 0.02);
  g.bezierCurveTo(cx + w * 0.12, bTop + w * 0.02, cx + w * 0.3, bTop - w * 0.04, cx + w * 0.36, bTop + w * 0.14);
  g.lineTo(cx + w * 0.34, b - w * 0.4);
  g.closePath();
  g.fill();
  // tufting: diamond pleats + buttons
  g.save();
  g.clip();
  const bw = w * 0.12;
  for (let r = 0; r < 6; r++) {
    for (let c = -3; c <= 3; c++) {
      const px = cx + c * bw + (r % 2 ? bw / 2 : 0), py = bTop + w * 0.12 + r * bw * 0.9;
      g.strokeStyle = css(VD, 0.45);
      g.lineWidth = 1.2 * s;
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(px + bw / 2, py + bw * 0.9);
      g.moveTo(px, py);
      g.lineTo(px - bw / 2, py + bw * 0.9);
      g.stroke();
      g.fillStyle = radial(g, px, py, 0, bw * 0.45, [[0, VD, 0.5], [1, VD, 0]]);
      g.fillRect(px - bw / 2, py - bw / 2, bw, bw);
      g.fillStyle = css(VL);
      g.beginPath();
      g.arc(px - 0.5 * s, py - 0.5 * s, 2.2 * s, 0, TAU);
      g.fill();
    }
  }
  g.restore();
  // wings
  for (const sd of [-1, 1]) {
    g.fillStyle = sd < 0 ? velvet(cx - w * 0.5, cx - w * 0.3, bTop, b) : linear(g, cx + w * 0.3, 0, cx + w * 0.5, 0, [[0, V], [0.6, VL], [1, V]]);
    g.beginPath();
    g.moveTo(cx + sd * w * 0.33, bTop + w * 0.12);
    g.bezierCurveTo(cx + sd * w * 0.5, bTop + w * 0.08, cx + sd * w * 0.52, bTop + w * 0.3, cx + sd * w * 0.47, b - w * 0.6);
    g.lineTo(cx + sd * w * 0.34, b - w * 0.55);
    g.closePath();
    g.fill();
    g.strokeStyle = css(VD, 0.5);
    g.lineWidth = 1.5 * s;
    g.stroke();
  }
  // seat cushion
  g.fillStyle = linear(g, 0, b - w * 0.5, 0, b - w * 0.3, [[0, VL], [0.5, V], [1, VD]]);
  roundRect(g, cx - w * 0.36, b - w * 0.48, w * 0.72, w * 0.18, 14 * s);
  g.fill();
  // seat front / skirt
  g.fillStyle = linear(g, 0, b - w * 0.32, 0, b - 26 * s, [[0, V], [1, VD]]);
  roundRect(g, cx - w * 0.42, b - w * 0.33, w * 0.84, w * 0.33 - 26 * s, 10 * s);
  g.fill();
  // piping
  g.strokeStyle = css(VL, 0.7);
  g.lineWidth = 2 * s;
  g.beginPath();
  g.moveTo(cx - w * 0.4, b - w * 0.32);
  g.lineTo(cx + w * 0.4, b - w * 0.32);
  g.stroke();
  // rolled arms
  for (const sd of [-1, 1]) {
    const ax = cx + sd * w * 0.42;
    g.fillStyle = linear(g, ax - w * 0.09, 0, ax + w * 0.09, 0, sd < 0 ? [[0, VD], [0.5, V], [1, VL]] : [[0, VL], [0.4, V], [1, VD]]);
    roundRect(g, ax - w * 0.09, b - w * 0.62, w * 0.18, w * 0.62 - 26 * s, 16 * s);
    g.fill();
    // scroll face
    g.fillStyle = radial(g, ax - sd * 3 * s, b - w * 0.58, 0, w * 0.1, [[0, VL], [1, V]]);
    g.beginPath();
    g.ellipse(ax, b - w * 0.56, w * 0.1, w * 0.075, 0, 0, TAU);
    g.fill();
    g.strokeStyle = css(VD, 0.6);
    g.lineWidth = 1.5 * s;
    g.beginPath();
    for (let a = 0; a < TAU * 1.6; a += 0.2) {
      const r = (w * 0.07 * a) / (TAU * 1.6);
      g.lineTo(ax + Math.cos(a) * r, b - w * 0.56 + Math.sin(a) * r * 0.75);
    }
    g.stroke();
  }
  // cushion (needlepoint) leaning on the back
  {
    const px = cx - w * 0.06, py = b - w * 0.62, r = w * 0.17;
    g.save();
    g.translate(px, py);
    g.rotate(-0.2);
    g.fillStyle = linear(g, -r, -r, r, r, [[0, '#f4e0b8'], [1, '#a88858']]);
    g.beginPath();
    g.moveTo(-r, -r);
    g.quadraticCurveTo(0, -r * 0.8, r, -r);
    g.quadraticCurveTo(r * 0.8, 0, r, r);
    g.quadraticCurveTo(0, r * 0.8, -r, r);
    g.quadraticCurveTo(-r * 0.8, 0, -r, -r);
    g.fill();
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      g.fillStyle = css('#c8483a', 0.85);
      g.beginPath();
      g.ellipse(Math.cos(a) * r * 0.32, Math.sin(a) * r * 0.32, r * 0.25, r * 0.13, a, 0, TAU);
      g.fill();
    }
    g.fillStyle = css('#2a4a6a');
    g.beginPath();
    g.arc(0, 0, r * 0.16, 0, TAU);
    g.fill();
    g.strokeStyle = css('#4a7a4a', 0.8);
    g.lineWidth = 2 * s;
    g.strokeRect(-r * 0.78, -r * 0.78, r * 1.56, r * 1.56);
    g.restore();
  }
  // knitted throw over the right arm
  {
    const ax = cx + w * 0.42;
    const tx0 = ax - w * 0.12, tx1 = ax + w * 0.11;
    const ty0 = b - w * 0.66, ty1 = b - w * 0.12;
    g.fillStyle = linear(g, tx0, 0, tx1, 0, [[0, '#d8ccb0'], [0.5, '#f4ecd8'], [1, '#b8ac90']]);
    g.beginPath();
    g.moveTo(tx0, ty0 + 6 * s);
    g.quadraticCurveTo((tx0 + tx1) / 2, ty0 - 8 * s, tx1, ty0 + 6 * s);
    g.lineTo(tx1 + 4 * s, ty1);
    g.quadraticCurveTo((tx0 + tx1) / 2, ty1 + 10 * s, tx0 - 2 * s, ty1 - 4 * s);
    g.closePath();
    g.fill();
    g.save();
    g.clip();
    g.strokeStyle = css('#a89878', 0.5);
    g.lineWidth = 1 * s;
    for (let yy = ty0; yy < ty1 + 10 * s; yy += 7 * s) {
      g.beginPath();
      for (let xx = tx0 - 4 * s; xx < tx1 + 6 * s; xx += 6 * s) {
        g.lineTo(xx, yy);
        g.lineTo(xx + 3 * s, yy + 4 * s);
      }
      g.stroke();
    }
    g.fillStyle = css('#a8483a', 0.6);
    g.fillRect(tx0 - 4 * s, ty1 - 30 * s, tx1 - tx0 + 10 * s, 4 * s);
    g.restore();
    g.strokeStyle = css('#e8dcc0');
    g.lineWidth = 1.5 * s;
    for (let xx = tx0; xx < tx1 + 3 * s; xx += 4 * s) {
      g.beginPath();
      g.moveTo(xx, ty1 - 2 * s + ((xx - tx0) / (tx1 - tx0)) * 6 * s);
      g.lineTo(xx + rng.range(-1, 1) * s, ty1 + 12 * s);
      g.stroke();
    }
  }
}

function drawCatBed(g, env, st) {
  const { s } = env;
  const c = st.cat;
  const r = c.r;
  shadowEllipse(g, c.x, c.y + 6 * s, r * 1.3, r * 0.35, 0.55);
  // plaid cushion
  g.save();
  g.beginPath();
  g.ellipse(c.x, c.y, r * 1.2, r * 0.42, 0, 0, TAU);
  g.clip();
  g.fillStyle = css('#8a2a24');
  g.fillRect(c.x - r * 1.3, c.y - r, r * 2.6, r * 2);
  g.strokeStyle = css('#1e2a4a', 0.6);
  g.lineWidth = 5 * s;
  for (let k = -6; k <= 6; k++) {
    g.beginPath();
    g.moveTo(c.x + k * 14 * s, c.y - r);
    g.lineTo(c.x + k * 14 * s + r * 0.4, c.y + r);
    g.stroke();
  }
  g.strokeStyle = css('#e8c870', 0.5);
  g.lineWidth = 1.5 * s;
  for (let k = -4; k <= 4; k++) {
    g.beginPath();
    g.moveTo(c.x - r * 1.3, c.y + k * 8 * s);
    g.lineTo(c.x + r * 1.3, c.y + k * 8 * s);
    g.stroke();
  }
  g.fillStyle = radial(g, c.x - r * 0.3, c.y - r * 0.2, 0, r * 1.4, [[0, '#ffffff', 0.15], [1, '#000000', 0.4]]);
  g.fillRect(c.x - r * 1.3, c.y - r, r * 2.6, r * 2);
  g.restore();
  g.fillStyle = css('#3a0c08', 0.6);
  g.beginPath();
  g.ellipse(c.x, c.y - r * 0.04, r * 0.95, r * 0.26, 0, 0, TAU);
  g.fill();
}

function drawCat(g, env, st) {
  const { s, t } = env;
  const c = st.cat;
  const r = c.r * 0.82;
  const br = 1 + 0.035 * Math.sin(t * 1.7);
  const x = c.x, y = c.y - r * 0.12;
  const O = env.nc('#d8843a'), OL = env.nc('#f4b46a'), OD = env.nc('#8a4a1a'), CR = env.nc('#f6e8d0');
  g.save();
  // tail wrapped around the front, tip flicks now and then
  const flick = Math.sin(c.tail * Math.PI * 3) * c.tail;
  g.lineCap = 'round';
  g.strokeStyle = css(O);
  g.lineWidth = r * 0.2;
  g.beginPath();
  g.moveTo(x + r * 0.8, y + r * 0.05);
  g.quadraticCurveTo(x + r * 0.7, y + r * 0.42, x, y + r * 0.42);
  g.quadraticCurveTo(x - r * 0.55, y + r * 0.42, x - r * 0.75 + flick * r * 0.15, y + r * 0.22 - flick * r * 0.15);
  g.stroke();
  g.strokeStyle = css(OD, 0.7);
  g.lineWidth = r * 0.06;
  for (let k = 0; k < 5; k++) {
    const px = x + r * 0.5 - k * r * 0.25;
    g.beginPath();
    g.moveTo(px, y + r * 0.34);
    g.lineTo(px - r * 0.03, y + r * 0.5);
    g.stroke();
  }
  // body (breathing)
  g.save();
  g.translate(x + r * 0.1, y + r * 0.3);
  g.scale(1, br);
  g.fillStyle = radial(g, -r * 0.2, -r * 0.55, 0, r * 1.2, [[0, OL], [0.55, O], [1, OD]]);
  g.beginPath();
  g.ellipse(0, -r * 0.3, r * 0.85, r * 0.5, 0, 0, TAU);
  g.fill();
  // tabby stripes
  g.save();
  g.clip();
  g.strokeStyle = css(OD, 0.55);
  g.lineWidth = r * 0.07;
  for (let k = -3; k <= 3; k++) {
    g.beginPath();
    g.moveTo(k * r * 0.22, -r * 0.82);
    g.quadraticCurveTo(k * r * 0.26 + r * 0.06, -r * 0.4, k * r * 0.2, r * 0.1);
    g.stroke();
  }
  g.restore();
  g.restore();
  // head tucked at the left end
  const hx = x - r * 0.62, hy = y - r * 0.02;
  // ears
  const tw = c.ear * Math.sin(c.ear * 20) * 0.25;
  for (const [ex, rot] of [[-0.18, -0.35 + tw], [0.2, 0.25]]) {
    g.save();
    g.translate(hx + ex * r, hy - r * 0.26);
    g.rotate(rot);
    g.fillStyle = css(O);
    g.beginPath();
    g.moveTo(-r * 0.12, 0);
    g.lineTo(0, -r * 0.26);
    g.lineTo(r * 0.12, 0);
    g.fill();
    g.fillStyle = css(env.nc('#e8a0a0'));
    g.beginPath();
    g.moveTo(-r * 0.06, -r * 0.02);
    g.lineTo(0, -r * 0.17);
    g.lineTo(r * 0.06, -r * 0.02);
    g.fill();
    g.restore();
  }
  g.fillStyle = radial(g, hx - r * 0.08, hy - r * 0.12, 0, r * 0.4, [[0, OL], [0.7, O], [1, OD]]);
  g.beginPath();
  g.ellipse(hx, hy, r * 0.32, r * 0.27, -0.1, 0, TAU);
  g.fill();
  g.strokeStyle = css(OD, 0.6);
  g.lineWidth = r * 0.04;
  for (const dx of [-0.08, 0, 0.08]) {
    g.beginPath();
    g.moveTo(hx + dx * r, hy - r * 0.26);
    g.lineTo(hx + dx * r * 0.8, hy - r * 0.14);
    g.stroke();
  }
  // muzzle, closed eyes, nose
  g.fillStyle = css(CR);
  g.beginPath();
  g.ellipse(hx - r * 0.04, hy + r * 0.12, r * 0.15, r * 0.09, 0, 0, TAU);
  g.fill();
  g.strokeStyle = css(env.nc('#3a1a08'));
  g.lineWidth = r * 0.025;
  for (const ex of [-0.15, 0.08]) {
    g.beginPath();
    g.arc(hx + ex * r, hy - r * 0.02, r * 0.06, 0.2, Math.PI - 0.2);
    g.stroke();
  }
  g.fillStyle = css(env.nc('#d87a7a'));
  g.beginPath();
  g.moveTo(hx - r * 0.07, hy + r * 0.06);
  g.lineTo(hx - r * 0.01, hy + r * 0.06);
  g.lineTo(hx - r * 0.04, hy + r * 0.1);
  g.fill();
  g.strokeStyle = css('#ffffff', 0.6);
  g.lineWidth = 0.7 * s;
  for (const sd of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      g.beginPath();
      g.moveTo(hx - r * 0.04 + sd * r * 0.08, hy + r * 0.12);
      g.lineTo(hx - r * 0.04 + sd * r * 0.34, hy + r * (0.06 + k * 0.06));
      g.stroke();
    }
  }
  // white paw under the chin
  g.fillStyle = css(CR);
  g.beginPath();
  g.ellipse(hx + r * 0.08, hy + r * 0.3, r * 0.15, r * 0.07, 0, 0, TAU);
  g.fill();
  // warm fire rim light on the right side
  const fl = st.fl;
  glowEllipse(g, x + r * 0.7, y + r * 0.02, r * 0.4, r * 0.4, '#ff9040', 0.22 * fl);
  g.restore();
}

function drawFig(g, env, st) {
  const { s, rng } = env;
  const p = st.plant;
  const x = p.x, y = p.y;
  shadowEllipse(g, x, y, 80 * s, 16 * s, 0.5);
  const ph = 80 * s;
  // trunk with a couple of side branches
  const trunk = (t) => [x + Math.sin(t * 2.4) * 10 * s, y - ph + 10 * s - t * 330 * s];
  g.strokeStyle = css('#5a4030');
  g.lineCap = 'round';
  g.lineWidth = 8 * s;
  g.beginPath();
  for (let i = 0; i <= 12; i++) g.lineTo(...trunk(i / 12));
  g.stroke();
  const leaves = [];
  const n = 44;
  for (let i = 0; i < n; i++) {
    const t = 0.18 + (i / n) * 0.82;
    const [bx, by] = trunk(t);
    const sd = i % 2 ? 1 : -1;
    const reach = rng.range(10, 46) * s * (1.1 - t * 0.5);
    const a = -Math.PI / 2 + sd * rng.range(0.35, 1.35) * (1.1 - t * 0.4);
    const lx = bx + sd * reach, ly = by + rng.range(-8, 8) * s;
    leaves.push({ bx, by, x: lx, y: ly, a, l: rng.range(44, 64) * s * (1.05 - t * 0.35), back: rng() < 0.35 });
  }
  leaves.sort((a, b) => b.back - a.back);
  for (const l of leaves) {
    g.strokeStyle = css('#4a6a2a');
    g.lineWidth = 2 * s;
    g.beginPath();
    g.moveTo(l.bx, l.by);
    g.quadraticCurveTo((l.bx + l.x) / 2, l.y - 6 * s, l.x, l.y);
    g.stroke();
    g.save();
    g.translate(l.x, l.y);
    g.rotate(l.a + Math.PI / 2);
    const lw = l.l * 0.62;
    const base = l.back ? '#2a5a2a' : '#3a7a32';
    g.fillStyle = linear(g, -lw / 2, 0, lw / 2, 0, [[0, darken(base, 0.25)], [0.5, lighten(base, 0.2)], [1, darken(base, 0.35)]]);
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(-lw * 0.6, -l.l * 0.2, -lw * 0.65, -l.l * 0.9, 0, -l.l);
    g.bezierCurveTo(lw * 0.65, -l.l * 0.9, lw * 0.6, -l.l * 0.2, 0, 0);
    g.fill();
    g.strokeStyle = css('#a8d080', 0.5);
    g.lineWidth = 1.2 * s;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -l.l * 0.95);
    g.stroke();
    g.lineWidth = 0.7 * s;
    for (let k = 1; k < 5; k++) {
      for (const sd of [-1, 1]) {
        g.beginPath();
        g.moveTo(0, -l.l * k * 0.19);
        g.quadraticCurveTo(sd * lw * 0.2, -l.l * (k * 0.19 + 0.04), sd * lw * 0.36, -l.l * (k * 0.19 + 0.1));
        g.stroke();
      }
    }
    g.restore();
  }
  const pw = 92 * s;
  g.fillStyle = linear(g, x - pw / 2, 0, x + pw / 2, 0, [[0, '#a8a49c'], [0.3, '#fbf8f0'], [1, '#8a867e']]);
  g.beginPath();
  g.moveTo(x - pw / 2, y - ph);
  g.lineTo(x + pw / 2, y - ph);
  g.quadraticCurveTo(x + pw * 0.5, y - ph * 0.2, x + pw * 0.36, y);
  g.lineTo(x - pw * 0.36, y);
  g.quadraticCurveTo(x - pw * 0.5, y - ph * 0.2, x - pw / 2, y - ph);
  g.fill();
  g.fillStyle = css('#2a4a8a', 0.85);
  g.fillRect(x - pw * 0.49, y - ph * 0.7, pw * 0.98, 8 * s);
  g.fillRect(x - pw * 0.47, y - ph * 0.55, pw * 0.94, 3 * s);
  g.fillStyle = css('#3a2a1a');
  g.beginPath();
  g.ellipse(x, y - ph, pw / 2, 8 * s, 0, 0, TAU);
  g.fill();
}
