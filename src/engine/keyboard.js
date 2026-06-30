/** Global keyboard state — lives outside React so input never gets lost. */
const keys = {
  left: false,
  right: false,
  up: false,
  down: false,
  jump: false,
  jumpBuffer: 0,
  gEdge: false,  // glitch action (G) — one-shot edge, consumed by readGlitch()
  pEdge: false,  // time slip (P) — one-shot edge
};

function isJump(code, key) {
  return code === 'Space' || code === 'ArrowUp' || code === 'KeyW'
    || key === ' ' || key === 'ArrowUp' || key === 'w' || key === 'W';
}

function isJumpOnly(code, key) {
  return code === 'Space' || key === ' ';
}

function onDown(e) {
  const { code, key } = e;
  if (code === 'ArrowLeft' || code === 'KeyA' || key === 'a' || key === 'A') {
    e.preventDefault();
    keys.left = true;
  }
  if (code === 'ArrowRight' || code === 'KeyD' || key === 'd' || key === 'D') {
    e.preventDefault();
    keys.right = true;
  }
  if (code === 'ArrowUp' || code === 'KeyW' || key === 'w' || key === 'W') {
    e.preventDefault();
    keys.up = true;
  }
  if (code === 'ArrowDown' || code === 'KeyS' || key === 's' || key === 'S') {
    e.preventDefault();
    keys.down = true;
  }
  if (isJumpOnly(code, key)) {
    e.preventDefault();
    keys.jump = true;
    keys.jumpBuffer = 15;
  }
  if ((code === 'KeyG' || key === 'g' || key === 'G') && !e.repeat) keys.gEdge = true;
  if ((code === 'KeyP' || key === 'p' || key === 'P') && !e.repeat) keys.pEdge = true;
}

function onUp(e) {
  const { code, key } = e;
  if (code === 'ArrowLeft' || code === 'KeyA' || key === 'a' || key === 'A') keys.left = false;
  if (code === 'ArrowRight' || code === 'KeyD' || key === 'd' || key === 'D') keys.right = false;
  if (code === 'ArrowUp' || code === 'KeyW' || key === 'w' || key === 'W') keys.up = false;
  if (code === 'ArrowDown' || code === 'KeyS' || key === 's' || key === 'S') keys.down = false;
  if (isJumpOnly(code, key)) keys.jump = false;
}

let attached = false;

export function initKeyboard() {
  if (attached || typeof window === 'undefined') return;
  attached = true;
  window.addEventListener('keydown', onDown, true);
  window.addEventListener('keyup', onUp, true);
}

export function readInput() {
  const wantJump = keys.jumpBuffer > 0 || keys.jump;
  if (keys.jumpBuffer > 0) keys.jumpBuffer -= 1;
  return {
    left: keys.left,
    right: keys.right,
    up: keys.up,
    down: keys.down,
    wantJump,
  };
}

export function clearJumpBuffer() {
  keys.jumpBuffer = 0;
}

/** Read + consume the one-shot glitch edges (G / P). Works for keys and touch. */
export function readGlitch() {
  const out = { g: keys.gEdge, p: keys.pEdge };
  keys.gEdge = false;
  keys.pEdge = false;
  return out;
}

/** Touch / on-screen buttons set keys directly (more reliable than synthetic events). */
export function setKey(code, down) {
  if (code === 'ArrowLeft' || code === 'KeyA') keys.left = down;
  if (code === 'ArrowRight' || code === 'KeyD') keys.right = down;
  if (code === 'ArrowUp' || code === 'KeyW') keys.up = down;
  if (code === 'ArrowDown' || code === 'KeyS') keys.down = down;
  if (code === 'Space') {
    keys.jump = down;
    if (down) keys.jumpBuffer = 15;
  }
  if (code === 'KeyG' && down) keys.gEdge = true;
  if (code === 'KeyP' && down) keys.pEdge = true;
}

export function getKeyState() {
  return { left: keys.left, right: keys.right, jump: keys.jump || keys.jumpBuffer > 0 };
}
