// Menus and the campaign flow: title, new campaign, level map, quick match,
// top 10, settings, help, pause and results. Each screen is plain HTML built
// from templates; user-supplied text always goes through esc().

import { t, tr, getLang, LANGS, flagSVG } from '../i18n.js';
import { settings, setSetting, resetSettings, keys, bindKey, keyLabel, DEFAULT_KEYS, THEMES, applyTheme } from '../settings.js';
import { app, esc, retext, setScene, showBoard, getBoard, toast, sleep, closeSheet, showSheet, confetti, preload3D } from '../app.js';
import { runMatch } from '../game.js';
import * as C from '../engine/campaign.js';
import { VARIANT_IDS, VARIANTS } from '../engine/rules.js';
import { warmUp } from '../engine/ai.js';
import { BOARD_SKIN_IDS, SEED_SKIN_IDS, seedSprite, seedColor, boardTexture } from '../render/materials.js';
import { boardDiagram } from './diagram.js';
import { SURFACES, SURFACE_IDS } from '../render/surfaces.js';
import { SCENES, sceneThumbnail } from '../art/scenes.js';
import { portraitSVG, opponentForLevel } from '../art/characters.js';
import { playCinematic } from '../art/cinematics.js';
import { playMusic, currentTrackInfo } from '../audio/music.js';
import { audio } from '../audio/engine.js';
import { sfx } from '../audio/sfx.js';
import { getScores, submitScore } from '../api.js';
import { inArcade, exitToArcade } from '../arcade.js';

const $ = (id) => document.getElementById(id);
const RUN_KEY = 'kk.run.v1';
const SKILLS = C.SKILLS;

// ------------------------------------------------------------ screen plumbing
function mount(name, html, o = {}) {
  closeSheet();
  const root = $('screen');
  root.innerHTML = '';
  const el = document.createElement('div');
  el.className = 'scr' + (o.dim ? ' dim' : '');
  el.innerHTML = typeof html === 'function' ? html() : html;
  root.appendChild(el);
  // after a change of language: the screen's own redraw, else new texts from html()
  const redraw = o.redraw || (() => retext(el, html()));
  app.screen = { name, el, redraw, onBack: o.onBack || null, onAction: o.onAction || null };
  el.addEventListener('click', (e) => { if (e.target.closest('button')) sfx('click'); });
  const first = el.querySelector('[autofocus], .btn.primary, button');
  if (first && !o.noFocus) setTimeout(() => first.focus({ preventScroll: true }), 30);
  return el;
}

export function clearScreen() {
  $('screen').innerHTML = '';
  app.screen = null;
}

function seg(name, options, value) {
  return `<div class="seg" data-seg="${name}">${options.map(([v, label]) => `<button type="button" data-v="${esc(v)}" class="${String(v) === String(value) ? 'on' : ''}">${esc(label)}</button>`).join('')}</div>`;
}

function wireSegs(el, onChange) {
  el.querySelectorAll('[data-seg]').forEach((s) => s.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-v]');
    if (!b) return;
    s.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    onChange(s.dataset.seg, b.dataset.v);
  }));
}

// ------------------------------------------------------------ campaign storage
export function loadRun() {
  try { const r = JSON.parse(localStorage.getItem(RUN_KEY) || 'null'); return r && !r.over ? r : null; } catch { return null; }
}
function saveRun(run) { try { localStorage.setItem(RUN_KEY, JSON.stringify(run)); } catch { /* ignore */ } }
function clearRun() { try { localStorage.removeItem(RUN_KEY); } catch { /* ignore */ } }

const avatars = () => app.roster.filter((r) => r.kind === 'player');
const regulars = () => app.roster.filter((r) => r.kind === 'regular');

// ------------------------------------------------------------ title
export function titleScreen() {
  showBoard(false);
  setScene('garden', { night: false });
  playMusic({ theme: 'menu' });
  warmUp();
  const run = loadRun();
  const el = mount('title', `
    <div class="title-wrap">
      <div class="logo"><span class="l1">Krazy</span><span class="l2">Kalaha</span><span class="tag">${t('app.tagline')}</span></div>
      <nav class="menu">
        ${run ? `<button class="btn primary" data-go="continue">${t('menu.continue')} · ${t('common.level')} ${run.level}</button>` : ''}
        <button class="btn ${run ? '' : 'primary'}" data-go="new">${t('menu.campaign')}</button>
        <button class="btn" data-go="free">${t('menu.freeplay')}</button>
        <button class="btn" data-go="top">${t('menu.top10')}</button>
        <button class="btn" data-go="settings">${t('menu.settings')}</button>
        <button class="btn" data-go="help">${t('menu.help')}</button>
        <button class="btn ghost" data-go="demo">${t('menu.demo')}</button>
        ${inArcade() ? `<button class="btn ghost" data-go="exit">${t('menu.exit')}</button>` : ''}
      </nav>
    </div>
    <div class="corner">v${esc(app.config.version || 'dev')}</div>`, { redraw: titleScreen });
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-go]');
    if (!b) return;
    ({
      continue: () => mapScreen(loadRun()),
      new: () => newCampaignScreen(),
      free: () => freePlayScreen(),
      top: () => topScreen(titleScreen),
      settings: () => settingsScreen(titleScreen),
      help: () => helpScreen(titleScreen),
      demo: () => startDemo(),
      exit: () => exitToArcade(),
    })[b.dataset.go]();
  });
  app.screen.onBack = inArcade() ? () => exitToArcade() : null;
  armIdleDemo();
}

let idleTimer = null;
function armIdleDemo() {
  clearTimeout(idleTimer);
  const secs = app.config.demoIdleSeconds ?? 60;
  if (!secs) return;
  const kick = () => {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => { if (app.screen && app.screen.name === 'title' && !app.match) startDemo(); }, secs * 1000);
  };
  kick();
  for (const ev of ['pointerdown', 'keydown', 'pointermove']) addEventListener(ev, kick, { passive: true });
}

// ------------------------------------------------------------ new campaign
function newCampaignScreen() {
  const s = settings();
  let avatar = s.avatar || avatars()[0]?.id;
  let diff = s.difficulty || 'normal';
  const el = mount('new', `
    <div class="panel sheet">
      <header><h2>${t('new.title')}</h2><button class="icon-btn" data-back>✕</button></header>
      <div class="body">
        <div class="field"><span class="lbl">${t('new.avatar')}</span>
          <div class="choices">${avatars().map((a) => `<button class="choice ${a.id === avatar ? 'on' : ''}" data-av="${a.id}"><span class="pic">${portraitSVG(a.id, 128)}</span><b>${esc(a.name)}</b><small>${esc(tr(a.title))}</small></button>`).join('')}</div></div>
        <div class="field"><label for="nm">${t('new.name')}</label><input id="nm" type="text" maxlength="16" value="${esc(s.name || '')}" autocomplete="nickname"></div>
        <div class="field"><span class="lbl">${t('new.difficulty')}</span>${seg('diff', SKILLS.map((d) => [d, t('diff.' + d)]), diff)}</div>
      </div>
      <footer><button class="btn ghost" data-back>${t('menu.back')}</button><button class="btn primary" data-start>${t('new.start')}</button></footer>
    </div>`, { dim: true, onBack: titleScreen, redraw: () => { setSetting('name', el.querySelector('#nm').value.trim().slice(0, 16)); setSetting('avatar', avatar); setSetting('difficulty', diff); newCampaignScreen(); } });
  wireSegs(el, (k, v) => { diff = v; });
  el.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-av]');
    if (a) { avatar = a.dataset.av; el.querySelectorAll('[data-av]').forEach((x) => x.classList.toggle('on', x === a)); return; }
    if (e.target.closest('[data-back]')) return titleScreen();
    if (e.target.closest('[data-start]')) {
      if (loadRun() && !(await confirmBox(t('new.overwrite')))) return;
      const name = (el.querySelector('#nm').value || '').trim().slice(0, 16) || tr(app.roster.find((r) => r.id === avatar)?.name) || t('common.player');
      setSetting('name', name);
      setSetting('avatar', avatar);
      setSetting('difficulty', diff);
      const run = C.newRun(diff, avatar, name);
      saveRun(run);
      playLevel(run);
    }
  });
}

function confirmBox(msg) {
  return new Promise((res) => {
    const sh = showSheet(() => `<div class="panel result"><p>${esc(msg)}</p><div class="row" style="justify-content:center"><button class="btn" data-n>${t('common.no')}</button><button class="btn primary" data-y>${t('common.yes')}</button></div></div>`);
    sh.querySelector('[data-y]').onclick = () => { closeSheet(); res(true); };
    sh.querySelector('[data-n]').onclick = () => { closeSheet(); res(false); };
    sh.querySelector('[data-n]').focus();
  });
}

// ------------------------------------------------------------ level map
function statBar(run) {
  const rank = C.rankOf(run.xp);
  const next = C.xpForRank(rank + 1), prev = C.xpForRank(rank);
  const pct = rank >= C.RANKS.length - 1 ? 100 : Math.round(((run.xp - prev) / (next - prev)) * 100);
  return `<div class="statbar">
    <div class="stat"><small>${esc(run.name)}</small><b>${esc(tr(C.RANKS[rank]))}</b><div class="meter"><i style="width:${pct}%"></i></div></div>
    <div class="stat"><small>${t('stats.xp')}</small><b>${run.xp}</b></div>
    <div class="stat" title="${t('stats.staminaHelp')}"><small>${t('stats.stamina')}</small><b>${run.stamina} <span style="font-size:.75em;color:var(--muted)">⚡${C.energyFor(run.stamina)}</span></b></div>
    <div class="stat" title="${t('stats.strengthHelp', { n: run.strength })}"><small>${t('stats.strength')}</small><b>${run.strength} <span style="font-size:.75em;color:var(--muted)">+${run.strength}%</span></b></div>
    <div class="stat"><small>${t('common.score')}</small><b>${run.score}</b></div>
    <div class="stat"><small>${t('common.lives')}</small><span class="lives">${'♥'.repeat(Math.max(0, run.lives))}${'♡'.repeat(Math.max(0, C.LIVES - run.lives))}</span></div>
    <div class="stat"><small>${t('common.difficulty')}</small><b>${t('diff.' + run.difficulty)}</b></div>
  </div>`;
}

export function mapScreen(run) {
  if (!run) return titleScreen();
  showBoard(false);
  setScene(C.sceneForLevel(run.level), { night: C.isBoss(run.level) });
  playMusic({ theme: 'menu' });
  const bands = [];
  for (let l = 1; l <= C.LEVELS; l++) {
    const sc = C.sceneForLevel(l);
    if (!bands.length || bands[bands.length - 1].scene !== sc) bands.push({ scene: sc, levels: [] });
    bands[bands.length - 1].levels.push(l);
  }
  const el = mount('map', `
    <div class="panel map">
      <header style="display:flex;gap:1rem;align-items:center;padding:1rem 1.3rem;border-bottom:1px solid var(--line)"><h2 style="margin:0;flex:1;font-family:var(--display)">${t('map.title')}</h2><button class="icon-btn" data-back>✕</button></header>
      ${statBar(run)}
      <div class="levels">${bands.map((b) => `<section class="band"><h3><canvas data-thumb="${b.scene}" width="208" height="96"></canvas>${esc(tr(SCENES.find((s) => s.id === b.scene)?.name))}</h3>
        <div class="lvls">${b.levels.map((l) => {
          const o = opponentForLevel(l);
          const spec = C.levelSpec(l, run.difficulty);
          const won = run.won.includes(l);
          const cur = l === run.level;
          const locked = l > run.level;
          const cls = ['lvl', won && 'won', cur && 'cur', locked && 'locked', spec.boss && 'boss', spec.megaboss && 'mega'].filter(Boolean).join(' ');
          return `<button class="${cls}" data-l="${l}" ${locked || !cur ? 'aria-disabled="true"' : ''}>${spec.boss ? `<span class="badge">${t(spec.megaboss ? 'map.megaboss' : 'map.boss')}</span>` : ''}
            <span class="pic">${portraitSVG(o.id, 72)}</span><span class="n">${l}</span><span class="nm">${esc(o.name)}</span><span class="vr">${t('variant.' + spec.variant)}</span></button>`;
        }).join('')}</div></section>`).join('')}</div>
      <footer style="display:flex;gap:.8rem;justify-content:flex-end;padding:.9rem 1.3rem;border-top:1px solid var(--line);flex-wrap:wrap">
        <button class="btn ghost" data-end>${t('menu.endRun')}</button>
        <button class="btn primary" data-play>${t('map.play', { n: run.level })}</button></footer>
    </div>`, { dim: true, onBack: titleScreen, redraw: () => mapScreen(run) });
  el.querySelectorAll('canvas[data-thumb]').forEach((c) => {
    try { const th = sceneThumbnail(c.dataset.thumb, 208, 96); c.getContext('2d').drawImage(th, 0, 0, 208, 96); } catch { /* scene not ready */ }
  });
  const cur = el.querySelector('.lvl.cur');
  if (cur) setTimeout(() => cur.scrollIntoView({ block: 'center' }), 50);
  el.addEventListener('click', async (e) => {
    if (e.target.closest('[data-back]')) return titleScreen();
    if (e.target.closest('[data-play]') || e.target.closest('.lvl.cur')) return playLevel(run);
    if (e.target.closest('[data-end]')) { if (await confirmBox(t('menu.endRun') + '?')) endRun(run); }
  });
}

// ------------------------------------------------------------ playing a level
async function cinematic(spec) {
  if (!settings().cinematics) return;
  showBoard(false);
  try {
    const c = playCinematic($('cine'), { lang: getLang(), ...spec });
    app.cine = c;
    await c.promise;
  } catch (e) { console.warn('cinematic failed', e); }
  app.cine = null;
  $('cine').innerHTML = '';
}

export async function playLevel(run) {
  clearScreen();
  const level = run.level;
  const spec = C.levelSpec(level, run.difficulty);
  const opp = opponentForLevel(level);
  setScene(spec.scene, { night: spec.night });
  if (level === 1 && !run.won.length) await cinematic({ type: 'intro', characterId: opp.id, playerId: run.avatar, sceneId: spec.scene, level });
  else if (spec.megaboss) await cinematic({ type: 'megabossIntro', characterId: opp.id, playerId: run.avatar, sceneId: spec.scene, level });
  else if (spec.boss) await cinematic({ type: 'bossIntro', characterId: opp.id, playerId: run.avatar, sceneId: spec.scene, level });
  else await cinematic({ type: 'levelIntro', characterId: opp.id, playerId: run.avatar, sceneId: spec.scene, level });
  playMusic({ level, scene: spec.scene });
  if (spec.boss) { sfx('whoosh'); toast(t('boss.' + spec.power.id + '.desc')); }
  await preload3D();
  showBoard(true);
  getBoard();
  const started = performance.now();
  const res = await runMatch({
    variant: spec.variant, seed: (Date.now() ^ (level * 7919)) >>> 0, level, wins: spec.wins,
    label: () => `${t('common.level')} ${level} · ${opp.name}`,
    human: { name: run.name, avatar: run.avatar, mult: C.strengthMult(run.strength), energy: C.energyFor(run.stamina) },
    opponent: { id: opp.id, name: opp.name, skill: spec.skill, power: spec.power },
  });
  run.playSeconds += Math.round((performance.now() - started) / 1000);
  showBoard(false);
  if (res.quit) { saveRun(run); return mapScreen(run); }
  if (res.won) {
    const gains = C.winLevel(run, res);
    saveRun(run);
    if (spec.boss && !spec.megaboss) await cinematic({ type: 'bossDefeat', characterId: opp.id, playerId: run.avatar, sceneId: spec.scene, level });
    if (gains.finished) {
      await cinematic({ type: 'finale', characterId: opp.id, playerId: run.avatar, sceneId: 'lounge', level, stats: { xp: run.xp, stamina: run.stamina, strength: run.strength, score: run.score } });
      return endRun(run, true);
    }
    return levelResult(run, true, gains, opp);
  }
  const loss = C.loseLevel(run);
  saveRun(run);
  if (loss.over) {
    await cinematic({ type: 'gameOver', characterId: opp.id, playerId: run.avatar, sceneId: spec.scene, level });
    return endRun(run);
  }
  return levelResult(run, false, loss, opp);
}

function levelResult(run, won, g, opp) {
  playMusic({ theme: won ? 'victory' : 'defeat' });
  if (won) { sfx('levelup'); confetti(90); }
  const el = mount('result', () => `<div class="panel result">
    <h2>${t(won ? 'result.win' : 'result.lose')}</h2>
    <div class="row" style="justify-content:center"><span class="pic" style="width:6rem;height:6rem;border-radius:50%;overflow:hidden;display:block">${portraitSVG(opp.id, 128)}</span></div>
    ${won ? `<div><small>${t('result.levelScore')}</small><div class="big">+${g.points}</div></div>
      <div><b>${t('result.gains')}</b></div>
      <div class="gains"><div><b>+${g.xp}</b><small>${t('stats.xp')}</small></div><div><b>+${g.stamina}</b><small>${t('stats.stamina')}</small></div><div><b>+${g.strength}</b><small>${t('stats.strength')}</small></div></div>
      ${g.rankUp ? `<div class="big" style="font-size:1.4rem">${esc(t('result.rankUp', { rank: tr(C.RANKS[C.rankOf(run.xp)]) }))}</div>` : ''}`
    : `<p>${t('result.livesLeft', { n: g.lives })}</p>`}
    <div><small>${t('result.total')}</small><div class="big" style="font-size:1.6rem">${run.score}</div></div>
    <div class="row" style="justify-content:center"><button class="btn" data-map>${t('menu.back')}</button><button class="btn primary" data-next>${won ? t('common.next') : t('common.retry')}</button></div>
  </div>`, { dim: true, onBack: () => mapScreen(run) });
  el.querySelector('[data-next]').onclick = () => playLevel(run);
  el.querySelector('[data-map]').onclick = () => mapScreen(run);
}

async function endRun(run, finished) {
  run.over = true;
  saveRun(run);
  clearRun();
  playMusic({ theme: finished ? 'credits' : 'defeat' });
  let sub = () => t('common.loading');
  const el = mount('end', () => `<div class="panel result"><h2>${t(finished ? 'result.finished' : 'result.gameOver')}</h2>
    <div><small>${t('common.score')}</small><div class="big">${run.score}</div></div>
    <p id="sub">${esc(sub())}</p>
    <div class="row" style="justify-content:center"><button class="btn" data-top>${t('menu.top10')}</button><button class="btn primary" data-menu>${t('common.ok')}</button></div></div>`, { dim: true, onBack: titleScreen });
  el.querySelector('[data-menu]').onclick = titleScreen;
  el.querySelector('[data-top]').onclick = () => topScreen(titleScreen, run.name);
  if (run.score > 0 && !run.submitted) {
    const r = await submitScore({ name: run.name, score: run.score, level: Math.min(40, run.finished ? 40 : run.level), difficulty: run.difficulty, variant: 'campaign', xp: run.xp, durationSec: Math.max(run.playSeconds, 20 * run.level) });
    run.submitted = true;
    const p = el.querySelector('#sub');
    sub = () => (r.offline ? t('toast.offline') : (r.rank ? t('result.submitted', { n: r.rank }) : t('result.notTop')));
    if (p) p.textContent = sub();
  } else { sub = () => ''; el.querySelector('#sub').textContent = ''; }
}

// ------------------------------------------------------------ quick match
function freePlayScreen(chosen = {}) {
  const s = settings();
  const o = {
    variant: VARIANTS[s.variant] ? s.variant : 'kalah', difficulty: s.difficulty || 'normal', scene: 'random', opponent: 'random', first: 'me', wins: 1,
    pits: 6, seeds: 4, sowing: 'single', capture: 'opposite', emptyCapture: false, extraTurn: true, ...(s.custom || {}), ...chosen,
  };
  const sceneOpts = [['random', t('free.random')], ...SCENES.map((x) => [x.id, tr(x.name)])];
  const opps = [['random', t('free.random')], ...regulars().map((r) => [r.id, r.name])];
  const custom = () => o.variant === 'custom';
  const el = mount('free', `<div class="panel sheet">
      <header><h2>${t('free.title')}</h2><button class="icon-btn" data-back>✕</button></header>
      <div class="body">
        <div class="field"><span class="lbl">${t('common.variant')}</span>${seg('variant', [...VARIANT_IDS, 'custom'].map((v) => [v, t('variant.' + v)]), o.variant)}
          <p class="vdesc" id="vdesc">${t('variant.' + o.variant + '.desc')}</p></div>
        <div class="custom" id="custom" ${custom() ? '' : 'hidden'}>
          <div class="field"><span class="lbl">${t('custom.pits')}</span>${seg('pits', [3, 4, 5, 6, 7, 8, 9].map((n) => [n, String(n)]), o.pits)}</div>
          <div class="field"><span class="lbl">${t('custom.seeds')}</span>${seg('seeds', [2, 3, 4, 5, 6, 7, 8, 10].map((n) => [n, String(n)]), o.seeds)}</div>
          <div class="field"><span class="lbl">${t('custom.sowing')}</span>${seg('sowing', [['single', t('custom.sowing.single')], ['relay', t('custom.sowing.relay')]], o.sowing)}</div>
          <div class="field"><span class="lbl">${t('custom.capture')}</span>${seg('capture', [['opposite', t('custom.capture.opposite')], ['none', t('custom.capture.none')]], o.capture)}</div>
          <label class="check"><input type="checkbox" data-o="emptyCapture" ${o.emptyCapture ? 'checked' : ''}>${t('custom.emptyCapture')}</label>
          <label class="check"><input type="checkbox" data-o="extraTurn" ${o.extraTurn ? 'checked' : ''}>${t('custom.extraTurn')}</label>
        </div>
        <div class="field"><span class="lbl">${t('common.difficulty')}</span>${seg('difficulty', SKILLS.map((d) => [d, t('diff.' + d)]), o.difficulty)}</div>
        <div class="field"><span class="lbl">${t('free.games')}</span>${seg('wins', [[1, t('free.games.1')], [2, t('free.games.3')], [3, t('free.games.5')]], o.wins)}</div>
        <div class="field"><span class="lbl">${t('free.first')}</span>${seg('first', [['me', t('free.first.me')], ['them', t('free.first.them')], ['random', t('free.random')]], o.first)}</div>
        <div class="field"><span class="lbl">${t('free.scene')}</span>${seg('scene', sceneOpts, o.scene)}</div>
        <div class="field"><label for="opp">${t('free.opponent')}</label><select id="opp">${opps.map(([v, l]) => `<option value="${esc(v)}" ${v === o.opponent ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
      </div>
      <footer><button class="btn ghost" data-back>${t('menu.back')}</button><button class="btn primary" data-start>${t('free.start')}</button></footer></div>`, { dim: true, onBack: titleScreen, redraw: () => freePlayScreen(o) });
  wireSegs(el, (k, v) => {
    o[k] = ['pits', 'seeds', 'wins'].includes(k) ? +v : v;
    if (k === 'variant') { el.querySelector('#custom').hidden = !custom(); el.querySelector('#vdesc').textContent = t('variant.' + v + '.desc'); }
  });
  el.addEventListener('change', (e) => {
    const c = e.target.closest('[data-o]');
    if (c) o[c.dataset.o] = c.checked;
    if (e.target.id === 'opp') o.opponent = e.target.value;
  });
  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-back]')) return titleScreen();
    if (e.target.closest('[data-start]')) {
      setSetting('variant', o.variant);
      setSetting('difficulty', o.difficulty);
      setSetting('custom', { pits: o.pits, seeds: o.seeds, sowing: o.sowing, capture: o.capture, emptyCapture: o.emptyCapture, extraTurn: o.extraTurn });
      startFree(o);
    }
  });
}

function pick(arr, n, rng = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, n);
}

function customRules(o) {
  return { variant: 'custom', pits: o.pits, seeds: o.seeds, stores: true, extraTurn: !!o.extraTurn, sowing: o.sowing, capture: o.capture, emptyCapture: !!o.emptyCapture, skipOrigin: false, mustFeed: false, grandSlam: false, krazy: false, maxPlies: 500 };
}

async function startFree(o) {
  clearScreen();
  const opp = o.opponent === 'random' ? pick(regulars(), 1)[0] : app.roster.find((r) => r.id === o.opponent) || regulars()[0];
  const scene = o.scene === 'random' ? (opp.scene || pick(SCENES, 1)[0].id) : o.scene;
  setScene(scene, { night: SCENES.find((x) => x.id === scene)?.mood === 'night' });
  playMusic({ level: opp.level || 1 + Math.floor(Math.random() * 39), scene });
  const s = settings();
  const avatar = s.avatar || avatars()[0]?.id;
  await preload3D();
  showBoard(true);
  getBoard();
  const first = o.first === 'random' ? (Math.random() < 0.5 ? 0 : 1) : o.first === 'them' ? 1 : 0;
  const res = await runMatch({
    variant: o.variant === 'custom' ? 'kalah' : o.variant, rules: o.variant === 'custom' ? customRules(o) : undefined,
    seed: (Date.now() >>> 0), wins: o.wins, firstPlayer: first,
    label: o.variant === 'custom' ? () => t('variant.custom') : undefined,
    human: { name: s.name || tr(app.roster.find((r) => r.id === avatar)?.name) || t('common.player'), avatar, mult: 1, energy: 6 },
    opponent: { id: opp.id, name: opp.name, skill: o.difficulty },
  });
  showBoard(false);
  if (res.quit) return freePlayScreen();
  playMusic({ theme: res.won ? 'victory' : 'defeat' });
  if (res.won) confetti(90);
  const el = mount('freeres', () => `<div class="panel result"><h2>${t(res.won ? 'game.matchWon' : 'result.lose')}</h2>
    <div class="row" style="justify-content:center"><span class="chip"><b>${res.wins[0]}</b></span><span>–</span><span class="chip"><b>${res.wins[1]}</b></span></div>
    <p>${t('free.seedsTotal', { n: res.seeds })}</p>
    <div class="row" style="justify-content:center"><button class="btn" data-menu>${t('menu.back')}</button><button class="btn primary" data-again>${t('game.again')}</button></div></div>`, { dim: true, onBack: freePlayScreen });
  el.querySelector('[data-again]').onclick = () => startFree(o);
  el.querySelector('[data-menu]').onclick = freePlayScreen;
}

// ------------------------------------------------------------ demo
export async function startDemo() {
  clearScreen();
  app.demo = true;
  playMusic({ theme: 'demo' });
  while (app.demo) {
    const scene = pick(SCENES, 1)[0].id;
    setScene(scene, { night: Math.random() < 0.4 });
    const cast = pick(app.roster.filter((r) => r.kind !== 'player'), 2);
    const variant = pick(VARIANT_IDS, 1)[0];
    if (settings().cinematics && Math.random() < 0.4) {
      await cinematic({ type: 'levelIntro', characterId: cast[1].id, playerId: cast[0].id, sceneId: scene, level: cast[1].level || 1 });
      if (!app.demo) break;
    }
    await preload3D();
    showBoard(true);
    getBoard();
    const res = await runMatch({
      demo: true, variant, seed: (Date.now() >>> 0), firstPlayer: Math.random() < 0.5 ? 0 : 1,
      label: t('game.demo'),
      bottom: { id: cast[0].id, name: cast[0].name, skill: pick(['normal', 'hard'], 1)[0] },
      opponent: { id: cast[1].id, name: cast[1].name, skill: pick(['normal', 'hard', 'super_hard'], 1)[0] },
    });
    showBoard(false);
    if (res.quit) break;
  }
  app.demo = false;
  titleScreen();
}

export function stopDemo() {
  if (!app.demo) return;
  app.demo = false;
  if (app.cine) app.cine.skip();
  if (app.match) app.match.quit();
}

// ------------------------------------------------------------ top 10
async function topScreen(back, me, diff = 'all') {
  const el = mount('top', `<div class="panel sheet">
    <header><h2>🏆 ${t('top.title')}</h2><button class="icon-btn" data-back>✕</button></header>
    <div class="body"><div class="tabs" data-tabs>${['all', ...SKILLS].map((d) => `<button data-d="${d}" class="${d === diff ? 'on' : ''}">${d === 'all' ? t('top.all') : t('diff.' + d)}</button>`).join('')}</div>
    <div id="toplist" style="margin-top:.8rem"></div></div>
    <footer><button class="btn primary" data-back>${t('menu.back')}</button></footer></div>`, { dim: true, onBack: back, redraw: () => topScreen(back, me, diff) });
  const load = async () => {
    const box = el.querySelector('#toplist');
    box.textContent = t('common.loading');
    const { entries, offline } = await getScores(diff);
    if (!entries.length) { box.innerHTML = `<p>${t('top.empty')}</p>`; return; }
    box.innerHTML = `${offline ? `<p><small>${t('toast.offline')}</small></p>` : ''}<table class="top"><thead><tr><th>#</th><th>${t('common.name')}</th><th class="r">${t('common.score')}</th><th class="r">${t('common.level')}</th><th>${t('common.difficulty')}</th><th>${t('common.date')}</th></tr></thead><tbody>
      ${entries.map((e, i) => `<tr class="${me && e.name === me ? 'me' : ''}"><td>${i + 1}</td><td>${esc(e.name)}</td><td class="r">${Number(e.score) || 0}</td><td class="r">${Number(e.level) || ''}</td><td>${esc(t('diff.' + e.difficulty))}</td><td>${esc((e.date || '').slice(0, 10))}</td></tr>`).join('')}</tbody></table>`;
  };
  el.querySelector('[data-tabs]').addEventListener('click', (e) => {
    const b = e.target.closest('[data-d]');
    if (!b) return;
    diff = b.dataset.d;
    el.querySelectorAll('[data-d]').forEach((x) => x.classList.toggle('on', x === b));
    load();
  });
  el.addEventListener('click', (e) => { if (e.target.closest('[data-back]')) back(); });
  load();
}

// ------------------------------------------------------------ settings
export function settingsScreen(back, tab = 'game') {
  const s = settings();
  const track = (() => { try { return currentTrackInfo(); } catch { return null; } })();
  const tabs = ['game', 'look', 'sound', 'keys'];
  const body = {
    game: `
      <div class="field"><span class="lbl">${t('settings.language')}</span><div class="seg langs" data-seg="lang">${Object.entries(LANGS).map(([k, v]) => `<button type="button" data-v="${k}" class="${k === s.lang ? 'on' : ''}">${flagSVG(k)} ${v}</button>`).join('')}</div></div>
      <div class="field"><span class="lbl">${t('common.difficulty')}</span>${seg('difficulty', SKILLS.map((d) => [d, t('diff.' + d)]), s.difficulty)}</div>
      <div class="field"><span class="lbl">${t('settings.speed')}</span>${seg('speed', ['slow', 'normal', 'fast'].map((v) => [v, t('settings.speed.' + v)]), s.speed)}</div>
      <label class="check"><input type="checkbox" data-c="showMoves" ${s.showMoves ? 'checked' : ''}>${t('settings.showMoves')}</label>
      <label class="check"><input type="checkbox" data-c="showLanding" ${s.showLanding ? 'checked' : ''}>${t('settings.showLanding')}</label>
      <label class="check"><input type="checkbox" data-c="cinematics" ${s.cinematics ? 'checked' : ''}>${t('settings.cinematics')}</label>
      <div class="row" style="margin-top:1rem"><button class="btn ghost" data-reset>${t('settings.reset')}</button><button class="btn ghost" data-clear>${t('settings.clearProgress')}</button></div>`,
    look: `
      <div class="field"><span class="lbl">${t('settings.view')}</span>${seg('view', [['2d', '2D'], ['3d', '3D']], s.view)}</div>
      <div class="field"><span class="lbl">${t('settings.board')}</span><div class="skins" data-skins>${BOARD_SKIN_IDS.map((k) => `<button class="choice ${k === s.board ? 'on' : ''}" data-board="${k}"><span class="swatch" data-bsw="${k}"></span><small>${esc(t('board.' + k))}</small></button>`).join('')}</div></div>
      <div class="field"><span class="lbl">${t('settings.seeds')}</span><div class="skins">${SEED_SKIN_IDS.map((k) => `<button class="choice ${k === s.seeds ? 'on' : ''}" data-seedskin="${k}"><span class="swatch" data-ssw="${k}"></span><small>${esc(t('seeds.' + k))}</small></button>`).join('')}</div></div>
      <div class="field"><span class="lbl">${t('settings.surface')}</span>${seg('surface', SURFACE_IDS.map((k) => [k, tr(SURFACES[k].name)]), s.surface)}</div>
      <div class="field"><span class="lbl">${t('settings.theme')}</span>${seg('theme', Object.keys(THEMES).map((k) => [k, t('theme.' + k)]), s.theme)}</div>
      <div class="field"><label for="acc">${t('settings.accent')}</label><div class="row"><input id="acc" type="color" value="${esc(s.accent || THEMES[s.theme].accent)}"><button class="btn ghost" data-acc-reset>↺</button></div></div>
      <div class="field"><span class="lbl">${t('settings.textScale')}</span>${seg('textScale', [[0.85, 'A−'], [1, 'A'], [1.2, 'A+'], [1.45, 'A++']], s.textScale)}</div>
      <div class="field"><span class="lbl">${t('settings.quality')}</span>${seg('quality', ['low', 'medium', 'high'].map((v) => [v, t('settings.quality.' + v)]), s.quality)}</div>
      <label class="check"><input type="checkbox" data-c="reducedMotion" ${s.reducedMotion ? 'checked' : ''}>${t('settings.reducedMotion')}</label>
      <div class="row"><button class="btn" data-fs>${t('settings.fullscreen')}</button></div>`,
    sound: `
      <div class="field"><label>${t('settings.music')}</label><input type="range" min="0" max="100" data-r="music" value="${s.music}"></div>
      <div class="field"><label>${t('settings.sfx')}</label><input type="range" min="0" max="100" data-r="sfx" value="${s.sfx}"></div>
      <label class="check"><input type="checkbox" data-c="muted" ${s.muted ? 'checked' : ''}>${t('settings.mute')}</label>
      ${track ? `<p><small>${t('settings.nowPlaying')}:</small> <b>${esc(tr(track.title))}</b> <small>· ${esc(track.style || '')} · ${track.bpm || ''} bpm · ${esc(track.key || '')}</small></p>` : ''}`,
    keys: `<p><small>${t('settings.keysHelp')}</small></p><div class="keys">${Object.keys(DEFAULT_KEYS).map((a) => `<div class="keyrow"><span>${t('key.' + a)}</span><span>${(keys()[a] || []).map((c, i) => `<button class="kbd" data-bind="${a}" data-slot="${i}">${esc(keyLabel(c))}</button>`).join(' ')}${(keys()[a] || []).length < 2 ? `<button class="kbd" data-bind="${a}" data-slot="1">+</button>` : ''}</span></div>`).join('')}</div>
      <div class="row" style="margin-top:1rem"><button class="btn ghost" data-reset-keys>${t('settings.resetKeys')}</button></div>`,
  };
  const el = mount('settings', `<div class="panel sheet">
    <header><h2>${t('settings.title')}</h2><button class="icon-btn" data-back>✕</button></header>
    <div class="body"><div class="tabs" data-tabs>${tabs.map((k) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${t('settings.tab.' + k)}</button>`).join('')}</div>${body[tab]}</div>
    <footer><button class="btn primary" data-back>${t('common.ok')}</button></footer></div>`, { dim: true, onBack: back, redraw: () => settingsScreen(back, tab) });
  el.querySelectorAll('[data-bsw]').forEach((sp) => { const c = document.createElement('canvas'); c.width = 72; c.height = 40; c.getContext('2d').drawImage(boardTexture(sp.dataset.bsw, 512), 0, 0, 256, 142, 0, 0, 72, 40); sp.appendChild(c); });
  el.querySelectorAll('[data-ssw]').forEach((sp) => { const c = document.createElement('canvas'); c.width = 72; c.height = 40; const g = c.getContext('2d'); for (let i = 0; i < 5; i++) g.drawImage(seedSprite(sp.dataset.ssw, seedColor(sp.dataset.ssw, i * 3 + 1), 32, i), 4 + i * 13, 4 + (i % 2) * 8, 24, 24); sp.appendChild(c); });
  const redraw = () => settingsScreen(back, tab);
  wireSegs(el, (k, v) => {
    if (k === 'textScale') v = +v;
    setSetting(k, v);
    if (k === 'theme') { setSetting('accent', ''); applyTheme(); redraw(); }
    if (k === 'textScale') applyTheme();
    if (k === 'surface') for (const b of Object.values(app.boards)) b && b.setOptions({ surface: v });
    if (k === 'quality') { app.scene && app.scene.setQuality(v); }
  });
  el.addEventListener('change', (e) => {
    const c = e.target.closest('[data-c]');
    if (c) { setSetting(c.dataset.c, c.checked); if (c.dataset.c === 'reducedMotion') applyTheme(); if (c.dataset.c === 'muted') audio().setMuted(c.checked); }
    if (e.target.id === 'acc') { setSetting('accent', e.target.value); applyTheme(); for (const b of Object.values(app.boards)) b && b.setOptions({ accent: e.target.value }); }
  });
  el.addEventListener('input', (e) => {
    const r = e.target.closest('[data-r]');
    if (!r) return;
    setSetting(r.dataset.r, +r.value);
    if (r.dataset.r === 'music') audio().setMusicVolume(+r.value / 100);
    else { audio().setSfxVolume(+r.value / 100); sfx('click'); }
  });
  el.addEventListener('click', async (e) => {
    const tb = e.target.closest('[data-tab]');
    if (tb) return settingsScreen(back, tb.dataset.tab);
    if (e.target.closest('[data-back]')) return back();
    const bk = e.target.closest('[data-board]');
    if (bk) { setSetting('board', bk.dataset.board); for (const b of Object.values(app.boards)) b && b.setOptions({ skin: bk.dataset.board }); return redraw(); }
    const sk = e.target.closest('[data-seedskin]');
    if (sk) { setSetting('seeds', sk.dataset.seedskin); for (const b of Object.values(app.boards)) b && b.setOptions({ seedSkin: sk.dataset.seedskin }); return redraw(); }
    if (e.target.closest('[data-acc-reset]')) { setSetting('accent', ''); applyTheme(); return redraw(); }
    if (e.target.closest('[data-fs]')) return toggleFullscreen();
    if (e.target.closest('[data-reset-keys]')) { setSetting('keys', null); return redraw(); }
    if (e.target.closest('[data-reset]')) { if (await confirmBox(t('settings.resetConfirm'))) { resetSettings(); applyTheme(); redraw(); } return; }
    if (e.target.closest('[data-clear]')) { if (await confirmBox(t('settings.clearConfirm'))) { clearRun(); toast(t('toast.saved')); } return; }
    const kb = e.target.closest('[data-bind]');
    if (kb) {
      kb.classList.add('wait');
      kb.textContent = t('settings.pressKey');
      app.captureKey = (code) => {
        app.captureKey = null;
        if (code !== 'Escape') bindKey(kb.dataset.bind, code);
        redraw();
      };
    }
  });
  if (settings().view === '3d') preload3D();
}

export function toggleFullscreen() {
  const d = document;
  if (d.fullscreenElement) d.exitFullscreen().catch(() => {});
  else (d.documentElement.requestFullscreen?.() || Promise.resolve()).catch(() => {});
}

// ------------------------------------------------------------ help
export function helpScreen(back, tab = 'basics') {
  const tabs = ['basics', 'variants', 'krazy', 'campaign', 'controls', 'about'];
  const body = {
    basics: `${t('help.basics')}<div class="diagram">${boardDiagram({ pits: 6, seeds: 4, labels: true })}</div>${t('help.basics2')}`,
    variants: [...VARIANT_IDS, 'custom'].map((v) => `<div class="var"><div class="vd">${boardDiagram({ pits: VARIANTS[v]?.pits || 6, seeds: VARIANTS[v]?.seeds || 4, stores: VARIANTS[v] ? VARIANTS[v].stores : true, small: true })}</div><div><h3>${t('variant.' + v)}</h3><p>${t('help.variant.' + v)}</p></div></div>`).join(''),
    krazy: t('help.krazy'),
    campaign: t('help.campaign'),
    controls: `${t('help.controls')}<div class="keys">${Object.keys(DEFAULT_KEYS).map((a) => `<div class="keyrow"><span>${t('key.' + a)}</span><span>${(keys()[a] || []).map((c) => `<kbd>${esc(keyLabel(c))}</kbd>`).join(' ')}</span></div>`).join('')}</div>${t('help.gamepad')}`,
    about: t('help.about'),
  };
  const el = mount('help', `<div class="panel sheet">
    <header><h2>${t('help.title')}</h2><button class="icon-btn" data-back>✕</button></header>
    <div class="body help-body"><div class="tabs" data-tabs>${tabs.map((k) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${t('help.tab.' + k)}</button>`).join('')}</div>${body[tab]}</div>
    <footer><button class="btn primary" data-back>${t('common.ok')}</button></footer></div>`, { dim: true, onBack: back, redraw: () => helpScreen(back, tab) });
  el.addEventListener('click', (e) => {
    const tb = e.target.closest('[data-tab]');
    if (tb) return helpScreen(back, tb.dataset.tab);
    if (e.target.closest('[data-back]')) back();
  });
}

// ------------------------------------------------------------ pause (in a match)
export function pauseMenu() {
  const m = app.match;
  if (!m || m.demo) { stopDemo(); return; }
  if (app.screen && app.screen.name === 'pause') return resume();
  m.pause(true);
  const run = loadRun();
  const inCampaign = !!(run && m.spec.level);
  const el = mount('pause', `<div class="panel result"><h2>${t('menu.paused')}</h2>
    <nav class="menu" style="justify-self:center">
      <button class="btn primary" data-p="resume">${t('menu.resume')}</button>
      <button class="btn" data-p="settings">${t('menu.settings')}</button>
      <button class="btn" data-p="help">${t('menu.help')}</button>
      <button class="btn" data-p="quit">${t('menu.quit')}</button>
      ${inCampaign ? `<button class="btn ghost" data-p="end">${t('menu.endRun')}</button>` : ''}
      ${inArcade() ? `<button class="btn ghost" data-p="exit">${t('menu.exit')}</button>` : ''}
    </nav></div>`, { dim: true, onBack: resume, redraw: () => { app.screen = null; pauseMenu(); } });
  el.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-p]');
    if (!b) return;
    const act = b.dataset.p;
    if (act === 'resume') resume();
    if (act === 'settings') settingsScreen(pauseMenuAgain);
    if (act === 'help') helpScreen(pauseMenuAgain);
    if (act === 'quit') { clearScreen(); m.quit(); }
    if (act === 'end') { if (await confirmBox(t('menu.endRun') + '?')) { clearScreen(); m.quit(); setTimeout(() => endRun(loadRun() || run), 50); } }
    if (act === 'exit') exitToArcade();
  });
}

function pauseMenuAgain() { clearScreen(); app.screen = null; pauseMenu(); }

function resume() {
  clearScreen();
  if (app.match) {
    app.match.pause(false);
    app.match.showTargets();
  }
}
