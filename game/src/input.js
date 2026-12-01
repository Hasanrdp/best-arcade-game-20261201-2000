// input.js — keyboard and mouse state, kept apart from the world so the
// game can be driven by real keys, a pointer, or a scripted bot in tests.
export function createInput(canvas) {
  const keys = new Set();
  const state = {
    pointerX: null,
    pointerY: null,
    pointerDown: false,
    // Set for exactly one update when the dash key or click fires.
    dashQueued: false,
    pausedQueued: false,
    muteQueued: false,
    restartQueued: false,
    startQueued: false,
  };

  const MOVE_KEYS = new Set([
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    'KeyW', 'KeyA', 'KeyS', 'KeyD',
  ]);

  function toArena(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = 1280 / rect.width;
    const scaleY = 720 / rect.height;
    return { x: (clientX - rect.left) * scaleX, y: (clientY - rect.top) * scaleY };
  }

  window.addEventListener('keydown', (event) => {
    if (MOVE_KEYS.has(event.code)) {
      keys.add(event.code);
      event.preventDefault();
    } else if (event.code === 'Space') {
      if (!event.repeat) state.dashQueued = true;
      event.preventDefault();
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      if (!event.repeat) state.pausedQueued = true;
    } else if (event.code === 'KeyM') {
      if (!event.repeat) state.muteQueued = true;
    } else if (event.code === 'KeyR') {
      if (!event.repeat) state.restartQueued = true;
    } else if (event.code === 'Enter') {
      if (!event.repeat) state.startQueued = true;
    }
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointermove', (event) => {
    const p = toArena(event.clientX, event.clientY);
    state.pointerX = p.x;
    state.pointerY = p.y;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toArena(event.clientX, event.clientY);
    state.pointerX = p.x;
    state.pointerY = p.y;
    state.pointerDown = true;
    state.dashQueued = true;
    state.startQueued = true;
    event.preventDefault();
  });
  canvas.addEventListener('pointerup', () => {
    state.pointerDown = false;
  });
  canvas.addEventListener('pointerleave', () => {
    state.pointerX = null;
    state.pointerY = null;
    state.pointerDown = false;
  });

  // A normalised movement vector from the keys, or null when no key is held.
  // The pointer steers only when no movement key is held and the pointer is
  // down, so mouse players hold to chase and keyboard players steer freely.
  function moveVector(playerX, playerY) {
    let x = 0;
    let y = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) x -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) x += 1;
    if (keys.has('ArrowUp') || keys.has('KeyW')) y -= 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) y += 1;
    if (x !== 0 || y !== 0) {
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    }
    if (state.pointerDown && state.pointerX !== null) {
      const dx = state.pointerX - playerX;
      const dy = state.pointerY - playerY;
      const len = Math.hypot(dx, dy);
      if (len > 12) return { x: dx / len, y: dy / len };
    }
    return null;
  }

  function consume(name) {
    const value = state[name];
    state[name] = false;
    return value;
  }

  return { state, moveVector, consume };
}
