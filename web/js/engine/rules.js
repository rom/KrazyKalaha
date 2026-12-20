// Krazy Kalaha: the rules of every variant, in JavaScript.
//
// This is a line-by-line mirror of internal/mancala/rules.go. The browser uses
// it to play and animate moves (every move returns a list of events: pick,
// sow, relay, capture, special, extra, sweep, grandslam); the Go engine,
// compiled to WebAssembly, runs the computer players. rules.test.mjs replays
// the Go test vectors so both stay identical.
//
// Board layout for p pits per side (n = 2p+2 cells):
//   0..p-1 player 0's pits (left to right from player 0's view), p = store 0,
//   p+1..2p player 1's pits, 2p+1 = store 1. Sowing is counter-clockwise.

export const SOW_SINGLE = 'single';
export const SOW_RELAY = 'relay';
export const CAP_OPPOSITE = 'opposite';
export const CAP_OWARE = 'oware';
export const CAP_NONE = 'none';

export const SPECIAL = { none: 0, star: 1, bomb: 2, swirl: 3, double: 4 };
export const SPECIAL_NAMES = ['', 'star', 'bomb', 'swirl', 'double'];

const KALAH = { variant: 'kalah', pits: 6, seeds: 4, stores: true, extraTurn: true, sowing: SOW_SINGLE, capture: CAP_OPPOSITE, emptyCapture: false, skipOrigin: false, mustFeed: false, grandSlam: false, krazy: false, maxPlies: 400 };

/** The named rule sets (same as mancala.Variants() in Go). */
export const VARIANTS = {
  kalah: { ...KALAH },
  kalah_3: { ...KALAH, variant: 'kalah_3', seeds: 3 },
  kalah_6: { ...KALAH, variant: 'kalah_6', seeds: 6 },
  avalanche: { ...KALAH, variant: 'avalanche', sowing: SOW_RELAY, capture: CAP_NONE },
  congkak: { ...KALAH, variant: 'congkak', pits: 7, seeds: 7, sowing: SOW_RELAY },
  krazy: { ...KALAH, variant: 'krazy', krazy: true },
  oware: { variant: 'oware', pits: 6, seeds: 4, stores: false, extraTurn: false, sowing: SOW_SINGLE, capture: CAP_OWARE, emptyCapture: false, skipOrigin: true, mustFeed: true, grandSlam: true, krazy: false, maxPlies: 300 },
};
export const VARIANT_IDS = Object.keys(VARIANTS);

/** Rules for a variant id, optionally customised (custom games). */
export function makeRules(variant, custom = {}) {
  const base = VARIANTS[variant] || VARIANTS.kalah;
  const r = { ...base, ...custom };
  r.pits = Math.max(3, Math.min(9, r.pits | 0));
  r.seeds = Math.max(1, Math.min(10, r.seeds | 0));
  if (!(r.maxPlies > 0)) r.maxPlies = 400;
  return r;
}

/** Krazy pit layout, mirrored on both sides (same PRNG as Go). */
export function krazyLayout(p, seed) {
  const sp = new Array(2 * p + 2).fill(0);
  let rng = (Math.imul(seed >>> 0, 2654435761) + 12345) >>> 0;
  const next = (n) => {
    rng = (rng ^ (rng << 13)) >>> 0;
    rng = (rng ^ (rng >>> 17)) >>> 0;
    rng = (rng ^ (rng << 5)) >>> 0;
    return rng % n;
  };
  const kinds = [SPECIAL.star, SPECIAL.bomb, SPECIAL.swirl, SPECIAL.double];
  const used = new Set();
  for (let k = 0; k < kinds.length && k < p; k++) {
    let i = next(p);
    while (used.has(i)) i = (i + 1) % p;
    used.add(i);
    sp[i] = kinds[k];
    sp[p + 1 + i] = kinds[k];
  }
  return sp;
}

export function newGame(rules, seed = 1) {
  const p = rules.pits;
  const board = new Array(2 * p + 2).fill(0);
  for (let i = 0; i < p; i++) { board[i] = rules.seeds; board[p + 1 + i] = rules.seeds; }
  return { rules, board, turn: 0, specials: rules.krazy ? krazyLayout(p, seed) : null, plies: 0, over: false, winner: -1 };
}

export function clone(s) {
  return { ...s, board: s.board.slice(), specials: s.specials ? s.specials.slice() : null };
}

export const storeOf = (s, pl) => s.rules.pits + pl * (s.rules.pits + 1);
export const pitIndex = (s, pl, i) => pl * (s.rules.pits + 1) + i;
export const ownerOf = (s, idx) => (idx <= s.rules.pits ? 0 : 1);
export const isStore = (s, idx) => idx === s.rules.pits || idx === 2 * s.rules.pits + 1;
export const opposite = (s, idx) => 2 * s.rules.pits - idx;
/** Pit number (0..p-1, from the owner's left) of a board index. */
export const pitNumber = (s, idx) => (idx <= s.rules.pits ? idx : idx - s.rules.pits - 1);

export function sideSeeds(s, pl) {
  let n = 0;
  for (let i = 0; i < s.rules.pits; i++) n += s.board[pitIndex(s, pl, i)];
  return n;
}

export function total(s) { return s.board.reduce((a, b) => a + b, 0); }

/** Legal moves (pit numbers) of the player to move. */
export function legalMoves(s) {
  if (s.over) return [];
  const moves = [];
  for (let i = 0; i < s.rules.pits; i++) if (s.board[pitIndex(s, s.turn, i)] > 0) moves.push(i);
  if (s.rules.mustFeed && sideSeeds(s, 1 - s.turn) === 0) {
    return moves.filter((m) => {
      const c = clone(s);
      c.rules = { ...c.rules, mustFeed: false };
      sow(c, m, null);
      return sideSeeds(c, 1 - s.turn) > 0;
    });
  }
  return moves;
}

/** Play move m. Returns the events, or null if the move is illegal. */
export function applyMove(s, m) {
  if (!legalMoves(s).includes(m)) return null;
  const ev = [];
  const extra = sow(s, m, ev);
  s.plies++;
  finish(s, extra, ev);
  return ev;
}

function emit(ev, e) { if (ev) ev.push(e); }

function sow(s, m, ev) {
  const r = s.rules;
  const b = s.board;
  const n = b.length;
  const me = s.turn;
  const myStore = storeOf(s, me);
  const oppStore = storeOf(s, 1 - me);
  let idx = pitIndex(s, me, m);
  let hand = b[idx];
  b[idx] = 0;
  emit(ev, { k: 'pick', c: idx, n: hand });
  let swirled = false;
  for (let laps = 0; ; laps++) {
    const start = idx;
    while (hand > 0) {
      idx = (idx + 1) % n;
      if (idx === oppStore || (!r.stores && idx === myStore)) continue;
      if (r.skipOrigin && idx === start) continue;
      b[idx]++;
      hand--;
      emit(ev, { k: 'sow', c: idx });
    }
    if (isStore(s, idx)) return r.extraTurn;
    if (r.krazy && s.specials[idx]) {
      const kind = s.specials[idx];
      if (kind === SPECIAL.star) {
        emit(ev, { k: 'special', c: idx, i: kind });
        return true;
      }
      if (kind === SPECIAL.bomb) {
        const c = b[idx];
        b[idx] = 0;
        b[myStore] += c;
        emit(ev, { k: 'special', c: idx, i: kind });
        emit(ev, { k: 'capture', c: idx, to: myStore, n: c });
        return false;
      }
      if (kind === SPECIAL.swirl) {
        if (!swirled && b[idx] > 1) {
          swirled = true;
          emit(ev, { k: 'special', c: idx, i: kind });
          hand = b[idx];
          b[idx] = 0;
          emit(ev, { k: 'relay', c: idx, n: hand });
          continue;
        }
      } else if (kind === SPECIAL.double) {
        const bonus = Math.min(5, b[idx]);
        b[myStore] += bonus;
        emit(ev, { k: 'special', c: idx, i: kind, n: bonus });
      }
    }
    if (r.sowing === SOW_RELAY && b[idx] > 1 && laps < 200) {
      hand = b[idx];
      b[idx] = 0;
      emit(ev, { k: 'relay', c: idx, n: hand });
      continue;
    }
    break;
  }
  if (r.capture === CAP_OPPOSITE) {
    if (ownerOf(s, idx) === me && b[idx] === 1) {
      const op = opposite(s, idx);
      if (b[op] > 0 || r.emptyCapture) {
        const c = b[op] + 1;
        emit(ev, { k: 'capture', c: op, to: myStore, n: b[op] });
        emit(ev, { k: 'capture', c: idx, to: myStore, n: 1 });
        b[op] = 0;
        b[idx] = 0;
        b[myStore] += c;
      }
    }
  } else if (r.capture === CAP_OWARE) {
    if (ownerOf(s, idx) !== me) {
      const cells = [];
      let sum = 0;
      for (let j = idx; j >= pitIndex(s, 1 - me, 0) && ownerOf(s, j) !== me; j--) {
        if (isStore(s, j) || (b[j] !== 2 && b[j] !== 3)) break;
        cells.push(j);
        sum += b[j];
      }
      if (cells.length) {
        if (r.grandSlam && sum === sideSeeds(s, 1 - me)) {
          emit(ev, { k: 'grandslam', c: idx });
        } else {
          for (const j of cells) {
            emit(ev, { k: 'capture', c: j, to: myStore, n: b[j] });
            b[myStore] += b[j];
            b[j] = 0;
          }
        }
      }
    }
  }
  return false;
}

function finish(s, extra, ev) {
  const r = s.rules;
  if (r.capture === CAP_OWARE) {
    const half = Math.floor((2 * r.pits * r.seeds) / 2);
    if (s.board[storeOf(s, 0)] > half || s.board[storeOf(s, 1)] > half) { end(s, false, ev); return; }
    s.turn = 1 - s.turn;
    if (legalMoves(s).length === 0) { end(s, true, ev); return; }
    if (s.plies >= r.maxPlies) end(s, true, ev);
    return;
  }
  if (sideSeeds(s, 0) === 0 || sideSeeds(s, 1) === 0 || s.plies >= r.maxPlies) { end(s, true, ev); return; }
  if (extra) { emit(ev, { k: 'extra', c: storeOf(s, s.turn) }); return; }
  s.turn = 1 - s.turn;
}

function end(s, sweep, ev) {
  if (sweep) {
    for (let pl = 0; pl < 2; pl++) {
      const st = storeOf(s, pl);
      for (let i = 0; i < s.rules.pits; i++) {
        const j = pitIndex(s, pl, i);
        if (s.board[j] > 0) {
          emit(ev, { k: 'sweep', c: j, to: st, n: s.board[j] });
          s.board[st] += s.board[j];
          s.board[j] = 0;
        }
      }
    }
  }
  s.over = true;
  const a = s.board[storeOf(s, 0)], b = s.board[storeOf(s, 1)];
  s.winner = a > b ? 0 : b > a ? 1 : -1;
}

/**
 * After a power changed the board outside a move (steal), end the game if
 * the position is final. Returns the events (sweeps).
 */
export function settle(s) {
  const ev = [];
  if (s.over) return ev;
  const r = s.rules;
  if (r.capture === CAP_OWARE) {
    const half = Math.floor((2 * r.pits * r.seeds) / 2);
    if (s.board[storeOf(s, 0)] > half || s.board[storeOf(s, 1)] > half) end(s, false, ev);
    else if (legalMoves(s).length === 0) end(s, true, ev);
  } else if (sideSeeds(s, 0) === 0 || sideSeeds(s, 1) === 0) end(s, true, ev);
  return ev;
}

/** Where the last seed of move m would land (for the landing preview). */
export function landing(s, m) {
  const c = clone(s);
  const ev = applyMove(c, m);
  if (!ev) return null;
  let last = null;
  for (const e of ev) if (e.k === 'sow') last = e.c;
  const captured = ev.filter((e) => e.k === 'capture').reduce((a, e) => a + (e.n || 0), 0);
  return { cell: last, extra: ev.some((e) => e.k === 'extra'), captured, events: ev, after: c };
}

/** Game state in the JSON shape of mancala.State (for the WASM engine). */
export function toEngineJSON(s) {
  return JSON.stringify({ rules: s.rules, board: s.board, turn: s.turn, specials: s.specials || undefined, plies: s.plies, over: s.over, winner: s.winner });
}
