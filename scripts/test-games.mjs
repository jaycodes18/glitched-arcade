// Headless beatability harness.
// Stubs a 2D canvas context, then drives each game with a solver ("skilled
// player") and asserts it can reach { won: true }. With checkpoints, death no
// longer ends the run — so a solver that can't pass a section loops and times
// out, which still flags an unbeatable design.
import {
  GAME_MAP,
  G_SPIKES, G_GOAL, G_FLOOR_GAPS, G_CEIL_GAPS,
  D_OBS, D_GOAL, D_PHASES, dashSpeed,
  N_OBS, N_GOAL, neonSpeed, neonInZone,
  BOX_ROOMS,
} from '../src/games/gameRenderers.js';

const grad = { addColorStop() {} };
const ctx = new Proxy({}, {
  get(_, p) {
    if (p === 'createLinearGradient' || p === 'createRadialGradient') return () => grad;
    if (p === 'measureText') return () => ({ width: 0 });
    if (p === 'canvas') return { width: 640, height: 360 };
    return () => {};
  },
  set() { return true; },
});

const W = 640;
const H = 360;
const BASE = { left: false, right: false, up: false, down: false, wantJump: false, g: false, p: false };

function run(game, solver, maxFrames = 16000) {
  let s = { ...game.init(), won: false, winTimer: 0, firedWin: false };
  let deaths = 0;
  for (let f = 0; f < maxFrames; f++) {
    if (s.won) return { win: true, frames: f, deaths: s.deaths || 0 };
    const input = { ...BASE, ...solver(s, f) };
    const r = game.draw(ctx, W, H, s, input);
    if (r && r.won) return { win: true, frames: f, deaths: s.deaths || 0 };
    if (s.deaths > 400) return { win: false, stuck: true, frames: f, snapshot: snap(s) };
  }
  return { win: false, timeout: true, frames: maxFrames, snapshot: snap(s) };
}
function snap(s) {
  return Object.fromEntries(Object.entries(s).filter(([k]) => !['fx', 'trail'].includes(k)));
}

// ── Solvers ──
function gravitySolver(s) {
  if (!s.grounded) return {};                // can only flip while on a surface
  const cur = s.grav > 0 ? 0 : 1;            // current surface (0 floor / 1 ceiling)
  const spd = s.speed;
  const look = spd * 16 + 30;
  let danger = Infinity;
  // a spike on the current surface ahead
  for (const [x, surf] of G_SPIKES) if (surf === cur && x > s.x + 2 && x < s.x + look) danger = Math.min(danger, x);
  // a hole in the current surface ahead (must leave before it)
  const gaps = cur === 0 ? G_FLOOR_GAPS : G_CEIL_GAPS;
  for (const [a, b] of gaps) if (b > s.x && a < s.x + look) danger = Math.min(danger, Math.max(a, s.x + 2));
  return danger === Infinity ? {} : { wantJump: true };
}

function dashSolver(s) {
  const px = 80;
  const spd = dashSpeed(s.scroll);
  // Phase the next tall wall.
  for (const o of D_OBS) {
    if (o.type !== 'wall') continue;
    const wx = o.x - s.scroll + px;
    if (s.ghost <= 0 && s.phases > 0 && wx > px + 8 && wx < px + 70) return { g: true };
  }
  // Jump approaching blocks.
  for (const o of D_OBS) {
    if (o.type !== 'block') continue;
    const wx = o.x - s.scroll + px;
    if (s.grounded && wx > px + 18 && wx < px + spd * 13) return { wantJump: true };
  }
  return {};
}

// Box: clears all three rooms in sequence (left-walk when only the left gap
// exists, otherwise shove the crate east).
function boxSolver(s) {
  if (s.py > 3) return { up: true };
  if (s.py < 3) return { down: true };
  const room = BOX_ROOMS[s.stage];
  return room.rightExit ? { right: true } : { left: true };
}

function neonSolver(s) {
  // Slow time FIRST on entering a zone — that's the exploit. Otherwise the
  // cluster arrives too fast to jump.
  if (neonInZone(s.scroll) && s.slow <= 0 && s.slowCd <= 0) return { p: true };
  const spd = neonSpeed(s);
  if (s.grounded) {
    for (const o of N_OBS) {
      if (o.l !== s.lane) continue;
      const rel = o.z - s.scroll;
      if (rel > 14 && rel <= spd * 12 + 14) return { wantJump: true };
    }
  }
  return {};
}

const cases = [
  ['Gravity Gauntlet', GAME_MAP.gravity, gravitySolver],
  ['Neon Dash',        GAME_MAP.dash,    dashSolver],
  ['Box Room (3)',     GAME_MAP.box,     boxSolver],
  ['Upside Dash',      GAME_MAP.inverted, dashSolver],
  ['Neon Overdrive',   GAME_MAP.neon,    neonSolver],
];

let allPass = true;
console.log('── Glitch Arcade beatability test (escalating levels) ──\n');
for (const [name, game, solver] of cases) {
  const r = run(game, solver);
  allPass = allPass && r.win;
  const detail = r.win ? `won in ${r.frames} frames (~${(r.frames / 60).toFixed(1)}s, ${r.deaths} solver-deaths)`
    : r.stuck ? `STUCK (died ${'>400'}×) @${r.frames}` : `TIMEOUT @${r.frames}`;
  console.log(`  [${r.win ? 'PASS' : 'FAIL'}] ${name.padEnd(18)} ${detail}`);
  if (!r.win && r.snapshot) console.log('         ', JSON.stringify(r.snapshot));
}

// Idle player must never win.
console.log('\n── Challenge check (idle player should NOT win) ──\n');
for (const [name, game] of [
  ['Gravity Gauntlet', GAME_MAP.gravity],
  ['Neon Dash', GAME_MAP.dash],
  ['Upside Dash', GAME_MAP.inverted],
  ['Neon Overdrive', GAME_MAP.neon],
]) {
  const r = run(game, () => ({}), 1200);
  const good = !r.win;
  allPass = allPass && good;
  console.log(`  [${good ? 'OK' : 'TOO EASY'}] ${name.padEnd(18)} ${r.win ? 'won with no input!' : 'never wins'}`);
}

console.log(`\n${allPass ? '✅ All games beatable AND challenging.' : '❌ Problem — see above.'}`);
process.exit(allPass ? 0 : 1);
