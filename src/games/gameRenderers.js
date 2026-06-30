// ──────────────────────────────────────────────────────────────────────────
//  Glitch Arcade — canvas game renderers
//  Each game: { init() -> state, draw(ctx, W, H, state, input) -> {won}|{reset}|void }
//  input: { left, right, up, down, wantJump, g, p }
//
//  Difficulty model: long, speed-escalating gauntlets with CHECKPOINTS (death
//  respawns you at the last checkpoint, not the start) and a deaths counter.
//  Beatable but demanding — a first-timer grinds each one out over many tries.
// ──────────────────────────────────────────────────────────────────────────

const PW = 18;
const PH = 20;

export const PALETTES = {
  gravity: {
    bg0: '#04140f', bg1: '#01100b', grid: 'rgba(0,255,170,0.08)', scan: 'rgba(0,255,170,0.06)',
    player: '#00ffaa', accent: '#6af0ff', hazard: '#ff3366', plat: '#0d4034', goal: '#6af0ff',
  },
  dash: {
    bg0: '#1c0422', bg1: '#0c0212', grid: 'rgba(255,46,136,0.09)', scan: 'rgba(255,46,136,0.06)',
    player: '#ff2e88', accent: '#00e5ff', hazard: '#00e5ff', plat: '#3a0c2a', goal: '#00e5ff',
  },
  box: {
    bg0: '#1a1405', bg1: '#0d0a02', grid: 'rgba(255,204,0,0.08)', scan: 'rgba(255,204,0,0.05)',
    player: '#ffcc00', accent: '#b06bff', hazard: '#ff5555', plat: '#2c2612', goal: '#b06bff',
  },
  inverted: {
    bg0: '#13031f', bg1: '#08010f', grid: 'rgba(176,107,255,0.10)', scan: 'rgba(176,107,255,0.06)',
    player: '#b06bff', accent: '#c6ff3a', hazard: '#c6ff3a', plat: '#260b3c', goal: '#c6ff3a',
  },
  neon: {
    bg0: '#04141a', bg1: '#02090d', grid: 'rgba(0,229,255,0.09)', scan: 'rgba(0,229,255,0.06)',
    player: '#00e5ff', accent: '#ff9e3d', hazard: '#ff4466', plat: '#0b2c3c', goal: '#ff9e3d',
  },
};

// ── Shared FX ───────────────────────────────────────────────────────────────
function addBurst(s, x, y, color, n = 16, power = 4) {
  if (!s.fx) s.fx = [];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 0.6 + Math.random() * power;
    s.fx.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.6, life: 1, color, size: 1 + Math.random() * 2.5 });
  }
  if (s.fx.length > 260) s.fx.splice(0, s.fx.length - 260);
}
function stepFx(s) {
  if (!s.fx || !s.fx.length) return;
  const next = [];
  for (const p of s.fx) {
    p.x += p.vx; p.y += p.vy; p.vy += 0.07; p.vx *= 0.985; p.life -= 0.024;
    if (p.life > 0) next.push(p);
  }
  s.fx = next;
}
function drawFx(ctx, s) {
  if (!s.fx) return;
  for (const p of s.fx) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color; ctx.shadowColor = p.color; ctx.shadowBlur = 8;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1; ctx.shadowBlur = 0;
}
function pushTrail(s, x, y) {
  if (!s.trail) s.trail = [];
  s.trail.push({ x, y });
  if (s.trail.length > 9) s.trail.shift();
}
function drawTrail(ctx, s, color) {
  if (!s.trail) return;
  for (let i = 0; i < s.trail.length; i++) {
    const t = s.trail[i];
    ctx.globalAlpha = (i / s.trail.length) * 0.4;
    ctx.fillStyle = color;
    const shrink = (1 - i / s.trail.length) * 4;
    ctx.fillRect(t.x + shrink / 2, t.y + shrink / 2, PW - shrink, PH - shrink);
  }
  ctx.globalAlpha = 1;
}
function drawBg(ctx, W, H, pal, t, scroll = 0) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, pal.bg0); g.addColorStop(1, pal.bg1);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = pal.grid; ctx.lineWidth = 1;
  const gs = 40; const off = ((scroll * 0.5) % gs + gs) % gs;
  ctx.beginPath();
  for (let x = -off; x <= W; x += gs) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
  for (let y = 0; y <= H; y += gs) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
  ctx.stroke();
  const sy = (t * 1.4) % (H + 40) - 20;
  ctx.fillStyle = pal.scan; ctx.fillRect(0, sy, W, 3);
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
}
function drawPlayer(ctx, x, y, color) {
  ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = 14;
  ctx.fillRect(x, y, PW, PH);
  ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillRect(x + 3, y + 3, PW - 10, 4);
}
function drawSpike(ctx, x, y, w, color, up = true) {
  ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = 10;
  ctx.beginPath();
  if (up) { ctx.moveTo(x, y + 22); ctx.lineTo(x + w / 2, y); ctx.lineTo(x + w, y + 22); }
  else { ctx.moveTo(x, y); ctx.lineTo(x + w / 2, y + 22); ctx.lineTo(x + w, y); }
  ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0;
}
function hud(ctx, W, H, text, pal, s) {
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '11px JetBrains Mono, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(text, W / 2, H - 12);
  if (s && s.deaths != null) {
    ctx.fillStyle = pal.hazard;
    ctx.textAlign = 'left';
    ctx.fillText(`☠ ${s.deaths}`, 10, 20);
  }
}
function progressBar(ctx, W, frac, pal) {
  const w = W * 0.46, x = (W - w) / 2, y = 12;
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(x, y, w, 4);
  ctx.fillStyle = pal.player; ctx.shadowColor = pal.player; ctx.shadowBlur = 6;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), 4);
  ctx.shadowBlur = 0;
}
function checkpointFlash(ctx, W, H, s, pal) {
  if (!s.cpFlash || s.cpFlash <= 0) return;
  s.cpFlash -= 1;
  ctx.globalAlpha = Math.min(1, s.cpFlash / 30) * 0.9;
  ctx.fillStyle = pal.accent;
  ctx.font = 'bold 13px JetBrains Mono, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('◆ CHECKPOINT', W / 2, 44);
  ctx.globalAlpha = 1;
}
function glitchText(ctx, x, y, msg, pal, size = 24) {
  ctx.textAlign = 'center';
  ctx.font = `bold ${size}px Syne, sans-serif`;
  const j = () => (Math.random() - 0.5) * 4;
  ctx.fillStyle = pal.hazard; ctx.fillText(msg, x + j(), y + j());
  ctx.fillStyle = pal.accent; ctx.fillText(msg, x + j(), y + j());
  ctx.fillStyle = '#ffffff'; ctx.shadowColor = pal.player; ctx.shadowBlur = 16;
  ctx.fillText(msg, x, y); ctx.shadowBlur = 0;
}
function winOverlay(ctx, W, H, pal, s, msg) {
  s.t = (s.t || 0) + 1;
  const t = s.winTimer == null ? 90 : s.winTimer;
  const p = Math.min(1, (90 - t) / 90);
  drawBg(ctx, W, H, pal, s.t, s.t * 2);
  if (!s.winInit) { s.winInit = true; addBurst(s, W / 2, H / 2, pal.player, 60, 7); }
  if (Math.random() < 0.7) addBurst(s, Math.random() * W, H * 0.25 + Math.random() * 60, Math.random() < 0.5 ? pal.player : pal.accent, 3, 3);
  stepFx(s); drawFx(ctx, s);
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const r = (p * 260 + i * 55) % 280;
    ctx.globalAlpha = Math.max(0, 1 - r / 280);
    ctx.strokeStyle = i % 2 ? pal.accent : pal.player;
    ctx.beginPath(); ctx.arc(W / 2, H / 2, r, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  glitchText(ctx, W / 2, H / 2 - 6, 'GLITCH EXPLOITED', pal, 22);
  ctx.fillStyle = pal.accent; ctx.font = '13px JetBrains Mono, monospace'; ctx.textAlign = 'center';
  ctx.fillText(msg + (s.deaths != null ? `  ·  ${s.deaths} deaths` : ''), W / 2, H / 2 + 24);
}
function die(s, x, y, pal) {
  s.dead = true; s.deadT = 18; s.shake = 14;
  s.deaths = (s.deaths || 0) + 1;
  addBurst(s, x, y, pal.hazard, 30, 6);
}
// Returns true when the death animation is finished (caller should respawn).
function deathTick(ctx, W, H, pal, s) {
  s.deadT = (s.deadT == null ? 18 : s.deadT) - 1;
  s.t = (s.t || 0) + 1;
  drawBg(ctx, W, H, pal, s.t);
  stepFx(s); drawFx(ctx, s);
  ctx.globalAlpha = Math.max(0, s.deadT / 18) * 0.45;
  ctx.fillStyle = pal.hazard; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
  glitchText(ctx, W / 2, H / 2, 'SIGNAL LOST', pal, 22);
  return s.deadT <= 0;
}
function beginShake(ctx, s) {
  ctx.save();
  if (s.shake > 0) {
    const m = s.shake;
    ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
    s.shake *= 0.85; if (s.shake < 0.4) s.shake = 0;
  }
}
function endShake(ctx) { ctx.restore(); }

// ── 1. Gravity Gauntlet ─────────────────────────────────────────────────────
const G_FLOOR = 300;
const G_CEIL = 60;
const G_SPEED0 = 2.8;       // starting speed
const G_SPEEDSTEP = 0.7;    // speed added at every checkpoint
// [x, surface] — surface 0 = floor spike (be on ceiling), 1 = ceiling spike (be on floor)
export const G_SPIKES = [
  [580, 0], [1100, 0], [1360, 1], [1880, 1], [2140, 0], [2660, 0],
  [2920, 1], [3440, 1], [3700, 0], [4220, 0],
];
// Open-space holes in each surface. If you're on a surface where it's missing,
// you drop into the void. Forces a precisely-timed flip — reflex flips kill you.
export const G_FLOOR_GAPS = [[1620, 1690], [3180, 3250]];
export const G_CEIL_GAPS = [[840, 910], [2400, 2470], [3960, 4030]];
export const G_CHECKPOINTS = [1400, 2500, 3500];
export const G_GOAL = 4480;

function inGap(x, gaps) {
  for (const [a, b] of gaps) if (x > a && x < b) return true;
  return false;
}

function gravRespawn(s) {
  s.x = s.checkpoint; s.y = G_FLOOR - PH; s.vy = 0; s.grav = Math.abs(s.grav);
  s.grounded = true; s.flipCd = 0; s.dead = false;
}

export const gravityGame = {
  init: () => ({
    x: 60, y: G_FLOOR - PH, vy: 0, grav: 0.78, cam: 0, grounded: true, speed: G_SPEED0,
    flipCd: 0, checkpoint: 60, deaths: 0, cpFlash: 0, fx: [], trail: [], shake: 0, t: 0,
  }),

  draw(ctx, W, H, s, input) {
    const pal = PALETTES.gravity;
    if (s.dead) { if (deathTick(ctx, W, H, pal, s)) gravRespawn(s); return; }
    if (s.won) { winOverlay(ctx, W, H, pal, s, 'Gravity Flip'); return; }

    if (s.flipCd > 0) s.flipCd -= 1;
    if ((input.wantJump || input.up) && s.grounded && s.flipCd <= 0) {
      s.grav = -s.grav; s.vy = s.grav * 7; s.grounded = false; s.flipCd = 6;
      addBurst(s, s.x + PW / 2 - s.cam, s.y + PH / 2, pal.accent, 10, 3);
    }

    s.x += s.speed; s.vy += s.grav; s.y += s.vy;
    const onFloorX = !inGap(s.x + PW / 2, G_FLOOR_GAPS);
    const onCeilX = !inGap(s.x + PW / 2, G_CEIL_GAPS);
    if (s.vy >= 0 && s.y + PH >= G_FLOOR && onFloorX) { s.y = G_FLOOR - PH; s.vy = 0; s.grounded = true; }
    else if (s.vy <= 0 && s.y <= G_CEIL && onCeilX) { s.y = G_CEIL; s.vy = 0; s.grounded = true; }
    else s.grounded = false;

    // Void death (fell through a hole)
    if (s.y > H + 8 || s.y + PH < -8) { die(s, s.x - s.cam, Math.max(0, Math.min(H, s.y)), pal); return; }

    const cx = s.x + PW / 2, cy = s.y + PH / 2;
    for (const [sx, surf] of G_SPIKES) {
      if (Math.abs(cx - (sx + 12)) < 15) {
        if (surf === 0 && cy > G_FLOOR - 30) { die(s, s.x - s.cam, s.y, pal); return; }
        if (surf === 1 && cy < G_CEIL + 30) { die(s, s.x - s.cam, s.y, pal); return; }
      }
    }
    for (const cp of G_CHECKPOINTS) {
      if (s.x >= cp && s.checkpoint < cp) { s.checkpoint = cp; s.cpFlash = 50; s.speed += G_SPEEDSTEP; }
    }
    if (s.x > G_GOAL) { addBurst(s, W / 2, H / 2, pal.player, 40, 6); return { won: true }; }

    s.cam = Math.max(0, s.x - 140); s.t += 1;
    stepFx(s); pushTrail(s, s.x, s.y);

    drawBg(ctx, W, H, pal, s.t, s.cam);
    beginShake(ctx, s);
    ctx.save(); ctx.translate(-s.cam, 0);
    // Floor + ceiling slabs (drawn in segments around the holes)
    drawSurfaceWithGaps(ctx, s.cam, W, G_FLOOR, H - G_FLOOR, G_FLOOR_GAPS, pal, false);
    drawSurfaceWithGaps(ctx, s.cam, W, 0, G_CEIL, G_CEIL_GAPS, pal, true);
    for (const cp of G_CHECKPOINTS) {
      ctx.fillStyle = pal.accent; ctx.globalAlpha = 0.3;
      ctx.fillRect(cp, G_CEIL, 2, G_FLOOR - G_CEIL); ctx.globalAlpha = 1;
    }
    for (const [sx, surf] of G_SPIKES) {
      if (surf === 0) drawSpike(ctx, sx, G_FLOOR - 22, 24, pal.hazard, true);
      else drawSpike(ctx, sx, G_CEIL, 24, pal.hazard, false);
    }
    ctx.fillStyle = pal.goal; ctx.shadowColor = pal.goal; ctx.shadowBlur = 20;
    ctx.globalAlpha = 0.6 + Math.sin(s.t * 0.2) * 0.2;
    ctx.fillRect(G_GOAL, G_CEIL, 8, G_FLOOR - G_CEIL);
    ctx.globalAlpha = 1; ctx.shadowBlur = 0;
    drawTrail(ctx, s, pal.player); drawFx(ctx, s);
    drawPlayer(ctx, s.x, s.y, pal.player);
    ctx.restore();
    endShake(ctx);

    progressBar(ctx, W, s.x / G_GOAL, pal);
    checkpointFlash(ctx, W, H, s, pal);
    hud(ctx, W, H, 'SPACE flips gravity. Mind the HOLES — flipping into open space drops you. Faster each checkpoint!', pal, s);
  },
};

function drawSurfaceWithGaps(ctx, cam, W, y, h, gaps, pal, isCeil) {
  const x0 = cam - 20, x1 = cam + W + 20;
  let cuts = [x0];
  for (const [a, b] of gaps) { if (b > x0 && a < x1) { cuts.push(a, b); } }
  cuts.push(x1);
  for (let i = 0; i < cuts.length; i += 2) {
    const a = cuts[i], b = cuts[i + 1];
    if (b <= a) continue;
    ctx.fillStyle = pal.plat; ctx.fillRect(a, y, b - a, h);
    ctx.fillStyle = pal.player; ctx.globalAlpha = 0.5;
    ctx.fillRect(a, isCeil ? y + h - 2 : y, b - a, 2); ctx.globalAlpha = 1;
  }
  // hazard edges at the holes
  for (const [a, b] of gaps) {
    if (b < x0 || a > x1) continue;
    ctx.fillStyle = pal.hazard; ctx.globalAlpha = 0.5;
    ctx.fillRect(a - 2, isCeil ? y : y, 3, h);
    ctx.fillRect(b - 1, isCeil ? y : y, 3, h);
    ctx.globalAlpha = 1;
  }
}

// ── 2 & 4. Dash (Neon Dash / Upside Dash) ───────────────────────────────────
const D_GRAVMAG = 0.55;
const D_JUMPMAG = 10.6;
const D_GHOST = 52;            // phase duration — short, so it must be timed precisely
// {x, type}: 'block' = jump it · 'wall' = too tall to jump, must PHASE (G)
// Trap blocks land ~230px after each wall: you exit the short phase and must
// instantly jump.
export const D_OBS = [
  { x: 300, type: 'block' }, { x: 470, type: 'block' }, { x: 640, type: 'block' }, { x: 810, type: 'block' },
  { x: 980, type: 'wall' },                                  // phase #1
  { x: 1210, type: 'block' },                                // trap: jump right after the phase
  { x: 1380, type: 'block' }, { x: 1550, type: 'block' }, { x: 1720, type: 'block' },
  { x: 1900, type: 'wall' },                                 // phase #2
  { x: 2130, type: 'block' },                                // trap
  { x: 2300, type: 'block' }, { x: 2470, type: 'block' }, { x: 2640, type: 'block' }, { x: 2810, type: 'block' },
  { x: 2990, type: 'wall' },                                 // phase #3
  { x: 3220, type: 'block' },                                // trap
  { x: 3390, type: 'block' }, { x: 3560, type: 'block' },
];
export const D_CHECKPOINTS = [900, 1820, 2910];
export const D_GOAL = 3760;
export const D_PHASES = 3;
export function dashSpeed(scroll) { return 2.9 + Math.min(1.9, scroll / 2300); }

function dashRespawn(s, startY) {
  s.scroll = s.checkpoint; s.y = startY; s.vy = 0; s.grounded = true;
  s.ghost = 0; s.phases = D_PHASES; s.dead = false;
}

// flip = render vertically mirrored (Upside Dash) — same physics, flipped view.
export function makeDashGame(flip = false) {
  const ground = 300;
  const startY = ground - PH;
  const dir = 1;
  const palKey = flip ? 'inverted' : 'dash';
  const inverted = flip; // kept for label/palette only

  return {
    init: () => ({
      y: startY, vy: 0, scroll: 0, grounded: true, ghost: 0, phases: D_PHASES,
      checkpoint: 0, deaths: 0, cpFlash: 0, fx: [], trail: [], shake: 0, t: 0,
    }),

    draw(ctx, W, H, s, input) {
      const pal = PALETTES[palKey];
      if (s.dead) { if (deathTick(ctx, W, H, pal, s)) dashRespawn(s, startY); return; }
      if (s.won) { winOverlay(ctx, W, H, pal, s, inverted ? 'Inverted World' : 'Phase Clip'); return; }

      const grav = D_GRAVMAG * dir;
      const jumpV = -D_JUMPMAG * dir;
      const px = 80;
      const spd = dashSpeed(s.scroll);

      if (input.g && s.ghost <= 0 && s.phases > 0) {
        s.ghost = D_GHOST; s.phases -= 1;
        addBurst(s, px + PW / 2, s.y + PH / 2, pal.accent, 16, 4);
      }
      if (s.ghost > 0) s.ghost -= 1;

      if ((input.wantJump || input.up) && s.grounded) {
        s.vy = jumpV; s.grounded = false;
        addBurst(s, px + PW / 2, s.y + PH, pal.player, 6, 2);
      }

      s.scroll += spd; s.vy += grav; s.y += s.vy;
      if (s.y + PH >= ground) { s.y = ground - PH; s.vy = 0; s.grounded = true; } else s.grounded = false;

      const blockTop = ground - 44;
      const blockBot = blockTop + 44;
      const wallTop = ground - 150;
      const wallBot = ground;
      for (const o of D_OBS) {
        const wx = o.x - s.scroll + px;
        if (wx <= px - 24 || wx >= px + 24 || s.ghost > 0) continue;
        if (o.type === 'wall') {
          if (s.y + PH > wallTop && s.y < wallBot) { die(s, px, s.y, pal); return; }
        } else if (s.y + PH > blockTop && s.y < blockBot) { die(s, px, s.y, pal); return; }
      }
      for (const cp of D_CHECKPOINTS) {
        if (s.scroll >= cp && s.checkpoint < cp) { s.checkpoint = cp; s.cpFlash = 50; }
      }
      if (s.scroll > D_GOAL) { addBurst(s, W / 2, H / 2, pal.player, 40, 6); return { won: true }; }

      s.t += 1; stepFx(s); pushTrail(s, px, s.y);

      drawBg(ctx, W, H, pal, s.t, s.scroll);
      beginShake(ctx, s);
      ctx.save();
      // Upside Dash: mirror the world vertically (top↔bottom), NOT horizontally.
      if (flip) { ctx.translate(0, H); ctx.scale(1, -1); }

      ctx.fillStyle = pal.plat;
      ctx.fillRect(0, ground, W, H - ground);
      ctx.fillStyle = pal.player; ctx.globalAlpha = 0.5;
      ctx.fillRect(0, ground, W, 2); ctx.globalAlpha = 1;

      for (const o of D_OBS) {
        const wx = o.x - s.scroll + px;
        if (wx < -60 || wx > W + 60) continue;
        if (o.type === 'wall') {
          const c = s.ghost > 0 ? pal.accent : pal.hazard;
          ctx.fillStyle = c; ctx.shadowColor = c; ctx.shadowBlur = 14;
          ctx.fillRect(wx - 13, wallTop, 26, 150);
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#000'; ctx.globalAlpha = 0.25;
          for (let yy = wallTop; yy < wallBot; yy += 16) ctx.fillRect(wx - 13, yy, 26, 2);
          ctx.globalAlpha = 1;
        } else {
          const c = s.ghost > 0 ? pal.accent : pal.hazard;
          ctx.fillStyle = c; ctx.shadowColor = c; ctx.shadowBlur = 10;
          ctx.fillRect(wx - 15, blockTop, 30, 44); ctx.shadowBlur = 0;
        }
      }
      for (const cp of D_CHECKPOINTS) {
        const wx = cp - s.scroll + px;
        if (wx < -10 || wx > W + 10) continue;
        ctx.fillStyle = pal.accent; ctx.globalAlpha = 0.3; ctx.fillRect(wx, 0, 2, H); ctx.globalAlpha = 1;
      }
      const goalWx = D_GOAL - s.scroll + px;
      if (goalWx < W + 40) {
        ctx.fillStyle = pal.goal; ctx.globalAlpha = 0.6 + Math.sin(s.t * 0.2) * 0.2;
        ctx.fillRect(goalWx, ground - 150, 8, 150); ctx.globalAlpha = 1;
      }
      drawTrail(ctx, s, s.ghost > 0 ? pal.accent : pal.player); drawFx(ctx, s);
      drawPlayer(ctx, px, s.y, s.ghost > 0 ? pal.accent : pal.player);
      ctx.restore();
      endShake(ctx);

      progressBar(ctx, W, s.scroll / D_GOAL, pal);
      checkpointFlash(ctx, W, H, s, pal);
      // phases pips
      ctx.textAlign = 'right'; ctx.font = '11px JetBrains Mono, monospace';
      ctx.fillStyle = pal.accent;
      ctx.fillText(`PHASE ${'◆'.repeat(s.phases)}${'◇'.repeat(Math.max(0, D_PHASES - s.phases))}`, W - 10, 20);
      hud(ctx, W, H, inverted
        ? '↑/SPACE jump · G phases through a tall WALL (3 charges) · world flipped'
        : 'SPACE jump short blocks · G phases through tall WALLS you can\'t jump (3 charges)', pal, s);
    },
  };
}

// ── 3. The Box Room (3 escalating rooms) ────────────────────────────────────
const BOX_COLS = 9;
const BOX_ROWS = 7;
// Each room: where things start + which exits exist. Solved -> next room.
export const BOX_ROOMS = [
  { px: 2, py: 3, bx: 4, by: 3, leftGap: true, rightExit: false,
    tip: 'Room 1/3 — the LEFT wall has an invisible gap. Walk through it. (G to peek)' },
  { px: 2, py: 3, bx: 4, by: 3, leftGap: false, rightExit: true,
    tip: 'Room 2/3 — the RIGHT exit is too small. Shove the crate east into it until it crushes.' },
  { px: 2, py: 3, bx: 3, by: 3, leftGap: true, rightExit: true,
    tip: 'Room 3/3 — both glitches live here. Crush the crate east, or slip the left wall.' },
];

function boxLoadRoom(s, i) {
  const r = BOX_ROOMS[i];
  s.stage = i; s.px = r.px; s.py = r.py; s.bx = r.bx; s.by = r.by;
  s.pushes = 0; s.shrunk = false; s.moveCd = 0;
}

export const boxGame = {
  init: () => {
    const s = { deaths: 0, showWall: false, shrinkWin: false, fx: [], shake: 0, t: 0 };
    boxLoadRoom(s, 0);
    return s;
  },

  draw(ctx, W, H, s, input) {
    const pal = PALETTES.box;
    const TS = 40;
    const ox = (W - BOX_COLS * TS) / 2;
    const oy = (H - BOX_ROWS * TS) / 2;
    const room = BOX_ROOMS[s.stage];

    if (input.g) s.showWall = true;
    if (s.won) { winOverlay(ctx, W, H, pal, s, s.shrinkWin ? 'Crate Crush' : 'Invisible Wall'); return; }
    if (s.moveCd > 0) s.moveCd -= 1;

    let dx = 0, dy = 0;
    if (s.moveCd <= 0) {
      if (input.left) dx = -1; else if (input.right) dx = 1;
      else if (input.up) dy = -1; else if (input.down) dy = 1;
    }

    const isSolid = (x, y) => {
      if (x <= 0 || x >= BOX_COLS - 1 || y <= 0 || y >= BOX_ROWS - 1) {
        if (x === BOX_COLS - 1 && room.rightExit && y >= 2 && y <= 4) return false;
        if (x === 0 && room.leftGap && y >= 2 && y <= 4) return false;
        return true;
      }
      return false;
    };
    const cellXY = (gx, gy) => [ox + gx * TS + TS / 2, oy + gy * TS + TS / 2];

    const advance = (viaShrink) => {
      if (s.stage >= BOX_ROOMS.length - 1) { s.shrinkWin = viaShrink; return { won: true }; }
      s.shrinkWin = viaShrink;
      boxLoadRoom(s, s.stage + 1);
      s.cpFlashBox = 50;
      return null;
    };

    if (dx || dy) {
      const nx = s.px + dx, ny = s.py + dy;
      if (nx === s.bx && ny === s.by) {
        const bx2 = s.bx + dx, by2 = s.by + dy;
        const intoExit = room.rightExit && bx2 === BOX_COLS - 1 && by2 >= 2 && by2 <= 4;
        if (intoExit && s.shrunk) {
          s.bx = bx2; s.by = by2; s.px = nx; s.py = ny;
          const [wx, wy] = cellXY(bx2, by2); addBurst(s, wx, wy, pal.player, 30, 5);
          const r = advance(true); if (r) return r;
        } else if (intoExit && !s.shrunk) {
          s.pushes += 1; s.moveCd = 7;
          const [wx, wy] = cellXY(s.bx, s.by); addBurst(s, wx, wy, pal.accent, 6, 2);
          if (s.pushes >= 10) { s.shrunk = true; s.shake = 10; addBurst(s, wx, wy, pal.player, 24, 5); }
        } else if (!isSolid(bx2, by2) && bx2 > 0 && bx2 < BOX_COLS - 1 && by2 > 0 && by2 < BOX_ROWS - 1) {
          s.bx = bx2; s.by = by2; s.px = nx; s.py = ny; s.pushes += 1; s.moveCd = 7;
          const [wx, wy] = cellXY(bx2, by2); addBurst(s, wx, wy, pal.accent, 6, 2);
          if (s.pushes >= 10 && !s.shrunk) { s.shrunk = true; s.shake = 10; addBurst(s, wx, wy, pal.player, 24, 5); }
        }
      } else if (!isSolid(nx, ny)) { s.px = nx; s.py = ny; s.moveCd = 7; }
    }

    if (room.leftGap && s.px === 0 && s.py >= 2 && s.py <= 4) {
      const [wx, wy] = cellXY(0, s.py); addBurst(s, wx, wy, pal.player, 30, 5);
      const r = advance(false); if (r) return r;
    }

    s.t += 1; stepFx(s);
    drawBg(ctx, W, H, pal, s.t);
    beginShake(ctx, s);
    for (let y = 0; y < BOX_ROWS; y++) {
      for (let x = 0; x < BOX_COLS; x++) {
        if (!isSolid(x, y)) {
          if (x === BOX_COLS - 1 && room.rightExit && y >= 2 && y <= 4) {
            ctx.fillStyle = pal.goal; ctx.globalAlpha = 0.35 + Math.sin(s.t * 0.15) * 0.1;
            const gap = s.shrunk ? 12 : 4;
            ctx.fillRect(ox + x * TS + gap, oy + y * TS + 5, TS - gap - 5, TS - 10);
            ctx.globalAlpha = 1;
          }
          continue;
        }
        if (x === 0 && room.leftGap && y >= 2 && y <= 4) {
          ctx.strokeStyle = s.showWall ? pal.accent : 'rgba(255,255,255,0.10)';
          ctx.lineWidth = s.showWall ? 2 : 1;
          ctx.strokeRect(ox + x * TS + 2, oy + y * TS + 2, TS - 4, TS - 4);
        } else {
          ctx.fillStyle = pal.plat; ctx.fillRect(ox + x * TS + 1, oy + y * TS + 1, TS - 2, TS - 2);
        }
      }
    }
    const bs = s.shrunk ? TS - 20 : TS - 10;
    ctx.fillStyle = pal.accent; ctx.shadowColor = pal.accent; ctx.shadowBlur = 12;
    ctx.fillRect(ox + s.bx * TS + (TS - bs) / 2, oy + s.by * TS + (TS - bs) / 2, bs, bs);
    ctx.shadowBlur = 0;
    drawFx(ctx, s);
    drawPlayer(ctx, ox + s.px * TS + (TS - PW) / 2, oy + s.py * TS + (TS - PH) / 2, pal.player);
    endShake(ctx);

    // room progress dots
    ctx.textAlign = 'center';
    for (let i = 0; i < BOX_ROOMS.length; i++) {
      ctx.fillStyle = i <= s.stage ? pal.player : 'rgba(255,255,255,0.2)';
      ctx.fillRect(W / 2 - 18 + i * 14, 14, 8, 4);
    }
    if (s.cpFlashBox > 0) {
      s.cpFlashBox -= 1; ctx.globalAlpha = Math.min(1, s.cpFlashBox / 30);
      ctx.fillStyle = pal.accent; ctx.font = 'bold 13px JetBrains Mono, monospace';
      ctx.fillText('◆ ROOM CLEARED', W / 2, 44); ctx.globalAlpha = 1;
    }
    hud(ctx, W, H, room.tip + `  · push ${s.pushes}/10`, pal, s);
  },
};

// ── 5. Neon Overdrive ───────────────────────────────────────────────────────
const N_GROUND = 300;
const N_LANES = [170, 320, 470];
const N_JUMP = 11;
const N_GRAV = 0.62;
export const N_ZONES = [[560, 880], [1240, 1560]];
export const N_GOAL = 1920;
export const N_OBS = [
  { z: 240, l: 0 }, { z: 330, l: 1 }, { z: 430, l: 2 }, { z: 500, l: 0 },
  { z: 600, l: 1 }, { z: 700, l: 1 }, { z: 800, l: 1 },            // zone-1 cluster
  { z: 1000, l: 1 }, { z: 1080, l: 0 }, { z: 1160, l: 1 },
  { z: 1300, l: 1 }, { z: 1400, l: 1 }, { z: 1500, l: 1 },         // zone-2 cluster
  { z: 1660, l: 1 }, { z: 1760, l: 2 }, { z: 1860, l: 1 },
];
export const N_CHECKPOINTS = [560, 1240];
export function neonInZone(scroll) { return N_ZONES.some(([a, b]) => scroll > a && scroll < b); }
export function neonSpeed(s) {
  if (neonInZone(s.scroll)) return s.slow > 0 ? 1.7 : 4.4;
  return 3.2;
}

function neonRespawn(s) {
  s.scroll = s.checkpoint; s.lane = 1; s.y = N_GROUND - PH; s.vy = 0;
  s.grounded = true; s.slow = 0; s.slowCd = 0; s.dead = false;
}

export const neonGame = {
  init: () => ({
    lane: 1, y: N_GROUND - PH, vy: 0, scroll: 0, grounded: true,
    slow: 0, slowCd: 0, laneCd: 0, checkpoint: 0, deaths: 0, cpFlash: 0,
    fx: [], trail: [], shake: 0, t: 0,
  }),

  draw(ctx, W, H, s, input) {
    const pal = PALETTES.neon;
    if (s.dead) { if (deathTick(ctx, W, H, pal, s)) neonRespawn(s); return; }
    if (s.won) { winOverlay(ctx, W, H, pal, s, 'Time Slip'); return; }

    const inZone = neonInZone(s.scroll);
    const speed = neonSpeed(s);
    if (s.slow > 0) s.slow -= 1;
    if (s.slowCd > 0) s.slowCd -= 1;
    if (input.p && inZone && s.slow <= 0 && s.slowCd <= 0) {
      s.slow = 220; s.slowCd = 260; addBurst(s, N_LANES[s.lane], s.y, pal.player, 18, 4);
    }
    if (s.laneCd > 0) s.laneCd -= 1;
    if (s.laneCd <= 0) {
      if (input.left && s.lane > 0) { s.lane -= 1; s.laneCd = 9; }
      else if (input.right && s.lane < 2) { s.lane += 1; s.laneCd = 9; }
    }
    s.scroll += speed;
    if ((input.wantJump || input.up) && s.grounded) {
      s.vy = -N_JUMP; s.grounded = false; addBurst(s, N_LANES[s.lane], N_GROUND, pal.player, 6, 2);
    }
    s.vy += N_GRAV; s.y += s.vy;
    if (s.y + PH >= N_GROUND) { s.y = N_GROUND - PH; s.vy = 0; s.grounded = true; } else s.grounded = false;

    for (const o of N_OBS) {
      const rel = o.z - s.scroll;
      if (rel < -16 || rel > 16) continue;
      if (o.l !== s.lane) continue;
      if (s.grounded) { die(s, N_LANES[s.lane], s.y, pal); return; }
    }
    for (const cp of N_CHECKPOINTS) {
      if (s.scroll >= cp && s.checkpoint < cp) { s.checkpoint = cp; s.cpFlash = 50; }
    }
    if (s.scroll > N_GOAL) { addBurst(s, W / 2, H / 2, pal.player, 40, 6); return { won: true }; }

    s.t += 1; stepFx(s); pushTrail(s, N_LANES[s.lane] - PW / 2, s.y);

    drawBg(ctx, W, H, pal, s.t, s.scroll);
    beginShake(ctx, s);
    N_LANES.forEach((lx) => {
      ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(lx - 22, 0, 44, H);
      ctx.fillStyle = pal.grid; ctx.fillRect(lx - 1, 0, 2, H);
    });
    ctx.fillStyle = pal.plat; ctx.fillRect(0, N_GROUND, W, H - N_GROUND);
    ctx.fillStyle = pal.player; ctx.globalAlpha = 0.5; ctx.fillRect(0, N_GROUND, W, 2); ctx.globalAlpha = 1;

    if (inZone) {
      ctx.fillStyle = s.slow > 0 ? pal.player : pal.accent; ctx.globalAlpha = 0.12;
      ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
      ctx.fillStyle = s.slow > 0 ? pal.player : pal.accent; ctx.font = '11px JetBrains Mono, monospace'; ctx.textAlign = 'center';
      ctx.fillText(s.slow > 0 ? '⏱ TIME SLIP ACTIVE' : 'OVERLOAD ZONE — press P to slow time', W / 2, 34);
    }
    for (const o of N_OBS) {
      const rel = o.z - s.scroll;
      if (rel < -30 || rel > 360) continue;
      const lx = N_LANES[o.l];
      const scale = 1 - rel / 520;
      ctx.fillStyle = pal.hazard; ctx.shadowColor = pal.hazard; ctx.shadowBlur = 10;
      ctx.fillRect(lx - (26 * scale) / 2, N_GROUND - 26, 26 * scale, 26); ctx.shadowBlur = 0;
    }
    for (const cp of N_CHECKPOINTS) {
      const rel = cp - s.scroll;
      if (rel < -10 || rel > 360) continue;
      ctx.fillStyle = pal.accent; ctx.globalAlpha = 0.3; ctx.fillRect(0, N_GROUND - 4, W, 4); ctx.globalAlpha = 1;
    }
    if (N_GOAL - s.scroll < 360) {
      ctx.fillStyle = pal.goal; ctx.globalAlpha = 0.6 + Math.sin(s.t * 0.2) * 0.2;
      ctx.fillRect(0, N_GROUND - 4, W, 4); ctx.globalAlpha = 1;
    }
    drawTrail(ctx, s, s.slow > 0 ? pal.accent : pal.player); drawFx(ctx, s);
    drawPlayer(ctx, N_LANES[s.lane] - PW / 2, s.y, s.slow > 0 ? pal.accent : pal.player);
    endShake(ctx);

    progressBar(ctx, W, s.scroll / N_GOAL, pal);
    checkpointFlash(ctx, W, H, s, pal);
    hud(ctx, W, H, 'A/D switch lanes · SPACE jump · P slows time in overload zones (cooldown)', pal, s);
  },
};

export const GAME_MAP = {
  gravity: gravityGame,
  dash: makeDashGame(false),
  box: boxGame,
  inverted: makeDashGame(true),
  neon: neonGame,
};
