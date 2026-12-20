// Development lab for the Krazy Kalaha cast and cinematics (not shipped in menus).
// URL params:
//   ?grid=1                                 all portraits (level · name · title · venue)
//   ?ids=a,b&mood=happy&anim=sow            live half-body actors (default: the players)
//   &table=wood|felt|marble  &lang=sv  &mirror=1  &say=capture
//   ?cine=intro&char=obsidian               a cinematic in a 1280x720 box
import { ROSTER, createCharacter, portraitSVG, ANIMATIONS, MOOD_NAMES } from '../js/art/characters.js';

const q = new URLSearchParams(location.search);
const bar = document.getElementById('bar');
const stage = document.getElementById('stage');
const lang = q.get('lang') || 'en';
window.__handles = [];

const button = (label, fn) => {
  const b = document.createElement('button');
  b.textContent = label;
  b.onclick = fn;
  bar.appendChild(b);
  return b;
};

if (q.get('grid')) {
  stage.className = 'grid';
  for (const c of ROSTER) {
    const fig = document.createElement('figure');
    fig.className = c.kind;
    fig.title = c.bio[lang];
    fig.innerHTML = portraitSVG(c.id, 150) + `<figcaption><b>${c.level ?? 'P'} · ${c.name}</b><small>${c.title[lang]} — ${c.scene}</small></figcaption>`;
    fig.onclick = () => { location.search = `?ids=${c.id}&table=wood`; };
    stage.appendChild(fig);
  }
  button('live view', () => { location.search = '?ids=mira,kofi,hilde'; });
} else if (q.get('cine')) {
  const box = document.createElement('div');
  box.id = 'cine';
  stage.appendChild(box);
  import('../js/art/cinematics.js').then(({ playCinematic }) => {
    const run = () => {
      box.innerHTML = '';
      window.__cine = playCinematic(box, {
        type: q.get('cine'), characterId: q.get('char') || 'silas', playerId: q.get('player') || 'mira',
        sceneId: q.get('scene') || undefined, level: +(q.get('level') || 10), lang,
        stats: { xp: 1200, stamina: 14, strength: 9, score: 23450 },
      });
      window.__cine.promise.then(() => { document.title = 'done'; });
    };
    run();
    button('replay', run);
  });
} else {
  const ids = (q.get('ids') || 'mira,kofi,hilde').split(',');
  for (const id of ids) {
    const cell = document.createElement('div');
    cell.className = 'cell' + (q.get('table') ? ' table' : '');
    const h = createCharacter(id, { lang, mirror: q.get('mirror') === '1', framing: q.get('framing') || 'half', table: q.get('table') || false });
    cell.appendChild(h.el);
    const lbl = document.createElement('div');
    lbl.className = 'lbl';
    lbl.textContent = `${h.entry.level ?? 'P'} · ${h.entry.name} — ${h.entry.title[lang]}`;
    cell.appendChild(lbl);
    stage.appendChild(cell);
    if (q.get('mood')) h.setMood(q.get('mood'));
    const moods = q.get('moods');
    if (moods) h.setMood(moods.split(',')[window.__handles.length % moods.split(',').length]);
    if (q.get('small')) cell.style.cssText = 'width:300px;height:375px';
    window.__handles.push(h);
  }
  const all = (fn) => window.__handles.forEach(fn);
  // pick who is on stage
  const pick = document.createElement('select');
  pick.add(new Option('— cast —', ''));
  for (const c of ROSTER) pick.add(new Option(`${c.level ?? 'P'} · ${c.name}`, c.id));
  pick.onchange = () => { if (pick.value) { q.set('ids', pick.value); location.search = q.toString(); } };
  bar.appendChild(pick);
  button('grid', () => { location.search = '?grid=1'; });
  for (const a of ANIMATIONS) button(a, () => all((h) => h.play(a)));
  const sel = document.createElement('select');
  for (const m of MOOD_NAMES) sel.add(new Option(m, m));
  sel.onchange = () => all((h) => h.setMood(sel.value));
  bar.appendChild(sel);
  const cat = document.createElement('select');
  for (const k of ['greet', 'play', 'think', 'taunt', 'capture', 'extra', 'win', 'lose']) cat.add(new Option('say: ' + k, k));
  bar.appendChild(cat);
  button('say', () => all((h) => h.say(h.quote(cat.value))));
  if (q.get('anim')) setTimeout(() => all((h) => h.play(q.get('anim'))), 300);
  if (q.get('say')) all((h) => h.say(h.quote(q.get('say'))));
}
window.addEventListener('dc-shake', (e) => { document.body.dataset.shake = e.detail.strength; });
