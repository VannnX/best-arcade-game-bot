[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/VannnX/best-arcade-game-bot/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/VannnX/best-arcade-game-bot/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

# StarKeeper

Keep the last star burning. You are the keeper of the last star in a dark sky, tethered
to it by a line of light. The void sends its mites, darters, spitters and brutes to eat
it — orbit the star, aim with the mouse, and shoot them down across endless waves.

## How to play

- **Orbit** with `A` `D` or `←` `→`; **reel in and out** along the tether with `W` `S`
  or `↑` `↓`. You can only move on the tether — the orbit is the game.
- **Aim** with the mouse, **fire** by holding click or `Space`.
- **NOVA bomb** with `Shift` or right-click: clears everything on screen. Eight shards
  charge one (max 3); you start with one.
- **P** pauses, **M** mutes, **Space** or click starts and restarts instantly.

## Scoring

- Kills pay 100–400 points times your **combo multiplier** (up to ×8 for chained kills
  without taking a hit). **Grazing** an enemy bullet — letting it pass within a hair of
  your ship — pays 25 × multiplier and feeds the combo. **Shards** dropped by the void
  pay 50 × multiplier; every wave cleared pays a 250 × wave bonus.
- Lose a life when an enemy reaches the star or an enemy bullet hits you. Three lives;
  the game ends at zero and shows your final score.

## The void

- **Mite** (pink diamond): drifts straight at the star. 100 pts.
- **Darter** (orange arrow): weaves as it closes in. 150 pts.
- **Spitter** (purple hex): stops at range and shoots orbs at you. 3 hits. 250 pts.
- **Brute** (red slab, from wave 4): slow, 8 hits, drops three shards. 400 pts.

## Running it

No build step, no network: serve `game/` with any static server and open
`game/index.html` in a desktop browser — `node serve.ts` serves it on
http://localhost:8080. All art is drawn on canvas and all sound is synthesised with
WebAudio, so the game plays fully offline. `?seed=N` fixes the pattern;
`?shot=start|play|storm|end&seed=N` stages a screenshot scene.

## Files

- `game/index.html` — the page and canvas
- `game/src/main.js` — boot, the one loop, screens
- `game/src/world.js` — the rules: keeper, star, enemies, bullets, shards, waves, scoring
- `game/src/render.js` — drawing: starfield, star, tether, entities, HUD, panels
- `game/src/config.js` — every tuning number and colour
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesised sound (WebAudio, no files)
- `game/src/shots.js` — the autopilot that stages the screenshot scenes
- `game/src/random.js` — seeded RNG
- `main.ts` — hands `game/` and `screenshots/` in and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
