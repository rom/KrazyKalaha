// Dance club at night (game-night edition).
// back = walls, stage with velvet curtain, bar with bottles, unlit neon tubes
// ("KRAZY KALAHA", "DANCE" and a seed-board logo); mid = LED dance floor, DJ,
// singer, guitarist and dancers; top = sweeping spotlights, mirror ball and
// its reflections, neon glow (with a seed hopping pit to pit), haze. Lights
// pulse with opts.beat.

import { css, mix, lighten, darken, linear, radial, glow, glowEllipse, lightCone, makeSprite, drawSprite, roundRect } from './kit.js';

const BEAM_COLORS = ['#ff3aa8', '#30e0ff', '#ffb030', '#a050ff', '#ff5040', '#40ffa0'];
const NEON_FONT = '"Brush Script MT", "Segoe Script", "Lucida Handwriting", "Snell Roundhand", cursive';
const NEON_SANS = '"Arial Rounded MT Bold", "Varela Round", "Trebuchet MS", "Helvetica Neue", Arial, sans-serif';

export default {
  id: 'club',
  name: { en: 'Club', sv: 'Klubben' },
  mood: 'night',
  vignette: 0.7,

  setup(env) {
    const { W, H, s, rng, cx } = env;
    const portrait = H > W;
    const st = { portrait };
    st.stageBack = H * (portrait ? 0.44 : 0.5);
    st.stageFront = st.stageBack + 50 * s;
    st.floorY = st.stageFront + 34 * s;
    st.stageW = Math.min(W * 0.92, 900 * s);
    st.curtainTop = H * 0.2;
    st.trussY = H * 0.06;
    st.vy = H * 0.38;
    st.ball = portrait
      ? { x: cx + W * 0.28, y: st.curtainTop + 70 * s, r: 34 * s, a: 0 }
      : { x: cx + Math.min(W * 0.2, 400 * s), y: H * 0.13, r: 42 * s, a: 0 };
    st.beats = 0;
    st.lastBeat = 0;
    st.pulse = 0;
    // spotlights hanging from the truss
    st.spots = [];
    const ns = portrait ? 4 : 6;
    for (let i = 0; i < ns; i++) {
      st.spots.push({
        x: cx + (i - (ns - 1) / 2) * Math.min(W / ns, 300 * s), c: BEAM_COLORS[i % BEAM_COLORS.length],
        ph: rng() * 6, sp: rng.range(0.35, 0.7), amp: rng.range(0.35, 0.6),
      });
    }
    // mirror-ball reflections scattered on walls and ceiling
    st.dots = [];
    for (let i = 0; i < Math.round(160 * env.pm); i++) {
      st.dots.push({ u: rng(), y: rng.range(0, st.floorY), r: rng.range(1.5, 4) * s, c: rng.pick(['#ffffff', '#ffe0f0', '#d0f0ff']), tw: rng() * 6 });
    }
    // band on stage
    st.band = [
      { kind: 'dj', x: cx - st.stageW * 0.3 },
      { kind: 'singer', x: cx },
      { kind: 'guitar', x: cx + st.stageW * 0.28 },
    ];
    // dancers: back row smaller, front row larger; couples mixed with solos
    st.dancers = [];
    const rows = [[st.floorY + 50 * s, 0.82, portrait ? 3 : 6], [st.floorY + 120 * s, 1, portrait ? 2 : 5]];
    for (const [y, sc, n] of rows) {
      for (let i = 0; i < n; i++) {
        const span = Math.min(W * 0.95, 1700 * s);
        const x = cx - span / 2 + ((i + 0.5) / n) * span + rng.range(-30, 30) * s;
        st.dancers.push({
          x, y: y + rng.range(-10, 10) * s, h: 170 * s * sc * rng.range(0.9, 1.08), ph: rng() * 6,
          style: rng.int(0, 2), dress: rng() < 0.5, dir: rng.sign(), rim: rng.pick(BEAM_COLORS),
        });
      }
    }
    // haze banks
    st.haze = [];
    for (let i = 0; i < 5; i++) st.haze.push({ x: rng() * W, y: rng.range(0.2, 0.7) * H, r: rng.range(300, 600) * s, v: rng.range(-10, 10) * s, c: rng.pick(BEAM_COLORS) });

    // neon signs: glow sprites are baked once
    st.neon = [];
    const signW = Math.min(W * 0.6, 560 * s);
    st.neon.push(makeNeonText(env, 'KRAZY KALAHA', cx, st.curtainTop - 70 * s, signW, '#ff3aa8', 0, NEON_SANS, false));
    if (!portrait) {
      const lx = cx - Math.min(W * 0.36, 760 * s);
      st.neon.push(makeNeonText(env, 'Dance', lx, H * 0.2, 240 * s, '#30e0ff', 1.7));
      st.logo = makeNeonBoard(env, lx, H * 0.36, 100 * s);
      st.neon.push(st.logo);
    }
    return st;
  },

  bake(g, env, st) {
    const { W, H, s, cx } = env;
    // back wall: deep wine with vertical acoustic panels
    g.fillStyle = linear(g, 0, 0, 0, st.floorY, [[0, '#120818'], [0.5, '#2a0c24'], [1, '#3a1028']]);
    g.fillRect(0, 0, W, H);
    for (let x = (cx % (90 * s)) - 90 * s; x < W; x += 90 * s) {
      g.fillStyle = linear(g, x, 0, x + 90 * s, 0, [[0, '#ffffff', 0.03], [0.5, '#000000', 0], [1, '#000000', 0.25]]);
      g.fillRect(x, st.trussY, 90 * s, st.stageBack - st.trussY);
    }
    // ceiling truss
    g.strokeStyle = css('#3a3a44');
    g.lineWidth = 3 * s;
    for (const dy of [0, 22 * s]) {
      g.beginPath();
      g.moveTo(0, st.trussY + dy);
      g.lineTo(W, st.trussY + dy);
      g.stroke();
    }
    g.lineWidth = 1.5 * s;
    for (let x = 0; x < W; x += 22 * s) {
      g.beginPath();
      g.moveTo(x, st.trussY);
      g.lineTo(x + 22 * s, st.trussY + 22 * s);
      g.stroke();
    }
    // stage curtain (red velvet folds) with valance
    const sx0 = cx - st.stageW / 2, sx1 = cx + st.stageW / 2;
    const ct = st.curtainTop, cb = st.stageBack;
    for (let x = sx0; x < sx1; x += 26 * s) {
      g.fillStyle = linear(g, x, 0, x + 26 * s, 0, [[0, '#3a0610'], [0.35, '#a8182c'], [0.55, '#d82a40'], [1, '#4a0812']]);
      g.fillRect(x, ct, 26.5 * s, cb - ct);
    }
    g.fillStyle = linear(g, 0, ct, 0, cb, [[0, '#000000', 0.5], [0.3, '#000000', 0], [1, '#000000', 0.45]]);
    g.fillRect(sx0, ct, sx1 - sx0, cb - ct);
    // valance swags
    const sw = (sx1 - sx0) / Math.max(3, Math.round((sx1 - sx0) / (150 * s)));
    for (let x = sx0; x < sx1 - 1; x += sw) {
      g.fillStyle = linear(g, 0, ct - 10 * s, 0, ct + 50 * s, [[0, '#6a0a1a'], [0.7, '#c8203a'], [1, '#4a0612']]);
      g.beginPath();
      g.moveTo(x, ct - 10 * s);
      g.lineTo(x + sw, ct - 10 * s);
      g.quadraticCurveTo(x + sw / 2, ct + 80 * s, x, ct - 10 * s);
      g.fill();
      g.fillStyle = css('#e8b84a');
      for (let k = 0; k < 10; k++) {
        const t = k / 9;
        g.fillRect(x + sw * t - 1 * s, ct - 10 * s + Math.sin(t * Math.PI) * 45 * s, 2 * s, 8 * s);
      }
    }
    g.fillStyle = css('#2a0410');
    g.fillRect(sx0 - 10 * s, ct - 20 * s, sx1 - sx0 + 20 * s, 14 * s);
    // spotlight pool on the curtain behind the singer
    glowEllipse(g, cx, cb - 120 * s, 200 * s, 180 * s, '#ff9070', 0.45);
    // stage platform
    g.fillStyle = linear(g, 0, st.stageBack, 0, st.stageFront, [[0, '#1a0e14'], [1, '#3a2a30']]);
    g.beginPath();
    g.moveTo(sx0, st.stageBack);
    g.lineTo(sx1, st.stageBack);
    g.lineTo(sx1 + 40 * s, st.stageFront);
    g.lineTo(sx0 - 40 * s, st.stageFront);
    g.fill();
    g.fillStyle = linear(g, 0, st.stageFront, 0, st.floorY, [[0, '#0c0608'], [1, '#05020a']]);
    g.fillRect(sx0 - 40 * s, st.stageFront, sx1 - sx0 + 80 * s, st.floorY - st.stageFront);
    // footlights along the stage edge
    for (let x = sx0 - 20 * s; x < sx1 + 30 * s; x += 46 * s) {
      g.fillStyle = css('#ffd890');
      g.fillRect(x, st.stageFront + 4 * s, 10 * s, 4 * s);
      glow(g, x + 5 * s, st.stageFront + 4 * s, 26 * s, '#ffb050', 0.6);
    }
    // instruments / mic stand / amp silhouettes
    g.fillStyle = css('#0a0408');
    roundRect(g, cx + st.stageW * 0.08, st.stageBack - 60 * s, 70 * s, 54 * s, 4 * s);
    g.fill();
    g.fillStyle = css('#2a2028');
    for (let k = 0; k < 6; k++) for (let j = 0; j < 4; j++) {
      g.beginPath();
      g.arc(cx + st.stageW * 0.08 + 12 * s + k * 9.5 * s, st.stageBack - 50 * s + j * 11 * s, 2.5 * s, 0, Math.PI * 2);
      g.fill();
    }
    // bar on the right with backlit shelves
    drawBar(g, env, st);
    // lounge on the left: booths with candles
    drawLounge(g, env, st);
    // unlit neon tubes (the glow is added on top)
    for (const n of st.neon) drawSprite(g, n.tube, n.x, n.y);
    // dance floor base: dark glossy grid
    const fy = st.floorY;
    g.fillStyle = linear(g, 0, fy, 0, H, [[0, '#0e0812'], [1, '#05030a']]);
    g.fillRect(0, fy, W, H - fy);
    floorGrid(env, st, (q) => {
      g.strokeStyle = css('#3a2a4a', 0.7);
      g.lineWidth = Math.max(0.6, s);
      g.beginPath();
      g.moveTo(q[0][0], q[0][1]);
      for (let k = 1; k < 4; k++) g.lineTo(q[k][0], q[k][1]);
      g.closePath();
      g.stroke();
    });
    // reflection of the stage on the glossy floor
    g.fillStyle = linear(g, 0, fy, 0, fy + 200 * s, [[0, '#ff6080', 0.18], [1, '#ff6080', 0]]);
    g.fillRect(sx0, fy, sx1 - sx0, 200 * s);
    env.grade(g);
  },

  update(dt, env, st) {
    const { W } = env;
    // beat: from the music if wired, otherwise an internal 116 bpm pulse
    let b = env.beat();
    if (!b) b = Math.pow(1 - ((env.t * 116 / 60) % 1), 3);
    if (b > 0.8 && st.lastBeat <= 0.8) st.beats++;
    st.lastBeat = b;
    st.pulse = b;
    st.ball.a += dt * 0.5;
    for (const d of st.dots) d.u = (d.u + dt * 0.012) % 1;
    for (const h of st.haze) {
      h.x += h.v * dt;
      if (h.x < -h.r) h.x = W + h.r;
      if (h.x > W + h.r) h.x = -h.r;
    }
  },

  drawMid(g, env, st) {
    const { s, t } = env;
    const b = st.pulse;
    // LED dance floor tiles
    let i = 0;
    floorGrid(env, st, (q, col, row) => {
      i++;
      const h = hash(col * 31 + row * 17 + st.beats * 7);
      if (h < 0.55) return;
      const c = BEAM_COLORS[(((col + row + st.beats) % 6) + 6) % 6];
      g.fillStyle = css(c, (0.2 + 0.45 * b) * (h - 0.35));
      g.beginPath();
      g.moveTo(q[0][0], q[0][1]);
      for (let k = 1; k < 4; k++) g.lineTo(q[k][0], q[k][1]);
      g.closePath();
      g.fill();
    });
    // the band
    for (const m of st.band) drawMusician(g, m, st.stageBack + 4 * s, s, t, b, env);
    // dancers
    for (const d of st.dancers) drawDancer(g, d, s, t, b, env);
  },

  drawTop(g, env, st) {
    const { W, H, s, t } = env;
    const b = st.pulse;
    // spotlight beams sweeping from the truss
    for (const sp of st.spots) {
      const a = Math.sin(t * sp.sp + sp.ph) * sp.amp;
      lightCone(g, sp.x, st.trussY + 20 * s, a, H * 0.95, 0.12, sp.c, 0.1 + 0.18 * b);
      glow(g, sp.x, st.trussY + 22 * s, 30 * s, sp.c, 0.6 + 0.4 * b, true);
      g.fillStyle = css('#1a1a20');
      roundRect(g, sp.x - 12 * s, st.trussY + 4 * s, 24 * s, 20 * s, 4 * s);
      g.fill();
      // pool of light on the floor
      const fx = sp.x - Math.sin(a) * H * 0.75;
      glowEllipse(g, fx, H * 0.9, 140 * s, 40 * s, sp.c, 0.25 + 0.3 * b);
    }
    // haze catching the light
    if (env.quality > 0) {
      for (const h of st.haze) glowEllipse(g, h.x, h.y, h.r, h.r * 0.45, h.c, 0.05 + 0.04 * b);
    }
    // mirror-ball reflections drifting across the room
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const d of st.dots) {
      const x = d.u * (W + 40 * s) - 20 * s;
      const a = 0.35 + 0.35 * Math.sin(t * 3 + d.tw);
      g.fillStyle = css(d.c, a);
      g.beginPath();
      g.ellipse(x, d.y, d.r, d.r * 0.6, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
    // mirror ball
    drawMirrorBall(g, st.ball, s, t, b);
    // neon signs with flicker
    for (const n of st.neon) {
      let a = 0.85 + 0.15 * b;
      if (n.flicker && Math.sin(t * 1.3 + n.flicker) > 0.97) a *= 0.3 + 0.5 * Math.abs(Math.sin(t * 40));
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = a;
      drawSprite(g, n.glow, n.x, n.y);
      g.restore();
    }
    // a glowing seed sown pit to pit around the neon board, one hop per beat
    if (st.logo) {
      const L = st.logo, n = L.pits.length;
      const i = st.beats % n, j = (i + 1) % n;
      const k = Math.min(1, (1 - b) * 1.6);
      const p0 = L.pits[i], p1 = L.pits[j];
      const x = L.x + p0[0] + (p1[0] - p0[0]) * k, y = L.y + p0[1] + (p1[1] - p0[1]) * k - Math.sin(k * Math.PI) * L.size * 0.18;
      glow(g, x, y, L.size * 0.2, '#ffe040', 0.9, true);
      glow(g, L.x + p1[0], L.y + p1[1], L.size * 0.22, '#ffb030', 0.25 * k);
    }
  },
};

/** Deterministic hash in [0,1). */
function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** Iterate the dance-floor tiles in perspective: cb(quad, col, row). */
function floorGrid(env, st, cb) {
  const { W, H, s, cx } = env;
  const vy = st.vy, fy = st.floorY;
  const Zf = 10, f = (fy - vy) * Zf;
  const Tw = (80 * s) / (fy - vy);
  const Zmin = f / (H - vy + 1);
  const xr = ((W / 2) * Zf) / f + Tw;
  const proj = (X, Z) => [cx + (f * X) / Z, vy + f / Z];
  let row = 0;
  for (let Z = Zf; Z > Zmin - Tw; Z -= Tw, row++) {
    const Z1 = Math.max(Zmin * 0.9, Z - Tw);
    let col = Math.floor(-xr / Tw);
    for (let X = col * Tw; X < xr; X += Tw, col++) cb([proj(X, Z), proj(X + Tw, Z), proj(X + Tw, Z1), proj(X, Z1)], col, row);
  }
}

function drawBar(g, env, st) {
  const { W, s, rng, cx } = env;
  const x0 = Math.max(cx + st.stageW / 2 + 70 * s, cx + Math.min(W * 0.32, 640 * s));
  if (x0 > W - 40 * s) return;
  const top = st.curtainTop + 10 * s, bot = st.stageBack + 20 * s;
  // mirrored back bar with backlight
  g.fillStyle = linear(g, 0, top, 0, bot, [[0, '#2a1020'], [1, '#4a1a2a']]);
  g.fillRect(x0, top, W - x0, bot - top);
  glowEllipse(g, (x0 + W) / 2, (top + bot) / 2, (W - x0) * 0.7, (bot - top) * 0.6, '#ff9040', 0.35);
  // shelves with bottles
  for (let k = 0; k < 3; k++) {
    const sy = top + (bot - top) * (0.3 + k * 0.3);
    g.fillStyle = css('#ffd0a0', 0.8);
    g.fillRect(x0, sy, W - x0, 3 * s);
    glowEllipse(g, (x0 + W) / 2, sy + 2 * s, (W - x0) * 0.6, 10 * s, '#ffb060', 0.5);
    for (let x = x0 + 10 * s; x < W - 10 * s; x += rng.range(14, 22) * s) {
      const h = rng.range(36, 58) * s, w = rng.range(9, 14) * s;
      const c = rng.pick(['#c87a20', '#3a8a3a', '#e8d0a0', '#8a2a1a', '#2a5a8a', '#e8a030']);
      g.fillStyle = css(c, 0.85);
      roundRect(g, x, sy - h * 0.7, w, h * 0.7, 3 * s);
      g.fill();
      g.fillRect(x + w * 0.35, sy - h, w * 0.3, h * 0.32);
      g.fillStyle = css(lighten(c, 0.6), 0.6);
      g.fillRect(x + 2 * s, sy - h * 0.65, 2 * s, h * 0.5);
      g.fillStyle = css('#f4ecd8', 0.7);
      g.fillRect(x + 1 * s, sy - h * 0.45, w - 2 * s, h * 0.18);
    }
  }
  // bar counter with LED strip
  const ct = bot + 10 * s, cb = st.floorY + 60 * s;
  g.fillStyle = linear(g, 0, ct, 0, cb, [[0, '#2a1a20'], [1, '#0a0408']]);
  g.fillRect(x0 - 30 * s, ct, W - x0 + 40 * s, cb - ct);
  g.fillStyle = css('#4a2a30');
  g.fillRect(x0 - 40 * s, ct - 10 * s, W - x0 + 50 * s, 12 * s);
  g.fillStyle = css('#30e0ff');
  g.fillRect(x0 - 30 * s, ct + 4 * s, W - x0 + 40 * s, 2 * s);
  glowEllipse(g, (x0 + W) / 2, ct + 5 * s, (W - x0) * 0.7, 18 * s, '#30e0ff', 0.6);
  // stools
  for (let x = x0; x < W; x += 90 * s) {
    g.fillStyle = css('#05020a');
    g.fillRect(x - 2 * s, cb - 90 * s, 4 * s, 90 * s);
    roundRect(g, x - 22 * s, cb - 100 * s, 44 * s, 12 * s, 6 * s);
    g.fill();
    g.fillRect(x - 16 * s, cb - 4 * s, 32 * s, 4 * s);
  }
  // cocktail glasses on the counter
  for (let x = x0 + 30 * s; x < W - 20 * s; x += rng.range(70, 140) * s) {
    g.strokeStyle = css('#ffffff', 0.6);
    g.lineWidth = 1.2 * s;
    g.beginPath();
    g.moveTo(x - 9 * s, ct - 26 * s);
    g.lineTo(x, ct - 14 * s);
    g.lineTo(x + 9 * s, ct - 26 * s);
    g.moveTo(x, ct - 14 * s);
    g.lineTo(x, ct - 10 * s);
    g.stroke();
    g.fillStyle = css(rng.pick(['#ff4080', '#30c0ff', '#ffd040']), 0.8);
    g.beginPath();
    g.moveTo(x - 7 * s, ct - 24 * s);
    g.lineTo(x, ct - 16 * s);
    g.lineTo(x + 7 * s, ct - 24 * s);
    g.fill();
  }
}

function drawLounge(g, env, st) {
  const { s, cx, W } = env;
  const x1 = Math.min(cx - st.stageW / 2 - 70 * s, cx - Math.min(W * 0.32, 640 * s));
  if (x1 < 40 * s) return;
  const y = st.stageBack + 10 * s;
  // booth backs
  for (let x = x1 - 200 * s; x > -200 * s; x -= 220 * s) {
    g.fillStyle = linear(g, 0, y - 80 * s, 0, y + 40 * s, [[0, '#5a1030'], [1, '#2a0818']]);
    roundRect(g, x, y - 80 * s, 190 * s, 120 * s, 30 * s);
    g.fill();
    g.strokeStyle = css('#8a2a4a', 0.6);
    g.lineWidth = 2 * s;
    for (let k = 1; k < 5; k++) {
      g.beginPath();
      g.moveTo(x + k * 38 * s, y - 70 * s);
      g.lineTo(x + k * 38 * s, y + 30 * s);
      g.stroke();
    }
    // small table with a candle
    const tx = x + 95 * s, ty = y + 40 * s;
    g.fillStyle = css('#0a0408');
    g.beginPath();
    g.ellipse(tx, ty, 50 * s, 12 * s, 0, 0, Math.PI * 2);
    g.fill();
    g.fillRect(tx - 3 * s, ty, 6 * s, 50 * s);
    g.fillStyle = css('#ff9040', 0.9);
    g.fillRect(tx - 5 * s, ty - 14 * s, 10 * s, 12 * s);
    glow(g, tx, ty - 12 * s, 50 * s, '#ff8030', 0.7);
  }
}

/** Neon text: a dim tube sprite for the back layer and a glow sprite for the top. */
function makeNeonText(env, text, x, y, maxW, color, flicker, family = NEON_FONT, italic = true) {
  const { s, dpr } = env;
  const style = italic ? 'italic 700' : '700';
  const probe = document.createElement('canvas').getContext('2d');
  let fs = 120 * s;
  probe.font = `${style} ${fs}px ${family}`;
  const tw = probe.measureText(text).width;
  if (tw > maxW) fs *= maxW / tw;
  const w = maxW + fs, h = fs * 1.9;
  const draw = (lit) => (g) => {
    g.font = `${style} ${fs}px ${family}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    if (lit) {
      g.shadowColor = css(color);
      g.shadowBlur = fs * 0.35 * dpr;
      g.strokeStyle = css(color);
      g.lineWidth = fs * 0.07;
      g.strokeText(text, 0, 0);
      g.shadowBlur = fs * 0.12 * dpr;
      g.strokeText(text, 0, 0);
      g.shadowBlur = 0;
      g.strokeStyle = css(lighten(color, 0.75));
      g.lineWidth = fs * 0.025;
      g.strokeText(text, 0, 0);
    } else {
      g.strokeStyle = css(darken(color, 0.6));
      g.lineWidth = fs * 0.06;
      g.strokeText(text, 0, 0);
    }
  };
  // backing board
  const tube = makeSprite(w, h, w / 2, h / 2, dpr, (g) => {
    g.fillStyle = css('#000000', 0.35);
    roundRect(g, -w / 2 + fs * 0.3, -h / 2 + fs * 0.3, w - fs * 0.6, h - fs * 0.6, fs * 0.2);
    g.fill();
    draw(false)(g);
  });
  const glowSp = makeSprite(w, h, w / 2, h / 2, dpr, draw(true));
  return { tube, glow: glowSp, x, y, flicker };
}

/**
 * Neon kalaha board logo: rounded board outline, two rows of six pits and a
 * store at each end, with a few seeds lit inside. pits[] (relative to x, y)
 * is the sowing order used by the hopping-seed animation in drawTop.
 */
function makeNeonBoard(env, x, y, size) {
  const { dpr } = env;
  const bw = size * 2.2, bh = size * 0.8;
  const w = bw + size * 0.8, h = bh + size * 1.2;
  const pr = size * 0.07;
  const pits = [];
  for (let k = 0; k < 6; k++) pits.push([-bw * 0.27 + (k / 5) * bw * 0.54, bh * 0.19]);
  pits.push([bw * 0.42, 0]);
  for (let k = 5; k >= 0; k--) pits.push([-bw * 0.27 + (k / 5) * bw * 0.54, -bh * 0.19]);
  pits.push([-bw * 0.42, 0]);
  const path = (g) => {
    g.beginPath();
    roundRect(g, -bw / 2, -bh / 2, bw, bh, bh * 0.45);
    for (const [px, py] of pits) {
      const store = Math.abs(px) > bw * 0.38;
      g.moveTo(px + pr * (store ? 0.9 : 1), py);
      if (store) g.ellipse(px, py, pr * 0.9, bh * 0.28, 0, 0, Math.PI * 2);
      else g.arc(px, py, pr, 0, Math.PI * 2);
    }
  };
  const seeds = (g, lit) => {
    g.fillStyle = css(lit ? '#ffe8a0' : '#5a4a20');
    for (const [px, py, c] of [[pits[1][0], pits[1][1], 0], [pits[3][0], pits[3][1], 1], [pits[9][0], pits[9][1], 1], [pits[6][0], pits[6][1] - 6, 0], [pits[6][0], pits[6][1] + 6, 0]]) {
      g.beginPath();
      g.arc(px + c * 2, py, pr * 0.38, 0, Math.PI * 2);
      g.fill();
    }
  };
  const tube = makeSprite(w, h, w / 2, h / 2, dpr, (g) => {
    g.fillStyle = css('#000000', 0.35);
    roundRect(g, -w / 2 + size * 0.15, -h / 2 + size * 0.15, w - size * 0.3, h - size * 0.3, size * 0.2);
    g.fill();
    path(g);
    g.strokeStyle = css('#5a2a10');
    g.lineWidth = size * 0.045;
    g.stroke();
    seeds(g, false);
  });
  const glowSp = makeSprite(w, h, w / 2, h / 2, dpr, (g) => {
    path(g);
    g.shadowColor = css('#ff9a30');
    g.shadowBlur = size * 0.22 * dpr;
    g.strokeStyle = css('#ff9a30');
    g.lineWidth = size * 0.045;
    g.stroke();
    g.shadowBlur = 0;
    g.strokeStyle = css('#ffe8c0');
    g.lineWidth = size * 0.016;
    g.stroke();
    g.shadowColor = css('#ffd040');
    g.shadowBlur = size * 0.15 * dpr;
    seeds(g, true);
  });
  return { tube, glow: glowSp, x, y, flicker: 4.2, pits, size };
}

function drawMirrorBall(g, ball, s, t, b) {
  const { x, y, r } = ball;
  g.strokeStyle = css('#888890');
  g.lineWidth = 1.5 * s;
  g.beginPath();
  g.moveTo(x, 0);
  g.lineTo(x, y - r);
  g.stroke();
  g.fillStyle = radial(g, x - r * 0.3, y - r * 0.3, 0, r * 1.2, [[0, '#d8d8e8'], [0.6, '#707088'], [1, '#202030']]);
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  // facets: latitude rows, longitude columns rotating
  const rows = 10, cols = 16;
  for (let i = 0; i < rows; i++) {
    const lat = -Math.PI / 2 + ((i + 0.5) / rows) * Math.PI;
    const cy = y + Math.sin(lat) * r;
    const rr = Math.cos(lat) * r;
    const fh = (Math.PI / rows) * r * Math.cos(lat) * 0.85 + 0.5;
    for (let j = 0; j < cols; j++) {
      const lon = ball.a + (j / cols) * Math.PI * 2;
      const z = Math.cos(lon);
      if (z < 0.05) continue;
      const fx = x + Math.sin(lon) * rr;
      const fw = (Math.PI * 2 / cols) * rr * z * 0.85;
      const v = hash(i * 37 + j * 11 + Math.floor(ball.a * 3));
      const lum = 0.35 + 0.65 * z * (0.5 + 0.5 * Math.sin(lon * 3 + lat * 2 + t));
      g.fillStyle = css(mix('#404058', '#f4f4ff', Math.min(1, lum + (v > 0.92 ? 0.5 : 0))));
      g.fillRect(fx - fw / 2, cy - fh / 2, fw, fh);
    }
  }
  glow(g, x - r * 0.35, y - r * 0.35, r * (0.8 + b * 0.6), '#ffffff', 0.5 + 0.4 * b, true);
}

function drawMusician(g, m, floor, s, t, b, env) {
  const dark = env.nc('#0a0408');
  const bob = b * 4 * s;
  g.fillStyle = css(dark);
  g.strokeStyle = css(dark);
  g.lineCap = 'round';
  const x = m.x;
  const h = 150 * s;
  if (m.kind === 'singer') {
    // mic stand
    g.lineWidth = 2.5 * s;
    g.beginPath();
    g.moveTo(x + 22 * s, floor);
    g.lineTo(x + 22 * s, floor - h * 0.86);
    g.lineTo(x + 8 * s, floor - h * 0.9);
    g.stroke();
    // singer in a flared dress, swaying
    const sw = Math.sin(t * 2) * 4 * s;
    g.beginPath();
    g.moveTo(x - 14 * s + sw * 0.3, floor - h * 0.75 - bob);
    g.lineTo(x + 14 * s + sw * 0.3, floor - h * 0.75 - bob);
    g.quadraticCurveTo(x + 46 * s + sw, floor - h * 0.2, x + 40 * s + sw, floor);
    g.lineTo(x - 40 * s + sw, floor);
    g.quadraticCurveTo(x - 46 * s + sw, floor - h * 0.2, x - 14 * s + sw * 0.3, floor - h * 0.75 - bob);
    g.fill();
    g.beginPath();
    g.arc(x + sw * 0.3, floor - h * 0.86 - bob, 13 * s, 0, Math.PI * 2);
    g.fill();
    // hair flower
    g.fillStyle = css('#ff3a6a');
    g.beginPath();
    g.arc(x - 9 * s + sw * 0.3, floor - h * 0.92 - bob, 5 * s, 0, Math.PI * 2);
    g.fill();
    // arm raised with the music
    g.lineWidth = 6 * s;
    g.beginPath();
    g.moveTo(x - 10 * s + sw * 0.3, floor - h * 0.72 - bob);
    g.lineTo(x - 40 * s, floor - h * (0.8 + b * 0.25));
    g.stroke();
    // rim light
    g.strokeStyle = css('#ff9070', 0.7);
    g.lineWidth = 1.5 * s;
    g.beginPath();
    g.arc(x + sw * 0.3, floor - h * 0.86 - bob, 13 * s, -1.2, 0.4);
    g.stroke();
  } else if (m.kind === 'dj') {
    // DJ booth: deck table with an LED front, two turntables, laptop glow
    const tw = 110 * s, th = h * 0.42;
    const top = floor - th;
    // DJ behind the decks: headphones on, nodding on the beat
    const nod = b * 5 * s;
    g.fillStyle = css(dark);
    g.beginPath();
    g.arc(x, floor - h * 0.88 + nod, 13 * s, 0, Math.PI * 2);
    g.fill();
    g.fillRect(x - 19 * s, floor - h * 0.79, 38 * s, h * 0.42);
    g.strokeStyle = css(env.nc('#2a2a34'));
    g.lineWidth = 3.5 * s;
    g.beginPath();
    g.arc(x, floor - h * 0.88 + nod, 15 * s, Math.PI * 1.05, Math.PI * 1.95);
    g.stroke();
    g.fillStyle = css(env.nc('#30e0ff'));
    for (const d of [-1, 1]) {
      roundRect(g, x + d * 15 * s - 4 * s, floor - h * 0.9 + nod, 8 * s, 12 * s, 3 * s);
      g.fill();
    }
    // one hand on the mixer, the other punching the air on the drop
    g.strokeStyle = css(dark);
    g.lineWidth = 6 * s;
    g.beginPath();
    g.moveTo(x - 16 * s, floor - h * 0.74);
    g.lineTo(x - 30 * s, top + 2 * s + Math.sin(t * 6) * 2 * s);
    g.stroke();
    const up = (beatCycle(t) > 0.5 ? b : 0);
    g.beginPath();
    g.moveTo(x + 16 * s, floor - h * 0.74);
    g.lineTo(x + 34 * s, floor - h * (0.6 + up * 0.55));
    g.stroke();
    // the deck table
    g.fillStyle = css(env.nc('#14101a'));
    g.fillRect(x - tw / 2, top, tw, th);
    g.fillStyle = css(env.nc('#2a2434'));
    g.fillRect(x - tw / 2 - 4 * s, top - 6 * s, tw + 8 * s, 7 * s);
    // turntable platters spinning (a bright tick on each)
    for (const d of [-1, 1]) {
      const px = x + d * tw * 0.28, py = top - 8 * s;
      g.fillStyle = css(env.nc('#0a0a10'));
      g.beginPath();
      g.ellipse(px, py, 20 * s, 4.5 * s, 0, 0, Math.PI * 2);
      g.fill();
      const a = t * 3.5 * d;
      g.fillStyle = css('#ff3aa8', 0.9);
      g.fillRect(px + Math.cos(a) * 15 * s - 1.5 * s, py + Math.sin(a) * 3.4 * s - 1 * s, 3 * s, 2 * s);
    }
    // laptop screen glow
    g.fillStyle = css(env.nc('#c8d8ff'), 0.85);
    g.beginPath();
    g.moveTo(x - 12 * s, top - 6 * s);
    g.lineTo(x + 12 * s, top - 6 * s);
    g.lineTo(x + 14 * s, top - 24 * s);
    g.lineTo(x - 10 * s, top - 24 * s);
    g.fill();
    glow(g, x, top - 14 * s, 40 * s, '#8ab0ff', 0.35);
    // LED equaliser bars on the booth front
    const n = 9;
    for (let k = 0; k < n; k++) {
      const v = 0.25 + 0.75 * Math.abs(Math.sin(t * (3 + k * 0.7) + k)) * (0.5 + 0.5 * b);
      const bx = x - tw / 2 + 10 * s + k * ((tw - 20 * s) / n);
      const bh = (th - 20 * s) * v;
      g.fillStyle = css(BEAM_COLORS[k % BEAM_COLORS.length], 0.85);
      g.fillRect(bx, floor - 8 * s - bh, (tw - 20 * s) / n - 3 * s, bh);
    }
    glowEllipse(g, x, floor - th * 0.4, tw * 0.6, th * 0.5, '#a050ff', 0.2 + 0.25 * b);
  } else {
    // guitarist rocking back on the accents, strumming
    const lean = b * 0.08;
    g.save();
    g.translate(x, floor);
    g.rotate(-lean);
    g.fillStyle = css(dark);
    g.fillRect(-14 * s, -h * 0.45, 12 * s, h * 0.45);
    g.fillRect(2 * s, -h * 0.45, 12 * s, h * 0.45);
    g.fillRect(-18 * s, -h * 0.82, 36 * s, h * 0.4);
    g.beginPath();
    g.arc(0, -h * 0.9, 13 * s, 0, Math.PI * 2);
    g.fill();
    // guitar: body across the hips, neck up to the left
    g.save();
    g.translate(2 * s, -h * 0.5);
    g.rotate(0.42);
    g.fillStyle = css(env.nc('#d8302a'));
    g.beginPath();
    g.ellipse(6 * s, 0, 17 * s, 12 * s, 0, 0, Math.PI * 2);
    g.ellipse(-8 * s, 0, 13 * s, 10 * s, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = css(env.nc('#1a1010'));
    g.fillRect(-60 * s, -2.2 * s, 56 * s, 4.4 * s);
    g.fillRect(-68 * s, -3.5 * s, 10 * s, 7 * s);
    g.fillStyle = css(env.nc('#f0e8d8'));
    g.fillRect(2 * s, -6 * s, 3 * s, 12 * s);
    g.restore();
    // fretting arm and strumming arm
    g.strokeStyle = css(dark);
    g.lineWidth = 6 * s;
    g.beginPath();
    g.moveTo(-14 * s, -h * 0.76);
    g.lineTo(-30 * s, -h * 0.62);
    g.lineTo(-44 * s, -h * 0.66);
    g.stroke();
    const strum = Math.sin(t * 14) * 5 * s * (0.4 + b);
    g.beginPath();
    g.moveTo(14 * s, -h * 0.76);
    g.lineTo(20 * s, -h * 0.6);
    g.lineTo(8 * s, -h * 0.5 + strum);
    g.stroke();
    g.restore();
    // amp glow behind him
    glow(g, x + 30 * s, floor - 20 * s, 40 * s, '#ff5040', 0.2 + 0.3 * b);
  }
}

/** 0..1 phase of a slow 4-beat cycle (used to vary the DJ's moves). */
function beatCycle(t) {
  return (t * 116 / 60 / 4) % 1;
}

/** Dancer silhouette with a coloured rim light; style picks the move. */
function drawDancer(g, d, s, t, b, env) {
  const h = d.h, u = h / 10;
  const ph = t * 4 + d.ph;
  const sway = Math.sin(ph) * u * 0.5;
  const hip = Math.sin(ph) * 0.12;
  const bob = (1 - b) * u * 0.15;
  const footY = d.y;
  const hipY = footY - u * 4.6 + bob;
  const shY = footY - u * 7.9 + bob;
  const dark = env.nc('#0c0610');
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  // legs: side-step on the beat
  g.strokeStyle = css(dark);
  g.fillStyle = css(dark);
  for (const side of [-1, 1]) {
    const step = Math.sin(ph + (side > 0 ? 0 : Math.PI)) * u * 0.6;
    const fx = d.x + side * u * 0.6 + step;
    g.lineWidth = u * (d.dress ? 0.7 : 1.05);
    g.beginPath();
    g.moveTo(d.x + side * u * 0.45 + sway * 0.4, hipY);
    g.lineTo(d.x + side * u * 0.5 + step * 0.5 + sway * 0.2 + d.dir * u * 0.25, footY - u * 2.3);
    g.lineTo(fx, footY - u * 0.3);
    g.stroke();
    // shoe
    g.beginPath();
    g.ellipse(fx + d.dir * u * 0.35, footY - u * 0.15, u * 0.6, u * 0.22, 0, 0, Math.PI * 2);
    g.fill();
  }
  // torso / dress
  g.fillStyle = css(dark);
  g.beginPath();
  if (d.dress) {
    const flare = 1 + Math.abs(Math.sin(ph)) * 0.3;
    g.moveTo(d.x - u + sway, shY);
    g.lineTo(d.x + u + sway, shY);
    g.lineTo(d.x + u * 2.2 * flare + sway * 0.5, hipY + u * 1.6);
    g.lineTo(d.x - u * 2.2 * flare + sway * 0.5, hipY + u * 1.6);
  } else {
    g.moveTo(d.x - u * 1.1 + sway, shY);
    g.lineTo(d.x + u * 1.1 + sway, shY);
    g.lineTo(d.x + u * 0.9 + sway * 0.4 + hip * u, hipY + u * 0.3);
    g.lineTo(d.x - u * 0.9 + sway * 0.4 + hip * u, hipY + u * 0.3);
  }
  g.closePath();
  g.fill();
  // arms by style: 0 = up on the beat, 1 = partner frame, 2 = spin hand
  g.strokeStyle = css(dark);
  g.lineWidth = u * 0.65;
  for (const side of [-1, 1]) {
    let ex, ey;
    if (d.style === 0) {
      ex = d.x + sway + side * u * (1.6 + b * 0.6);
      ey = shY - u * (1.5 + b * 1.5) * (side > 0 ? 1 : 0.6);
    } else if (d.style === 1) {
      ex = d.x + sway + side * u * 2.4;
      ey = shY + u * (side > 0 ? -0.5 : 1.2);
    } else {
      const a = ph * 0.5 + (side > 0 ? 0 : Math.PI);
      ex = d.x + sway + Math.cos(a) * u * 2;
      ey = shY + (side > 0 ? -u * 2.5 : u * 1.5);
    }
    g.beginPath();
    g.moveTo(d.x + sway + side * u * 0.9, shY + u * 0.3);
    g.quadraticCurveTo(d.x + sway + side * u * 1.8, shY + u * 0.8, ex, ey);
    g.stroke();
  }
  // head + hair
  g.fillStyle = css(dark);
  g.beginPath();
  g.arc(d.x + sway, shY - u * 1.05, u * 0.85, 0, Math.PI * 2);
  g.fill();
  if (d.dress) {
    g.beginPath();
    g.ellipse(d.x + sway - d.dir * u * 0.6, shY - u * 0.6, u * 0.6, u * 1.1, d.dir * 0.3, 0, Math.PI * 2);
    g.fill();
  }
  // rim light on one side
  g.strokeStyle = css(d.rim, 0.55 + 0.3 * b);
  g.lineWidth = Math.max(1, u * 0.15);
  g.beginPath();
  g.arc(d.x + sway, shY - u * 1.05, u * 0.85, -1.4, 0.6);
  g.moveTo(d.x + u * 1.1 + sway, shY);
  g.lineTo(d.x + u * (d.dress ? 2.2 : 0.9) + sway * 0.5, hipY + u * (d.dress ? 1.6 : 0.3));
  g.stroke();
  g.restore();
}
