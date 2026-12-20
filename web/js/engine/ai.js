// Krazy Kalaha: the computer players.
//
// bestMove() asks the Go engine (WebAssembly in a Web Worker, see worker.js
// and internal/mancala/ai.go): iterative-deepening alpha-beta with a
// transposition table, from random play (Super easy) to a deep 1.8 s search
// (Insane). If WebAssembly or workers are unavailable, a smaller JavaScript
// search (fallbackBest) plays instead.

import { clone, legalMoves, applyMove, storeOf, sideSeeds, toEngineJSON } from './rules.js';

export const SKILLS = ['super_easy', 'easy', 'normal', 'hard', 'super_hard', 'insane'];

let worker = null;
let failed = false;
let nextId = 1;
const pending = new Map();

function getWorker() {
  if (failed || typeof Worker === 'undefined') return null;
  if (worker) return worker;
  try {
    worker = new Worker(new URL('./worker.js', import.meta.url));
    worker.onmessage = (e) => {
      const p = pending.get(e.data && e.data.id);
      if (!p) return;
      pending.delete(e.data.id);
      if (e.data.error) p.reject(new Error(e.data.error)); else p.resolve(e.data);
    };
    worker.onerror = (e) => {
      console.warn('AI worker failed, using the JS fallback', e.message);
      failed = true;
      for (const p of pending.values()) p.reject(new Error('worker'));
      pending.clear();
      worker = null;
    };
  } catch (e) {
    failed = true;
    worker = null;
  }
  return worker;
}

/** Start loading the engine early (menus). */
export function warmUp() {
  const w = getWorker();
  if (!w) return;
  const id = nextId++;
  pending.set(id, { resolve() {}, reject() {} });
  w.postMessage({ id, type: 'ping' });
}

/** Best move for the player to move: {move, score, depth, engine}. */
export async function bestMove(state, skill = 'normal', seed = 1) {
  const legal = legalMoves(state);
  if (legal.length <= 1) return { move: legal.length ? legal[0] : -1, engine: 'trivial' };
  const w = getWorker();
  if (w) {
    try {
      const res = await new Promise((resolve, reject) => {
        const id = nextId++;
        const timer = setTimeout(() => { pending.delete(id); reject(new Error('timeout')); }, 8000);
        pending.set(id, { resolve: (v) => { clearTimeout(timer); resolve(v); }, reject: (e) => { clearTimeout(timer); reject(e); } });
        w.postMessage({ id, state: toEngineJSON(state), skill, seed: seed >>> 0 });
      });
      if (legal.includes(res.move)) return { ...res, engine: 'wasm' };
    } catch (e) {
      console.warn('AI worker:', e.message);
    }
  }
  return { ...fallbackBest(state, skill, seed), engine: 'js' };
}

// ------------------------------------------------------------ JS fallback
const DEPTH = { super_easy: 1, easy: 2, normal: 4, hard: 6, super_hard: 7, insane: 8 };
const BLUNDER = { super_easy: 0.6, easy: 0.25, normal: 0.06, hard: 0.02, super_hard: 0, insane: 0 };

function evaluate(s, me) {
  const d = s.board[storeOf(s, me)] - s.board[storeOf(s, 1 - me)];
  if (s.over) return s.winner === me ? 1000 + d : s.winner === 1 - me ? -1000 + d : d;
  return d + (s.rules.stores ? 0.25 : 0.05) * (sideSeeds(s, me) - sideSeeds(s, 1 - me)) + (s.turn === me ? 0.3 : -0.3);
}

function search(s, depth, alpha, beta, me) {
  if (depth <= 0 || s.over) return evaluate(s, me);
  const maxing = s.turn === me;
  let best = maxing ? -Infinity : Infinity;
  for (const m of legalMoves(s)) {
    const c = clone(s);
    applyMove(c, m);
    const v = search(c, depth - 1, alpha, beta, me);
    if (maxing) { if (v > best) best = v; if (v > alpha) alpha = v; } else { if (v < best) best = v; if (v < beta) beta = v; }
    if (alpha >= beta) break;
  }
  return best;
}

/** Synchronous JavaScript search (fallback and hints when the worker is busy). */
export function fallbackBest(state, skill = 'normal', seed = 1) {
  const legal = legalMoves(state);
  if (!legal.length) return { move: -1 };
  let r = (seed * 2654435761 + 1) >>> 0;
  const rnd = () => { r = (r * 1664525 + 1013904223) >>> 0; return r / 4294967296; };
  if (rnd() < (BLUNDER[skill] ?? 0.06)) return { move: legal[Math.floor(rnd() * legal.length)], random: true };
  const me = state.turn;
  let best = legal[0], bestV = -Infinity;
  for (const m of legal) {
    const c = clone(state);
    applyMove(c, m);
    const v = search(c, (DEPTH[skill] ?? 4) - 1, -Infinity, Infinity, me);
    if (v > bestV) { bestV = v; best = m; }
  }
  return { move: best, score: bestV };
}
