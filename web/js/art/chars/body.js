// Torso, outfits, arms, hands, accessories and table props.
//
// Arms are a two-bone chain (upper arm + forearm) posed by the rig with an
// analytic IK solver; each segment is drawn in its own local frame where
// the bone runs from (0,0) down the +y axis. Hands are drawn in a frame
// with the wrist at the origin and the fingers pointing along +y; several
// hand shapes exist and the rig shows one at a time.

import { f, rng, shade } from './util.js';
import { HX } from './face.js';

const BUILDS = {
  slim: { sw: 88, ww: 68, nw: 19, r0: 17.5, r1: 14.5, fr0: 14, fr1: 10.5, hs: 1.08 },
  average: { sw: 98, ww: 78, nw: 21.5, r0: 19.5, r1: 16.5, fr0: 16, fr1: 12, hs: 1.16 },
  broad: { sw: 112, ww: 88, nw: 25, r0: 23, r1: 19, fr0: 18.5, fr1: 13.5, hs: 1.26 },
  heavy: { sw: 108, ww: 102, nw: 25, r0: 23, r1: 19, fr0: 18, fr1: 13.5, hs: 1.24 },
  curvy: { sw: 88, ww: 66, nw: 18, r0: 16.5, r1: 14, fr0: 13.5, fr1: 10, hs: 1.04 },
};

export function bodyGeom(t) {
  const b = { ...(BUILDS[t.build] || BUILDS.average) };
  b.shoulderY = 280;
  b.S = [[HX - b.sw + 15, b.shoulderY], [HX + b.sw - 15, b.shoulderY]];
  b.L1 = 102;
  b.L2 = 94;
  b.rest = [[150, 444], [252, 452]];
  b.stdRest = b.rest[1];
  if (t.prop === 'fan') b.rest[1] = [262, 305];
  return b;
}

export function torsoPath(b, top = 0) {
  const { sw, ww, nw } = b;
  const R = (d) => HX + d, L = (d) => HX - d;
  return (
    `M${L(nw + 4)},${246 + top}C${L(nw + 26)},${253 + top},${L(sw - 20)},254,${L(sw - 2)},268` +
    `C${L(sw + 10)},280,${L(sw + 6)},320,${L(sw - 2)},352L${L(ww)},500L${R(ww)},500L${R(sw - 2)},352` +
    `C${R(sw + 6)},320,${R(sw + 10)},280,${R(sw - 2)},268C${R(sw - 20)},254,${R(nw + 26)},${253 + top},${R(nw + 4)},${246 + top}` +
    `Q${HX},${256 + top},${L(nw + 4)},${246 + top}Z`
  );
}

export function neckMarkup(b, col, u) {
  const n = b.nw;
  return `<path d="M${HX - n},186L${HX - n - 1},240C${HX - n - 3},252,${HX - n - 14},258,${HX - n - 24},262L${HX + n + 24},262C${HX + n + 14},258,${HX + n + 3},252,${HX + n + 1},240L${HX + n},186Z" fill="url(#${u}neck)"/>` +
    `<path d="M${HX - n + 4},232Q${HX},${246},${HX + n - 4},232" stroke="${col.skinD}" stroke-width="1.3" fill="none" opacity=".35"/>` +
    `<path d="M${HX - 6},244l6,6l6,-6" stroke="${col.skinD}" stroke-width="1.1" fill="none" opacity=".3"/>`;
}

// ---- outfits -----------------------------------------------------------------

const buttons = (x, ys, r, fill) => ys.map((y) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.3}" r="${r * 0.35}" fill="#fff" opacity=".5"/>`).join('');

/**
 * Returns {torso, sleeves:{type, fill, cuff}} where torso is the markup for
 * the upper body clothing (drawn over the neck, under the arms).
 */
export function buildOutfit(t, b, col, u) {
  const R = rng(t.seed * 19 + 7);
  const tp = torsoPath(b);
  const cloth = col.cloth, cd = shade(cloth, -0.3), cl = shade(cloth, 0.3);
  const fill = t.pattern && t.pattern !== 'plain' ? `url(#${u}pat)` : `url(#${u}cloth)`;
  const shadeOver = `<path d="${tp}" fill="url(#${u}clothShade)"/><path d="${tp}" fill="none" stroke="url(#${u}rim)" stroke-width="2.5"/>`;
  const folds = (n, op = 0.25) => {
    let d = '';
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1;
      const x = HX + side * (b.ww * 0.5 + R() * b.ww * 0.45);
      const y = 380 + R() * 100;
      d += `M${f(x)},${f(y)}q${f(-side * 8)},${f(10 + R() * 8)},${f(-side * (14 + R() * 10))},${f(16 + R() * 14)}`;
    }
    return `<path d="${d}" stroke="${cd}" stroke-width="1.6" fill="none" stroke-linecap="round" opacity="${op}"/>`;
  };
  const bare = (topY) => `<path d="${torsoPath(b)}" fill="url(#${u}chest)"/>` +
    `<path d="M${HX - 30},${topY - 18}Q${HX - 14},${topY - 8},${HX - 4},${topY - 10}M${HX + 30},${topY - 18}Q${HX + 14},${topY - 8},${HX + 4},${topY - 10}" stroke="${col.skinD}" stroke-width="1.4" fill="none" opacity=".3"/>` +
    `<path d="M${HX - 44},268Q${HX - 20},262,${HX - 6},266M${HX + 44},268Q${HX + 20},262,${HX + 6},266" stroke="#fff" stroke-width="2" fill="none" opacity=".14"/>`;
  const sleeves = { type: 'short', fill, cuff: cl };
  let s = '';
  const v = (depth, w) => `M${HX - b.nw - 4},248L${HX},${depth}L${HX + b.nw + 4},248`;
  switch (t.outfit) {
    case 'guayabera': {
      s += `<path d="${tp}" fill="${fill}"/>` + shadeOver;
      s += `<path d="${v(300)}Z" fill="${col.undershirt || col.skin}"/>`;
      if (!col.undershirt) s += `<path d="M${HX - 10},262L${HX},298L${HX + 10},262" fill="${col.skinD}" opacity=".25"/>`;
      // pleats with embroidery
      for (const x of [-60, -44, 44, 60]) {
        s += `<path d="M${HX + x},300V500" stroke="${cd}" stroke-width="1.8" opacity=".45"/><path d="M${HX + x + 2.5},300V500" stroke="${cl}" stroke-width="1.2" opacity=".6"/>`;
        s += `<path d="M${HX + x + 6},304V500" stroke="${cd}" stroke-width=".8" stroke-dasharray="2 2.5" opacity=".5"/>`;
      }
      // chest pockets
      for (const sx of [-1, 1]) {
        const px = HX + sx * 52;
        s += `<path d="M${px - 16},330h32v30q-16,4,-32,0Z" fill="${cloth}" stroke="${cd}" stroke-width="1" opacity=".95"/>`;
        s += `<path d="M${px - 17},324h34l-2,10q-15,5,-30,0Z" fill="${cl}" stroke="${cd}" stroke-width="1"/>`;
        s += buttons(px, [331], 2.4, col.button);
        s += `<path d="M${px - 16},446h32v54h-32Z" fill="${cloth}" stroke="${cd}" stroke-width="1" opacity=".9"/><path d="M${px - 17},440h34l-2,10q-15,5,-30,0Z" fill="${cl}" stroke="${cd}" stroke-width="1"/>`;
      }
      s += `<path d="M${HX},300V500" stroke="${cd}" stroke-width="1.4" opacity=".6"/>`;
      s += buttons(HX + 3, [318, 352, 386, 420, 454, 488], 2.5, col.button);
      // spread collar
      for (const sx of [-1, 1]) {
        s += `<path d="M${HX + sx * (b.nw + 5)},244C${HX + sx * (b.nw + 22)},250,${HX + sx * 44},262,${HX + sx * 46},${272}L${HX + sx * 14},${300}L${HX + sx * (b.nw - 2)},258Z" fill="${cl}" stroke="${cd}" stroke-width="1.1"/>`;
      }
      s += folds(6, 0.2);
      break;
    }
    case 'tshirt':
    case 'sailor':
    case 'tracksuit': {
      s += `<path d="${tp}" fill="${fill}"/>` + shadeOver;
      if (t.outfit === 'tracksuit') {
        s += `<path d="${v(286)}" fill="${col.undershirt || '#f3f0ea'}"/>`;
        s += `<path d="M${HX},286V500" stroke="${cd}" stroke-width="3"/><path d="M${HX},286V500" stroke="#c9c9c9" stroke-width="1.2" stroke-dasharray="1.5 1.5"/>`;
        s += `<rect x="${HX - 3}" y="300" width="6" height="12" rx="1.5" fill="#d8d8d8"/>`;
        for (const sx of [-1, 1]) s += `<path d="M${HX + sx * (b.nw + 4)},246C${HX + sx * 34},256,${HX + sx * 30},276,${HX + sx * 4},${290}" stroke="${col.cloth2}" stroke-width="7" fill="none"/>`;
        for (const sx of [-1, 1]) s += `<path d="M${HX + sx * (b.sw - 10)},272L${HX + sx * (b.ww - 6)},500" stroke="${col.cloth2}" stroke-width="5" opacity=".9"/><path d="M${HX + sx * (b.sw - 18)},274L${HX + sx * (b.ww - 14)},500" stroke="#fff" stroke-width="2.5" opacity=".9"/>`;
        sleeves.type = 'long';
        sleeves.stripe = col.cloth2;
      } else {
        const boat = t.outfit === 'sailor';
        s += boat
          ? `<path d="M${HX - b.nw - 18},250Q${HX},262,${HX + b.nw + 18},250" stroke="${cd}" stroke-width="3" fill="none"/>`
          : `<path d="M${HX - b.nw - 5},246Q${HX},266,${HX + b.nw + 5},246" stroke="${cl}" stroke-width="5" fill="none"/><path d="M${HX - b.nw - 5},246Q${HX},266,${HX + b.nw + 5},246" stroke="${cd}" stroke-width="1" fill="none" transform="translate(0 3)"/>`;
        if (!boat && col.print) {
          // retro pixel-art seed print
          let px = '';
          const P = ['..XXX..', '.XXXXX.', 'XXoXXXX', 'XooXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..'];
          P.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') px += `<rect x="${i * 6 - 21}" y="${j * 6 - 21}" width="6" height="6" fill="${ch === 'o' ? '#fff' : col.print}"/>`; }));
          s += `<g transform="translate(${HX} 360)" opacity=".92">${px}<rect x="-27" y="-27" width="54" height="54" fill="none" stroke="${col.print}" stroke-width="2" stroke-dasharray="6 4"/></g>`;
        }
        if (boat && t.acc.includes('scarf')) {
          s += `<path d="M${HX - 26},254L${HX},288L${HX + 26},254L${HX + 16},250L${HX},270L${HX - 16},250Z" fill="${col.cloth2}"/><path d="M${HX - 6},284l-10,30l10,-6l6,8l2,-32Z" fill="${col.cloth2}"/>`;
        }
      }
      s += folds(7, 0.22);
      break;
    }
    case 'hawaiian':
    case 'polo': {
      s += `<path d="${tp}" fill="${fill}"/>` + shadeOver;
      const hw = t.outfit === 'hawaiian';
      s += `<path d="${v(hw ? 304 : 282)}Z" fill="${col.undershirt || col.skin}"/>`;
      if (!col.undershirt) s += `<path d="M${HX - 10},262L${HX},${hw ? 300 : 280}L${HX + 10},262" fill="${col.skinD}" opacity=".25"/>`;
      s += `<path d="M${HX},${hw ? 304 : 282}V${hw ? 500 : 320}" stroke="${cd}" stroke-width="1.3" opacity=".6"/>`;
      s += buttons(HX + 3, hw ? [330, 375, 420, 465] : [294, 310], 2.4, col.button);
      for (const sx of [-1, 1]) {
        s += hw
          ? `<path d="M${HX + sx * (b.nw + 5)},244C${HX + sx * (b.nw + 24)},252,${HX + sx * 48},266,${HX + sx * 50},${276}L${HX + sx * 2},${304}L${HX + sx * (b.nw - 2)},258Z" fill="${fill}" stroke="${cd}" stroke-width="1.1"/>`
          : `<path d="M${HX + sx * (b.nw + 4)},242C${HX + sx * (b.nw + 18)},250,${HX + sx * 34},258,${HX + sx * 36},${268}L${HX + sx * 6},${280}L${HX + sx * (b.nw - 3)},254Z" fill="${cl}" stroke="${cd}" stroke-width="1.1"/>`;
      }
      if (!hw) s += `<path d="M${HX + 40},312h24" stroke="${cd}" stroke-width="1.2" opacity=".5"/>`;
      s += folds(6, 0.22);
      break;
    }
    case 'suit':
    case 'tuxedo':
    case 'vest': {
      const suit = t.outfit !== 'vest';
      const tux = t.outfit === 'tuxedo';
      const shirt = col.cloth2;
      s += `<path d="${tp}" fill="${suit ? fill : shirt}"/>`;
      if (!suit) {
        s += `<path d="${tp}" fill="url(#${u}clothShade)"/>`;
        // waistcoat
        s += `<path d="M${HX - b.nw - 4},262L${HX},350L${HX + b.nw + 4},262L${HX + b.sw - 26},300L${HX + b.ww - 4},500L${HX - b.ww + 4},500L${HX - b.sw + 26},300Z" fill="${fill}"/>`;
        s += `<path d="M${HX - b.nw - 4},262L${HX},350L${HX + b.nw + 4},262L${HX + b.sw - 26},300L${HX + b.ww - 4},500L${HX - b.ww + 4},500L${HX - b.sw + 26},300Z" fill="url(#${u}clothShade)"/>`;
        s += buttons(HX, [372, 404, 436, 468], 2.6, col.button);
        s += `<path d="M${HX - 50},420h26M${HX + 24},420h26" stroke="${cd}" stroke-width="2" opacity=".7"/>`;
        if (t.acc.includes('watchchain')) s += `<path d="M${HX},404Q${HX + 22},430,${HX + 40},420" stroke="url(#${u}gold)" stroke-width="1.6" fill="none" stroke-dasharray="2 1"/>`;
        sleeves.type = 'rolled';
        sleeves.fill = shirt;
        sleeves.cuff = shade(shirt, -0.08);
      } else {
        s += shadeOver;
        // shirt V and lapels
        s += `<path d="M${HX - b.nw - 6},246L${HX - 4},380L${HX + 4},380L${HX + b.nw + 6},246Z" fill="${shirt}"/>`;
        s += `<path d="M${HX - b.nw - 6},246L${HX - 4},380L${HX + 4},380L${HX + b.nw + 6},246Z" fill="url(#${u}clothShade)" opacity=".5"/>`;
        for (const sx of [-1, 1]) {
          s += `<path d="M${HX + sx * (b.nw + 6)},244L${HX + sx * (b.nw + 22)},260L${HX + sx * 42},${300}L${HX + sx * 30},${306}L${HX + sx * 3},${390}L${HX + sx * 4},${360}L${HX + sx * 20},${300}L${HX + sx * (b.nw - 2)},254Z" fill="${tux ? `url(#${u}satin)` : shade(cloth, -0.08)}" stroke="${cd}" stroke-width="1.1"/>`;
          s += `<path d="M${HX + sx * (b.nw + 10)},252L${HX + sx * 38},302" stroke="${cl}" stroke-width="1.2" opacity=".5"/>`;
        }
        if (tux) {
          s += `<path d="M${HX - 12},286V376M${HX - 6},284V380M${HX + 6},284V380M${HX + 12},286V376" stroke="${shade(shirt, -0.18)}" stroke-width="1.1"/>`;
          s += [300, 326, 352].map((y) => `<circle cx="${HX}" cy="${y}" r="2.3" fill="${col.gem || '#1a1a1a'}" stroke="url(#${u}gold)" stroke-width=".8"/>`).join('');
        }
        s += `<path d="M${HX + 34},330l26,-3l2,6l-26,3Z" fill="${cd}" opacity=".6"/>`;
        if (col.pocketSquare) s += `<path d="M${HX + 38},331l5,-10l5,7l5,-9l4,10Z" fill="${col.pocketSquare}"/>`;
        s += `<path d="M${HX + 3},390V500" stroke="${cd}" stroke-width="1.4"/>`;
        s += buttons(HX + 8, [430, 470], 3, col.button);
        sleeves.type = 'long';
        sleeves.cuff = shirt;
      }
      // collar points
      s += `<path d="M${HX - b.nw - 2},244L${HX - 4},272L${HX - 14},280L${HX - b.nw - 6},252Z" fill="${shirt}" stroke="${shade(shirt, -0.2)}" stroke-width="1"/>`;
      s += `<path d="M${HX + b.nw + 2},244L${HX + 4},272L${HX + 14},280L${HX + b.nw + 6},252Z" fill="${shirt}" stroke="${shade(shirt, -0.2)}" stroke-width="1"/>`;
      if (t.neck === 'tie') {
        s += `<path d="M${HX - 7},266L${HX + 7},266L${HX + 4},276L${HX + 10},360L${HX},376L${HX - 10},360L${HX - 4},276Z" fill="url(#${u}tie)"/>`;
        s += `<path d="M${HX - 7},266L${HX + 7},266L${HX + 4},276L${HX - 4},276Z" fill="${shade(col.tie, -0.25)}"/>`;
        if (t.acc.includes('tiepin')) s += `<g transform="translate(${HX} 318)"><path d="M-14,0q6,-6,14,-3q8,-4,12,1l4,-4l-1,6l1,6l-4,-4q-6,6,-14,2q-8,2,-12,-4Z" fill="url(#${u}gold)"/><circle cx="-7" cy="-1" r=".9" fill="#222"/></g>`;
      } else if (t.neck === 'bowtie') {
        s += `<path d="M${HX},272L${HX - 18},262L${HX - 20},284L${HX},276L${HX + 20},284L${HX + 18},262Z" fill="url(#${u}tie)"/><rect x="${HX - 4}" y="267" width="8" height="10" rx="2" fill="${shade(col.tie, -0.2)}"/>`;
      }
      s += folds(5, 0.18);
      break;
    }
    case 'chefcoat': {
      s += `<path d="${tp}" fill="url(#${u}cloth)"/>` + shadeOver;
      s += `<path d="M${HX - b.nw - 6},246L${HX + b.nw + 6},246L${HX + b.nw + 6},262Q${HX},270,${HX - b.nw - 6},262Z" fill="${cl}" stroke="${cd}" stroke-width="1"/>`;
      s += `<path d="M${HX - 30},262L${HX + 40},290L${HX + 44},500" stroke="${cd}" stroke-width="1.5" fill="none" opacity=".5"/>`;
      s += buttons(HX - 18, [300, 345, 390, 435, 480], 3, '#e9e4d8') + buttons(HX + 26, [300, 345, 390, 435, 480], 3, '#e9e4d8');
      s += `<path d="M${HX - 46},340h22" stroke="${col.cloth2}" stroke-width="3"/>`;
      s += folds(6, 0.2);
      sleeves.type = 'rolled';
      break;
    }
    case 'tank':
    case 'dress':
    case 'blouse':
    case 'gown': {
      s += bare(300);
      let top;
      if (t.outfit === 'tank') {
        top = `M${HX - b.nw - 16},252Q${HX - 34},264,${HX - 48},262C${HX - 50},290,${HX - b.sw + 4},330,${HX - b.sw + 4},360L${HX - b.ww},500L${HX + b.ww},500L${HX + b.sw - 4},360C${HX + b.sw - 4},330,${HX + 50},290,${HX + 48},262Q${HX + 34},264,${HX + b.nw + 16},252Q${HX},298,${HX - b.nw - 16},252Z`;
        sleeves.type = 'none';
      } else if (t.outfit === 'blouse') {
        top = `M${HX - b.sw - 4},300C${HX - 40},${318},${HX + 40},${318},${HX + b.sw + 4},300L${HX + b.sw - 2},352L${HX + b.ww},500L${HX - b.ww},500L${HX - b.sw + 2},352Z`;
        sleeves.type = 'cap';
      } else {
        // sweetheart neckline with straps
        top = `M${HX - b.sw + 16},300C${HX - 50},${290},${HX - 20},${300},${HX},${320}C${HX + 20},${300},${HX + 50},${290},${HX + b.sw - 16},300L${HX + b.sw - 2},352L${HX + b.ww},500L${HX - b.ww},500L${HX - b.sw + 2},352Z`;
        sleeves.type = 'none';
      }
      const tFill = t.outfit === 'gown' ? `url(#${u}sequin)` : fill;
      s += `<path d="${top}" fill="${tFill}"/>`;
      s += `<path d="${top}" fill="url(#${u}clothShade)"/>`;
      if (t.outfit === 'gown') {
        s += `<path data-p="shimmer" d="${top}" fill="url(#${u}shimmer)"/>`;
      }
      if (t.outfit === 'blouse') {
        let r = '';
        for (let i = 0; i <= 12; i++) {
          const x = HX - b.sw + (i / 12) * b.sw * 2;
          const y = 300 + Math.sin((i / 12) * Math.PI) * 16;
          r += `<ellipse cx="${f(x)}" cy="${f(y + 4)}" rx="10" ry="9" fill="${cl}" stroke="${cd}" stroke-width="1"/>`;
        }
        s += r;
      }
      if (t.outfit === 'dress' || t.outfit === 'gown') {
        for (const sx of [-1, 1]) s += `<path d="M${HX + sx * (b.sw - 24)},300L${HX + sx * (b.nw + 26)},258" stroke="${t.outfit === 'gown' ? `url(#${u}gold)` : cd}" stroke-width="3"/>`;
        s += `<path d="M${HX - b.ww + 6},420Q${HX},430,${HX + b.ww - 6},420" stroke="${cd}" stroke-width="3" fill="none" opacity=".5"/>`;
      }
      s += folds(5, 0.22);
      break;
    }
    case 'sweater':
    case 'cardigan':
    case 'hoodie': {
      const knit = t.outfit === 'hoodie' ? fill : `url(#${u}knit)`;
      if (t.outfit === 'cardigan') {
        // blouse / shirt underneath, open knit cardigan on top
        s += `<path d="${tp}" fill="${col.cloth2}"/><path d="${tp}" fill="url(#${u}clothShade)"/>`;
        s += `<path d="M${HX - b.nw - 3},246Q${HX},262,${HX + b.nw + 3},246" stroke="${shade(col.cloth2, -0.2)}" stroke-width="2" fill="none"/>`;
        for (const sx of [-1, 1]) {
          const pnl = `M${HX + sx * (b.nw + 4)},246L${HX + sx * 8},372L${HX + sx * 6},500L${HX + sx * b.ww},500L${HX + sx * (b.sw - 2)},352C${HX + sx * (b.sw + 6)},320,${HX + sx * (b.sw + 10)},280,${HX + sx * (b.sw - 2)},268C${HX + sx * (b.sw - 20)},254,${HX + sx * (b.nw + 26)},253,${HX + sx * (b.nw + 4)},246Z`;
          s += `<path d="${pnl}" fill="${knit}"/><path d="${pnl}" fill="url(#${u}clothShade)"/>`;
          s += `<path d="M${HX + sx * (b.nw + 4)},246L${HX + sx * 8},372L${HX + sx * 6},500" stroke="${cd}" stroke-width="7" fill="none"/>`;
          s += `<path d="M${HX + sx * (b.nw + 4)},246L${HX + sx * 8},372L${HX + sx * 6},500" stroke="${cl}" stroke-width="7" fill="none" stroke-dasharray="1.3 2.2" opacity=".6"/>`;
          s += `<path d="M${HX + sx * 30},430h${sx * 34}v36h${-sx * 34}Z" fill="${knit}" stroke="${cd}" stroke-width="1.2"/><path d="M${HX + sx * 30},432h${sx * 34}" stroke="${cd}" stroke-width="4" stroke-dasharray="1.3 2" opacity=".8"/>`;
        }
        s += buttons(HX - 13, [300, 336, 372, 408, 444], 3, col.button);
      } else {
        s += `<path d="${tp}" fill="${knit}"/>` + shadeOver;
        if (t.outfit === 'hoodie') {
          // hood bunched behind the neck, drawstrings and a kangaroo pocket
          s += `<path d="M${HX - b.nw - 30},262C${HX - b.nw - 34},226,${HX - 20},226,${HX},236C${HX + 20},226,${HX + b.nw + 34},226,${HX + b.nw + 30},262C${HX + 30},250,${HX - 30},250,${HX - b.nw - 30},262Z" fill="${cd}"/>`;
          s += `<path d="M${HX - b.nw - 24},258C${HX - 20},244,${HX + 20},244,${HX + b.nw + 24},258" stroke="${cl}" stroke-width="5" fill="none" opacity=".7"/>`;
          for (const sx of [-1, 1]) s += `<path d="M${HX + sx * 12},258q${sx * 3},30,${sx * -2},58" stroke="${col.cloth2}" stroke-width="2.4" fill="none"/><rect x="${HX + sx * 10 - 2.5}" y="314" width="5" height="10" rx="2" fill="${shade(col.cloth2, -0.25)}"/>`;
          s += `<path d="M${HX - 52},418L${HX + 52},418L${HX + 66},494L${HX - 66},494Z" fill="${knit}" stroke="${cd}" stroke-width="1.6"/><path d="M${HX - 52},418L${HX - 66},494M${HX + 52},418L${HX + 66},494" stroke="${cd}" stroke-width="3.4" opacity=".5"/>`;
          if (col.print) s += `<g transform="translate(${HX} 356)" opacity=".95"><circle r="24" fill="none" stroke="${col.print}" stroke-width="3"/>${seedMarkup(-8, 2, 7, col.print, u)}${seedMarkup(8, -4, 6, shade(col.print, 0.3), u)}${seedMarkup(4, 10, 5, shade(col.print, -0.2), u)}</g>`;
        } else {
          if (col.yoke) {
            // fair-isle yoke band around the neckline
            s += `<path d="M${HX - b.sw + 2},286Q${HX},336,${HX + b.sw - 2},286" stroke="${col.yoke}" stroke-width="30" fill="none"/>`;
            s += `<path d="M${HX - b.sw + 2},286Q${HX},336,${HX + b.sw - 2},286" stroke="${col.yoke2}" stroke-width="10" fill="none" stroke-dasharray="5 5"/>`;
            s += `<path d="M${HX - b.sw + 2},286Q${HX},336,${HX + b.sw - 2},286" stroke="${col.yoke2}" stroke-width="2" fill="none" transform="translate(0 -11)"/>`;
            s += `<path d="M${HX - b.sw + 2},286Q${HX},336,${HX + b.sw - 2},286" stroke="${col.yoke2}" stroke-width="2" fill="none" transform="translate(0 11)"/>`;
            s += `<path d="M${HX - b.sw + 2},286Q${HX},336,${HX + b.sw - 2},286" stroke="${col.yoke2}" stroke-width="3.4" fill="none" stroke-dasharray="1.6 7.4" transform="translate(0 -6)"/>`;
          } else {
            // cable knit panels
            for (const x of [-34, 34]) {
              let d = '';
              for (let y = 292; y < 500; y += 16) d += `M${HX + x - 7},${y}C${HX + x - 7},${y + 8},${HX + x + 7},${y + 8},${HX + x + 7},${y + 16}M${HX + x + 7},${y}C${HX + x + 7},${y + 6},${HX + x + 2},${y + 7},${HX + x + 1},${y + 7}`;
              s += `<path d="${d}" stroke="${cd}" stroke-width="3.2" fill="none" opacity=".45"/><path d="${d}" stroke="${cl}" stroke-width="1.2" fill="none" opacity=".5" transform="translate(-1 -1)"/>`;
              s += `<path d="M${HX + x - 12},290V500M${HX + x + 12},290V500" stroke="${cd}" stroke-width="1.6" opacity=".35"/>`;
            }
          }
          // ribbed crew neck and waistband
          s += `<path d="M${HX - b.nw - 7},247Q${HX},272,${HX + b.nw + 7},247" stroke="${cd}" stroke-width="11" fill="none"/>`;
          s += `<path d="M${HX - b.nw - 7},247Q${HX},272,${HX + b.nw + 7},247" stroke="${cloth}" stroke-width="11" fill="none" stroke-dasharray="1.6 2" opacity=".75"/>`;
          s += `<rect x="${HX - b.ww}" y="484" width="${b.ww * 2}" height="18" fill="${cd}"/><path d="M${HX - b.ww},493H${HX + b.ww}" stroke="${cloth}" stroke-width="18" stroke-dasharray="1.6 2.2" opacity=".7"/>`;
        }
      }
      s += folds(5, 0.18);
      sleeves.type = 'long';
      sleeves.fill = knit;
      sleeves.cuff = cd;
      sleeves.rib = true;
      break;
    }
    case 'overalls': {
      // t-shirt underneath, denim bib + straps
      const tee = col.cloth2;
      s += `<path d="${tp}" fill="${tee}"/><path d="${tp}" fill="url(#${u}clothShade)"/>`;
      s += `<path d="M${HX - b.nw - 5},246Q${HX},266,${HX + b.nw + 5},246" stroke="${shade(tee, 0.2)}" stroke-width="5" fill="none"/>`;
      const bib = `M${HX - 46},330L${HX + 46},330L${HX + 48},420L${HX + b.ww},440L${HX + b.ww},500L${HX - b.ww},500L${HX - b.ww},440L${HX - 48},420Z`;
      s += `<path d="${bib}" fill="${fill}"/><path d="${bib}" fill="url(#${u}clothShade)"/>`;
      s += `<path d="M${HX - 42},334L${HX + 42},334L${HX + 44},418M${HX - 42},334L${HX - 44},418" stroke="${col.stitch}" stroke-width="1.1" stroke-dasharray="3 2" fill="none"/>`;
      s += `<path d="M${HX - 24},352h48v34q-24,6,-48,0Z" fill="${fill}" stroke="${cd}" stroke-width="1.2"/><path d="M${HX - 21},356h42" stroke="${col.stitch}" stroke-width="1" stroke-dasharray="3 2"/>`;
      // a seed packet poking out of the bib pocket
      s += `<g transform="translate(${HX + 6} 346) rotate(8)"><rect x="-9" y="-16" width="18" height="24" rx="1.5" fill="#fff6dc" stroke="#c9b48a" stroke-width=".8"/><rect x="-7" y="-13" width="14" height="10" fill="#6bb04a"/><circle cx="-2" cy="-8" r="3" fill="#f3b229"/><circle cx="3" cy="-7" r="2.4" fill="#e8413a"/></g>`;
      for (const sx of [-1, 1]) {
        s += `<path d="M${HX + sx * 40},334L${HX + sx * 50},262" stroke="${cloth}" stroke-width="14"/><path d="M${HX + sx * 40},334L${HX + sx * 50},262" stroke="url(#${u}clothShade)" stroke-width="14"/>`;
        s += `<path d="M${HX + sx * 34},332L${HX + sx * 44},262M${HX + sx * 46},336L${HX + sx * 56},262" stroke="${col.stitch}" stroke-width="1" stroke-dasharray="3 2"/>`;
        s += `<circle cx="${HX + sx * 40}" cy="338" r="5.5" fill="url(#${u}gold)" stroke="#7a5a1a" stroke-width=".8"/><circle cx="${HX + sx * 40}" cy="338" r="1.6" fill="#7a5a1a"/>`;
      }
      s += folds(5, 0.2);
      sleeves.fill = tee;
      sleeves.cuff = shade(tee, -0.1);
      break;
    }
    case 'apron':
    case 'labcoat':
    case 'safari':
    case 'shirt': {
      // a collared button shirt is the base of all of these
      const shirtFill = t.outfit === 'shirt' ? fill : col.cloth2;
      const sh = t.outfit === 'shirt' ? cloth : col.cloth2;
      s += `<path d="${tp}" fill="${shirtFill}"/><path d="${tp}" fill="url(#${u}clothShade)"/>`;
      s += `<path d="${v(282)}Z" fill="${col.undershirt || col.skin}"/>`;
      if (!col.undershirt) s += `<path d="M${HX - 9},262L${HX},280L${HX + 9},262" fill="${col.skinD}" opacity=".25"/>`;
      s += `<path d="M${HX},282V500" stroke="${shade(sh, -0.3)}" stroke-width="1.3" opacity=".6"/>`;
      s += buttons(HX + 3, [300, 340, 380, 420, 460], 2.4, t.outfit === 'shirt' ? col.button : shade(sh, -0.2));
      if (t.outfit === 'shirt' || t.outfit === 'safari') {
        for (const sx of [-1, 1]) {
          const px = HX + sx * 46;
          s += `<path d="M${px - 17},322h34v36q-17,5,-34,0Z" fill="${shirtFill}" stroke="${shade(sh, -0.3)}" stroke-width="1"/>`;
          s += `<path d="M${px - 18},316h36l-2,12q-16,6,-32,0Z" fill="${shirtFill}" stroke="${shade(sh, -0.3)}" stroke-width="1"/>`;
          s += `<path d="M${px - 18},316h36l-2,12q-16,6,-32,0Z" fill="url(#${u}clothShade)" opacity=".6"/>`;
          s += buttons(px, [326], 2.2, shade(sh, -0.25));
        }
      }
      for (const sx of [-1, 1]) {
        s += `<path d="M${HX + sx * (b.nw + 4)},242C${HX + sx * (b.nw + 18)},250,${HX + sx * 36},262,${HX + sx * 38},${272}L${HX + sx * 4},${284}L${HX + sx * (b.nw - 3)},254Z" fill="${t.outfit === 'shirt' ? cl : shade(sh, 0.15)}" stroke="${shade(sh, -0.3)}" stroke-width="1.1"/>`;
      }
      if (t.neck === 'tie') {
        s += `<path d="M${HX - 7},266L${HX + 7},266L${HX + 4},276L${HX + 10},360L${HX},376L${HX - 10},360L${HX - 4},276Z" fill="url(#${u}tie)"/><path d="M${HX - 7},266L${HX + 7},266L${HX + 4},276L${HX - 4},276Z" fill="${shade(col.tie, -0.25)}"/>`;
      } else if (t.neck === 'bowtie') {
        s += `<path d="M${HX},272L${HX - 18},262L${HX - 20},284L${HX},276L${HX + 20},284L${HX + 18},262Z" fill="url(#${u}tie)"/><rect x="${HX - 4}" y="267" width="8" height="10" rx="2" fill="${shade(col.tie, -0.2)}"/>`;
      }
      sleeves.type = 'rolled';
      sleeves.fill = shirtFill;
      sleeves.cuff = t.outfit === 'shirt' ? cl : shade(sh, -0.06);
      if (t.outfit === 'apron') {
        const ap = `M${HX - 42},312C${HX - 44},340,${HX - b.ww + 6},380,${HX - b.ww - 2},420L${HX - b.ww - 4},500L${HX + b.ww + 4},500L${HX + b.ww + 2},420C${HX + b.ww - 6},380,${HX + 44},340,${HX + 42},312Z`;
        s += `<path d="M${HX - 40},314L${HX - b.nw - 4},250M${HX + 40},314L${HX + b.nw + 4},250" stroke="${cd}" stroke-width="6"/>`;
        s += `<path d="${ap}" fill="${fill}"/><path d="${ap}" fill="url(#${u}clothShade)"/>`;
        s += `<path d="M${HX - 38},318H${HX + 38}" stroke="${col.stitch}" stroke-width="1.2" stroke-dasharray="3 2"/>`;
        s += `<path d="M${HX - b.ww - 4},410C${HX - b.ww - 16},412,${HX - b.ww - 22},420,${HX - b.ww - 26},432M${HX + b.ww + 4},410C${HX + b.ww + 16},412,${HX + b.ww + 22},420,${HX + b.ww + 26},432" stroke="${cd}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
        s += `<path d="M${HX - 40},430h80v44q-40,8,-80,0Z" fill="${fill}" stroke="${cd}" stroke-width="1.3"/><path d="M${HX},432v46" stroke="${cd}" stroke-width="1.2"/><path d="M${HX - 37},434h74" stroke="${col.stitch}" stroke-width="1" stroke-dasharray="3 2"/>`;
        if (t.apronLogo) s += `<g transform="translate(${HX} 370)"><circle r="17" fill="none" stroke="${col.stitch}" stroke-width="2"/><path d="M-8,4q8,-16,16,0q-8,8,-16,0Z" fill="${col.stitch}"/><path d="M-6,-6q2,-6,0,-10M0,-6q2,-6,0,-10M6,-6q2,-6,0,-10" stroke="${col.stitch}" stroke-width="1.4" fill="none"/></g>`;
      } else if (t.outfit === 'labcoat') {
        const coat = cloth;
        for (const sx of [-1, 1]) {
          const pnl = `M${HX + sx * (b.nw + 6)},244L${HX + sx * 16},400L${HX + sx * 12},500L${HX + sx * (b.ww + 6)},500L${HX + sx * (b.sw + 1)},352C${HX + sx * (b.sw + 8)},320,${HX + sx * (b.sw + 12)},280,${HX + sx * (b.sw - 1)},267C${HX + sx * (b.sw - 20)},252,${HX + sx * (b.nw + 26)},250,${HX + sx * (b.nw + 6)},244Z`;
          s += `<path d="${pnl}" fill="url(#${u}cloth)"/><path d="${pnl}" fill="url(#${u}clothShade)"/>`;
          s += `<path d="M${HX + sx * (b.nw + 6)},244L${HX + sx * (b.nw + 24)},258L${HX + sx * 46},${300}L${HX + sx * 32},${304}L${HX + sx * 16},${400}L${HX + sx * 18},${350}L${HX + sx * 24},${300}L${HX + sx * (b.nw)},254Z" fill="${shade(coat, -0.06)}" stroke="${cd}" stroke-width="1.1"/>`;
          s += `<path d="M${HX + sx * 40},440h${sx * 36}v40h${-sx * 36}Z" fill="none" stroke="${cd}" stroke-width="1.2"/>`;
        }
        // pens in the breast pocket and a name badge
        s += `<path d="M${HX - 68},334h30v26h-30Z" fill="none" stroke="${cd}" stroke-width="1.2"/>`;
        s += `<rect x="${HX - 64}" y="318" width="4" height="22" rx="1.5" fill="#2a6ad8"/><rect x="${HX - 57}" y="314" width="4" height="26" rx="1.5" fill="#d83a3a"/><rect x="${HX - 50}" y="320" width="4" height="20" rx="1.5" fill="#333"/>`;
        s += `<rect x="${HX + 38}" y="326" width="34" height="18" rx="2" fill="#fff" stroke="#9ab" stroke-width=".8"/><rect x="${HX + 40}" y="328" width="30" height="5" fill="${col.accent}"/><path d="M${HX + 42},338h20" stroke="#567" stroke-width="1.4"/>`;
        s += buttons(HX + 14, [420, 470], 3, '#f3f3f0');
        sleeves.type = 'long';
        sleeves.fill = `url(#${u}cloth)`;
        sleeves.cuff = shade(coat, -0.05);
      } else if (t.outfit === 'safari' && col.vest) {
        const vc = col.vest, vd = shade(vc, -0.35);
        for (const sx of [-1, 1]) {
          const pnl = `M${HX + sx * (b.nw + 4)},248L${HX + sx * 14},340L${HX + sx * 12},500L${HX + sx * b.ww},500L${HX + sx * (b.sw - 6)},352C${HX + sx * (b.sw - 4)},320,${HX + sx * (b.sw - 10)},290,${HX + sx * (b.sw - 18)},274C${HX + sx * (b.sw - 30)},258,${HX + sx * (b.nw + 22)},254,${HX + sx * (b.nw + 4)},248Z`;
          s += `<path d="${pnl}" fill="${vc}"/><path d="${pnl}" fill="url(#${u}clothShade)"/>`;
          s += `<path d="M${HX + sx * (b.nw + 4)},248L${HX + sx * 14},340L${HX + sx * 12},500" stroke="${vd}" stroke-width="2" fill="none"/>`;
          for (const [py, ph] of [[310, 32], [410, 44]]) {
            const px = HX + sx * 44;
            s += `<path d="M${px - 17},${py}h34v${ph}q-17,4,-34,0Z" fill="${vc}" stroke="${vd}" stroke-width="1.2"/>`;
            s += `<path d="M${px - 18},${py - 5}h36l-2,11q-16,5,-32,0Z" fill="${shade(vc, 0.08)}" stroke="${vd}" stroke-width="1.2"/>`;
            s += `<path d="M${px - 15},${py + 9}h30" stroke="${shade(vc, 0.35)}" stroke-width=".9" stroke-dasharray="2.5 2" opacity=".7"/>`;
            s += buttons(px, [py + 1], 2, vd);
          }
        }
      }
      if (t.badge && t.outfit === 'safari') s += `<g transform="translate(${HX + 46} 290)"><path d="M-11,-10h22v12q0,10,-11,14q-11,-4,-11,-14Z" fill="${t.badge}" stroke="#e8d9a0" stroke-width="1.6"/><path d="M0,-6l-6,9h3l-4,6h14l-4,-6h3Z" fill="#e8d9a0"/></g>`;
      s += folds(5, 0.2);
      break;
    }
    case 'wetsuit': {
      s += `<path d="${tp}" fill="${fill}"/>` + shadeOver;
      for (const sx of [-1, 1]) {
        s += `<path d="M${HX + sx * (b.sw - 4)},300C${HX + sx * (b.sw - 30)},340,${HX + sx * (b.ww - 6)},420,${HX + sx * (b.ww - 2)},500L${HX + sx * (b.ww + 2)},500L${HX + sx * (b.sw + 2)},320Z" fill="${col.cloth2}"/>`;
        s += `<path d="M${HX + sx * (b.nw + 8)},254C${HX + sx * 40},280,${HX + sx * (b.sw - 12)},286,${HX + sx * (b.sw - 2)},300" stroke="${col.cloth2}" stroke-width="5" fill="none"/>`;
      }
      s += `<path d="M${HX - b.nw - 5},252C${HX - b.nw - 4},236,${HX + b.nw + 4},236,${HX + b.nw + 5},252Q${HX},262,${HX - b.nw - 5},252Z" fill="${cd}"/>`;
      s += `<path d="M${HX - b.nw - 3},242Q${HX},250,${HX + b.nw + 3},242" stroke="${cl}" stroke-width="1.4" fill="none" opacity=".5"/>`;
      s += `<path d="M${HX - 30},300Q${HX},312,${HX + 30},300" stroke="${cl}" stroke-width="1.2" fill="none" opacity=".35"/>`;
      s += `<text x="${HX - 34}" y="350" font-family="system-ui,sans-serif" font-weight="900" font-size="13" fill="${col.cloth2}" opacity=".9" transform="rotate(-4 ${HX} 350)">KALAHA</text>`;
      s += `<path d="M${HX - 60},380Q${HX - 40},372,${HX - 20},384" stroke="${cl}" stroke-width="3" fill="none" opacity=".18"/>`;
      sleeves.type = 'long';
      sleeves.stripe = col.cloth2;
      sleeves.cuff = cd;
      break;
    }
    case 'tunic': {
      // dashiki style tunic: bold patterned cloth with an embroidered V yoke
      s += `<path d="${tp}" fill="${fill}"/>` + shadeOver;
      const yk = `M${HX - b.nw - 6},246L${HX - 44},250L${HX - 30},300L${HX},346L${HX + 30},300L${HX + 44},250L${HX + b.nw + 6},246Q${HX},262,${HX - b.nw - 6},246Z`;
      s += `<path d="${yk}" fill="${col.cloth2}" stroke="url(#${u}gold)" stroke-width="2.6"/>`;
      s += `<path d="M${HX - 38},256L${HX - 26},298L${HX},334L${HX + 26},298L${HX + 38},256" stroke="url(#${u}gold)" stroke-width="1.6" fill="none" stroke-dasharray="4 2.5"/>`;
      s += `<path d="M${HX - 14},258L${HX},290L${HX + 14},258" fill="${col.skin}" stroke="url(#${u}gold)" stroke-width="2"/>`;
      for (let i = 0; i < 5; i++) s += `<circle cx="${HX - 24 + i * 12}" cy="${f(276 + Math.abs(i - 2) * -6 + 12)}" r="2.4" fill="url(#${u}gold)"/>`;
      s += folds(6, 0.2);
      break;
    }
    case 'royal': {
      s += `<path d="${tp}" fill="url(#${u}cloth)"/>` + shadeOver;
      s += `<path d="M${HX - 26},250L${HX},400L${HX + 26},250Z" fill="${col.cloth2}"/>`;
      for (let y = 290; y < 500; y += 36) s += `<path d="M${HX - 30},${y}Q${HX},${y + 14},${HX + 30},${y}" stroke="url(#${u}gold)" stroke-width="3" fill="none"/>`;
      s += buttons(HX, [300, 336, 372, 408, 444, 480], 3.4, `url(#${u}gold)`, u);
      sleeves.type = 'long';
      sleeves.cuff = shade('#e2b23c', 0);
      break;
    }
    default:
      s += `<path d="${tp}" fill="${fill}"/>` + shadeOver;
  }
  return { torso: s, sleeves };
}

// ---- arms ----------------------------------------------------------------------

function capsule(r0, r1, len, ext = 1.05) {
  return `M${-r0},0C${-r0},${-r0 * ext},${r0},${-r0 * ext},${r0},0L${r1},${len}C${r1},${len + r1 * ext},${-r1},${len + r1 * ext},${-r1},${len}Z`;
}

/** Markup for upper arm (local frame) given sleeve spec. */
export function upperArm(b, sl, col, u) {
  const { r0, r1, L1 } = b;
  let s = `<path d="${capsule(r0, r1, L1)}" fill="url(#${u}armG)" stroke="${col.skinLine}" stroke-width="1"/>`;
  if (sl.type === 'none') {
    s += `<path d="M${-r0 * 0.5},6Q${-r0 * 0.7},40,${-r1 * 0.4},${L1 - 10}" stroke="#fff" stroke-width="3" opacity=".12" fill="none" stroke-linecap="round"/>`;
    return s;
  }
  const len = sl.type === 'short' ? L1 * 0.56 : sl.type === 'cap' ? L1 * 0.3 : L1 + 2;
  const sr0 = r0 + 3, sr1 = sl.type === 'short' ? r0 + 1.6 : r1 + 2;
  s += `<path d="M${-sr0},0C${-sr0},${-sr0 * 1.1},${sr0},${-sr0 * 1.1},${sr0},0L${sr1},${len}Q0,${len + 3},${-sr1},${len}Z" fill="${sl.fill}"/>`;
  s += `<path d="M${-sr0},0C${-sr0},${-sr0 * 1.1},${sr0},${-sr0 * 1.1},${sr0},0L${sr1},${len}Q0,${len + 3},${-sr1},${len}Z" fill="url(#${u}sleeveShade)"/>`;
  if (sl.type === 'short' || sl.type === 'cap') {
    s += `<path d="M${-sr1},${len - 4}Q0,${len - 1},${sr1},${len - 4}" stroke="${shade(col.cloth, -0.3)}" stroke-width="1.3" fill="none" opacity=".7"/>`;
  } else {
    s += `<path d="M${-sr1 + 3},${L1 * 0.6}q${sr1 * 0.6},-6,${sr1 * 1.2},2M${-sr1 + 4},${L1 * 0.8}q${sr1 * 0.5},-5,${sr1},1" stroke="${shade(col.cloth, -0.35)}" stroke-width="1.3" fill="none" opacity=".5"/>`;
  }
  if (sl.stripe) s += `<path d="M${sr0 - 4},0L${sr1 - 3},${len}" stroke="#fff" stroke-width="2.5" opacity=".9"/><path d="M${sr0 - 8},0L${sr1 - 7},${len}" stroke="${sl.stripe}" stroke-width="3"/>`;
  return s;
}

export function foreArm(b, sl, col, u, t) {
  const { fr0, fr1, L2 } = b;
  let s = `<path d="${capsule(fr0, fr1, L2)}" fill="url(#${u}armG)" stroke="${col.skinLine}" stroke-width="1"/>`;
  if (t.age < 0.5 && (t.build === 'broad' || t.build === 'heavy')) s += `<path d="M${-fr0 * 0.3},12Q${-fr0 * 0.6},40,${-fr1 * 0.2},${L2 - 16}" stroke="${col.skinD}" stroke-width="1.2" opacity=".25" fill="none"/>`;
  if (t.hairyArms) s += `<path d="M-6,30l2,4M2,24l1,4M-3,48l2,4M5,52l1,4M-7,62l2,3M1,70l1,4" stroke="${col.beard}" stroke-width=".7" opacity=".5"/>`;
  if (sl.type === 'long') {
    s += `<circle r="${f(fr0 + 3)}" fill="${sl.fill}"/><circle r="${f(fr0 + 3)}" fill="url(#${u}sleeveShade)"/>`;
    s += `<path d="M${-fr0 - 2.5},-2L${-fr1 - 2},${L2 - 6}L${fr1 + 2},${L2 - 6}L${fr0 + 2.5},-2Z" fill="${sl.fill}"/>`;
    s += `<path d="M${-fr0 - 2.5},-2L${-fr1 - 2},${L2 - 6}L${fr1 + 2},${L2 - 6}L${fr0 + 2.5},-2Z" fill="url(#${u}sleeveShade)"/>`;
    s += `<path d="M${-fr0},${L2 * 0.4}q${fr0},-5,${fr0 * 2},0" stroke="${shade(col.cloth, -0.35)}" stroke-width="1.2" fill="none" opacity=".5"/>`;
    s += `<rect x="${-fr1 - 2}" y="${L2 - 10}" width="${(fr1 + 2) * 2}" height="9" rx="2" fill="${sl.cuff}"/>`;
    if (sl.rib) s += `<path d="M${-fr1 - 2},${L2 - 5.5}H${fr1 + 2}" stroke="#fff" stroke-width="9" stroke-dasharray="1.2 1.8" opacity=".18"/>`;
    if (t.acc.includes('cufflinks')) s += `<circle cx="${fr1 - 1}" cy="${L2 - 5.5}" r="2" fill="url(#${u}gold)"/>`;
    if (sl.stripe) s += `<path d="M${fr0 - 2},0L${fr1 - 2},${L2 - 10}" stroke="#fff" stroke-width="2.5"/><path d="M${fr0 - 6},0L${fr1 - 6},${L2 - 10}" stroke="${sl.stripe}" stroke-width="3"/>`;
  } else if (sl.type === 'rolled') {
    s += `<path d="M${-fr0 - 3},-6L${-fr0 - 2},12Q0,16,${fr0 + 2},12L${fr0 + 3},-6Z" fill="${sl.cuff}"/>`;
    s += `<path d="M${-fr0 - 2},3Q0,7,${fr0 + 2},3" stroke="${shade(sl.cuff, -0.25)}" stroke-width="1.2" fill="none"/>`;
  }
  return s;
}

/** Watches and bracelets sit on the forearm near the wrist. */
export function wristWear(b, t, col, u) {
  let s = '';
  const y = b.L2 - 14;
  if (t.acc.includes('watch')) {
    s += `<rect x="${-b.fr1 - 2}" y="${y - 3}" width="${b.fr1 * 2 + 4}" height="7" rx="2" fill="${col.watchBand || '#3a2516'}"/>`;
    s += `<circle cx="0" cy="${y + 0.5}" r="6.2" fill="url(#${u}gold)"/><circle cx="0" cy="${y + 0.5}" r="4.6" fill="#f6f1e2"/><path d="M0,${y + 0.5}v-3M0,${y + 0.5}l2,1" stroke="#333" stroke-width=".8"/>`;
  }
  if (t.acc.includes('bangles')) {
    for (let i = 0; i < 3; i++) s += `<ellipse cx="0" cy="${y - 2 + i * 4}" rx="${b.fr1 + 3}" ry="2.4" fill="none" stroke="url(#${u}gold)" stroke-width="2"/>`;
  }
  return s;
}

// ---- hands ---------------------------------------------------------------------

/** One finger: polyline through pts with radius r (outline, fill, sheen, nail). */
function finger(pts, r, col, nail = true) {
  const d = 'M' + pts.map((p) => `${f(p[0])},${f(p[1])}`).join('L');
  const [a, b] = [pts[pts.length - 2], pts[pts.length - 1]];
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const nx = b[0] - Math.cos(ang) * r * 0.55, ny = b[1] - Math.sin(ang) * r * 0.55;
  return `<path d="${d}" stroke="${col.skinLine}" stroke-width="${f(r * 2 + 1.3)}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="${d}" stroke="${col.skin}" stroke-width="${f(r * 2)}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="${d}" stroke="${col.skinL}" stroke-width="${f(r * 0.7)}" fill="none" stroke-linecap="round" opacity=".5" transform="translate(${f(-r * 0.35)} 0)"/>` +
    (nail ? `<ellipse cx="${f(nx)}" cy="${f(ny)}" rx="${f(r * 0.62)}" ry="${f(r * 0.78)}" transform="rotate(${f(ang * 57.3 - 90)} ${f(nx)} ${f(ny)})" fill="${col.nail}" opacity=".9"/>` : '');
}

const PALM = 'M-9.5,-1C-12.5,6,-13,15,-10.5,22C-6,25.5,6,25.5,10.5,22C13,15,12.5,6,9.5,-1C5,-4,-5,-4,-9.5,-1Z';

// ---- seeds, pouches and boards (the kalaha props) -------------------------------

/** Glass-marble / polished-stone colours used for every seed in the cast. */
export const SEED_COLOURS = ['#e8413a', '#f3b229', '#3a9fe0', '#4fb653', '#9a5bd6', '#f27fb0', '#22bfae', '#f07b2a', '#d9c4a0', '#7d4a2a'];

/**
 * One glossy seed (marble / polished stone) centred at x,y with radius r.
 * Layers: body colour, inner swirl, depth shading, specular highlight, rim glint.
 */
export function seedMarkup(x, y, r, c, u, rot = 0) {
  const lt = shade(c, 0.5), dk = shade(c, -0.45);
  return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})">` +
    `<ellipse rx="${f(r)}" ry="${f(r * 0.86)}" fill="${c}" stroke="${dk}" stroke-width="${f(Math.max(0.4, r * 0.08))}"/>` +
    `<path d="M${f(-r * 0.62)},${f(r * 0.22)}Q${f(-r * 0.1)},${f(-r * 0.62)},${f(r * 0.58)},${f(-r * 0.1)}" stroke="${lt}" stroke-width="${f(r * 0.24)}" fill="none" opacity=".55" stroke-linecap="round"/>` +
    `<ellipse rx="${f(r)}" ry="${f(r * 0.86)}" fill="url(#${u}seedSh)"/>` +
    `<ellipse cx="${f(-r * 0.34)}" cy="${f(-r * 0.36)}" rx="${f(r * 0.4)}" ry="${f(r * 0.24)}" transform="rotate(-28 ${f(-r * 0.34)} ${f(-r * 0.36)})" fill="#fff" opacity=".85"/>` +
    `<circle cx="${f(r * 0.4)}" cy="${f(r * 0.36)}" r="${f(r * 0.13)}" fill="#fff" opacity=".45"/></g>`;
}

/** A little mound of n seeds around (cx, cy); front seeds are drawn last. */
export function seedHeap(cx, cy, n, r, u, seed = 1, palette = SEED_COLOURS) {
  const R = rng(seed);
  const pts = [];
  // a little pyramid: rows of w, w-1, ... seeds
  let w = Math.ceil((Math.sqrt(8 * n + 1) - 1) / 2), placed = 0, row = 0;
  while (placed < n) {
    const inRow = Math.max(1, Math.min(w - row, n - placed));
    for (let i = 0; i < inRow; i++, placed++) {
      const k = inRow === 1 ? 0 : i / (inRow - 1) - 0.5;
      pts.push([cx + k * r * 1.8 * (inRow - 1) + (R() - 0.5) * r * 0.5, cy - row * r * 1.2 + (R() - 0.5) * r * 0.35, palette[Math.floor(R() * palette.length)], (R() - 0.5) * 80]);
    }
    row++;
  }
  pts.sort((a, b) => a[1] - b[1]);
  return `<ellipse cx="${f(cx)}" cy="${f(cy + r * 0.8)}" rx="${f(r * Math.max(2.2, Math.sqrt(n) * 1.6))}" ry="${f(r * 0.55)}" fill="#000" opacity=".28"/>` +
    pts.map(([x, y, c, rot]) => seedMarkup(x, y, r, c, u, rot)).join('');
}

/** Drawstring cloth pouch with seeds spilling out of the mouth. */
export function pouchMarkup(x, y, s, col, u, seed = 3) {
  const c = col.pouch, cd = shade(c, -0.4), cl = shade(c, 0.25);
  const body = `M-26,-6C-40,6,-40,34,-24,42C-10,48,10,48,24,42C40,34,40,6,26,-6C18,-12,-18,-12,-26,-6Z`;
  return `<g transform="translate(${f(x)} ${f(y)}) scale(${f(s)})">` +
    `<ellipse cx="0" cy="44" rx="40" ry="7" fill="#000" opacity=".3"/>` +
    `<path d="${body}" fill="url(#${u}pouchG)" stroke="${cd}" stroke-width="1.2"/>` +
    `<path d="${body}" fill="url(#${u}weave)" opacity=".5"/>` +
    `<path d="M-30,8Q-26,30,-14,40M-12,-6Q-14,20,-6,44M10,-6Q12,22,6,44M30,10Q26,30,16,40" stroke="${cd}" stroke-width="1.3" fill="none" opacity=".45"/>` +
    `<path d="M-22,0Q0,-6,22,0" stroke="${cl}" stroke-width="2" fill="none" opacity=".5"/>` +
    // gathered neck and frill
    `<path d="M-20,-8C-16,-14,16,-14,20,-8L16,-2C8,-5,-8,-5,-16,-2Z" fill="${cd}"/>` +
    `<path d="M-22,-10L-26,-24L-16,-16L-12,-28L-4,-17L2,-30L8,-17L16,-27L17,-15L27,-22L21,-9C10,-13,-10,-13,-22,-10Z" fill="${c}" stroke="${cd}" stroke-width="1"/>` +
    seedHeap(2, -16, 5, 4.6, u, seed) +
    // drawstring with a bow and tassels
    `<path d="M-19,-7Q0,-1,19,-7" stroke="${col.pouchString}" stroke-width="2.6" fill="none"/>` +
    `<path d="M14,-5q10,-10,16,-2q-6,6,-16,2Zm0,0q12,2,12,12q-10,0,-12,-12Z" fill="none" stroke="${col.pouchString}" stroke-width="2.2"/>` +
    `<path d="M14,-5l6,22M14,-5l12,18" stroke="${col.pouchString}" stroke-width="1.6"/>` +
    `<circle cx="20" cy="18" r="2.6" fill="url(#${u}gold)"/><circle cx="26" cy="14" r="2.6" fill="url(#${u}gold)"/>` +
    seedMarkup(-44, 40, 4.6, SEED_COLOURS[(seed + 2) % 8], u, 20) + seedMarkup(40, 42, 4.4, SEED_COLOURS[(seed + 5) % 8], u, -10) +
    `</g>`;
}

/** A miniature wooden mancala board (2 x 6 pits plus two stores) in perspective. */
export function miniBoard(x, y, s, u, seed = 5) {
  const R = rng(seed);
  let pits = '';
  const W = 150, H = 40;
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 6; i++) {
      const px = -W / 2 + 32 + i * ((W - 64) / 5);
      const py = row ? 8 : -7;
      const rx = row ? 8.2 : 7.4, ry = row ? 4.8 : 4.2;
      pits += `<ellipse cx="${f(px)}" cy="${f(py)}" rx="${rx}" ry="${ry}" fill="url(#${u}pit)"/><path d="M${f(px - rx)},${f(py)}A${rx},${ry} 0 0 0 ${f(px + rx)},${f(py)}" stroke="#ffd9a0" stroke-width=".7" fill="none" opacity=".35"/>`;
      const n = 1 + Math.floor(R() * 3);
      for (let k = 0; k < n; k++) pits += seedMarkup(px + (k - (n - 1) / 2) * 3.6, py + 0.6 - (k % 2) * 1.3, 2.2, SEED_COLOURS[Math.floor(R() * 8)], u, R() * 90);
    }
  }
  for (const sd of [-1, 1]) {
    const sx = sd * (W / 2 - 13);
    pits += `<ellipse cx="${sx}" cy="0.5" rx="9" ry="14" fill="url(#${u}pit)"/>`;
    const n = 3 + Math.floor(R() * 4);
    for (let k = 0; k < n; k++) pits += seedMarkup(sx + (R() - 0.5) * 8, 6 - k * 2.8 + (R() - 0.5) * 2, 2.3, SEED_COLOURS[Math.floor(R() * 8)], u, R() * 90);
  }
  return `<g transform="translate(${f(x)} ${f(y)}) scale(${f(s)})">` +
    `<ellipse cx="0" cy="${H / 2 + 6}" rx="${W / 2 + 6}" ry="7" fill="#000" opacity=".35"/>` +
    `<rect x="${-W / 2}" y="${-H / 2 + 6}" width="${W}" height="${H}" rx="${H / 2}" fill="#4a2610"/>` +
    `<rect x="${-W / 2}" y="${-H / 2}" width="${W}" height="${H}" rx="${H / 2}" fill="url(#${u}woodG)" stroke="#3a1c0a" stroke-width="1"/>` +
    `<rect x="${-W / 2}" y="${-H / 2}" width="${W}" height="${H}" rx="${H / 2}" fill="url(#${u}grain)" opacity=".5"/>` +
    `<path d="M${-W / 2 + 14},${-H / 2 + 2}H${W / 2 - 14}" stroke="#ffe0b0" stroke-width="1.4" opacity=".4" stroke-linecap="round"/>` +
    pits + `</g>`;
}


/**
 * All hand shapes for one hand. Returns markup with one <g data-p="hs-NAME">
 * per shape (drawn for the screen-right hand; the left one is mirrored).
 */
export function buildHands(t, b, col, u) {
  const hs = b.hs;
  const rings = t.acc.includes('rings');
  const ring = (x, y) => (rings ? `<ellipse cx="${x}" cy="${y}" rx="3.6" ry="1.8" fill="url(#${u}gold)"/>${t.boss ? `<circle cx="${x}" cy="${y - 0.5}" r="1.6" fill="${col.gem || '#e33'}"/>` : ''}` : '');
  const palm = `<path d="${PALM}" fill="url(#${u}handG)" stroke="${col.skinLine}" stroke-width="1"/>` +
    `<path d="M-6,6l2,10M0,5v12M6,6l-1.5,10" stroke="${col.skinD}" stroke-width=".9" opacity=".25" fill="none"/>`;
  const knuckles = `<path d="M-9,19q1.5,-2.5,3,0M-3.8,20q1.5,-2.5,3,0M1.6,20q1.5,-2.5,3,0M6.6,18.5q1.4,-2.3,2.8,0" stroke="${col.skinD}" stroke-width=".9" fill="none" opacity=".45"/>`;
  const pal = col.seeds;
  const sd = (x, y, r, i, rot = 0) => seedMarkup(x, y, r, pal[i % pal.length], u, rot);
  const shapes = {};
  shapes.relax = palm +
    finger([[-7.5, 19], [-8.6, 30], [-7.6, 37]], 2.9, col) +
    finger([[-2.4, 20], [-2.6, 32], [-1.8, 39]], 3, col) +
    finger([[2.8, 20], [3.4, 31], [3.8, 37.5]], 2.8, col) +
    finger([[7.8, 18], [9.4, 27], [9.8, 33]], 2.4, col) +
    finger([[-9.5, 6], [-14, 16], [-12.4, 25]], 3.3, col) + knuckles + ring(-2.4, 26);
  // loosely closed hand cradling a few seeds that peek out over the fingers
  shapes.hold = finger([[-10, 6], [-16, 11], [-15.5, 18]], 3.3, col, false) +
    `<path d="${PALM}" fill="${col.palm}" stroke="${col.skinLine}" stroke-width="1"/>` +
    `<path d="M-7,6q6,4,14,0" stroke="${col.skinD}" stroke-width=".9" fill="none" opacity=".35"/>` +
    `<g data-p="cup">${sd(-4.5, 8, 5, 0, 10)}${sd(5, 8.5, 4.8, 3, -30)}${sd(0.5, 2, 5, 5, 40)}${sd(-6, 15, 4.6, 2)}${sd(3, 15.5, 4.8, 7, 60)}</g>` +
    finger([[-7.5, 19], [-8.6, 26], [-6.4, 23.5]], 2.9, col, false) + finger([[-2.4, 20], [-2.6, 27.5], [-0.8, 24.5]], 3, col, false) +
    finger([[2.8, 20], [3.4, 27], [2.4, 24]], 2.8, col, false) + finger([[7.8, 18], [9, 24], [7.4, 22]], 2.4, col, false) +
    `<path d="M-10,22.5q10,4,20,-1.5" stroke="${col.skinD}" stroke-width=".9" fill="none" opacity=".35"/>` + ring(-2.4, 24);
  // thumb and index finger pinching a single seed
  shapes.pinch = palm +
    finger([[2.8, 20], [4.4, 28], [2.6, 31]], 2.8, col, false) + finger([[7.8, 18], [9.4, 25], [7.6, 29]], 2.4, col, false) +
    finger([[-2.4, 20], [-2.6, 28], [-1.4, 31]], 3, col, false) +
    sd(-7.5, 38.5, 5, 6, 20) +
    finger([[-7.5, 19], [-8.8, 29], [-8.2, 35]], 2.9, col) +
    finger([[-9.5, 6], [-15, 18], [-12.4, 34]], 3.3, col) + knuckles + ring(-2.4, 25);
  // cupped palm full of seeds (sowing, scooping a capture)
  let heap = '';
  const hp = [[-6, 17, 0], [1, 18, 1], [7, 16, 2], [-3, 12, 3], [4, 11.5, 4], [-8, 10, 5], [0, 6.5, 6], [6, 6, 7]];
  for (const [x, y, i] of hp.sort((a, b) => a[1] - b[1])) heap += sd(x, y, 4.1, i + 1, i * 40);
  shapes.scoop = finger([[-10, 6], [-18, 12], [-21, 18]], 3.3, col, false) +
    `<path d="${PALM}" fill="${col.palm}" stroke="${col.skinLine}" stroke-width="1"/>` +
    `<path d="M-7,8q6,4,15,0M-8,14q8,3,16,-2" stroke="${col.skinD}" stroke-width=".9" fill="none" opacity=".35"/>` +
    finger([[-8, 20], [-10, 28], [-8, 34]], 2.9, col, false) + finger([[-2.6, 22], [-2.8, 31], [-1.4, 36]], 3, col, false) +
    finger([[2.8, 21], [4, 30], [3.6, 35]], 2.8, col, false) + finger([[8, 18], [10.5, 25], [10, 30]], 2.4, col, false) +
    `<g data-p="heap">${heap}</g>` + ring(-3, 27);
  shapes.open = `<path d="${PALM}" fill="${col.palm}" stroke="${col.skinLine}" stroke-width="1"/>` +
    `<path d="M-7,8q6,4,15,0M-8,14q8,3,16,-2M-4,4q-3,8,-1,18" stroke="${col.skinD}" stroke-width=".9" fill="none" opacity=".4"/>` +
    finger([[-8, 20], [-11, 32], [-12.5, 42]], 2.9, col, false) + finger([[-2.6, 22], [-3, 35], [-3.2, 46]], 3, col, false) +
    finger([[2.8, 21], [4.5, 33], [5.5, 43]], 2.8, col, false) + finger([[8, 18], [11.5, 27], [13.5, 35]], 2.4, col, false) +
    finger([[-10, 6], [-18, 13], [-23, 20]], 3.3, col, false) + ring(-3, 29);
  shapes.point = palm +
    finger([[2.8, 20], [4.8, 25], [2.8, 28]], 2.8, col, false) + finger([[7.8, 18], [9.6, 23], [7.4, 26]], 2.4, col, false) +
    finger([[-2.4, 20], [-2.2, 26], [-4.4, 29]], 3, col, false) +
    finger([[-7.5, 19], [-8.5, 34], [-9, 46]], 2.9, col) +
    finger([[-9.5, 6], [-13, 15], [-6, 24]], 3.3, col) + knuckles + ring(-2.4, 24);
  shapes.fist = palm +
    finger([[-7.5, 19], [-8, 25], [-5, 27]], 3, col, false) + finger([[-2.4, 20], [-2.4, 26], [0.6, 28]], 3.1, col, false) +
    finger([[2.8, 20], [3.2, 25.5], [5.6, 27]], 2.9, col, false) + finger([[7.8, 18], [8.6, 23], [10, 24]], 2.5, col, false) +
    finger([[-9.5, 6], [-12, 17], [-3, 22]], 3.3, col) + knuckles + ring(-2.4, 23);
  if (t.prop === 'fan') {
    let ribs = '', seg = '';
    const N = 13, rad = 58;
    for (let i = 0; i < N; i++) {
      const a = (-62 + (i / (N - 1)) * 124) * (Math.PI / 180);
      ribs += `M0,0L${f(Math.sin(a) * rad)},${f(Math.cos(a) * rad)}`;
      if (i < N - 1) {
        const a2 = (-62 + ((i + 1) / (N - 1)) * 124) * (Math.PI / 180);
        seg += `<path d="M${f(Math.sin(a) * 14)},${f(Math.cos(a) * 14)}L${f(Math.sin(a) * rad)},${f(Math.cos(a) * rad)}A${rad},${rad} 0 0 0 ${f(Math.sin(a2) * rad)},${f(Math.cos(a2) * rad)}L${f(Math.sin(a2) * 14)},${f(Math.cos(a2) * 14)}Z" fill="${i % 2 ? col.fanA : col.fanB}"/>`;
      }
    }
    shapes.fan = `<g transform="translate(-2 18)">${seg}<path d="${ribs}" stroke="${shade(col.fanA, -0.4)}" stroke-width=".7" opacity=".7"/>` +
      `<path d="M${f(Math.sin(-1.08) * 50)},${f(Math.cos(-1.08) * 50)}A50,50 0 0 0 ${f(Math.sin(1.08) * 50)},${f(Math.cos(1.08) * 50)}" stroke="#fff" stroke-width="1.5" fill="none" opacity=".6" stroke-dasharray="1 3"/>` +
      `<circle r="2.5" fill="url(#${u}gold)"/></g>` + shapes.fist;
  }
  let s = '';
  for (const [name, m] of Object.entries(shapes)) {
    s += `<g data-p="hs-${name}" style="display:none" transform="scale(${f(hs)})">${m}</g>`;
  }
  return s;
}

// ---- accessories over the torso ------------------------------------------------

export function neckWear(t, b, col, u) {
  let s = '';
  if (t.acc.includes('chain')) {
    s += `<path d="M${HX - b.nw - 6},250Q${HX - 10},300,${HX},302Q${HX + 10},300,${HX + b.nw + 6},250" stroke="url(#${u}gold)" stroke-width="3" fill="none" stroke-dasharray="3.2 1.3"/>`;
    s += `<g transform="translate(${HX} 310)"><circle r="8.5" fill="none" stroke="url(#${u}gold)" stroke-width="2.4"/>${seedMarkup(0, 0, 6.6, col.gem || '#3a9fe0', u, 20)}</g>`;
  }
  if (t.acc.includes('cross')) {
    s += `<path d="M${HX - b.nw - 2},252Q${HX},310,${HX + b.nw + 2},252" stroke="url(#${u}gold)" stroke-width="1.4" fill="none"/>`;
    s += `<path d="M${HX},288v18M${HX - 5},293h10" stroke="url(#${u}gold)" stroke-width="3" stroke-linecap="round"/>`;
  }
  if (t.acc.includes('pearls')) {
    for (let i = 0; i <= 18; i++) {
      const k = i / 18, x = HX - b.nw - 8 + k * (b.nw + 8) * 2, y = 252 + Math.sin(k * Math.PI) * 34;
      s += `<circle cx="${f(x)}" cy="${f(y)}" r="3" fill="url(#${u}pearl)"/>`;
    }
  }
  if (t.acc.includes('beads')) {
    const bc = ['#e8413a', '#f3b229', '#1f8a4c', '#2b2b2b', '#f3b229'];
    for (let i = 0; i <= 22; i++) {
      const k = i / 22, x = HX - b.nw - 10 + k * (b.nw + 10) * 2, y = 252 + Math.sin(k * Math.PI) * 44;
      s += `<circle cx="${f(x)}" cy="${f(y)}" r="${i % 5 === 2 ? 5 : 3.6}" fill="${bc[i % bc.length]}" stroke="#000" stroke-opacity=".3" stroke-width=".6"/><circle cx="${f(x - 1)}" cy="${f(y - 1.2)}" r="1.1" fill="#fff" opacity=".6"/>`;
    }
  }
  if (t.acc.includes('lei')) {
    const lc = [col.flower, '#ffd166', '#ffffff', shade(col.flower, 0.3)];
    for (let i = 0; i <= 14; i++) {
      const k = i / 14, x = HX - b.nw - 18 + k * (b.nw + 18) * 2, y = 254 + Math.sin(k * Math.PI) * 56;
      let p = '';
      for (let j = 0; j < 5; j++) p += `<ellipse cx="0" cy="-5" rx="4.4" ry="6" transform="rotate(${j * 72})" fill="${lc[i % lc.length]}"/>`;
      s += `<g transform="translate(${f(x)} ${f(y)}) rotate(${i * 23})">${p}<circle r="2.6" fill="#f6c431"/><circle r="9" fill="#000" opacity=".06"/></g>`;
    }
  }
  if (t.acc.includes('pendant')) {
    s += `<path d="M${HX - b.nw - 2},252Q${HX},316,${HX + b.nw + 2},252" stroke="#5a3a20" stroke-width="1.6" fill="none"/>`;
    s += `<g transform="translate(${HX} 300)"><path d="M-3,-8h6l-1,4h-4Z" fill="url(#${u}gold)"/>${seedMarkup(0, 3, 7.5, col.gem || '#22bfae', u, 15)}</g>`;
  }
  if (t.acc.includes('whistle')) {
    s += `<path d="M${HX - b.nw - 4},252L${HX - 6},340M${HX + b.nw + 4},252L${HX - 2},340" stroke="${col.accent}" stroke-width="3"/>`;
    s += `<g transform="translate(${HX - 4} 348) rotate(-12)"><rect x="-6" y="-6" width="22" height="12" rx="4" fill="url(#${u}chrome)" stroke="#5a6068" stroke-width=".8"/><circle cx="-2" cy="2" r="7" fill="url(#${u}chrome)" stroke="#5a6068" stroke-width=".8"/><circle cx="-2" cy="2" r="2.5" fill="#33383e"/><rect x="10" y="-4" width="3" height="4" fill="#33383e"/></g>`;
  }
  if (t.acc.includes('binoculars')) {
    s += `<path d="M${HX - b.nw - 4},252Q${HX - 40},320,${HX - 22},356M${HX + b.nw + 4},252Q${HX + 40},320,${HX + 22},356" stroke="#3a2a1a" stroke-width="3.4" fill="none"/>`;
    s += `<g transform="translate(${HX} 372)">` +
      [-1, 1].map((sx) => `<rect x="${sx * 15 - 12}" y="-18" width="24" height="38" rx="7" fill="#2a2a2e" stroke="#111" stroke-width="1"/><rect x="${sx * 15 - 12}" y="-6" width="24" height="12" fill="#45454c"/><path d="M${sx * 15 - 8},-14v30" stroke="#fff" stroke-width="2" opacity=".12"/>` +
        `<ellipse cx="${sx * 15}" cy="20" rx="11" ry="4.5" fill="#111"/><ellipse cx="${sx * 15}" cy="19.5" rx="8" ry="3" fill="url(#${u}lens)"/><ellipse cx="${sx * 15 - 3}" cy="18.6" rx="2.6" ry="1" fill="#fff" opacity=".6"/>`).join('') +
      `<rect x="-5" y="-12" width="10" height="20" rx="3" fill="#1c1c20"/><circle cy="-2" r="4" fill="#3a3a40" stroke="#111"/></g>`;
  }
  if (t.acc.includes('phones')) {
    // headphones resting around the neck
    s += `<path d="M${HX - b.nw - 18},262C${HX - b.nw - 10},236,${HX + b.nw + 10},236,${HX + b.nw + 18},262" stroke="#1c1c22" stroke-width="5" fill="none"/>`;
    for (const sx of [-1, 1]) s += `<g transform="translate(${HX + sx * (b.nw + 20)} 268) rotate(${sx * 20})"><rect x="-10" y="-14" width="20" height="28" rx="9" fill="#24242c" stroke="#0e0e12"/><rect x="-6" y="-10" width="12" height="20" rx="6" fill="${col.accent}"/><path d="M-5,-8v14" stroke="#fff" stroke-width="1.4" opacity=".3"/></g>`;
  }
  if (t.acc.includes('knitscarf')) {
    const sc = col.scarf, scd = shade(sc, -0.3);
    s += `<path d="M${HX - b.nw - 14},244C${HX - b.nw - 18},270,${HX + b.nw + 18},270,${HX + b.nw + 14},244C${HX + b.nw + 10},258,${HX - b.nw - 10},258,${HX - b.nw - 14},244Z" fill="${sc}" stroke="${scd}" stroke-width="1.2"/>`;
    s += `<path d="M${HX - b.nw - 16},252C${HX - 10},280,${HX + 10},280,${HX + b.nw + 16},252" stroke="${sc}" stroke-width="18" fill="none"/>`;
    s += `<path d="M${HX - 30},262L${HX - 40},372L${HX - 14},376L${HX - 10},268Z" fill="${sc}" stroke="${scd}" stroke-width="1.2"/>`;
    for (let y = 290; y < 370; y += 16) s += `<path d="M${f(HX - 38 + (y - 262) * -0.02)},${y}L${f(HX - 12)},${y + 1}" stroke="${col.scarf2}" stroke-width="5"/>`;
    s += `<path d="M${HX - 40},372l-1,12M${HX - 34},373l-1,12M${HX - 28},374v12M${HX - 22},375v12M${HX - 16},376v12" stroke="${scd}" stroke-width="2.2" stroke-linecap="round"/>`;
    s += `<path d="M${HX - b.nw - 16},252C${HX - 10},280,${HX + 10},280,${HX + b.nw + 16},252" stroke="${scd}" stroke-width="18" fill="none" stroke-dasharray="1.4 2.4" opacity=".35"/>`;
  }
  if (t.acc.includes('suspenders')) {
    for (const sx of [-1, 1]) s += `<path d="M${HX + sx * 50},262L${HX + sx * 40},500" stroke="${col.cloth2}" stroke-width="9"/><path d="M${HX + sx * 50},262L${HX + sx * 40},500" stroke="#000" stroke-width="9" opacity=".15" stroke-dasharray="1 3"/>`;
  }
  if (t.acc.includes('medal')) {
    s += `<path d="M${HX - 16},250L${HX},300L${HX + 16},250" stroke="#c22" stroke-width="5" fill="none"/><circle cx="${HX}" cy="310" r="10" fill="url(#${u}gold)"/><path d="M${HX - 5},310h10M${HX},305v10" stroke="#8a6a1a" stroke-width="1.5"/>`;
  }
  return s;
}

export function hairFlower(t, g, col) {
  if (!t.acc.includes('flower')) return '';
  const x = HX - g.tw - 4, y = 108;
  let p = '';
  for (let i = 0; i < 5; i++) {
    const a = i * 72;
    p += `<ellipse cx="0" cy="-9" rx="7" ry="10" transform="rotate(${a})" fill="${col.flower}"/>`;
    p += `<path d="M0,-2L0,-15" transform="rotate(${a})" stroke="${shade(col.flower, -0.3)}" stroke-width=".8" opacity=".6"/>`;
  }
  return `<g transform="translate(${x} ${y}) rotate(-20)"><path d="M-8,10q-14,6,-20,-2q10,-6,20,2Z" fill="#2f7a3a"/>${p}<circle r="4" fill="${shade(col.flower, -0.35)}"/><path d="M0,0l6,-12" stroke="#f6d24a" stroke-width="1.4"/><circle cx="6" cy="-12" r="1.8" fill="#f6d24a"/></g>`;
}

/** The kalaha kit at the table edge: a heap of seeds, a seed pouch or a mini board. */
export function tableKit(t, col, u) {
  const kit = t.kit || ['heap', 'pouch', 'board'][t.seed % 3];
  const side = t.prop && t.prop !== 'none' && t.prop !== 'fan' ? -1 : (t.seed % 2 ? -1 : 1);
  const x = side < 0 ? 62 : 338;
  if (kit === 'pouch') return pouchMarkup(x, 452, 0.95, col, u, t.seed);
  if (kit === 'board') return miniBoard(side < 0 ? 78 : 322, 478, 0.78, u, t.seed);
  if (kit === 'none') return '';
  return seedHeap(x, 482, 9, 6.2, u, t.seed, col.seeds);
}

/** Things standing on the table in front of the character. */
export function tableProp(t, col, u) {
  let s = tableKit(t, col, u);
  switch (t.prop) {
    case 'coffee':
      s += `<g transform="translate(330 470)"><ellipse cx="0" cy="16" rx="30" ry="8" fill="#000" opacity=".25"/><ellipse cx="0" cy="12" rx="28" ry="7" fill="#f3efe6" stroke="#b8ad9c"/>` +
        `<path d="M-17,-14h34l-4,26q-13,6,-26,0Z" fill="url(#${u}cup)"/><ellipse cx="0" cy="-14" rx="17" ry="4.5" fill="#f6f1e6" stroke="#c8bba8"/><ellipse cx="0" cy="-13.5" rx="14" ry="3.2" fill="#6b3a1c"/>` +
        `<path d="M-6,-14q6,-3,12,0q-6,3,-12,0Z" fill="#f2dcc0" opacity=".9"/><path d="M0,-15.5v3" stroke="#6b3a1c" stroke-width=".8"/>` +
        `<path d="M17,-8q12,0,10,10q-2,6,-12,6" stroke="#f3efe6" stroke-width="3.2" fill="none"/>` +
        `<g data-p="steam" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".35"><path d="M-6,-20q-6,-10,0,-18q6,-8,0,-18"/><path d="M6,-22q-6,-10,0,-18q6,-8,0,-16"/></g></g>`;
      break;
    case 'tea':
      s += `<g transform="translate(330 472)"><ellipse cx="0" cy="16" rx="32" ry="8" fill="#000" opacity=".25"/><ellipse cx="0" cy="12" rx="30" ry="7.5" fill="#fffaf0" stroke="#c9b8a0"/><ellipse cx="0" cy="12" rx="24" ry="5" fill="none" stroke="${col.accent}" stroke-width="1.4"/>` +
        `<path d="M-20,-10C-20,8,-12,14,0,14C12,14,20,8,20,-10Z" fill="url(#${u}cup)" stroke="#c9b8a0" stroke-width=".8"/><path d="M-19,-4Q0,2,19,-4" stroke="${col.accent}" stroke-width="2.4" fill="none"/>` +
        `<circle cx="-8" cy="4" r="2" fill="${col.accent}"/><circle cx="8" cy="4" r="2" fill="${col.accent}"/><circle cx="0" cy="6" r="2" fill="${col.accent}"/>` +
        `<ellipse cx="0" cy="-10" rx="20" ry="4.5" fill="#fffaf0" stroke="#c9b8a0"/><ellipse cx="0" cy="-9.5" rx="17" ry="3.4" fill="#b8742a"/>` +
        `<path d="M20,-6q12,0,10,9q-2,6,-12,6" stroke="#fffaf0" stroke-width="3.4" fill="none"/>` +
        `<path d="M-14,-10L-26,-40" stroke="#d8c8a0" stroke-width=".8"/><rect x="-32" y="-50" width="12" height="11" rx="1" fill="#f6e7b0" stroke="#c9a65a" stroke-width=".6"/>` +
        `<g data-p="steam" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".35"><path d="M-4,-18q-6,-10,0,-18q6,-8,0,-18"/><path d="M8,-20q-6,-10,0,-18q6,-8,0,-16"/></g></g>`;
      break;
    case 'wine':
      s += `<g transform="translate(336 432)"><ellipse cx="0" cy="66" rx="20" ry="5.5" fill="#000" opacity=".28"/><ellipse cx="0" cy="63" rx="17" ry="4.5" fill="url(#${u}glass)" stroke="#fff" stroke-opacity=".5"/>` +
        `<path d="M-1.6,20L-1.6,62M1.6,20L1.6,62" stroke="#fff" stroke-width="1.2" opacity=".55"/>` +
        `<path d="M-20,-24C-22,4,-12,20,0,21C12,20,22,4,20,-24Z" fill="url(#${u}glass)" stroke="#fff" stroke-opacity=".55"/>` +
        `<path d="M-19,-4C-18,10,-10,19,0,19.5C10,19,18,10,19,-4Q0,0,-19,-4Z" fill="${col.drink}" opacity=".9"/>` +
        `<ellipse cx="0" cy="-3" rx="19" ry="2.6" fill="${shade(col.drink, 0.25)}" opacity=".8"/>` +
        `<path d="M-14,-20Q-17,0,-8,14" stroke="#fff" stroke-width="2.6" fill="none" opacity=".45" stroke-linecap="round"/></g>`;
      break;
    case 'cocktail':
    case 'lemonade':
      s += `<g transform="translate(334 440)"><ellipse cx="0" cy="58" rx="22" ry="6" fill="#000" opacity=".25"/>` +
        `<path d="M-18,-10L-14,56H14L18,-10Z" fill="url(#${u}glass)" stroke="#fff" stroke-opacity=".5"/>` +
        `<path d="M-16,4L-14,54H14L16,4Z" fill="${col.drink}" opacity=".6"/>` +
        `<rect x="-9" y="14" width="11" height="11" rx="2" fill="#fff" opacity=".35" transform="rotate(14)"/><rect x="1" y="28" width="10" height="10" rx="2" fill="#fff" opacity=".3" transform="rotate(-10)"/>` +
        (t.prop === 'lemonade'
          ? `<circle cx="13" cy="-9" r="10" fill="#f6e04a" stroke="#c8a81a" stroke-width="1.5"/><circle cx="13" cy="-9" r="7" fill="#fff6b0"/><path d="M13,-9l0,-7M13,-9l6,4M13,-9l-6,4M13,-9l5,-5M13,-9l-5,-5" stroke="#f0d040" stroke-width="1"/>` +
            `<path d="M-4,-36L2,40" stroke="#ff5d8f" stroke-width="3" stroke-linecap="round"/><path d="M-22,-44L4,-62L22,-44Z" fill="${col.accent}"/><path d="M-22,-44Q-9,-40,0,-44Q9,-40,22,-44" fill="#fff" opacity=".5"/><path d="M0,-62L-3,-30" stroke="#a87a4a" stroke-width="1.4"/>`
          : `<path d="M-6,10q-6,-8,2,-12q4,6,-2,12ZM4,6q8,-6,10,2q-6,4,-10,-2Z" fill="#3c9a3c"/>` +
            `<circle cx="14" cy="-8" r="9" fill="#9bd04a" stroke="#5f9a20" stroke-width="1.5"/><path d="M14,-8l0,-8M14,-8l7,4M14,-8l-7,4" stroke="#e8f6c8" stroke-width="1"/>` +
            `<path d="M-4,-36L4,40" stroke="${col.accent}" stroke-width="3.2" stroke-linecap="round"/>`) +
        `<path d="M-15,-6L-12,50" stroke="#fff" stroke-width="2.5" opacity=".35"/></g>`;
      break;
    case 'coconut':
      s += `<g transform="translate(334 462)"><ellipse cx="0" cy="30" rx="30" ry="7" fill="#000" opacity=".28"/>` +
        `<circle r="28" fill="#6a3f1c"/><circle r="28" fill="url(#${u}seedSh)"/><path d="M-20,-8q10,6,4,22M-6,-22q12,10,6,30M10,-20q6,14,-2,32" stroke="#3a200c" stroke-width="1.6" fill="none" opacity=".6"/>` +
        `<ellipse cx="0" cy="-20" rx="18" ry="6" fill="#f6efe0" stroke="#8a5a2a" stroke-width="2"/><path d="M4,-22L18,-66" stroke="#ff8c42" stroke-width="3.4" stroke-linecap="round"/><path d="M-12,-24q-10,-18,4,-30q2,16,-4,30Z" fill="#e8344a"/><path d="M-8,-12q-8,-8,-10,-20" stroke="#fff" stroke-width="2" opacity=".3" fill="none"/></g>`;
      break;
    case 'yarn':
      s += `<g transform="translate(334 474)"><ellipse cx="0" cy="22" rx="30" ry="7" fill="#000" opacity=".25"/>` +
        `<circle r="24" fill="${col.scarf}"/><path d="M-22,-8q22,-10,44,6M-24,2q24,-12,46,8M-20,12q20,-10,40,4M-14,-18q14,4,26,30M-2,-24q14,10,16,44M-18,-14q4,20,-2,34" stroke="${shade(col.scarf, -0.3)}" stroke-width="1.6" fill="none" opacity=".7"/>` +
        `<path d="M-22,-8q22,-10,44,6M-14,-18q14,4,26,30" stroke="${shade(col.scarf, 0.35)}" stroke-width="1" fill="none" opacity=".6" transform="translate(-1 -1.5)"/>` +
        `<circle r="24" fill="url(#${u}seedSh)" opacity=".6"/>` +
        `<path d="M-30,-40L14,10M-10,-46L22,6" stroke="#c9a467" stroke-width="3" stroke-linecap="round"/><circle cx="-30" cy="-40" r="3.4" fill="#e8344a"/><circle cx="-10" cy="-46" r="3.4" fill="#e8344a"/>` +
        `<path d="M22,10q20,6,30,-4" stroke="${col.scarf}" stroke-width="2" fill="none"/></g>`;
      break;
    default:
  }
  return s;
}

