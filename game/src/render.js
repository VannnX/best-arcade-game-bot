// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. The background (space, nebulae, stars) is painted once to an offscreen canvas at
// boot; everything that moves is drawn fresh each frame. The HUD is drawn on the canvas so
// it is part of every screenshot: score across the top, wave at the top left, lives and
// nova bombs at the top right.
import { FIELD, FONT, LIVES, PALETTE, STAR } from './config.js';
import { KIND_BRUTE, KIND_DARTER, KIND_MITE, KIND_SPITTER } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;
const PANEL = { width: 640, line: 32 };
const LIFE_SIZE = 22;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas, random) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('');
  const waveLabel = cachedLabel('WAVE ');
  const multLabel = cachedLabel('x');
  const finalLabel = cachedLabel('FINAL SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const waveReachedLabel = cachedLabel('REACHED WAVE ');

  // The background, painted once: deep space, two nebulae, and three layers of stars.
  const background = document.createElement('canvas');
  background.width = FIELD.width;
  background.height = FIELD.height;
  (function paintBackground() {
    const g = background.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, '#070a1c');
    grad.addColorStop(0.55, PALETTE.space);
    grad.addColorStop(1, '#0d0722');
    g.fillStyle = grad;
    g.fillRect(0, 0, FIELD.width, FIELD.height);
    function nebula(x, y, r, color) {
      const n = g.createRadialGradient(x, y, 0, x, y, r);
      n.addColorStop(0, color);
      n.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = n;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    nebula(240, 170, 330, 'rgba(27,42,107,0.55)');
    nebula(1060, 560, 360, 'rgba(61,27,94,0.5)');
    nebula(1080, 130, 240, 'rgba(14,116,144,0.35)');
    for (let layer = 0; layer < 3; layer += 1) {
      const count = 90 - layer * 22;
      const size = 1.6 - layer * 0.45;
      for (let i = 0; i < count; i += 1) {
        const x = random() * FIELD.width;
        const y = random() * FIELD.height;
        const a = 0.35 + random() * 0.55;
        g.fillStyle = `rgba(230,238,255,${a})`;
        g.beginPath();
        g.arc(x, y, size, 0, TAU);
        g.fill();
      }
    }
  })();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function font(size, weight) {
    const key = `${weight || 400}:${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${FONT}`);
    return fonts.get(key);
  }

  function text(value, x, y, size, color, align, weight) {
    context.font = font(size, weight);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function glowCircle(x, y, r, color, alpha) {
    context.save();
    context.globalAlpha = alpha;
    context.shadowColor = color;
    context.shadowBlur = 18;
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, r, 0, TAU);
    context.fill();
    context.restore();
  }

  function drawStar(state) {
    const pulse = 1 + Math.sin(state.starPulse * 2.2) * 0.045;
    const r = STAR.radius * pulse;
    // Corona.
    const corona = context.createRadialGradient(FIELD.cx, FIELD.cy, r * 0.4, FIELD.cx, FIELD.cy, r * 3.1);
    corona.addColorStop(0, 'rgba(255,183,77,0.5)');
    corona.addColorStop(0.45, 'rgba(255,123,0,0.16)');
    corona.addColorStop(1, 'rgba(255,123,0,0)');
    context.fillStyle = corona;
    context.beginPath();
    context.arc(FIELD.cx, FIELD.cy, r * 3.1, 0, TAU);
    context.fill();
    // Rotating rays.
    context.save();
    context.translate(FIELD.cx, FIELD.cy);
    context.rotate(state.starPulse * 0.25);
    context.fillStyle = 'rgba(255,209,102,0.5)';
    for (let i = 0; i < 8; i += 1) {
      context.rotate(TAU / 8);
      context.beginPath();
      context.moveTo(0, -r * 0.9);
      context.lineTo(r * 0.16, -r * 2.1);
      context.lineTo(-r * 0.16, -r * 2.1);
      context.closePath();
      context.fill();
    }
    context.restore();
    // Body: hot core to orange edge.
    const body = context.createRadialGradient(FIELD.cx, FIELD.cy, 0, FIELD.cx, FIELD.cy, r);
    body.addColorStop(0, PALETTE.starCore);
    body.addColorStop(0.55, PALETTE.starMid);
    body.addColorStop(1, PALETTE.starEdge);
    context.fillStyle = body;
    context.beginPath();
    context.arc(FIELD.cx, FIELD.cy, r, 0, TAU);
    context.fill();
  }

  function drawTether(state) {
    const k = state.keeper;
    const dx = k.x - FIELD.cx;
    const dy = k.y - FIELD.cy;
    const d = Math.hypot(dx, dy) || 1;
    const sx = FIELD.cx + (dx / d) * (STAR.radius * 0.8);
    const sy = FIELD.cy + (dy / d) * (STAR.radius * 0.8);
    // A slight bow, perpendicular to the tether, breathing with the star.
    const bow = Math.sin(state.starPulse * 1.7) * 14;
    const mx = (sx + k.x) / 2 + (-dy / d) * bow;
    const my = (sy + k.y) / 2 + (dx / d) * bow;
    context.save();
    context.lineCap = 'round';
    context.strokeStyle = 'rgba(77,232,255,0.28)';
    context.lineWidth = 7;
    context.beginPath();
    context.moveTo(sx, sy);
    context.quadraticCurveTo(mx, my, k.x, k.y);
    context.stroke();
    context.strokeStyle = PALETTE.tether;
    context.lineWidth = 2.5;
    context.shadowColor = PALETTE.tether;
    context.shadowBlur = 10;
    context.beginPath();
    context.moveTo(sx, sy);
    context.quadraticCurveTo(mx, my, k.x, k.y);
    context.stroke();
    context.restore();
  }

  function drawKeeper(state) {
    const k = state.keeper;
    // While invulnerable after a hit, the ship flickers at low alpha on every other
    // tenth of a second — never fully hidden, so it is always clear where you are.
    const flicker = k.invulnerable > 0 && Math.floor(k.invulnerable * 10) % 2 === 0;
    context.save();
    if (flicker) context.globalAlpha = 0.35;
    context.translate(k.x, k.y);
    context.rotate(k.aimAngle);
    // Engine flame, flickering.
    const flame = 10 + Math.sin(state.elapsed * 31) * 4;
    context.fillStyle = 'rgba(255,159,28,0.9)';
    context.beginPath();
    context.moveTo(-10, 5);
    context.lineTo(-10 - flame, 0);
    context.lineTo(-10, -5);
    context.closePath();
    context.fill();
    // The dart.
    context.shadowColor = PALETTE.keeper;
    context.shadowBlur = 14;
    context.fillStyle = PALETTE.keeper;
    context.beginPath();
    context.moveTo(16, 0);
    context.lineTo(-10, 9);
    context.lineTo(-5, 0);
    context.lineTo(-10, -9);
    context.closePath();
    context.fill();
    context.shadowBlur = 0;
    context.fillStyle = '#eafcff';
    context.beginPath();
    context.arc(4, 0, 3.4, 0, TAU);
    context.fill();
    context.restore();
  }

  function drawEnemy(e, state) {
    const toStar = Math.atan2(FIELD.cy - e.y, FIELD.cx - e.x);
    context.save();
    context.translate(e.x, e.y);
    if (e.kind === KIND_MITE) {
      context.rotate(state.elapsed * 1.4 + e.seed);
      context.shadowColor = ENEMY_COLORS.mite;
      context.shadowBlur = 12;
      context.fillStyle = ENEMY_COLORS.mite;
      context.beginPath();
      context.moveTo(0, -e.radius);
      context.lineTo(e.radius * 0.8, 0);
      context.lineTo(0, e.radius);
      context.lineTo(-e.radius * 0.8, 0);
      context.closePath();
      context.fill();
      context.shadowBlur = 0;
      context.fillStyle = '#3d0a24';
      context.beginPath();
      context.arc(0, 0, e.radius * 0.32, 0, TAU);
      context.fill();
    } else if (e.kind === KIND_DARTER) {
      context.rotate(toStar);
      context.shadowColor = ENEMY_COLORS.darter;
      context.shadowBlur = 12;
      context.fillStyle = ENEMY_COLORS.darter;
      context.beginPath();
      context.moveTo(e.radius * 1.2, 0);
      context.lineTo(-e.radius, e.radius * 0.85);
      context.lineTo(-e.radius * 0.45, 0);
      context.lineTo(-e.radius, -e.radius * 0.85);
      context.closePath();
      context.fill();
    } else if (e.kind === KIND_SPITTER) {
      context.rotate(state.elapsed * 0.7 + e.seed);
      context.shadowColor = ENEMY_COLORS.spitter;
      context.shadowBlur = 14;
      context.fillStyle = ENEMY_COLORS.spitter;
      context.beginPath();
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * TAU;
        const px = Math.cos(a) * e.radius;
        const py = Math.sin(a) * e.radius;
        if (i === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      }
      context.closePath();
      context.fill();
      context.shadowBlur = 0;
      const core = 4 + Math.sin(state.elapsed * 5 + e.seed) * 1.5;
      context.fillStyle = '#f3e8ff';
      context.beginPath();
      context.arc(0, 0, core, 0, TAU);
      context.fill();
    } else {
      // Brute: a cracked slab with a slow outer ring.
      context.rotate(state.elapsed * 0.35 + e.seed);
      context.shadowColor = ENEMY_COLORS.brute;
      context.shadowBlur = 16;
      context.fillStyle = ENEMY_COLORS.brute;
      context.fillRect(-e.radius, -e.radius, e.radius * 2, e.radius * 2);
      context.shadowBlur = 0;
      context.strokeStyle = '#7f1d1d';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(-e.radius, -e.radius * 0.3);
      context.lineTo(0, 0);
      context.lineTo(e.radius * 0.5, e.radius);
      context.moveTo(e.radius, -e.radius * 0.5);
      context.lineTo(0, -e.radius * 0.1);
      context.stroke();
      context.rotate(-state.elapsed * 0.9);
      context.strokeStyle = 'rgba(255,120,120,0.8)';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(0, 0, e.radius + 7, 0, TAU);
      context.stroke();
    }
    context.restore();
    // Spitter health pips, so a 3-hit enemy reads as one.
    if (e.kind === KIND_SPITTER || e.kind === KIND_BRUTE) {
      context.fillStyle = 'rgba(242,245,255,0.85)';
      for (let i = 0; i < e.hp; i += 1) {
        context.fillRect(e.x - e.radius + i * 7, e.y - e.radius - 11, 5, 4);
      }
    }
  }

  const ENEMY_COLORS = { mite: '#ff4d8d', darter: '#ff9f1c', spitter: '#b388ff', brute: '#ff3b30' };

  function drawBullets(state) {
    for (const b of state.bullets) {
      if (!b.active) continue;
      const a = Math.atan2(b.vy, b.vx);
      context.save();
      context.translate(b.x, b.y);
      context.rotate(a);
      context.shadowColor = PALETTE.bullet;
      context.shadowBlur = 10;
      context.fillStyle = PALETTE.bullet;
      context.fillRect(-9, -2, 18, 4);
      context.fillStyle = '#ffffff';
      context.fillRect(2, -1.2, 7, 2.4);
      context.restore();
    }
    for (const b of state.enemyBullets) {
      if (!b.active) continue;
      glowCircle(b.x, b.y, 5.5, PALETTE.enemyBullet, 0.95);
      context.fillStyle = '#ffd7e4';
      context.beginPath();
      context.arc(b.x, b.y, 2.2, 0, TAU);
      context.fill();
    }
  }

  function drawShards(state) {
    for (const s of state.shards) {
      if (!s.active) continue;
      const blink = s.life < 1.5 ? (Math.floor(s.life * 6) % 2 === 0 ? 0.35 : 1) : 1;
      context.save();
      context.translate(s.x, s.y);
      context.rotate(state.elapsed * 2.4);
      context.globalAlpha = blink;
      context.shadowColor = PALETTE.shard;
      context.shadowBlur = 12;
      context.fillStyle = PALETTE.shard;
      context.beginPath();
      context.moveTo(0, -9);
      context.lineTo(6.5, 0);
      context.lineTo(0, 9);
      context.lineTo(-6.5, 0);
      context.closePath();
      context.fill();
      context.restore();
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life / p.maxLife);
      context.fillStyle = p.color;
      context.beginPath();
      context.arc(p.x, p.y, p.size * (p.life / p.maxLife), 0, TAU);
      context.fill();
    }
    context.globalAlpha = 1;
    // Nova shockwave: one expanding ring.
    if (state.shock > 0) {
      const r = (1 - state.shock) * 520 + 30;
      context.save();
      context.globalAlpha = state.shock * 0.8;
      context.strokeStyle = PALETTE.tether;
      context.lineWidth = 5;
      context.shadowColor = PALETTE.tether;
      context.shadowBlur = 18;
      context.beginPath();
      context.arc(state.shockX, state.shockY, r, 0, TAU);
      context.stroke();
      context.restore();
    }
    // Floating score texts.
    for (const f of state.floats) {
      if (!f.active) continue;
      context.globalAlpha = Math.max(0, f.life / f.maxLife);
      text(f.text, f.x, f.y, 19, f.color, 'center', 700);
    }
    context.globalAlpha = 1;
  }

  function drawShipIcon(x, y, size, color) {
    context.save();
    context.translate(x, y);
    context.rotate(-Math.PI / 2);
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(size, 0);
    context.lineTo(-size * 0.7, size * 0.62);
    context.lineTo(-size * 0.35, 0);
    context.lineTo(-size * 0.7, -size * 0.62);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawHud(state, muted) {
    context.textBaseline = 'alphabetic';
    // Score across the top.
    text('SCORE', FIELD.width / 2, 34, 17, PALETTE.muted, 'center', 700);
    text(scoreLabel(state.score), FIELD.width / 2, 66, 34, PALETTE.text, 'center', 800);
    if (state.mult > 1) {
      text(`COMBO x${state.mult}`, FIELD.width / 2, 92, 18, PALETTE.good, 'center', 700);
    }
    // Wave at the top left.
    text(waveLabel(state.wave), 24, 40, 26, PALETTE.text, 'left', 800);
    const waveNote = state.waveState === 'banner' ? 'INCOMING' : state.waveState === 'spawning' ? `${state.waveSpawned}/${state.waveTotal} VOIDBORN` : '';
    if (waveNote !== '') text(waveNote, 24, 66, 15, PALETTE.muted, 'left', 600);
    // Lives and nova bombs at the top right.
    const firstLife = FIELD.width - 24 - LIVES * (LIFE_SIZE + 8) + 8;
    text('LIVES', firstLife - 14, 40, 17, PALETTE.muted, 'right', 700);
    for (let life = 0; life < LIVES; life += 1) {
      drawShipIcon(firstLife + life * (LIFE_SIZE + 8) + LIFE_SIZE / 2, 30, 10, life < state.lives ? PALETTE.keeper : '#2a3040');
    }
    text(`NOVA x${state.bombs}`, FIELD.width - 24, 66, 16, state.bombs > 0 ? PALETTE.tether : PALETTE.muted, 'right', 700);
    if (muted) text('MUTED (M)', FIELD.width - 24, 92, 14, PALETTE.muted, 'right', 600);
  }

  function drawPanel(title, lines, prompt) {
    const height = 120 + lines.length * PANEL.line + 74;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(5,6,15,0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 74, 46, PALETTE.text, 'center', 800);
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 122 + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 34, 22, PALETTE.shard, 'center', 700);
  }

  const TITLE_LINES = [
    'Keep the last star burning. The void sends its mites,',
    'darters, spitters and brutes to eat it — you are its keeper.',
    'Orbit with A D or ← →, reel in and out with W S or ↑ ↓,',
    'aim with the mouse, fire with click or Space.',
    'Graze enemy fire and chain kills to raise your combo.',
    'Eight shards charge a NOVA bomb (Shift or right-click).',
    '',
  ];
  const PAUSED_LINES = ['The void waits for no one. Except now.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, muted) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    // Screen shake: a small random offset that dies with the shake value.
    const sh = state.shake * state.shake * 9;
    const shx = sh > 0 ? (Math.random() * 2 - 1) * sh : 0;
    const shy = sh > 0 ? (Math.random() * 2 - 1) * sh : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shx * view.scale, view.y + shy * view.scale);
    context.drawImage(background, 0, 0);
    drawStar(state);
    drawTether(state);
    for (const e of state.enemies) if (e.active) drawEnemy(e, state);
    drawShards(state);
    drawKeeper(state);
    drawBullets(state);
    drawParticles(state);
    // Damage flash: a red vignette that fades.
    if (state.flash > 0) {
      const vignette = context.createRadialGradient(FIELD.cx, FIELD.cy, FIELD.height * 0.32, FIELD.cx, FIELD.cy, FIELD.height * 0.75);
      vignette.addColorStop(0, 'rgba(255,40,40,0)');
      vignette.addColorStop(1, `rgba(255,40,40,${state.flash * 0.32})`);
      context.fillStyle = vignette;
      context.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    // The HUD is drawn on every screen, so the title and game-over shots show the same
    // complete arcade frame as play: score across the top, wave at the top left, lives
    // and nova bombs at the top right.
    drawHud(state, muted);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[6] = bestLabel(best);
      drawPanel('STARKEEPER', TITLE_LINES, 'Press Space or click to start');
      return;
    }
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = bestLabel(best);
      OVER_LINES[2] = waveReachedLabel(state.wave);
      drawPanel('Game over', OVER_LINES, 'Press Space or click to play again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    /** The view transform, so the caller can turn client pixels into field pixels. */
    view() {
      return view;
    },
  };
}
