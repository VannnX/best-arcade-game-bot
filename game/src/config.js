// StarKeeper: every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window,
// so no rule below depends on the screen size. The star sits in the middle; the keeper
// orbits it on a tether and shoots the void things drifting in to eat it.

export const FIELD = { width: 1280, height: 720, cx: 640, cy: 360 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const STAR = { radius: 46, hitRadius: 52 };

export const KEEPER = {
  /** Orbit radius limits from the star's centre. */
  minRadius: 118,
  maxRadius: 322,
  /** Tangential speed along the orbit, px/s. */
  orbitSpeed: 310,
  /** Radial speed when reeling in or out, px/s. */
  reelSpeed: 230,
  radius: 8,
  invulnerable: 1.6,
  fireInterval: 0.13,
  bulletSpeed: 640,
};

export const LIVES = 3;
export const BOMBS_START = 1;
export const BOMBS_MAX = 3;
export const SHARDS_PER_BOMB = 8;

/** Combo: every 5 chained kills without taking a hit raises the multiplier by one. */
export const COMBO = { perStep: 5, maxMult: 8, grazePoints: 25 };

export const ENEMY = {
  mite: { hp: 1, speed: 58, radius: 13, points: 100, color: '#ff4d8d' },
  darter: { hp: 1, speed: 96, radius: 11, points: 150, color: '#ff9f1c' },
  spitter: { hp: 3, speed: 42, radius: 18, points: 250, color: '#b388ff', shootRange: 380, shootInterval: 2.3 },
  brute: { hp: 8, speed: 30, radius: 26, points: 400, color: '#ff3b30' },
};

export const ENEMY_BULLET = { speed: 150, radius: 6 };

export const SHARD = { radius: 9, points: 50, life: 6, drift: 26 };

/** A wave's size and pace, and how fast they grow. The last wave is a cap, not an end. */
export const WAVE = {
  baseCount: 7,
  perWave: 3,
  interval: 1.15,
  intervalScale: 0.94,
  minInterval: 0.34,
  speedPerWave: 5,
  bannerSeconds: 2.6,
  max: 99,
};

/** How many bullets, enemies, shards and particles can exist at once; pools are allocated once. */
export const POOLS = { bullets: 96, enemyBullets: 64, enemies: 48, shards: 40, particles: 256, floats: 24 };

export const PALETTE = {
  backdrop: '#05060f',
  space: '#0a0d1f',
  nebulaA: '#1b2a6b',
  nebulaB: '#3d1b5e',
  starCore: '#fff7d6',
  starMid: '#ffd166',
  starEdge: '#ff7b00',
  tether: '#4de8ff',
  keeper: '#4de8ff',
  keeperDark: '#0e7490',
  bullet: '#a5f3fc',
  enemyBullet: '#ff5c8a',
  shard: '#ffd166',
  panel: '#10142a',
  panelEdge: '#2b3a6e',
  text: '#f2f5ff',
  muted: '#9aa5c9',
  danger: '#ff5c5c',
  good: '#7dffb0',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'starkeeper.best';
