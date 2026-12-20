// The Krazy Kalaha cast: 3 player avatars, 36 regular opponents, 3 bosses
// and 1 megaboss — one opponent per campaign level (1..40), each at home in
// the venue of their level band (garden 1-4, living room 5-8, café 9-12,
// beach 13-16, game room 17-21, woods 22-25, jungle 26-29, club 30-34,
// lounge 35-40).
//
// Regulars are produced by a parametric generator: each entry pins the
// traits that define the persona (outfit, hair, props ...) and a seeded
// RNG fills in the rest (face shape, nose, eyes, brows ...), so every
// opponent looks distinct but stays the same on every run.

import { rng, hashString } from './util.js';
import { quotesFor, BOSS_QUOTES } from './quotes.js';

export const SKIN = ['#f7dfcc', '#efcbb0', '#e3b593', '#d5a07b', '#c68c62', '#b2774e', '#9a613d', '#7e4c2f', '#633924', '#4b2b1b'];
export const HAIR = {
  black: '#1b1311', dark: '#352015', brown: '#5b3820', chestnut: '#86522c', auburn: '#7d321a', red: '#a8431d',
  blonde: '#c99d5c', platinum: '#e8dcc2', grey: '#8e8a86', white: '#ece9e4', blueblack: '#151a26', pink: '#d0508f',
  ginger: '#c0602a', teal: '#2a9d9a', purple: '#7a4ab8', sandy: '#b08a58',
};
export const EYES = { brown: '#5a3416', dark: '#36200f', hazel: '#7d6a2a', green: '#4c7d3c', blue: '#3c6ea8', grey: '#6a7884', amber: '#a66b1c' };

const FACES = ['oval', 'round', 'square', 'long', 'heart', 'diamond'];
const NOSES = ['straight', 'button', 'roman', 'wide', 'aquiline'];
const EYE_TYPES = ['almond', 'round', 'hooded', 'narrow', 'down'];

/** Fill in every trait not given explicitly, deterministically from the id. */
export function generateTraits(id, base) {
  const R = rng(hashString(id));
  const pick = (a) => a[Math.floor(R() * a.length)];
  const fem = !!base.fem;
  const t = {
    seed: hashString(id) % 100000,
    face: pick(FACES), jaw: fem ? 0.9 + R() * 0.1 : 1 + R() * 0.12,
    nose: pick(NOSES), noseW: 0.9 + R() * 0.3,
    eyes: pick(EYE_TYPES), eyeColor: pick([EYES.brown, EYES.brown, EYES.dark, EYES.hazel, EYES.green, EYES.amber]),
    eyeGap: 22 + R() * 2.5,
    skin: pick(SKIN),
    lashes: fem, lipFull: fem ? 1.15 + R() * 0.25 : 0.9 + R() * 0.2, mouthW: 0.92 + R() * 0.18,
    brow: fem ? 0.75 + R() * 0.2 : 1.05 + R() * 0.4, arch: fem ? 3 : 1.5,
    blush: fem ? 0.4 : 0.22,
    build: fem ? pick(['slim', 'curvy']) : pick(['average', 'broad', 'slim', 'heavy']),
    age: 0.2, hair: 'short', hairColor: HAIR.dark, facial: 'none', eyewear: 'none', hat: 'none',
    outfit: 'polo', outfitColor: '#f3ede0', pattern: 'plain', acc: [], prop: 'none',
    ...base,
  };
  if (!base.acc) t.acc = [];
  return t;
}

const L = (en, sv) => ({ en, sv });

// [id, level, name, title, bio, scene, archetype, catchphrase[en, sv], colour, traits]
const REGULARS = [
  // ---- garden (1-4) ----
  ['pip', 1, 'Pip Hartley', L('The Little Gardener', 'Den lilla trädgårdsmästaren'),
    L('Nine years old, muddy knees, and a pocket full of seeds from her own vegetable patch.', 'Nio år, leriga knän och fickorna fulla av frön från sitt eget grönsaksland.'),
    'garden', 'gentle', ['I grew these seeds myself!', 'Jag har odlat de här fröna själv!'], '#6bb04a',
    { fem: true, skin: SKIN[1], hair: 'curly', hairColor: HAIR.ginger, freckles: true, age: 0, build: 'slim', face: 'round', nose: 'button', eyes: 'round', eyeColor: EYES.green, hat: 'bucket', hatColor: '#7cbf5a', outfit: 'overalls', outfitColor: '#3d6ea8', outfitColor2: '#f6d24a', kit: 'heap', lips: '#d0706a' }],
  ['ingrid', 2, 'Granny Ingrid Berg', L('The Rose Grandma', 'Rosenmormor'),
    L('Her roses win every prize at the village fair, and so does her kalaha. Lemonade is on the house.', 'Hennes rosor vinner varje pris på byns marknad, och det gör hennes kalaha också. Saften bjuder hon på.'),
    'garden', 'gentle', ['Roses need patience. So does kalaha.', 'Rosor kräver tålamod. Det gör kalaha också.'], '#e86a9a',
    { fem: true, skin: SKIN[0], age: 0.85, hair: 'bun', hairColor: HAIR.white, eyewear: 'reading', frameColor: '#8a3a5a', hat: 'sunhat', hatColor: '#e8d39a', hatBand: '#d6336c', hatFlower: '#ff8fab', outfit: 'apron', outfitColor: '#fbeef2', pattern: 'floral', patternColor: '#d6336c', patternColor2: '#ff9f1c', outfitColor2: '#a9cbe8', acc: ['pearls'], prop: 'lemonade', drink: '#ffe27a', accent: '#ff6b8a', kit: 'pouch', pouchColor: '#d6336c', build: 'curvy', face: 'round', eyes: 'hooded', eyeColor: EYES.blue }],
  ['kenji', 3, 'Kenji Mori', L('The Bonsai Master', 'Bonsaimästaren'),
    L('Has shaped the same juniper for forty years. Moves a seed with the same unhurried precision.', 'Har format samma en i fyrtio år. Flyttar ett frö med samma ostressade precision.'),
    'garden', 'wise', ['A small tree, a small seed — great patience.', 'Ett litet träd, ett litet frö – stort tålamod.'], '#3d7a5a',
    { skin: SKIN[2], age: 0.8, hair: 'short', hairColor: HAIR.grey, facial: 'goatee', eyewear: 'round', outfit: 'apron', outfitColor: '#2f4a6a', outfitColor2: '#e8e2d4', stitch: '#d8d0bc', prop: 'tea', accent: '#3d7a5a', kit: 'board', build: 'slim', face: 'long', eyes: 'hooded', eyeColor: EYES.dark }],
  ['adaeze', 4, 'Adaeze Okafor', L('The Beekeeper', 'Biodlaren'),
    L('Keeps twelve hives behind the greenhouse and talks to every bee by name. Sweet smile, sharp sting.', 'Har tolv bikupor bakom växthuset och pratar med varje bi vid namn. Söt som honung, vass som ett stick.'),
    'garden', 'chatty', ['Busy as a bee, sweet as honey — sharp as a sting!', 'Flitig som ett bi, söt som honung – vass som ett stick!'], '#f3b229',
    { fem: true, skin: SKIN[8], age: 0.3, hair: 'short', hairColor: HAIR.black, hat: 'headwrap', hatColor: '#f3b229', outfit: 'shirt', outfitColor: '#f6efd8', acc: ['earrings', 'beads'], prop: 'tea', accent: '#f3b229', kit: 'heap', build: 'curvy', face: 'heart', eyes: 'almond', lips: '#8a3a2a' }],
  // ---- living room (5-8) ----
  ['arvid', 5, 'Grandpa Arvid Holm', L('The Knitting Grandpa', 'Stickande morfar'),
    L('Knits a sweater for every grandchild and counts stitches and seeds with the same quiet smile.', 'Stickar en tröja till varje barnbarn och räknar maskor och frön med samma stilla leende.'),
    'livingroom', 'gentle', ['Knit one, purl one, sow one.', 'En rät, en avig, ett frö.'], '#b8323a',
    { skin: SKIN[0], age: 0.9, hair: 'balding', hairColor: HAIR.white, facial: 'moustache', eyewear: 'reading', outfit: 'sweater', outfitColor: '#b8323a', yoke: '#f4efe4', yoke2: '#2a3a6a', prop: 'yarn', scarfColor: '#2f8fd8', kit: 'heap', build: 'average', face: 'round', eyes: 'hooded', eyeColor: EYES.blue }],
  ['priya', 6, 'Priya Sharma', L('The Puzzle Mum', 'Pusselmamman'),
    L('Finishes the Sunday crossword before breakfast and a thousand-piece puzzle before lunch.', 'Löser söndagskrysset före frukost och ett tusenbitarspussel före lunch.'),
    'livingroom', 'chatty', ['A thousand-piece puzzle? Easy. Six pits? Easier.', 'Ett pussel med tusen bitar? Lätt. Sex gropar? Ännu lättare.'], '#e8a33a',
    { fem: true, skin: SKIN[5], age: 0.4, hair: 'long', hairColor: HAIR.black, eyewear: 'cateye', frameColor: '#7a2a4a', outfit: 'cardigan', outfitColor: '#e8a33a', outfitColor2: '#c2185b', acc: ['earrings', 'bangles'], prop: 'tea', accent: '#c2185b', kit: 'board', build: 'curvy', face: 'oval', eyes: 'almond', lips: '#9a2a4a' }],
  ['otto', 7, 'Otto Becker', L('The Armchair Critic', 'Fåtöljkritikern'),
    L('Has an opinion on every move ever made — usually that it was wrong. Rarely leaves his armchair.', 'Har en åsikt om varje drag som någonsin gjorts – oftast att det var fel. Lämnar sällan fåtöljen.'),
    'livingroom', 'grumpy', ['I’ve read the rulebook. Twice. You haven’t.', 'Jag har läst regelboken. Två gånger. Det har inte du.'], '#6b6b5a',
    { skin: SKIN[1], age: 0.65, hair: 'short', hairColor: HAIR.grey, facial: 'moustache', eyewear: 'glasses', frameColor: '#3a2a1a', outfit: 'cardigan', outfitColor: '#6b6b4a', outfitColor2: '#e9e4d4', prop: 'coffee', kit: 'pouch', pouchColor: '#5a4a3a', build: 'heavy', face: 'square', eyes: 'down', eyeColor: EYES.grey }],
  ['lulu', 8, 'Lulu Chen', L('The Teen Streamer', 'Tonårsstreamern'),
    L('Sixteen, two hundred thousand followers and a live chat that never sleeps. Every capture gets a replay.', 'Sexton år, tvåhundratusen följare och en livechatt som aldrig sover. Varje fångst får en repris.'),
    'livingroom', 'boastful', ['Chat, watch me destroy this board!', 'Chatten, kolla när jag krossar det här brädet!'], '#8a5ad6',
    { fem: true, skin: SKIN[2], age: 0.02, hair: 'pixie', hairColor: HAIR.teal, hat: 'headphones', hatColor: '#ff6fb5', hatBand: '#ffffff', outfit: 'hoodie', outfitColor: '#8a5ad6', outfitColor2: '#ffffff', print: '#ffd166', acc: ['studs'], kit: 'board', build: 'slim', face: 'heart', eyes: 'almond', eyeColor: EYES.dark, lips: '#d0507a' }],
  // ---- café (9-12) ----
  ['jonas', 9, 'Jonas Weber', L('The Barista', 'Baristan'),
    L('Draws a perfect leaf in every latte and a perfect trap on every board. Oat milk, no mercy.', 'Ritar ett perfekt löv i varje latte och en perfekt fälla på varje bräde. Havremjölk, ingen nåd.'),
    'cafe', 'chatty', ['One oat flat white and one crushing defeat, coming up!', 'En havre-flat white och ett krossande nederlag, kommer strax!'], '#8a5a3a',
    { skin: SKIN[1], age: 0.25, hair: 'manbun', hairColor: HAIR.brown, facial: 'beard', outfit: 'apron', outfitColor: '#3a2a22', outfitColor2: '#e9e4d8', apronLogo: true, stitch: '#c9a36a', acc: ['watch'], accent: '#c9a36a', prop: 'coffee', kit: 'pouch', pouchColor: '#8a5a2a', build: 'average', face: 'oval', eyeColor: EYES.hazel }],
  ['amelie', 11, 'Amélie Durand', L('The Pastry Chef', 'Konditorn'),
    L('Her mille-feuille has a waiting list. So does a rematch against her.', 'Hennes mille-feuille har kölista. Det har en revansch mot henne också.'),
    'cafe', 'boastful', ['My croissants have forty layers. My strategy has more.', 'Mina croissanter har fyrtio lager. Min strategi har fler.'], '#d6336c',
    { fem: true, skin: SKIN[1], age: 0.3, hair: 'bob', hairColor: HAIR.dark, hat: 'chef', outfit: 'chefcoat', outfitColor: '#fbfaf6', outfitColor2: '#d6336c', acc: ['studs'], prop: 'coffee', kit: 'board', build: 'slim', face: 'diamond', eyes: 'almond', eyeColor: EYES.blue, lips: '#c22a4a' }],
  ['tariq', 12, 'Tariq Haddad', L('The Café Philosopher', 'Kaféfilosofen'),
    L('Holds court at the corner table with cardamom coffee and an argument for every move.', 'Håller hov vid hörnbordet med kardemummakaffe och ett argument för varje drag.'),
    'cafe', 'wise', ['I sow, therefore I am.', 'Jag sår, alltså finns jag.'], '#7a5a3a',
    { skin: SKIN[4], age: 0.6, hair: 'slick', hairColor: HAIR.grey, facial: 'beard', eyewear: 'glasses', frameColor: '#5a3a1a', outfit: 'vest', outfitColor: '#5a4a3a', pattern: 'check', patternColor: '#4a3a2a', outfitColor2: '#efe8da', neck: 'tie', tieColor: '#7a2a2a', acc: ['watchchain'], prop: 'coffee', kit: 'board', build: 'average', face: 'long', nose: 'aquiline', eyes: 'hooded' }],
  // ---- beach (13-16) ----
  ['kai', 13, 'Kai Makoa', L('The Surfer', 'Surfaren'),
    L('Up at dawn for the waves, down on the sand for kalaha. Totally relaxed, totally ruthless.', 'Uppe i gryningen för vågorna, nere på sanden för kalaha. Helt avslappnad, helt hänsynslös.'),
    'beach', 'gentle', ['Ride the wave, sow the seeds, dude.', 'Rid på vågen, så fröna, polarn.'], '#1f8fa8',
    { skin: SKIN[5], age: 0.15, hair: 'long', hairColor: HAIR.sandy, facial: 'stubble', outfit: 'hawaiian', outfitColor: '#1f8fa8', pattern: 'floral', patternColor: '#ffd166', patternColor2: '#ff6b6b', acc: ['lei'], flowerColor: '#ff6b8a', prop: 'coconut', kit: 'heap', build: 'average', face: 'oval', eyeColor: EYES.brown }],
  ['zanele', 14, 'Zanele Dlamini', L('The Lifeguard', 'Livräddaren'),
    L('Eagle eyes, a silver whistle and a reputation: nothing ever slips past her — least of all a capture.', 'Örnöga, en silvervissla och ett rykte: ingenting slinker förbi henne – minst av allt en fångst.'),
    'beach', 'boastful', ['No running by the pool — and no escaping my captures!', 'Ingen spring vid poolen – och ingen flykt undan mina fångster!'], '#e8342a',
    { fem: true, skin: SKIN[7], age: 0.2, hair: 'braids', hairColor: HAIR.black, eyewear: 'sunglasses', frameColor: '#ffffff', outfit: 'tank', outfitColor: '#e8342a', acc: ['whistle', 'studs'], accent: '#f6d24a', kit: 'pouch', pouchColor: '#e8342a', build: 'slim', face: 'oval', eyes: 'almond', lips: '#8a2a2a' }],
  ['luca', 15, 'Luca Ferri', L('The Gelato Man', 'Glassmannen'),
    L('Runs the striped ice-cream cart on the promenade. Forty flavours, one strategy: more for Luca.', 'Driver den randiga glassvagnen på strandpromenaden. Fyrtio smaker, en strategi: mer till Luca.'),
    'beach', 'chatty', ['Three scoops of seeds, coming right up!', 'Tre kulor frön, kommer genast!'], '#e8a0b8',
    { skin: SKIN[2], age: 0.5, hair: 'short', hairColor: HAIR.dark, facial: 'handlebar', hat: 'flatcap', hatColor: '#f6f2ea', outfit: 'shirt', outfitColor: '#fbf6f0', pattern: 'stripes', patternColor: '#f2b8c8', neck: 'bowtie', tieColor: '#d6336c', prop: 'lemonade', drink: '#ffd0e0', accent: '#d6336c', kit: 'heap', build: 'heavy', face: 'round', nose: 'roman', eyeColor: EYES.brown }],
  ['ole', 16, 'Captain Ole Nygaard', L('The Old Sea Captain', 'Den gamle sjökaptenen'),
    L('Fifty years at sea, three shipwrecks and one lucky pouch of seeds that came through them all.', 'Femtio år till sjöss, tre skeppsbrott och en lyckopung med frön som klarade dem alla.'),
    'beach', 'wise', ['I’ve sailed seven seas. Your six pits don’t scare me.', 'Jag har seglat de sju haven. Dina sex gropar skrämmer mig inte.'], '#1f3a6a',
    { skin: SKIN[0], age: 0.85, hair: 'short', hairColor: HAIR.white, facial: 'beard', hat: 'captain', outfit: 'sweater', outfitColor: '#1f3a6a', prop: 'coffee', kit: 'pouch', pouchColor: '#2f5d8a', build: 'broad', face: 'square', eyes: 'hooded', eyeColor: EYES.blue }],
  // ---- game room (17-21) ----
  ['dex', 17, 'Dex Park', L('The Retro Gamer', 'Retrospelaren'),
    L('Owns every console ever made and holds the high score on most of them. Plays kalaha at sixty frames per second.', 'Äger varenda spelkonsol som tillverkats och har rekordet på de flesta. Spelar kalaha i sextio bilder per sekund.'),
    'gameroom', 'boastful', ['Up, up, down, down… kidding. I don’t need cheats.', 'Upp, upp, ner, ner … skojar bara. Jag behöver inga fusk.'], '#3ae8ff',
    { skin: SKIN[2], age: 0.15, hair: 'short', hairColor: HAIR.black, hat: 'cap', capBack: true, hatColor: '#e8342a', hatBand: '#1a1a1a', eyewear: 'glasses', frameColor: '#1a1a1a', outfit: 'tshirt', outfitColor: '#1d1d2b', print: '#3ae8ff', acc: ['phones'], accent: '#3ae8ff', prop: 'lemonade', drink: '#7af0ff', kit: 'board', build: 'slim', face: 'oval', eyes: 'narrow' }],
  ['bea', 18, 'Bea Kowalski', L('The Pinball Wizard', 'Flipperdrottningen'),
    L('Never tilts, never blinks. Her flipper reflexes make short work of any board.', 'Tiltar aldrig, blinkar aldrig. Hennes flipperreflexer gör processen kort med vilket bräde som helst.'),
    'gameroom', 'hustler', ['Tilt? Never heard of it.', 'Tilt? Aldrig hört talas om.'], '#ff4fc3',
    { fem: true, skin: SKIN[1], age: 0.2, hair: 'bob', hairColor: HAIR.pink, outfit: 'tank', outfitColor: '#1a1a22', acc: ['studs', 'chain', 'bangles'], gem: '#ff4fc3', eyeshadow: '#8a2a8a', lips: '#8a1a4a', kit: 'heap', build: 'slim', face: 'heart', eyes: 'narrow', eyeColor: EYES.grey, mole: true }],
  ['nikolai', 19, 'Nikolai Orlov', L('The Speed-Chess Hustler', 'Blixtschackbluffaren'),
    L('Plays twenty boards at once in the park. Kalaha is just one more clock to beat.', 'Spelar tjugo bräden samtidigt i parken. Kalaha är bara ännu en klocka att slå.'),
    'gameroom', 'hustler', ['The clock is ticking. Mine never runs out.', 'Klockan tickar. Min tar aldrig slut.'], '#4a4a6a',
    { skin: SKIN[0], age: 0.55, hair: 'slick', hairColor: HAIR.dark, facial: 'stubble', outfit: 'suit', outfitColor: '#3a3a48', outfitColor2: '#efe9dc', neck: 'tie', tieColor: '#8a1a2a', acc: ['rings', 'watch'], kit: 'board', build: 'slim', face: 'long', eyes: 'narrow', eyeColor: EYES.grey, scar: true }],
  ['malik', 21, 'Malik Johnson', L('The Table-Football Champ', 'Bordsfotbollsmästaren'),
    L('Spins the rods so fast they hum. Brings the same wrist-snap speed to every sowing.', 'Snurrar stängerna så fort att de surrar. Sår med samma blixtsnabba handled.'),
    'gameroom', 'boastful', ['Spin it, slam it, score it!', 'Snurra, smäll, mål!'], '#1f5aa8',
    { skin: SKIN[7], age: 0.25, hair: 'buzz', hairColor: HAIR.black, facial: 'goatee', outfit: 'tracksuit', outfitColor: '#1f5aa8', outfitColor2: '#f6d24a', acc: ['chain', 'watch'], gem: '#f6d24a', kit: 'pouch', pouchColor: '#1f5aa8', build: 'broad', face: 'square' }],
  // ---- woods (22-25) ----
  ['rowan', 22, 'Ranger Rowan MacLeod', L('The Forest Ranger', 'Skogvaktaren'),
    L('Knows every trail, every owl and every stump that makes a good kalaha table.', 'Känner varje stig, varje uggla och varje stubbe som duger som kalahabord.'),
    'woods', 'gentle', ['Leave only footprints — and an empty store.', 'Lämna bara fotspår – och ett tomt förråd.'], '#5a7a3a',
    { fem: true, skin: SKIN[0], age: 0.3, hair: 'ponytail', hairColor: HAIR.auburn, accent: '#3a5a2a', freckles: true, hat: 'ranger', hatColor: '#9a7a4a', hatBand: '#3a2a1a', outfit: 'safari', outfitColor2: '#7a8a5a', badge: '#2f5a2a', acc: ['studs'], kit: 'pouch', pouchColor: '#5a4a2a', build: 'slim', face: 'oval', eyeColor: EYES.green }],
  ['bjorn', 23, 'Björn Ek', L('The Lumberjack', 'Skogshuggaren'),
    L('Fells a pine before breakfast and a challenger before lunch. Few words, strong coffee.', 'Fäller en tall före frukost och en utmanare före lunch. Få ord, starkt kaffe.'),
    'woods', 'grumpy', ['Timber! There go your seeds.', 'Timmer! Där for dina frön.'], '#b8242a',
    { skin: SKIN[1], age: 0.4, hair: 'short', hairColor: HAIR.chestnut, facial: 'beard', hat: 'beanie', hatColor: '#3a3a3a', pomColor: '#c8243a', outfit: 'shirt', outfitColor: '#b8242a', pattern: 'plaid', patternColor: '#1a1a1a', patternColor2: '#e8c66a', prop: 'coffee', kit: 'heap', build: 'broad', face: 'square', hairyArms: true, eyeColor: EYES.blue }],
  ['elsa', 24, 'Elsa Virtanen', L('The Mushroom Forager', 'Svampplockerskan'),
    L('Wanders the deep woods with a basket and a pouch of lucky seeds. Swears the moss tells her the best move.', 'Strövar i djupa skogen med en korg och en pung lyckofrön. Svär på att mossan viskar fram bästa draget.'),
    'woods', 'mystic', ['The forest whispers which pit to choose.', 'Skogen viskar vilken grop jag ska välja.'], '#4a6a4a',
    { fem: true, skin: SKIN[0], age: 0.35, hair: 'braids', hairColor: HAIR.platinum, accent: '#c8243a', outfit: 'sweater', outfitColor: '#4a6a4a', yoke: '#e8dcc2', yoke2: '#8a3a2a', acc: ['pendant'], gem: '#c8243a', prop: 'tea', kit: 'pouch', pouchColor: '#7a5a3a', build: 'slim', face: 'long', eyes: 'round', eyeColor: EYES.green }],
  ['hugo', 25, 'Hugo Lambert', L('The Birdwatcher', 'Fågelskådaren'),
    L('Has logged four hundred bird species and every move you have ever made. Patient as a heron.', 'Har noterat fyrahundra fågelarter och varje drag du någonsin gjort. Tålmodig som en häger.'),
    'woods', 'wise', ['Shh… a rare capture is about to land.', 'Sch … en sällsynt fångst är på väg in.'], '#8a8a5a',
    { skin: SKIN[1], age: 0.7, hair: 'short', hairColor: HAIR.grey, facial: 'moustache', hat: 'bucket', hatColor: '#8a8a5a', eyewear: 'round', outfit: 'safari', outfitColor2: '#d8ccaa', vest: '#6a7a4a', acc: ['binoculars'], kit: 'board', build: 'slim', face: 'long', eyes: 'hooded', eyeColor: EYES.hazel }],
  // ---- jungle (26-29) ----
  ['imani', 26, 'Dr. Imani Mwangi', L('The Botanist Explorer', 'Botanikern'),
    L('Has catalogued two hundred new plant species. Carries rare seeds from every expedition — and plays with them.', 'Har katalogiserat tvåhundra nya växtarter. Bär sällsynta frön från varje expedition – och spelar med dem.'),
    'jungle', 'wise', ['Every seed is a forest waiting to happen.', 'Varje frö är en skog som väntar på att bli till.'], '#8a7a4a',
    { fem: true, skin: SKIN[7], age: 0.45, hair: 'locs', hairColor: HAIR.black, hat: 'pith', hatColor: '#e8dcb8', hatBand: '#5a3a1a', outfit: 'safari', outfitColor2: '#efe6cc', vest: '#8a7a4a', acc: ['studs', 'pendant'], gem: '#4fb653', kit: 'board', build: 'slim', face: 'oval', eyes: 'almond', eyeColor: EYES.dark }],
  ['santiago', 27, 'Santiago Rojas', L('The River Guide', 'Flodguiden'),
    L('Has paddled every bend of the river and never stops talking. Fast hands, faster stories.', 'Har paddlat varje krök av floden och slutar aldrig prata. Snabba händer, ännu snabbare historier.'),
    'jungle', 'chatty', ['Hold on tight — the river’s fast and so am I!', 'Håll i dig – floden är snabb och det är jag också!'], '#2a8a5a',
    { skin: SKIN[4], age: 0.3, hair: 'curly', hairColor: HAIR.dark, facial: 'stubble', hat: 'bandana', hatColor: '#2a8a5a', outfit: 'shirt', outfitColor: '#e8a33a', acc: ['watch'], prop: 'coconut', kit: 'heap', build: 'average', face: 'oval', eyeColor: EYES.brown }],
  ['mei', 28, 'Mei Lin Tan', L('The Orchid Hunter', 'Orkidéjägaren'),
    L('Grew up playing congkak on her grandmother’s porch in Melaka. Now she hunts orchids — and opponents.', 'Växte upp med congkak på mormors veranda i Melaka. Nu jagar hon orkidéer – och motståndare.'),
    'jungle', 'artist', ['At home we call it congkak — and I never lose.', 'Hemma kallar vi det congkak – och jag förlorar aldrig.'], '#c86ad6',
    { fem: true, skin: SKIN[3], age: 0.25, hair: 'long', hairColor: HAIR.black, acc: ['flower', 'earrings'], flowerColor: '#c86ad6', outfit: 'blouse', outfitColor: '#eef6e4', pattern: 'leaves', patternColor: '#2e7d4a', patternColor2: '#5aa86a', patternColor3: '#c86ad6', kit: 'board', build: 'slim', face: 'heart', eyes: 'almond', eyeColor: EYES.dark, lips: '#b03a5a' }],
  ['rangi', 29, 'Rangi Parata', L('The Adventurer', 'Äventyraren'),
    L('Has crossed three jungles on foot and never once lost his greenstone pendant — or a game.', 'Har korsat tre djungler till fots och aldrig tappat sin gröna stenamulett – eller ett parti.'),
    'jungle', 'boastful', ['I’ve crossed jungles. Your side of the board is a stroll.', 'Jag har korsat djungler. Din sida av brädet är en promenad.'], '#2a7a5a',
    { skin: SKIN[5], age: 0.35, hair: 'manbun', hairColor: HAIR.black, facial: 'beard', accent: '#2a7a5a', outfit: 'tank', outfitColor: '#3a5a3a', acc: ['pendant'], gem: '#22bfae', kit: 'pouch', pouchColor: '#5a4a2a', build: 'broad', face: 'square', eyes: 'almond' }],
  // ---- club (30-34) ----
  ['yara', 31, 'DJ Yara Santos', L('The Club DJ', 'Klubb-DJ:n'),
    L('Spins until dawn and drops a capture exactly on the beat. The dance floor follows her every move.', 'Spelar till gryningen och släpper en fångst exakt på takten. Dansgolvet följer varje drag hon gör.'),
    'club', 'artist', ['Drop the beat — and drop your seeds!', 'Släpp beatet – och släpp dina frön!'], '#00d2ff',
    { fem: true, skin: SKIN[7], age: 0.15, hair: 'afro', hairColor: HAIR.black, hat: 'headphones', hatColor: '#ff4fc3', hatBand: '#3ae8ff', outfit: 'tank', outfitColor: '#121826', acc: ['chain', 'earrings'], gem: '#3ae8ff', lips: '#8a2a5a', eyeshadow: '#3a8ad6', kit: 'heap', build: 'slim', face: 'oval', eyes: 'almond' }],
  ['bruno', 32, 'Bruno Kask', L('The Bouncer', 'Dörrvakten'),
    L('Nobody gets past Bruno. Not party crashers, not VIPs and definitely not your seeds.', 'Ingen kommer förbi Bruno. Inte objudna gäster, inte VIP-gäster och definitivt inte dina frön.'),
    'club', 'grumpy', ['You’re not on the list. Your seeds aren’t either.', 'Du står inte på listan. Det gör inte dina frön heller.'], '#3a3a48',
    { skin: SKIN[1], age: 0.4, hair: 'bald', hairColor: HAIR.dark, facial: 'goatee', eyewear: 'sunglasses', outfit: 'suit', outfitColor: '#1a1a22', outfitColor2: '#2a2a33', neck: 'tie', tieColor: '#111111', acc: ['studs', 'rings'], kit: 'pouch', pouchColor: '#2a2a33', build: 'broad', face: 'square', jaw: 1.15, scar: true }],
  ['sienna', 33, 'Sienna Brooks', L('The Mixologist', 'Bartendern'),
    L('Her cocktails come with a twist; so does every one of her moves.', 'Hennes drinkar serveras med en twist – och det gör vartenda drag hon gör också.'),
    'club', 'flirty', ['Shaken, stirred… captured.', 'Skakad, omrörd … fångad.'], '#2ecc71',
    { fem: true, skin: SKIN[3], age: 0.2, hair: 'wavy', hairColor: HAIR.blonde, outfit: 'vest', outfitColor: '#121212', outfitColor2: '#ffffff', neck: 'bowtie', tieColor: '#c2185b', prop: 'cocktail', accent: '#2ecc71', acc: ['earrings', 'bangles'], lips: '#b0284a', kit: 'heap', build: 'slim', face: 'heart', eyeColor: EYES.amber }],
  ['theo', 34, 'Theo Papadakis', L('The Club Owner', 'Klubbägaren'),
    L('Owns the hottest club in town and the best table in it. The house always wins — and he is the house.', 'Äger stans hetaste klubb och det bästa bordet i den. Huset vinner alltid – och han är huset.'),
    'club', 'hustler', ['My club, my rules, my seeds.', 'Min klubb, mina regler, mina frön.'], '#d4a017',
    { skin: SKIN[3], age: 0.45, hair: 'slick', hairColor: HAIR.black, facial: 'stubble', eyewear: 'aviators', outfit: 'suit', outfitColor: '#f5f3ee', outfitColor2: '#1a1a1a', pocketSquare: '#d4a017', acc: ['chain', 'rings', 'watch'], gem: '#d4a017', kit: 'board', build: 'average', face: 'diamond', eyes: 'narrow' }],
  // ---- lounge (35-39) ----
  ['henrik', 35, 'Henrik Dahl', L('The Sommelier', 'Sommelieren'),
    L('Can name the vineyard from a single sip and your next move from a single glance.', 'Kan säga vilken vingård det är efter en enda klunk och ditt nästa drag efter en enda blick.'),
    'lounge', 'wise', ['A full-bodied store with notes of victory.', 'Ett fylligt förråd med toner av seger.'], '#7a0a1e',
    { skin: SKIN[0], age: 0.5, hair: 'slick', hairColor: HAIR.blonde, outfit: 'vest', outfitColor: '#5a0e1e', outfitColor2: '#f4efe6', neck: 'tie', tieColor: '#2a1a1a', acc: ['watchchain', 'cufflinks'], prop: 'wine', drink: '#7a0a1e', kit: 'pouch', pouchColor: '#5a0e1e', build: 'slim', face: 'long', nose: 'aquiline', eyeColor: EYES.blue }],
  ['odette', 36, 'Odette Blackwood', L('The Jazz Singer', 'Jazzsångerskan'),
    L('Her voice turns the lounge silent; her captures turn opponents pale.', 'Hennes röst får loungen att tystna; hennes fångster får motståndarna att blekna.'),
    'lounge', 'flirty', ['Let me sing you a little song about empty pits…', 'Låt mig sjunga en liten visa om tomma gropar …'], '#3a5ad6',
    { fem: true, skin: SKIN[8], age: 0.35, hair: 'wavy', hairColor: HAIR.black, outfit: 'gown', outfitColor: '#2a4ab8', acc: ['earrings', 'pearls'], lips: '#8a1030', gloss: true, eyeshadow: '#3a5ad6', prop: 'cocktail', drink: '#ffe08a', accent: '#d4a017', kit: 'heap', build: 'curvy', face: 'oval', eyes: 'almond' }],
  ['gus', 37, 'Augustus “Gus” Thorne', L('The Jazz Pianist', 'Jazzpianisten'),
    L('Has played the lounge piano every night for forty years. Improvises every move — and every move swings.', 'Har spelat på loungens flygel varje kväll i fyrtio år. Improviserar varje drag – och varje drag svänger.'),
    'lounge', 'artist', ['Eighty-eight keys, six pits — same music.', 'Åttioåtta tangenter, sex gropar – samma musik.'], '#141418',
    { skin: SKIN[8], age: 0.8, hair: 'short', hairColor: HAIR.white, facial: 'moustache', eyewear: 'round', outfit: 'tuxedo', outfitColor: '#141418', outfitColor2: '#ffffff', neck: 'bowtie', tieColor: '#141418', acc: ['rings', 'cufflinks'], prop: 'wine', drink: '#c88a2a', kit: 'board', build: 'average', face: 'round', eyes: 'hooded' }],
  ['valentina', 38, 'Contessa Valentina Ricci', L('The Socialite', 'Societetsdamen'),
    L('Hosts the most exclusive soirées on the lake and keeps a velvet pouch of seeds for special guests.', 'Håller de mest exklusiva soaréerna vid sjön och har en sammetspung med frön till speciella gäster.'),
    'lounge', 'boastful', ['Darling, I usually play with pearls. Seeds will do.', 'Älskling, jag brukar spela med pärlor. Frön får duga.'], '#0f6a5a',
    { fem: true, skin: SKIN[1], age: 0.55, hair: 'wavy', hairColor: HAIR.auburn, outfit: 'gown', outfitColor: '#0f6a5a', acc: ['pearls', 'earrings', 'rings'], gem: '#0f6a5a', lips: '#a0203a', gloss: true, eyeshadow: '#3a6a5a', prop: 'wine', drink: '#f4e7a0', kit: 'pouch', pouchColor: '#5a0e3a', build: 'slim', face: 'diamond', eyeColor: EYES.green, mole: true }],
  ['abena', 39, 'Nana Abena Owusu', L('The Oware Legend', 'Owarelegenden'),
    L('Undefeated oware champion of Kumasi for thirty years. Came to the city for one last challenge: you.', 'Obesegrad owaremästare i Kumasi i trettio år. Kom till staden för en sista utmaning: dig.'),
    'lounge', 'wise', ['In my village, children learn oware before they learn to read.', 'I min by lär sig barnen oware innan de lär sig läsa.'], '#f3b229',
    { fem: true, skin: SKIN[8], age: 0.9, hair: 'short', hairColor: HAIR.white, hat: 'headwrap', hatColor: '#c8243a', eyewear: 'reading', frameColor: '#d4a017', outfit: 'tunic', pattern: 'kente', outfitColor: '#f3b229', patternColor: '#1f8a4c', patternColor2: '#c8243a', patternColor3: '#1a1a1a', outfitColor2: '#1a1a1a', acc: ['beads', 'earrings'], kit: 'board', build: 'curvy', face: 'round', eyes: 'hooded' }],
];

const BOSSES = [
  ['silas', 10, 'boss', 'Sly Silas Crane', L('Boss · Sticky Fingers', 'Boss · Klibbfingret'),
    L('A café conjurer with honey-sweet manners and sticky fingers. Blink, and two of your seeds are already in his top hat.', 'En kaféillusionist med honungssöta manér och klibbiga fingrar. Blinka, så ligger två av dina frön redan i hans cylinderhatt.'),
    'cafe', '#f6a81a', 'sticky',
    { skin: SKIN[1], age: 0.5, hair: 'slick', hairColor: HAIR.dark, facial: 'handlebar', eyes: 'narrow', eyeColor: EYES.amber, eyewear: 'monocle', hat: 'tophat', hatColor: '#2a1a3a', hatBand: '#f6a81a', hatSeeds: true, outfit: 'suit', outfitColor: '#4a1a6a', pattern: 'pinstripe', patternColor: '#8a5aaa', outfitColor2: '#f6efe0', neck: 'bowtie', tieColor: '#f6a81a', acc: ['rings', 'cufflinks', 'watch'], pocketSquare: '#f6a81a', goldTooth: true, kit: 'pouch', pouchColor: '#4a1a6a', build: 'slim', face: 'diamond', brow: 1.3, gem: '#f6a81a', portraitBox: [44, -48, 312, 312] }],
  ['vivi', 20, 'boss', 'Vivi Volt', L('Boss · Queen of Encores', 'Boss · Extranummerdrottningen'),
    L('Pop idol, arcade legend and owner of every high score in the game room. When the crowd shouts “encore”, she takes another turn.', 'Popidol, arkadlegend och innehavare av varje rekord i spelhallen. När publiken ropar ”extranummer” tar hon en tur till.'),
    'gameroom', '#ff4fc3', 'encore',
    { fem: true, skin: SKIN[4], age: 0.25, hair: 'long', hairColor: HAIR.pink, outfit: 'gown', outfitColor: '#c2187a', accent: '#ff4fc3', acc: ['earrings', 'bangles', 'rings'], lips: '#e0115f', gloss: true, eyeshadow: '#3ae8ff', kit: 'heap', build: 'curvy', face: 'heart', eyes: 'almond', eyeColor: EYES.amber, gem: '#ff4fc3', portraitBox: [56, -10, 288, 288] }],
  ['nyx', 30, 'boss', 'Madame Nyx', L('Boss · Smoke & Mirrors', 'Boss · Rök och speglar'),
    L('Nobody knows who owns the club — only that Madame Nyx sits at the best table, wrapped in fog. When she plays, you can no longer see how many seeds lie in your pits.', 'Ingen vet vem som äger klubben – bara att Madame Nyx sitter vid det bästa bordet, insvept i dimma. När hon spelar kan du inte längre se hur många frön som ligger i dina gropar.'),
    'club', '#5ad8c8', 'smoke',
    { fem: true, skin: SKIN[3], age: 0.4, hair: 'long', hairColor: HAIR.blueblack, hat: 'wide', hatColor: '#121218', hatBand: '#5ad8c8', eyewear: 'masque', maskColor: '#121218', eyeColor: EYES.grey, outfit: 'tuxedo', outfitColor: '#16161e', outfitColor2: '#e8e8f0', neck: 'bowtie', tieColor: '#5ad8c8', acc: ['earrings', 'rings'], gem: '#5ad8c8', lips: '#5a1a4a', gloss: true, kit: 'board', build: 'slim', face: 'diamond', eyes: 'almond', brow: 0.9, portraitBox: [50, -14, 300, 300] }],
  ['obsidian', 40, 'megaboss', 'Obsidian, the Seed Emperor', L('Megaboss · The Seed Emperor', 'Megaboss · Fröets kejsare'),
    L('The undefeated Kalaha Grandmaster. Crowned with seed-gems and wrapped in a storm, he steals, repeats and hides — all at once. Until tonight?', 'Den obesegrade stormästaren i kalaha. Krönt med frösmycken och insvept i en storm stjäl, upprepar och döljer han – allt på en gång. Förrän i kväll?'),
    'lounge', '#6a7aff', 'storm',
    { skin: SKIN[6], age: 0.5, hair: 'locs', hairColor: HAIR.black, locBeads: true, facial: 'beard', eyes: 'almond', outfit: 'royal', outfitColor: '#2a1a5a', outfitColor2: '#0a0a1e', acc: ['rings', 'earrings'], kit: 'board', build: 'broad', face: 'square', jaw: 1.12, brow: 1.5, gem: '#6ab8ff', portraitBox: [50, -24, 300, 300] }],
];

const PLAYERS = [
  ['mira', 'Mira Lind', L('The Bright Sower', 'Den glada såerskan'),
    L('A curious young player from the archipelago who learned kalaha on rainy summer days at the cottage.', 'En nyfiken ung spelare från skärgården som lärde sig kalaha under regniga sommardagar på landet.'),
    '#2f6fb0', { fem: true, skin: SKIN[0], hair: 'ponytail', hairColor: HAIR.ginger, accent: '#d23a3a', freckles: true, outfit: 'sweater', outfitColor: '#2f6fb0', yoke: '#f4efe4', yoke2: '#d23a3a', acc: ['studs'], kit: 'pouch', pouchColor: '#d23a3a', build: 'slim', age: 0.05, face: 'heart', eyes: 'round', eyeColor: EYES.blue, lips: '#c0504a' }],
  ['kofi', 'Kofi Mensah', L('The Oware Prodigy', 'Owareunderbarnet'),
    L('Learned oware from his grandmother in Accra and is now taking on the whole world, one pit at a time.', 'Lärde sig oware av sin mormor i Accra och utmanar nu hela världen, en grop i taget.'),
    '#1f8a4c', { skin: SKIN[8], hair: 'short', hairColor: HAIR.black, facial: 'stubble', outfit: 'shirt', outfitColor: '#1f8a4c', acc: ['beads', 'watch'], kit: 'board', build: 'average', age: 0.1, face: 'oval', eyes: 'almond', eyeColor: EYES.dark }],
  ['hilde', 'Oma Hilde', L('The Grandmother Champion', 'Mästarmormor'),
    L('Eighty-one years young, never without her tea and the most feared player in the whole allotment association.', 'Åttioett år ung, aldrig utan sitt te och den mest fruktade spelaren i hela koloniföreningen.'),
    '#8e5aa8', { fem: true, skin: SKIN[1], age: 0.9, hair: 'bun', hairColor: HAIR.white, eyewear: 'round', frameColor: '#6a1b9a', outfit: 'cardigan', outfitColor: '#8e5aa8', outfitColor2: '#f6efe6', acc: ['pearls', 'studs'], prop: 'tea', accent: '#8e5aa8', kit: 'heap', build: 'curvy', face: 'round', eyes: 'hooded', eyeColor: EYES.grey }],
];

function entry(o) {
  return Object.freeze(o);
}

export const ROSTER = [
  ...PLAYERS.map(([id, name, title, bio, color, tr]) => entry({
    id, kind: 'player', name, title, bio, scene: 'garden', color,
    quotes: quotesFor('player', null), traits: generateTraits(id, { ...tr, name }),
  })),
  ...REGULARS.map(([id, level, name, title, bio, scene, arch, catchphrase, color, tr]) => entry({
    id, kind: 'regular', level, name, title, bio, scene, color,
    quotes: quotesFor(arch, catchphrase), traits: generateTraits(id, { ...tr, name }),
  })),
  ...BOSSES.map(([id, level, kind, name, title, bio, scene, color, boss, tr]) => entry({
    id, kind, level, name, title, bio, scene, color,
    quotes: BOSS_QUOTES[boss], traits: generateTraits(id, { ...tr, boss, name }),
  })),
].sort((a, b) => (a.kind === 'player' ? -1 : 0) - (b.kind === 'player' ? -1 : 0) || (a.level || 0) - (b.level || 0));
