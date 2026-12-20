// Developer page for auditioning music tracks and sound effects.
//
// Also exposes window.audioLab for automated checks (Playwright):
//   await audioLab.renderTrack({ level: 7 }, 20)   → { peak, rms, rawPeak, ... }
//   await audioLab.renderSfx('sow', { i: 3 })      → { peak, rms, ... }
// Both render into an OfflineAudioContext through the real mixer.
import { audio, useContext, buses } from '../js/audio/engine.js';
import {
  playMusic, stopMusic, setIntensity, getBeat, currentTrackInfo, describeTrack,
  scheduleMusicUntil, musicReady,
} from '../js/audio/music.js';
import { sfx, SFX_NAMES } from '../js/audio/sfx.js';

const $ = (id) => document.getElementById(id);

function button(parent, label, onClick, title = '') {
  const b = document.createElement('button');
  b.textContent = label;
  if (title) b.title = title;
  b.addEventListener('click', onClick);
  parent.appendChild(b);
  return b;
}

const showInfo = () => {
  const i = currentTrackInfo();
  $('info').textContent = i ? JSON.stringify(i, null, 2) : '–';
};

['menu', 'demo', 'victory', 'defeat', 'credits'].forEach((theme) => button($('themes'), theme, async () => {
  await audio().unlock();
  playMusic({ theme });
  showInfo();
}));
for (let level = 1; level <= 40; level++) {
  const info = describeTrack({ level });
  button($('levels'), String(level), async () => {
    await audio().unlock();
    playMusic({ level });
    showInfo();
  }, `${info.title.en} (${info.key}, ${info.bpm} bpm)`);
}

const OPTS = {
  pick: { n: 5 }, capture: { n: 8 }, score: { points: 15 }, tick: {}, countdown: {},
};
SFX_NAMES.forEach((name) => button($('sfx'), name, async () => {
  await audio().unlock();
  sfx(name, OPTS[name] || {});
}));
button($('sfx'), '▶ sowing run ×8', async () => {
  await audio().unlock();
  sfx('pick', { n: 8 });
  for (let i = 0; i < 8; i++) {
    setTimeout(() => sfx(i === 7 ? 'store' : 'sow', { i, n: 8 }), 260 + i * 140);
  }
});

$('unlock').addEventListener('click', () => audio().unlock());
$('stop').addEventListener('click', () => stopMusic(1));
$('mvol').addEventListener('input', (e) => audio().setMusicVolume(Number(e.target.value)));
$('svol').addEventListener('input', (e) => audio().setSfxVolume(Number(e.target.value)));
$('int').addEventListener('input', (e) => setIntensity(Number(e.target.value)));
$('mute').addEventListener('change', (e) => audio().setMuted(e.target.checked));

(function pulse() {
  const b = getBeat();
  $('beat').style.transform = `scale(${0.6 + b * 0.6})`;
  $('beat').style.opacity = String(0.4 + b * 0.6);
  requestAnimationFrame(pulse);
}());

// ---------------------------------------------------------------------------
// Offline rendering for automated checks
// ---------------------------------------------------------------------------

const RATE = 44100;

/** Peak / RMS statistics of a rendered buffer (ignoring the first `skip` s). */
function stats(buf, skip = 0) {
  const L = buf.getChannelData(0);
  const R = buf.getChannelData(1);
  const i0 = Math.floor(skip * buf.sampleRate);
  let peak = 0;
  let sum = 0;
  let clipped = 0;
  for (let i = i0; i < L.length; i++) {
    const a = Math.abs(L[i]);
    const b = Math.abs(R[i]);
    peak = Math.max(peak, a, b);
    if (a >= 0.999 || b >= 0.999) clipped++;
    sum += L[i] * L[i] + R[i] * R[i];
  }
  const n = Math.max(1, (L.length - i0) * 2);
  const rms = Math.sqrt(sum / n);
  // loudness in 400 ms windows (median) as a rough "perceived level"
  const w = Math.floor(0.4 * buf.sampleRate);
  const wins = [];
  for (let s = i0; s + w <= L.length; s += w) {
    let e = 0;
    for (let i = s; i < s + w; i++) e += L[i] * L[i] + R[i] * R[i];
    wins.push(Math.sqrt(e / (2 * w)));
  }
  wins.sort((a, b) => a - b);
  const med = wins.length ? wins[wins.length >> 1] : 0;
  const db = (x) => (x > 0 ? Math.round(200 * Math.log10(x)) / 10 : -Infinity);
  return { peak: Math.round(peak * 1000) / 1000, peakDb: db(peak), rmsDb: db(rms), medianDb: db(med), clipped };
}

/**
 * Render a music track offline. raw: bypass the master compressor/limiter, to
 * see the true headroom of the mix.
 */
async function renderTrack(spec, seconds = 20, { raw = false, intensity = 0.5 } = {}) {
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE);
  useContext(ctx);
  if (raw) {
    const b = buses();
    b.master.disconnect();
    b.master.connect(ctx.destination);
  }
  setIntensity(intensity);
  await musicReady();
  playMusic(spec);
  scheduleMusicUntil(seconds);
  const info = currentTrackInfo();
  const buf = await ctx.startRendering();
  stopMusic(0);
  return { ...stats(buf, 1.5), title: info.title.en, style: info.style, key: info.key, bpm: info.bpm };
}

/** Render one sound effect offline (through the master chain). */
async function renderSfx(name, opts = {}, seconds = 4, { raw = false } = {}) {
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE);
  useContext(ctx);
  if (raw) {
    const b = buses();
    b.master.disconnect();
    b.master.connect(ctx.destination);
  }
  sfx(name, opts);
  const buf = await ctx.startRendering();
  return { name, ...stats(buf, 0) };
}

/** A sowing run: many rapid 'sow' calls. */
async function renderSowRun(n = 12, gap = 0.08, seconds = 3) {
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE);
  useContext(ctx);
  // sfx() schedules at currentTime, so suspend/resume the offline clock
  for (let i = 0; i < n; i++) {
    ctx.suspend(0.05 + i * gap).then(() => {
      sfx('sow', { i, n });
      ctx.resume();
    });
  }
  const buf = await ctx.startRendering();
  return { name: 'sow-run', ...stats(buf, 0) };
}

window.audioLab = { renderTrack, renderSfx, renderSowRun, describeTrack, SFX_NAMES };
