// Player settings, persisted in localStorage. Server defaults (from
// /api/config, i.e. the command line or config file) fill anything the player
// has not chosen yet.

const KEY = 'kk.settings.v1';

export const DEFAULT_KEYS = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  play: ['Enter', 'Space'],
  pit1: ['Digit1'],
  pit2: ['Digit2'],
  pit3: ['Digit3'],
  pit4: ['Digit4'],
  pit5: ['Digit5'],
  pit6: ['Digit6'],
  pit7: ['Digit7'],
  hint: ['KeyH'],
  undo: ['KeyU', 'Backspace'],
  steal: ['KeyT'],
  view: ['KeyV'],
  menu: ['Escape', 'KeyP'],
  help: ['F1', 'Slash'],
  fullscreen: ['KeyF'],
};

export const THEMES = {
  krazy: { accent: '#ffb02e', accent2: '#ff4fd8', bg: '#160c22', panel: 'rgba(30,16,44,0.86)', text: '#fff6ea' },
  earth: { accent: '#e0873a', accent2: '#f2d27a', bg: '#1c1108', panel: 'rgba(40,24,12,0.86)', text: '#fff4e6' },
  jungle: { accent: '#3ee07a', accent2: '#ffe14d', bg: '#06180e', panel: 'rgba(8,34,20,0.86)', text: '#effff4' },
  ocean: { accent: '#2fc8ff', accent2: '#ffd27a', bg: '#061624', panel: 'rgba(6,30,48,0.86)', text: '#effaff' },
  neon: { accent: '#ff3fb4', accent2: '#35f0ff', bg: '#0c0520', panel: 'rgba(22,8,48,0.86)', text: '#f4ecff' },
  noir: { accent: '#d6b25c', accent2: '#f2e3b3', bg: '#0b0b0c', panel: 'rgba(16,16,18,0.9)', text: '#f4efe2' },
  contrast: { accent: '#ffff00', accent2: '#00ffff', bg: '#000000', panel: 'rgba(0,0,0,0.95)', text: '#ffffff' },
};

const DEFAULTS = {
  lang: '', // '' = from browser / server
  view: '3d',
  board: 'walnut',
  seeds: 'gems',
  surface: 'wood_dark',
  theme: 'krazy',
  accent: '',
  textScale: 1,
  quality: 'high',
  speed: 'normal',
  showMoves: true,
  showLanding: true,
  cinematics: true,
  reducedMotion: false,
  music: 70,
  sfx: 80,
  muted: false,
  difficulty: 'normal',
  variant: 'kalah',
  custom: null,
  avatar: '',
  name: '',
  keys: null, // null = DEFAULT_KEYS
};

let s = { ...DEFAULTS };
let autoLang = false; // the language follows the browser; never saved
const listeners = new Set();

export function loadSettings(server = {}) {
  const base = { ...DEFAULTS };
  if (server.defaultView) base.view = server.defaultView;
  if (server.defaultSeedSkin) base.seeds = server.defaultSeedSkin;
  if (server.defaultBoardSkin) base.board = server.defaultBoardSkin;
  if (server.defaultTheme && THEMES[server.defaultTheme]) base.theme = server.defaultTheme;
  if (server.defaultDifficulty) base.difficulty = server.defaultDifficulty;
  if (server.defaultVariant) base.variant = server.defaultVariant;
  if (typeof server.musicVolume === 'number') base.music = server.musicVolume;
  if (typeof server.sfxVolume === 'number') base.sfx = server.sfxVolume;
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) base.reducedMotion = true;
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { saved = {}; }
  s = { ...base, ...saved };
  autoLang = !s.lang;
  if (autoLang) {
    // the first of the browser's languages that the game has; else the server's default
    const nav = (navigator.languages || [navigator.language || '']).map((l) => l.slice(0, 2).toLowerCase());
    s.lang = nav.find((l) => l === 'en' || l === 'sv') || server.defaultLanguage || 'en';
  }
  return s;
}

export const settings = () => s;

export function setSetting(k, v) {
  s[k] = v;
  if (k === 'lang') autoLang = false;
  try { localStorage.setItem(KEY, JSON.stringify(autoLang ? { ...s, lang: '' } : s)); } catch { /* private mode */ }
  for (const fn of listeners) fn(k, v);
}

export function resetSettings() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
  s = { ...DEFAULTS, lang: s.lang };
  for (const fn of listeners) fn('*', null);
}

export function onSetting(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export const keys = () => s.keys || DEFAULT_KEYS;

/** Which action does this KeyboardEvent.code trigger? */
export function actionFor(code) {
  const k = keys();
  for (const a in k) if (k[a].includes(code)) return a;
  return null;
}

export function bindKey(action, code) {
  const k = JSON.parse(JSON.stringify(keys()));
  // a key belongs to one action only
  for (const a in k) k[a] = k[a].filter((c) => c !== code);
  k[action] = [code, ...(k[action] || []).filter((c) => c !== code)].slice(0, 2);
  setSetting('keys', k);
}

export function keyLabel(code) {
  if (!code) return '—';
  return code.replace(/^Key/, '').replace(/^Digit/, '').replace(/^Arrow/, '')
    .replace('Left', '←').replace('Right', '→').replace('Up', '↑').replace('Down', '↓')
    .replace(/^←$/, '←').replace('Escape', 'Esc').replace('Space', '␣ Space').replace('Slash', '/').replace('Backspace', '⌫');
}

/** Apply the theme colours as CSS custom properties. */
export function applyTheme() {
  const th = THEMES[s.theme] || THEMES.krazy;
  const r = document.documentElement.style;
  r.setProperty('--accent', s.accent || th.accent);
  r.setProperty('--accent2', th.accent2);
  r.setProperty('--bg', th.bg);
  r.setProperty('--panel', th.panel);
  r.setProperty('--text', th.text);
  r.setProperty('--text-scale', String(s.textScale || 1));
  document.documentElement.dataset.theme = s.theme;
  document.documentElement.classList.toggle('reduced-motion', !!s.reducedMotion);
}
