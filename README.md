# Krazy Kalaha

**Sow · Capture · Go krazy.** The classic mancala board game (kalaha) for the
web browser: seven rule sets plus your own custom rules, a 40-level campaign
through nine animated venues, forty-odd hand-animated characters, film
sequences, procedural music for every level, a 2D and a 3D board, English and
Swedish, and a hardened single-binary Go server.

![Title screen](docs/images/title.jpg)

| | |
|---|---|
| ![Kalah in 3D in the garden](docs/images/game-3d.jpg) | ![The same match in 2D](docs/images/game-2d.jpg) |
| ![Krazy Kalaha in the club](docs/images/krazy-club-3d.jpg) | ![Oware on the beach](docs/images/oware-beach-3d.jpg) |
| ![Congkak in the jungle](docs/images/congkak-jungle-2d.jpg) | ![Avalanche in the woods](docs/images/avalanche-woods-3d.jpg) |
| ![Kalah 6 in the rooftop lounge](docs/images/kalah_6-lounge-3d.jpg) | ![Kalah in the café](docs/images/kalah-cafe-2d.jpg) |
| ![Kalah 3 in the living room](docs/images/kalah_3-livingroom-3d.jpg) | ![Krazy Kalaha in the game room](docs/images/krazy-gameroom-2d.jpg) |
| ![A boss intro film sequence](docs/images/boss-intro.jpg) | ![The boss steps up](docs/images/boss-intro-2.jpg) |
| ![The campaign map](docs/images/campaign-map-boss.jpg) | ![New campaign](docs/images/new-campaign.jpg) |
| ![Built-in help, in Swedish](docs/images/help-krazy-sv.jpg) | ![Top 10, in Swedish](docs/images/top10-sv.jpg) |
| ![Settings](docs/images/settings-sv.jpg) | ![Demo mode on a 4K TV](docs/images/demo-4k.jpg) |

<p align="center"><img src="docs/images/phone-title.jpg" width="220" alt="Title on a phone"> &nbsp; <img src="docs/images/phone-game.jpg" width="220" alt="Playing on a phone"></p>

## Features

- **Rule sets, chosen at the start:** Kalah (6×4), Kalah 3 (beginner),
  Kalah 6 (tournament), Avalanche (relay sowing), Oware/Abapa, Congkak (7×7,
  relay with captures), **Krazy Kalaha** (star, bomb, swirl and ×2 pits) and
  **custom rules** (3–9 pits, 2–10 seeds, sowing, captures, extra turns).
- **Campaign:** 40 levels in nine venues — garden, living room, café, beach,
  game room, woods, jungle, club and lounge — one opponent per level, bosses
  at 10, 20, 30 and a megaboss at 40 with their own powers. **XP, stamina and
  strength** grow with every level you win; three lives; ranks from *Pebble*
  to *Krazy Legend*.
- **Six difficulties:** Super easy, Easy, Normal, Hard, Super hard, Insane —
  a Go alpha-beta engine compiled to WebAssembly, running in a Web Worker.
- **Powers:** hint, undo and steal, paid with energy from your stamina.
- **Characters:** 3 player avatars and 40 opponents as fully rigged SVG
  actors (breathing, blinking, moods, lip-sync, sowing and capturing with
  seeds in their hands), with biographies and quotes in both languages.
- **Film sequences:** intro, level and boss intros, wins, defeats, game
  over, finale and credits, with camera moves, letterbox and particles.
- **2D and 3D boards** (switch any time with **V**), eight board materials,
  six seed styles, seven colour themes, accent colour, text size.
- **Music and sound:** a different synthesised track for every level plus
  menu, boss and finale themes; synthesised sound effects.
- **Demo mode**, **built-in help** with rules and diagrams for every variant,
  **top 10** per difficulty, **remappable keys**, gamepad and touch.
- **Responsive:** phones (portrait board), tablets, desktops and 4K TVs.
- **English and Swedish** everywhere: follows the browser, or pick a flag in
  the top right corner.
- **Server:** one static Go binary with the client embedded; every option on
  the command line, in a JSON config file or in the environment; TLS with
  hot reload; Landlock, seccomp, capability dropping and `no_new_privs`;
  systemd unit, SELinux and AppArmor policies; scripts for self-signed and
  Let's Encrypt certificates.
- **[Arcade launcher](https://github.com/rom/arcadelauncher) ready:** starts
  with the launcher's arguments, reports scores to its hall of fame and exits
  back to it cleanly (`deploy/arcade/arcade-entry.json`).

## Quick start

```sh
make build                     # -> bin/krazykalaha (needs Go 1.24+)
./bin/krazykalaha -port 8080   # open http://localhost:8080/
```

Other ways to start it:

```sh
./bin/krazykalaha -config configs/krazykalaha.json
KRAZYKALAHA_PORT=9000 ./bin/krazykalaha
./bin/krazykalaha -help        # every option
```

`make test` runs the Go tests, `make jstest` the JavaScript rule tests
(which replay the Go engine's golden vectors), `make screenshots` refreshes
the images above.

## Documentation

- [docs/USAGE.md](docs/USAGE.md) — how to play: menus, rules, variants,
  powers, campaign, controls, settings
- [docs/INSTALL.md](docs/INSTALL.md) — building, configuration (every
  option), ports, systemd, HTTPS, reverse proxy, SELinux/AppArmor, arcade
  launcher, HTTP API
- [docs/DESIGN.md](docs/DESIGN.md) — design and architecture
- [docs/SECURITY.md](docs/SECURITY.md) — threat model and hardening

## License

GPL-3.0, see [LICENSE](LICENSE). three.js (MIT) is vendored in `web/vendor`.
