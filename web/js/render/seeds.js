// The seeds on the board: a renderer-independent model shared by the 2D and
// 3D boards. Every seed is an object with a stable id and colour that sits in
// a cell (pit or store) at a slot, or flies along an arc. The model replays
// the events of a move (pick, sow, relay, capture, sweep, special) with
// timing, and the renderers draw seed.pos() every frame.
//
// Board units: the board is W = pits + 2.6 wide and H = 2.2 deep; player 0's
// row is at the bottom (y = 1.6) and its store on the right.

import { SPECIAL } from '../engine/rules.js';

export function boardLayout(pits) {
  const W = pits + 2.6, H = 2.2;
  const cells = [];
  for (let c = 0; c < 2 * pits + 2; c++) {
    if (c === pits) cells.push({ kind: 'store', owner: 0, x: W - 0.68, y: 1.1, rx: 0.48, ry: 0.92 });
    else if (c === 2 * pits + 1) cells.push({ kind: 'store', owner: 1, x: 0.68, y: 1.1, rx: 0.48, ry: 0.92 });
    else if (c < pits) cells.push({ kind: 'pit', owner: 0, i: c, x: 1.3 + c + 0.5, y: 1.62, r: 0.41 });
    else {
      const i = c - pits - 1;
      cells.push({ kind: 'pit', owner: 1, i, x: 1.3 + (pits - 1 - i) + 0.5, y: 0.58, r: 0.41 });
    }
  }
  return { W, H, pits, cells };
}

function jit(id, k) { const s = Math.sin(id * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); }

/** Resting position of the k-th seed (of n) in a cell. */
export function slotPos(cell, k, n, id) {
  const ga = 2.39996;
  if (cell.kind === 'store') {
    // scatter through the long oval, then pile up
    const per = 26;
    const layer = Math.floor(k / per);
    const q = k % per;
    const a = q * ga + layer * 0.7 + jit(id, 1) * 0.3;
    const rr = Math.sqrt((q + 0.5) / per);
    return { x: cell.x + Math.cos(a) * rr * cell.rx * 0.72, y: cell.y + Math.sin(a) * rr * cell.ry * 0.82, z: 0.06 + layer * 0.12 + jit(id, 2) * 0.02 };
  }
  const per = 9;
  const layer = Math.floor(k / per);
  const q = k % per;
  const a = q * ga + layer * 1.1 + jit(id, 3) * 0.5;
  const rr = q === 0 && n === 1 ? 0 : (0.08 + 0.2 * Math.sqrt(q / per)) * (layer ? 0.8 : 1);
  return { x: cell.x + Math.cos(a) * rr + (jit(id, 4) - 0.5) * 0.04, y: cell.y + Math.sin(a) * rr + (jit(id, 5) - 0.5) * 0.04, z: 0.06 + layer * 0.11 };
}

const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

export function createSeedModel(pits) {
  const lay = boardLayout(pits);
  let seeds = [];
  let byCell = lay.cells.map(() => []);
  let hand = [];
  let nextId = 1;
  const now = () => performance.now();

  function seedAt(s, t = now()) {
    const f = s.flight;
    if (!f) return { x: s.x, y: s.y, z: s.z };
    const u = Math.min(1, Math.max(0, (t - f.t0) / f.dur));
    if (u >= 1) {
      s.flight = null;
      s.x = f.to.x; s.y = f.to.y; s.z = f.to.z;
      if (f.onLand) f.onLand();
      return { x: s.x, y: s.y, z: s.z };
    }
    const e = ease(u);
    return {
      x: f.from.x + (f.to.x - f.from.x) * e,
      y: f.from.y + (f.to.y - f.from.y) * e,
      z: f.from.z + (f.to.z - f.from.z) * e + Math.sin(Math.PI * u) * f.arc,
    };
  }

  function fly(s, to, dur, arc, onLand) {
    const from = seedAt(s);
    s.flight = { from, to, t0: now(), dur: Math.max(1, dur), arc, onLand };
  }

  function relayout(cell, dur = 160) {
    const list = byCell[cell];
    list.forEach((s, k) => {
      const p = slotPos(lay.cells[cell], k, list.length, s.id);
      if (s.flight) { s.flight.to = p; return; }
      if (Math.abs(p.x - s.x) + Math.abs(p.y - s.y) > 0.001) fly(s, p, dur, 0.04);
    });
  }

  function newSeed() {
    const s = { id: nextId++, x: 0, y: 0, z: 0, flight: null, born: now() };
    seeds.push(s);
    return s;
  }

  const model = {
    layout: lay,
    get seeds() { return seeds; },
    get hand() { return hand; },
    pos: seedAt,
    count(cell) { return byCell[cell].length; },
    /** Put the board's counts down at once (new game, view switch, undo). */
    setCounts(board) {
      // keep seed identities where possible
      const pool = [...hand];
      hand = [];
      board.forEach((n, c) => {
        const list = byCell[c];
        while (list.length > n) pool.push(list.pop());
      });
      board.forEach((n, c) => {
        const list = byCell[c];
        while (list.length < n) list.push(pool.pop() || newSeed());
      });
      for (const s of pool) seeds = seeds.filter((x) => x !== s);
      byCell.forEach((list, c) => list.forEach((s, k) => {
        const p = slotPos(lay.cells[c], k, list.length, s.id);
        s.flight = null;
        s.x = p.x; s.y = p.y; s.z = p.z;
      }));
    },
    /** Position above a cell where the "hand" of seeds hovers. */
    handAt(cell) {
      const c = lay.cells[cell];
      return { x: c.x, y: c.y - 0.1, z: 0.75 };
    },
    /**
     * Replay a move's events. hooks: {onPick(cell,n), onSow(cell,i,n), onCapture(cell,to,n), onSpecial(cell,kind,n),
     * onExtra(cell), onGrandSlam(cell), onSweep(cell,to,n)}; speed: 1 = normal (higher = slower).
     */
    async play(events, hooks = {}, speed = 1) {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms * speed));
      const sowMs = Math.max(70, Math.min(170, 2200 / Math.max(8, events.length)));
      let sown = 0;
      for (const e of events) {
        if (e.k === 'pick' || e.k === 'relay') {
          const list = byCell[e.c];
          hand = list.splice(0);
          const h = model.handAt(e.c);
          hand.forEach((s, i) => fly(s, { x: h.x + (jit(s.id, 6) - 0.5) * 0.3, y: h.y + (jit(s.id, 7) - 0.5) * 0.2, z: h.z + i * 0.015 }, 230 * speed, 0.15));
          hooks.onPick && hooks.onPick(e.c, hand.length, e.k === 'relay');
          await wait(e.k === 'relay' ? 300 : 260);
        } else if (e.k === 'sow') {
          const s = hand.shift() || newSeed();
          const list = byCell[e.c];
          list.push(s);
          const p = slotPos(lay.cells[e.c], list.length - 1, list.length, s.id);
          const i = sown++;
          fly(s, p, 230 * speed, 0.45, () => hooks.onSow && hooks.onSow(e.c, i));
          // the rest of the hand follows along
          const h = model.handAt(e.c);
          hand.forEach((o) => { if (!o.flight || o.flight.arc < 0.3) fly(o, { x: h.x + (jit(o.id, 6) - 0.5) * 0.3, y: h.y + (jit(o.id, 7) - 0.5) * 0.2, z: h.z }, 180 * speed, 0.05); });
          await wait(sowMs);
        } else if (e.k === 'capture' || e.k === 'sweep') {
          const list = byCell[e.c].splice(0);
          const to = byCell[e.to];
          list.forEach((s, i) => {
            to.push(s);
            const p = slotPos(lay.cells[e.to], to.length - 1, to.length, s.id);
            setTimeout(() => fly(s, p, 420 * speed, 0.7), i * 35 * speed);
          });
          if (e.k === 'capture') hooks.onCapture && hooks.onCapture(e.c, e.to, list.length);
          else hooks.onSweep && hooks.onSweep(e.c, e.to, list.length);
          await wait(e.k === 'capture' ? 380 : 220);
        } else if (e.k === 'special') {
          hooks.onSpecial && hooks.onSpecial(e.c, e.i, e.n || 0);
          if (e.i === SPECIAL.double && e.n > 0) {
            // bonus seeds appear in the mover's store
            const st = model.bonusStore != null ? model.bonusStore : pits;
            for (let i = 0; i < e.n; i++) {
              const s = newSeed();
              const c = lay.cells[e.c];
              s.x = c.x; s.y = c.y; s.z = 1.2;
              byCell[st].push(s);
              const p = slotPos(lay.cells[st], byCell[st].length - 1, byCell[st].length, s.id);
              setTimeout(() => fly(s, p, 500 * speed, 0.6), i * 80 * speed);
            }
          }
          await wait(e.i === SPECIAL.swirl ? 350 : 520);
        } else if (e.k === 'extra') {
          hooks.onExtra && hooks.onExtra(e.c);
          await wait(150);
        } else if (e.k === 'grandslam') {
          hooks.onGrandSlam && hooks.onGrandSlam(e.c);
          await wait(500);
        }
      }
      await wait(260);
    },
    /** Settle: make sure the seeds match the board exactly. */
    reconcile(board) {
      let ok = hand.length === 0;
      board.forEach((n, c) => { if (byCell[c].length !== n) ok = false; });
      if (!ok) model.setCounts(board);
      else byCell.forEach((_, c) => relayout(c));
    },
    /** Lift and drop a few seeds of a cell (hint / hover nudge). */
    wiggle(cell) {
      byCell[cell].slice(0, 6).forEach((s, i) => {
        const p = { x: s.x, y: s.y, z: s.z };
        setTimeout(() => fly(s, p, 260, 0.15), i * 30);
      });
    },
    /** Store that receives bonus seeds (the mover's), set before play(). */
    bonusStore: null,
  };
  return model;
}
