// Krazy Kalaha: the 40-level campaign and the player's progression.
//
// Each level has a venue (scene), a variant, an opponent (one per level from
// the roster), the number of games needed to win the match and an AI skill
// derived from the chosen difficulty plus the level. Bosses wait at levels
// 10, 20 and 30, the megaboss at 40, each with a special power.
//
// Winning a level raises XP, stamina and strength:
//   stamina  = energy for the powers in a match (hint, undo, steal)
//   strength = bonus percentage on every seed you score
// Losing costs one of three lives; at zero the run is over and the score is
// submitted to the top-10 list.

export const SKILLS = ['super_easy', 'easy', 'normal', 'hard', 'super_hard', 'insane'];
export const DIFFICULTIES = SKILLS;
export const DIFF_MULT = { super_easy: 0.5, easy: 0.75, normal: 1, hard: 1.5, super_hard: 2, insane: 3 };
export const LEVELS = 40;
export const LIVES = 3;

/** The nine venues, in campaign order, with their level bands. */
export const SCENE_BANDS = [
  [1, 4, 'garden'], [5, 8, 'livingroom'], [9, 12, 'cafe'], [13, 16, 'beach'], [17, 21, 'gameroom'],
  [22, 25, 'woods'], [26, 29, 'jungle'], [30, 34, 'club'], [35, 40, 'lounge'],
];
export const SCENE_IDS = SCENE_BANDS.map((b) => b[2]);

// A teaching order first (small, friendly boards), then a mix.
const VARIANT_PLAN = [
  'kalah_3', 'kalah_3', 'kalah', 'kalah', 'kalah', 'avalanche', 'kalah', 'krazy', 'kalah', 'kalah',
  'oware', 'kalah', 'avalanche', 'krazy', 'oware', 'kalah_6', 'kalah', 'congkak', 'krazy', 'kalah_6',
  'oware', 'avalanche', 'kalah', 'congkak', 'krazy', 'kalah_6', 'oware', 'kalah', 'congkak', 'oware',
  'krazy', 'kalah_6', 'avalanche', 'oware', 'congkak', 'kalah', 'krazy', 'kalah_6', 'oware', 'kalah',
];

/** Boss powers. Each fires at most `uses` times per game. */
export const BOSS_POWERS = {
  10: { id: 'sticky', uses: 1 },   // steals two seeds from your fullest pit
  20: { id: 'encore', uses: 1 },   // takes one extra turn
  30: { id: 'smoke', uses: 0 },    // hides the seed counts on your side
  40: { id: 'storm', uses: 2 },    // sticky + encore, twice
};

export function sceneForLevel(level) {
  for (const [a, b, s] of SCENE_BANDS) if (level >= a && level <= b) return s;
  return 'garden';
}

export function isBoss(level) { return level % 10 === 0; }
export function isMegaboss(level) { return level === 40; }

/** Static description of a level for the given difficulty. */
export function levelSpec(level, difficulty = 'normal') {
  const variant = VARIANT_PLAN[level - 1] || 'kalah';
  const boss = isBoss(level);
  const base = Math.max(0, SKILLS.indexOf(difficulty));
  // the AI gets one notch sharper every 14 levels, bosses one more; the
  // first three levels are a notch gentler
  const bump = Math.floor((level - 1) / 14) + (boss ? 1 : 0) - (level <= 3 ? 1 : 0);
  const skill = SKILLS[Math.min(SKILLS.length - 1, Math.max(0, base + bump))];
  return {
    level, variant, boss, megaboss: isMegaboss(level), skill,
    scene: sceneForLevel(level),
    night: boss || level >= 35,
    // games needed to win the match
    wins: boss ? 2 : level >= 25 ? 2 : 1,
    power: boss ? BOSS_POWERS[level] : null,
  };
}

/** Score earned for a won level (before it is added to the run). */
export function levelScore({ level, seeds, margin, difficulty, boss, flawless }) {
  const raw = 10 * Math.max(0, seeds) + 25 * Math.max(0, margin) + 60 * level + (boss ? 800 : 0) + (flawless ? 250 : 0);
  return Math.round(raw * DIFF_MULT[difficulty]);
}

/** XP needed to reach the next rank. */
export const xpForRank = (rank) => 250 * rank * (rank + 1);

export const RANKS = [
  { en: 'Pebble', sv: 'Småsten' }, { en: 'Seed Sower', sv: 'Frösådd' },
  { en: 'Pit Boss', sv: 'Gropchef' }, { en: 'Store Keeper', sv: 'Förrådsvakt' },
  { en: 'Capture Artist', sv: 'Fångstkonstnär' }, { en: 'Avalanche', sv: 'Lavin' },
  { en: 'Grand Sower', sv: 'Stor såare' }, { en: 'Krazy Legend', sv: 'Krazy-legend' },
];

export function rankOf(xp) {
  let r = 0;
  while (r < RANKS.length - 1 && xp >= xpForRank(r + 1)) r++;
  return r;
}

/** A fresh campaign run. */
export function newRun(difficulty, avatar, name) {
  return {
    difficulty, avatar, name,
    level: 1, maxLevel: 1, lives: LIVES, score: 0,
    xp: 0, stamina: 3, strength: 1,
    started: Date.now(), playSeconds: 0,
    won: [], over: false, finished: false, submitted: false,
  };
}

/** Apply a level win and return the gains for the results screen. */
export function winLevel(run, { seeds, margin, flawless }) {
  const spec = levelSpec(run.level, run.difficulty);
  const pts = levelScore({ level: run.level, seeds: Math.round(seeds * strengthMult(run.strength)), margin, difficulty: run.difficulty, boss: spec.boss, flawless });
  const xp = Math.round((100 + run.level * 25 + (spec.boss ? 400 : 0)) * DIFF_MULT[run.difficulty]);
  const stamina = spec.boss ? 2 : 1;
  const strength = spec.boss ? 3 : 1;
  const rankBefore = rankOf(run.xp);
  run.score += pts;
  run.xp += xp;
  run.stamina += stamina;
  run.strength += strength;
  run.won.push(run.level);
  if (run.level >= LEVELS) { run.finished = true; run.over = true; }
  else { run.level++; run.maxLevel = Math.max(run.maxLevel, run.level); }
  return { points: pts, xp, stamina, strength, rankUp: rankOf(run.xp) > rankBefore, finished: run.finished };
}

export function loseLevel(run) {
  run.lives--;
  if (run.lives <= 0) run.over = true;
  return { lives: run.lives, over: run.over };
}

/** Multiplier applied to every seed the player scores (strength). */
export const strengthMult = (strength) => 1 + Math.min(strength, 100) * 0.01;

/** Energy per match (stamina), capped so the powers stay a spice. */
export const energyFor = (stamina) => Math.min(12, 2 + Math.floor(stamina / 2));

export const POWERS = {
  hint: { cost: 1 },  // show the best move
  undo: { cost: 2 },  // take back your last move (and the replies)
  steal: { cost: 4 }, // move up to 3 seeds from the opponent's fullest pit into your store
};
