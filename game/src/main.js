// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over. The mouse
// aims the keeper's cannon (its client pixels are turned into playfield pixels through the
// renderer's view transform); the keyboard orbits, reels, fires and bombs.
//
// ?seed=N fixes the pattern. ?shot=start|play|storm|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, LIVES, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import {
  EVENT_BOMB,
  EVENT_GRAZE,
  EVENT_HIT,
  EVENT_KILL,
  EVENT_OVER,
  EVENT_SHARD,
  EVENT_SHOT,
  EVENT_WAVE,
  createWorld,
} from './world.js';
import { ACTION_BOMB, ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const world = createWorld(random);
const renderer = createRenderer(canvas, random);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  window.__starkeeper = {
    get state() {
      return world.state;
    },
    get screen() {
      return scene.screen;
    },
  };
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, false);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let muted = false;
  let accumulator = 0;
  let last = performance.now();
  let lastKillSound = 0;

  // A small debug handle for play-testing (state and screen, read-only).
  window.__starkeeper = {
    get state() {
      return world.state;
    },
    get screen() {
      return screen;
    },
    get aim() {
      return aimField();
    },
    get view() {
      return renderer.view();
    },
  };

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  /** The mouse aim in playfield pixels, or null before the mouse moves. */
  function aimField() {
    const point = input.aimPoint();
    if (point === null) return { aimX: null, aimY: null };
    const ratio = window.devicePixelRatio || 1;
    const view = renderer.view();
    return {
      aimX: (point.x * ratio - view.x) / view.scale,
      aimY: (point.y * ratio - view.y) / view.scale,
    };
  }

  function controls() {
    const aim = aimField();
    return {
      orbit: input.orbit(),
      reel: input.reel(),
      firing: input.firing(),
      aimX: aim.aimX,
      aimY: aim.aimY,
    };
  }

  function playSound(events, now) {
    if (events & EVENT_SHOT) audio.shoot();
    if (events & EVENT_KILL && now - lastKillSound > 70) {
      audio.enemyDie();
      lastKillSound = now;
    }
    if (events & EVENT_SHARD) audio.shard();
    if (events & EVENT_GRAZE) audio.graze();
    if (events & EVENT_HIT) audio.hit();
    if (events & EVENT_WAVE) audio.waveHorn();
    if (events & EVENT_BOMB) audio.bomb();
    if (events & EVENT_OVER) audio.gameOver();
  }

  function startGame() {
    audio.unlock();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce(`Playing. ${LIVES} lives. Defend the star.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Game over. Final score ${world.state.score}. Best ${best}.`);
  }

  function handleActions(now) {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_BOMB && screen === SCREEN_PLAY) {
      const events = world.detonateBomb();
      if (events !== 0) playSound(events, now);
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      audio.unlock();
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step(now) {
    if (screen === SCREEN_TITLE) {
      // The title's backdrop: the star burns and the void drifts in, harmless.
      world.step(STEP, { orbit: 0.4, reel: 0, firing: false, aimX: null, aimY: null }, true);
      return;
    }
    const events = world.step(STEP, controls(), false);
    playSound(events, now);
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_HIT) {
      announce(world.state.lives === 1 ? 'Hit. 1 life left.' : `Hit. ${world.state.lives} lives left.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions(now);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(now);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, muted);
  }

  // Leaving the tab pauses a running game rather than letting the void eat the star unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('StarKeeper. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
