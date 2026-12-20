// The 2D board: a carved wooden mancala board drawn on a canvas over the
// animated scene. Seeds are glossy sprites from materials.js that fly along
// arcs (see seeds.js); pits glow when they can be played, the hint pulses
// gold and the landing preview marks where the last seed will fall. On tall
// screens (phones in portrait) the board turns upright.
//
// API (shared with board3d.js):
//   kind, setGame(state, {skin, seedSkin}), setCounts(board), play(events, hooks, speed),
//   setHighlights({legal, focus, hint, landing, owner}), setHideCounts(side|null),
//   hitTest(clientX, clientY) -> cell|null, cellScreen(cell) -> {x,y}, frame(dt),
//   resize(), shake(strength), burst(cell, kind), setOptions(o), destroy()

import { createSeedModel } from './seeds.js';
import { boardTexture, BOARD_SKINS, seedColor, seedSprite } from './materials.js';
import { SPECIAL_NAMES } from '../engine/rules.js';

const SPECIAL_ICON = { star: '★', bomb: '✹', swirl: '↻', double: '×2' };
const SPECIAL_COL = { star: '#ffe14d', bomb: '#ff5a3a', swirl: '#35f0ff', double: '#7dff6a' };

export function createBoard2D(canvas, opts = {}) {
  const ctx = canvas.getContext('2d');
  let o = { skin: 'walnut', seedSkin: 'gems', accent: '#ffb02e', reducedMotion: false, ...opts };
  let model = null;
  let state = null;
  let w = 1, h = 1, dpr = 1;
  let rot = false; // board drawn upright
  let unit = 50, ox = 0, oy = 0;
  let hi = { legal: [], focus: null, hint: null, landing: null };
  let hideSide = null;
  let time = 0;
  let shakeT = 0, shakeS = 0;
  let boardImg = null;
  const fx = []; // particles
  const labelBump = new Map();

  function rect() {
    const tt = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--table-top')) || 38;
    const bb = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--board-bottom')) || 12;
    const top = h * tt / 100, bottom = h * bb / 100;
    const padX = Math.max(8, w * 0.025);
    return { x: padX, y: top, w: w - 2 * padX, h: Math.max(60, h - top - bottom) };
  }

  function fit() {
    if (!model) return;
    const L = model.layout;
    const r = rect();
    rot = r.w / r.h < 1.25;
    const bw = rot ? L.H : L.W, bh = rot ? L.W : L.H;
    // the cap follows the root font size, which scales with the viewport (4K TVs)
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    unit = Math.min(r.w / (bw + 0.3), r.h / (bh + 0.3), 150 * rem / 13);
    ox = r.x + (r.w - bw * unit) / 2;
    oy = r.y + (r.h - bh * unit) / 2;
    boardImg = null;
  }

  // board units -> screen px (z lifts toward the viewer)
  function toScreen(x, y, z = 0) {
    if (rot) return { x: ox + (model.layout.H - y) * unit, y: oy + x * unit - z * unit * 0.6 };
    return { x: ox + x * unit, y: oy + y * unit - z * unit * 0.6 };
  }
  function toBoard(sx, sy) {
    if (rot) return { x: (sy - oy) / unit, y: model.layout.H - (sx - ox) / unit };
    return { x: (sx - ox) / unit, y: (sy - oy) / unit };
  }

  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, o.maxDpr || 2);
    w = Math.max(1, r.width); h = Math.max(1, r.height);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    fit();
  }

  // ------------------------------------------------------------ static board
  function bakeBoard() {
    const L = model.layout;
    const bw = (rot ? L.H : L.W) * unit, bh = (rot ? L.W : L.H) * unit;
    const pad = unit * 0.4;
    const c = document.createElement('canvas');
    c.width = Math.round((bw + 2 * pad) * dpr); c.height = Math.round((bh + 2 * pad) * dpr);
    const g = c.getContext('2d');
    g.scale(dpr, dpr);
    g.translate(pad, pad);
    const sk = BOARD_SKINS[o.skin] || BOARD_SKINS.walnut;
    const rr = unit * 0.55;
    // drop shadow
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.55)';
    g.shadowBlur = unit * 0.5;
    g.shadowOffsetY = unit * 0.18;
    roundRect(g, 0, 0, bw, bh, rr);
    g.fillStyle = sk.dark;
    g.fill();
    g.restore();
    // body texture
    g.save();
    roundRect(g, 0, 0, bw, bh, rr);
    g.clip();
    const tex = boardTexture(o.skin, 1024);
    if (rot) {
      g.save(); g.translate(bw, 0); g.rotate(Math.PI / 2); g.drawImage(tex, 0, 0, bh, bw); g.restore();
    } else g.drawImage(tex, 0, 0, bw, bh);
    // bevel: light top-left, dark bottom-right
    const bev = g.createLinearGradient(0, 0, 0, bh);
    bev.addColorStop(0, 'rgba(255,255,255,0.22)');
    bev.addColorStop(0.08, 'rgba(255,255,255,0.04)');
    bev.addColorStop(0.9, 'rgba(0,0,0,0.05)');
    bev.addColorStop(1, 'rgba(0,0,0,0.35)');
    g.fillStyle = bev;
    g.fillRect(0, 0, bw, bh);
    // varnish sheen
    const sh = g.createLinearGradient(0, 0, bw, bh);
    sh.addColorStop(0.2, 'rgba(255,255,255,0)');
    sh.addColorStop(0.35, `rgba(255,255,255,${0.12 * sk.gloss})`);
    sh.addColorStop(0.5, 'rgba(255,255,255,0)');
    g.fillStyle = sh;
    g.fillRect(0, 0, bw, bh);
    g.restore();
    // inlay border
    g.strokeStyle = 'rgba(255,230,180,0.28)';
    g.lineWidth = Math.max(1, unit * 0.025);
    roundRect(g, unit * 0.12, unit * 0.12, bw - unit * 0.24, bh - unit * 0.24, rr * 0.8);
    g.stroke();
    g.strokeStyle = 'rgba(0,0,0,0.35)';
    roundRect(g, unit * 0.15, unit * 0.15, bw - unit * 0.3, bh - unit * 0.3, rr * 0.75);
    g.stroke();
    // carved centre line ornament
    g.save();
    g.globalAlpha = 0.25;
    g.strokeStyle = sk.light;
    g.lineWidth = Math.max(1, unit * 0.02);
    const mid = rot ? null : L.H / 2 * unit;
    if (mid != null) {
      g.beginPath();
      for (let x = 1.3 * unit; x <= (L.W - 1.3) * unit; x += unit * 0.25) g.lineTo(x, mid + Math.sin(x / unit * 6) * unit * 0.03);
      g.stroke();
    } else {
      const mx = L.H / 2 * unit;
      g.beginPath();
      for (let y = 1.3 * unit; y <= (L.W - 1.3) * unit; y += unit * 0.25) g.lineTo(mx + Math.sin(y / unit * 6) * unit * 0.03, y);
      g.stroke();
    }
    g.restore();
    // pits and stores
    const local = (x, y) => (rot ? { x: (L.H - y) * unit, y: x * unit } : { x: x * unit, y: y * unit });
    L.cells.forEach((cell) => {
      const p = local(cell.x, cell.y);
      g.save();
      g.translate(p.x, p.y);
      if (rot) g.rotate(Math.PI / 2);
      const rx = (cell.kind === 'store' ? cell.rx : cell.r) * unit;
      const ry = (cell.kind === 'store' ? cell.ry : cell.r) * unit;
      // outer lip highlight
      g.beginPath(); g.ellipse(0, unit * 0.03, rx * 1.05, ry * 1.05, 0, 0, Math.PI * 2);
      g.fillStyle = 'rgba(255,255,255,0.16)'; g.fill();
      // hollow
      g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      const hg = g.createRadialGradient(0, ry * 0.35, Math.min(rx, ry) * 0.1, 0, 0, Math.max(rx, ry) * 1.05);
      hg.addColorStop(0, shadeCol(sk.pit, 0.35));
      hg.addColorStop(0.6, sk.pit);
      hg.addColorStop(1, shadeCol(sk.pit, -0.55));
      g.fillStyle = hg;
      g.fill();
      // texture inside, darkened
      g.save();
      g.clip();
      g.globalAlpha = 0.35;
      g.globalCompositeOperation = 'multiply';
      g.drawImage(tex, (cell.x * 97) % 600, (cell.y * 131) % 600, 200, 200, -rx, -ry, rx * 2, ry * 2);
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1;
      // inner shadow at the top edge
      const is = g.createLinearGradient(0, -ry, 0, ry);
      is.addColorStop(0, 'rgba(0,0,0,0.65)');
      is.addColorStop(0.35, 'rgba(0,0,0,0.1)');
      is.addColorStop(1, 'rgba(255,255,255,0.12)');
      g.fillStyle = is;
      g.fillRect(-rx, -ry, rx * 2, ry * 2);
      g.restore();
      g.strokeStyle = 'rgba(0,0,0,0.5)';
      g.lineWidth = Math.max(1, unit * 0.02);
      g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); g.stroke();
      g.restore();
    });
    boardImg = { c, pad };
  }

  // ------------------------------------------------------------ drawing
  function drawSeeds() {
    const now = performance.now();
    const list = model.seeds.map((s) => ({ s, p: model.pos(s, now) }));
    list.sort((a, b) => (rot ? -a.p.x + b.p.x : a.p.y - b.p.y) || a.p.z - b.p.z);
    const size = Math.max(10, Math.round(unit * 0.27));
    const px = Math.round(size * dpr);
    for (const { s, p } of list) {
      const q = toScreen(p.x, p.y, p.z);
      const g0 = toScreen(p.x, p.y, 0);
      // shadow on the board
      ctx.globalAlpha = Math.max(0.1, 0.45 - p.z * 0.3);
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.ellipse(g0.x + size * 0.08, g0.y + size * 0.12, size * 0.42 * (1 + p.z * 0.4), size * 0.28 * (1 + p.z * 0.4), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      const sc = 1 + p.z * 0.25;
      const img = seedSprite(o.seedSkin, seedColor(o.seedSkin, s.id), px, s.id);
      const d = size * sc;
      ctx.drawImage(img, q.x - d / 2, q.y - d / 2, d, d);
    }
  }

  function drawHighlights() {
    const L = model.layout;
    const pulse = o.reducedMotion ? 0.7 : 0.55 + 0.45 * Math.sin(time * 4);
    const ring = (cell, color, width, alpha, scale = 1.08) => {
      const c = L.cells[cell];
      const p = toScreen(c.x, c.y);
      const rx = (c.kind === 'store' ? c.rx : c.r) * unit * scale;
      const ry = (c.kind === 'store' ? c.ry : c.r) * unit * scale;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.shadowColor = color;
      ctx.shadowBlur = width * 3;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rot ? ry : rx, rot ? rx : ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    };
    for (const c of hi.legal || []) ring(c, o.accent, Math.max(1.5, unit * 0.03), 0.35 + 0.2 * pulse);
    if (hi.hint != null) ring(hi.hint, '#ffe14d', Math.max(2, unit * 0.06), 0.6 + 0.4 * pulse, 1.14);
    if (hi.focus != null) ring(hi.focus, '#ffffff', Math.max(2, unit * 0.05), 0.85, 1.12 + 0.03 * pulse);
    if (hi.landing != null) {
      const c = L.cells[hi.landing];
      const p = toScreen(c.x, c.y);
      ctx.save();
      ctx.globalAlpha = 0.75;
      ctx.setLineDash([unit * 0.06, unit * 0.06]);
      ctx.lineDashOffset = -time * unit * 0.3;
      ctx.strokeStyle = hi.landingColor || '#9af0ff';
      ctx.lineWidth = Math.max(1.5, unit * 0.035);
      ctx.beginPath();
      ctx.arc(p.x, p.y, unit * (c.kind === 'store' ? 0.32 : 0.2), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = hi.landingColor || '#9af0ff';
      ctx.globalAlpha = 0.25;
      ctx.fill();
      ctx.restore();
    }
  }

  function drawSpecials() {
    if (!state || !state.specials) return;
    const L = model.layout;
    state.specials.forEach((k, cell) => {
      if (!k) return;
      const name = SPECIAL_NAMES[k];
      const c = L.cells[cell];
      const off = (c.owner === 0 ? 1 : -1) * c.r * 0.82;
      const p = toScreen(c.x + c.r * 0.72, c.y + off);
      const r = unit * 0.13;
      ctx.save();
      ctx.shadowColor = SPECIAL_COL[name];
      ctx.shadowBlur = unit * (0.15 + 0.1 * Math.sin(time * 3 + cell));
      ctx.fillStyle = 'rgba(10,6,20,0.85)';
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = SPECIAL_COL[name];
      ctx.lineWidth = Math.max(1, unit * 0.02);
      ctx.stroke();
      ctx.fillStyle = SPECIAL_COL[name];
      ctx.font = `700 ${Math.round(r * (name === 'double' ? 1.0 : 1.3))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(SPECIAL_ICON[name], p.x, p.y + 1);
      ctx.restore();
    });
  }

  function drawCounts() {
    const L = model.layout;
    const fs = Math.max(11, Math.round(unit * 0.2));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    L.cells.forEach((c, cell) => {
      const n = model.count(cell);
      const dy = c.kind === 'store' ? (c.owner === 0 ? 1 : -1) * (c.ry - 0.12) : (c.owner === 0 ? 1 : -1) * (c.r + 0.13);
      const { x, y } = toScreen(c.x, c.y + dy, 0);
      const hidden = hideSide != null && c.owner === hideSide && c.kind === 'pit';
      const txt = hidden ? '?' : String(n);
      const bump = labelBump.get(cell) || 0;
      const big = c.kind === 'store' ? 1.35 : 1;
      ctx.font = `800 ${Math.round(fs * big * (1 + bump * 0.4))}px system-ui, -apple-system, sans-serif`;
      const tw = ctx.measureText(txt).width;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      roundRect(ctx, x - tw / 2 - fs * 0.4, y - fs * 0.62 * big, tw + fs * 0.8, fs * 1.24 * big, fs * 0.6);
      ctx.fill();
      ctx.fillStyle = c.kind === 'store' ? (c.owner === 0 ? o.accent : '#ffffff') : '#fff6e8';
      ctx.fillText(txt, x, y + 1);
    });
  }

  function drawFx(dt) {
    for (let i = fx.length - 1; i >= 0; i--) {
      const p = fx[i];
      p.t += dt;
      if (p.t >= p.life) { fx.splice(i, 1); continue; }
      const k = p.t / p.life;
      ctx.save();
      ctx.globalAlpha = 1 - k;
      if (p.kind === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1, unit * 0.05 * (1 - k));
        ctx.beginPath(); ctx.arc(p.x, p.y, unit * (0.2 + k * p.r), 0, Math.PI * 2); ctx.stroke();
      } else if (p.kind === 'text') {
        ctx.fillStyle = p.color;
        ctx.font = `900 ${Math.round(unit * 0.34)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 6;
        ctx.fillText(p.text, p.x, p.y - k * unit * 0.6);
      } else {
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt * (unit / 60);
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1, p.size * (1 - k)), 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  function frame(dt) {
    if (!model) return;
    time += dt;
    for (const [k, v] of labelBump) { const nv = v - dt * 3; if (nv <= 0) labelBump.delete(k); else labelBump.set(k, nv); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (shakeT > 0) {
      shakeT -= dt;
      const a = shakeS * unit * 0.06 * Math.max(0, shakeT / 0.4);
      ctx.translate((Math.random() - 0.5) * a, (Math.random() - 0.5) * a);
    }
    if (!boardImg) bakeBoard();
    const tl = toScreen(0, rot ? model.layout.H : 0);
    ctx.drawImage(boardImg.c, tl.x - boardImg.pad, tl.y - boardImg.pad, boardImg.c.width / dpr, boardImg.c.height / dpr);
    drawSpecials();
    drawHighlights();
    drawSeeds();
    drawCounts();
    drawFx(dt);
  }

  function burst(cell, kind = 'sparkle', text) {
    if (!model) return;
    const c = model.layout.cells[cell];
    const p = toScreen(c.x, c.y);
    const color = { sparkle: '#ffe14d', capture: o.accent, bomb: '#ff5a3a', swirl: '#35f0ff', star: '#ffe14d', double: '#7dff6a', extra: '#9af0ff' }[kind] || '#fff';
    if (o.reducedMotion) { fx.push({ kind: 'ring', x: p.x, y: p.y, r: 0.6, color, t: 0, life: 0.6 }); return; }
    fx.push({ kind: 'ring', x: p.x, y: p.y, r: kind === 'bomb' ? 1.6 : 0.8, color, t: 0, life: 0.7 });
    if (kind === 'swirl') fx.push({ kind: 'ring', x: p.x, y: p.y, r: 1.1, color, t: -0.15, life: 0.8 });
    const n = kind === 'bomb' ? 40 : 18;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = (60 + Math.random() * 160) * (unit / 60) * (kind === 'bomb' ? 1.6 : 1);
      fx.push({ kind: 'spark', x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80 * (unit / 60), size: unit * (0.03 + Math.random() * 0.04), color: i % 3 ? color : '#ffffff', t: 0, life: 0.6 + Math.random() * 0.5 });
    }
    if (text) fx.push({ kind: 'text', x: p.x, y: p.y - unit * 0.4, text, color, t: 0, life: 1.2 });
  }

  const api = {
    kind: '2d',
    get model() { return model; },
    setGame(st, opt = {}) {
      Object.assign(o, opt);
      state = st;
      if (!model || model.layout.pits !== st.rules.pits) model = createSeedModel(st.rules.pits);
      model.setCounts(st.board);
      fit();
    },
    setState(st) { state = st; },
    setCounts(board) { if (model) model.setCounts(board); },
    async play(events, hooks = {}, speed = 1) {
      const wrapped = {
        ...hooks,
        onSow: (c, i) => { labelBump.set(c, 1); hooks.onSow && hooks.onSow(c, i); },
        onCapture: (c, to, n) => { burst(c, 'capture', n ? '+' + n : null); labelBump.set(to, 1); hooks.onCapture && hooks.onCapture(c, to, n); },
      };
      await model.play(events, wrapped, speed);
    },
    reconcile(board) { if (model) model.reconcile(board); },
    setHighlights(h2) { hi = { legal: [], focus: null, hint: null, landing: null, ...h2 }; },
    setHideCounts(side) { hideSide = side; },
    hitTest(cx, cy) {
      if (!model) return null;
      const r = canvas.getBoundingClientRect();
      const b = toBoard(cx - r.left, cy - r.top);
      let best = null, bd = Infinity;
      model.layout.cells.forEach((c, i) => {
        const dx = (b.x - c.x) / (c.kind === 'store' ? c.rx : c.r), dy = (b.y - c.y) / (c.kind === 'store' ? c.ry : c.r);
        const d = dx * dx + dy * dy;
        if (d < 1.5 && d < bd) { bd = d; best = i; }
      });
      return best;
    },
    cellScreen(cell) {
      const r = canvas.getBoundingClientRect();
      const c = model.layout.cells[cell];
      const p = toScreen(c.x, c.y);
      return { x: p.x + r.left, y: p.y + r.top };
    },
    frame,
    resize,
    shake(s = 1) { if (!o.reducedMotion) { shakeT = 0.4; shakeS = s; } },
    burst,
    setOptions(opt) { Object.assign(o, opt); boardImg = null; },
    destroy() { model = null; },
  };
  resize();
  return api;
}

function roundRect(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function shadeCol(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (amt >= 0) { r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt; } else { r *= 1 + amt; g *= 1 + amt; b *= 1 + amt; }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}
