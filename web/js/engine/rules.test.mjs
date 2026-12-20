// Replays the Go engine's test vectors (internal/mancala/testdata/vectors.json)
// so the JavaScript rules stay identical to the Go rules. Run: node --test web/js/engine/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { VARIANTS, newGame, applyMove, legalMoves } from './rules.js';
import { fallbackBest } from './ai.js';

const vectors = JSON.parse(readFileSync(new URL('../../../internal/mancala/testdata/vectors.json', import.meta.url)));

test('JS rules match the Go engine on every vector', () => {
  assert.ok(vectors.length >= 20);
  for (const g of vectors) {
    const s = newGame(VARIANTS[g.variant], g.seed);
    if (g.specials) assert.deepEqual(s.specials, g.specials, `${g.variant} krazy layout`);
    g.steps.forEach((st, i) => {
      const ev = applyMove(s, st.move);
      assert.ok(ev, `${g.variant}#${g.seed} step ${i}: move ${st.move} illegal`);
      const norm = ev.map((e) => ({ k: e.k, c: e.c, ...(e.to ? { to: e.to } : {}), ...(e.n ? { n: e.n } : {}), ...(e.i ? { i: e.i } : {}) }));
      const want = st.events.map((e) => ({ k: e.k, c: e.c, ...(e.to ? { to: e.to } : {}), ...(e.n ? { n: e.n } : {}), ...(e.i ? { i: e.i } : {}) }));
      assert.deepEqual(norm, want, `${g.variant}#${g.seed} step ${i} events`);
      assert.deepEqual(s.board, st.board, `${g.variant}#${g.seed} step ${i} board`);
      assert.equal(s.turn, st.turn);
      assert.equal(s.over, st.over);
      assert.equal(s.winner, st.winner);
    });
    assert.ok(s.over);
  }
});

test('fallback AI plays legal moves and beats random play', () => {
  let wins = 0;
  for (let g = 0; g < 6; g++) {
    const s = newGame(VARIANTS.kalah, g + 1);
    let r = g * 7 + 3;
    while (!s.over) {
      const legal = legalMoves(s);
      let m;
      if (s.turn === 0) m = fallbackBest(s, 'normal', g).move;
      else { r = (r * 1103515245 + 12345) >>> 0; m = legal[r % legal.length]; }
      assert.ok(legal.includes(m));
      applyMove(s, m);
    }
    if (s.winner === 0) wins++;
  }
  assert.ok(wins >= 5, `wins ${wins}`);
});
