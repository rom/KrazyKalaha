// Krazy Kalaha: synthesised sound effects.
//
// sfx(name, opts) plays one effect through the sfx bus. Nothing is loaded
// from files: the seed sounds are modal "clacks" (damped resonances of a
// small stone or seed hitting wood) rendered once per AudioContext into short
// buffers, chimes and fanfares reuse the music instruments, and the dense
// effects (seeds pouring, crowd cheer and boo, crackle) are rendered once by
// the small DSP routines below.
//
// opts: { i?: seed index in a sowing run, n?: seed count, pitch?: rate
//         multiplier, pan?: -1..1, volume?: 0..1, points?: number,
//         final?: boolean (countdown) }
//
// Seed sounds ('sow', 'store', 'pick') are cheap: one buffer source each, so
// 'sow' can be called once per seed in rapid succession.

import { ctxOrNull, buses, voice, noiseBuffer, duckMusic, onUnlock, isOffline } from './engine.js';
import { INSTRUMENTS as I, DRUMS, tone, hiss, metal, knock } from './music.js';

const MAX_ACTIVE = 28; // simultaneous effects
const IMPORTANT = new Set(['win', 'lose', 'draw_game', 'levelup', 'bossAppear', 'capture', 'extra', 'sweep']);
const MIN_GAP = { move: 0.035, click: 0.03, select: 0.03, sow: 0.012, store: 0.02, tick: 0.05, pick: 0.04 };

const state = { active: 0, last: new Map(), buffers: null, bufCtx: null };

/** Fake track context for the shared percussion voices. */
const KIT = {
  tune: { conga: 215, bell: 560, djembe: 320 },
  stepDur: 0.09,
  chordNow: { root: 0, pcs: [0, 4, 7] },
  def: { tonicChord: { root: 0, pcs: [0, 4, 7] } },
};

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const rnd = (a, b) => a + Math.random() * (b - a);
const num = (x, def) => (Number.isFinite(Number(x)) ? Number(x) : def);

// ---------------------------------------------------------------------------
// Building blocks
// ---------------------------------------------------------------------------

/** Bell / chime: fundamental plus inharmonic partials. */
function chime(d, t, midi, vel, tau = 0.5) {
  const f = mtof(midi);
  tone(d, t, f, f, tau, vel * 0.3, 'sine', 0.01);
  tone(d, t, f * 2.76, f * 2.76, tau * 0.35, vel * 0.1, 'sine', 0.01);
  tone(d, t, f * 5.4, f * 5.4, tau * 0.15, vel * 0.04, 'sine', 0.01);
}

function blip(d, t, f0, f1, vel, tau = 0.05, type = 'triangle') {
  tone(d, t, f0, f1, tau, vel, type, Math.min(0.06, tau));
}

/** Band-passed noise whose centre sweeps through the given points. */
function sweep(d, t, dur, freqs, vel, q = 1.5) {
  const v = voice(d);
  const s = v.ctx.createBufferSource();
  s.buffer = noiseBuffer();
  const bp = v.node(v.ctx.createBiquadFilter());
  bp.type = 'bandpass';
  bp.Q.value = q;
  bp.frequency.setValueAtTime(freqs[0], t);
  freqs.slice(1).forEach((f, i) => {
    bp.frequency.exponentialRampToValueAtTime(f, t + dur * (i + 1) / (freqs.length - 1));
  });
  s.connect(bp).connect(v.out);
  const g = v.out.gain;
  g.setValueAtTime(0, t);
  g.linearRampToValueAtTime(vel, t + dur * 0.45);
  g.linearRampToValueAtTime(0, t + dur);
  v.src(s, t, t + dur + 0.02, Math.random());
  v.done();
}

/** Pitch glide on a soft oscillator (power-ups, undo, swirl). */
function glide(d, t, dur, f0, f1, vel, type = 'triangle', lfo = 0) {
  const v = voice(d);
  const o = v.ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const lp = v.node(v.ctx.createBiquadFilter());
  lp.type = 'lowpass';
  lp.frequency.value = 3500;
  o.connect(lp).connect(v.out);
  if (lfo) {
    const l = v.ctx.createOscillator();
    l.frequency.value = lfo;
    const a = v.node(v.ctx.createGain());
    a.gain.value = 60;
    l.connect(a).connect(o.detune);
    v.src(l, t, t + dur + 0.1);
  }
  const g = v.out.gain;
  g.setValueAtTime(0, t);
  g.linearRampToValueAtTime(vel, t + Math.min(0.04, dur * 0.3));
  g.setValueAtTime(vel, t + dur * 0.7);
  g.linearRampToValueAtTime(0, t + dur);
  v.src(o, t, t + dur + 0.05);
  v.done();
}

/** Brass chord stab (top note first). */
function horns(d, t, notes, vel, dur) {
  notes.forEach((m, i) => (m >= 65 ? I.trumpet : I.trombone)(d, t + i * 0.004, m, vel * (i ? 0.75 : 1), dur));
}

/** Snare roll (crescendo). */
function roll(d, t, dur, rate, vel) {
  const n = Math.floor(dur * rate);
  for (let i = 0; i < n; i++) DRUMS.snare(d, t + i / rate, 'x', vel * (0.35 + 0.65 * i / n), KIT);
}

function playBuffer(d, t, buf, vel, rate = 1) {
  const v = voice(d, vel);
  const s = v.ctx.createBufferSource();
  s.buffer = buf;
  s.playbackRate.value = rate;
  s.connect(v.out);
  v.src(s, t, t + buf.duration / rate + 0.02);
  v.done();
}

const choose = (arr) => arr[Math.floor(Math.random() * arr.length)];

// ---------------------------------------------------------------------------
// Pre-rendered buffers (computed once per AudioContext)
// ---------------------------------------------------------------------------

/** RBJ band-pass biquad as a per-sample closure. */
function bandpass(freq, q, rate) {
  const w = 2 * Math.PI * freq / rate;
  const alpha = Math.sin(w) / (2 * q);
  const a0 = 1 + alpha;
  const b0 = alpha / a0;
  const a1 = -2 * Math.cos(w) / a0;
  const a2 = (1 - alpha) / a0;
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  return (x) => {
    const y = b0 * x - b0 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    return y;
  };
}

function makeBuffer(ctx, seconds, fill, peakTo = 0.9) {
  const rate = ctx.sampleRate;
  const buf = ctx.createBuffer(2, Math.floor(rate * seconds), rate);
  const L = buf.getChannelData(0);
  const R = buf.getChannelData(1);
  fill(L, R, rate);
  let peak = 0;
  for (let i = 0; i < L.length; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  if (peak > 0) {
    const k = peakTo / peak;
    for (let i = 0; i < L.length; i++) {
      L[i] *= k;
      R[i] *= k;
    }
  }
  // tiny fades so nothing clicks at the ends
  const f = Math.min(64, L.length >> 2);
  for (let i = 0; i < f; i++) {
    const g = i / f;
    L[i] *= g; R[i] *= g;
    L[L.length - 1 - i] *= g; R[R.length - 1 - i] *= g;
  }
  return buf;
}

/**
 * A hard little object hitting something: a few damped resonant modes (ratios
 * of a thick bar / pebble), a short noise transient and an optional low body
 * thump of the wooden board. Added into a stereo buffer.
 */
function addHit(L, R, rate, at, o) {
  const start = Math.floor(at * rate);
  const n = Math.min(L.length - start, Math.floor(o.decay * 8 * rate));
  const pan = o.pan === undefined ? 0.5 : o.pan;
  const gl = o.amp * Math.cos(pan * Math.PI / 2);
  const gr = o.amp * Math.sin(pan * Math.PI / 2);
  const modes = o.modes;
  const tr = Math.floor(0.0015 * rate);
  let lp = 0;
  for (let i = 0; i < n; i++) {
    const ph = 2 * Math.PI * i / rate;
    let s = 0;
    for (let k = 0; k < modes.length; k++) {
      const [ratio, a, dk] = modes[k];
      s += a * Math.exp(-i / (o.decay * dk * rate)) * Math.sin(ph * o.f * ratio);
    }
    if (i < tr) { // contact transient, softened by a one-pole low-pass
      lp += 0.5 * ((Math.random() * 2 - 1) - lp);
      s += lp * (1 - i / tr) * (o.click || 0.6);
    }
    if (o.body) s += o.body * Math.exp(-i / (0.018 * rate)) * Math.sin(ph * o.bodyF);
    L[start + i] += s * gl;
    R[start + i] += s * gr;
  }
}

// Modes: [frequency ratio, amplitude, decay multiplier]
const PEBBLE = [[1, 1, 1], [2.32, 0.5, 0.6], [4.1, 0.22, 0.35], [6.3, 0.1, 0.2]];
const WOOD = [[1, 1, 1], [2.76, 0.35, 0.5], [5.4, 0.12, 0.3]];

/** One seed landing in a pit: glassy pebble on wood. */
function clackBuffer(ctx, f) {
  return makeBuffer(ctx, 0.16, (L, R, rate) => {
    addHit(L, R, rate, 0.002, {
      f, modes: PEBBLE, decay: 0.018, amp: 1, click: 0.8, body: 0.35, bodyF: rnd(240, 300), pan: 0.5,
    });
    // a tiny bounce
    addHit(L, R, rate, rnd(0.035, 0.05), {
      f: f * rnd(1.01, 1.05), modes: PEBBLE, decay: 0.01, amp: 0.22, click: 0.4, pan: 0.5,
    });
  }, 0.85);
}

/** A seed dropping into the big store: deeper, roomier, with a little rattle. */
function storeBuffer(ctx) {
  return makeBuffer(ctx, 0.5, (L, R, rate) => {
    addHit(L, R, rate, 0.002, {
      f: rnd(1300, 1500), modes: PEBBLE, decay: 0.022, amp: 0.8, click: 0.7, body: 0.9, bodyF: 150, pan: 0.5,
    });
    addHit(L, R, rate, 0.004, { f: 420, modes: WOOD, decay: 0.06, amp: 0.45, click: 0, pan: 0.5 });
    for (let k = 0; k < 4; k++) {
      addHit(L, R, rate, 0.05 + k * rnd(0.03, 0.05), {
        f: rnd(1800, 3200), modes: PEBBLE, decay: 0.008, amp: 0.25 / (k + 1), click: 0.4, pan: rnd(0.3, 0.7),
      });
    }
  }, 0.85);
}

/** Seeds pouring / rattling (captures, end-of-game sweep). */
function rattleBuffer(ctx, seconds, count) {
  return makeBuffer(ctx, seconds, (L, R, rate) => {
    for (let k = 0; k < count; k++) {
      const x = Math.pow(Math.random(), 0.8);
      const at = x * (seconds - 0.12);
      addHit(L, R, rate, at, {
        f: rnd(1600, 4200), modes: PEBBLE, decay: rnd(0.005, 0.014), amp: rnd(0.2, 0.7) * (1 - 0.5 * x),
        click: 0.5, pan: rnd(0.15, 0.85),
      });
    }
    for (let k = 0; k < count / 6; k++) {
      addHit(L, R, rate, rnd(0, seconds - 0.15), {
        f: rnd(500, 800), modes: WOOD, decay: 0.03, amp: rnd(0.2, 0.4), click: 0, body: 0.3, bodyF: 160,
        pan: rnd(0.3, 0.7),
      });
    }
  }, 0.85);
}

/** A handful of seeds scooped up: a short dense cluster. */
function handfulBuffer(ctx) {
  return makeBuffer(ctx, 0.3, (L, R, rate) => {
    for (let k = 0; k < 12; k++) {
      addHit(L, R, rate, rnd(0, 0.16), {
        f: rnd(2000, 4200), modes: PEBBLE, decay: rnd(0.004, 0.01), amp: rnd(0.3, 0.8), click: 0.4, pan: rnd(0.3, 0.7),
      });
    }
  }, 0.8);
}

/** Crowd voices through vowel formants: 'yeah' (cheer) or 'ooh' (boo). */
function crowdBuffer(ctx, kind) {
  const boo = kind === 'boo';
  return makeBuffer(ctx, boo ? 2.2 : 2.8, (L, R, rate) => {
    for (let v = 0; v < 22; v++) {
      const start = rnd(0, 0.45);
      const dur = rnd(0.9, boo ? 1.7 : 2.2);
      const f0 = boo ? rnd(95, 170) : rnd(150, 360);
      const f1 = bandpass(boo ? rnd(300, 380) : rnd(550, 800), 6, rate);
      const f2 = bandpass(boo ? rnd(700, 900) : rnd(1000, 1800), 8, rate);
      const pan = rnd(0.1, 0.9);
      const amp = rnd(0.3, 0.7);
      const i0 = Math.floor(start * rate);
      const n = Math.min(L.length - i0, Math.floor(dur * rate));
      let ph = 0;
      for (let i = 0; i < n; i++) {
        const x = i / n;
        const contour = boo ? (1 - 0.18 * x) : (1 + 0.25 * Math.sin(Math.PI * Math.min(1, x * 1.6)));
        const f = f0 * contour * (1 + 0.01 * Math.sin(i / rate * 30));
        ph += f / rate;
        const saw = (ph % 1) * 2 - 1;
        const src = saw * 0.7 + (Math.random() * 2 - 1) * 0.5;
        const env = Math.min(1, x * (boo ? 4 : 8)) * Math.pow(1 - x, 1.5);
        const s = (f1(src) + 0.6 * f2(src)) * env * amp;
        L[i0 + i] += s * (1 - pan);
        R[i0 + i] += s * pan;
      }
    }
    if (boo) return;
    // applause
    for (let k = 0; k < 70; k++) {
      const at = rnd(0.15, 2.4);
      const i0 = Math.floor(at * rate);
      const bp = bandpass(rnd(900, 1800), 1.2, rate);
      const pan = rnd(0.1, 0.9);
      const amp = rnd(0.4, 0.9) * (1 - at / 3);
      for (let i = 0; i < 0.03 * rate && i0 + i < L.length; i++) {
        const s = bp(Math.random() * 2 - 1) * Math.exp(-i / (0.006 * rate)) * amp;
        L[i0 + i] += s * (1 - pan);
        R[i0 + i] += s * pan;
      }
    }
    // a whistle
    let ph = 0;
    const w0 = Math.floor(0.5 * rate);
    for (let i = 0; i < 0.7 * rate && w0 + i < L.length; i++) {
      const x = i / (0.7 * rate);
      ph += (1900 + 900 * Math.sin(Math.PI * x)) / rate;
      const s = Math.sin(2 * Math.PI * ph) * 0.12 * Math.sin(Math.PI * x);
      L[w0 + i] += s * 0.4;
      R[w0 + i] += s;
    }
  });
}

function crackleBuffer(ctx) {
  return makeBuffer(ctx, 1.6, (L, R, rate) => {
    for (let k = 0; k < 160; k++) {
      const at = Math.pow(Math.random(), 1.6) * 1.45;
      addHit(L, R, rate, at, {
        f: rnd(2500, 7000), modes: [[1, 1, 1], [1.57, 0.45, 1]], decay: rnd(0.0015, 0.004),
        amp: rnd(0.2, 1) * (1 - at / 1.6), click: 0.8, pan: rnd(0.05, 0.95),
      });
    }
  });
}

function buffers(ctx) {
  if (state.bufCtx !== ctx) {
    state.bufCtx = ctx;
    state.buffers = {
      clacks: [1750, 1950, 2150, 2350, 2550, 2800].map((f) => clackBuffer(ctx, f)),
      store: [storeBuffer(ctx), storeBuffer(ctx)],
      handful: [handfulBuffer(ctx), handfulBuffer(ctx)],
      rattle: rattleBuffer(ctx, 0.75, 45),
      pour: rattleBuffer(ctx, 1.6, 140),
      cheer: crowdBuffer(ctx, 'cheer'),
      boo: crowdBuffer(ctx, 'boo'),
      crackle: crackleBuffer(ctx),
    };
  }
  return state.buffers;
}

// ---------------------------------------------------------------------------
// The effects. Each gets (dest, time, opts, ctx) and returns its length in
// seconds; VERB gives the bigger ones more reverb.
// ---------------------------------------------------------------------------

const VERB = {
  win: 0.35, levelup: 0.35, bossAppear: 0.45, capture: 0.2, special_star: 0.4, fireworks: 0.4, cheer: 0.25,
  lose: 0.3, draw_game: 0.3, score: 0.2, extra: 0.3, power: 0.3, bomb: 0.25, swirl: 0.3, sweep: 0.2,
  boo: 0.25, store: 0.14, xp: 0.25, stamina: 0.25, hint: 0.3, turn: 0.25,
};

// Major pentatonic steps for the gentle rise of a sowing run.
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];

const SFX = {
  /** Scooping the seeds out of a pit. */
  pick(d, t, o, ctx) {
    const n = Math.max(1, num(o.n, 4));
    sweep(d, t, 0.16, [500, 1400, 700], 0.22, 1.1); // hand through the seeds
    playBuffer(d, t + 0.01, choose(buffers(ctx).handful), 0.35 + Math.min(0.35, n * 0.03), rnd(0.92, 1.08));
    knock(d, t, 380, 0.12, 0.03); // knuckles on the wooden rim
    return 0.45;
  },
  /** One seed dropping into a pit (called once per seed while sowing). */
  sow(d, t, o, ctx) {
    const i = Math.max(0, Math.floor(num(o.i, 0)));
    const rise = Math.pow(2, PENTA[i % PENTA.length] / 12 * 0.35); // subtle, never shrill
    const rate = num(o.pitch, 1) * rise * rnd(0.95, 1.05);
    playBuffer(d, t, choose(buffers(ctx).clacks), rnd(0.42, 0.55), rate);
    return 0.2;
  },
  /** A seed landing in the big store. */
  store(d, t, o, ctx) {
    playBuffer(d, t, choose(buffers(ctx).store), 0.7, num(o.pitch, 1) * rnd(0.96, 1.04));
    return 0.55;
  },
  /** Capturing seeds: a satisfying scoop and a rattle into the store. */
  capture(d, t, o, ctx) {
    const n = Math.max(1, num(o.n, 6));
    sweep(d, t, 0.25, [400, 1800, 900], 0.3, 1.2);
    playBuffer(d, t + 0.05, buffers(ctx).rattle, 0.35 + Math.min(0.25, n * 0.02), rnd(0.95, 1.05));
    tone(d, t + 0.05, 140, 70, 0.1, 0.35, 'sine', 0.05);
    [67, 71, 74, 79].forEach((m, i) => I.marimba(d, t + 0.08 + i * 0.07, m, 0.55 + i * 0.06));
    chime(d, t + 0.36, 86, 0.45, 0.5);
    return 1.1;
  },
  /** Last seed in your own store: play again. */
  extra(d, t) {
    [72, 76, 79, 84].forEach((m, i) => I.kalimba(d, t + i * 0.075, m, 0.8));
    I.glock(d, t + 0.3, 91, 0.7);
    sweep(d, t + 0.05, 0.35, [3000, 9000], 0.06, 2);
    return 1.4;
  },
  /** Krazy star pit: a magical sparkle run. */
  special_star(d, t) {
    const run = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93];
    run.forEach((m, i) => I.glock(d, t + i * 0.04, m, 0.5 + i * 0.04));
    [84, 88, 91, 96].forEach((m, i) => chime(d, t + 0.42 + i * 0.03, m, 0.35, 0.9));
    sweep(d, t, 0.8, [2500, 10000], 0.08, 3);
    glide(d, t, 0.45, 600, 2400, 0.04, 'sine');
    return 2;
  },
  /** Krazy bomb pit: fuse, then a soft but weighty boom and debris. */
  bomb(d, t, o, ctx) {
    duckMusic(0.5, 0.6, 0.8);
    hiss(d, t, 'bandpass', 5200, 2.5, 0.2, 0.12, 0.05); // fuse
    const b = t + 0.22;
    tone(d, b, 95, 32, 0.42, 0.65, 'sine', 0.25);
    tone(d, b, 180, 60, 0.12, 0.4, 'triangle', 0.08);
    hiss(d, b, 'lowpass', 900, 0.7, 0.3, 0.5, 0.004);
    hiss(d, b, 'bandpass', 2500, 0.8, 0.05, 0.3);
    playBuffer(d, b + 0.08, buffers(ctx).rattle, 0.35, 0.8);
    return 2.6;
  },
  /** Krazy whirlpool pit: seeds swirling round. */
  swirl(d, t) {
    const v = voice(d);
    const s = v.ctx.createBufferSource();
    s.buffer = noiseBuffer();
    const bp = v.node(v.ctx.createBiquadFilter());
    bp.type = 'bandpass';
    bp.Q.value = 5;
    bp.frequency.setValueAtTime(400, t);
    bp.frequency.exponentialRampToValueAtTime(2600, t + 0.45);
    bp.frequency.exponentialRampToValueAtTime(500, t + 0.95);
    const l = v.ctx.createOscillator();
    l.frequency.value = 9;
    const la = v.node(v.ctx.createGain());
    la.gain.value = 500;
    l.connect(la).connect(bp.detune);
    s.connect(bp).connect(v.out);
    const g = v.out.gain;
    g.setValueAtTime(0, t);
    g.linearRampToValueAtTime(1.3, t + 0.3);
    g.linearRampToValueAtTime(0, t + 1);
    v.src(s, t, t + 1.02, Math.random());
    v.src(l, t, t + 1.02);
    v.done();
    glide(d, t, 0.5, 330, 990, 0.11, 'sine', 8);
    glide(d, t + 0.45, 0.5, 990, 440, 0.09, 'sine', 8);
    return 1.3;
  },
  /** Krazy double pit: "times two!". */
  double(d, t) {
    blip(d, t, mtof(76), mtof(76), 0.45, 0.08, 'triangle');
    blip(d, t + 0.09, mtof(83), mtof(83), 0.45, 0.08, 'triangle');
    I.glock(d, t + 0.09, 88, 0.6);
    I.glock(d, t + 0.18, 95, 0.6);
    metal(d, t + 0.18, 2400, 0.05, 0.08, 1.33);
    return 0.9;
  },
  /** Seeds stolen from you: a sneaky tiptoe and a swipe. */
  steal(d, t) {
    [69, 68, 67, 63].forEach((m, i) => I.marimba(d, t + i * 0.1, m, 0.7));
    sweep(d, t + 0.4, 0.22, [2500, 600], 0.3, 1.4);
    return 0.9;
  },
  undo(d, t) {
    sweep(d, t, 0.2, [2200, 500], 0.4, 1.3);
    blip(d, t + 0.02, 990, 740, 0.35, 0.06);
    blip(d, t + 0.12, 740, 494, 0.32, 0.07);
    return 0.5;
  },
  hint(d, t) {
    I.kalimba(d, t, 84, 0.8);
    I.kalimba(d, t + 0.12, 91, 0.75);
    return 1;
  },
  /** Power move / boost charging. */
  power(d, t) {
    glide(d, t, 0.55, 180, 720, 0.09, 'sawtooth');
    glide(d, t, 0.55, 270, 1080, 0.05, 'sawtooth');
    sweep(d, t, 0.55, [300, 6000], 0.12, 1.2);
    [60, 67, 72, 76].forEach((m) => I.synthlead(d, t + 0.55, m, 0.8, 0.4));
    tone(d, t + 0.55, 120, 50, 0.12, 0.5, 'sine', 0.06);
    return 1.4;
  },
  select(d, t) {
    blip(d, t, 880, 1320, 0.28, 0.06);
    knock(d, t, 1600, 0.12, 0.012);
    return 0.3;
  },
  /** Cursor moved to another pit. */
  move(d, t) {
    knock(d, t, 1350, 0.22, 0.018);
    return 0.12;
  },
  invalid(d, t) {
    knock(d, t, 300, 0.4, 0.05);
    blip(d, t, 330, 300, 0.22, 0.07, 'triangle');
    blip(d, t + 0.12, 262, 240, 0.22, 0.09, 'triangle');
    return 0.45;
  },
  /** Your turn. */
  turn(d, t) {
    I.marimba(d, t, 67, 0.7);
    I.marimba(d, t + 0.11, 74, 0.75);
    I.kalimba(d, t + 0.11, 79, 0.4);
    return 0.9;
  },
  win(d, t, o, ctx) {
    duckMusic(0.6, 1.6, 1);
    [72, 76, 79].forEach((m, i) => horns(d, t + i * 0.12, [m, m - 12], 0.85, 0.11));
    horns(d, t + 0.36, [84, 79, 76, 72, 60], 1, 1.1);
    roll(d, t, 0.34, 26, 0.7);
    DRUMS.crash(d, t + 0.36, 'x', 1);
    [84, 88, 91, 96].forEach((m, i) => I.glock(d, t + 0.42 + i * 0.06, m, 0.6));
    playBuffer(d, t + 0.3, buffers(ctx).cheer, 0.25);
    return 3.2;
  },
  lose(d, t) {
    duckMusic(0.6, 2, 1);
    [58, 57, 56].forEach((m, i) => I.trombone(d, t + i * 0.36, m, 1, 0.3));
    I.trombone(d, t + 1.08, 55, 1, 1.1);
    return 2.6;
  },
  /** A tie: an unresolved, shrugging two-chord figure. */
  draw_game(d, t) {
    duckMusic(0.5, 1.2, 1);
    [[64, 67, 72], [62, 65, 71]].forEach((ch, k) => ch.forEach((m) => I.vibes(d, t + k * 0.35, m, 0.6, 0.3)));
    I.vibes(d, t + 0.8, 67, 0.55, 0.6);
    I.marimba(d, t + 0.8, 55, 0.6);
    return 2;
  },
  levelup(d, t) {
    duckMusic(0.6, 1.4, 1);
    roll(d, t, 0.33, 26, 0.7);
    [0, 0.11, 0.22].forEach((dt) => horns(d, t + dt, [79, 74, 71, 55], 0.8, 0.08));
    horns(d, t + 0.36, [84, 79, 76, 72, 48], 1, 0.9);
    DRUMS.crash(d, t + 0.36, 'x', 1);
    [84, 88, 91, 96].forEach((m, i) => chime(d, t + 0.45 + i * 0.07, m, 0.5, 0.6));
    return 2.4;
  },
  /** End of game: the remaining seeds swept into the stores. */
  sweep(d, t, o, ctx) {
    sweep(d, t, 0.9, [300, 1600, 500], 0.32, 0.9);
    playBuffer(d, t + 0.1, buffers(ctx).pour, 0.55, rnd(0.95, 1.05));
    tone(d, t + 1.5, 150, 70, 0.12, 0.4, 'sine', 0.05);
    return 2;
  },
  /** Clock tick (timed games). */
  tick(d, t, o) {
    knock(d, t, o.final ? 1500 : 1900, 0.3, 0.015);
    return 0.12;
  },
  /** Menu opened. */
  menu(d, t) {
    sweep(d, t, 0.22, [600, 2400], 0.12, 1.4);
    [60, 64, 67].forEach((m) => I.marimba(d, t + 0.08, m, 0.55));
    I.marimba(d, t + 0.08, 72, 0.6);
    return 0.9;
  },
  click(d, t) {
    hiss(d, t, 'bandpass', 2600, 1.2, 0.004, 0.4);
    tone(d, t, 1500, 1450, 0.01, 0.2);
    return 0.1;
  },
  whoosh(d, t) {
    sweep(d, t, 0.45, [300, 2800, 600], 0.7, 1.3);
    return 0.6;
  },
  thud(d, t) {
    tone(d, t, 120, 48, 0.12, 0.9, 'sine', 0.07);
    hiss(d, t, 'lowpass', 700, 0.7, 0.05, 0.45);
    knock(d, t, 240, 0.25, 0.04);
    return 0.6;
  },
  cheer(d, t, o, ctx) {
    playBuffer(d, t, buffers(ctx).cheer, 0.55, rnd(0.97, 1.03));
    return 3;
  },
  boo(d, t, o, ctx) {
    playBuffer(d, t, buffers(ctx).boo, 0.55, rnd(0.97, 1.03));
    return 2.4;
  },
  // --- generic extras -----------------------------------------------------
  back(d, t) {
    blip(d, t, 1320, 760, 0.26, 0.05);
    return 0.25;
  },
  countdown(d, t, o) {
    const f = o.final ? 1320 : 880;
    const tau = o.final ? 0.18 : 0.06;
    tone(d, t, f, f, tau, 0.35, 'sine', 0.01);
    tone(d, t, f * 2, f * 2, tau * 0.5, 0.05, 'triangle', 0.01);
    return 0.2 + tau * 6;
  },
  score(d, t, o) {
    const pts = Math.max(0, num(o.points, 5));
    const n = Math.min(8, 2 + Math.floor(pts / 5));
    const base = 76 + Math.min(10, Math.floor(pts / 4));
    const steps = [0, 2, 4, 7, 9, 12, 14, 16];
    for (let i = 0; i < n; i++) {
      const tt = t + i * 0.065;
      chime(d, tt, base + steps[i], 0.8, 0.4);
      metal(d, tt, rnd(2300, 2700), 0.06, 0.03, 1.33); // glint
    }
    return 0.9 + n * 0.065;
  },
  bossAppear(d, t) {
    duckMusic(0.75, 2.2, 1.2);
    tone(d, t, 62, 31, 0.7, 1, 'sine', 0.3);
    hiss(d, t, 'lowpass', 320, 0.7, 0.45, 0.6);
    horns(d, t + 0.04, [55, 54, 49, 43, 42], 0.9, 1.1); // dissonant low cluster
    // reverse-cymbal style riser into a second hit
    const v = voice(d);
    const s = v.ctx.createBufferSource();
    s.buffer = noiseBuffer();
    const hp = v.node(v.ctx.createBiquadFilter());
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(200, t + 0.5);
    hp.frequency.exponentialRampToValueAtTime(6000, t + 2.1);
    s.connect(hp).connect(v.out);
    v.out.gain.setValueAtTime(0, t + 0.5);
    v.out.gain.exponentialRampToValueAtTime(0.01, t + 0.6);
    v.out.gain.exponentialRampToValueAtTime(0.3, t + 2.1);
    v.out.gain.linearRampToValueAtTime(0, t + 2.12);
    v.src(s, t + 0.5, t + 2.15, 0.1);
    v.done();
    DRUMS.taiko(d, t + 2.12, 't', 1, KIT);
    DRUMS.crash(d, t + 2.12, 'x', 1);
    horns(d, t + 2.12, [62, 61, 55, 50, 49], 1, 0.5);
    return 3.6;
  },
  fireworks(d, t, o, ctx) {
    glide(d, t, 0.72, 700, 1900, 0.05, 'sine');
    hiss(d, t, 'bandpass', 3000, 0.8, 0.25, 0.05, 0.3);
    tone(d, t + 0.75, 90, 38, 0.3, 0.9, 'sine', 0.15);
    hiss(d, t + 0.75, 'lowpass', 1300, 0.7, 0.22, 0.7);
    playBuffer(d, t + 0.85, buffers(ctx).crackle, 0.3);
    return 2.8;
  },
  stamina(d, t) {
    [0, 0.2].forEach((dt, i) => tone(d, t + dt, 75, 48, 0.08, i ? 0.6 : 0.8, 'sine', 0.05));
    [60, 64, 67, 72].forEach((m, i) => glide(d, t + 0.3 + i * 0.03, 0.9, mtof(m - 5), mtof(m), 0.07, 'triangle'));
    return 2;
  },
  xp(d, t) {
    [84, 88, 91, 96].forEach((m, i) => {
      blip(d, t + i * 0.05, mtof(m), mtof(m) * 1.01, 0.16, 0.05, 'square');
      chime(d, t + i * 0.05, m, 0.45, 0.25);
    });
    return 0.7;
  },
};

/**
 * Older / alternative names still accepted (not listed in SFX_NAMES): the
 * domino-era effects map onto their kalaha counterparts.
 */
const ALIASES = {
  levelUp: 'levelup', hover: 'move', place: 'sow', slam: 'thud', shuffle: 'sweep', draw: 'pick',
  pass: 'turn', capicua: 'special_star', domino: 'capture', seed: 'sow', drop: 'sow', star: 'special_star',
  draw_result: 'draw_game', tie: 'draw_game',
};

// Render the buffers right after the audio is unlocked, so the first seed
// sound does not have to wait for them.
onUnlock(() => setTimeout(() => {
  const ctx = ctxOrNull();
  if (ctx && !isOffline()) buffers(ctx);
}, 0));

/** Effect names (for the settings / dev pages). */
export const SFX_NAMES = Object.keys(SFX);

/**
 * Play a sound effect. Silently ignored before the audio is unlocked, for
 * unknown names, when too many effects are already sounding, or when the
 * same effect was just triggered (hover spam etc.).
 */
export function sfx(name, opts = {}) {
  const ctx = ctxOrNull();
  const b = buses();
  const id = SFX[name] ? name : ALIASES[name];
  const fn = id && SFX[id];
  if (!ctx || !b || !fn || ctx.state === 'closed') return;
  const o = opts || {};
  const now = ctx.currentTime;
  const last = state.last.get(id);
  if (last !== undefined && now - last < (MIN_GAP[id] || 0.025) && now >= last) return;
  if (state.active >= MAX_ACTIVE && !IMPORTANT.has(id)) return;
  state.last.set(id, now);

  const out = ctx.createGain();
  out.gain.value = Math.min(1, Math.max(0, o.volume === undefined ? 1 : num(o.volume, 0)));
  const pan = ctx.createStereoPanner();
  pan.pan.value = Math.min(1, Math.max(-1, num(o.pan, 0)));
  const send = ctx.createGain();
  send.gain.value = VERB[id] || 0.08;
  out.connect(pan).connect(b.sfxBus);
  pan.connect(send).connect(b.sfxVerbIn);

  const t = now + 0.005;
  const len = fn(out, t, o, ctx);

  // A silent clock source tells us (sample-accurately, also offline) when the
  // effect is over so its routing nodes can be released.
  state.active++;
  const clock = ctx.createConstantSource();
  const mute = ctx.createGain();
  mute.gain.value = 0;
  clock.connect(mute).connect(out);
  clock.onended = () => {
    state.active--;
    [clock, mute, out, pan, send].forEach((n) => n.disconnect());
  };
  clock.start(t);
  clock.stop(t + len + 1.5);
}
