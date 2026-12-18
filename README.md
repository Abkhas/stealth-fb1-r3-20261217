# THE NIGHT TRAIN

[![make.fun · best-stealth-game-20261216-1200](https://make.fun/badge/best-stealth-game-20261216-1200.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200?utm_source=github&utm_medium=readme&utm_campaign=best-stealth-game-20261216-1200)
[![rank](https://make.fun/badge/best-stealth-game-20261216-1200/Abkhas/stealth-fb1-r3-20261217/rank.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-stealth-game-20261216-1200)
[![reward](https://make.fun/badge/best-stealth-game-20261216-1200/Abkhas/stealth-fb1-r3-20261217/reward.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200?utm_source=github&utm_medium=readme&utm_campaign=best-stealth-game-20261216-1200)

A top-down stealth heist on a night train. You are a small thief with a teal scarf who slips in from the front vestibule, crosses the carriage between four conductors' red vision cones, lifts one priced jewel case, and reaches the green rear door unseen.

The whole game is one 1024×640 sheet, drawn with Canvas 2D and plain ES modules. No libraries, no build step, no network requests.

## The heist

- **384 levels**: 48 carriages × 8 stops. Every carriage is a six-room walled maze (Sleeper Bay A, Sleeper Bay B, Dining Car, Mail Car, Luggage Cage, Conductor Cabin) joined by a central passage and two vertical passages V1/V2, with 40 wall segments and 14 doors. Carriage and stop change the cover kinds, conductor routes, speed, cone range and detection rate.
- **1,152 medals**: 3 per level — GHOST (peak WARY ≤ 60%), SWIFT (time ≤ par), CARRY (exit carrying the case).
- **20 cover kinds**: crates, trunks, seats, drapes, carts, barrels, racks, cabinets, bags, mail sacks and more. Every level fills 20 cover slots with at least 14 distinct kinds, every cover at least 40px on a side, labelled in-world.
- **4 conductors**: Mara, Ivo, Petr and Sana. Each has a distinct silhouette, a learnable patrol, and reactive states — patrol, looking away, dozing, waking, staring, distracted, losing interest — with timers and `?` WARY percentages.
- **The clock**: an 8.0s cycle. A tunnel gives a 168px dark safe band (light 0.3×, WARY cools 25% faster inside it); a station narrows the band to 64px and brightens the floor 1.8×. The band swings across the carriage on a 12s period.
- **BANK vs CARRY**: at the jewel case press `E` to BANK ($1,140, clears every conductor's WARY, you still have to walk out) or `C` to CARRY ($1,710, slower, +2% WARY/s heat, and the alarm confiscates the case if you are caught). The decision is worth $570.
- **Priced moves**: WAIT 3.2s costs $44 and resets WARY; a coin lure costs $18 (150px noise, 2.2s distraction); a dash costs $28 (0.2s burst, 150px noise, 2.0s cooldown); the brake cord is free once per level (freezes the clock 6.0s, 260px noise, all conductors +28% WARY).
- **Grades**: S (at or under par, peak WARY ≤ 60%, tolls ≤ $44), A (≤ 1.25× par, peak ≤ 85%), B (escaped), F (caught). Par is 20s + 1.5s per stop.
- **WARY**: 0–100% per conductor. 100% is caught. A near miss is logged when a conductor loses you after 55% or more. Progress and best grades save to `localStorage`.

## Controls

| Key | Action |
| --- | --- |
| `WASD` / arrows | Move |
| `E` | Bank the case ($1,140); walk into the green EXIT to leave |
| `C` | Carry the case ($1,710) |
| `Space` | Wait 3.2s ($44) |
| `Q` | Coin lure ($18) |
| `Shift` | Dash ($28) |
| `R` | Brake cord (once per level) |
| `P` / `Esc` | Pause (resume, restart, almanac, title, mute) |
| `Enter` | Confirm / next level / retry |
| `A` | Almanac (level select) |
| `H` | How to play |
| `M` | Mute |

## Screenshots

All four are real renders of the game's own code, captured in headless Chrome with `node tools/capture.mjs screenshots`.

1. `screenshots/1-cover.jpg` — the cover sheet: level 9 (L9, Brass Sleeper · Hollow Mile) staged at 20.8s with the tunnel band at 168px, the thief in cover at the jewel case with the BANK/CARRY prompt, PETR staring at 75% after losing the thief at 76% (near-miss strip), Ivo losing 15%, Mara dozing, Sana patrolling, labelled covers, the ghost route, the NEXT MOVE / FORECAST / WATCH rail, and the payout arithmetic.
2. `screenshots/2-recovery.jpg` — the Patrol Almanac: level 23 (L23, Cinder Sleeper · Fog Basin) with the GUARD MEMORY forecast for Ivo (next turn NORTH, looks away 0.8s, seen after 24%), four conductor cards with cone range and patrol speed, and the 48×8 level grid (30/384 cleared, 45/1,152 medals).
3. `screenshots/3-alarm.jpg` — the alarm state: level 30 (L30, Dusk Sleeper · Lantern Yard), caught by Sana while carrying the case: WARY 100%, lost $1,710, tolls $18, NET −$18, RETRY / ALMANAC options.
4. `screenshots/4-title.jpg` — the title screen: the 8 stops with pars, a live carriage preview, the key/price list, and 48 carriages × 8 stops = 384 levels.

## Run it

```sh
node serve.ts
# game/ is on http://localhost:8080
```

Any static file server pointed at `game/` works; open `game/index.html` in desktop Chrome. To build the hand-in directory:

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
# writes out/dossier.json from out/game and out/screenshots
```

## Verify it

```sh
node tools/verify.mjs
```

Recomputes every printed count from the level data and runs the bot on all 384 levels. Current result:

- Counts: 384 levels, 1,152 medals, 20 cover kinds, 48 carriages, 8 stops, 4 conductors, 20 covers per level, at least 14 distinct cover kinds per level, smallest cover side 40px, maze 40 walls / 14 doors / 6 rooms, structure fill 25.8%, worst combined cone area 49,779px² (level 38) against the 78,106px² limit (one fifth of the board) — `countsOk: true`.
- Bot (unseen, safety on): **384 / 384 escaped**, 0 failed, worst peak WARY **38%** (level 158), slowest **62.98s** (level 91). Grades: 122 S, 86 A, 176 B. Medals earned by the bot: 506 of 1,152. Tolls: $0. Net: $437,760.
- Rush bot (blind, no safety, straight to the case and the exit): 209 escaped, **175 caught**, average peak 63.4% — blind rushing loses.

## Project layout

- `game/index.html` — the page; loads `game/src/main.js` as a module.
- `game/src/` — one job per file: `config.js`, `campaign.js`, `cover-kinds.js`, `level-generator.js`, `random.js`, `geometry.js`, `train-clock.js`, `patrol.js`, `vision-cone.js`, `maze.js`, `detection.js`, `noise.js`, `player.js`, `tricks.js`, `simulation.js`, `scoring.js`, `forecast.js`, `route.js`, `bot-solver.js`, `input.js`, `save.js`, `sound.js`, `render-core.js`, `render-playfield.js`, `render-rail.js`, `render-chrome.js`, `render-screens.js`, `render.js`, `shots.js`, `main.js`.
- `main.ts` — hand-in entrypoint: copies `game/` and `screenshots/` into the output directory and writes `dossier.json` with `vendor/makefun-game.ts`.
- `serve.ts` — local static server for `game/`.
- `tools/verify.mjs` — count and bot verification over all 384 levels.
- `tools/probe-bot.mjs` — traces one bot run on one level (waypoints, decisions, conductor states).
- `tools/capture.mjs` — headless Chrome capture of the four screenshots through the game's `?shot=` staging.
- `screenshots/` — the four real renders, cover first.
