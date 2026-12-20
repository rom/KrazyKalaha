// Hand-crafted extras for the four bosses: auras, capes, crowns, feather
// headpieces, orbiting seeds, fog, storm clouds and lightning. Each function
// returns markup strings for specific layers; animated nodes carry data-p
// attributes the rig drives (orbit, fog, bolt, cloud, spark, ring, glow...).
//
//   sticky  (level 10)  Sly Silas Crane — Sticky Fingers: steals two seeds
//   encore  (level 20)  Vivi Volt — Queen of Encores: takes an extra turn
//   smoke   (level 30)  Madame Nyx — Smoke & Mirrors: hides the seed counts
//   storm   (level 40)  Obsidian, the Seed Emperor — all of it at once

import { f, rng, shade } from './util.js';
import { HX } from './face.js';
import { seedMarkup, SEED_COLOURS } from './body.js';

/** 4-point star used for sparkles and glints. */
export const STAR = 'M0,-10L2,-2L10,0L2,2L0,10L-2,2L-10,0L-2,-2Z';

/** A jagged lightning bolt from (0,0) downwards, with a few forks. */
function bolt(R, len) {
  let x = 0, y = 0, d = 'M0,0', fork = '';
  const steps = 9;
  for (let i = 1; i <= steps; i++) {
    x += (R() - 0.5) * 34;
    y += len / steps;
    d += `L${f(x)},${f(y)}`;
    if (i === 3 || i === 6) {
      let fx = x, fy = y;
      fork += `M${f(fx)},${f(fy)}`;
      for (let k = 0; k < 3; k++) { fx += (R() - 0.3) * 26; fy += len / steps * 0.8; fork += `L${f(fx)},${f(fy)}`; }
    }
  }
  return d + fork;
}

/** Back cape with a high collar (shared by Silas and the Emperor). */
function cape(b, url, trim = 'gold') {
  return `<path d="M${HX - b.sw - 6},270C${HX - b.sw - 70},330,${HX - b.sw - 80},440,${HX - b.sw - 70},500L${HX + b.sw + 70},500C${HX + b.sw + 80},440,${HX + b.sw + 70},330,${HX + b.sw + 6},270Z" fill="${url('cape')}"/>` +
    `<path d="M${HX - b.sw - 30},300C${HX - b.sw - 50},380,${HX - b.sw - 52},440,${HX - b.sw - 46},500M${HX + b.sw + 30},300C${HX + b.sw + 50},380,${HX + b.sw + 52},440,${HX + b.sw + 46},500" stroke="#000" stroke-width="3" fill="none" opacity=".25"/>` +
    `<path d="M${HX - b.sw - 6},270C${HX - b.sw - 70},330,${HX - b.sw - 80},440,${HX - b.sw - 70},500M${HX + b.sw + 6},270C${HX + b.sw + 70},330,${HX + b.sw + 80},440,${HX + b.sw + 70},500" stroke="${url(trim)}" stroke-width="6" fill="none"/>` +
    `<path d="M${HX - 66},258C${HX - 110},230,${HX - 120},190,${HX - 104},160C${HX - 86},196,${HX - 60},220,${HX - 30},236ZM${HX + 66},258C${HX + 110},230,${HX + 120},190,${HX + 104},160C${HX + 86},196,${HX + 60},220,${HX + 30},236Z" fill="${url('cape')}" stroke="${url(trim)}" stroke-width="3"/>`;
}

/** Seeds circling the character; the rig moves them along an ellipse. */
function orbit(n, cx, cy, rx, ry, r, u, palette, glow) {
  let s = '';
  for (let i = 0; i < n; i++) {
    s += `<g data-p="orbit" data-i="${i}" data-n="${n}" data-cx="${cx}" data-cy="${cy}" data-rx="${rx}" data-ry="${ry}" transform="translate(${cx} ${cy})">` +
      (glow ? `<circle r="${f(r * 2.4)}" fill="url(#${u}halo)"/>` : '') + seedMarkup(0, 0, r, palette[i % palette.length], u, i * 50) + `</g>`;
  }
  return s;
}

export function bossLayers(t, g, b, col, u) {
  const L = { aura: '', back: '', head: '', front: '', fx: '' };
  const url = (n) => `url(#${u}${n})`;
  switch (t.boss) {
    case 'sticky': {
      // warm honey-gold spotlight, a magician's cape and stolen seeds in orbit
      L.aura = `<ellipse data-p="pulse" cx="${HX}" cy="230" rx="196" ry="214" fill="${url('halo')}"/>`;
      // honey drips running down the top of the frame
      const R = rng(41);
      let drips = '';
      for (let i = 0; i < 9; i++) {
        const x = 20 + i * 45 + (R() - 0.5) * 16, h = 16 + R() * 40;
        drips += `<path d="M${f(x - 9)},0V${f(h * 0.6)}C${f(x - 9)},${f(h + 6)},${f(x + 9)},${f(h + 6)},${f(x + 9)},${f(h * 0.6)}V0Z" fill="${url('honey')}" opacity=".85"/><ellipse cx="${f(x - 3)}" cy="${f(h * 0.7)}" rx="2" ry="5" fill="#fff" opacity=".5"/>`;
      }
      L.aura += `<rect x="0" y="-6" width="400" height="10" fill="${url('honey')}" opacity=".85"/>${drips}`;
      L.back = cape(b, url);
      L.head = `<g data-p="glint" transform="translate(${HX + g.spacing + 9} 142) scale(0)"><path d="${STAR}" fill="#fffbe0"/></g>`;
      L.fx = orbit(6, HX, 262, 172, 34, 9, u, SEED_COLOURS, false);
      break;
    }
    case 'encore': {
      L.aura = `<ellipse data-p="pulse" cx="${HX}" cy="220" rx="200" ry="220" fill="${url('halo')}"/>`;
      // neon rings behind her, pulsing like stage lights
      for (let i = 0; i < 3; i++) {
        L.aura += `<circle data-p="ring" data-i="${i}" cx="${HX}" cy="150" r="${120 + i * 46}" fill="none" stroke="${['#ff4fc3', '#3ae8ff', '#b46bff'][i]}" stroke-width="${5 - i}" opacity=".5"/>`;
      }
      // feather headpiece: plumes fanning out behind the head
      const R = rng(99);
      let fe = '';
      for (let i = 0; i < 13; i++) {
        const a = -78 + i * 13 + (R() - 0.5) * 4;
        const len = 96 + R() * 40 - Math.abs(a) * 0.3;
        const c = ['#ff4fc3', '#3ae8ff', '#f5e6ff', '#b46bff'][i % 4];
        fe += `<g transform="rotate(${f(a)})"><path d="M0,0C-14,${f(-len * 0.3)},-12,${f(-len * 0.8)},0,${f(-len)}C12,${f(-len * 0.8)},14,${f(-len * 0.3)},0,0Z" fill="${c}" opacity=".92"/>` +
          `<path d="M0,0Q-2,${f(-len * 0.5)},0,${f(-len)}" stroke="#fff" stroke-width=".9" opacity=".7" fill="none"/>` +
          `<path d="M0,${f(-len * 0.2)}l-9,-10M0,${f(-len * 0.4)}l-10,-10M0,${f(-len * 0.6)}l-8,-9M0,${f(-len * 0.2)}l9,-10M0,${f(-len * 0.4)}l10,-10M0,${f(-len * 0.6)}l8,-9" stroke="${shade(c, -0.25)}" stroke-width=".7" opacity=".6"/>` +
          `<circle cy="${f(-len + 6)}" r="3" fill="#fff" opacity=".8"/></g>`;
      }
      L.back = `<g data-p="feathers" transform="translate(${HX} 84)">${fe}</g>`;
      // jewelled band with a seed-gem centre stone
      L.head = `<path d="M${HX - g.tw - 4},104C${HX - 30},82,${HX + 30},82,${HX + g.tw + 4},104" stroke="${url('gold')}" stroke-width="6" fill="none"/>`;
      for (let i = 0; i < 7; i++) {
        const k = i / 6, x = HX - g.tw + k * g.tw * 2, y = 100 - Math.sin(k * Math.PI) * 15;
        L.head += i === 3 ? seedMarkup(x, y, 7, '#ff3ea5', u) : `<circle cx="${f(x)}" cy="${f(y)}" r="3.4" fill="${i % 2 ? '#bff4ff' : '#ffd0f0'}" stroke="#fff" stroke-width=".8"/>`;
      }
      // headset microphone
      L.head += `<path d="M${HX + g.cw},160C${HX + g.cw - 4},190,${HX + 40},200,${HX + 20},${f(g.mouthY + 2)}" stroke="#2a2a32" stroke-width="2.4" fill="none"/><ellipse cx="${HX + 18}" cy="${f(g.mouthY + 2)}" rx="5" ry="4" fill="#2a2a32"/><circle cx="${HX + 17}" cy="${f(g.mouthY + 1)}" r="1.5" fill="#fff" opacity=".5"/>`;
      const spots = [[150, 330], [250, 360], [205, 420], [130, 450], [275, 455], [170, 390], [235, 310], [200, 40], [140, 60], [262, 58], [60, 200], [340, 180]];
      L.fx = spots.map(([x, y], i) => `<g data-p="spark" data-i="${i}" transform="translate(${x} ${y}) scale(0)"><path d="${STAR}" fill="${i % 3 ? '#fff' : '#ffd0f8'}"/><circle r="2.5" fill="#fff"/></g>`).join('');
      break;
    }
    case 'smoke': {
      L.aura = `<ellipse data-p="pulse" cx="${HX}" cy="240" rx="200" ry="220" fill="${url('halo')}"/>`;
      // drifting fog behind and in front of her
      L.aura += Array.from({ length: 10 }, (_, i) => `<circle data-p="fog" data-i="${i}" r="60" fill="${url('fog')}" opacity="0"/>`).join('');
      for (const s of [-1, 1]) {
        L.head += `<circle data-p="eyeglow" cx="${HX + s * g.spacing}" cy="150" r="17" fill="${url('eyeGlow')}" opacity="0"/>`;
      }
      L.fx = Array.from({ length: 8 }, (_, i) => `<circle data-p="fog" data-i="${i + 10}" r="46" fill="${url('fog')}" opacity="0"/>`).join('');
      break;
    }
    case 'storm': {
      const R = rng(7);
      // brooding storm clouds, lightning and a pulsing violet halo
      let clouds = '';
      for (let i = 0; i < 7; i++) {
        const x = 10 + i * 64 + (R() - 0.5) * 20, y = 20 + R() * 40;
        let puff = '';
        for (let k = 0; k < 5; k++) puff += `<circle cx="${f((k - 2) * 22 + (R() - 0.5) * 8)}" cy="${f((R() - 0.5) * 14 - Math.abs(k - 2) * -4)}" r="${f(26 + R() * 14)}" fill="${url('cloud')}"/>`;
        clouds += `<g data-p="cloud" data-i="${i}" data-x="${f(x)}" data-y="${f(y)}" transform="translate(${f(x)} ${f(y)})">${puff}</g>`;
      }
      let bolts = '';
      for (let i = 0; i < 5; i++) {
        const x = [44, 352, 90, 316, 20][i], y = 30 + R() * 30;
        const d = bolt(R, 220 + R() * 140);
        bolts += `<g data-p="bolt" data-i="${i}" opacity="0" transform="translate(${x} ${f(y)})"><path d="${d}" stroke="#7a9aff" stroke-width="9" fill="none" opacity=".35" stroke-linejoin="round"/><path d="${d}" stroke="#e8f0ff" stroke-width="2.6" fill="none" stroke-linejoin="round"/></g>`;
      }
      L.aura = `<ellipse data-p="pulse" cx="${HX}" cy="250" rx="214" ry="236" fill="${url('halo')}"/>` + bolts + clouds;
      L.back = cape(b, url);
      // crown: gold band with tall points, each tipped with a glowing seed-gem
      let cr = `<path d="M${HX - 60},96L${HX - 66},50L${HX - 40},74L${HX - 26},30L${HX - 10},66L${HX},18L${HX + 10},66L${HX + 26},30L${HX + 40},74L${HX + 66},50L${HX + 60},96C${HX + 30},86,${HX - 30},86,${HX - 60},96Z" fill="${url('gold')}" stroke="#6a4a10" stroke-width="1.2"/>`;
      cr += `<path d="M${HX - 58},90C${HX - 30},80,${HX + 30},80,${HX + 58},90" stroke="#fff6c0" stroke-width="1.4" fill="none" opacity=".6"/>`;
      const tips = [[-66, 50, '#3a9fe0'], [-26, 30, '#9a5bd6'], [0, 18, '#22bfae'], [26, 30, '#9a5bd6'], [66, 50, '#3a9fe0']];
      for (const [dx, y, c] of tips) cr += `<circle cx="${HX + dx}" cy="${y}" r="11" fill="${url('halo')}"/>` + seedMarkup(HX + dx, y, dx === 0 ? 7.5 : 5.6, c, u);
      for (const [dx, c] of [[-36, '#e8413a'], [-12, '#4fb653'], [12, '#f3b229'], [36, '#e8413a']]) cr += seedMarkup(HX + dx, 87, 4.2, c, u);
      L.head = `<g>${cr}</g>`;
      for (const s of [-1, 1]) {
        L.head += `<circle data-p="eyeglow" cx="${HX + s * g.spacing}" cy="150" r="18" fill="${url('eyeGlow')}" opacity=".6"/>`;
      }
      // glowing seeds circling him + crackling sparks
      L.fx = orbit(8, HX, 300, 190, 42, 9, u, ['#3a9fe0', '#9a5bd6', '#22bfae', '#f3b229', '#e8413a', '#4fb653', '#f27fb0', '#ffffff'], true) +
        Array.from({ length: 14 }, (_, i) => `<circle data-p="ember" data-i="${i}" r="2.2" fill="#cfe0ff" opacity="0"/>`).join('');
      break;
    }
    default:
  }
  return L;
}
