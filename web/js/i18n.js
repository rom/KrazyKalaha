// Tiny i18n: flat JSON dictionaries in /i18n/<lang>.json, {name} placeholders,
// English as the fallback for any missing key.

export const LANGS = { en: 'English', sv: 'Svenska' };
const dicts = {};
let lang = 'en';

export async function loadLanguages() {
  await Promise.all(Object.keys(LANGS).map(async (l) => {
    const r = await fetch('i18n/' + l + '.json', { cache: 'no-cache' });
    dicts[l] = await r.json();
  }));
}

export function setLang(l) {
  lang = LANGS[l] ? l : 'en';
  document.documentElement.lang = lang;
}

export const getLang = () => lang;

/** Translate a key, filling {placeholders} from vars. */
export function t(key, vars) {
  let s = (dicts[lang] && dicts[lang][key]) ?? (dicts.en && dicts.en[key]) ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m));
  return s;
}

/** Pick the current language from an {en, sv} object. */
export function tr(obj) {
  if (obj == null) return '';
  if (typeof obj === 'string') return obj;
  return obj[lang] ?? obj.en ?? '';
}

/** Pick a random line from an {en:[...], sv:[...]} object. */
export function line(obj, rng = Math.random) {
  const arr = obj && (obj[lang] || obj.en);
  return arr && arr.length ? arr[Math.floor(rng() * arr.length)] : '';
}

/** Translate every [data-i18n] element under root. */
export function applyI18n(root = document) {
  for (const el of root.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of root.querySelectorAll('[data-i18n-title]')) el.title = t(el.dataset.i18nTitle);
  for (const el of root.querySelectorAll('[data-i18n-aria]')) el.setAttribute('aria-label', t(el.dataset.i18nAria));
}

// Flags as inline SVG (emoji flags do not render on every platform).
let flagSeq = 0;
export function flagSVG(l) {
  const id = 'kkf' + (++flagSeq);
  if (l === 'sv') {
    return '<svg class="flag" viewBox="0 0 16 10" aria-hidden="true"><rect width="16" height="10" fill="#006aa7"/><rect x="5" width="2" height="10" fill="#fecc02"/><rect y="4" width="16" height="2" fill="#fecc02"/></svg>';
  }
  return `<svg class="flag" viewBox="0 0 60 30" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><clipPath id="${id}s"><path d="M0,0v30h60v-30z"/></clipPath>` +
    `<clipPath id="${id}t"><path d="M30,15h30v15zv15h-30zh-30v-15zv-15h30z"/></clipPath><g clip-path="url(#${id}s)">` +
    '<path d="M0,0v30h60v-30z" fill="#012169"/><path d="M0,0L60,30M60,0L0,30" stroke="#fff" stroke-width="6"/>' +
    `<path d="M0,0L60,30M60,0L0,30" clip-path="url(#${id}t)" stroke="#c8102e" stroke-width="4"/>` +
    '<path d="M30,0v30M0,15h60" stroke="#fff" stroke-width="10"/><path d="M30,0v30M0,15h60" stroke="#c8102e" stroke-width="6"/></g></svg>';
}
