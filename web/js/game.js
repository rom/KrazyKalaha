// Krazy Kalaha: one match at the board.
//
// runMatch(spec) plays games until one side has won spec.wins of them. It
// lets the human pick a pit (mouse, touch, keyboard or gamepad, with a
// landing preview), runs the computer player (Go engine in WebAssembly) with
// a "thinking" beat and the character animating, animates every sowing step,
// applies powers (hint, undo, steal) and boss powers, and resolves with the
// result. The same controller runs the demo mode with two computer players.

import * as R from './engine/rules.js';
import { bestMove, fallbackBest } from './engine/ai.js';
import { POWERS } from './engine/campaign.js';
import { createCharacter, portraitSVG } from './art/characters.js';
import { sfx } from './audio/sfx.js';
import { setIntensity } from './audio/music.js';
import { t, line } from './i18n.js';
import { settings } from './settings.js';
import { app, getBoard, banner, confetti, toast, sleep, esc, showSheet, closeSheet } from './app.js';

const $ = (id) => document.getElementById(id);
class Quit extends Error {}

const SPEED = { slow: 1.5, normal: 1, fast: 0.55 };
const POWER_ICONS = { hint: '💡', undo: '↶', steal: '🫳' };
const SPECIAL_SFX = { 1: 'special_star', 2: 'bomb', 3: 'swirl', 4: 'double' };
const SPECIAL_FX = { 1: 'star', 2: 'bomb', 3: 'swirl', 4: 'double' };

/**
 * @param {object} spec
 *  variant, rules? (custom rules), seed, demo, level, label, wins (games needed, default 1)
 *  human: {name, avatar, energy, mult}         (absent in demo)
 *  bottom: {id, name, skill}                   (demo: the computer player at the bottom)
 *  opponent: {id, name, skill, power}
 */
export function runMatch(spec) {
  return new Promise((resolve) => {
    const m = new Match(spec, resolve);
    app.match = m;
    m.start().catch((e) => {
      if (!(e instanceof Quit)) console.error(e);
      m.cleanup();
      resolve({ quit: true });
    });
  });
}

class Match {
  constructor(spec, resolve) {
    this.spec = spec;
    this.resolve = resolve;
    this.demo = !!spec.demo;
    this.waiter = null;
    this.paused = false;
    this.pauseWaiters = [];
    this.energy = spec.human?.energy ?? 0;
    this.focus = null;
    this.hintCell = null;
    this.history = [];
    this.wins = [0, 0];
    this.gameNo = 0;
    this.totals = { mine: 0, theirs: 0 };
    this.powerUses = 0;
    this.busy = false;
  }

  get speed() { return SPEED[settings().speed] || 1; }

  // ------------------------------------------------------------ setup
  async start() {
    const sp = this.spec;
    this.rules = R.makeRules(sp.variant, sp.rules || {});
    const bottom = this.demo ? sp.bottom : sp.human;
    this.players = [
      { name: bottom.name, human: !this.demo, skill: bottom.skill || 'normal', charId: bottom.avatar || bottom.id },
      { name: sp.opponent.name, human: false, skill: sp.opponent.skill, charId: sp.opponent.id, power: sp.opponent.power },
    ];
    this.board = getBoard();
    this.buildSeat();
    this.newGame();
    this.buildHud();
    $('game-ui').hidden = false;
    $('demo-banner').hidden = !this.demo;
    this.bindInput();
    if (this.character) {
      await this.character.handle.play('enter');
      if (!this.demo) this.say('greet', 2600);
    }
    await this.loop();
  }

  newGame() {
    const sp = this.spec;
    this.st = R.newGame(this.rules, (sp.seed || 1) + this.gameNo * 101);
    // the loser of the previous game starts; the human starts the first game
    this.st.turn = this.gameNo === 0 ? (sp.firstPlayer || 0) : (this.lastWinner === 0 ? 1 : 0);
    this.history = [];
    this.bossUses = sp.opponent.power ? sp.opponent.power.uses : 0;
    this.board.setGame(this.st, this.boardOpts());
    this.board.setHideCounts(sp.opponent.power && (sp.opponent.power.id === 'smoke' || sp.opponent.power.id === 'storm') && !this.demo ? 0 : null);
    this.board.setHighlights({});
  }

  boardOpts() {
    const s = settings();
    return { skin: s.board, seedSkin: s.seeds, surface: s.surface, accent: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#ffb02e', reducedMotion: s.reducedMotion };
  }

  /** Re-attach after a 2D/3D switch. */
  rebind(board) {
    this.board = board;
    board.setGame(this.st, this.boardOpts());
    board.setHideCounts(this.spec.opponent.power && ['smoke', 'storm'].includes(this.spec.opponent.power.id) && !this.demo ? 0 : null);
    this.showTargets();
  }

  buildSeat() {
    const seats = $('seats');
    seats.innerHTML = '';
    const portrait = innerWidth < innerHeight;
    const top = portrait ? 30 : 40;
    document.documentElement.style.setProperty('--table-top', top + 'vh');
    seats.style.setProperty('--seat-w', `min(${portrait ? 66 : 34}vw, ${((top - 3) * 0.85).toFixed(1)}vh)`);
    const div = document.createElement('div');
    div.className = 'seat';
    div.style.left = '50%';
    let handle = null;
    try { handle = createCharacter(this.players[1].charId, { lang: settings().lang, framing: 'half' }); } catch (e) { console.warn(e); }
    if (handle) div.appendChild(handle.el);
    seats.appendChild(div);
    const entry = app.roster.find((r) => r.id === this.players[1].charId);
    this.character = handle ? { handle, el: div, quotes: entry?.quotes || {} } : null;
    seats.hidden = false;
  }

  say(kind, ms) {
    const c = this.character;
    if (!c) return;
    const q = c.quotes[kind];
    const text = q ? line(q) : '';
    if (text) c.handle.say(text, ms);
  }

  mood(m) { if (this.character) this.character.handle.setMood(m); }
  anim(a) { if (this.character) return this.character.handle.play(a); return Promise.resolve(); }

  buildHud() {
    const sp = this.spec;
    const label = typeof sp.label === 'function' ? sp.label() : sp.label;
    $('hud-level').textContent = label || t('variant.' + sp.variant);
    const winsTxt = (sp.wins || 1) > 1 ? ' · ' + t('game.firstTo', { n: sp.wins }) : '';
    $('hud-variant').textContent = (label ? t('variant.' + sp.variant) : t('variant.' + sp.variant + '.short')) + winsTxt;
    $('btn-view').textContent = settings().view === '3d' ? '2D' : '3D';
    const me = this.players[0];
    $('player-card').innerHTML = `<div class="av">${portraitSVG(me.charId, 64)}</div><div><b>${esc(me.name)}</b><small>${this.demo ? t('game.demo') : ''}</small></div>`;
    this.renderScores();
    this.renderPowers();
  }

  renderScores() {
    const st = this.st;
    const box = $('hud-scores');
    const multi = (this.spec.wins || 1) > 1;
    box.innerHTML = this.players.map((p, i) => `<div class="chip${st.turn === i && !st.over ? ' turn' : ''}" data-i="${i}">
      <span class="av">${portraitSVG(p.charId, 48)}</span><span class="nm">${esc(p.name)}</span><b>${st.board[R.storeOf(st, i)]}</b>${multi ? `<span class="tc">${'●'.repeat(this.wins[i])}${'○'.repeat(Math.max(0, this.spec.wins - this.wins[i]))}</span>` : ''}</div>`).join('');
    if (this.character) this.character.el.classList.toggle('turn', st.turn === 1 && !st.over);
  }

  bumpScore(i) {
    const chip = $('hud-scores').querySelector(`[data-i="${i}"]`);
    if (chip) { chip.classList.remove('bump'); void chip.offsetWidth; chip.classList.add('bump'); }
  }

  renderPowers() {
    const box = $('powers');
    if (this.demo || !this.spec.human) { box.innerHTML = ''; return; }
    const max = this.spec.human.energy || 0;
    let html = `<div class="en" title="${t('stats.energy')}">⚡${Array.from({ length: Math.min(max, 12) }, (_, i) => `<i class="${i < this.energy ? 'f' : ''}"></i>`).join('')}</div>`;
    for (const [id, p] of Object.entries(POWERS)) {
      const ok = this.energy >= p.cost && this.isHumanTurn() && !this.busy && !(id === 'undo' && !this.history.length);
      html += `<button class="pw" data-power="${id}" ${ok ? '' : 'disabled'} title="${t('power.' + id)}: ${t('power.' + id + '.desc')}" aria-label="${t('power.' + id)}">${POWER_ICONS[id]}<small>${p.cost}</small></button>`;
    }
    box.innerHTML = html;
  }

  // ------------------------------------------------------------ human input
  isHumanTurn() { return !this.demo && !this.st.over && this.st.turn === 0 && !!this.waiter; }

  legalCells() {
    return R.legalMoves(this.st).map((m) => R.pitIndex(this.st, this.st.turn, m));
  }

  showTargets() {
    if (!this.isHumanTurn()) { this.board.setHighlights({ hint: this.demo ? null : this.hintCell }); return; }
    const legal = this.legalCells();
    let landing = null, landingColor = null;
    if (this.focus != null && settings().showLanding) {
      const l = R.landing(this.st, R.pitNumber(this.st, this.focus));
      if (l) { landing = l.cell; landingColor = l.captured ? '#ff8a3a' : l.extra ? '#7dff6a' : '#9af0ff'; }
    }
    this.board.setHighlights({ legal: settings().showMoves ? legal : [], focus: this.focus, hint: this.hintCell, landing, landingColor });
  }

  setFocus(cell) {
    this.focus = cell;
    this.showTargets();
    const st = this.st;
    if (cell != null) {
      const l = R.landing(st, R.pitNumber(st, cell));
      const status = $('status');
      if (l && settings().showLanding) status.textContent = l.extra ? t('game.previewExtra') : l.captured ? t('game.previewCapture', { n: l.captured }) : t('game.yourTurn');
    }
  }

  moveFocus(dir) {
    const legal = this.legalCells().sort((a, b) => a - b);
    if (!legal.length) return;
    let i = legal.indexOf(this.focus);
    i = i < 0 ? 0 : (i + dir + legal.length) % legal.length;
    sfx('move');
    this.setFocus(legal[i]);
  }

  bindInput() {
    this.onBoardClick = (e) => {
      if (this.demo || !this.isHumanTurn()) return;
      const cell = this.board.hitTest(e.clientX, e.clientY);
      if (cell == null) return;
      if (!this.legalCells().includes(cell)) { sfx('invalid'); return; }
      // touch: first tap previews, second tap plays (when the landing preview is on)
      if (e.pointerType === 'touch' && settings().showLanding && this.focus !== cell) { this.setFocus(cell); sfx('select'); return; }
      this.humanMove(R.pitNumber(this.st, cell));
    };
    this.onBoardHover = (e) => {
      if (this.demo || !this.isHumanTurn() || e.pointerType === 'touch') return;
      const cell = this.board.hitTest(e.clientX, e.clientY);
      if (cell != null && cell !== this.focus && this.legalCells().includes(cell)) this.setFocus(cell);
    };
    for (const c of document.querySelectorAll('.board')) {
      c.addEventListener('click', this.onBoardClick);
      c.addEventListener('pointermove', this.onBoardHover);
    }
    $('powers').onclick = (e) => { const b = e.target.closest('[data-power]'); if (b) this.usePower(b.dataset.power); };
  }

  /** Called by the app's key / gamepad dispatcher. */
  onAction(action) {
    if (this.demo) { this.quit(); return true; }
    switch (action) {
      case 'left': this.moveFocus(-1); return true;
      case 'right': this.moveFocus(1); return true;
      case 'up': case 'down': this.moveFocus(action === 'up' ? 1 : -1); return true;
      case 'play':
        if (!this.isHumanTurn()) return true;
        if (this.focus == null) { this.moveFocus(1); return true; }
        this.humanMove(R.pitNumber(this.st, this.focus));
        return true;
      case 'hint': case 'undo': case 'steal': this.usePower(action); return true;
      default:
        if (/^pit[1-9]$/.test(action)) {
          const n = +action.slice(3) - 1;
          if (this.isHumanTurn() && R.legalMoves(this.st).includes(n)) this.humanMove(n);
          else sfx('invalid');
          return true;
        }
        return false;
    }
  }

  humanMove(m) {
    if (!this.isHumanTurn() || this.busy) return;
    const w = this.waiter;
    this.waiter = null;
    this.history.push(this.turnStart);
    if (this.history.length > 40) this.history.shift();
    w({ type: 'move', move: m });
  }

  // ------------------------------------------------------------ powers
  async usePower(id) {
    if (this.demo || !this.isHumanTurn() || this.busy) return;
    const p = POWERS[id];
    if (!p) return;
    if (this.energy < p.cost) { toast(t('power.noEnergy')); sfx('invalid'); return; }
    if (id === 'undo' && !this.history.length) { toast(t('power.nothingToUndo')); sfx('invalid'); return; }
    this.energy -= p.cost;
    this.powerUses++;
    sfx('power');
    toast(t('power.used', { power: t('power.' + id) }));
    if (id === 'hint') {
      sfx('hint');
      this.busy = true;
      this.renderPowers();
      const res = await bestMove(this.st, 'insane', 4242);
      this.busy = false;
      if (res.move >= 0) {
        this.hintCell = R.pitIndex(this.st, 0, res.move);
        this.setFocus(this.hintCell);
        this.board.model && this.board.model.wiggle(this.hintCell);
      }
    } else if (id === 'undo') {
      sfx('undo');
      this.st = this.history.pop();
      this.turnStart = R.clone(this.st);
      this.board.setState(this.st);
      this.board.setCounts(this.st.board);
      this.focus = null;
      this.hintCell = null;
      this.mood('surprised');
      this.renderScores();
    } else if (id === 'steal') {
      await this.steal(0);
    }
    this.renderPowers();
    this.showTargets();
  }

  /** Move up to n seeds from the opponent's fullest pit into player p's store. */
  async steal(p, n = 3) {
    const st = this.st;
    const opp = 1 - p;
    let best = -1, bv = 0;
    for (let i = 0; i < st.rules.pits; i++) {
      const c = R.pitIndex(st, opp, i);
      if (st.board[c] > bv) { bv = st.board[c]; best = c; }
    }
    if (best < 0) { sfx('invalid'); return false; }
    const k = Math.min(n, st.board[best]);
    const before = st.board.slice();
    st.board[best] -= k;
    st.board[R.storeOf(st, p)] += k;
    sfx('steal');
    // animate as a partial capture: move k seeds
    const model = this.board.model;
    if (model) {
      this.board.burst(best, 'capture', '-' + k);
      model.setCounts(before);
      const ev = [];
      for (let i = 0; i < k; i++) ev.push({ k: 'sow', c: R.storeOf(st, p) });
      await model.play([{ k: 'pick', c: best, n: before[best] }, ...ev, ...Array.from({ length: before[best] - k }, () => ({ k: 'sow', c: best }))], {}, 0.6 * this.speed);
      this.board.reconcile(st.board);
    }
    // stealing may end the game
    const end = R.settle(st);
    if (end.length) { await this.board.play(end, { onSweep: () => sfx('sweep') }, this.speed); this.board.reconcile(st.board); }
    this.renderScores();
    this.bumpScore(p);
    return true;
  }

  // ------------------------------------------------------------ main loop
  async loop() {
    const need = this.spec.wins || 1;
    for (;;) {
      await this.playGame();
      const st = this.st;
      const w = st.winner;
      if (w >= 0) this.wins[w]++;
      this.totals.mine += st.board[R.storeOf(st, 0)];
      this.totals.theirs += st.board[R.storeOf(st, 1)];
      this.lastWinner = w;
      const done = this.wins[0] >= need || this.wins[1] >= need;
      await this.gameSummary(done);
      if (done) break;
      this.gameNo++;
      this.newGame();
      this.renderScores();
      this.renderPowers();
    }
    await this.matchOver();
  }

  async playGame() {
    const st0 = this.st;
    sfx('pick');
    while (!this.st.over) {
      await this.gate();
      const st = this.st;
      this.updateTurnUi();
      const p = st.turn;
      let action;
      if (p === 0 && !this.demo) action = await this.humanTurn();
      else action = await this.aiTurn(p);
      await this.gate();
      if (action.type === 'quit') throw new Quit();
      await this.applyMove(p, action.move);
      // boss powers after the boss's move
      if (p === 1 && !this.demo && !this.st.over) await this.bossPower();
      this.updateIntensity();
    }
    void st0;
  }

  updateTurnUi() {
    const st = this.st;
    const mine = st.turn === 0 && !this.demo;
    const status = $('status');
    status.classList.toggle('mine', mine);
    status.textContent = mine ? t('game.yourTurn') : t('game.theirTurn', { name: this.players[st.turn].name });
    this.renderScores();
    this.renderPowers();
  }

  humanTurn() {
    return new Promise((res) => {
      this.waiter = res;
      this.turnStart = R.clone(this.st);
      const legal = this.legalCells();
      if (this.focus == null || !legal.includes(this.focus)) this.focus = legal.length ? legal[Math.floor(legal.length / 2)] : null;
      this.setFocus(this.focus);
      this.renderPowers();
      sfx('turn');
    });
  }

  async aiTurn(p) {
    const st = this.st;
    const pl = this.players[p];
    const think = (this.demo ? 380 : 650 + Math.random() * 600) * this.speed;
    if (p === 1) { this.mood('thinking'); this.anim('think'); if (!this.demo && Math.random() < 0.18) this.say('think', 1500); }
    this.board.setHighlights({});
    const t0 = performance.now();
    await sleep(30);
    let res;
    try { res = await bestMove(st, pl.skill, (this.spec.seed || 1) * 7919 + st.plies * 31 + p); } catch { res = fallbackBest(st, pl.skill, st.plies); }
    const elapsed = performance.now() - t0;
    await sleep(Math.max(0, think - elapsed));
    if (p === 1) this.mood('neutral');
    return { type: 'move', move: res.move };
  }

  async applyMove(p, m) {
    const st = this.st;
    this.busy = true;
    this.focus = null;
    this.hintCell = null;
    this.board.setHighlights({});
    const storeBefore = [st.board[R.storeOf(st, 0)], st.board[R.storeOf(st, 1)]];
    const ev = R.applyMove(st, m);
    if (!ev) { this.busy = false; sfx('invalid'); return; }
    if (p === 1) this.anim(ev.some((e) => e.k === 'capture') ? 'capture' : 'sow');
    const n = ev.filter((e) => e.k === 'sow').length;
    let captured = 0, extra = false;
    this.board.model && (this.board.model.bonusStore = R.storeOf(st, p));
    const pan = p === 0 ? -0.1 : 0.1;
    await this.board.play(ev, {
      onPick: (c, k, relay) => { sfx('pick', { n: k, pan }); if (relay) this.board.burst(c, 'swirl'); },
      onSow: (c, i) => {
        if (R.isStore(st, c)) { sfx('store', { pan }); this.bumpScore(c === R.storeOf(st, 0) ? 0 : 1); this.renderScoresSoft(); }
        else sfx('sow', { i, n, pitch: 1 + (i % 7) * 0.03, pan });
      },
      onCapture: (c, to, k) => { captured += k; sfx('capture', { n: k }); this.renderScoresSoft(); },
      onSpecial: (c, kind, k) => { sfx(SPECIAL_SFX[kind] || 'power'); this.board.burst(c, SPECIAL_FX[kind], t('special.' + R.SPECIAL_NAMES[kind]) + (k ? ' +' + k : '')); if (kind === 2) this.board.shake(1); },
      onExtra: () => { extra = true; },
      onGrandSlam: () => { toast(t('game.grandSlam')); sfx('invalid'); },
      onSweep: () => sfx('sweep'),
    }, this.speed);
    this.board.reconcile(st.board);
    this.busy = false;
    const gained = [st.board[R.storeOf(st, 0)] - storeBefore[0], st.board[R.storeOf(st, 1)] - storeBefore[1]];
    if (gained[p] > 0) this.bumpScore(p);
    // reactions
    if (extra && !st.over) {
      sfx('extra');
      if (p === 0 && !this.demo) banner(t('game.extraTurn'), true);
      else { toast(t('game.extraTurnFor', { name: this.players[p].name })); this.say('extra', 1600); }
    }
    if (captured >= 1) {
      if (captured >= 6) this.board.shake(0.6);
      if (p === 1) { this.mood('smug'); if (Math.random() < 0.6) this.say('capture', 1700); }
      else if (!this.demo) { this.mood(captured >= 5 ? 'angry' : 'surprised'); if (captured >= 4) toast(t('game.bigCapture', { n: captured })); }
    } else if (p === 1 && st.board[R.storeOf(st, 1)] - st.board[R.storeOf(st, 0)] >= 8 && Math.random() < 0.15) {
      this.anim('taunt'); this.say('taunt', 1600);
    }
    this.renderScores();
  }

  renderScoresSoft() {
    const st = this.st;
    for (const i of [0, 1]) {
      const b = $('hud-scores').querySelector(`[data-i="${i}"] b`);
      if (b && this.board.model) b.textContent = this.board.model.count(R.storeOf(st, i));
    }
  }

  async bossPower() {
    const pw = this.spec.opponent.power;
    if (!pw || this.bossUses <= 0) return;
    const st = this.st;
    const behind = st.board[R.storeOf(st, 1)] <= st.board[R.storeOf(st, 0)];
    if (!behind && Math.random() < 0.7) return;
    const id = pw.id === 'storm' ? (Math.random() < 0.5 ? 'sticky' : 'encore') : pw.id;
    if (id === 'sticky' && st.turn === 0) {
      this.bossUses--;
      banner(t('boss.sticky'), true);
      this.anim('taunt');
      await sleep(400 * this.speed);
      await this.steal(1, 2);
    } else if (id === 'encore' && st.turn === 0 && R.legalMoves({ ...st, turn: 1 }).length) {
      this.bossUses--;
      banner(t('boss.encore'), true);
      this.anim('taunt');
      this.say('taunt', 1400);
      st.turn = 1;
      await sleep(600 * this.speed);
    }
  }

  updateIntensity() {
    const st = this.st;
    const tot = Math.max(1, R.total(st));
    setIntensity(Math.min(1, (st.board[R.storeOf(st, 0)] + st.board[R.storeOf(st, 1)]) / tot));
  }

  // ------------------------------------------------------------ game / match end
  async gameSummary(done) {
    const st = this.st;
    const w = st.winner;
    const iWon = w === 0 && !this.demo;
    this.board.setHighlights({});
    const a = st.board[R.storeOf(st, 0)], b = st.board[R.storeOf(st, 1)];
    if (w < 0) { banner(t('game.drawGame'), true); sfx('draw_game'); }
    else banner(this.demo ? t('game.gameWonBy', { name: this.players[w].name }) : iWon ? t('game.gameWon') : t('game.gameLost'), true);
    if (iWon) { sfx('win'); confetti(60); this.mood('sad'); this.anim('lose'); this.say('lose', 2200); }
    else if (w === 1) { if (!this.demo) sfx('lose'); this.mood('happy'); this.anim('celebrate'); this.say('win', 2200); }
    await sleep(1700);
    if (done) return;
    const sheet = showSheet(() => `<div class="panel result"><h2>${esc(t('game.gameOver', { n: this.gameNo + 1 }))}</h2>
      <div class="row" style="justify-content:center">${this.players.map((p, i) => `<span class="chip"><span class="av">${portraitSVG(p.charId, 40)}</span>${esc(p.name)} <b>${i === 0 ? a : b}</b> <span class="tc">${'●'.repeat(this.wins[i])}</span></span>`).join('')}</div>
      <p>${esc(t('game.matchScore', { a: this.wins[0], b: this.wins[1], n: this.spec.wins }))}</p>
      <button class="btn primary" data-act="next">${t('game.nextGame')}</button></div>`);
    await new Promise((res) => {
      const done2 = () => { clearTimeout(timer); this.sheetDone = null; closeSheet(); res(); };
      const timer = this.demo ? setTimeout(done2, 3000) : null;
      this.sheetDone = done2;
      sheet.querySelector('[data-act="next"]').onclick = done2;
      sheet.querySelector('[data-act="next"]').focus();
    });
  }

  async matchOver() {
    const won = this.wins[0] > this.wins[1];
    if (!this.demo) {
      banner(won ? t('game.matchWon') : t('game.matchLost', { name: this.players[1].name }), true);
      sfx(won ? 'levelup' : 'lose');
      if (won) confetti(140);
    }
    await sleep(this.demo ? 2200 : 2600);
    const res = {
      won,
      wins: this.wins.slice(),
      seeds: this.totals.mine,
      margin: this.totals.mine - this.totals.theirs,
      flawless: won && this.wins[1] === 0 && this.totals.theirs * 2 < this.totals.mine,
    };
    this.cleanup();
    this.resolve(res);
  }

  // ------------------------------------------------------------ pause / quit
  pause(on) {
    this.paused = on;
    if (this.character) this.character.handle.setPaused(on);
    if (!on) { const w = this.pauseWaiters; this.pauseWaiters = []; w.forEach((f) => f()); }
  }

  gate() {
    if (this.quitting) return Promise.reject(new Quit());
    if (!this.paused) return Promise.resolve();
    return new Promise((res, rej) => this.pauseWaiters.push(() => (this.quitting ? rej(new Quit()) : res())));
  }

  quit() {
    this.quitting = true;
    if (this.waiter) { const w = this.waiter; this.waiter = null; w({ type: 'quit' }); }
    if (this.sheetDone) this.sheetDone();
    this.pause(false);
  }

  cleanup() {
    if (this.cleaned) return;
    this.cleaned = true;
    for (const c of document.querySelectorAll('.board')) {
      c.removeEventListener('click', this.onBoardClick);
      c.removeEventListener('pointermove', this.onBoardHover);
    }
    $('powers').onclick = null;
    this.board.setHighlights({});
    if (this.character) this.character.handle.destroy();
    $('seats').innerHTML = '';
    $('game-ui').hidden = true;
    $('status').textContent = '';
    if (app.match === this) app.match = null;
  }
}
