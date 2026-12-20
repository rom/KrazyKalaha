// Krazy Kalaha: procedural background music.
//
// Every track is synthesised live with the Web Audio API; the game ships no
// audio files. A track is built deterministically from (level, scene) or a
// named theme. The venue chooses the musical style:
//
//   garden      folk waltz (3/4), pastoral
//   livingroom  lo-fi, soft pop
//   cafe        bossa nova, café jazz (swing, walking bass)
//   beach       reggae (one drop), calypso (steel pans), surf rock
//   gameroom    chiptune, funk
//   woods       celtic jig (6/8), nordic folk
//   jungle      jungle drums (djembe, log drums, marimba), afrobeat
//   club        house, disco, electro
//   lounge      smooth jazz, swing
//
// and a seed derived from the level chooses key, tempo, chord progressions,
// pattern variants, drum tuning and the lead instrument. Bosses (10, 20, 30)
// get a dramatic minor-key battle theme with taiko, string ostinato and
// brass; the megaboss (40) an epic version with choir and timpani.
//
// Time grid: one step is a 16th note. A bar is 16 steps (4/4) or 12 steps
// (3/4 waltz, 6/8 jig); a chord lasts half a bar. Patterns are strings with
// one character per step ('.' = rest, upper case = accent), one or two bars.
//
// Form: intro → A → B → A → C (break) → B → (loop to A). On every pass the
// lead melody is re-generated, patterns alternate and the intensity setting
// adds or removes layers, so the loop does not get stale.
//
// Scheduling: a lookahead scheduler (setTimeout every 25 ms, events placed up
// to 100 ms ahead in AudioContext time), seamless loops and 1.5 s
// equal-power crossfades between tracks.

import {
  ctxOrNull, isOffline, buses, onUnlock, noiseBuffer, periodicWave, voice,
} from './engine.js';
import { sceneForLevel, SCENE_BANDS } from '../engine/campaign.js';

const LOOKAHEAD = 0.1; // seconds of audio scheduled ahead
const TICK_MS = 25;
const CROSSFADE = 1.5;

// ---------------------------------------------------------------------------
// Small utilities
// ---------------------------------------------------------------------------

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const mod12 = (x) => ((x % 12) + 12) % 12;

/** mulberry32: small, fast, deterministic PRNG. */
function rngFrom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashStr(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

const pick = (rng, arr) => arr[Math.floor(rng() * arr.length) % arr.length];

/** Pattern literal: spaces and bars are only for readability. */
function pat(s) {
  const p = s.replace(/[\s|]/g, '');
  if (![12, 16, 24, 32].includes(p.length)) throw new Error(`pattern length ${p.length}: ${s}`);
  return p;
}

/** Attack to peak, then exponential decay with time constant tau. */
function pluck(param, t, peak, attack, tau) {
  param.setValueAtTime(0, t);
  param.linearRampToValueAtTime(peak, t + attack);
  param.setTargetAtTime(0, t + attack, tau);
}

/** Attack, decay to sustain, release at t+dur. Returns the stop time. */
function adsr(param, t, peak, attack, decayTau, sustain, dur, release) {
  const hold = Math.max(dur, attack + 0.005);
  param.setValueAtTime(0, t);
  param.linearRampToValueAtTime(peak, t + attack);
  param.setTargetAtTime(peak * sustain, t + attack, decayTau);
  param.setTargetAtTime(0, t + hold, release);
  return t + hold + release * 6;
}

/**
 * Filter sweep from its current value to `to` over `sec`. A finite ramp (not
 * setTargetAtTime) so the filter turns static, and cheap, when it ends.
 */
function sweepTo(param, t, to, sec) {
  param.setValueAtTime(param.value, t);
  param.exponentialRampToValueAtTime(to, t + sec);
}

function osc(v, type, freq, detune = 0) {
  const o = v.ctx.createOscillator();
  if (typeof type === 'string') o.type = type;
  else o.setPeriodicWave(type);
  o.frequency.value = freq;
  o.detune.value = detune;
  return o;
}

function filter(v, type, freq, q = 0.7) {
  const f = v.node(v.ctx.createBiquadFilter());
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  return f;
}

function gainNode(v, value) {
  const g = v.node(v.ctx.createGain());
  g.gain.value = value;
  return g;
}

function noiseSrc(v) {
  const s = v.ctx.createBufferSource();
  s.buffer = noiseBuffer();
  return s;
}

const noiseOffset = () => Math.random() * 1.6;

/** Delayed vibrato on one or more oscillators (cents). */
function vibrato(v, oscs, t, end, rate, cents, delay) {
  const lfo = osc(v, 'sine', rate);
  const amt = gainNode(v, 0);
  amt.gain.setValueAtTime(0, t);
  amt.gain.setValueAtTime(0, t + delay);
  amt.gain.linearRampToValueAtTime(cents, t + delay + 0.25);
  lfo.connect(amt);
  oscs.forEach((o) => amt.connect(o.detune));
  v.src(lfo, t, end);
}

// Harmonic tables for PeriodicWave timbres (index 1 = fundamental).
const harm = (n, f) => Array.from({ length: n + 1 }, (_, i) => (i ? f(i) : 0));
const WAVES = {
  pianoBody: harm(10, (n) => Math.pow(n, -2.2)),
  pianoBright: harm(18, (n) => (n < 2 ? 0 : Math.pow(n, -1.1) * (n % 7 === 0 ? 0.3 : 1))),
  nylon: harm(14, (n) => Math.abs(Math.sin(n * Math.PI * 0.18)) / Math.pow(n, 1.1)),
  steel: harm(20, (n) => Math.abs(Math.sin(n * Math.PI * 0.12)) / n),
  reed: harm(16, (n) => (n % 2 ? 1 : 0.55) / n),
  bass: harm(8, (n) => [0, 1, 0.55, 0.3, 0.16, 0.08, 0.05, 0.03, 0.02][n]),
  organ: [0, 1, 0.8, 0.5, 0.42, 0, 0.3, 0, 0.22, 0, 0, 0, 0.1],
  clav: harm(22, (n) => (n % 2 ? 1 : 0.65) / Math.pow(n, 0.75)),
  harp: harm(12, (n) => Math.pow(n, -1.7) * (n === 2 ? 0.7 : 1)),
  clar: harm(15, (n) => (n % 2 ? 1 / n : 0.05 / n)),
  pulse25: harm(28, (n) => Math.sin(n * Math.PI * 0.25) / n),
  pulse12: harm(28, (n) => Math.sin(n * Math.PI * 0.125) / n),
};
const wave = (name) => periodicWave(name, WAVES[name]);

let shaperCurve = null;
function softClipCurve() {
  if (!shaperCurve) {
    shaperCurve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) {
      const x = (i / 511.5) - 1;
      shaperCurve[i] = Math.tanh(2.2 * x) / Math.tanh(2.2);
    }
  }
  return shaperCurve;
}

// ---------------------------------------------------------------------------
// Percussion voices. Signature: (dest, time, stroke, velocity, track)
// stroke is the lower-cased pattern character.
// ---------------------------------------------------------------------------

/** Pitched membrane/wood hit with a short downward pitch glide. */
function tone(dest, t, f0, f1, tau, vel, type = 'sine', glide = 0.03) {
  const v = voice(dest);
  const o = osc(v, type, f0);
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + glide);
  o.connect(v.out);
  pluck(v.out.gain, t, vel, 0.002, tau);
  v.src(o, t, t + 0.002 + tau * 7);
  v.done();
}

/** Filtered noise burst. */
function hiss(dest, t, type, freq, q, tau, vel, attack = 0.001) {
  const v = voice(dest);
  const s = noiseSrc(v);
  s.connect(filter(v, type, freq, q)).connect(v.out);
  pluck(v.out.gain, t, vel, attack, tau);
  v.src(s, t, t + attack + tau * 7, noiseOffset());
  v.done();
}

/** Amplitude-modulated band-passed noise: güiro / güira / guacharaca scrape. */
function scrape(dest, t, dur, freq, rate, vel) {
  const v = voice(dest);
  const s = noiseSrc(v);
  const bp = filter(v, 'bandpass', freq, 1.4);
  const am = gainNode(v, 0.5);
  const lfo = osc(v, 'square', rate);
  const lfoAmt = gainNode(v, 0.5);
  lfo.connect(lfoAmt).connect(am.gain);
  s.connect(bp).connect(am).connect(v.out);
  const g = v.out.gain;
  g.setValueAtTime(0, t);
  g.linearRampToValueAtTime(vel, t + Math.min(0.02, dur * 0.3));
  g.setValueAtTime(vel, t + dur * 0.7);
  g.linearRampToValueAtTime(0, t + dur);
  v.src(s, t, t + dur + 0.01, noiseOffset());
  v.src(lfo, t, t + dur + 0.01);
  v.done();
}

/** Hand clap: three quick noise bursts and a short tail. */
function clap(dest, t, vel, muted = false) {
  const v = voice(dest);
  const s = noiseSrc(v);
  s.connect(filter(v, muted ? 'lowpass' : 'bandpass', muted ? 900 : 1300, muted ? 0.7 : 0.9))
    .connect(v.out);
  const g = v.out.gain;
  g.setValueAtTime(0, t);
  for (let k = 0; k < 3; k++) {
    const tk = t + k * 0.009;
    g.setValueAtTime(vel, tk + 0.001);
    g.setTargetAtTime(vel * 0.1, tk + 0.001, 0.003);
  }
  g.setTargetAtTime(0, t + 0.03, muted ? 0.025 : 0.06);
  v.src(s, t, t + 0.45, noiseOffset());
  v.done();
}

/** Metallic bell: two detuned square waves through a band-pass (808-style). */
function metal(dest, t, f, vel, tau, ratio = 1.48) {
  const v = voice(dest);
  const bp = filter(v, 'bandpass', f * 2.1, 1.2);
  const hp = filter(v, 'highpass', 380);
  const oscs = [osc(v, 'square', f), osc(v, 'square', f * ratio)];
  oscs.forEach((o) => o.connect(bp));
  bp.connect(hp).connect(v.out);
  const g = v.out.gain;
  g.setValueAtTime(0, t);
  g.linearRampToValueAtTime(vel, t + 0.001);
  g.setTargetAtTime(vel * 0.3, t + 0.001, 0.012);
  g.setTargetAtTime(0, t + 0.025, tau);
  const end = t + 0.03 + tau * 7;
  oscs.forEach((o) => v.src(o, t, end));
  v.done();
}

/** Small tuned-wood knock (wood block, log drum body). */
function knock(dest, t, f, vel, tau = 0.03) {
  tone(dest, t, f * 1.06, f, tau, vel, 'sine', 0.012);
  tone(dest, t, f * 2.72, f * 2.7, tau * 0.35, vel * 0.3, 'sine', 0.01);
}

export const DRUMS = {
  conga(d, t, c, vel, tr) {
    const f = tr.tune.conga;
    if (c === 'o') { // open tone
      tone(d, t, f * 1.12, f, 0.075, vel);
      tone(d, t, f * 1.55, f * 1.5, 0.03, vel * 0.18, 'triangle');
      hiss(d, t, 'bandpass', 1800, 1.2, 0.006, vel * 0.3);
    } else if (c === 'b') { // tumba (low drum) open tone
      tone(d, t, f * 0.84, f * 0.75, 0.09, vel);
      hiss(d, t, 'bandpass', 1300, 1.2, 0.006, vel * 0.25);
    } else if (c === 's') { // slap
      hiss(d, t, 'bandpass', 2600, 1.1, 0.03, vel * 0.85);
      tone(d, t, f * 1.9, f * 1.65, 0.02, vel * 0.4);
    } else if (c === 'h') { // heel / bass muff
      tone(d, t, f * 0.7, f * 0.62, 0.035, vel * 0.45);
    } else { // 't' toe: a soft touch
      hiss(d, t, 'bandpass', 1500, 0.8, 0.01, vel * 0.22);
      tone(d, t, f * 1.05, f, 0.012, vel * 0.15);
    }
  },
  /** Djembe: 'b' bass, 't' tone, 's' slap. */
  djembe(d, t, c, vel, tr) {
    const f = tr.tune.djembe;
    if (c === 'b') {
      tone(d, t, 110, 68, 0.11, vel, 'sine', 0.04);
      hiss(d, t, 'lowpass', 600, 0.7, 0.015, vel * 0.3);
    } else if (c === 't') {
      tone(d, t, f * 1.08, f, 0.06, vel * 0.85);
      tone(d, t, f * 1.6, f * 1.55, 0.025, vel * 0.2, 'triangle');
      hiss(d, t, 'bandpass', 2000, 1, 0.006, vel * 0.3);
    } else {
      hiss(d, t, 'bandpass', 3100, 1.1, 0.035, vel * 0.9);
      tone(d, t, f * 2, f * 1.8, 0.018, vel * 0.35);
    }
  },
  /** Bodhrán (frame drum): 'b' low open, 't' top stroke, 'r' rim click. */
  bodhran(d, t, c, vel) {
    if (c === 'b') {
      tone(d, t, 105, 72, 0.13, vel, 'sine', 0.05);
      hiss(d, t, 'lowpass', 900, 0.7, 0.02, vel * 0.35);
    } else if (c === 't') {
      tone(d, t, 170, 140, 0.05, vel * 0.6, 'sine', 0.02);
      hiss(d, t, 'bandpass', 1300, 0.9, 0.018, vel * 0.45);
    } else {
      knock(d, t, 1100, vel * 0.3, 0.012);
    }
  },
  /** Hand-held cowbell / agogô: 'o' open, 'c' closed. */
  bell(d, t, c, vel, tr) {
    const f = tr.tune.bell * (c === 'c' ? 1.07 : 1);
    metal(d, t, f, vel * 0.5, c === 'c' ? 0.025 : 0.09);
  },
  block(d, t, c, vel) {
    knock(d, t, c === 'l' ? 820 : 1180, vel * 0.55, 0.035);
  },
  shaker(d, t, c, vel) {
    hiss(d, t, 'bandpass', 6500, 0.9, 0.02, vel * 0.3, 0.006);
  },
  /** Tambourine: 'x' hit, 's' shake. */
  tamb(d, t, c, vel) {
    hiss(d, t, 'bandpass', 8200, 2.2, c === 's' ? 0.08 : 0.045, vel * 0.4, c === 's' ? 0.02 : 0.002);
    hiss(d, t, 'highpass', 10500, 0.8, 0.03, vel * 0.18);
    if (c === 'x') tone(d, t, 600, 520, 0.01, vel * 0.12, 'triangle');
  },
  /** Orchestral triangle. */
  tri(d, t, c, vel) {
    tone(d, t, 2640, 2640, 0.5, vel * 0.09, 'sine', 0.01);
    tone(d, t, 7150, 7150, 0.3, vel * 0.04, 'sine', 0.01);
    tone(d, t, 4420, 4420, 0.4, vel * 0.04, 'sine', 0.01);
  },
  kick(d, t, c, vel) {
    tone(d, t, 150, 47, 0.12, vel * 1.1, 'sine', 0.07);
    hiss(d, t, 'lowpass', 3000, 0.7, 0.004, vel * 0.3);
  },
  /** Snare: 's' full, 'x' short/ghost. */
  snare(d, t, c, vel) {
    hiss(d, t, 'bandpass', 1900, 0.7, c === 's' ? 0.055 : 0.03, vel * 0.7);
    tone(d, t, 230, 180, 0.04, vel * 0.35, 'triangle');
  },
  rim(d, t, c, vel) {
    tone(d, t, 1750, 1700, 0.012, vel * 0.45, 'triangle', 0.01);
    hiss(d, t, 'bandpass', 2800, 1.5, 0.008, vel * 0.35);
  },
  clap(d, t, c, vel) {
    clap(d, t, vel * 0.7);
  },
  /** Hi-hat: 'c' closed, 'o' open. */
  hat(d, t, c, vel) {
    hiss(d, t, 'highpass', 7500, 0.7, c === 'o' ? 0.11 : 0.014, vel * 0.3, 0.002);
  },
  /** Jazz ride cymbal: 'r' bow, 'b' bell. */
  ride(d, t, c, vel) {
    hiss(d, t, 'bandpass', 7200, 0.8, c === 'b' ? 0.18 : 0.26, vel * 0.11, 0.001);
    metal(d, t, c === 'b' ? 1180 : 860, vel * (c === 'b' ? 0.14 : 0.07), c === 'b' ? 0.2 : 0.28, 1.41);
  },
  /** Brushes on a snare: 's' sweep (swish), 't' tap. */
  brush(d, t, c, vel) {
    if (c === 's') hiss(d, t, 'bandpass', 3400, 0.6, 0.06, vel * 0.32, 0.04);
    else {
      hiss(d, t, 'bandpass', 2600, 0.8, 0.03, vel * 0.42, 0.003);
      tone(d, t, 210, 185, 0.025, vel * 0.16, 'triangle');
    }
  },
  /** Toms: 'h' high, 'm' mid, 'l' low (floor). */
  tom(d, t, c, vel) {
    const f = c === 'h' ? 210 : c === 'm' ? 150 : 98;
    tone(d, t, f * 1.4, f, 0.16, vel * 0.8, 'sine', 0.05);
    hiss(d, t, 'lowpass', 1800, 0.7, 0.012, vel * 0.25);
  },
  /** 8-bit console drums: 'k' kick, 's' noise snare, 'h' hat. */
  chip(d, t, c, vel) {
    if (c === 'k') tone(d, t, 190, 45, 0.05, vel * 0.5, 'square', 0.06);
    else if (c === 's') {
      hiss(d, t, 'bandpass', 2400, 0.5, 0.05, vel * 0.7);
      tone(d, t, 260, 180, 0.03, vel * 0.18, 'square', 0.03);
    } else hiss(d, t, 'highpass', 8500, 0.7, 0.012, vel * 0.35);
  },
  /** Vinyl crackle for lo-fi tracks. */
  vinyl(d, t, c, vel) {
    hiss(d, t, 'highpass', 3500, 0.7, 0.0012, vel * 0.5);
    hiss(d, t, 'bandpass', 1200, 2, 0.003, vel * 0.12);
  },
  taiko(d, t, c, vel) {
    const big = c === 't' && vel > 0.85;
    tone(d, t, big ? 100 : 130, big ? 52 : 70, big ? 0.24 : 0.14, vel, 'sine', 0.07);
    hiss(d, t, 'lowpass', 700, 0.8, 0.05, vel * 0.35);
  },
  /** Timpani tuned to the current chord root ('t') or its fifth ('f'). */
  timpani(d, t, c, vel, tr) {
    const ch = tr.chordNow || tr.def.tonicChord;
    let m = 41 + mod12(ch.root - 5);
    if (c === 'f') m = 41 + mod12(ch.root + 7 - 5);
    const f = mtof(m);
    tone(d, t, f * 1.02, f, 0.45, vel * 0.8, 'sine', 0.05);
    tone(d, t, f * 1.5, f * 1.5, 0.25, vel * 0.25, 'sine', 0.05);
    tone(d, t, f * 1.99, f * 1.98, 0.16, vel * 0.12, 'sine', 0.05);
    hiss(d, t, 'lowpass', 900, 0.7, 0.02, vel * 0.25);
  },
  crash(d, t, c, vel) {
    hiss(d, t, 'highpass', 4200, 0.6, 0.45, vel * 0.22, 0.003);
    hiss(d, t, 'bandpass', 8500, 1.2, 0.25, vel * 0.15, 0.003);
  },
};


// ---------------------------------------------------------------------------
// Percussion sample cache
// ---------------------------------------------------------------------------
//
// Synthesising every drum stroke live costs a handful of nodes per hit. When
// music starts, each stroke above is rendered once (two variants) into a
// buffer with an OfflineAudioContext; afterwards a hit is a single buffer
// source, re-tuned with playbackRate. Until the cache is ready the live
// voices are used.

const KIT_TUNE = { conga: 220, bell: 580, djembe: 320 };
const KIT_TRACK = {
  tune: KIT_TUNE, stepDur: 0.075, chordNow: { root: 5, pcs: [5, 9, 0] }, def: {},
};
const KIT_STROKES = {
  conga: 'obsht', djembe: 'bts', bodhran: 'btr', bell: 'oc', block: 'hl', shaker: 's', tamb: 'xs',
  tri: 'x', kick: 'k', snare: 'sx', rim: 'x', clap: 'x', hat: 'co', ride: 'rb', brush: 'st',
  tom: 'hml', chip: 'ksh', vinyl: 'x', taiko: 'tT', timpani: 't', crash: 'x',
};
const KIT_LONG = new Set(['timpani', 'crash', 'taiko', 'tri', 'ride']);
const KIT_VARIANTS = 2;
const TIMPANI_BASE = 41; // KIT_TRACK's chord root F → F2
const kit = { rate: 0, buffers: null, promise: null };

/** Render the percussion kit for the context's sample rate (once). */
function ensureKit(ctx) {
  if (kit.rate === ctx.sampleRate && kit.promise) return kit.promise;
  const OAC = globalThis.OfflineAudioContext;
  if (!OAC) return Promise.resolve();
  kit.rate = ctx.sampleRate;
  kit.buffers = null;
  const slots = [];
  let at = 0.005;
  for (const [inst, strokes] of Object.entries(KIT_STROKES)) {
    for (const c of strokes) {
      const long = KIT_LONG.has(inst);
      for (let k = 0; k < (long ? 1 : KIT_VARIANTS); k++) {
        const len = long ? 2 : 0.45;
        slots.push({ inst, c, at, len });
        at += len;
      }
    }
  }
  const off = new OAC(1, Math.ceil(at * ctx.sampleRate), ctx.sampleRate);
  const dest = off.createGain();
  dest.connect(off.destination);
  for (const sl of slots) {
    // taiko: upper case is the big accented drum (velocity > 0.85 in DRUMS.taiko)
    const vel = sl.inst === 'taiko' && sl.c === 't' ? 0.8 : 1;
    DRUMS[sl.inst](dest, sl.at, sl.c === 'T' ? 't' : sl.c, vel, KIT_TRACK);
  }
  kit.promise = off.startRendering().then((rendered) => {
    const data = rendered.getChannelData(0);
    const map = new Map();
    for (const sl of slots) {
      const i0 = Math.floor(sl.at * ctx.sampleRate);
      const n = Math.floor(sl.len * ctx.sampleRate) - 8;
      const b = ctx.createBuffer(1, n, ctx.sampleRate);
      const d = b.getChannelData(0);
      d.set(data.subarray(i0, i0 + n));
      const fade = Math.min(n, 512); // tidy tail
      for (let i = 0; i < fade; i++) d[n - 1 - i] *= i / fade;
      const key = `${sl.inst}:${sl.c}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(b);
    }
    if (kit.rate === ctx.sampleRate) kit.buffers = map;
  }, () => {});
  return kit.promise;
}

/** Sample playback rate that re-tunes a cached stroke for this track. */
function kitRate(inst, c, tr) {
  switch (inst) {
    case 'conga': return tr.tune.conga / KIT_TUNE.conga;
    case 'bell': return tr.tune.bell / KIT_TUNE.bell;
    case 'djembe': return c === 'b' ? 1 : tr.tune.djembe / KIT_TUNE.djembe;
    case 'timpani': {
      const pc = c === 'f' ? tr.chordNow.root + 7 : tr.chordNow.root;
      return Math.pow(2, (41 + mod12(pc - 5) - TIMPANI_BASE) / 12);
    }
    default: return 1;
  }
}

/** Play a percussion stroke from the cache; false if it is not cached yet. */
function playKit(dest, t, inst, c, vel, tr) {
  if (!kit.buffers) return false;
  let key = `${inst}:${c === 'f' && inst === 'timpani' ? 't' : c}`;
  let gain = vel;
  if (inst === 'taiko') {
    key = vel > 0.85 ? 'taiko:T' : 'taiko:t';
    gain = vel > 0.85 ? vel : vel / 0.8;
  }
  const variants = kit.buffers.get(key);
  if (!variants) return false;
  const ctx = dest.context;
  const src = ctx.createBufferSource();
  src.buffer = variants[Math.floor(Math.random() * variants.length)];
  src.playbackRate.value = kitRate(inst, c, tr) * (1 + (Math.random() - 0.5) * 0.02);
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(g).connect(dest);
  src.onended = () => {
    src.disconnect();
    g.disconnect();
  };
  src.start(t);
  return true;
}

// ---------------------------------------------------------------------------
// Pitched instruments. Signature: (dest, time, midi, velocity, durSec)
// ---------------------------------------------------------------------------

export const INSTRUMENTS = {
  /** Piano: a mellow body plus upper partials that die away faster (no filter). */
  piano(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const body = osc(v, wave('pianoBody'), f, -2.5);
    const hi = osc(v, wave('pianoBright'), f, 3);
    const hg = gainNode(v, 0);
    pluck(hg.gain, t, 0.5 + 0.7 * vel, 0.002, 0.08 + 0.18 * vel);
    body.connect(v.out);
    hi.connect(hg).connect(v.out);
    const tau = clamp(1.6 - (m - 40) * 0.025, 0.35, 1.6);
    const g = v.out.gain;
    pluck(g, t, vel * 0.25, 0.003, tau);
    g.setTargetAtTime(0, t + dur, 0.07); // damper
    const end = t + Math.min(dur + 0.45, 0.003 + tau * 6);
    v.src(body, t, end);
    v.src(hi, t, end);
    v.done();
  },
  rhodes(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const car = osc(v, 'sine', f);
    const mod = osc(v, 'sine', f);
    const idx = gainNode(v, 0);
    pluck(idx.gain, t, f * (1.2 + vel * 1.6), 0.002, 0.18);
    mod.connect(idx).connect(car.frequency);
    car.connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.38, 0.004, 0.9, 0.35, dur, 0.12);
    v.src(car, t, end);
    v.src(mod, t, end);
    v.done();
  },
  vibes(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const trem = gainNode(v, 0.8);
    const lfo = osc(v, 'sine', 5.2);
    const lfoAmt = gainNode(v, 0.2);
    lfo.connect(lfoAmt).connect(trem.gain);
    const a = osc(v, 'sine', f);
    const b = osc(v, 'sine', f * 4);
    const bg = gainNode(v, 0);
    pluck(bg.gain, t, 0.22, 0.001, 0.12);
    a.connect(trem);
    b.connect(bg).connect(trem);
    trem.connect(v.out);
    const g = v.out.gain;
    pluck(g, t, vel * 0.4, 0.002, 1.1);
    g.setTargetAtTime(0, t + Math.max(dur, 0.25), 0.25);
    const end = t + Math.max(dur, 0.25) + 1.5;
    [a, b, lfo].forEach((o) => v.src(o, t, end));
    v.done();
  },
  marimba(d, t, m, vel) {
    const v = voice(d);
    const f = mtof(m);
    const a = osc(v, 'sine', f);
    const b = osc(v, 'sine', f * 3.93);
    const bg = gainNode(v, 0);
    pluck(bg.gain, t, 0.28, 0.001, 0.035);
    a.connect(v.out);
    b.connect(bg).connect(v.out);
    const tau = clamp(0.5 - (m - 48) * 0.008, 0.12, 0.5);
    pluck(v.out.gain, t, vel * 0.5, 0.002, tau);
    const end = t + tau * 7;
    v.src(a, t, end);
    v.src(b, t, end);
    v.done();
    hiss(d, t, 'lowpass', 2500, 0.7, 0.004, vel * 0.08);
  },
  nylon(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const lp = filter(v, 'lowpass', Math.min(9000, f * 14), 0.6);
    sweepTo(lp.frequency, t, Math.max(700, f * 3), 0.35);
    const o = osc(v, wave('nylon'), f, (Math.random() - 0.5) * 6);
    o.connect(lp).connect(v.out);
    const tau = clamp(1.1 - (m - 45) * 0.012, 0.35, 1.1);
    const g = v.out.gain;
    pluck(g, t, vel * 0.42, 0.002, tau);
    g.setTargetAtTime(0, t + dur, 0.09);
    v.src(o, t, t + Math.min(dur + 0.6, tau * 6));
    v.done();
  },
  tres(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const lp = filter(v, 'lowpass', Math.min(10000, f * 16), 0.8);
    sweepTo(lp.frequency, t, Math.max(1500, f * 4), 0.3);
    const a = osc(v, wave('steel'), f, -4);
    const b = osc(v, wave('steel'), f * 2, 5); // octave course
    const bg = gainNode(v, 0.45);
    a.connect(lp);
    b.connect(bg).connect(lp);
    lp.connect(v.out);
    const g = v.out.gain;
    pluck(g, t, vel * 0.3, 0.002, 0.45);
    g.setTargetAtTime(0, t + dur, 0.08);
    const end = t + Math.min(dur + 0.5, 2.7);
    v.src(a, t, end);
    v.src(b, t, end);
    v.done();
  },
  /** Baby bass / upright: round pluck with a quick filter close. */
  bass(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const lp = filter(v, 'lowpass', 1800, 0.9);
    sweepTo(lp.frequency, t, 650, 0.25);
    const o = osc(v, wave('bass'), f);
    o.connect(lp).connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.34, 0.006, 0.5, 0.5, dur, 0.05);
    v.src(o, t, end);
    v.done();
  },
  /** 808-style sub with soft saturation so it still reads on small speakers. */
  sub(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const o = osc(v, 'sine', f);
    o.frequency.setValueAtTime(f * 1.5, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.04);
    const ws = v.node(v.ctx.createWaveShaper());
    ws.curve = softClipCurve();
    const pre = gainNode(v, 1.6);
    o.connect(pre).connect(ws).connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.22, 0.004, 0.4, 0.6, dur, 0.06);
    v.src(o, t, end);
    v.done();
  },
  synthbass(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const lp = filter(v, 'lowpass', 2400, 5);
    sweepTo(lp.frequency, t, 380, 0.18);
    const o = osc(v, 'sawtooth', f);
    const s = osc(v, 'sine', f / 2);
    const sg = gainNode(v, 0.6);
    o.connect(lp).connect(v.out);
    s.connect(sg).connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.45, 0.004, 0.2, 0.6, dur, 0.04);
    v.src(o, t, end);
    v.src(s, t, end);
    v.done();
  },
  trumpet(d, t, m, vel, dur) {
    brass(d, t, m, vel, dur, 1);
  },
  trombone(d, t, m, vel, dur) {
    brass(d, t, m, vel, dur, 0.55);
  },
  sax(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const lp = filter(v, 'lowpass', 600, 1.5);
    sweepTo(lp.frequency, t, 900 + 1600 * vel, 0.08);
    const a = osc(v, 'sawtooth', f, -5);
    const b = osc(v, 'square', f, 6);
    const bg = gainNode(v, 0.4);
    a.connect(lp);
    b.connect(bg).connect(lp);
    lp.connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.2, 0.03, 0.3, 0.8, dur, 0.07);
    if (dur > 0.35) vibrato(v, [a, b], t, end, 5.3, 14, 0.18);
    v.src(a, t, end);
    v.src(b, t, end);
    v.done();
  },
  flute(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const a = osc(v, 'sine', f);
    const b = osc(v, 'triangle', f);
    const bg = gainNode(v, 0.15);
    a.connect(v.out);
    b.connect(bg).connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.3, 0.05, 0.3, 0.85, dur, 0.08);
    vibrato(v, [a, b], t, end, 5, 9, 0.2);
    v.src(a, t, end);
    v.src(b, t, end);
    // breath noise
    const n = noiseSrc(v);
    const bp = filter(v, 'bandpass', f * 2, 3);
    const ng = gainNode(v, 0);
    pluck(ng.gain, t, 0.05 * vel, 0.03, 0.12);
    n.connect(bp).connect(ng).connect(v.out);
    v.src(n, t, end, noiseOffset());
    v.done();
  },
  violin(d, t, m, vel, dur) {
    strings(d, t, m, vel, dur, 0.07, 3200);
  },
  /** Soft string-section pad (slow attack). */
  strings(d, t, m, vel, dur) {
    strings(d, t, m, vel * 0.7, dur, 0.35, 2200);
  },
  accordion(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const lp = filter(v, 'lowpass', 3600, 0.6);
    const a = osc(v, wave('reed'), f);
    const b = osc(v, wave('reed'), f, 13); // musette detune
    a.connect(lp);
    b.connect(lp);
    lp.connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.17, 0.025, 0.4, 0.8, dur, 0.06);
    v.src(a, t, end);
    v.src(b, t, end);
    v.done();
  },
  pluck(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const lp = filter(v, 'lowpass', 6500, 3);
    sweepTo(lp.frequency, t, Math.max(500, f * 1.5), 0.25);
    const a = osc(v, 'sawtooth', f, -7);
    const b = osc(v, 'square', f, 7);
    const bg = gainNode(v, 0.5);
    a.connect(lp);
    b.connect(bg).connect(lp);
    lp.connect(v.out);
    const g = v.out.gain;
    pluck(g, t, vel * 0.34, 0.002, 0.28);
    g.setTargetAtTime(0, t + dur, 0.06);
    const end = t + Math.min(dur + 0.4, 1.8);
    v.src(a, t, end);
    v.src(b, t, end);
    v.done();
  },
  pad(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const lp = filter(v, 'lowpass', 1300, 0.6);
    const oscs = [-12, 0, 11].map((c) => osc(v, 'sawtooth', f, c));
    oscs.forEach((o) => o.connect(lp));
    lp.connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.09, 0.45, 1, 1, dur, 0.5);
    oscs.forEach((o) => v.src(o, t, end));
    v.done();
  },
  /** "Aah" choir: saws through three vowel formants. */
  choir(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const oscs = [osc(v, 'sawtooth', f, -8), osc(v, 'sawtooth', f, 9)];
    const mix = gainNode(v, 1);
    oscs.forEach((o) => o.connect(mix));
    [[750, 6, 1], [1150, 7, 0.5], [2850, 9, 0.22]].forEach(([fr, q, g]) => {
      mix.connect(filter(v, 'bandpass', fr, q)).connect(gainNode(v, g)).connect(v.out);
    });
    const end = adsr(v.out.gain, t, vel * 0.5, 0.35, 1, 1, dur, 0.45);
    vibrato(v, oscs, t, end, 4.8, 12, 0.3);
    oscs.forEach((o) => v.src(o, t, end));
    v.done();
  },
  /** Lo-fi electric piano: a rhodes with tape wow and a dulled top. */
  lofikeys(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const car = osc(v, 'sine', f);
    const mod = osc(v, 'sine', f);
    const idx = gainNode(v, 0);
    pluck(idx.gain, t, f * (0.8 + vel), 0.002, 0.15);
    mod.connect(idx).connect(car.frequency);
    const lp = filter(v, 'lowpass', 2200, 0.5);
    car.connect(lp).connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.36, 0.006, 0.9, 0.4, dur, 0.18);
    vibrato(v, [car], t, end, 0.9, 7, 0);
    v.src(car, t, end);
    v.src(mod, t, end);
    v.done();
  },
  /** Steel pan: fundamental, an octave partial that "blooms" and a ping. */
  steelpan(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const a = osc(v, 'sine', f);
    const b = osc(v, 'sine', f * 2.004);
    const c = osc(v, 'sine', f * 3.01);
    const bg = gainNode(v, 0);
    const cg = gainNode(v, 0);
    bg.gain.setValueAtTime(0, t);
    bg.gain.linearRampToValueAtTime(0.5, t + 0.035);
    bg.gain.setTargetAtTime(0.12, t + 0.035, 0.22);
    pluck(cg.gain, t, 0.22, 0.002, 0.045);
    a.connect(v.out);
    b.connect(bg).connect(v.out);
    c.connect(cg).connect(v.out);
    const tau = clamp(0.85 - (m - 60) * 0.02, 0.28, 0.85);
    const g = v.out.gain;
    pluck(g, t, vel * 0.3, 0.004, tau);
    const end = t + Math.min(tau * 6, Math.max(dur, 0.2) + 0.9);
    g.setTargetAtTime(0, end - 0.25, 0.06);
    [a, b, c].forEach((o) => v.src(o, t, end));
    v.done();
    hiss(d, t, 'bandpass', 2400, 1.5, 0.004, vel * 0.05);
  },
  /** Kalimba / mbira: sine tine plus its bright, quickly dying overtone. */
  kalimba(d, t, m, vel) {
    const v = voice(d);
    const f = mtof(m);
    const a = osc(v, 'sine', f);
    const b = osc(v, 'sine', f * 5.95);
    const bg = gainNode(v, 0);
    pluck(bg.gain, t, 0.22, 0.001, 0.03);
    a.connect(v.out);
    b.connect(bg).connect(v.out);
    const tau = clamp(0.7 - (m - 60) * 0.015, 0.25, 0.7);
    pluck(v.out.gain, t, vel * 0.42, 0.002, tau);
    const end = t + tau * 6;
    v.src(a, t, end);
    v.src(b, t, end);
    v.done();
    hiss(d, t, 'bandpass', 3200, 1.2, 0.003, vel * 0.06);
  },
  /** Glockenspiel. */
  glock(d, t, m, vel) {
    const f = mtof(m);
    tone(d, t, f, f, 0.9, vel * 0.16, 'sine', 0.01);
    tone(d, t, f * 2.76, f * 2.76, 0.25, vel * 0.06, 'sine', 0.01);
    tone(d, t, f * 5.4, f * 5.4, 0.08, vel * 0.025, 'sine', 0.01);
  },
  /** Tuned log drum (slit drum). */
  logdrum(d, t, m, vel) {
    const f = mtof(m);
    tone(d, t, f * 1.08, f, 0.16, vel * 0.55, 'sine', 0.015);
    tone(d, t, f * 2.45, f * 2.4, 0.035, vel * 0.2, 'sine', 0.01);
    hiss(d, t, 'lowpass', 1500, 0.7, 0.004, vel * 0.1);
  },
  harp(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const lp = filter(v, 'lowpass', Math.min(9000, f * 12), 0.5);
    sweepTo(lp.frequency, t, Math.max(900, f * 3), 0.5);
    const o = osc(v, wave('harp'), f);
    o.connect(lp).connect(v.out);
    const tau = clamp(1.6 - (m - 50) * 0.025, 0.45, 1.6);
    pluck(v.out.gain, t, vel * 0.3, 0.003, tau);
    v.src(o, t, t + Math.min(tau * 5, Math.max(dur, 0.3) + 2));
    v.done();
  },
  /** Steel-string acoustic guitar. */
  acoustic(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const lp = filter(v, 'lowpass', Math.min(10000, f * 18), 0.6);
    sweepTo(lp.frequency, t, Math.max(1100, f * 4), 0.3);
    const o = osc(v, wave('steel'), f, (Math.random() - 0.5) * 6);
    o.connect(lp).connect(v.out);
    const tau = clamp(1.2 - (m - 45) * 0.012, 0.4, 1.2);
    const g = v.out.gain;
    pluck(g, t, vel * 0.3, 0.002, tau);
    g.setTargetAtTime(0, t + dur, 0.08);
    v.src(o, t, t + Math.min(dur + 0.6, tau * 6));
    v.done();
  },
  /** Clean electric guitar (reggae skank, afrobeat picking, funk). */
  eguitar(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const lp = filter(v, 'lowpass', 3200, 1.6);
    sweepTo(lp.frequency, t, 1500, 0.2);
    const hp = filter(v, 'highpass', 220, 0.7);
    const o = osc(v, wave('steel'), f, (Math.random() - 0.5) * 5);
    o.connect(hp).connect(lp).connect(v.out);
    const g = v.out.gain;
    pluck(g, t, vel * 0.3, 0.002, 0.4);
    g.setTargetAtTime(0, t + dur, 0.03);
    v.src(o, t, t + Math.min(dur + 0.25, 2.4));
    v.done();
  },
  /** Twangy surf guitar; long notes get tremolo picking. */
  surf(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const lp = filter(v, 'lowpass', 4200, 2.2);
    sweepTo(lp.frequency, t, 1700, 0.35);
    const o = osc(v, wave('steel'), f);
    const trem = gainNode(v, 1);
    o.connect(lp).connect(trem).connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.3, 0.003, 0.25, 0.65, dur, 0.09);
    if (dur > 0.3) {
      const lfo = osc(v, 'triangle', 12.5);
      const amt = gainNode(v, 0);
      amt.gain.setValueAtTime(0, t);
      amt.gain.linearRampToValueAtTime(0.4, t + 0.12);
      trem.gain.value = 0.6;
      lfo.connect(amt).connect(trem.gain);
      v.src(lfo, t, end);
    }
    v.src(o, t, end);
    v.done();
  },
  /** Drawbar organ with a gentle Leslie wobble. */
  organ(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const o = osc(v, wave('organ'), f);
    const lp = filter(v, 'lowpass', 5200, 0.5);
    o.connect(lp).connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.11, 0.008, 0.2, 0.9, dur, 0.04);
    vibrato(v, [o], t, end, 6.4, 6, 0);
    v.src(o, t, end);
    v.done();
  },
  clav(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const lp = filter(v, 'lowpass', 5500, 2.5);
    sweepTo(lp.frequency, t, 1400, 0.12);
    const hp = filter(v, 'highpass', 260, 0.7);
    const o = osc(v, wave('clav'), f);
    o.connect(hp).connect(lp).connect(v.out);
    const g = v.out.gain;
    pluck(g, t, vel * 0.2, 0.001, 0.2);
    g.setTargetAtTime(0, t + Math.min(dur, 0.3), 0.02);
    v.src(o, t, t + Math.min(dur, 0.3) + 0.15);
    v.done();
  },
  /** 25% pulse lead (8-bit console). */
  chip(d, t, m, vel, dur) {
    const v = voice(d);
    const o = osc(v, wave('pulse25'), mtof(m));
    o.connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.1, 0.002, 0.12, 0.75, dur, 0.02);
    if (dur > 0.3) vibrato(v, [o], t, end, 6, 16, 0.14);
    v.src(o, t, end);
    v.done();
  },
  /** 12.5% pulse for fast arpeggios. */
  chiparp(d, t, m, vel, dur) {
    const v = voice(d);
    const o = osc(v, wave('pulse12'), mtof(m));
    o.connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.075, 0.002, 0.06, 0.45, Math.min(dur, 0.2), 0.02);
    v.src(o, t, end);
    v.done();
  },
  /** Triangle-wave console bass. */
  chipbass(d, t, m, vel, dur) {
    const v = voice(d);
    const o = osc(v, 'triangle', mtof(m + 12));
    o.connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.34, 0.002, 0.2, 0.85, dur, 0.02);
    v.src(o, t, end);
    v.done();
  },
  /** Fingered funk bass: brighter attack than the upright. */
  funkbass(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const lp = filter(v, 'lowpass', 3200, 2);
    sweepTo(lp.frequency, t, 600, 0.14);
    const o = osc(v, wave('bass'), f);
    const s = osc(v, 'sawtooth', f);
    const sg = gainNode(v, 0.12);
    o.connect(lp);
    s.connect(sg).connect(lp);
    lp.connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.32, 0.004, 0.3, 0.55, dur, 0.04);
    v.src(o, t, end);
    v.src(s, t, end);
    v.done();
  },
  /** Folk fiddle: two saws, a body resonance and a quick vibrato. */
  fiddle(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const a = osc(v, 'sawtooth', f, -4);
    const b = osc(v, 'sawtooth', f, 5);
    const hp = filter(v, 'highpass', 250, 0.7);
    const body = filter(v, 'peaking', 1500, 1.2);
    body.gain.value = 6;
    const lp = filter(v, 'lowpass', 4200, 0.6);
    a.connect(hp);
    b.connect(hp);
    hp.connect(body).connect(lp).connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.1, 0.035, 0.3, 0.85, dur, 0.09);
    vibrato(v, [a, b], t, end, 6, 16, 0.12);
    v.src(a, t, end);
    v.src(b, t, end);
    v.done();
  },
  /** Tin whistle. */
  whistle(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const a = osc(v, 'sine', f);
    const b = osc(v, 'sine', f * 2);
    const bg = gainNode(v, 0.07);
    a.connect(v.out);
    b.connect(bg).connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.2, 0.02, 0.3, 0.85, dur, 0.05);
    vibrato(v, [a, b], t, end, 5.8, 10, 0.16);
    v.src(a, t, end);
    v.src(b, t, end);
    const n = noiseSrc(v);
    const bp = filter(v, 'bandpass', f * 1.5, 4);
    const ng = gainNode(v, 0);
    pluck(ng.gain, t, 0.06 * vel, 0.01, 0.06);
    n.connect(bp).connect(ng).connect(v.out);
    v.src(n, t, Math.min(end, t + 0.5), noiseOffset());
    v.done();
  },
  clarinet(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const o = osc(v, wave('clar'), f);
    const lp = filter(v, 'lowpass', 2400, 0.7);
    o.connect(lp).connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.17, 0.03, 0.3, 0.85, dur, 0.06);
    vibrato(v, [o], t, end, 4.8, 6, 0.25);
    v.src(o, t, end);
    v.done();
  },
  melodica(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const o = osc(v, wave('reed'), f);
    const lp = filter(v, 'lowpass', 2800, 0.7);
    o.connect(lp).connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.15, 0.02, 0.3, 0.85, dur, 0.05);
    vibrato(v, [o], t, end, 5.5, 8, 0.2);
    v.src(o, t, end);
    v.done();
  },
  /** Analogue-style lead: two detuned saws with a filter envelope. */
  synthlead(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const a = osc(v, 'sawtooth', f, -9);
    const b = osc(v, 'sawtooth', f, 9);
    const lp = filter(v, 'lowpass', 900, 2);
    sweepTo(lp.frequency, t, 3200 + 1200 * vel, 0.04);
    lp.frequency.setValueAtTime(3200 + 1200 * vel, t + 0.05);
    lp.frequency.exponentialRampToValueAtTime(1800, t + 0.4);
    a.connect(lp);
    b.connect(lp);
    lp.connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.11, 0.008, 0.2, 0.8, dur, 0.08);
    if (dur > 0.3) vibrato(v, [a, b], t, end, 5.5, 12, 0.2);
    v.src(a, t, end);
    v.src(b, t, end);
    v.done();
  },
  /** Short string-section stab / spiccato. */
  stringstab(d, t, m, vel, dur) {
    strings(d, t, m, vel, dur, 0.012, 4200);
  },
};

/**
 * Brass voice: sawtooth through a low-pass with a lip "scoop" into the pitch.
 * Long notes get a second detuned saw, a "bwah" filter envelope and vibrato;
 * short section stabs use a static filter, which is far cheaper.
 */
function brass(d, t, m, vel, dur, bright) {
  const v = voice(d);
  const f = mtof(m);
  const long = dur > 0.3;
  const peak = (900 + 3200 * vel) * bright;
  const lp = filter(v, 'lowpass', peak * 0.7, 1.1);
  if (long) {
    // finite ramps: once they end the filter is static (cheap) again
    const fp = lp.frequency;
    fp.setValueAtTime(350, t);
    fp.linearRampToValueAtTime(peak, t + 0.035);
    fp.exponentialRampToValueAtTime(peak * 0.6, t + 0.3);
    fp.setValueAtTime(peak * 0.6, t + dur);
    fp.exponentialRampToValueAtTime(350, t + dur + 0.12);
  }
  const oscs = long ? [osc(v, 'sawtooth', f, -7), osc(v, 'sawtooth', f, 7)] : [osc(v, 'sawtooth', f)];
  oscs.forEach((o) => {
    o.detune.setValueAtTime(o.detune.value - 45, t);
    o.detune.linearRampToValueAtTime(o.detune.value, t + 0.045);
    o.connect(lp);
  });
  lp.connect(v.out);
  const end = adsr(v.out.gain, t, vel * (long ? 0.2 : 0.3), 0.018, 0.2, 0.75, dur, 0.06);
  if (dur > 0.4) vibrato(v, oscs, t, end, 5.6, 13, 0.22);
  oscs.forEach((o) => v.src(o, t, end));
  v.done();
}

function strings(d, t, m, vel, dur, attack, cutoff) {
  const v = voice(d);
  const f = mtof(m);
  const lp = filter(v, 'lowpass', cutoff, 0.5);
  const a = osc(v, 'sawtooth', f, -6);
  const b = osc(v, 'sawtooth', f, 7);
  a.connect(lp);
  b.connect(lp);
  lp.connect(v.out);
  const end = adsr(v.out.gain, t, vel * 0.12, attack, 0.5, 0.9, dur, 0.22);
  vibrato(v, [a, b], t, end, 5.5, 12, 0.15);
  v.src(a, t, end);
  v.src(b, t, end);
  v.done();
}

// ---------------------------------------------------------------------------
// Harmony
// ---------------------------------------------------------------------------

const ROMAN = { I: 0, II: 2, III: 4, IV: 5, V: 7, VI: 9, VII: 11 };
const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  harmonic: [0, 2, 3, 5, 7, 8, 11],
  phrygianDom: [0, 1, 4, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  mixo: [0, 2, 4, 5, 7, 9, 10],
};

/**
 * Parse a roman-numeral chord relative to a tonic pitch class.
 * Upper case = major, lower case = minor; suffixes: 7, maj7, 6, 9, b9, sus4,
 * ° (diminished) and ø (half-diminished). Accidental prefix b/# moves the root.
 */
function parseChord(sym, tonic) {
  const m = /^(b|#)?(VII|VI|IV|V|III|II|I|vii|vi|iv|v|iii|ii|i)(.*)$/.exec(sym);
  if (!m) throw new Error(`bad chord ${sym}`);
  const [, acc, rn, suf] = m;
  const root = mod12(tonic + ROMAN[rn.toUpperCase()] + (acc === 'b' ? -1 : acc === '#' ? 1 : 0));
  const minor = rn === rn.toLowerCase();
  let iv;
  if (suf.startsWith('°')) iv = suf.includes('7') ? [0, 3, 6, 9] : [0, 3, 6];
  else if (suf.startsWith('ø')) iv = [0, 3, 6, 10];
  else {
    iv = [0, minor ? 3 : 4, 7];
    if (suf.includes('sus4')) iv[1] = 5;
    if (suf.includes('maj7')) iv.push(11);
    else if (suf.includes('7')) iv.push(10);
    else if (suf.includes('6')) iv.push(9);
    if (suf.includes('b9')) iv.push(13);
    else if (suf.includes('9')) {
      if (iv.length === 3) iv.push(10);
      iv.push(14);
    }
  }
  return { sym, root, iv, pcs: iv.map((x) => mod12(root + x)) };
}

/** Parse a progression: one entry per bar, "A B" = two chords in that bar. */
function parseProg(bars, tonic) {
  const halves = [];
  for (const bar of bars) {
    const cs = bar.split(' ').map((s) => parseChord(s, tonic));
    halves.push(cs[0], cs[1] || cs[0]);
  }
  return halves;
}

/** Chord tones to voice, most important first (3rd, 7th, root, 9th, 5th). */
function voiceTones(ch, n) {
  const order = [1, 3, 0, 4, 2];
  const tones = order.filter((i) => i < ch.iv.length).slice(0, n).map((i) => ch.pcs[i]);
  return tones.length < n && !tones.includes(ch.pcs[2]) ? tones.concat(ch.pcs[2]) : tones;
}

/** Close voicing within [lo, hi] that moves least from the previous one. */
function voicing(ch, lo, hi, n, prev) {
  const pcs = voiceTones(ch, n).sort((a, b) => mod12(a - ch.root) - mod12(b - ch.root));
  let best = null;
  let bestCost = Infinity;
  for (let r = 0; r < pcs.length; r++) {
    for (const lift of [0, 12]) {
      const notes = [lo + mod12(pcs[r] - lo) + lift];
      for (let k = 1; k < pcs.length; k++) {
        const pc = pcs[(r + k) % pcs.length];
        const x = notes[k - 1] + 1;
        notes.push(x + mod12(pc - x));
      }
      if (notes[notes.length - 1] > hi) continue;
      const centre = notes.reduce((a, b) => a + b, 0) / notes.length;
      let cost = Math.abs(centre - (lo + hi) / 2) * 0.6;
      if (prev && prev.length === notes.length) {
        cost = notes.reduce((s, x, i) => s + Math.abs(x - prev[i]), 0);
      }
      if (cost < bestCost) {
        bestCost = cost;
        best = notes;
      }
    }
  }
  return best || pcs.map((pc) => lo + mod12(pc - lo));
}

/** Nearest midi note with a pitch class in pcs (ties go up). */
function nearestIn(m, pcs) {
  for (let d = 0; d < 7; d++) {
    if (pcs.includes(mod12(m + d))) return m + d;
    if (pcs.includes(mod12(m - d))) return m - d;
  }
  return m;
}

/** Scale adapted to a chord: scale notes a semitone off a chord tone yield. */
function chordScale(scale, ch) {
  const out = new Set();
  for (const pc of scale) {
    if (ch.pcs.includes(pc)) out.add(pc);
    else if (ch.pcs.includes(mod12(pc + 1)) && !scale.includes(mod12(pc + 1))) out.add(mod12(pc + 1));
    else if (ch.pcs.includes(mod12(pc - 1)) && !scale.includes(mod12(pc - 1))) out.add(mod12(pc - 1));
    else out.add(pc);
  }
  ch.pcs.forEach((pc) => out.add(pc));
  return [...out].sort((a, b) => a - b);
}

/** Move n scale steps (within pcs) from midi m. */
function scaleStep(m, n, pcs) {
  let x = m;
  const dir = Math.sign(n);
  for (let k = 0; k < Math.abs(n); k++) {
    x += dir;
    while (!pcs.includes(mod12(x))) x += dir;
  }
  return x;
}

/** Bring m into [lo, hi] by moving within pcs (never off the scale). */
function fitRange(m, pcs, lo, hi) {
  let x = m;
  while (x > hi) x = scaleStep(x, -1, pcs);
  while (x < lo) x = scaleStep(x, 1, pcs);
  return x;
}

const bassRoot = (pc) => 31 + mod12(pc - 31); // G1..F#2


// ---------------------------------------------------------------------------
// Lead rhythms: 'x' onset, '-' hold, '.' rest (two bars)
// ---------------------------------------------------------------------------

const LEAD_RHYTHMS = {
  fast: [
    pat('x-.x --x- ..x- x-.. | ..x- x-.x --x- ....'),
    pat('..x- x-x- x--- .... | ..x- x-x- x.x- --..'),
    pat('x--x --x- x-.. ..x. | x-x- ..x- x--- ....'),
    pat('.... x-x. x-x- x--- | .x-x .x-- x-.. ....'),
    pat('x-x- x--x --.. x-.x | ---- x-x- x--- --..'),
  ],
  slow: [
    pat('x--- --x- x--- ---- | x--- x-x- x--- ----'),
    pat('..x- x--- --x- x--- | ---- ..x- x-x- x---'),
    pat('x--x --x- ---- x-x- | x--- ---- ..x- ----'),
  ],
  chip: [
    pat('x-x- x-xx -x-x x--- | x-x- x-x- x-x- x---'),
    pat('x--x --x- x-x- x-x- | x--x --x- x--- --..'),
    pat('xxx- x-x- x--- x-x- | xxx- x-x- x--- ....'),
  ],
  waltz: [
    pat('x--- --x- x--- | x--- ---- --..'),
    pat('x--- x--- x--- | x--- --x- x---'),
    pat('.... x-x- x--- | x--- ---- x---'),
    pat('x-x- x--- x--- | x--- ---- --..'),
  ],
  jig: [
    pat('x-x- x-x- x-x- | x--- x-x- x---'),
    pat('x--- x-x- x-x- | x-x- x-x- x...'),
    pat('x-x- x-x- --x- | x-x- x--- ----'),
  ],
};
const CADENCES = {
  fast: [
    pat('x-.x --x- x--- ---- | x--- ---- ---- ....'),
    pat('..x- x-x- x--- --.. | x--- ---- ---- ....'),
  ],
  waltz: [pat('x--- x--- x--- | x--- ---- ----')],
  jig: [pat('x-x- x-x- x-x- | x--- ---- ----')],
};
CADENCES.slow = CADENCES.fast;
CADENCES.chip = CADENCES.fast;

// Section riffs (two bars of 4/4): 'X' stab, 'L' long note, '-' hold.
const RIFFS = [
  pat('X... ..X. .... X... | .... X... X... ....'),
  pat('..X. .X.. X... L--- | ..X. .X.. X... L---'),
  pat('X..X ..X. ..L- --.. | X..X ..X. ..L- --..'),
  pat('L--- ..X. ..X. X... | L--- ..X. X.X. ....'),
  pat('.... ..X. X.X. ..L- | ---- X... X... ....'),
];
const BOSS_RIFFS = [
  pat('X.X. ..X. ..X. X... | X.X. ..X. L--- ----'),
  pat('L--- ---- X.X. X... | L--- ---- X.XX .X..'),
  pat('X... X... X..X ..X. | X... X... L--- --..'),
];
const FANFARE = pat('X.X. X... L--- ---- | X.X. X... L--- ----');

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------
//
// part fields: kind ('drum'|'bass'|'walk'|'arp'|'comp'|'strum'|'pad'|'stab'|
// 'lead'), inst, pats (variants, alternated per pass), fill (one-bar pattern
// used in the last bar of a section), in (section types: i A B C), min
// (intensity needed), vol, pan, lo/hi (range), once (only the first bar of a
// section), voices (pad chord size), prob (chance that a drum hit sounds),
// fixed (a lead part with its own instrument).
//
// Bass characters: R root, F fifth, T third, O octave, N next root,
// n next fifth, A approach (a semitone below the next root).
// Arp characters: 1-4 chord voicing notes, b bass root, f fifth (8va).
// Comp characters: c chord (C accented), b bass note only, B bass + chord.
// Strum characters: D down, U up, x muted chuck.

const part = (kind, inst, o = {}) => ({ kind, inst, in: 'iABC', min: 0, vol: 0.5, pan: 0, ...o });
const drum = (inst, pats, o = {}) => part('drum', inst, { ...o, pats: pats.map(pat), fill: o.fill && pat(o.fill) });
const bass = (inst, pats, o = {}) => part('bass', inst, { vol: 0.72, ...o, pats: pats.map(pat) });
const arp = (inst, pats, o = {}) => part('arp', inst, { ...o, pats: pats.map(pat) });
const comp = (inst, pats, o = {}) => part('comp', inst, { ...o, pats: pats.map(pat) });
const strum = (inst, pats, o = {}) => part('strum', inst, { ...o, pats: pats.map(pat) });
const pad = (inst, o = {}) => part('pad', inst, o);
const LEAD = part('lead', null, { in: 'AC', vol: 0.55, pan: 0.08 });
const lead2 = (inst, o = {}) => part('lead', inst, { fixed: true, in: 'B', vol: 0.5, pan: -0.1, ...o });
const CRASH = drum('crash', ['X... .... .... ....'], { once: true, in: 'BC', vol: 0.36 });
const BRASS = part('stab', 'brass', { riffs: RIFFS, in: 'BC', min: 0.35, lo: 70, hi: 82, vol: 0.5 });

const STYLES = {
  // ------------------------------------------------------------- garden
  folk_waltz: {
    name: { en: 'Folk waltz', sv: 'Folkvals' },
    bar: 12, bpm: [138, 160], mode: 'either', verb: 0.22, leadPool: 'waltz',
    prog: {
      major: {
        A: [['I', 'IV', 'V7', 'I'], ['I', 'vi', 'IV', 'V7'], ['I', 'V', 'vi', 'IV'], ['I', 'I', 'ii', 'V7']],
        B: [['IV', 'I', 'ii', 'V7'], ['vi', 'IV', 'I', 'V'], ['IV', 'V', 'iii', 'vi']],
      },
      minor: {
        A: [['i', 'iv', 'V7', 'i'], ['i', 'bVII', 'bIII', 'V7']],
        B: [['bVI', 'bVII', 'i', 'V7'], ['iv', 'i', 'bVI', 'V7']],
      },
    },
    leads: ['accordion', 'whistle', 'clarinet', 'glock', 'flute'],
    parts: [
      bass('bass', ['R... .... .... | F... .... ....', 'R... .... .... | F... .... F...'], { vol: 0.68 }),
      comp('acoustic', ['.... c... c... | .... c... c...', '.... c... c.c. | .... c... c...'], { lo: 55, hi: 71, dur: 3, vol: 0.5, pan: 0.18 }),
      drum('shaker', ['S... s.s. s.s.'], { min: 0.3, vol: 0.28, pan: 0.4 }),
      drum('tamb', ['.... x... x...'], { in: 'BC', min: 0.45, vol: 0.28, pan: -0.35 }),
      drum('tri', ['X... .... ....'], { in: 'iB', once: true, vol: 0.4, pan: 0.3 }),
      arp('harp', ['1.2.3.4.3.2. | 1.2.3.4.3.2.'], { in: 'BC', lo: 60, hi: 79, ring: 3, vol: 0.38, pan: -0.2 }),
      pad('strings', { in: 'B', min: 0.3, lo: 55, hi: 72, vol: 0.4 }),
      LEAD,
      lead2('accordion', { in: 'B', min: 0.2, vol: 0.4 }),
    ],
  },
  pastoral: {
    name: { en: 'Pastoral', sv: 'Pastoral' },
    bpm: [84, 100], mode: 'major', verb: 0.3, leadPool: 'slow',
    prog: {
      major: {
        A: [['I', 'vi7', 'IVmaj7', 'V'], ['I', 'iii', 'IV', 'V'], ['Imaj7', 'IVmaj7', 'Imaj7', 'IVmaj7'], ['I', 'V', 'IV', 'Isus4 I']],
        B: [['IVmaj7', 'V', 'iii7', 'vi7'], ['ii7', 'IVmaj7', 'Isus4 I', 'V'], ['vi', 'IV', 'I', 'V']],
      },
    },
    leads: ['flute', 'whistle', 'clarinet', 'harp'],
    parts: [
      arp('harp', ['1.2.3.4.3.2.1.2.', '1.3.2.4.3.2.4.3.'], { lo: 55, hi: 76, ring: 4, vol: 0.45, pan: -0.15 }),
      pad('strings', { in: 'ABC', lo: 55, hi: 74, vol: 0.45 }),
      bass('bass', ['R... .... F... ....', 'R... .... .... R.F.'], { vol: 0.58 }),
      drum('shaker', ['..s. ..s. ..s. ..S.'], { in: 'ABC', min: 0.3, vol: 0.24, pan: 0.4 }),
      drum('tri', ['X... .... .... ....'], { in: 'B', once: true, vol: 0.35, pan: 0.3 }),
      drum('bodhran', ['b... ..t. b... ....'], { in: 'BC', min: 0.4, vol: 0.35 }),
      LEAD,
      lead2('glock', { in: 'B', min: 0.25, vol: 0.4 }),
    ],
  },
  // ---------------------------------------------------------- livingroom
  lofi: {
    name: { en: 'Lo-fi', sv: 'Lo-fi' },
    bpm: [72, 86], mode: 'either', verb: 0.18, swing16: 0.55, leadPool: 'slow',
    prog: {
      major: {
        A: [['IVmaj7', 'iii7', 'ii7', 'Imaj7'], ['ii9', 'V7', 'Imaj7', 'vi7'], ['Imaj7', 'vi9', 'ii9', 'V9']],
        B: [['IVmaj7', 'IVmaj7', 'iii7', 'VI7'], ['ii7', 'iii7', 'IVmaj7', 'V7sus4']],
      },
      minor: {
        A: [['i9', 'iv9', 'bVIImaj7', 'bIIImaj7'], ['i7', 'iv7', 'bVI7', 'V7'], ['iiø7', 'V7', 'i9', 'i9']],
        B: [['bVImaj7', 'bVII', 'i7', 'i7'], ['iv9', 'bVII', 'bIIImaj7', 'bVImaj7']],
      },
    },
    leads: ['piano', 'vibes', 'kalimba', 'flute'],
    parts: [
      drum('kick', ['K... ...k ..K. ....', 'K... .... ..K. ..k.'], { in: 'ABC', vol: 0.5 }),
      drum('snare', ['.... X... .... X...'], { in: 'ABC', vol: 0.3 }),
      drum('hat', ['c.c. c.c. c.c. c.cc', 'c.c. c.cc c.c. c.c.'], { in: 'ABC', vol: 0.26, pan: 0.25 }),
      drum('vinyl', ['xxxx xxxx xxxx xxxx'], { prob: 0.3, vol: 0.14, pan: -0.2 }),
      bass('sub', ['R... .... ..R. ....', 'R... ...F ..R. ....'], { in: 'ABC', vol: 0.62 }),
      comp('lofikeys', ['C... .... .... ....', 'C... .... ..c. ....'], { lo: 57, hi: 74, dur: 7, vol: 0.55, pan: -0.1 }),
      pad('pad', { in: 'B', min: 0.3, lo: 55, hi: 72, vol: 0.3 }),
      LEAD,
    ],
  },
  soft_pop: {
    name: { en: 'Soft pop', sv: 'Mjukpop' },
    bpm: [96, 112], mode: 'either', verb: 0.18,
    prog: {
      major: {
        A: [['I', 'V', 'vi', 'IV'], ['I', 'iii', 'IV', 'V'], ['vi', 'IV', 'I', 'V'], ['I', 'IV', 'vi', 'V']],
        B: [['IV', 'V', 'iii', 'vi'], ['ii7', 'V7', 'I', 'IV'], ['IV', 'I', 'V', 'V']],
      },
      minor: {
        A: [['i', 'bVI', 'bIII', 'bVII'], ['i', 'iv', 'bVII', 'bIII']],
        B: [['iv', 'bVI', 'bVII', 'i'], ['bVI', 'bVII', 'bIII', 'V']],
      },
    },
    leads: ['glock', 'piano', 'whistle', 'clarinet'],
    parts: [
      drum('kick', ['K... ..k. K... ....', 'K... ..k. K.k. ....'], { in: 'ABC', vol: 0.5 }),
      drum('snare', ['.... S... .... S...'], { in: 'ABC', vol: 0.3, fill: '.... S... s.s. SsSS' }),
      drum('hat', ['c.c. c.c. c.c. c.c.'], { vol: 0.26, pan: 0.25 }),
      drum('tamb', ['.... x... .... x...'], { in: 'BC', min: 0.4, vol: 0.28, pan: -0.35 }),
      bass('bass', ['R... ..R. F... ..R.', 'R... .R.. F... N...']),
      comp('piano', ['c.c. c.c. c.c. c.c.'], { in: 'ABC', lo: 60, hi: 76, dur: 2, vol: 0.38, pan: -0.15 }),
      strum('acoustic', ['D.DU .UDU D.DU .UDU'], { in: 'iAB', lo: 52, hi: 71, vol: 0.3, pan: 0.2 }),
      pad('strings', { in: 'B', min: 0.3, lo: 60, hi: 76, vol: 0.4 }),
      LEAD, CRASH,
    ],
  },
  // ---------------------------------------------------------------- cafe
  bossa: {
    name: { en: 'Bossa nova', sv: 'Bossa nova' },
    bpm: [126, 140], mode: 'major', verb: 0.22,
    prog: {
      major: {
        A: [['Imaj7', 'II7', 'ii7', 'V7'], ['Imaj7', 'vi7', 'ii7', 'V7'], ['Imaj7', 'IVmaj7', 'iii7 VI7', 'ii7 V7']],
        B: [['IVmaj7', 'iv6', 'iii7', 'VI7'], ['ii7', 'V7', 'Imaj7', 'Imaj7']],
      },
    },
    leads: ['flute', 'vibes', 'sax', 'clarinet'],
    parts: [
      drum('rim', ['X... ..X. .... X... | .... X... ..X. ....'], { in: 'ABC', vol: 0.36, pan: -0.2 }),
      drum('kick', ['K... ..k. K... ..k.'], { in: 'ABC', vol: 0.45 }),
      drum('shaker', ['Ssss Ssss Ssss Ssss'], { vol: 0.42, pan: 0.35 }),
      drum('conga', ['h... ..o. h... o.o.'], { in: 'BC', min: 0.4, vol: 0.4, pan: 0.3 }),
      bass('bass', ['R... ..R. F... ..F.'], { vol: 0.7 }),
      comp('nylon', ['B..c ..c. F..c ..c. | B..c ..c. F.c. .c..'], { lo: 55, hi: 72, vol: 0.62, pan: 0.15 }),
      pad('rhodes', { in: 'BC', min: 0.3, lo: 60, hi: 76, vol: 0.4 }),
      LEAD,
    ],
  },
  cafe_jazz: {
    name: { en: 'Café jazz', sv: 'Kaféjazz' },
    bpm: [112, 140], mode: 'either', verb: 0.18, swing8: 0.85,
    prog: {
      major: {
        A: [['Imaj7', 'vi7', 'ii7', 'V7'], ['iii7', 'VI7', 'ii7', 'V7'], ['Imaj7', 'I7', 'IVmaj7', 'iv7']],
        B: [['ii7', 'V7', 'Imaj7', 'VI7'], ['IVmaj7', 'iv7', 'iii7 VI7', 'ii7 V7']],
      },
      minor: {
        A: [['i7', 'iv7', 'iiø7', 'V7b9'], ['i6', 'i6', 'iiø7', 'V7b9']],
        B: [['bVImaj7', 'iiø7', 'V7b9', 'i7'], ['iv7', 'bVII7', 'bIIImaj7', 'V7b9']],
      },
    },
    leads: ['vibes', 'sax', 'clarinet', 'piano'],
    parts: [
      drum('ride', ['R... R.r. R... R.r.'], { vol: 0.42, pan: 0.3 }),
      drum('brush', ['s... T... s... T...', 's... T..t s... T...'], { in: 'ABC', vol: 0.4, pan: -0.15 }),
      drum('hat', ['.... c... .... c...'], { in: 'ABC', vol: 0.22, pan: -0.3 }),
      part('walk', 'bass', { vol: 0.78 }),
      comp('piano', ['C... ..c. .... ....', '.... ..C. .... c...', 'C... .... ..c. ....'], { lo: 57, hi: 72, dur: 2, vol: 0.45, pan: -0.15 }),
      LEAD,
      lead2('piano', { in: 'B', min: 0.3, vol: 0.4 }),
    ],
  },
  // --------------------------------------------------------------- beach
  reggae: {
    name: { en: 'Reggae', sv: 'Reggae' },
    bpm: [70, 80], mode: 'either', verb: 0.2, swing16: 0.3, leadPool: 'slow',
    prog: {
      major: {
        A: [['I', 'IV', 'I', 'V'], ['I', 'vi', 'IV', 'V'], ['I', 'IV', 'V', 'IV']],
        B: [['IV', 'I', 'V', 'I'], ['ii', 'V', 'I', 'vi']],
      },
      minor: {
        A: [['i', 'iv', 'i', 'v'], ['i', 'bVII', 'bVI', 'bVII']],
        B: [['iv', 'i', 'v', 'i'], ['bVI', 'bVII', 'i', 'i']],
      },
    },
    leads: ['melodica', 'melodica', 'clarinet', 'organ'],
    parts: [
      drum('kick', ['.... .... K... ....'], { in: 'ABC', vol: 0.62 }),
      drum('rim', ['.... .... X... ....', '.... .... X... ..x.'], { in: 'ABC', vol: 0.42 }),
      drum('hat', ['c.c. c.c. c.c. c.c.', 'c.cc c.c. c.cc c.co'], { vol: 0.28, pan: 0.25 }),
      drum('shaker', ['s.s. s.s. s.s. s.s.'], { in: 'B', min: 0.4, vol: 0.25, pan: -0.35 }),
      bass('bass', ['R... ...R ..F. R...', 'R... ..O. F... R.N.'], { vol: 0.85 }),
      comp('eguitar', ['.... C... .... C...'], { lo: 60, hi: 74, dur: 1, vol: 0.42, pan: 0.25 }),
      comp('organ', ['..c. .c.c ..c. .c.c'], { in: 'ABC', lo: 55, hi: 70, dur: 1, vol: 0.36, pan: -0.25 }),
      LEAD,
    ],
  },
  calypso: {
    name: { en: 'Calypso', sv: 'Calypso' },
    bpm: [108, 124], mode: 'major', verb: 0.2,
    prog: {
      major: {
        A: [['I', 'V7', 'V7', 'I'], ['I', 'IV', 'V7', 'I'], ['I', 'vi', 'ii7', 'V7']],
        B: [['IV', 'I', 'V7', 'I'], ['IV', 'iv', 'I', 'V7'], ['ii7', 'V7', 'iii7', 'VI7']],
      },
    },
    leads: ['steelpan', 'steelpan', 'marimba'],
    parts: [
      drum('kick', ['K... K... K... K...'], { in: 'ABC', vol: 0.45 }),
      drum('snare', ['..x. S..x ..x. S...'], { in: 'ABC', vol: 0.26 }),
      drum('bell', ['O... o.O. O... o.O.'], { vol: 0.3, pan: -0.3 }),
      drum('conga', ['h.t. O.o. h.t. O.o.'], { vol: 0.42, pan: 0.3 }),
      drum('shaker', ['SsSs SsSs SsSs SsSs'], { vol: 0.24, pan: 0.45 }),
      bass('bass', ['R..R ..R. R..R ..F.', 'R..O ..R. F..O ..N.']),
      comp('steelpan', ['.c.c .c.c .c.c .c.c'], { lo: 60, hi: 76, dur: 1, vol: 0.32, pan: -0.2 }),
      LEAD,
      { ...BRASS, in: 'B', min: 0.35 },
    ],
  },
  surf: {
    name: { en: 'Surf rock', sv: 'Surfrock' },
    bpm: [144, 168], mode: 'either', verb: 0.32,
    prog: {
      major: {
        A: [['I', 'vi', 'IV', 'V'], ['I', 'IV', 'bVII', 'IV'], ['I', 'I', 'IV', 'V']],
        B: [['IV', 'I', 'V', 'V7'], ['vi', 'IV', 'I', 'V']],
      },
      minor: {
        A: [['i', 'bVII', 'bVI', 'V'], ['i', 'iv', 'bVII', 'bIII']],
        B: [['bVI', 'bVII', 'i', 'i'], ['iv', 'i', 'V', 'V']],
      },
    },
    leads: ['surf'],
    parts: [
      drum('kick', ['K.k. .... K.K. ....', 'K... ..k. K.K. ....'], { in: 'ABC', vol: 0.52 }),
      drum('snare', ['.... S... .... S...'], { in: 'ABC', vol: 0.32, fill: '.... S... ssss SSSS' }),
      drum('hat', ['c.c. c.c. c.c. c.c.'], { vol: 0.26, pan: 0.25 }),
      drum('tamb', ['.... x... .... x...'], { in: 'B', vol: 0.3, pan: -0.35 }),
      bass('bass', ['R.R. R.R. F.F. F.F.', 'R.R. O.O. F.F. N.N.'], { vol: 0.68 }),
      strum('eguitar', ['D.D. .UD. D.D. .UD.'], { in: 'iAB', lo: 52, hi: 69, vol: 0.24, pan: -0.25 }),
      pad('organ', { in: 'BC', lo: 55, hi: 72, vol: 0.32 }),
      { ...LEAD, in: 'ABC' }, CRASH,
    ],
  },
  // ------------------------------------------------------------ gameroom
  chiptune: {
    name: { en: 'Chiptune', sv: 'Chiptune' },
    bpm: [140, 164], mode: 'either', verb: 0.08, leadPool: 'chip',
    prog: {
      major: {
        A: [['I', 'V', 'vi', 'IV'], ['vi', 'IV', 'I', 'V'], ['I', 'iii', 'IV', 'V']],
        B: [['IV', 'V', 'iii', 'vi'], ['IV', 'IV', 'V', 'V']],
      },
      minor: {
        A: [['i', 'bVI', 'bVII', 'i'], ['i', 'bVII', 'bVI', 'V']],
        B: [['bVI', 'bVII', 'bIII', 'V'], ['iv', 'bVII', 'bIII', 'bVI']],
      },
    },
    leads: ['chip'],
    parts: [
      drum('chip', ['k... s... k.k. s...', 'k..k s... k.k. s..s'], { in: 'ABC', vol: 0.5, fill: 'k.s. s.s. ssss ssss' }),
      drum('chip', ['h.h. h.h. h.h. h.h.'], { vol: 0.3, pan: 0.2 }),
      bass('chipbass', ['R.O. R.O. R.O. R.O.', 'R.R. O.R. F.F. O.F.'], { vol: 0.55 }),
      arp('chiparp', ['1234 1234 1234 1234', '1324 1324 4231 4231'], { in: 'iB', lo: 64, hi: 84, ring: 1, vol: 0.36, pan: -0.2 }),
      LEAD,
      part('stab', 'chip', { riffs: RIFFS, in: 'BC', min: 0.3, lo: 67, hi: 81, vol: 0.3, pan: 0.2 }),
    ],
  },
  funk: {
    name: { en: 'Funk', sv: 'Funk' },
    bpm: [96, 112], mode: 'either', verb: 0.14, swing16: 0.3,
    prog: {
      major: {
        A: [['I7', 'I7', 'IV7', 'I7'], ['I9', 'IV9', 'I9', 'V7']],
        B: [['IV7', 'IV7', 'I7', 'V7'], ['ii7', 'V7', 'I9', 'I9']],
      },
      minor: {
        A: [['i7', 'i7', 'IV7', 'IV7'], ['i9', 'i9', 'iv7', 'bVII7']],
        B: [['bVImaj7', 'bVII7', 'i7', 'i7'], ['iv7', 'V7', 'i7', 'IV7']],
      },
    },
    leads: ['sax', 'trumpet', 'synthlead', 'clav'],
    parts: [
      drum('kick', ['K... ..k. ..K. ....', 'K..k ..K. .... .k..'], { in: 'ABC', vol: 0.55 }),
      drum('snare', ['.... S.x. .x.. S..x'], { in: 'ABC', vol: 0.34, fill: '.... S.x. ssxs SsSS' }),
      drum('hat', ['cccc cccc cccc ccco'], { vol: 0.2, pan: 0.25 }),
      bass('funkbass', ['R..R ..O. .R.. F.N.', 'R... .RO. ..R. .FA.'], { vol: 0.7 }),
      comp('clav', ['.c.c ..c. .c.. c.c.', 'c..c .c.c ..c. .cc.'], { lo: 60, hi: 74, dur: 1, vol: 0.34, pan: -0.2 }),
      pad('organ', { in: 'B', lo: 55, hi: 72, vol: 0.32 }),
      { ...BRASS, min: 0.3 },
      LEAD, CRASH,
    ],
  },
  // --------------------------------------------------------------- woods
  celtic: {
    name: { en: 'Celtic jig', sv: 'Keltisk jigg' },
    bar: 12, beat: 6, bpm: [150, 170], mode: 'either', verb: 0.22, leadPool: 'jig', scale: 'mixo',
    prog: {
      major: {
        A: [['I', 'I', 'IV', 'V'], ['I', 'bVII', 'I', 'V'], ['I', 'V', 'IV', 'V']],
        B: [['IV', 'I', 'IV', 'V'], ['vi', 'IV', 'I', 'V']],
      },
      minor: {
        A: [['i', 'bVII', 'i', 'bVII'], ['i', 'bVII', 'bVI', 'bVII'], ['i', 'IV', 'i', 'bVII']],
        B: [['bIII', 'bVII', 'i', 'i'], ['bVI', 'bVII', 'i', 'bVII']],
      },
    },
    leads: ['fiddle', 'whistle', 'fiddle'],
    parts: [
      drum('bodhran', ['B.t.t.b.t.t.', 'B.ttt.b.t.tt'], { vol: 0.52 }),
      bass('bass', ['R.....F.....', 'R.....R...F.'], { vol: 0.55 }),
      strum('acoustic', ['D.UD.UD.UD.U'], { lo: 52, hi: 71, vol: 0.28, pan: 0.2 }),
      pad('accordion', { in: 'B', min: 0.3, lo: 55, hi: 70, vol: 0.28 }),
      { ...LEAD, in: 'ABC' },
      lead2('whistle', { in: 'C', vol: 0.32 }),
    ],
  },
  nordic: {
    name: { en: 'Nordic folk', sv: 'Nordisk folkmusik' },
    bpm: [88, 104], mode: 'minor', verb: 0.32, scale: 'dorian',
    prog: {
      minor: {
        A: [['i', 'bVII', 'bVI', 'bVII'], ['i', 'iv', 'bIII', 'bVII'], ['i', 'IV', 'i', 'IV']],
        B: [['bVI', 'bIII', 'bVII', 'i'], ['iv', 'i', 'bVII', 'V'], ['bIII', 'bVII', 'iv', 'i']],
      },
    },
    leads: ['fiddle', 'whistle', 'flute'],
    parts: [
      drum('bodhran', ['B... ..t. b... t.t.', 'B... ..t. b.t. t...'], { vol: 0.5 }),
      drum('shaker', ['..s. ..s. ..s. ..s.'], { min: 0.4, vol: 0.22, pan: 0.4 }),
      bass('bass', ['R... .... R... ..F.'], { vol: 0.6 }),
      pad('strings', { in: 'iABC', lo: 50, hi: 67, voices: 3, vol: 0.45 }),
      arp('acoustic', ['1.2.3.2.1.2.3.4.'], { lo: 55, hi: 72, ring: 3, vol: 0.34, pan: -0.2 }),
      LEAD,
      lead2('fiddle', { in: 'B', vol: 0.45 }),
    ],
  },
  // -------------------------------------------------------------- jungle
  tribal: {
    name: { en: 'Jungle drums', sv: 'Djungeltrummor' },
    bpm: [100, 120], mode: 'either', verb: 0.22,
    prog: {
      major: {
        A: [['I', 'I', 'IV', 'IV'], ['I', 'IV', 'V', 'IV']],
        B: [['IV', 'V', 'I', 'I'], ['vi', 'IV', 'V', 'I']],
      },
      minor: {
        A: [['i', 'i', 'bVII', 'bVII'], ['i', 'iv', 'i', 'bVII']],
        B: [['bVI', 'bVII', 'i', 'i'], ['iv', 'bVII', 'i', 'i']],
      },
    },
    leads: ['kalimba', 'marimba', 'flute'],
    parts: [
      drum('djembe', ['B.t. s.t. B.tt s.t.', 'B.ts .ts. B.t. sst.'], { vol: 0.55, fill: 'B.ts s.ts ssss SSSS' }),
      drum('tom', ['L... ...l ..l. ....'], { in: 'ABC', vol: 0.4 }),
      drum('shaker', ['s.S. s.S. s.S. s.S.'], { vol: 0.26, pan: 0.4 }),
      drum('bell', ['O.o. o.O. .o.o O...'], { in: 'BC', vol: 0.24, pan: -0.4 }),
      arp('logdrum', ['1.2. 3.1. .2.3 ..4.'], { lo: 50, hi: 64, ring: 2, vol: 0.55, pan: -0.15 }),
      arp('marimba', ['1.3.2.4.1.3.2.4.'], { in: 'BC', lo: 62, hi: 79, ring: 2, vol: 0.38, pan: 0.2 }),
      bass('bass', ['R... ..R. .... F...'], { in: 'ABC', vol: 0.55 }),
      pad('choir', { in: 'B', min: 0.4, lo: 55, hi: 70, voices: 3, vol: 0.3 }),
      LEAD,
    ],
  },
  afrobeat: {
    name: { en: 'Afrobeat', sv: 'Afrobeat' },
    bpm: [104, 120], mode: 'minor', verb: 0.16, swing16: 0.15, scale: 'dorian',
    prog: {
      minor: {
        A: [['i7', 'i7', 'iv7', 'i7'], ['i7', 'bVII', 'i7', 'bVII'], ['i7', 'IV7', 'i7', 'IV7']],
        B: [['iv7', 'iv7', 'bVII7', 'bVII7'], ['bVI', 'bVII', 'i7', 'i7']],
      },
    },
    leads: ['sax', 'trumpet', 'organ'],
    parts: [
      drum('kick', ['K... ..K. .K.. ..K.'], { in: 'ABC', vol: 0.55 }),
      drum('snare', ['.... S... .... S..x'], { in: 'ABC', vol: 0.3 }),
      drum('hat', ['c.c. c.c. c.c. c.co'], { vol: 0.24, pan: 0.25 }),
      drum('shaker', ['SsSs SsSs SsSs SsSs'], { vol: 0.2, pan: -0.4 }),
      drum('bell', ['O.o. o.O. o.O. o.o.'], { vol: 0.22, pan: 0.4 }),
      drum('conga', ['h.t. O.o. h.t. O.O.'], { in: 'BC', vol: 0.4, pan: -0.3 }),
      bass('funkbass', ['R... .R.R ..F. R..O', 'R..R .... R.F. .OR.'], { vol: 0.66 }),
      arp('eguitar', ['1.2. 1.2. 1.21 .2..'], { lo: 64, hi: 79, ring: 1, vol: 0.32, pan: 0.3 }),
      pad('organ', { in: 'AB', lo: 55, hi: 72, vol: 0.28 }),
      { ...BRASS, min: 0.2 },
      LEAD,
    ],
  },
  // ---------------------------------------------------------------- club
  house: {
    name: { en: 'House', sv: 'House' },
    bpm: [120, 126], mode: 'minor', verb: 0.16, leadPool: 'slow',
    prog: {
      minor: {
        A: [['i7', 'i7', 'iv7', 'iv7'], ['i7', 'bVImaj7', 'bVII', 'i7'], ['i9', 'iv7', 'bVII', 'bIIImaj7']],
        B: [['bVImaj7', 'bVII', 'i7', 'i7'], ['iv7', 'bVII', 'bIIImaj7', 'V7']],
      },
    },
    leads: ['pluck', 'synthlead', 'piano'],
    parts: [
      drum('kick', ['K... K... K... K...'], { in: 'ABC', vol: 0.6 }),
      drum('clap', ['.... X... .... X...'], { in: 'ABC', vol: 0.4 }),
      drum('hat', ['..o. ..o. ..o. ..o.', 'c.oc c.oc c.oc c.oc'], { vol: 0.38, pan: 0.2 }),
      drum('shaker', ['sSss sSss sSss sSss'], { min: 0.3, vol: 0.28, pan: -0.35 }),
      drum('snare', ['.... .... .... ....'], { fill: '.... .... s.ss SsSS', in: 'AB', vol: 0.36 }),
      bass('synthbass', ['..R. ..R. ..R. ..RF', '..R. .R.R ..R. ..O.'], { vol: 0.6 }),
      comp('piano', ['C... ..C. ..c. C...', '..C. ..C. .C.. C...'], { in: 'ABC', lo: 60, hi: 76, dur: 2, vol: 0.42, pan: -0.1 }),
      pad('pad', { in: 'iAB', lo: 55, hi: 74, vol: 0.5 }),
      { ...LEAD, in: 'B' }, CRASH,
    ],
  },
  disco: {
    name: { en: 'Disco', sv: 'Disco' },
    bpm: [116, 124], mode: 'either', verb: 0.18,
    prog: {
      major: {
        A: [['IVmaj7', 'iii7', 'ii7', 'Imaj7'], ['ii7', 'V7', 'Imaj7', 'vi7'], ['Imaj7', 'IVmaj7', 'ii7', 'V7']],
        B: [['vi7', 'ii7', 'V7', 'Imaj7'], ['IVmaj7', 'V7', 'iii7', 'vi7']],
      },
      minor: {
        A: [['i7', 'iv7', 'bVII', 'bIIImaj7'], ['i7', 'bVImaj7', 'bVII', 'i7']],
        B: [['bVImaj7', 'bVII', 'i7', 'i7'], ['iv7', 'v7', 'bVImaj7', 'bVII']],
      },
    },
    leads: ['synthlead', 'sax', 'violin'],
    parts: [
      drum('kick', ['K... K... K... K...'], { in: 'ABC', vol: 0.58 }),
      drum('snare', ['.... S... .... S...'], { in: 'ABC', vol: 0.3 }),
      drum('clap', ['.... X... .... X...'], { in: 'BC', vol: 0.3 }),
      drum('hat', ['c.o. c.o. c.o. c.o.'], { vol: 0.34, pan: 0.2 }),
      drum('tamb', ['ssss ssss ssss ssss'], { min: 0.35, vol: 0.18, pan: -0.35 }),
      bass('synthbass', ['R.O. R.O. R.O. R.O.', 'R.O. R.O. F.O. N.O.'], { vol: 0.52 }),
      comp('eguitar', ['.c.c .c.c .c.c .c.c'], { lo: 64, hi: 76, dur: 1, vol: 0.22, pan: 0.3 }),
      comp('rhodes', ['C... ..c. .c.. c...'], { in: 'AB', lo: 57, hi: 74, dur: 2, vol: 0.4, pan: -0.2 }),
      part('stab', 'stringstab', { riffs: RIFFS, in: 'BC', min: 0.2, lo: 67, hi: 84, vol: 0.5 }),
      pad('strings', { in: 'A', lo: 60, hi: 79, vol: 0.38 }),
      LEAD, CRASH,
    ],
  },
  electro: {
    name: { en: 'Electro', sv: 'Electro' },
    bpm: [124, 130], mode: 'minor', verb: 0.2,
    prog: {
      minor: {
        A: [['i', 'bVI', 'bIII', 'bVII'], ['i', 'bVII', 'bVI', 'bVII'], ['i', 'iv', 'bVI', 'V']],
        B: [['bVI', 'bVII', 'i', 'i'], ['iv', 'bVI', 'bVII', 'V']],
      },
    },
    leads: ['synthlead', 'chip', 'pluck'],
    parts: [
      drum('kick', ['K..K ..K. K... ..K.', 'K... ..K. K..K ..K.'], { in: 'ABC', vol: 0.6 }),
      drum('clap', ['.... X... .... X...'], { in: 'ABC', vol: 0.4, fill: '.... X... x.xx XXXX' }),
      drum('hat', ['cccc cocc cccc cocc'], { vol: 0.26, pan: 0.2 }),
      bass('sub', ['R..R ..R. R..R ..R.'], { in: 'ABC', vol: 0.62 }),
      arp('pluck', ['1342 1342 1342 1342', '1243 2431 1243 4312'], { lo: 60, hi: 79, ring: 1, vol: 0.34, pan: -0.2 }),
      pad('pad', { lo: 55, hi: 74, vol: 0.45 }),
      LEAD, CRASH,
    ],
  },
  // -------------------------------------------------------------- lounge
  smooth_jazz: {
    name: { en: 'Smooth jazz', sv: 'Smooth jazz' },
    bpm: [84, 98], mode: 'major', verb: 0.22, swing16: 0.35, leadPool: 'slow',
    prog: {
      major: {
        A: [['Imaj7', 'IVmaj7', 'iii7', 'vi7'], ['ii9', 'V9', 'Imaj7', 'IVmaj7'], ['IVmaj7', 'V7sus4', 'iii7', 'vi7']],
        B: [['iii7', 'vi7', 'ii7', 'V7sus4'], ['IVmaj7', 'iv7', 'Imaj7', 'VI7']],
      },
    },
    leads: ['sax', 'sax', 'vibes', 'flute'],
    parts: [
      drum('kick', ['K... ...k ..K. ....'], { in: 'ABC', vol: 0.48 }),
      drum('rim', ['.... X... .... X...'], { in: 'ABC', vol: 0.36 }),
      drum('hat', ['c.c. c.cc c.c. c.c.'], { vol: 0.24, pan: 0.25 }),
      drum('shaker', ['sSss sSss sSss sSss'], { min: 0.4, vol: 0.2, pan: -0.35 }),
      bass('bass', ['R... ..R. .F.. R.N.', 'R... ...R ..F. ..A.'], { vol: 0.72 }),
      comp('rhodes', ['C... ..c. .... c...', 'C... .... ..c. ....'], { lo: 57, hi: 74, dur: 3, vol: 0.5, pan: -0.15 }),
      pad('strings', { in: 'B', lo: 60, hi: 77, vol: 0.38 }),
      LEAD,
      lead2('vibes', { in: 'B', min: 0.3, vol: 0.4 }),
    ],
  },
  swing: {
    name: { en: 'Swing', sv: 'Swing' },
    bpm: [140, 176], mode: 'either', verb: 0.2, swing8: 0.9,
    prog: {
      major: {
        A: [['Imaj7', 'vi7', 'ii7', 'V7'], ['I6', 'VI7', 'ii7', 'V7'], ['I6', 'I7', 'IV6', 'iv6']],
        B: [['III7', 'VI7', 'II7', 'V7'], ['ii7', 'V7', 'I6', 'VI7']],
      },
      minor: {
        A: [['i6', 'iv7', 'i6', 'V7'], ['i6', 'iiø7 V7', 'i6', 'V7b9']],
        B: [['iv7', 'bVII7', 'bIIImaj7', 'bVImaj7'], ['iiø7', 'V7b9', 'i6', 'i6']],
      },
    },
    leads: ['trumpet', 'clarinet', 'sax'],
    parts: [
      drum('ride', ['R... R.r. R... R.r.'], { vol: 0.42, pan: 0.3 }),
      drum('hat', ['.... X... .... X...'], { vol: 0.24, pan: -0.3 }),
      drum('snare', ['.... .... .... ..x.', '.... ..x. .... ....'], { in: 'ABC', vol: 0.2, fill: '.... ..x. ..x. S...' }),
      drum('kick', ['k... .... .... ....'], { in: 'BC', vol: 0.3 }),
      part('walk', 'bass', { vol: 0.8 }),
      comp('piano', ['C... ..c. .... ....', '.... ..C. .... ..c.'], { lo: 57, hi: 72, dur: 2, vol: 0.42, pan: -0.15 }),
      { ...BRASS, min: 0.2, lo: 67, hi: 81 },
      LEAD, CRASH,
    ],
  },
  // -------------------------------------------------------------- bosses
  boss: {
    name: { en: 'Boss battle', sv: 'Bosstrid' },
    bpm: [132, 146], mode: 'minor', verb: 0.22, scale: 'harmonic',
    prog: {
      minor: {
        A: [['i', 'i', 'bVI', 'V7'], ['i', 'bII', 'i', 'V7'], ['i', 'iv', 'V7', 'i']],
        B: [['bVI', 'bVII', 'i', 'i'], ['iv', 'V7', 'i', 'bII'], ['bVI', 'iv', 'V7', 'V7']],
      },
    },
    leads: ['trumpet', 'fiddle', 'synthlead'],
    parts: [
      drum('taiko', ['T... ..t. T... t.t.'], { fill: 'T..t ..T. TtTt TTTT', vol: 0.5 }),
      drum('kick', ['K... ..K. K... ..K.'], { in: 'ABC', vol: 0.4 }),
      drum('snare', ['.... S... .... S...'], { in: 'BC', vol: 0.28, fill: 'ssss ssss SsSs SSSS' }),
      drum('hat', ['c.c. c.c. c.c. c.c.'], { in: 'ABC', min: 0.3, vol: 0.2, pan: 0.25 }),
      drum('timpani', ['t... .... .... .... | f... .... t... ....'], { in: 'BC', min: 0.3, vol: 0.4 }),
      bass('synthbass', ['R.R. R.R. R.R. A.R.', 'R..R ..R. R..R ..A.'], { vol: 0.55 }),
      arp('stringstab', ['1212 1313 1212 1414', '1213 1214 1213 4321'], { lo: 55, hi: 72, ring: 1, vol: 0.5 }),
      pad('choir', { in: 'BC', lo: 55, hi: 72, voices: 3, vol: 0.4 }),
      { ...BRASS, riffs: BOSS_RIFFS, in: 'iBC', min: 0.1, lo: 65, hi: 79 },
      LEAD, CRASH,
    ],
  },
  mega: {
    name: { en: 'Megaboss finale', sv: 'Megabossfinal' },
    bpm: [150, 160], mode: 'minor', verb: 0.3, scale: 'harmonic',
    prog: {
      minor: {
        A: [['i', 'bVI', 'bIII', 'bVII'], ['i', 'bVI', 'iv', 'V7']],
        B: [['bVI', 'bVII', 'i', 'i'], ['iv', 'bII', 'V7', 'V7']],
      },
    },
    leads: ['trumpet'],
    parts: [
      drum('taiko', ['T..t ..t. T..t t.t.'], { fill: 'T..t ..T. TtTt TTTT', vol: 0.5 }),
      drum('timpani', ['t... .... f... .... | t... .... t.t. f...'], { vol: 0.38 }),
      drum('kick', ['K... ..K. K... ..K.'], { in: 'ABC', vol: 0.38 }),
      drum('snare', ['.... S... .... S...'], { in: 'ABC', vol: 0.26, fill: 'ssss ssss SsSs SSSS' }),
      bass('synthbass', ['R.R. R.R. R.R. A.R.'], { vol: 0.55 }),
      arp('stringstab', ['1212 1313 1212 1414'], { lo: 55, hi: 72, ring: 1, vol: 0.45 }),
      pad('choir', { lo: 55, hi: 74, voices: 3, vol: 0.55 }),
      pad('strings', { in: 'BC', lo: 62, hi: 81, vol: 0.38 }),
      { ...BRASS, riffs: BOSS_RIFFS, in: 'iABC', min: 0, lo: 67, hi: 81 },
      LEAD, CRASH,
    ],
  },
};

/** Musical styles for each venue (levels in a band rotate through the list). */
const SCENE_STYLES = {
  garden: ['folk_waltz', 'pastoral'],
  livingroom: ['lofi', 'soft_pop'],
  cafe: ['bossa', 'cafe_jazz'],
  beach: ['reggae', 'calypso', 'surf'],
  gameroom: ['chiptune', 'funk'],
  woods: ['celtic', 'nordic'],
  jungle: ['tribal', 'afrobeat'],
  club: ['house', 'disco', 'electro'],
  lounge: ['smooth_jazz', 'swing'],
};
const SCENE_VERB = {
  garden: 0.24, livingroom: 0.14, cafe: 0.16, beach: 0.2, gameroom: 0.1,
  woods: 0.3, jungle: 0.24, club: 0.12, lounge: 0.18,
};

const LEAD_RANGE = {
  trumpet: [67, 84], trombone: [55, 72], sax: [60, 77], flute: [72, 91], violin: [67, 88],
  marimba: [64, 84], vibes: [62, 84], nylon: [60, 79], accordion: [64, 84], pluck: [62, 82],
  piano: [65, 86], rhodes: [62, 80], steelpan: [64, 84], kalimba: [64, 84], glock: [76, 96],
  harp: [64, 86], surf: [59, 79], organ: [62, 82], clav: [60, 79], chip: [69, 88],
  fiddle: [64, 86], whistle: [74, 93], clarinet: [58, 79], melodica: [64, 84], synthlead: [62, 82],
  stringstab: [67, 86],
};

const THEMES = {
  menu: {
    style: 'calypso', seed: 7, key: 5, minor: false, bpm: 116,
    title: { en: 'Krazy Kalaha Theme', sv: 'Krazy Kalaha-temat' },
  },
  demo: {
    style: 'funk', seed: 21, key: 2, minor: true, bpm: 104,
    title: { en: 'Sowing on Autopilot', sv: 'Sådd på autopilot' },
  },
  victory: {
    style: 'disco', seed: 99, key: 0, minor: false, bpm: 122, fanfare: true,
    title: { en: 'Full Store Fanfare', sv: 'Fanfar för fullt förråd' },
  },
  defeat: {
    style: 'lofi', seed: 13, key: 9, minor: true, bpm: 70,
    title: { en: 'Empty Pits Blues', sv: 'Tomma gropar-blues' },
  },
  credits: {
    style: 'swing', seed: 31, key: 10, minor: false, bpm: 152,
    title: { en: 'Thanks for Sowing', sv: 'Tack för att du sådde' },
  },
};

/** Informative list of the named tracks (plus 'level1'..'level40'). */
export const TRACKS = ['menu', 'demo', 'victory', 'defeat', 'credits', 'boss10', 'boss20', 'boss30', 'mega40',
  ...Array.from({ length: 40 }, (_, i) => `level${i + 1}`)];

/** One title per level (bosses at 10, 20, 30 and the megaboss at 40). */
const LEVEL_TITLES = [
  'Seeds in the Sunshine', 'Pit-a-Pat Pastures', 'First Sowing Waltz', 'Garden Gnome Gambit',
  'Slippers & Seed Pods', 'Sofa Sowing Session', 'Cushion Capture', 'Fireplace Pebbles',
  'Espresso Pits', 'Sticky Fingers Showdown', 'Cappuccino Count', 'Biscotti & Bebop Seeds',
  'Seashell Stores', 'Sand Pit Shuffle', 'Coconut Capture', 'Low Tide Leftovers',
  'Pixel Pebbles', 'Arcade Avalanche', 'Insert Seed to Continue', 'Encore! Encore!',
  'High Score Harvest', 'Acorn Jig', 'Mossy Mancala', 'Fiddler in the Fir Pits',
  'Moonlit Moss Pits', 'Vine Swing Sowing', 'Monkey Business in Pit Six', 'Canopy Capture Drums',
  'Parrot Steals the Store', 'Smoke over the Stores', 'Mirrorball Marbles', 'Dancefloor Avalanche',
  'Bass Drop in the Big Store', 'Four on the Floor, Four in a Pit', 'Velvet Seeds', 'Martini & Marbles',
  'Smooth Sowing After Midnight', 'Last Seed Swing', 'The Grand Store Ballroom', 'Seedstorm: The Final Sowing',
];

const KEY_EN = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const KEY_SV = ['C', 'Dess', 'D', 'Ess', 'E', 'F', 'Fiss', 'G', 'Ass', 'A', 'B', 'H'];

// ---------------------------------------------------------------------------
// Track definition (pure data, deterministic)
// ---------------------------------------------------------------------------

function describeSpec(spec) {
  if (spec.theme) return { id: `theme:${spec.theme}`, theme: spec.theme };
  const level = clamp(Math.round(spec.level || 1), 1, 40);
  const scene = (spec.scene && SCENE_STYLES[spec.scene]) ? spec.scene : sceneForLevel(level);
  return { id: `level:${level}:${scene}`, level, scene };
}

/** Style for a level: bosses get their own, other levels rotate within the venue. */
function styleForLevel(level, scene) {
  if (level === 40) return 'mega';
  if (level % 10 === 0) return 'boss';
  const pool = SCENE_STYLES[scene] || SCENE_STYLES.garden;
  const band = SCENE_BANDS.find((b) => b[2] === scene);
  const i = band && level >= band[0] && level <= band[1] ? level - band[0] : level;
  return pool[i % pool.length];
}

function buildDef(spec) {
  const d = describeSpec(spec);
  let styleId;
  let seed;
  let fixed = {};
  let title;
  if (d.theme) {
    fixed = THEMES[d.theme] || THEMES.menu;
    styleId = fixed.style;
    seed = fixed.seed;
    title = fixed.title;
  } else {
    seed = hashStr(`kalaha:${d.level}:${d.scene}`);
    styleId = styleForLevel(d.level, d.scene);
    const t = LEVEL_TITLES[d.level - 1];
    title = { en: t, sv: t };
  }
  const st = STYLES[styleId];
  const rng = rngFrom(seed);
  const modes = Object.keys(st.prog);
  let minor = st.mode === 'minor' || (st.mode === 'either' && rng() < 0.5);
  if (fixed.minor !== undefined) minor = fixed.minor;
  if (!st.prog[minor ? 'minor' : 'major']) minor = modes[0] === 'minor';
  // keys walk round the circle of fifths level by level (with a random start
  // per style) so neighbouring levels never share a key
  let tonic = Math.floor(rng() * 12);
  if (d.level) tonic = mod12(tonic + d.level * 7);
  if (fixed.key !== undefined) tonic = fixed.key;
  let bpm = fixed.bpm || Math.round(st.bpm[0] + (st.bpm[1] - st.bpm[0]) * rng());
  if (d.level && styleId === 'boss') bpm += Math.round(d.level / 5); // each boss a little hotter
  const progs = st.prog[minor ? 'minor' : 'major'];
  const progA = parseProg(pick(rng, progs.A), tonic);
  const progB = parseProg(pick(rng, progs.B), tonic);
  const progC = rng() < 0.5 ? progA : parseProg(pick(rng, progs.A), tonic);
  let scaleName = st.scale || (minor ? 'minor' : 'major');
  if (st.scale === 'mixo' || st.scale === 'dorian') scaleName = minor ? 'dorian' : 'mixo';
  const bar = st.bar || 16;
  const intro = st.leadPool === 'slow' ? 2 : 4;
  const form = [
    { type: 'i', bars: intro, chords: progA },
    { type: 'A', bars: 8, chords: progA },
    { type: 'B', bars: 8, chords: progB },
    { type: 'A', bars: 8, chords: progA },
    { type: 'C', bars: styleId === 'mega' ? 8 : 4, chords: progC },
    { type: 'B', bars: 8, chords: progB },
  ];
  if (fixed.fanfare) form[0] = { type: 'i', bars: 2, chords: parseProg(['I', 'V7'], tonic) };
  const leadInst = pick(rng, st.leads);
  const trim = Math.pow(10, (STYLE_TRIM[styleId] || 0) / 20); // per-style loudness match
  const parts = st.parts.map((p, i) => {
    const q = { ...p, idx: i, vol: p.vol * trim };
    if (q.kind === 'lead' && !q.fixed) q.inst = leadInst;
    if (q.kind === 'stab') q.riffChoice = Math.floor(rng() * 1000);
    return q;
  });
  if (fixed.fanfare) {
    parts.push(part('stab', 'brass', {
      riffs: [FANFARE], riffChoice: 0, in: 'i', lo: 72, hi: 84, vol: 0.6 * trim, idx: parts.length,
    }));
  }
  const styleName = st.name;
  const tuneR = rng();
  return {
    id: d.id, styleId, seed, tonic, minor, bpm, form, parts, bar,
    beat: st.beat || 4,
    swing8: st.swing8 || 0,
    swing16: st.swing16 || 0,
    leadPool: st.leadPool || 'fast',
    scale: SCALES[scaleName].map((x) => mod12(x + tonic)), // pitch classes
    tonicChord: parseChord(minor ? 'i' : 'I', tonic),
    verb: d.scene ? (SCENE_VERB[d.scene] + st.verb) / 2 : st.verb,
    level: d.level || null,
    scene: d.scene || null,
    tune: {
      conga: 190 + tuneR * 60,
      bell: 520 + rng() * 120,
      djembe: 290 + rng() * 70,
    },
    info: {
      title: d.theme ? { ...title } : { en: `${title.en} – ${styleName.en}`, sv: `${title.sv} – ${styleName.sv}` },
      name: { ...title },
      style: styleId,
      styleName,
      bpm,
      meter: bar === 12 ? (st.beat === 6 ? '6/8' : '3/4') : '4/4',
      key: `${KEY_EN[tonic]} ${minor ? 'minor' : 'major'}`,
      keyName: {
        en: `${KEY_EN[tonic]} ${minor ? 'minor' : 'major'}`,
        sv: `${minor ? KEY_SV[tonic].toLowerCase() : KEY_SV[tonic]}-${minor ? 'moll' : 'dur'}`,
      },
      leadInstrument: leadInst,
    },
  };
}

/** Per-style loudness trim in dB (measured with OfflineAudioContext renders). */
const STYLE_TRIM = {
  folk_waltz: 3.5, pastoral: 0.7, lofi: 0, soft_pop: 1.8, bossa: -2.6, cafe_jazz: 2.6,
  reggae: 1.9, calypso: -0.3, surf: 0.5, chiptune: 5.5, funk: 3, celtic: 0.6, nordic: 3,
  tribal: 0.2, afrobeat: 2.5, house: -2.7, disco: -0.8, electro: 0.8, smooth_jazz: 0.2, swing: 3.2,
  boss: -1.3, mega: -2.2,
};

// ---------------------------------------------------------------------------
// Melody generation
// ---------------------------------------------------------------------------

/** Notes for a lead part over one section: [{step, midi, len, vel}]. */
function genLead(def, sec, range, rng) {
  const [lo, hi] = range;
  const B = def.bar;
  const H = B / 2;
  const pool = LEAD_RHYTHMS[def.leadPool] || LEAD_RHYTHMS.fast;
  const motifA = pick(rng, pool);
  const motifB = pick(rng, pool);
  const cad = pick(rng, CADENCES[def.leadPool] || CADENCES.fast);
  const plan = sec.bars >= 8 ? [motifA, motifA, motifB, cad] : [motifA, cad];
  const P2 = 2 * B; // a phrase is two bars
  const notes = [];
  let m = nearestIn(Math.round((lo + hi) / 2 + (rng() - 0.5) * 4), def.tonicChord.pcs);
  let dir = rng() < 0.5 ? 1 : -1;
  let firstMoves = null;
  plan.forEach((rhythm, phrase) => {
    const base = phrase * P2;
    const moves = [];
    let k = 0;
    for (let s = 0; s < P2; s++) {
      if (rhythm[s] !== 'x') continue;
      let len = 1;
      while (s + len < P2 && rhythm[s + len] === '-') len++;
      const abs = base + s;
      const ch = sec.chords[Math.floor(abs / H) % sec.chords.length];
      const pcs = chordScale(def.scale, ch);
      const strong = s % H === 0 || len >= 4;
      const last = phrase === plan.length - 1 && !rhythm.slice(s + 1).includes('x');
      let step;
      if (phrase === 1 && firstMoves && k < firstMoves.length) step = firstMoves[k]; // sequence
      else {
        if (rng() < 0.2 || m > hi - 3 || m < lo + 3) dir = m > (lo + hi) / 2 ? -1 : 1;
        step = dir * (rng() < 0.7 ? 1 : 2);
        if (rng() < 0.12) step = 0;
      }
      moves.push(step);
      m = fitRange(scaleStep(m, step, pcs), pcs, lo, hi);
      if (strong) m = fitRange(nearestIn(m, ch.pcs), ch.pcs, lo, hi);
      if (last) m = fitRange(nearestIn(m, [ch.root]), [ch.root], lo, hi);
      notes.push({ step: abs, midi: m, len, vel: strong ? 0.95 : 0.8 });
      k++;
    }
    if (phrase === 0) firstMoves = moves;
  });
  return notes;
}

/** Section riff over one section: [{step, notes[], len}]. */
function genRiff(def, sec, riff, lo, hi, rng) {
  const B = def.bar;
  const H = B / 2;
  const total = sec.bars * B;
  const hits = [];
  let top = Math.round((lo + hi) / 2);
  for (let s = 0; s < total; s++) {
    const c = riff[s % riff.length];
    if (c !== 'X' && c !== 'L') continue;
    let len = c === 'X' ? 1.5 : 1;
    if (c === 'L') while (s + len < total && riff[(s + len) % riff.length] === '-') len++;
    // anticipated hits on the last eighth of a half-bar take the next chord
    const ah = (s % H) >= H - 2 ? s + 2 : s;
    const ch = sec.chords[Math.floor(ah / H) % sec.chords.length];
    top = fitRange(nearestIn(top + Math.round((rng() - 0.5) * 5), ch.pcs), ch.pcs, lo, hi);
    const v = [top];
    let x = top;
    for (let k = 0; k < 2; k++) { // two chord tones below the top voice
      x -= 1;
      while (!ch.pcs.includes(mod12(x))) x -= 1;
      v.push(x);
    }
    v.push(top - 12); // the low section doubles the melody an octave down
    hits.push({ step: s, notes: v, len });
  }
  return hits;
}

// ---------------------------------------------------------------------------
// Track runtime
// ---------------------------------------------------------------------------

class Track {
  constructor(def, start) {
    const ctx = ctxOrNull();
    const b = buses();
    this.ctx = ctx;
    this.def = def;
    this.tune = def.tune;
    this.B = def.bar;
    this.H = def.bar / 2;
    this.stepDur = 60 / def.bpm / 4;
    this.t0 = start;
    this.nextTime = start;
    this.si = 0; // section index
    this.ss = 0; // step within section
    this.pass = 0;
    this.stopAt = Infinity;
    this.rng = rngFrom(def.seed ^ 0xabcdef);
    this.chordNow = def.tonicChord;
    this.intensity = 0.5;

    this.fade = ctx.createGain();
    this.fade.gain.value = 0;
    this.fade.connect(b.musicBus);
    const send = ctx.createGain();
    send.gain.value = def.verb;
    const hp = ctx.createBiquadFilter(); // keep bass and kick out of the reverb
    hp.type = 'highpass';
    hp.frequency.value = 320;
    this.fade.connect(hp).connect(send).connect(b.musicVerbIn);
    this.graph = [this.fade, hp, send];

    this.parts = def.parts.map((p) => {
      const g = ctx.createGain();
      g.gain.value = p.vol;
      const pan = ctx.createStereoPanner();
      pan.pan.value = p.pan || 0;
      g.connect(pan).connect(this.fade);
      this.graph.push(g, pan);
      return { ...p, bus: g, prev: null, top: null, last: null, lastSym: null, cache: new Map() };
    });
  }

  fadeTo(target, sec) {
    const ctx = ctxOrNull();
    const p = this.fade.gain;
    const now = ctx.currentTime;
    const from = p.value;
    p.cancelScheduledValues(now);
    const n = 32;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = i / (n - 1);
      // equal-power: sin for fade-in, cos for fade-out
      const shape = target > from ? Math.sin(x * Math.PI / 2) : 1 - Math.cos(x * Math.PI / 2);
      curve[i] = from + (target - from) * shape;
    }
    p.setValueAtTime(from, now);
    p.setValueCurveAtTime(curve, now + 0.001, sec);
  }

  /** Index of the section after si (the intro is not repeated). */
  nextSi(si) {
    return si + 1 < this.def.form.length ? si + 1 : 1;
  }

  /** Chord at `ahead` steps from the current position. */
  chordAhead(ahead) {
    let si = this.si;
    let s = this.ss + ahead;
    while (s >= this.def.form[si].bars * this.B) {
      s -= this.def.form[si].bars * this.B;
      si = this.nextSi(si);
    }
    const ch = this.def.form[si].chords;
    return ch[Math.floor(s / this.H) % ch.length];
  }

  scheduleUntil(limit) {
    const ctx = ctxOrNull();
    // If the timer was starved (e.g. background tab), jump forward on the grid
    // instead of firing a burst of late notes.
    if (this.nextTime < ctx.currentTime - 0.05) {
      const missed = Math.ceil((ctx.currentTime - this.nextTime) / this.stepDur);
      for (let i = 0; i < missed; i++) this.advance();
    }
    while (this.nextTime < limit && this.nextTime < this.stopAt) {
      this.playStep(this.nextTime);
      this.advance();
    }
  }

  advance() {
    this.nextTime += this.stepDur;
    this.ss++;
    if (this.ss >= this.def.form[this.si].bars * this.B) {
      this.ss = 0;
      const nsi = this.nextSi(this.si);
      if (nsi <= this.si) this.pass++;
      this.si = nsi;
    }
  }

  playStep(grid) {
    const sec = this.def.form[this.si];
    const s = this.ss;
    const lastBar = Math.floor(s / this.B) === sec.bars - 1;
    this.chordNow = sec.chords[Math.floor(s / this.H) % sec.chords.length];
    // swing: late off-beat eighths (jazz) or sixteenths (lo-fi, funk, reggae)
    let time = grid;
    if (this.def.swing8 && s % 4 === 2) time += this.def.swing8 * this.stepDur * 0.667;
    else if (this.def.swing16 && s % 2 === 1) time += this.def.swing16 * this.stepDur * 0.333;
    for (const p of this.parts) {
      if (!p.in.includes(sec.type) || this.intensity < p.min) continue;
      if (p.once && s >= this.B) continue;
      switch (p.kind) {
        case 'drum': this.drum(p, s, lastBar, time); break;
        case 'bass': this.bass(p, s, time); break;
        case 'walk': this.walk(p, s, time); break;
        case 'arp': this.arp(p, s, time); break;
        case 'comp': this.comp(p, s, time); break;
        case 'strum': this.strum(p, s, time); break;
        case 'pad': this.pad(p, sec, s, time); break;
        case 'stab': this.stab(p, sec, s, time); break;
        case 'lead': this.lead(p, sec, s, time); break;
        default: break;
      }
    }
  }

  /** Pattern character for step s, honouring variants and fills. */
  charAt(p, s, lastBar) {
    if (lastBar && p.fill) return p.fill[s % this.B];
    const pats = p.pats;
    const pt = pats[(this.pass + this.si) % pats.length];
    return pt[s % pt.length];
  }

  /** Humanised time and velocity. */
  human(t, accent) {
    const ctx = ctxOrNull();
    const jitter = (this.rng() + this.rng() - 1) * 0.005;
    const vel = (accent ? 1 : 0.72) * (0.92 + this.rng() * 0.14);
    return [Math.max(ctx.currentTime, t + jitter), vel];
  }

  drum(p, s, lastBar, time) {
    const c = this.charAt(p, s, lastBar);
    if (c === '.') return;
    if (p.prob !== undefined && this.rng() > p.prob) return;
    const lc = c.toLowerCase();
    let [t, vel] = this.human(time, c !== lc);
    if (p.prob !== undefined) vel *= 0.3 + this.rng() * 0.7;
    if (!playKit(p.bus, t, p.inst, lc, vel, this)) DRUMS[p.inst](p.bus, t, lc, vel, this);
  }

  /** Steps until the next onset in the part's pattern (for legato lengths). */
  gap(p, s, max = 16) {
    const pt = p.pats[(this.pass + this.si) % p.pats.length];
    let n = 1;
    while (n < max && pt[(s + n) % pt.length] === '.') n++;
    return n;
  }

  bass(p, s, time) {
    const c = this.charAt(p, s, false);
    if (c === '.') return;
    const now = this.chordAhead(0);
    const toBar = this.B - (s % this.B);
    const next = this.chordAhead(toBar);
    let m;
    switch (c) {
      case 'N': m = bassRoot(next.root); break;
      case 'n': m = bassRoot(next.pcs[2]); break;
      case 'F': m = bassRoot(now.pcs[2]); break;
      case 'T': m = bassRoot(now.pcs[1]); break;
      case 'O': m = bassRoot(now.root) + 12; break;
      case 'A': m = bassRoot(next.root) - 1; break;
      default: m = bassRoot(now.root);
    }
    const [t, vel] = this.human(time, c === 'N' || c === 'R');
    const dur = this.gap(p, s) * this.stepDur * 0.92;
    INSTRUMENTS[p.inst](p.bus, t, m, vel, Math.min(dur, 1.6));
  }

  /** Jazz walking bass: one note per beat, chord tones, approach notes. */
  walk(p, s, time) {
    if (s % 4) return;
    const now = this.chordAhead(0);
    const nx = this.chordAhead(4);
    const beat = (s % this.B) / 4;
    const lastBeat = beat === this.B / 4 - 1;
    const near = (pc, ref) => {
      const a = bassRoot(pc);
      const b = a + 12;
      return Math.abs(b - ref) < Math.abs(a - ref) ? b : a;
    };
    let m;
    if (p.last === null || p.lastSym !== now.sym) {
      m = p.last === null ? bassRoot(now.root) : near(now.root, p.last);
    } else if (nx.sym !== now.sym || lastBeat) {
      const target = near(nx.root, p.last);
      // chromatic approach from below or above, sometimes a whole step above
      const r = this.rng();
      m = target + (r < 0.4 ? -1 : r < 0.8 ? 1 : 2);
    } else {
      const pcs = this.rng() < 0.6 ? now.pcs : chordScale(this.def.scale, now);
      const dir = p.last > 45 ? -1 : p.last < 35 ? 1 : (this.rng() < 0.5 ? -1 : 1);
      m = scaleStep(p.last, dir, pcs);
    }
    m = clamp(m, 28, 52);
    p.last = m;
    p.lastSym = now.sym;
    const [t, vel] = this.human(time, beat === 0);
    INSTRUMENTS[p.inst](p.bus, t, m, vel * 0.95, this.stepDur * 3.7);
  }

  /** Chord for a comping hit: hits on the last eighth of a half-bar anticipate. */
  compChord(s) {
    const r = s % this.H;
    return this.chordAhead(r >= this.H - 2 ? this.H - r : 0);
  }

  arp(p, s, time) {
    const c = this.charAt(p, s, false);
    if (c === '.') return;
    const ch = this.compChord(s);
    const v = voicing(ch, p.lo, p.hi, 4, p.prev);
    p.prev = v;
    let m;
    if (c === 'b') m = bassRoot(ch.root) + 12;
    else if (c === 'f') m = bassRoot(ch.pcs[2]) + 12;
    else m = v[(Number(c) - 1) % v.length];
    const [t, vel] = this.human(time, s % this.H === 0);
    INSTRUMENTS[p.inst](p.bus, t, m, vel, (p.ring || 2) * this.stepDur);
  }

  comp(p, s, time) {
    const c = this.charAt(p, s, false);
    if (c === '.') return;
    const ch = this.compChord(s);
    const [t, vel] = this.human(time, c === 'C' || c === 'B' || c === 'F');
    const dur = (p.dur || this.gap(p, s, 8)) * this.stepDur * 0.9;
    const lc = c.toLowerCase();
    if (lc === 'b' || lc === 'f') {
      const bm = bassRoot(lc === 'b' ? ch.root : ch.pcs[2]) + 12;
      INSTRUMENTS[p.inst](p.bus, t, bm, vel, dur * 1.5);
      if (c === lc) return; // bass note only
    }
    const v = voicing(ch, p.lo, p.hi, 4, p.prev);
    p.prev = v;
    v.forEach((m, i) => INSTRUMENTS[p.inst](p.bus, t + i * 0.006, m, vel * 0.75, dur));
  }

  /** Guitar strum: D down, U up, x muted chuck. */
  strum(p, s, time) {
    const c = this.charAt(p, s, false);
    if (c === '.') return;
    const ch = this.compChord(s);
    const v = [bassRoot(ch.root) + 12, ...voicing(ch, p.lo + 5, p.hi, 4, p.prev)];
    p.prev = v.slice(1);
    const [t, vel] = this.human(time, c === 'D');
    if (c === 'x') {
      hiss(p.bus, t, 'bandpass', 1800, 0.9, 0.018, vel * 0.5);
      v.slice(1, 4).forEach((m, i) => INSTRUMENTS[p.inst](p.bus, t + i * 0.004, m, vel * 0.35, 0.03));
      return;
    }
    const order = c === 'D' ? v : v.slice(1).reverse();
    const dur = this.stepDur * (c === 'D' ? 3 : 1.6);
    order.forEach((m, i) => INSTRUMENTS[p.inst](p.bus, t + i * 0.011, m, vel * (c === 'D' ? 0.8 : 0.55), dur));
  }

  pad(p, sec, s, time) {
    const H = this.H;
    if (s % H !== 0) return;
    const ch = this.chordAhead(0);
    const prevCh = s ? sec.chords[(s / H - 1) % sec.chords.length] : null;
    if (prevCh && prevCh.sym === ch.sym && s % (2 * this.B) !== 0) return; // re-voice only on changes
    let len = H;
    while (len < 4 * H && this.chordAhead(len).sym === ch.sym && s + len < sec.bars * this.B) len += H;
    const v = voicing(ch, p.lo, p.hi, p.voices || 4, p.prev);
    p.prev = v;
    v.forEach((m) => INSTRUMENTS[p.inst](p.bus, time, m, 0.8, len * this.stepDur));
  }

  /** Cached per-section generated material (lead lines, riffs). */
  material(p, sec, make) {
    const key = `${this.si}:${this.pass % 3}`;
    let m = p.cache.get(key);
    if (!m) {
      m = make(rngFrom(this.def.seed ^ (this.si * 7919) ^ (this.pass % 3) * 104729 ^ p.idx));
      p.cache.set(key, m);
    }
    return m;
  }

  stab(p, sec, s, time) {
    const hits = this.material(p, sec, (rng) => {
      const riffs = p.riffs;
      const riff = riffs[(p.riffChoice + this.si + this.pass) % riffs.length];
      return genRiff(this.def, sec, riff, p.lo, p.hi, rng);
    });
    for (const h of hits) {
      if (h.step !== s) continue;
      const [t, vel] = this.human(time, true);
      const dur = h.len * this.stepDur * 0.9;
      h.notes.forEach((m, i) => {
        const inst = p.inst === 'brass' ? (m >= 65 ? 'trumpet' : 'trombone') : p.inst;
        INSTRUMENTS[inst](p.bus, t + i * 0.003, m, vel * (i ? 0.7 : 0.9), dur);
      });
    }
  }

  lead(p, sec, s, time) {
    // The main lead rests on every third pass of A sections: room for the band.
    if (!p.fixed && sec.type === 'A' && this.pass % 3 === 2) return;
    const notes = this.material(p, sec, (rng) => genLead(this.def, sec, LEAD_RANGE[p.inst] || [64, 84], rng));
    for (const n of notes) {
      if (n.step !== s) continue;
      const [t, vel] = this.human(time, n.vel > 0.9);
      INSTRUMENTS[p.inst](p.bus, t, n.midi, vel * n.vel, n.len * this.stepDur * 0.92);
    }
  }

  dispose() {
    this.graph.forEach((n) => n.disconnect());
    this.parts.forEach((p) => {
      p.bus.disconnect();
    });
  }
}
// ---------------------------------------------------------------------------
// Player / scheduler
// ---------------------------------------------------------------------------

const PLAYER = {
  tracks: [],
  current: null,
  intensity: 0.5,
  timer: null,
  pending: null,
  waiting: false,
};

function tick() {
  PLAYER.timer = null;
  const ctx = ctxOrNull();
  if (!ctx) return;
  pump(ctx.currentTime + LOOKAHEAD);
  if (PLAYER.tracks.length && !isOffline()) PLAYER.timer = setTimeout(tick, TICK_MS);
}

function pump(limit) {
  const ctx = ctxOrNull();
  if (PLAYER.current && PLAYER.current.ctx !== ctx) PLAYER.current = null; // context was replaced
  // free tracks whose fade-out (and reverb tail) is over
  PLAYER.tracks = PLAYER.tracks.filter((tr) => {
    if (tr.ctx !== ctx || tr.stopAt + 3 < ctx.currentTime) {
      tr.dispose();
      return false;
    }
    return true;
  });
  for (const tr of PLAYER.tracks) {
    tr.intensity = PLAYER.intensity;
    tr.scheduleUntil(limit);
  }
}

function ensureTimer() {
  if (!PLAYER.timer && !isOffline()) PLAYER.timer = setTimeout(tick, TICK_MS);
}

function stopTrack(tr, sec) {
  const ctx = ctxOrNull();
  if (!tr || tr.stopAt !== Infinity) return;
  tr.fadeTo(0, Math.max(0.05, sec));
  tr.stopAt = ctx.currentTime + Math.max(0.05, sec);
}

/**
 * Start the music for a level/scene or a theme, crossfading from whatever is
 * playing. Calling again with the same spec keeps the current track running.
 * Before the audio is unlocked the request is remembered and starts on unlock.
 */
export function playMusic(spec = {}) {
  const ctx = ctxOrNull();
  if (!ctx) {
    PLAYER.pending = spec;
    if (!PLAYER.waiting) {
      PLAYER.waiting = true;
      onUnlock(() => {
        PLAYER.waiting = false;
        if (PLAYER.pending) playMusic(PLAYER.pending);
      });
    }
    return;
  }
  PLAYER.pending = null;
  if (PLAYER.current && PLAYER.current.ctx !== ctx) PLAYER.current = null;
  const { id } = describeSpec(spec);
  if (PLAYER.current && PLAYER.current.def.id === id && PLAYER.current.stopAt === Infinity) return;
  ensureKit(ctx);
  const def = buildDef(spec);
  const hadMusic = !!PLAYER.current;
  stopTrack(PLAYER.current, CROSSFADE);
  const tr = new Track(def, ctx.currentTime + 0.05);
  tr.fadeTo(1, hadMusic ? CROSSFADE : 0.4);
  PLAYER.current = tr;
  PLAYER.tracks.push(tr);
  pump(ctx.currentTime + LOOKAHEAD);
  ensureTimer();
}

/** Fade the music out. */
export function stopMusic(fadeSec = 1) {
  PLAYER.pending = null;
  if (!ctxOrNull()) return;
  stopTrack(PLAYER.current, fadeSec);
  PLAYER.current = null;
}

/** 0..1: higher intensity adds percussion, horn and counter-melody layers. */
export function setIntensity(x) {
  PLAYER.intensity = clamp(Number(x) || 0, 0, 1);
}

/** 0..1 pulse on every beat (stronger on the downbeat) for visuals. */
export function getBeat() {
  const ctx = ctxOrNull();
  const tr = PLAYER.current;
  if (!ctx || !tr) return 0;
  const t = ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0);
  if (t < tr.t0) return 0;
  const beatDur = tr.stepDur * tr.def.beat;
  const beats = (t - tr.t0) / beatDur;
  const phase = beats - Math.floor(beats);
  const down = Math.floor(beats) % Math.max(1, tr.B / tr.def.beat) === 0 ? 1 : 0.7;
  return down * Math.exp(-phase * 5);
}

/** Description of the playing track, or null. */
export function currentTrackInfo() {
  const tr = PLAYER.current || (PLAYER.pending && { def: buildDef(PLAYER.pending) });
  return tr ? { ...tr.def.info } : null;
}

/**
 * Testing / offline rendering: schedule everything up to context time
 * `until` synchronously (the timer does not run for OfflineAudioContext).
 */
export function scheduleMusicUntil(until) {
  if (ctxOrNull()) pump(until);
}

/** Resolves when the percussion sample cache is ready (tests, offline renders). */
export function musicReady() {
  const ctx = ctxOrNull();
  return ctx ? ensureKit(ctx) : Promise.resolve();
}

/** Track metadata without playing it (for level select screens, tests). */
export function describeTrack(spec) {
  return { ...buildDef(spec).info };
}

// Synth voices shared with the sound effects.
export { tone, hiss, scrape, metal, knock };
