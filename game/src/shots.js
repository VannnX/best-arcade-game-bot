// The screenshot scenes behind ?shot=start|play|storm|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot, so
// the frame is what a real game looks like and the same seed always gives the same frame.
// The good pilot aims at the enemy nearest the star, fires without stopping, and orbits
// away from anything close; the end scene's pilot never fires and drifts, so it is caught
// out once the void closes in, as a hurried player is.
import { FIELD, KEEPER, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 34;
const STORM_SECONDS = 55;
const END_LIMIT_SECONDS = 600;

/** The keeper's angle and radius, from the state. */
function keeperAngle(state) {
  return state.keeper.angle;
}
function keeperRadius(state) {
  return state.keeper.radius;
}

/** Orbit and reel away from the closest threat, or drift back to a comfortable orbit. */
function evade(state) {
  const k = state.keeper;
  let threat = null;
  let threatD = Infinity;
  for (const e of state.enemies) {
    if (!e.active) continue;
    const dx = e.x - k.x;
    const dy = e.y - k.y;
    const d = Math.hypot(dx, dy);
    if (d < threatD) {
      threatD = d;
      threat = e;
    }
  }
  // An enemy bullet close by is a threat too.
  for (const b of state.enemyBullets) {
    if (!b.active) continue;
    const d = Math.hypot(b.x - k.x, b.y - k.y);
    if (d < threatD) {
      threatD = d;
      threat = b;
    }
  }
  if (threat !== null && threatD < 170) {
    const threatAngle = Math.atan2(threat.y - FIELD.cy, threat.x - FIELD.cx);
    let diff = threatAngle - keeperAngle(state);
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const orbit = diff > 0 ? -1 : 1;
    const threatR = Math.hypot(threat.x - FIELD.cx, threat.y - FIELD.cy);
    const reel = threatR > keeperRadius(state) ? -1 : 1;
    return { orbit, reel };
  }
  const orbit = 1;
  const reel = keeperRadius(state) > 225 ? -1 : keeperRadius(state) < 195 ? 1 : 0;
  return { orbit, reel };
}

/** The good pilot's controls for one step: aim at the worst enemy, fire, evade, bomb when swarmed. */
function goodPilot(state, world) {
  const danger = world.nearestEnemy(FIELD.cx, FIELD.cy);
  const move = evade(state);
  let alive = 0;
  for (const e of state.enemies) if (e.active) alive += 1;
  return {
    orbit: move.orbit,
    reel: move.reel,
    firing: true,
    aimX: danger !== null ? danger.x : null,
    aimY: danger !== null ? danger.y : null,
    bomb: alive >= 12 && state.bombs > 0,
  };
}

/** The doomed pilot: drifts, never fires, never bombs. */
function doomedPilot() {
  return { orbit: 0.3, reel: 0, firing: false, aimX: null, aimY: null, bomb: false };
}

function toControls(pilot) {
  return { orbit: pilot.orbit, reel: pilot.reel, firing: pilot.firing, aimX: pilot.aimX, aimY: pilot.aimY };
}

/**
 * Set `world` to the named scene (start, play, storm or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'storm' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { orbit: 0.4, reel: 0, firing: false, aimX: null, aimY: null }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const seconds = name === 'end' ? END_LIMIT_SECONDS : name === 'storm' ? STORM_SECONDS : PLAY_SECONDS;
  const pilot = name === 'end' ? doomedPilot : goodPilot;
  let over = false;
  if (name === 'end') {
    // Play well first, so the game over shows a real final score and wave — a 0
    // would look like the game was never played — then stop firing and drift.
    for (let index = 0; index < PLAY_SECONDS / STEP && !over; index += 1) {
      const controls = goodPilot(world.state, world);
      if (controls.bomb) world.detonateBomb();
      if (world.step(STEP, toControls(controls), false) & EVENT_OVER) over = true;
    }
  }
  for (let index = 0; index < seconds / STEP && !over; index += 1) {
    const controls = pilot(world.state, world);
    if (controls.bomb) world.detonateBomb();
    if (world.step(STEP, toControls(controls), false) & EVENT_OVER) {
      over = true;
      break;
    }
  }
  if (name === 'end' && !over) {
    // A doomed pilot that somehow survived: let the void finish the job without firing.
    for (let index = 0; index < END_LIMIT_SECONDS / STEP && !over; index += 1) {
      if (world.step(STEP, toControls(doomedPilot()), false) & EVENT_OVER) over = true;
    }
  }
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
