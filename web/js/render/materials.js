// Board materials and seed styles, shared by the 2D and 3D boards.
//
// Board skins are procedural textures (wood grain, stone, lacquer); seed
// styles are palettes plus a shape (round gem, flat pebble, cowrie shell,
// bean, swirled marble, candy). Everything is drawn at runtime, nothing is
// loaded from files.

function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

export const BOARD_SKINS = {
  walnut: { kind: 'wood', base: '#5a3418', dark: '#2e180a', light: '#8a5a32', pit: '#2a1406', gloss: 0.55 },
  oak: { kind: 'wood', base: '#b0773e', dark: '#6e4420', light: '#d9a56a', pit: '#5a3414', gloss: 0.4 },
  ebony: { kind: 'wood', base: '#2a201c', dark: '#0e0a08', light: '#4c3c34', pit: '#0a0706', gloss: 0.8 },
  bamboo: { kind: 'bamboo', base: '#d8b878', dark: '#9a7a3a', light: '#f2dca4', pit: '#8a6430', gloss: 0.35 },
  teak: { kind: 'wood', base: '#8a5426', dark: '#4e2a10', light: '#c08048', pit: '#3e200a', gloss: 0.5 },
  marble: { kind: 'marble', base: '#e8e4dc', dark: '#9a948a', light: '#ffffff', pit: '#b8b0a4', gloss: 0.9 },
  stone: { kind: 'stone', base: '#7a7670', dark: '#3e3c38', light: '#a8a49c', pit: '#3a3834', gloss: 0.2 },
  krazy: { kind: 'krazy', base: '#3b1f7a', dark: '#1a0c40', light: '#ff4fd8', pit: '#140830', gloss: 0.7 },
};
export const BOARD_SKIN_IDS = Object.keys(BOARD_SKINS);

export const SEED_SKINS = {
  gems: { shape: 'gem', colors: ['#ff3b5c', '#ffb02e', '#3ee07a', '#2fa8ff', '#b45cff', '#ff6ad5', '#24e0d0', '#ffe14d'] },
  pebbles: { shape: 'pebble', colors: ['#9a948c', '#cfc8bc', '#6e6a64', '#b8a890', '#e2ddd2', '#8a7e70'] },
  shells: { shape: 'shell', colors: ['#f6ead8', '#f2dcc0', '#fff4e6', '#ead0b0'] },
  beans: { shape: 'bean', colors: ['#7a3a1a', '#a85a2a', '#5a2a12', '#c8884a', '#e8d0a0'] },
  marbles: { shape: 'marble', colors: ['#3a7bff', '#ff5a3a', '#2ad07a', '#ffd23a', '#c03aff', '#ffffff'] },
  candy: { shape: 'gem', colors: ['#ff9ad5', '#9af0ff', '#fff59a', '#b4ff9a', '#d0a8ff', '#ffb38a'] },
};
export const SEED_SKIN_IDS = Object.keys(SEED_SKINS);

const texCache = new Map();

/** A square board texture (wood grain etc.) for the given skin. */
export function boardTexture(id, size = 1024) {
  const key = id + ':' + size;
  if (texCache.has(key)) return texCache.get(key);
  const sk = BOARD_SKINS[id] || BOARD_SKINS.walnut;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = sk.base;
  g.fillRect(0, 0, size, size);
  if (sk.kind === 'wood' || sk.kind === 'bamboo') {
    // long grain lines with knots
    const knots = [0, 1, 2].map((i) => ({ x: hash(i + 4) * size, y: hash(i + 9) * size, r: (0.02 + hash(i) * 0.03) * size }));
    for (let i = 0; i < 260; i++) {
      const y0 = hash(i * 3.1) * size;
      g.globalAlpha = 0.04 + hash(i + 1) * 0.12;
      g.strokeStyle = hash(i + 2) > 0.7 ? sk.light : sk.dark;
      g.lineWidth = 0.6 + hash(i + 5) * (sk.kind === 'bamboo' ? 1.2 : 3);
      g.beginPath();
      for (let x = -10; x <= size + 10; x += 6) {
        let y = y0 + Math.sin(x / size * 6.28 * 1.3 + i) * 4 + Math.sin(x / size * 40 + i * 1.7) * 0.8;
        for (const k of knots) {
          const dx = x - k.x, dy = y - k.y, d2 = dx * dx + dy * dy;
          y += (dy >= 0 ? 1 : -1) * k.r * 2.2 * Math.exp(-d2 / (k.r * k.r * 6));
        }
        if (x < 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
    for (const k of knots) {
      for (let r = k.r; r > 1; r -= 2.2) {
        g.globalAlpha = 0.12;
        g.strokeStyle = sk.dark;
        g.lineWidth = 1.2;
        g.beginPath();
        g.ellipse(k.x, k.y, r * 1.8, r, 0, 0, Math.PI * 2);
        g.stroke();
      }
    }
    if (sk.kind === 'bamboo') {
      g.globalAlpha = 0.35;
      g.strokeStyle = sk.dark;
      for (let x = size / 6; x < size; x += size / 3) {
        g.lineWidth = 3;
        g.beginPath(); g.moveTo(x, 0); g.lineTo(x, size); g.stroke();
      }
      g.globalAlpha = 0.25;
      g.lineWidth = 1;
      for (let y = 0; y < size; y += size / 14) { g.beginPath(); g.moveTo(0, y); g.lineTo(size, y); g.stroke(); }
    }
    // pores
    g.globalAlpha = 0.18;
    g.fillStyle = sk.dark;
    for (let i = 0; i < size * 6; i++) g.fillRect(hash(i * 1.3) * size, hash(i * 2.7) * size, 1 + hash(i) * 2, 0.6);
  } else if (sk.kind === 'marble' || sk.kind === 'stone') {
    const img = g.getImageData(0, 0, size, size);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (hash(i * 0.37) - 0.5) * (sk.kind === 'stone' ? 40 : 10);
      d[i] += n; d[i + 1] += n; d[i + 2] += n;
    }
    g.putImageData(img, 0, 0);
    g.strokeStyle = sk.dark;
    for (let i = 0; i < (sk.kind === 'marble' ? 30 : 8); i++) {
      g.globalAlpha = 0.06 + hash(i) * 0.25;
      g.lineWidth = 0.5 + hash(i + 2) * 2.5;
      let x = hash(i + 5) * size, y = -10;
      g.beginPath(); g.moveTo(x, y);
      while (y < size + 10) { y += 12; x += (hash(i * 31 + y) - 0.5) * 30; g.lineTo(x, y); }
      g.stroke();
    }
    if (sk.kind === 'stone') {
      g.globalAlpha = 0.2;
      for (let i = 0; i < 2000; i++) {
        g.fillStyle = hash(i) > 0.5 ? sk.light : sk.dark;
        g.beginPath(); g.arc(hash(i * 1.7) * size, hash(i * 3.3) * size, hash(i * 5.1) * 2.5, 0, 6.3); g.fill();
      }
    }
  } else if (sk.kind === 'krazy') {
    // lacquered with swirling neon stripes and stars
    const gr = g.createLinearGradient(0, 0, size, size);
    gr.addColorStop(0, '#2a0f6a'); gr.addColorStop(0.5, '#5a1f9a'); gr.addColorStop(1, '#1a0c50');
    g.fillStyle = gr;
    g.fillRect(0, 0, size, size);
    const cols = ['#ff4fd8', '#35f0ff', '#ffe14d', '#3ee07a'];
    for (let i = 0; i < 26; i++) {
      g.globalAlpha = 0.18;
      g.strokeStyle = cols[i % cols.length];
      g.lineWidth = 4 + hash(i) * 14;
      g.beginPath();
      const y0 = hash(i + 3) * size;
      for (let x = -20; x <= size + 20; x += 10) {
        const y = y0 + Math.sin(x / size * 9 + i) * 40;
        if (x < 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
    g.globalAlpha = 0.7;
    for (let i = 0; i < 120; i++) {
      g.fillStyle = cols[i % cols.length];
      const x = hash(i * 7.7) * size, y = hash(i * 3.9) * size, r = 1 + hash(i) * 3;
      g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill();
    }
  }
  g.globalAlpha = 1;
  texCache.set(key, c);
  return c;
}

/** Colour of seed number k for a skin (stable per seed id). */
export function seedColor(skinId, k) {
  const sk = SEED_SKINS[skinId] || SEED_SKINS.gems;
  return sk.colors[Math.floor(hash(k * 13.37) * sk.colors.length) % sk.colors.length];
}

function shadeHex(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, gg = (n >> 8) & 255, b = n & 255;
  if (amt >= 0) { r += (255 - r) * amt; gg += (255 - gg) * amt; b += (255 - b) * amt; } else { r *= 1 + amt; gg *= 1 + amt; b *= 1 + amt; }
  return `rgb(${r | 0},${gg | 0},${b | 0})`;
}

const spriteCache = new Map();

/**
 * A pre-rendered seed sprite (canvas, size px square, the seed centred).
 * variant picks a stable shape variation.
 */
export function seedSprite(skinId, color, size, variant = 0) {
  const key = `${skinId}:${color}:${size}:${variant % 4}`;
  let c = spriteCache.get(key);
  if (c) return c;
  const sk = SEED_SKINS[skinId] || SEED_SKINS.gems;
  c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const r = size * 0.42;
  const cx = size / 2, cy = size / 2;
  g.translate(cx, cy);
  g.rotate((variant % 4) * 0.8);
  const shape = sk.shape;
  const path = () => {
    g.beginPath();
    if (shape === 'pebble') g.ellipse(0, 0, r, r * 0.78, 0, 0, Math.PI * 2);
    else if (shape === 'bean') g.ellipse(0, 0, r, r * 0.66, 0, 0, Math.PI * 2);
    else if (shape === 'shell') g.ellipse(0, 0, r * 0.95, r * 0.7, 0, 0, Math.PI * 2);
    else g.arc(0, 0, r, 0, Math.PI * 2);
  };
  // body
  path();
  const body = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.05);
  if (shape === 'gem' || shape === 'marble') {
    body.addColorStop(0, shadeHex(color, 0.55));
    body.addColorStop(0.45, color);
    body.addColorStop(1, shadeHex(color, -0.55));
  } else {
    body.addColorStop(0, shadeHex(color, 0.3));
    body.addColorStop(0.6, color);
    body.addColorStop(1, shadeHex(color, -0.45));
  }
  g.fillStyle = body;
  g.fill();
  // details
  g.save();
  path();
  g.clip();
  if (shape === 'marble') {
    g.globalAlpha = 0.55;
    g.strokeStyle = shadeHex(color, 0.7);
    g.lineWidth = r * 0.22;
    g.beginPath(); g.moveTo(-r, r * 0.3); g.bezierCurveTo(-r * 0.3, -r * 0.6, r * 0.3, r * 0.6, r, -r * 0.2); g.stroke();
  } else if (shape === 'gem') {
    // inner refraction glow
    const rg = g.createRadialGradient(r * 0.3, r * 0.35, 0, r * 0.3, r * 0.35, r * 0.8);
    rg.addColorStop(0, shadeHex(color, 0.6));
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.globalAlpha = 0.5;
    g.fillStyle = rg;
    g.fillRect(-r, -r, 2 * r, 2 * r);
  } else if (shape === 'shell') {
    // cowrie: slit and teeth
    g.globalAlpha = 0.8;
    g.strokeStyle = '#7a5a3a';
    g.lineWidth = r * 0.12;
    g.beginPath(); g.moveTo(-r * 0.7, 0); g.quadraticCurveTo(0, r * 0.12, r * 0.7, 0); g.stroke();
    g.lineWidth = r * 0.05;
    for (let i = -5; i <= 5; i++) { g.beginPath(); g.moveTo(i * r * 0.12, -r * 0.12); g.lineTo(i * r * 0.12, r * 0.14); g.stroke(); }
    g.globalAlpha = 0.25;
    g.fillStyle = '#c89a6a';
    for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(hash(i + variant) * r - r / 2, -r * 0.4 + hash(i * 3) * r * 0.2, r * 0.08, 0, 6.3); g.fill(); }
  } else if (shape === 'bean') {
    g.globalAlpha = 0.5;
    g.strokeStyle = shadeHex(color, -0.5);
    g.lineWidth = r * 0.08;
    g.beginPath(); g.moveTo(-r * 0.2, -r * 0.62); g.quadraticCurveTo(0, -r * 0.4, r * 0.2, -r * 0.62); g.stroke();
  } else if (shape === 'pebble') {
    g.globalAlpha = 0.25;
    for (let i = 0; i < 18; i++) {
      g.fillStyle = hash(i + variant * 7) > 0.5 ? '#ffffff' : '#000000';
      g.beginPath(); g.arc((hash(i * 2.1 + variant) - 0.5) * 2 * r, (hash(i * 4.3) - 0.5) * 1.6 * r, r * 0.05, 0, 6.3); g.fill();
    }
  }
  g.restore();
  // specular highlight
  g.globalAlpha = shape === 'pebble' || shape === 'bean' ? 0.45 : 0.9;
  const hl = g.createRadialGradient(-r * 0.38, -r * 0.42, 0, -r * 0.38, -r * 0.42, r * 0.45);
  hl.addColorStop(0, 'rgba(255,255,255,0.95)');
  hl.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = hl;
  g.beginPath(); g.arc(-r * 0.38, -r * 0.42, r * 0.45, 0, Math.PI * 2); g.fill();
  // rim
  g.globalAlpha = 0.35;
  g.strokeStyle = shadeHex(color, -0.7);
  g.lineWidth = Math.max(1, size * 0.02);
  path();
  g.stroke();
  spriteCache.set(key, c);
  return c;
}
