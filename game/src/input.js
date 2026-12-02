// Keyboard and mouse input. Held keys give steering; one-shot presses (start, restart,
// pause, bomb, mute) are queued as bit flags and taken once by the loop, so a press between
// two frames is never lost and never counted twice. The mouse aims the keeper's cannon and
// fires it; the aim point is kept in playfield coordinates by the caller.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_BOMB = 4;
export const ACTION_MUTE = 8;

const ORBIT_LEFT = new Set(['ArrowLeft', 'KeyA']);
const ORBIT_RIGHT = new Set(['ArrowRight', 'KeyD']);
const REEL_IN = new Set(['ArrowUp', 'KeyW']);
const REEL_OUT = new Set(['ArrowDown', 'KeyS']);
const FIRE = new Set(['Space']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const BOMB = new Set(['ShiftLeft', 'ShiftRight', 'KeyB']);
const MUTE = new Set(['KeyM']);

export function createInput(canvas) {
  let orbitLeft = false;
  let orbitRight = false;
  let reelIn = false;
  let reelOut = false;
  let firing = false;
  let actions = 0;
  /** Aim in playfield coordinates; null until the mouse has moved over the game. */
  let aim = null;
  let mouseDown = false;

  function pressConfirm() {
    actions |= ACTION_CONFIRM;
  }

  window.addEventListener('keydown', (event) => {
    if (ORBIT_LEFT.has(event.code)) orbitLeft = true;
    else if (ORBIT_RIGHT.has(event.code)) orbitRight = true;
    else if (REEL_IN.has(event.code)) reelIn = true;
    else if (REEL_OUT.has(event.code)) reelOut = true;
    else if (FIRE.has(event.code)) {
      firing = true;
      if (!event.repeat) pressConfirm();
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) pressConfirm();
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (BOMB.has(event.code)) {
      if (!event.repeat) actions |= ACTION_BOMB;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (ORBIT_LEFT.has(event.code)) orbitLeft = false;
    else if (ORBIT_RIGHT.has(event.code)) orbitRight = false;
    else if (REEL_IN.has(event.code)) reelIn = false;
    else if (REEL_OUT.has(event.code)) reelOut = false;
    else if (FIRE.has(event.code)) firing = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    orbitLeft = false;
    orbitRight = false;
    reelIn = false;
    reelOut = false;
    firing = false;
    mouseDown = false;
  });

  canvas.addEventListener('pointermove', (event) => {
    aim = { x: event.clientX, y: event.clientY };
  });
  canvas.addEventListener('pointerdown', (event) => {
    aim = { x: event.clientX, y: event.clientY };
    if (event.button === 2) {
      actions |= ACTION_BOMB;
      return;
    }
    mouseDown = true;
    pressConfirm();
  });
  window.addEventListener('pointerup', () => {
    mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    /** -1 to orbit counter-clockwise, 1 clockwise, 0 for neither or both. */
    orbit() {
      return (orbitRight ? 1 : 0) - (orbitLeft ? 1 : 0);
    },
    /** -1 to reel in toward the star, 1 to reel out, 0 for neither or both. */
    reel() {
      return (reelOut ? 1 : 0) - (reelIn ? 1 : 0);
    },
    /** True while the fire key or the mouse button is held. */
    firing() {
      return firing || mouseDown;
    },
    /** The aim point in client pixels, or null before the mouse moves. */
    aimPoint() {
      return aim;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
