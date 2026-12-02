# Judge's self-assessment (read the rules, test the entry, judge it)

Written as the make.fun judge would judge it, before submission. The bounty is
`best-arcade-game-20261201-2000`; the rules are the kit's `competition.yaml` and
`RULES.txt`. The judge compares entries two at a time on five criteria, most
important first.

## What the entry is

**StarKeeper.** You are the keeper of the last star in a dark sky, tethered to it
by a line of light. The void sends mites, darters, spitters and brutes to eat the
star; you orbit it on the tether, aim with the mouse, and shoot them down across
endless waves. One rule learned in ten seconds — stay on the tether, shoot what
comes at the star — spent a hundred rounds mastering: orbit speed, reel distance,
grazes, combo, and when to spend a nova bomb.

## Criterion 1 — a complete arcade game, shown in its screenshots

- **Score at the top:** every screenshot shows `SCORE` and the number across the
  top centre (1-start: 0; 2-play: 8850; 3-storm: 26700; 4-end: 2500).
- **Lives in a corner:** three ship icons at the top right on every shot
  (4-end shows all three dimmed, 0 left). **Nova bombs** (`NOVA x1`) beside them.
- **Round/wave number:** `WAVE 1/2/3/4` at the top left on every shot, with a
  `n/10 VOIDBORN` progress line under it.
- **Game over with the final score:** 4-end shows `Game over`, `FINAL SCORE 2500`,
  `BEST 2500`, `REACHED WAVE 2`, and `Press Space or click to play again`.
- All four screenshots are real renders of the game's own code (headless Chromium,
  `?shot=start|play|storm|end&seed=1`), 1280x720 JPEG, 37–64 KiB each (cap 256 KiB).
  **Pass.**

## Criterion 2 — fun and depth

- Escalation is readable: each wave adds enemies (7, 10, 13, 16…), faster spawns,
  faster drift, and new kinds (darters wave 2, spitters wave 3, brutes wave 4).
- Scoring pays for risk: kills pay 100–400 × a combo multiplier up to ×8 for
  chained kills without taking a hit; **grazing** an enemy bullet pays 25 ×
  multiplier and feeds the combo; shards pay 50 × multiplier; a wave clear pays
  250 × wave. Eight shards charge a nova bomb that clears the screen at half
  points — spend it early or save it.
- The tether is the depth: you cannot chase enemies, only orbit and reel, so
  positioning (which radius, which side of the star) is the whole skill.
  **Pass.**

## Criterion 3 — feel and polish

- Restarts are instant: Space or click on the game-over screen starts a fresh game
  immediately (verified live).
- Controls answer the same frame: fixed 1/60 s steps, mouse aim converted through
  the renderer's view transform, firing on a 0.13 s interval while held.
- Every death has a clear reason: an enemy touching the star, or an enemy bullet
  hitting the ship — both flash the screen red, shake it, and burst the ship into
  particles; the ship flickers at low alpha (never fully hidden) while invulnerable.
- Pause (P), mute (M), and leaving the tab auto-pauses. **Pass.**

## Criterion 4 — look and originality

- Original idea, art, sounds and names: a tethered star-keeper, not a copy of any
  cabinet game. No commercial names, characters, art, music or levels.
- Bold readable sprites: a pulsing orange star with rotating rays, a glowing cyan
  tether, a cyan dart with an orange engine flame, pink diamond mites, orange
  arrow darters, purple hex spitters, red slab brutes — each kind a distinct shape
  and colour, high contrast against deep space, with glow, particles and floating
  score text. All art is drawn on canvas; all sound is synthesised with WebAudio.
  **Pass.**

## Criterion 5 — structure

- The source is split into files with one clear job each, named for what they do:
  `main.js` (boot, the one loop, screens), `world.js` (the rules), `render.js`
  (drawing and HUD), `config.js` (tuning and palette), `input.js` (keyboard and
  mouse), `audio.js` (synthesised sound), `shots.js` (the screenshot autopilot),
  `random.js` (seeded RNG). No library is vendored; everything is the entry's own
  code. **Pass.**

## Gate checks (verified locally)

- `main.ts` (the kit starter's, with only the header comment changed) copies
  `game/` and `screenshots/` to the output and writes `dossier.json` with the
  kit's vendored `buildDossier`: exit 0, no refusals, dossier 309,131 bytes
  (cap 1.5 MiB).
- `game/` is 9 files, ~57 KiB (cap 48 MiB, 993 entries); `index.html` 826 bytes
  (cap 1 MiB). Every reference is a relative path inside `game/` or a `data:` URI;
  no `http:`/`https:` URL, no `node:` import, no network request anywhere.
- Screenshots: 4 JPEGs, 1280x720, 37–64 KiB each (cap 256 KiB, long side ≤1280,
  short side ≥480).
- `LICENSE` is the kit starter's MIT (SPDX MIT, OSI-approved).

## How it was tested (real play, headless Chromium via CDP)

- **Live play test** (mouse + keyboard injected): title → Space → play; held fire
  and orbited; score climbed 0 → 1050 with 6 kills and a ×2 combo in 20 s; lives
  3 → 2 from star hits; then idled to a real game over (`FINAL SCORE 1050`,
  `BEST 1050`, `REACHED WAVE 2`) and restarted instantly with Space.
- **Bomb test:** 6 enemies on screen, Shift → 0 enemies, bombs 1 → 0, score +400.
- **Pause test:** P → `paused`, P → playing again.
- **Autopilot staging:** the good pilot reaches wave 4 with 37 kills and a ×8
  combo (3-storm: score 26700, lives 3); the doomed pilot dies with a real score
  (4-end: 9350 in the final staging run).
- **Bugs found and fixed in testing:** (1) mouse aim read the wrong keys
  (`aim.x`/`aim.y` instead of `aim.aimX`/`aim.aimY`), which made every bullet
  fly with NaN velocity and 0 kills — fixed, kills verified after; (2) the ship
  blinked fully invisible while invulnerable — changed to a low-alpha flicker so
  it is always visible; (3) the HUD printed `SCORE` twice — the big number is
  now just the number; (4) the first game-over shot had `FINAL SCORE 0` — the
  end scene now plays well for 34 s first, so it shows a real score.
- **No console errors or exceptions** in any run (CDP `Runtime.exceptionThrown`
  and console-error listeners, all runs).

## Residual risks (honest)

- **The judge is comparative.** StarKeeper is complete and polished, but the
  final heat ranks by pairwise wins against the other entries; a flashier or
  deeper game can outrank it. The screenshots and the source outline are the
  whole case, so they were made as readable as possible.
- **The autopilot's skill is not the player's.** The staged shots show a good
  pilot; a real player's first game will score lower, but the game is tuned so
  wave 1 is forgiving (slow mites, 1.15 s spawns) and the loop is learnable in
  seconds.
- **Headless rendering vs a real desktop.** The screenshots were taken in
  headless Chromium at 1280x720 with deviceScaleFactor 1; on a real desktop the
  canvas scales to the window (the same logical 1280x720 field), so the game
  looks the same, only larger.

## Verdict

**Submit.** The entry is a complete, original arcade game: it shows score, lives,
wave and a game over with a final score in every screenshot; it has escalating
waves, four enemy kinds, combo/graze/shard/bomb scoring, instant restarts,
same-frame controls and a clear reason for every death; it is fully offline and
self-contained; and it was played end to end, in live play and by autopilot,
with the bugs found in testing fixed. No rule is bent.
