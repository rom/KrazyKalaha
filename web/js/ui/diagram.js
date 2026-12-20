// A small SVG drawing of a mancala board for the help pages: two rows of
// pits, the stores at the ends, seed dots and (optionally) labels and the
// sowing direction.

import { t } from '../i18n.js';

export function boardDiagram({ pits = 6, seeds = 4, stores = true, labels = false, small = false } = {}) {
  const pw = 44, W = (pits + 2.6) * pw, H = 2.2 * pw + (labels ? 54 : 0);
  const oy = labels ? 22 : 0;
  const cx = (i) => (1.3 + i + 0.5) * pw;
  let s = `<svg viewBox="0 0 ${W} ${H}" width="${small ? Math.min(W, 260) : Math.min(W * 1.4, 620)}" role="img" aria-label="${t('help.diagram')}" class="kk-diagram">`;
  s += `<defs><radialGradient id="kd-pit" cx="50%" cy="65%" r="60%"><stop offset="0" stop-color="#6a3c1c"/><stop offset="1" stop-color="#1c0c04"/></radialGradient>
    <linearGradient id="kd-wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a6234"/><stop offset="1" stop-color="#5a3418"/></linearGradient>
    <marker id="kd-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0L10,5L0,10z" fill="#ffd27a"/></marker></defs>`;
  s += `<rect x="2" y="${oy + 2}" width="${W - 4}" height="${2.2 * pw - 4}" rx="${pw * 0.5}" fill="url(#kd-wood)" stroke="#2a1406" stroke-width="2"/>`;
  const dots = (x, y, n, r) => {
    let d = '';
    const cols = ['#ff3b5c', '#ffb02e', '#3ee07a', '#2fa8ff', '#b45cff', '#ff6ad5'];
    for (let k = 0; k < Math.min(n, 12); k++) {
      const a = k * 2.4, rr = n === 1 ? 0 : r * Math.sqrt((k + 0.5) / Math.min(n, 12));
      d += `<circle cx="${(x + Math.cos(a) * rr).toFixed(1)}" cy="${(y + Math.sin(a) * rr).toFixed(1)}" r="${pw * 0.085}" fill="${cols[k % cols.length]}" stroke="rgba(0,0,0,.4)" stroke-width=".6"/>`;
    }
    return d;
  };
  for (let i = 0; i < pits; i++) {
    for (const row of [0.58, 1.62]) {
      s += `<circle cx="${cx(i)}" cy="${oy + row * pw}" r="${pw * 0.41}" fill="url(#kd-pit)"/>`;
      s += dots(cx(i), oy + row * pw, seeds, pw * 0.24);
    }
  }
  if (stores) {
    for (const x of [0.68 * pw, W - 0.68 * pw]) s += `<ellipse cx="${x}" cy="${oy + 1.1 * pw}" rx="${pw * 0.48}" ry="${pw * 0.92}" fill="url(#kd-pit)"/>`;
  }
  if (labels) {
    const fs = 12;
    s += `<text x="${W / 2}" y="${H - 6}" text-anchor="middle" font-size="${fs}" fill="currentColor">${t('help.diag.you')}</text>`;
    s += `<text x="${W / 2}" y="${14}" text-anchor="middle" font-size="${fs}" fill="currentColor">${t('help.diag.them')}</text>`;
    if (stores) {
      s += `<text x="${W - 0.68 * pw}" y="${oy + 2.2 * pw + 16}" text-anchor="middle" font-size="${fs}" fill="currentColor">${t('help.diag.yourStore')}</text>`;
      s += `<text x="${0.68 * pw}" y="${oy + 2.2 * pw + 16}" text-anchor="middle" font-size="${fs}" fill="currentColor">${t('help.diag.theirStore')}</text>`;
    }
    // counter-clockwise arrow along the bottom row
    s += `<path d="M${cx(0)},${oy + 2.05 * pw} L${cx(pits - 1)},${oy + 2.05 * pw}" stroke="#ffd27a" stroke-width="2.5" fill="none" marker-end="url(#kd-arrow)"/>`;
    s += `<path d="M${cx(pits - 1)},${oy + 0.15 * pw} L${cx(0)},${oy + 0.15 * pw}" stroke="#ffd27a" stroke-width="2.5" fill="none" marker-end="url(#kd-arrow)"/>`;
  }
  return s + '</svg>';
}
