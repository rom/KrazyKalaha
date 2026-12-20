# Playing Krazy Kalaha

Start the server (see [INSTALL.md](INSTALL.md)) and open it in a browser,
for example <http://localhost:8080/>. Phones, tablets, desktops and 4K TVs
are all supported; press **F** (or Settings → Look → Full screen) for full
screen. On a phone you can also "Add to home screen".

Everything below is also in the game itself: **Help & rules** (or **F1**).

## Main menu

| Entry | What it does |
|-------|--------------|
| Continue | resume the campaign where you left it (saved in the browser) |
| New campaign | choose a player, your name and a difficulty, then start at level 1 |
| Quick match | one match with any variant (or your own custom rules), any difficulty, length, venue and opponent |
| Top 10 | the best campaign scores, overall and per difficulty |
| Settings | language, look, sound, keys |
| Help & rules | the rules of every variant, the krazy pits, the campaign and the controls |
| Demo | watch two computer players; it also starts by itself after a while on the title screen |
| Exit to arcade | only shown inside the Arcade launcher |

**Language:** click a flag — 🇬🇧 English or 🇸🇪 Svenska — in the top right
corner of the title screen. During a match the flag button in the header
switches language on the spot, and **Settings → Game → Language** offers the
same choice. All three are one setting, remembered in the browser.

## The board and a move

You own the row of pits nearest to you and the big **store** on your right.
Your opponent owns the far row and the store on the left.

1. Choose one of your pits that has seeds: click or tap it, use **← →** and
   **Enter**/**Space**, or press **1**–**7** to sow straight from pit 1–7
   (counted from the left).
2. The seeds are scooped up and sown one by one counter-clockwise: to the
   right along your row, into your store, then along your opponent's row.
3. Last seed in your store → you go again. Last seed in an empty pit of your
   own → you capture it together with the opposite pit.

Hovering a pit (or the first tap on a touch screen) shows a dashed marker
where the last seed will land: green means an extra turn, orange a capture.
Turn it off in **Settings → Game → Show where the last seed lands**.

**V** switches between the 2D and 3D board, also in the middle of a match.
In 3D you can drag the empty table to tilt the camera.

## Variants

| Variant | Board | In short |
|---------|-------|----------|
| Kalah | 6 pits × 4 seeds | the classic: stores, extra turns, captures of the opposite pit |
| Kalah 3 (beginner) | 6 × 3 | a shorter Kalah |
| Kalah 6 (tournament) | 6 × 6 | a long, deep Kalah |
| Avalanche | 6 × 4 | relay sowing: land in a non-empty pit and keep sowing from it; no captures |
| Oware (Abapa) | 6 × 4, no stores sown | capture 2 or 3 in the opponent's row (and the pits before), must feed, no grand slam, laps skip the start pit; 25 wins |
| Congkak | 7 × 7 | relay sowing plus captures from an empty pit of your own |
| Krazy Kalaha | 6 × 4 | Kalah with krazy pits: ★ star (extra turn), ✹ bomb (pit to your store), ↻ swirl (sow on), ×2 bonus seeds |
| Custom rules | 3–9 × 2–10 | choose pits, seeds, single or relay sowing, captures, empty captures and extra turns |

When one side has no seeds left, the game ends and each player banks the
seeds left on their own side (Oware: the remaining seeds go to the player
who still has them). Most seeds wins.

## Powers

In every match you get energy (⚡) from your stamina:

| Power | Cost | Key | Effect |
|-------|------|-----|--------|
| 💡 Hint | 1 | H | the engine marks the best pit |
| ↶ Undo | 2 | U, ⌫ | takes back your last move and the replies to it |
| 🫳 Steal | 4 | T | moves up to 3 seeds from the opponent's fullest pit into your store |

Bosses have powers too: **Sticky Fingers** (level 10) steals seeds,
**Encore** (20) takes an extra turn, **Smoke** (30) hides your seed counts
and the megaboss's **Seed Storm** (40) does it all.

## The campaign

Forty levels in nine venues: garden (1–4), living room (5–8), café (9–12),
beach (13–16), game room (17–21), woods (22–25), jungle (26–29), club
(30–34) and the rooftop lounge (35–40). Each level has its own opponent,
variant and music. Bosses wait at 10, 20 and 30 and the megaboss at 40; boss
matches (and every level from 25) are first to two games.

Every win raises your **XP** (and rank, from *Pebble* to *Krazy Legend*),
your **stamina** (more energy) and your **strength** (a bonus on every seed
you score). Every loss costs one of three lives. When the run ends (or you
beat level 40) your score goes to the top 10. **Menu → End campaign** ends
a run early.

Difficulties: Super easy, Easy, Normal, Hard, Super hard and Insane. They
change how deep the computer searches and how often it blunders, and
multiply your score by ×0.5, ×0.75, ×1, ×1.5, ×2 or ×3.

## Controls

| Action | Keyboard (default) | Gamepad |
|--------|--------------------|---------|
| Previous / next pit | ← → (A D), ↑ ↓ (W S) | D-pad / stick, LB / RB |
| Sow | Enter, Space | A |
| Sow from pit 1–7 | 1–7 | |
| Hint | H | X |
| Undo | U, Backspace | B |
| Steal | T | |
| 2D / 3D | V | Y |
| Menu / pause, back | Esc, P | Start |
| Help | F1, / | Select |
| Full screen | F | |

Every key can be changed in **Settings → Keys** (two keys per action). In
menus the arrow keys move between buttons and Enter chooses. Any key or tap
skips a film sequence and ends the demo.

## Settings

- **Game**: language, default difficulty, animation speed, highlight
  playable pits, show where the last seed lands, film sequences, reset,
  delete campaign progress.
- **Look**: 2D/3D, board (walnut, oak, ebony, bamboo, teak, marble, stone,
  krazy lacquer), seeds (glass gems, pebbles, cowrie shells, beans, marbles,
  candy), table, colour theme (Krazy, Earth, Jungle, Ocean, Neon, Noir, High
  contrast), accent colour, text size, graphics quality, reduced motion,
  full screen.
- **Sound**: music and effects volume, mute, the title of the current song.
- **Keys**: remap every action.

Settings are stored in the browser. The server operator can set the
defaults (language, difficulty, variant, view, theme, board and seed style,
volumes, demo delay) on the command line or in the config file, see
[INSTALL.md](INSTALL.md#all-options).

## Inside the Arcade launcher

When the game runs inside [the Arcade launcher](https://github.com/rom/arcadelauncher),
the menus show **Exit to arcade**, holding **Esc** returns to the launcher,
the launcher's key and gamepad mapping applies, and finished campaign runs
appear in the launcher's hall of fame.
