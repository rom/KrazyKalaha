// Hair styles, hats and eyewear.
//
// Hair is split in two layers: `back` (drawn behind the torso, for long
// hair falling over the shoulders) and `front` (drawn over the face).
// Every style mixes a gradient base shape with dozens of individual strand
// strokes and a sheen highlight for an illustrated, glossy look.

import { f, rng, shade } from './util.js';
import { HX } from './face.js';

/** Hair cap following the skull, with a hairline across the forehead. */
function capPath(g, lift = 4, hairY = 104, side = 150, widen = 4, peak = 0) {
  const tw = g.tw + widen;
  return (
    `M${HX - tw + 1},${side}C${HX - tw - 3},112,${f(HX - tw * 0.82)},${70 - lift},${HX},${68 - lift}` +
    `C${f(HX + tw * 0.82)},${70 - lift},${HX + tw + 3},112,${HX + tw - 1},${side}` +
    `L${HX + tw - 7},${side}C${HX + tw - 8},124,${f(HX + tw * 0.55)},${hairY + 2},${HX + 6},${hairY}` +
    `L${HX},${hairY + peak}L${HX - 6},${hairY}` +
    `C${f(HX - tw * 0.55)},${hairY + 2},${HX - tw + 8},124,${HX - tw + 7},${side}Z`
  );
}

/** Many thin strokes radiating from a hairline towards the crown. */
function combStrands(R, g, n, col, op, crownY, hairY, spread = 1, w = 0.9) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const k = (i / (n - 1)) * 2 - 1;
    const x0 = HX + k * (g.tw - 4) * spread + (R() - 0.5) * 3;
    const y0 = hairY + Math.abs(k) * 14 + R() * 4;
    const cx = HX + k * g.tw * 0.9 + (R() - 0.5) * 8;
    const x1 = HX + k * 18 + (R() - 0.5) * 10;
    d += `M${f(x0)},${f(y0)}Q${f(cx)},${f((y0 + crownY) / 2 - 6)},${f(x1)},${f(crownY + R() * 6)}`;
  }
  return `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" opacity="${op}"/>`;
}

/** Cluster of shaded circles (curls / afro texture). */
function curls(R, cx, cy, rx, ry, n, r0, r1, hc, u, inner = 0) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2, d = inner + Math.sqrt(R()) * (1 - inner);
    const x = cx + Math.cos(a) * rx * d, y = cy + Math.sin(a) * ry * d;
    const r = r0 + R() * (r1 - r0);
    s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="url(#${u}curl)" stroke="${shade(hc, -0.4)}" stroke-width=".8" stroke-opacity=".6"/>`;
    // ringlet: a spiral-ish highlight arc inside each curl
    s += `<path d="M${f(x - r * 0.55)},${f(y + r * 0.2)}a${f(r * 0.55)},${f(r * 0.5)} 0 1 1 ${f(r * 0.7)},${f(r * 0.35)}" stroke="${shade(hc, 0.45)}" stroke-width="${f(Math.max(0.8, r * 0.16))}" fill="none" opacity=".55" stroke-linecap="round"/>`;
  }
  return s;
}

const sheen = (d, op = 0.28) => `<path d="${d}" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="${op}"/>`;

export function buildHair(t, g, col, u) {
  const R = rng(t.seed * 31 + 11);
  const hc = col.hair, hl = shade(hc, 0.32), hd = shade(hc, -0.45);
  const G = `url(#${u}hairG)`;
  let back = '', front = '';
  const tw = g.tw;
  switch (t.hair) {
    case 'bald':
      front += `<ellipse cx="${HX - 12}" cy="96" rx="18" ry="8" fill="#fff" opacity=".22"/>`;
      break;
    case 'balding': {
      for (const s of [-1, 1]) {
        front += `<path d="M${HX + s * (tw + 3)},152C${HX + s * (tw + 6)},130,${HX + s * (tw + 2)},110,${HX + s * (tw - 8)},100C${HX + s * (tw - 4)},115,${HX + s * (tw - 5)},130,${HX + s * (tw - 4)},152Z" fill="${G}"/>`;
      }
      front += combStrands(R, g, 10, hl, 0.4, 100, 140, 1.05, 0.8);
      front += `<ellipse cx="${HX - 10}" cy="94" rx="20" ry="9" fill="#fff" opacity=".2"/>`;
      break;
    }
    case 'buzz':
      front += `<path d="${capPath(g, 1, 102, 146, 1.5)}" fill="${hc}" opacity=".9"/>`;
      front += `<path d="${capPath(g, 1, 102, 146, 1.5)}" fill="url(#${u}stubble)" opacity=".9"/>`;
      front += sheen(`M${HX - 30},84Q${HX},74,${HX + 20},80`, 0.12);
      break;
    case 'short':
    case 'flattop': {
      const flat = t.hair === 'flattop';
      const cap = flat
        ? `M${HX - tw - 2},150C${HX - tw - 6},112,${HX - tw - 4},76,${HX - tw + 8},70L${HX + tw - 8},70C${HX + tw + 4},76,${HX + tw + 6},112,${HX + tw + 2},150L${HX + tw - 6},150C${HX + tw - 7},124,${HX + 30},102,${HX},101C${HX - 30},102,${HX - tw + 7},124,${HX - tw + 6},150Z`
        : capPath(g, 6, 102, 148, 4);
      front += `<path d="${cap}" fill="${G}"/>`;
      front += combStrands(R, g, 34, hd, 0.5, flat ? 72 : 74, 104, 1, 1);
      front += combStrands(R, g, 26, hl, 0.45, flat ? 72 : 72, 104, 0.95, 0.8);
      if (!flat) front += `<path d="M${HX - 20},103Q${HX - 22},86,${HX - 14},70" stroke="${hd}" stroke-width="1.6" fill="none" opacity=".7"/>`;
      front += sheen(flat ? `M${HX - 32},76L${HX + 10},76` : `M${HX - 36},90Q${HX - 18},70,${HX + 12},72`, 0.2);
      break;
    }
    case 'slick': {
      front += `<path d="${capPath(g, 7, 100, 146, 3, 4)}" fill="${G}"/>`;
      let d = '';
      for (let i = 0; i < 20; i++) {
        const k = i / 19 - 0.5;
        d += `M${f(HX + k * 70)},${f(104 + Math.abs(k) * 30)}C${f(HX + k * 90)},90,${f(HX + k * 70 + 20)},70,${f(HX + k * 40 + 30)},64`;
      }
      front += `<path d="${d}" stroke="${hd}" stroke-width="1.1" fill="none" opacity=".55"/>`;
      front += sheen(`M${HX - 30},92C${HX - 18},76,${HX + 6},70,${HX + 30},72`, 0.42);
      front += sheen(`M${HX - 40},112C${HX - 38},98,${HX - 30},88,${HX - 20},82`, 0.25);
      break;
    }
    case 'pompadour': {
      front += `<path d="${capPath(g, 4, 104, 146, 3)}" fill="${G}"/>`;
      front += `<path d="M${HX - tw + 2},112C${HX - tw},70,${HX - 26},46,${HX + 6},42C${HX + 40},38,${HX + tw + 8},62,${HX + tw - 2},104C${HX + 26},82,${HX - 8},84,${HX - tw + 2},112Z" fill="${G}"/>`;
      let d = '';
      for (let i = 0; i < 18; i++) {
        const k = i / 17;
        d += `M${f(HX - tw + 4 + k * 20)},${f(110 - k * 10)}C${f(HX - 28 + k * 20)},${f(56 - k * 6)},${f(HX + 20 + k * 10)},${f(44 + k * 4)},${f(HX + tw - 2 - k * 8)},${f(96 - k * 20)}`;
      }
      front += `<path d="${d}" stroke="${hd}" stroke-width="1.2" fill="none" opacity=".5"/>`;
      front += sheen(`M${HX - 26},64C${HX - 12},50,${HX + 14},48,${HX + 30},58`, 0.4);
      break;
    }
    case 'curly': {
      back += `<ellipse cx="${HX}" cy="100" rx="${tw + 16}" ry="46" fill="${hd}"/>`;
      back += curls(R, HX, 100, tw + 14, 44, 70, 6, 10, hc, u);
      front += `<path d="${capPath(g, 8, 104, 140, 6)}" fill="${hd}"/>`;
      front += curls(R, HX, 90, tw + 4, 26, 70, 5, 8.5, hc, u);
      front += curls(R, HX, 104, tw - 4, 5, 16, 4.5, 7, hc, u);
      for (const sd of [-1, 1]) front += curls(R, HX + sd * (tw + 3), 126, 7, 22, 9, 4.5, 6.5, hc, u);
      break;
    }
    case 'afro': {
      back += `<ellipse cx="${HX}" cy="104" rx="${tw + 40}" ry="76" fill="${hd}"/>`;
      back += curls(R, HX, 104, tw + 38, 74, 170, 7, 12, hc, u, 0.2);
      front += curls(R, HX, 98, tw + 2, 16, 34, 6, 9, hc, u);
      break;
    }
    case 'bun': {
      back += `<circle cx="${HX + 4}" cy="56" r="22" fill="${G}"/>`;
      back += `<path d="M${HX - 14},48q16,-14,34,4M${HX - 16},60q18,-10,36,2M${HX - 10},70q14,-6,28,0" stroke="${hl}" stroke-width="1.4" fill="none" opacity=".5"/>`;
      front += `<path d="${capPath(g, 3, 103, 146, 2.5)}" fill="${G}"/>`;
      front += combStrands(R, g, 30, hd, 0.5, 68, 104, 1, 0.9);
      front += combStrands(R, g, 18, hl, 0.4, 68, 104, 0.9, 0.8);
      front += sheen(`M${HX - 32},92Q${HX - 16},74,${HX + 8},74`, 0.3);
      break;
    }
    case 'long':
    case 'wavy':
    case 'bob': {
      const long = t.hair === 'long', bob = t.hair === 'bob';
      const bottom = long ? 345 : bob ? 214 : 250;
      const spread = long ? 84 : bob ? 70 : 74;
      const wave = t.hair === 'wavy' || long ? 7 : 0;
      // back mass
      let d = `M${HX - tw - 6},96C${HX - tw - 20},140,${HX - spread - 4},${bottom - 80},${HX - spread},${bottom - 10}`;
      d += `C${HX - spread + 10},${bottom + 6},${HX - 40},${bottom + 4},${HX - 26},${bottom - 6}`;
      d += `L${HX + 26},${bottom - 6}C${HX + 40},${bottom + 4},${HX + spread - 10},${bottom + 6},${HX + spread},${bottom - 10}`;
      d += `C${HX + spread + 4},${bottom - 80},${HX + tw + 20},140,${HX + tw + 6},96Z`;
      back += `<path d="${d}" fill="${G}"/>`;
      back += `<path d="${d}" fill="url(#${u}hairShade)"/>`;
      let s = '';
      for (let i = 0; i < 34; i++) {
        const side = i % 2 ? 1 : -1;
        const x0 = HX + side * (tw * 0.6 + R() * 18);
        const x1 = HX + side * (spread * (0.55 + R() * 0.45));
        s += `M${f(x0)},${f(110 + R() * 20)}C${f(x0 + side * 22)},${f(150)},${f(x1 - side * wave)},${f(bottom - 70)},${f(x1 + side * wave * 0.5)},${f(bottom - 6 - R() * 18)}`;
      }
      back += `<path d="${s}" stroke="${hl}" stroke-width="1.1" fill="none" opacity=".35"/>`;
      back += `<path d="${s}" stroke="${hd}" stroke-width=".8" fill="none" opacity=".4" transform="translate(3 2)"/>`;
      // crown + framing locks
      front += `<path d="${capPath(g, 9, 102, 132, 7)}" fill="${G}"/>`;
      if (bob) {
        front += `<path d="M${HX - tw - 6},100C${HX - 30},84,${HX + 30},84,${HX + tw + 6},100L${HX + tw + 2},128C${HX + 30},120,${HX + 10},126,${HX},122C${HX - 14},126,${HX - 30},120,${HX - tw - 2},128Z" fill="${G}"/>`;
        let b = '';
        for (let i = 0; i < 22; i++) { const x = HX - tw + (i / 21) * tw * 2; b += `M${f(x)},${f(96 + R() * 4)}L${f(x + (R() - 0.5) * 3)},${f(122 + R() * 5)}`; }
        front += `<path d="${b}" stroke="${hd}" stroke-width="1" opacity=".5"/>`;
      } else {
        // centre/side parting with locks falling past the cheeks
        const px = HX - 10;
        front += `<path d="M${px},76C${HX - 40},84,${HX - tw - 8},110,${HX - tw - 10},150C${HX - tw - 12},${long ? 210 : 190},${HX - tw - 6},${long ? 250 : 220},${HX - tw + 2},${long ? 280 : 236}C${HX - tw + 8},${long ? 230 : 200},${HX - tw + 2},150,${HX - tw + 10},124C${HX - 34},102,${px - 4},96,${px},76Z" fill="${G}"/>`;
        front += `<path d="M${px},76C${HX + 30},78,${HX + tw + 10},104,${HX + tw + 10},146C${HX + tw + 12},${long ? 210 : 190},${HX + tw + 4},${long ? 250 : 220},${HX + tw - 4},${long ? 286 : 236}C${HX + tw - 6},${long ? 230 : 200},${HX + tw},150,${HX + tw - 12},120C${HX + 16},98,${px + 10},96,${px},76Z" fill="${G}"/>`;
        let l = '';
        for (let i = 0; i < 16; i++) {
          const side = i % 2 ? 1 : -1, k = R();
          l += `M${f(px + side * 4)},${f(80 + k * 4)}C${f(HX + side * (tw - 6 + k * 8))},${f(100)},${f(HX + side * (tw + 6 + k * 4))},150,${f(HX + side * (tw + 2 - k * 6))},${f((long ? 260 : 215) - k * 40)}`;
        }
        front += `<path d="${l}" stroke="${hd}" stroke-width="1" fill="none" opacity=".45"/>`;
        front += `<path d="${l}" stroke="${hl}" stroke-width=".8" fill="none" opacity=".35" transform="translate(-2 -1)"/>`;
      }
      front += sheen(`M${HX - 36},96C${HX - 24},80,${HX - 4},76,${HX + 16},78`, 0.35);
      break;
    }
    case 'ponytail': {
      back += `<path d="M${HX + 30},80C${HX + 80},90,${HX + 96},150,${HX + 84},230C${HX + 80},262,${HX + 64},290,${HX + 58},300C${HX + 64},250,${HX + 66},200,${HX + 54},150C${HX + 48},120,${HX + 38},100,${HX + 20},90Z" fill="${G}"/>`;
      back += `<path d="M${HX + 40},96C${HX + 76},130,${HX + 80},200,${HX + 64},280M${HX + 34},98C${HX + 66},140,${HX + 70},210,${HX + 60},270" stroke="${hl}" stroke-width="1.2" fill="none" opacity=".4"/>`;
      front += `<path d="${capPath(g, 4, 102, 144, 3)}" fill="${G}"/>`;
      front += combStrands(R, g, 30, hd, 0.5, 76, 104, 1, 0.9);
      front += `<rect x="${HX + 40}" y="86" width="10" height="7" rx="3" transform="rotate(40 ${HX + 45} 90)" fill="${col.accent}"/>`;
      front += sheen(`M${HX - 34},94Q${HX - 18},76,${HX + 8},74`, 0.3);
      break;
    }
    case 'braids': {
      front += `<path d="${capPath(g, 3, 103, 144, 2)}" fill="${G}"/>`;
      let rows = '';
      for (let i = -3; i <= 3; i++) rows += `M${HX + i * 11},104Q${HX + i * 13},84,${HX + i * 8},68`;
      front += `<path d="${rows}" stroke="${hd}" stroke-width="2" fill="none" opacity=".7"/>`;
      front += `<path d="${rows}" stroke="${hl}" stroke-width=".8" fill="none" opacity=".4" transform="translate(-2 0)"/>`;
      for (const s of [-1, 1]) {
        let b = '';
        for (let i = 0; i < 12; i++) {
          const y = 140 + i * 15, x = HX + s * (tw + 6) + Math.sin(i) * 1.5;
          b += `<ellipse cx="${f(x)}" cy="${y}" rx="6.5" ry="9" fill="${G}" transform="rotate(${(i % 2 ? 20 : -20) * s} ${f(x)} ${y})"/>`;
          b += `<path d="M${f(x - 4)},${y - 3}q4,-3,8,0" stroke="${hl}" stroke-width="1" fill="none" opacity=".45"/>`;
        }
        b += `<circle cx="${HX + s * (tw + 6)}" cy="322" r="4.5" fill="${col.accent}"/>`;
        front += b;
      }
      break;
    }
    case 'manbun': {
      back += `<circle cx="${HX}" cy="62" r="17" fill="${G}"/><path d="M${HX - 12},56q12,-12,26,2M${HX - 14},66q14,-8,28,0" stroke="${hl}" stroke-width="1.3" fill="none" opacity=".5"/>`;
      front += `<path d="${capPath(g, 5, 101, 144, 3)}" fill="${G}"/>`;
      let d = '';
      for (let i = 0; i < 30; i++) {
        const k = i / 29 - 0.5;
        d += `M${f(HX + k * (tw * 2 - 8))},${f(104 + Math.abs(k) * 26)}Q${f(HX + k * tw * 1.3)},${f(84)},${f(HX + k * 18)},${f(72 + R() * 4)}`;
      }
      front += `<path d="${d}" stroke="${hd}" stroke-width="1" fill="none" opacity=".55"/>`;
      front += `<path d="${d}" stroke="${hl}" stroke-width=".7" fill="none" opacity=".35" transform="translate(1.5 0)"/>`;
      front += `<rect x="${HX - 9}" y="72" width="18" height="6" rx="3" fill="${col.accent}"/>`;
      front += sheen(`M${HX - 30},92Q${HX - 14},76,${HX + 10},76`, 0.25);
      break;
    }
    case 'locs': {
      // thick locs falling past the shoulders, each with segmented texture
      const n = 22;
      let lb = '', lf = '';
      for (let i = 0; i < n; i++) {
        const k = i / (n - 1) - 0.5;
        const x0 = HX + k * tw * 1.7, y0 = 96 + Math.abs(k) * 30;
        const x1 = HX + k * (tw * 2.6 + 30) + (R() - 0.5) * 10, y1 = 250 + R() * 60 - Math.abs(k) * 40;
        const d = `M${f(x0)},${f(y0)}C${f(x0 + k * 40)},${f(y0 + 40)},${f(x1 - k * 10)},${f(y1 - 80)},${f(x1)},${f(y1)}`;
        lb += `<path d="${d}" stroke="${hd}" stroke-width="9.5" fill="none" stroke-linecap="round"/><path d="${d}" stroke="${hc}" stroke-width="7" fill="none" stroke-linecap="round"/>` +
          `<path d="${d}" stroke="${hl}" stroke-width="7" fill="none" stroke-dasharray="1.6 4.4" opacity=".45"/>`;
        if (t.locBeads && i % 4 === 1) lb += `<circle cx="${f(x1)}" cy="${f(y1 - 14)}" r="4.4" fill="url(#${u}gold)"/>`;
      }
      back += lb;
      front += `<path d="${capPath(g, 8, 100, 140, 5)}" fill="${G}"/>`;
      for (let i = 0; i < 9; i++) {
        const k = i / 8 - 0.5;
        const d = `M${f(HX + k * 20)},${f(74 + Math.abs(k) * 6)}Q${f(HX + k * tw * 1.9)},${f(92)},${f(HX + k * (tw * 2 + 14))},${f(124 + Math.abs(k) * 50)}`;
        lf += `<path d="${d}" stroke="${hd}" stroke-width="9" fill="none" stroke-linecap="round"/><path d="${d}" stroke="${hc}" stroke-width="6.6" fill="none" stroke-linecap="round"/><path d="${d}" stroke="${hl}" stroke-width="6.6" fill="none" stroke-dasharray="1.6 4.4" opacity=".45" stroke-linecap="round"/>`;
      }
      front += lf;
      break;
    }
    case 'pixie': {
      front += `<path d="${capPath(g, 7, 100, 138, 5)}" fill="${G}"/>`;
      // side-swept fringe made of pointed locks
      let fr = '';
      for (let i = 0; i < 9; i++) {
        const x = HX - tw + 6 + i * ((tw * 2 - 10) / 8);
        fr += `M${f(x - 8)},86Q${f(x - 2)},${f(104 + R() * 4)},${f(x + 10)},${f(112 + R() * 8 - i * 1.2)}Q${f(x + 4)},98,${f(x + 10)},86Z`;
      }
      front += `<path d="${fr}" fill="${G}"/>`;
      front += `<path d="${fr}" fill="none" stroke="${hd}" stroke-width=".9" opacity=".5"/>`;
      for (const sd of [-1, 1]) front += `<path d="M${HX + sd * (tw + 4)},110C${HX + sd * (tw + 8)},126,${HX + sd * (tw + 4)},142,${HX + sd * (tw - 2)},150L${HX + sd * (tw - 4)},120Z" fill="${G}"/>`;
      front += combStrands(R, g, 20, hd, 0.4, 70, 96, 1, 0.9);
      front += sheen(`M${HX - 30},86Q${HX - 10},70,${HX + 18},74`, 0.3);
      break;
    }
    default:
  }
  return { back, front };
}

// ---- hats --------------------------------------------------------------------

export function buildHat(t, g, col, u) {
  const R = rng(t.seed * 17 + 2);
  const hc = col.hat, hd = shade(hc, -0.35), hl = shade(hc, 0.3);
  const band = col.hatBand;
  const tw = g.tw;
  const shadow = (y, rx, op = 0.3) => `<ellipse cx="${HX}" cy="${y}" rx="${rx}" ry="12" fill="#1a0a04" opacity="${op}"/>`;
  switch (t.hat) {
    case 'fedora':
    case 'panama':
    case 'wide': {
      const wide = t.hat === 'wide';
      const bw = wide ? 112 : t.hat === 'panama' ? 86 : 80;
      const by = wide ? 92 : 94;
      let s = shadow(by + 14, tw + 6, 0.32);
      // back of brim
      s += `<path d="M${HX - bw},${by + 2}C${HX - bw + 10},${by - 22},${HX + bw - 10},${by - 22},${HX + bw},${by + 2}Z" fill="${hd}"/>`;
      // crown with pinch
      s += `<path d="M${HX - 50},${by}C${HX - 54},${by - 30},${HX - 46},${by - 52},${HX - 24},${by - 54}C${HX - 10},${by - 46},${HX + 10},${by - 46},${HX + 24},${by - 54}C${HX + 46},${by - 52},${HX + 54},${by - 30},${HX + 50},${by}Z" fill="url(#${u}hatG)"/>`;
      s += `<path d="M${HX - 16},${by - 48}C${HX - 6},${by - 38},${HX + 6},${by - 38},${HX + 16},${by - 48}" stroke="${hd}" stroke-width="1.6" fill="none" opacity=".35"/>`;
      s += `<path d="M${HX - 30},${by - 50}C${HX - 40},${by - 36},${HX - 42},${by - 18},${HX - 38},${by - 4}" stroke="${hl}" stroke-width="3" fill="none" opacity=".35" stroke-linecap="round"/>`;
      if (t.hat === 'panama') {
        let w = '';
        for (let i = 0; i < 9; i++) w += `M${HX - 50},${by - 4 - i * 5.5}L${HX + 50},${by - 4 - i * 5.5}`;
        s += `<path d="${w}" stroke="${hd}" stroke-width=".6" opacity=".35" clip-path="url(#${u}crownClip)"/>`;
        s += `<clipPath id="${u}crownClip"><path d="M${HX - 50},${by}C${HX - 54},${by - 30},${HX - 46},${by - 52},${HX - 24},${by - 54}C${HX - 10},${by - 46},${HX + 10},${by - 46},${HX + 24},${by - 54}C${HX + 46},${by - 52},${HX + 54},${by - 30},${HX + 50},${by}Z"/></clipPath>`;
      }
      // band
      s += `<path d="M${HX - 51},${by - 14}C${HX - 20},${by - 10},${HX + 20},${by - 10},${HX + 51},${by - 14}L${HX + 50},${by - 1}C${HX + 20},${by + 3},${HX - 20},${by + 3},${HX - 50},${by - 1}Z" fill="${band}"/>`;
      s += `<path d="M${HX - 51},${by - 12}C${HX - 20},${by - 8},${HX + 20},${by - 8},${HX + 51},${by - 12}" stroke="#fff" stroke-width="1" opacity=".2" fill="none"/>`;
      if (t.hatFeather) s += `<path d="M${HX + 36},${by - 8}C${HX + 50},${by - 30},${HX + 62},${by - 46},${HX + 58},${by - 60}C${HX + 50},${by - 44},${HX + 44},${by - 26},${HX + 36},${by - 8}Z" fill="${t.hatFeather}"/><path d="M${HX + 37},${by - 9}Q${HX + 52},${by - 34},${HX + 57},${by - 58}" stroke="#fff" stroke-width=".7" opacity=".5" fill="none"/>`;
      // front brim
      s += `<path d="M${HX - bw},${by + 2}C${HX - bw + 8},${by + 16},${HX - 40},${by + 20},${HX},${by + 18}C${HX + 40},${by + 20},${HX + bw - 8},${by + 16},${HX + bw},${by + 2}C${HX + bw - 20},${by - 6},${HX - bw + 20},${by - 6},${HX - bw},${by + 2}Z" fill="url(#${u}hatG)"/>`;
      s += `<path d="M${HX - bw + 2},${by + 3}C${HX - bw + 10},${by + 15},${HX - 40},${by + 19},${HX},${by + 17}C${HX + 40},${by + 19},${HX + bw - 10},${by + 15},${HX + bw - 2},${by + 3}" stroke="${hd}" stroke-width="1.6" fill="none" opacity=".6"/>`;
      return s;
    }
    case 'flatcap': {
      let s = shadow(108, tw, 0.25);
      s += `<path d="M${HX - tw - 6},108C${HX - tw - 10},76,${HX - 30},58,${HX + 6},58C${HX + 46},58,${HX + tw + 14},78,${HX + tw + 8},106C${HX + 30},96,${HX - 30},98,${HX - tw - 6},108Z" fill="url(#${u}hatG)"/>`;
      s += `<path d="M${HX - tw - 6},108C${HX - 30},98,${HX + 30},96,${HX + tw + 8},106C${HX + 40},122,${HX - 40},124,${HX - tw - 6},108Z" fill="${hd}"/>`;
      s += `<path d="M${HX - tw},96C${HX - 20},84,${HX + 30},84,${HX + tw + 4},94" stroke="${hd}" stroke-width="1.5" fill="none" opacity=".7"/>`;
      s += `<circle cx="${HX + 6}" cy="60" r="3.5" fill="${hd}"/>`;
      s += `<path d="${checkLines(HX - tw, 60, tw * 2 + 10, 48, 7)}" stroke="${hl}" stroke-width=".7" opacity=".3" clip-path="url(#${u}capClip)"/>`;
      s += `<clipPath id="${u}capClip"><path d="M${HX - tw - 6},108C${HX - tw - 10},76,${HX - 30},58,${HX + 6},58C${HX + 46},58,${HX + tw + 14},78,${HX + tw + 8},106C${HX + 30},96,${HX - 30},98,${HX - tw - 6},108Z"/></clipPath>`;
      return s;
    }
    case 'beret':
      return shadow(104, tw - 4, 0.2) +
        `<path d="M${HX - tw - 4},104C${HX - tw - 20},70,${HX - 10},54,${HX + 30},58C${HX + 70},62,${HX + tw + 22},84,${HX + tw + 2},102C${HX + 20},92,${HX - 30},94,${HX - tw - 4},104Z" fill="url(#${u}hatG)"/>` +
        `<path d="M${HX - tw - 4},104C${HX - 30},94,${HX + 20},92,${HX + tw + 2},102" stroke="${hd}" stroke-width="3" fill="none"/>` +
        `<path d="M${HX + 12},58l2,-7" stroke="${hd}" stroke-width="2.4" stroke-linecap="round"/>`;
    case 'captain':
      return shadow(106, tw, 0.28) +
        `<path d="M${HX - tw - 2},98C${HX - tw - 12},70,${HX - 40},58,${HX},58C${HX + 40},58,${HX + tw + 12},70,${HX + tw + 2},98Z" fill="#f6f3ea"/>` +
        `<path d="M${HX - tw - 2},98C${HX - tw - 12},70,${HX - 40},58,${HX},58C${HX + 40},58,${HX + tw + 12},70,${HX + tw + 2},98Z" fill="url(#${u}clothShade)"/>` +
        `<rect x="${HX - tw}" y="88" width="${tw * 2}" height="14" rx="3" fill="#1d2433"/>` +
        `<path d="M${HX - tw},101C${HX - 30},120,${HX + 30},120,${HX + tw},101Z" fill="#11151f"/>` +
        `<path d="M${HX - tw + 6},104C${HX - 30},116,${HX + 30},116,${HX + tw - 6},104" stroke="#fff" stroke-width="1" opacity=".25" fill="none"/>` +
        `<path d="M${HX - tw},90H${HX + tw}" stroke="${shade('#d4a73a', 0.1)}" stroke-width="1.6"/>` +
        `<g transform="translate(${HX} 80)"><ellipse rx="9" ry="7" fill="#1d2433"/><path d="M0,-5v10M-4,-2h8M-5,2q5,5,10,0" stroke="url(#${u}gold)" stroke-width="1.6" fill="none" stroke-linecap="round"/></g>`;
    case 'bandana': {
      let s = `<path d="M${HX - tw - 4},112C${HX - tw - 8},76,${HX - 30},62,${HX},62C${HX + 30},62,${HX + tw + 8},76,${HX + tw + 4},112C${HX + 20},102,${HX - 20},102,${HX - tw - 4},112Z" fill="url(#${u}hatG)"/>`;
      s += `<path d="M${HX - tw - 4},112C${HX - tw - 8},76,${HX - 30},62,${HX},62C${HX + 30},62,${HX + tw + 8},76,${HX + tw + 4},112C${HX + 20},102,${HX - 20},102,${HX - tw - 4},112Z" fill="url(#${u}dotsHat)" opacity=".9"/>`;
      s += `<path d="M${HX + tw},96l18,8l-6,18l-10,-12Z M${HX + tw},98l20,-6l4,14Z" fill="${hd}"/>`;
      s += `<circle cx="${HX + tw + 2}" cy="99" r="6" fill="${hc}"/>`;
      return s;
    }
    case 'chef': {
      let s = shadow(104, tw - 4, 0.18);
      s += `<path d="M${HX - tw + 2},104L${HX - tw + 4},66C${HX - tw - 18},60,${HX - tw - 10},20,${HX - 20},26C${HX - 16},4,${HX + 18},4,${HX + 22},24C${HX + tw + 10},18,${HX + tw + 16},60,${HX + tw - 4},66L${HX + tw - 2},104Z" fill="#fbfaf6"/>`;
      s += `<path d="M${HX - tw + 2},104L${HX - tw + 4},66C${HX - tw - 18},60,${HX - tw - 10},20,${HX - 20},26C${HX - 16},4,${HX + 18},4,${HX + 22},24C${HX + tw + 10},18,${HX + tw + 16},60,${HX + tw - 4},66L${HX + tw - 2},104Z" fill="url(#${u}clothShade)"/>`;
      s += `<path d="M${HX - 24},30q4,20,2,36M${HX + 4},20q2,24,0,46M${HX + 26},28q-2,20,0,38" stroke="#c9c3b8" stroke-width="1.4" fill="none"/>`;
      s += `<rect x="${HX - tw + 2}" y="84" width="${tw * 2 - 4}" height="20" fill="#f1eee6"/><path d="M${HX - tw + 2},86H${HX + tw - 2}" stroke="#d6d0c4" stroke-width="1"/>`;
      return s;
    }
    case 'sunhat': {
      const by = 92, bw = 118;
      let s = shadow(by + 16, tw + 8, 0.3);
      const brimBack = `M${HX - bw},${by + 6}C${HX - bw + 6},${by - 26},${HX + bw - 6},${by - 26},${HX + bw},${by + 6}Z`;
      s += `<path d="${brimBack}" fill="${hd}"/>`;
      const crown = `M${HX - 48},${by}C${HX - 52},${by - 34},${HX - 30},${by - 50},${HX},${by - 50}C${HX + 30},${by - 50},${HX + 52},${by - 34},${HX + 48},${by}Z`;
      s += `<path d="${crown}" fill="url(#${u}hatG)"/>`;
      let w = '';
      for (let i = 0; i < 9; i++) w += `M${HX - 52},${by - 4 - i * 5.5}L${HX + 52},${by - 4 - i * 5.5}`;
      s += `<clipPath id="${u}crownClip"><path d="${crown}"/></clipPath><path d="${w}" stroke="${hd}" stroke-width=".8" opacity=".4" clip-path="url(#${u}crownClip)"/>`;
      s += `<path d="M${HX - 49},${by - 16}C${HX - 20},${by - 10},${HX + 20},${by - 10},${HX + 49},${by - 16}L${HX + 49},${by - 2}C${HX + 20},${by + 3},${HX - 20},${by + 3},${HX - 49},${by - 2}Z" fill="${band}"/>`;
      s += `<path d="M${HX + 40},${by - 8}q22,10,18,34q-8,-14,-20,-22Z" fill="${band}"/><path d="M${HX + 34},${by - 8}q10,14,0,36q-4,-18,0,-36Z" fill="${shade(band, -0.2)}"/>`;
      if (t.hatFlower) {
        let p = '';
        for (let i = 0; i < 6; i++) p += `<ellipse cx="0" cy="-6" rx="4.6" ry="7" transform="rotate(${i * 60})" fill="${t.hatFlower}"/>`;
        s += `<g transform="translate(${HX - 34} ${by - 12})">${p}<circle r="3.4" fill="#ffd34a"/></g><g transform="translate(${HX - 20} ${by - 8}) scale(.7)">${p}<circle r="3.4" fill="#ffd34a"/></g>`;
      }
      const brimFront = `M${HX - bw},${by + 6}C${HX - bw + 2},${by + 22},${HX - 60},${by + 30},${HX - 30},${by + 24}C${HX - 10},${by + 20},${HX + 10},${by + 20},${HX + 30},${by + 24}C${HX + 60},${by + 30},${HX + bw - 2},${by + 22},${HX + bw},${by + 6}C${HX + bw - 20},${by - 6},${HX - bw + 20},${by - 6},${HX - bw},${by + 6}Z`;
      s += `<path d="${brimFront}" fill="url(#${u}hatG)"/>`;
      s += `<clipPath id="${u}brimClip"><path d="${brimFront}"/></clipPath>`;
      let r = '';
      for (let i = 0; i < 26; i++) { const a = -1 + (i / 25) * 2; r += `M${f(HX + a * 46)},${by + 4}L${f(HX + a * (bw + 6))},${f(by + 14 + (1 - a * a) * 12)}`; }
      s += `<path d="${r}" stroke="${hd}" stroke-width=".7" opacity=".35" clip-path="url(#${u}brimClip)"/>`;
      s += `<path d="M${HX - bw + 4},${by + 8}C${HX - 60},${by + 26},${HX - 10},${by + 18},${HX},${by + 20}C${HX + 10},${by + 18},${HX + 60},${by + 26},${HX + bw - 4},${by + 8}" stroke="${hd}" stroke-width="1.6" fill="none" opacity=".5"/>`;
      return s;
    }
    case 'beanie': {
      let s = shadow(110, tw, 0.22);
      const dome = `M${HX - tw - 6},112C${HX - tw - 10},70,${HX - 30},48,${HX},48C${HX + 30},48,${HX + tw + 10},70,${HX + tw + 6},112Z`;
      s += `<path d="${dome}" fill="url(#${u}hatG)"/>`;
      let rib = '';
      for (let i = -6; i <= 6; i++) rib += `M${HX + i * 8},96Q${HX + i * 6.6},70,${HX + i * 3},52`;
      s += `<path d="${rib}" stroke="${hd}" stroke-width="2.2" fill="none" opacity=".45"/><path d="${rib}" stroke="${hl}" stroke-width=".9" fill="none" opacity=".4" transform="translate(-2 0)"/>`;
      s += `<path d="M${HX - tw - 8},92C${HX - 30},84,${HX + 30},84,${HX + tw + 8},92L${HX + tw + 7},114C${HX + 30},106,${HX - 30},106,${HX - tw - 7},114Z" fill="${hd}"/>`;
      s += `<path d="M${HX - tw - 8},103C${HX - 30},95,${HX + 30},95,${HX + tw + 8},103" stroke="${hc}" stroke-width="20" fill="none" stroke-dasharray="2.2 2.4" opacity=".7"/>`;
      if (t.hatBand) s += `<path d="M${HX - tw - 2},74C${HX - 30},64,${HX + 30},64,${HX + tw + 2},74" stroke="${band}" stroke-width="5" fill="none" stroke-dasharray="5 3"/>`;
      // pom-pom
      let pom = '';
      for (let i = 0; i < 26; i++) { const a = R() * Math.PI * 2, d = R() * 12; pom += `M${f(HX + Math.cos(a) * d)},${f(40 + Math.sin(a) * d)}l${f(Math.cos(a) * 5)},${f(Math.sin(a) * 5)}`; }
      s += `<circle cx="${HX}" cy="40" r="15" fill="${t.pomColor || hl}"/><path d="${pom}" stroke="${shade(t.pomColor || hl, -0.25)}" stroke-width="1.6" stroke-linecap="round"/><circle cx="${HX - 5}" cy="35" r="5" fill="#fff" opacity=".25"/>`;
      return s;
    }
    case 'ranger':
    case 'bucket':
    case 'pith':
    case 'tophat': {
      const kind = t.hat;
      const by = 96;
      const bw = kind === 'ranger' ? 94 : kind === 'bucket' ? 70 : kind === 'pith' ? 74 : 74;
      let s = shadow(by + 14, tw + 6, 0.32);
      if (kind !== 'pith') s += `<path d="M${HX - bw},${by + 2}C${HX - bw + 10},${by - 20},${HX + bw - 10},${by - 20},${HX + bw},${by + 2}Z" fill="${hd}"/>`;
      let crown;
      if (kind === 'ranger') crown = `M${HX - 46},${by}C${HX - 48},${by - 30},${HX - 24},${by - 58},${HX},${by - 64}C${HX + 24},${by - 58},${HX + 48},${by - 30},${HX + 46},${by}Z`;
      else if (kind === 'bucket') crown = `M${HX - 50},${by + 2}C${HX - 52},${by - 30},${HX - 40},${by - 46},${HX},${by - 46}C${HX + 40},${by - 46},${HX + 52},${by - 30},${HX + 50},${by + 2}Z`;
      else if (kind === 'pith') crown = `M${HX - 58},${by + 4}C${HX - 60},${by - 40},${HX - 34},${by - 64},${HX},${by - 64}C${HX + 34},${by - 64},${HX + 60},${by - 40},${HX + 58},${by + 4}Z`;
      else crown = `M${HX - 44},${by}L${HX - 48},${by - 92}C${HX - 20},${by - 98},${HX + 20},${by - 98},${HX + 48},${by - 92}L${HX + 44},${by}Z`;
      s += `<path d="${crown}" fill="url(#${u}hatG)"/>`;
      if (kind === 'ranger') {
        s += `<path d="M${HX},${by - 62}L${HX},${by - 36}M${HX - 22},${by - 44}L${HX - 8},${by - 30}M${HX + 22},${by - 44}L${HX + 8},${by - 30}" stroke="${hd}" stroke-width="2.4" opacity=".45" stroke-linecap="round"/>`;
        s += `<path d="M${HX - 30},${by - 46}C${HX - 40},${by - 30},${HX - 42},${by - 16},${HX - 38},${by - 4}" stroke="${hl}" stroke-width="3" fill="none" opacity=".35" stroke-linecap="round"/>`;
      } else if (kind === 'pith') {
        s += `<path d="M${HX},${by - 64}V${by}M${HX - 30},${by - 56}Q${HX - 40},${by - 20},${HX - 36},${by + 2}M${HX + 30},${by - 56}Q${HX + 40},${by - 20},${HX + 36},${by + 2}" stroke="${hd}" stroke-width="1.3" fill="none" opacity=".45"/>`;
        s += `<ellipse cx="${HX}" cy="${by - 64}" rx="8" ry="4" fill="${hd}"/><path d="M${HX - 40},${by - 50}C${HX - 48},${by - 30},${HX - 48},${by - 14},${HX - 44},${by}" stroke="${hl}" stroke-width="4" fill="none" opacity=".35" stroke-linecap="round"/>`;
      } else if (kind === 'tophat') {
        s += `<ellipse cx="${HX}" cy="${by - 93}" rx="48" ry="7" fill="${shade(hc, 0.12)}"/><path d="M${HX - 34},${by - 86}L${HX - 32},${by - 8}" stroke="${hl}" stroke-width="5" opacity=".3" stroke-linecap="round"/>`;
      } else {
        s += `<path d="M${HX - 30},${by - 40}C${HX - 40},${by - 26},${HX - 42},${by - 12},${HX - 40},${by}" stroke="${hl}" stroke-width="3" fill="none" opacity=".35" stroke-linecap="round"/>`;
        s += `<path d="M${HX - 49},${by - 4}C${HX - 20},${by},${HX + 20},${by},${HX + 49},${by - 4}" stroke="${hd}" stroke-width="1" stroke-dasharray="3 2" fill="none" opacity=".7"/>`;
      }
      // band
      if (kind !== 'bucket') {
        const bh = kind === 'tophat' ? 18 : 12;
        const hw = kind === 'pith' ? 58 : kind === 'tophat' ? 45 : 47;
        s += `<path d="M${HX - hw},${by - bh}C${HX - 20},${by - bh + 4},${HX + 20},${by - bh + 4},${HX + hw},${by - bh}L${HX + hw - 1},${by}C${HX + 20},${by + 4},${HX - 20},${by + 4},${HX - hw + 1},${by}Z" fill="${band}"/>`;
        if (kind === 'ranger') s += `<path d="M${HX + 30},${by - 10}l6,-2l6,2l-6,2Z" fill="url(#${u}gold)"/>`;
        if (t.hatFeather) s += `<path d="M${HX + 34},${by - 10}C${HX + 50},${by - 34},${HX + 62},${by - 54},${HX + 58},${by - 70}C${HX + 50},${by - 50},${HX + 44},${by - 30},${HX + 34},${by - 10}Z" fill="${t.hatFeather}"/>`;
        if (t.hatSeeds) for (let i = 0; i < 5; i++) s += `<g transform="translate(${HX - 28 + i * 14} ${by - bh / 2 + 1})"><circle r="4.2" fill="${col.seeds[i]}"/><circle cx="-1.4" cy="-1.4" r="1.4" fill="#fff" opacity=".8"/></g>`;
      }
      // front brim
      if (kind === 'pith') {
        s += `<path d="M${HX - bw},${by + 6}C${HX - bw + 4},${by - 8},${HX + bw - 4},${by - 8},${HX + bw},${by + 6}C${HX + bw - 6},${by + 22},${HX - bw + 6},${by + 22},${HX - bw},${by + 6}Z" fill="url(#${u}hatG)"/>`;
        s += `<path d="M${HX - bw + 6},${by + 12}C${HX - 30},${by + 22},${HX + 30},${by + 22},${HX + bw - 6},${by + 12}" stroke="${hd}" stroke-width="1.4" fill="none" opacity=".5"/>`;
      } else if (kind === 'bucket') {
        s += `<path d="M${HX - 52},${by - 2}C${HX - 20},${by + 2},${HX + 20},${by + 2},${HX + 52},${by - 2}L${HX + bw},${by + 18}C${HX + 30},${by + 28},${HX - 30},${by + 28},${HX - bw},${by + 18}Z" fill="url(#${u}hatG)"/>`;
        s += `<path d="M${HX - bw + 4},${by + 14}C${HX - 30},${by + 22},${HX + 30},${by + 22},${HX + bw - 4},${by + 14}" stroke="${hd}" stroke-width="1" stroke-dasharray="3 2" fill="none" opacity=".7"/>`;
      } else {
        const curl = kind === 'tophat' ? 8 : 0;
        s += `<path d="M${HX - bw},${by + 2 - curl}C${HX - bw + 8},${by + 16},${HX - 40},${by + 18},${HX},${by + 16}C${HX + 40},${by + 18},${HX + bw - 8},${by + 16},${HX + bw},${by + 2 - curl}C${HX + bw - 20},${by - 4},${HX - bw + 20},${by - 4},${HX - bw},${by + 2 - curl}Z" fill="url(#${u}hatG)"/>`;
        s += `<path d="M${HX - bw + 2},${by + 3 - curl}C${HX - bw + 10},${by + 15},${HX - 40},${by + 17},${HX},${by + 15}C${HX + 40},${by + 17},${HX + bw - 10},${by + 15},${HX + bw - 2},${by + 3 - curl}" stroke="${hd}" stroke-width="1.6" fill="none" opacity=".6"/>`;
      }
      return s;
    }
    case 'cap': {
      let s = shadow(108, tw, 0.25);
      const dome = `M${HX - tw - 5},110C${HX - tw - 8},74,${HX - 30},56,${HX},56C${HX + 30},56,${HX + tw + 8},74,${HX + tw + 5},110C${HX + 30},102,${HX - 30},102,${HX - tw - 5},110Z`;
      s += `<path d="${dome}" fill="url(#${u}hatG)"/>`;
      s += `<path d="M${HX},57V104M${HX - 30},64Q${HX - 40},84,${HX - 42},106M${HX + 30},64Q${HX + 40},84,${HX + 42},106" stroke="${hd}" stroke-width="1.2" fill="none" opacity=".55"/>`;
      s += `<circle cx="${HX}" cy="57" r="4" fill="${hd}"/>`;
      if (t.capBack) {
        s += `<path d="M${HX - 16},108Q${HX},96,${HX + 16},108Z" fill="${col.hair}"/><path d="M${HX - 18},106H${HX + 18}" stroke="${band}" stroke-width="3"/>`;
      } else {
        s += `<path d="M${HX - tw - 6},104C${HX - 30},96,${HX + 30},96,${HX + tw + 6},104C${HX + tw + 4},118,${HX + 30},124,${HX},124C${HX - 30},124,${HX - tw - 4},118,${HX - tw - 6},104Z" fill="${band}"/>`;
        s += `<path d="M${HX - tw},110C${HX - 30},118,${HX + 30},118,${HX + tw},110" stroke="#fff" stroke-width="1" opacity=".25" fill="none"/>`;
        if (t.capLogo) s += `<g transform="translate(${HX} 80)"><circle r="11" fill="#fff" opacity=".9"/><circle r="5" fill="${t.capLogo}"/><circle cx="-1.5" cy="-1.5" r="1.6" fill="#fff" opacity=".8"/></g>`;
      }
      return s;
    }
    case 'headwrap': {
      // sculpted gele: folded fabric fanning above the head
      let s = shadow(108, tw, 0.2);
      const base = `M${HX - tw - 8},116C${HX - tw - 14},70,${HX - 30},52,${HX},52C${HX + 30},52,${HX + tw + 14},70,${HX + tw + 8},116C${HX + 30},104,${HX - 30},104,${HX - tw - 8},116Z`;
      s += `<path d="${base}" fill="url(#${u}hatG)"/>`;
      const folds = [[-70, 34, -20], [-40, 22, -8], [40, 22, 8], [70, 34, 20], [0, 12, 0]];
      for (const [dx, y, r] of folds) {
        const p = `M${HX + dx * 0.4},${y + 50}C${HX + dx * 0.2 - 20},${y + 10},${HX + dx - 26},${y - 8},${HX + dx},${y}C${HX + dx + 26},${y - 8},${HX + dx * 0.2 + 20},${y + 10},${HX + dx * 0.4 + 6},${y + 50}Z`;
        s += `<path d="${p}" fill="url(#${u}hatG)" stroke="${hd}" stroke-width="1" transform="rotate(${r} ${HX + dx * 0.4} ${y + 50})"/>`;
        s += `<path d="M${HX + dx - 18},${y + 2}C${HX + dx - 6},${y - 4},${HX + dx + 6},${y - 4},${HX + dx + 18},${y + 2}" stroke="url(#${u}gold)" stroke-width="1.6" fill="none" transform="rotate(${r} ${HX + dx * 0.4} ${y + 50})"/>`;
      }
      s += `<path d="M${HX - tw - 6},100C${HX - 30},86,${HX + 30},86,${HX + tw + 6},100" stroke="url(#${u}gold)" stroke-width="3" fill="none"/>`;
      s += `<path d="${base}" fill="url(#${u}dotsHat)" opacity=".35"/>`;
      return s;
    }
    case 'headphones': {
      const cw = g.cw;
      let s = `<path d="M${HX - cw - 8},146C${HX - cw - 14},70,${HX + cw + 14},70,${HX + cw + 8},146" stroke="#1c1c22" stroke-width="9" fill="none"/>`;
      s += `<path d="M${HX - cw - 8},146C${HX - cw - 14},70,${HX + cw + 14},70,${HX + cw + 8},146" stroke="${band}" stroke-width="3" fill="none" opacity=".9"/>`;
      s += `<path d="M${HX - 30},74Q${HX},62,${HX + 30},74" stroke="#fff" stroke-width="2" fill="none" opacity=".25"/>`;
      for (const sd of [-1, 1]) {
        s += `<g transform="translate(${HX + sd * (cw + 8)} 156)"><rect x="-12" y="-21" width="24" height="42" rx="11" fill="#24242c" stroke="#0e0e12"/><rect x="${sd < 0 ? -12 : 2}" y="-17" width="10" height="34" rx="5" fill="${hc}"/><circle cx="${sd * -2}" cy="0" r="6" fill="${band}" opacity=".9"/><path d="M-6,-14v18" stroke="#fff" stroke-width="1.6" opacity=".25"/></g>`;
      }
      return s;
    }
    default:
      return '';
  }
  // (unreachable)
}

function checkLines(x, y, w, h, step) {
  let d = '';
  for (let i = 0; i <= w; i += step) d += `M${x + i},${y}v${h}`;
  for (let j = 0; j <= h; j += step) d += `M${x},${y + j}h${w}`;
  return d;
}

// ---- eyewear -----------------------------------------------------------------

export function buildEyewear(t, g, col, u) {
  const L = HX - g.spacing, Rr = HX + g.spacing, y = 151;
  const frame = col.frame;
  switch (t.eyewear) {
    case 'glasses':
      return `<g fill="none" stroke="${frame}" stroke-width="2.2">` +
        `<rect x="${L - 15}" y="${y - 11}" width="30" height="22" rx="9" fill="#bfe3ff" fill-opacity=".12"/>` +
        `<rect x="${Rr - 15}" y="${y - 11}" width="30" height="22" rx="9" fill="#bfe3ff" fill-opacity=".12"/>` +
        `<path d="M${L + 15},${y - 3}Q${HX},${y - 8},${Rr - 15},${y - 3}M${L - 15},${y - 4}L${HX - g.cw + 1},${y - 6}M${Rr + 15},${y - 4}L${HX + g.cw - 1},${y - 6}"/></g>` +
        `<path d="M${L - 9},${y - 6}l7,-3M${Rr - 9},${y - 6}l7,-3" stroke="#fff" stroke-width="2" opacity=".5" stroke-linecap="round"/>`;
    case 'reading':
      return `<g fill="none" stroke="${frame}" stroke-width="1.8">` +
        `<path d="M${L - 14},${y + 2}h28q0,12,-14,12q-14,0,-14,-12Z" fill="#dff1ff" fill-opacity=".18"/>` +
        `<path d="M${Rr - 14},${y + 2}h28q0,12,-14,12q-14,0,-14,-12Z" fill="#dff1ff" fill-opacity=".18"/>` +
        `<path d="M${L + 14},${y + 3}Q${HX},${y - 1},${Rr - 14},${y + 3}M${L - 14},${y + 2}L${HX - g.cw + 1},${y - 5}M${Rr + 14},${y + 2}L${HX + g.cw - 1},${y - 5}"/></g>`;
    case 'sunglasses':
    case 'aviators': {
      const av = t.eyewear === 'aviators';
      const lens = (cx) => av
        ? `M${cx - 16},${y - 9}Q${cx},${y - 13},${cx + 16},${y - 9}Q${cx + 17},${y + 6},${cx + 6},${y + 12}Q${cx - 4},${y + 15},${cx - 12},${y + 8}Q${cx - 18},${y + 2},${cx - 16},${y - 9}Z`
        : `M${cx - 17},${y - 10}H${cx + 17}Q${cx + 18},${y + 6},${cx + 8},${y + 11}Q${cx},${y + 13},${cx - 8},${y + 11}Q${cx - 18},${y + 6},${cx - 17},${y - 10}Z`;
      const lc = (cx) => cx < HX ? L : Rr;
      return `<g data-p="shades">` +
        `<path d="${lens(L)}" fill="url(#${u}lens)" stroke="${av ? `url(#${u}gold)` : frame}" stroke-width="${av ? 1.6 : 3}"/>` +
        `<path d="${lens(Rr)}" fill="url(#${u}lens)" stroke="${av ? `url(#${u}gold)` : frame}" stroke-width="${av ? 1.6 : 3}"/>` +
        `<path d="M${L + 16},${y - 7}Q${HX},${y - 12},${Rr - 16},${y - 7}${av ? `M${L + 14},${y - 10}Q${HX},${y - 15},${Rr - 14},${y - 10}` : ''}M${L - 16},${y - 8}L${HX - g.cw + 1},${y - 8}M${Rr + 16},${y - 8}L${HX + g.cw - 1},${y - 8}" stroke="${av ? `url(#${u}gold)` : frame}" stroke-width="2" fill="none"/>` +
        `<path d="M${lc(L) - 10},${y - 5}l10,-3M${lc(L) - 8},${y + 2}l14,-6M${Rr - 10},${y - 5}l10,-3M${Rr - 8},${y + 2}l14,-6" stroke="#fff" stroke-width="1.6" opacity=".35" stroke-linecap="round"/>` +
        `</g>`;
    }
    case 'round':
      return `<g fill="none" stroke="${t.frameColor ? frame : `url(#${u}gold)`}" stroke-width="1.8">` +
        `<circle cx="${L}" cy="${y}" r="14" fill="#dff1ff" fill-opacity=".14"/><circle cx="${Rr}" cy="${y}" r="14" fill="#dff1ff" fill-opacity=".14"/>` +
        `<path d="M${L + 14},${y - 2}Q${HX},${y - 9},${Rr - 14},${y - 2}M${L - 14},${y - 3}L${HX - g.cw + 1},${y - 6}M${Rr + 14},${y - 3}L${HX + g.cw - 1},${y - 6}"/></g>` +
        `<path d="M${L - 8},${y - 7}a10,10 0 0 1 8,-4M${Rr - 8},${y - 7}a10,10 0 0 1 8,-4" stroke="#fff" stroke-width="1.8" opacity=".5" fill="none" stroke-linecap="round"/>`;
    case 'cateye': {
      const lens = (cx, s) => `M${cx - 16 * s},${y - 6}Q${cx - 18 * s},${y - 16},${cx - 4 * s},${y - 11}L${cx + 15 * s},${y - 9}Q${cx + 16 * s},${y + 9},${cx},${y + 10}Q${cx - 15 * s},${y + 8},${cx - 16 * s},${y - 6}Z`;
      return `<g fill="#ffe6f0" fill-opacity=".12" stroke="${frame}" stroke-width="2.6" stroke-linejoin="round"><path d="${lens(L, 1)}"/><path d="${lens(Rr, -1)}"/></g>` +
        `<path d="M${L + 15},${y - 6}Q${HX},${y - 10},${Rr - 15},${y - 6}" stroke="${frame}" stroke-width="2.2" fill="none"/>` +
        `<circle cx="${L - 13}" cy="${y - 11}" r="1.4" fill="#fff"/><circle cx="${Rr + 13}" cy="${y - 11}" r="1.4" fill="#fff"/>`;
    }
    case 'monocle':
      return `<circle cx="${Rr}" cy="${y}" r="15" fill="#dff1ff" fill-opacity=".16" stroke="url(#${u}gold)" stroke-width="2.6"/>` +
        `<path d="M${Rr + 9},${y - 8}a12,12 0 0 0 -12,-4" stroke="#fff" stroke-width="2" fill="none" opacity=".6"/>` +
        `<path d="M${Rr + 12},${y + 9}C${Rr + 24},${y + 40},${Rr + 6},${y + 70},${Rr + 26},${y + 110}" stroke="url(#${u}gold)" stroke-width="1.2" fill="none" stroke-dasharray="2 1"/>`;
    case 'masque': {
      const m = `M${HX},${y - 6}C${HX - 14},${y - 20},${L - 30},${y - 22},${L - 34},${y - 10}C${L - 36},${y + 4},${L - 20},${y + 16},${HX - 8},${y + 10}Q${HX},${y + 4},${HX + 8},${y + 10}C${Rr + 20},${y + 16},${Rr + 36},${y + 4},${Rr + 34},${y - 10}C${Rr + 30},${y - 22},${HX + 14},${y - 20},${HX},${y - 6}Z` +
        `M${L - 14},${y}C${L - 12},${y - 11},${L + 12},${y - 11},${L + 15},${y}C${L + 10},${y + 7},${L - 10},${y + 7},${L - 14},${y}Z` +
        `M${Rr + 14},${y}C${Rr + 12},${y - 11},${Rr - 12},${y - 11},${Rr - 15},${y}C${Rr - 10},${y + 7},${Rr + 10},${y + 7},${Rr + 14},${y}Z`;
      return `<path d="${m}" fill="${t.maskColor || '#1a1424'}" fill-rule="evenodd" stroke="url(#${u}gold)" stroke-width="1.6"/>` +
        `<path d="M${L - 26},${y - 14}Q${L - 6},${y - 22},${HX - 6},${y - 10}" stroke="#fff" stroke-width="1.6" fill="none" opacity=".25"/>` +
        `<path d="M${L - 34},${y - 10}l-12,-14l6,16ZM${Rr + 34},${y - 10}l12,-14l-6,16Z" fill="url(#${u}gold)"/>` +
        [L - 22, Rr + 22].map((x) => `<circle cx="${x}" cy="${y - 9}" r="2" fill="${col.gem || '#5ad8c8'}"/>`).join('');
    }
    default:
      return '';
  }
}

