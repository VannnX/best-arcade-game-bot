// The game's rules and state, with no drawing and no browser in it: the keeper on its
// tether, the star, the void things drifting in to eat it, bullets, shards, particles,
// waves, combo scoring, lives and bombs. step() advances one fixed step and returns what
// happened as bit flags, so the caller can react without the world knowing about screens
// or sound. Nothing here allocates after createWorld returns, except the floating score
// texts, which are few and short-lived.
import {
  BOMBS_MAX,
  BOMBS_START,
  COMBO,
  ENEMY,
  ENEMY_BULLET,
  FIELD,
  KEEPER,
  LIVES,
  POOLS,
  SHARD,
  SHARDS_PER_BOMB,
  STAR,
  WAVE,
} from './config.js';

export const KIND_MITE = 0;
export const KIND_DARTER = 1;
export const KIND_SPITTER = 2;
export const KIND_BRUTE = 3;

export const EVENT_HIT = 1;
export const EVENT_SHARD = 2;
export const EVENT_OVER = 4;
export const EVENT_KILL = 8;
export const EVENT_WAVE = 16;
export const EVENT_GRAZE = 32;
export const EVENT_BOMB = 64;
export const EVENT_SHOT = 128;

const TAU = Math.PI * 2;

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function createWorld(random) {
  const keeper = {
    angle: -Math.PI / 2,
    radius: 210,
    x: FIELD.cx,
    y: FIELD.cy - 210,
    aimAngle: -Math.PI / 2,
    invulnerable: 0,
    fireTimer: 0,
  };
  const bullets = [];
  const enemyBullets = [];
  const enemies = [];
  const shards = [];
  const particles = [];
  const floats = [];
  for (let i = 0; i < POOLS.bullets; i += 1) bullets.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0 });
  for (let i = 0; i < POOLS.enemyBullets; i += 1) enemyBullets.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, grazed: false });
  for (let i = 0; i < POOLS.enemies; i += 1) enemies.push({ active: false, kind: KIND_MITE, x: 0, y: 0, vx: 0, vy: 0, hp: 1, radius: 0, speed: 0, shootTimer: 0, phase: 0, seed: 0 });
  for (let i = 0; i < POOLS.shards; i += 1) shards.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0 });
  for (let i = 0; i < POOLS.particles; i += 1) particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: '#fff' });
  for (let i = 0; i < POOLS.floats; i += 1) floats.push({ active: false, x: 0, y: 0, text: '', life: 0, maxLife: 1, color: '#fff' });

  const state = {
    keeper,
    bullets,
    enemyBullets,
    enemies,
    shards,
    particles,
    floats,
    score: 0,
    lives: LIVES,
    wave: 1,
    combo: 0,
    mult: 1,
    shardsCollected: 0,
    bombs: BOMBS_START,
    kills: 0,
    elapsed: 0,
    waveState: 'banner',
    bannerTimer: WAVE.bannerSeconds,
    spawnTimer: 0,
    waveSpawned: 0,
    waveTotal: 0,
    starPulse: 0,
    shake: 0,
    flash: 0,
    shock: 0,
    shockX: 0,
    shockY: 0,
  };

  function reset() {
    keeper.angle = -Math.PI / 2;
    keeper.radius = 210;
    keeper.x = FIELD.cx;
    keeper.y = FIELD.cy - 210;
    keeper.aimAngle = -Math.PI / 2;
    keeper.invulnerable = 0;
    keeper.fireTimer = 0;
    for (const b of bullets) b.active = false;
    for (const b of enemyBullets) b.active = false;
    for (const e of enemies) e.active = false;
    for (const s of shards) s.active = false;
    for (const p of particles) p.active = false;
    for (const f of floats) f.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.combo = 0;
    state.mult = 1;
    state.shardsCollected = 0;
    state.bombs = BOMBS_START;
    state.kills = 0;
    state.elapsed = 0;
    state.waveState = 'banner';
    state.bannerTimer = WAVE.bannerSeconds;
    state.spawnTimer = 0;
    state.waveSpawned = 0;
    state.waveTotal = 0;
    state.starPulse = 0;
    state.shake = 0;
    state.flash = 0;
    state.shock = 0;
  }

  function free(pool) {
    for (let i = 0; i < pool.length; i += 1) if (!pool[i].active) return pool[i];
    return null;
  }

  function burst(x, y, color, count, speed, size) {
    for (let i = 0; i < count; i += 1) {
      const p = free(particles);
      if (p === null) return;
      const a = random() * TAU;
      const v = speed * (0.3 + random() * 0.7);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(a) * v;
      p.vy = Math.sin(a) * v;
      p.maxLife = 0.35 + random() * 0.4;
      p.life = p.maxLife;
      p.size = size * (0.6 + random() * 0.8);
      p.color = color;
    }
  }

  function floatText(x, y, text, color) {
    const f = free(floats);
    if (f === null) return;
    f.active = true;
    f.x = x;
    f.y = y;
    f.text = text;
    f.maxLife = 0.9;
    f.life = f.maxLife;
    f.color = color;
  }

  function waveCount(wave) {
    return WAVE.baseCount + WAVE.perWave * (wave - 1);
  }

  function waveInterval(wave) {
    return Math.max(WAVE.minInterval, WAVE.interval * WAVE.intervalScale ** (wave - 1));
  }

  function pickKind(wave) {
    const roll = random();
    const brutes = wave >= 4 && roll < 0.08 ? KIND_BRUTE : -1;
    if (brutes >= 0) return brutes;
    if (wave >= 3 && roll < 0.28) return KIND_SPITTER;
    if (wave >= 2 && roll < 0.55) return KIND_DARTER;
    return KIND_MITE;
  }

  function spawnEnemy() {
    const e = free(enemies);
    if (e === null) return;
    // Just outside a random edge of the field, so it drifts in on screen.
    const edge = Math.floor(random() * 4);
    const m = 30;
    if (edge === 0) {
      e.x = random() * FIELD.width;
      e.y = -m;
    } else if (edge === 1) {
      e.x = random() * FIELD.width;
      e.y = FIELD.height + m;
    } else if (edge === 2) {
      e.x = -m;
      e.y = random() * FIELD.height;
    } else {
      e.x = FIELD.width + m;
      e.y = random() * FIELD.height;
    }
    const kind = pickKind(state.wave);
    const tune = kind === KIND_MITE ? ENEMY.mite : kind === KIND_DARTER ? ENEMY.darter : kind === KIND_SPITTER ? ENEMY.spitter : ENEMY.brute;
    e.active = true;
    e.kind = kind;
    e.hp = tune.hp;
    e.radius = tune.radius;
    e.speed = tune.speed + WAVE.speedPerWave * (state.wave - 1);
    e.shootTimer = 1 + random() * 1.5;
    e.phase = random() * TAU;
    e.seed = random() * TAU;
    e.vx = 0;
    e.vy = 0;
  }

  function dropShard(x, y, burstCount) {
    for (let i = 0; i < burstCount; i += 1) {
      const s = free(shards);
      if (s === null) return;
      const a = random() * TAU;
      s.active = true;
      s.x = x;
      s.y = y;
      s.vx = Math.cos(a) * SHARD.drift;
      s.vy = Math.sin(a) * SHARD.drift;
      s.life = SHARD.life;
    }
  }

  function loseLife(events) {
    state.lives -= 1;
    state.combo = 0;
    state.mult = 1;
    keeper.invulnerable = KEEPER.invulnerable;
    state.shake = 1;
    state.flash = 1;
    burst(keeper.x, keeper.y, '#ff5c5c', 22, 260, 4);
    if (state.lives <= 0) return events | EVENT_OVER;
    return events | EVENT_HIT;
  }

  function killEnemy(e, events, award) {
    e.active = false;
    state.kills += 1;
    state.combo += 1;
    state.mult = Math.min(COMBO.maxMult, 1 + Math.floor(state.combo / COMBO.perStep));
    const tune = e.kind === KIND_MITE ? ENEMY.mite : e.kind === KIND_DARTER ? ENEMY.darter : e.kind === KIND_SPITTER ? ENEMY.spitter : ENEMY.brute;
    const points = Math.round(tune.points * state.mult * award);
    state.score += points;
    floatText(e.x, e.y - 10, `+${points}`, tune.color);
    burst(e.x, e.y, tune.color, e.kind === KIND_BRUTE ? 26 : 12, 220, 3.5);
    if (e.kind === KIND_BRUTE) dropShard(e.x, e.y, 3);
    else if (random() < 0.35) dropShard(e.x, e.y, 1);
    return events | EVENT_KILL;
  }

  /** The nova bomb: every enemy on screen bursts at half points, every enemy bullet dies. */
  function detonateBomb() {
    if (state.bombs <= 0) return 0;
    state.bombs -= 1;
    state.shock = 1;
    state.shockX = keeper.x;
    state.shockY = keeper.y;
    state.flash = 0.7;
    burst(keeper.x, keeper.y, '#4de8ff', 40, 420, 4);
    let events = EVENT_BOMB;
    for (const e of enemies) {
      if (!e.active) continue;
      events = killEnemy(e, events, 0.5);
    }
    for (const b of enemyBullets) b.active = false;
    return events;
  }

  function nearestEnemy(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const e of enemies) {
      if (!e.active) continue;
      const d = dist2(x, y, e.x, e.y);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  /**
   * One fixed step. `controls` is { orbit, reel, firing, aimX, aimY } where aim is in
   * playfield coordinates (null when the mouse has not moved yet: aim at the nearest threat).
   * With `harmless` set (the title screen's backdrop) things drift but nothing scores and
   * nothing can hurt the keeper or the star.
   */
  function step(dt, controls, harmless) {
    let events = 0;
    state.elapsed += dt;
    state.starPulse += dt;

    // The keeper orbits the star and reels in and out along the tether.
    const angular = (controls.orbit * KEEPER.orbitSpeed) / keeper.radius;
    keeper.angle += angular * dt;
    keeper.radius = Math.min(KEEPER.maxRadius, Math.max(KEEPER.minRadius, keeper.radius + controls.reel * KEEPER.reelSpeed * dt));
    keeper.x = FIELD.cx + Math.cos(keeper.angle) * keeper.radius;
    keeper.y = FIELD.cy + Math.sin(keeper.angle) * keeper.radius;
    if (keeper.invulnerable > 0) keeper.invulnerable = Math.max(0, keeper.invulnerable - dt);

    // Aim: at the mouse when there is one, else at the nearest enemy, else outward.
    if (controls.aimX !== null && controls.aimY !== null) {
      keeper.aimAngle = Math.atan2(controls.aimY - keeper.y, controls.aimX - keeper.x);
    } else {
      const near = nearestEnemy(keeper.x, keeper.y);
      keeper.aimAngle = near !== null ? Math.atan2(near.y - keeper.y, near.x - keeper.x) : keeper.angle;
    }

    // Fire while held, on a fixed interval.
    keeper.fireTimer -= dt;
    if (controls.firing && keeper.fireTimer <= 0 && !harmless) {
      const b = free(bullets);
      if (b !== null) {
        b.active = true;
        b.x = keeper.x + Math.cos(keeper.aimAngle) * 16;
        b.y = keeper.y + Math.sin(keeper.aimAngle) * 16;
        b.vx = Math.cos(keeper.aimAngle) * KEEPER.bulletSpeed;
        b.vy = Math.sin(keeper.aimAngle) * KEEPER.bulletSpeed;
        b.life = 1.1;
        keeper.fireTimer = KEEPER.fireInterval;
        events |= EVENT_SHOT;
      }
    }

    // Waves: banner, then spawning, then clear when everything is dead.
    if (state.waveState === 'banner') {
      state.bannerTimer -= dt;
      if (state.bannerTimer <= 0) {
        state.waveState = 'spawning';
        state.waveTotal = waveCount(state.wave);
        state.waveSpawned = 0;
        state.spawnTimer = 0.4;
      }
    } else if (state.waveState === 'spawning') {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0 && state.waveSpawned < state.waveTotal) {
        spawnEnemy();
        state.waveSpawned += 1;
        state.spawnTimer = waveInterval(state.wave);
      }
      let alive = 0;
      for (const e of enemies) if (e.active) alive += 1;
      if (state.waveSpawned >= state.waveTotal && alive === 0) {
        const bonus = 250 * state.wave;
        state.score += bonus;
        floatText(FIELD.cx, FIELD.cy - 130, `WAVE CLEAR +${bonus}`, '#7dffb0');
        state.wave = Math.min(WAVE.max, state.wave + 1);
        state.waveState = 'banner';
        state.bannerTimer = WAVE.bannerSeconds;
        events |= EVENT_WAVE;
      }
    }

    // Enemies drift toward the star; spitters stop at range and shoot at the keeper.
    for (const e of enemies) {
      if (!e.active) continue;
      const dx = FIELD.cx - e.x;
      const dy = FIELD.cy - e.y;
      const d = Math.hypot(dx, dy) || 1;
      const nx = dx / d;
      const ny = dy / d;
      if (e.kind === KIND_SPITTER && d < ENEMY.spitter.shootRange) {
        e.shootTimer -= dt;
        if (e.shootTimer <= 0 && !harmless) {
          const b = free(enemyBullets);
          if (b !== null) {
            const a = Math.atan2(keeper.y - e.y, keeper.x - e.x);
            b.active = true;
            b.x = e.x + Math.cos(a) * (e.radius + 6);
            b.y = e.y + Math.sin(a) * (e.radius + 6);
            b.vx = Math.cos(a) * ENEMY_BULLET.speed;
            b.vy = Math.sin(a) * ENEMY_BULLET.speed;
            b.life = 6;
            b.grazed = false;
            e.shootTimer = ENEMY.spitter.shootInterval;
          }
        }
      } else {
        let mx = nx;
        let my = ny;
        if (e.kind === KIND_DARTER) {
          // Weave side to side as it closes in.
          const wobble = Math.sin(state.elapsed * 3.2 + e.phase) * 0.55;
          mx = nx - ny * wobble;
          my = ny + nx * wobble;
          const ml = Math.hypot(mx, my) || 1;
          mx /= ml;
          my /= ml;
        }
        e.x += mx * e.speed * dt;
        e.y += my * e.speed * dt;
      }
      // Reaching the star: absorbed, and the keeper loses a life.
      if (d < STAR.hitRadius + e.radius * 0.5) {
        e.active = false;
        burst(FIELD.cx, FIELD.cy, '#ff7b00', 14, 200, 3.5);
        if (!harmless) {
          events = loseLife(events);
          if (events & EVENT_OVER) return events;
        }
      }
    }

    // Keeper bullets: fly, fade, and bite enemies.
    for (const b of bullets) {
      if (!b.active) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < -20 || b.x > FIELD.width + 20 || b.y < -20 || b.y > FIELD.height + 20) {
        b.active = false;
        continue;
      }
      for (const e of enemies) {
        if (!e.active) continue;
        const rr = e.radius + 5;
        if (dist2(b.x, b.y, e.x, e.y) < rr * rr) {
          b.active = false;
          e.hp -= 1;
          burst(b.x, b.y, '#a5f3fc', 4, 120, 2.5);
          if (e.hp <= 0) events = killEnemy(e, events, 1);
          break;
        }
      }
    }

    // Enemy bullets: drift, graze the keeper for bonus, or hit it.
    for (const b of enemyBullets) {
      if (!b.active) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < -20 || b.x > FIELD.width + 20 || b.y < -20 || b.y > FIELD.height + 20) {
        b.active = false;
        continue;
      }
      const d2 = dist2(b.x, b.y, keeper.x, keeper.y);
      const hitR = KEEPER.radius + ENEMY_BULLET.radius;
      if (d2 < hitR * hitR) {
        b.active = false;
        if (!harmless && keeper.invulnerable === 0) {
          events = loseLife(events);
          if (events & EVENT_OVER) return events;
        }
        continue;
      }
      // A graze: close enough to feel, far enough to live. Pays points and feeds the combo.
      if (!b.grazed && d2 < 26 * 26) {
        b.grazed = true;
        if (!harmless) {
          state.combo += 1;
          state.mult = Math.min(COMBO.maxMult, 1 + Math.floor(state.combo / COMBO.perStep));
          state.score += COMBO.grazePoints * state.mult;
          floatText(keeper.x, keeper.y - 22, `GRAZE +${COMBO.grazePoints * state.mult}`, '#7dffb0');
          events |= EVENT_GRAZE;
        }
      }
    }

    // Shards: drift, fade, and feed the keeper — eight of them charge a nova bomb.
    for (const s of shards) {
      if (!s.active) continue;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 1 - 0.4 * dt;
      s.vy *= 1 - 0.4 * dt;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        continue;
      }
      const rr = KEEPER.radius + SHARD.radius + 6;
      if (dist2(s.x, s.y, keeper.x, keeper.y) < rr * rr) {
        s.active = false;
        if (!harmless) {
          state.shardsCollected += 1;
          state.score += SHARD.points * state.mult;
          floatText(s.x, s.y - 12, `+${SHARD.points * state.mult}`, '#ffd166');
          if (state.shardsCollected % SHARDS_PER_BOMB === 0 && state.bombs < BOMBS_MAX) {
            state.bombs += 1;
            floatText(keeper.x, keeper.y - 34, 'NOVA READY', '#4de8ff');
          }
          events |= EVENT_SHARD;
        }
      }
    }

    // Particles and floating texts age out.
    for (const p of particles) {
      if (!p.active) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - 2.2 * dt;
      p.vy *= 1 - 2.2 * dt;
      p.life -= dt;
      if (p.life <= 0) p.active = false;
    }
    for (const f of floats) {
      if (!f.active) continue;
      f.y -= 34 * dt;
      f.life -= dt;
      if (f.life <= 0) f.active = false;
    }

    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.4);
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 2.2);
    if (state.shock > 0) state.shock = Math.max(0, state.shock - dt * 1.1);
    return events;
  }

  reset();
  return { state, reset, step, detonateBomb, nearestEnemy };
}
