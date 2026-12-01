// render.js — every pixel Nova Harvest draws: the nebula background, the
// comet, wraiths and shards, the HUD, and the title, pause and game-over
// screens. Pure drawing: it reads the world and never changes it.
import { ARENA, COLORS, LIVES_START, PLAYER, SCORING, waveKillTarget } from './config.js';
import { makeRandom, range } from './random.js';

export function makeStars(seed, count) {
  const rng = makeRandom(seed);
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: range(rng, 0, ARENA.width),
      y: range(rng, 0, ARENA.height),
      r: range(rng, 0.6, 2.2),
      twinkle: range(rng, 0, Math.PI * 2),
      speed: range(rng, 0.4, 1.6),
    });
  }
  return stars;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBackground(ctx, stars, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, ARENA.height);
  grad.addColorStop(0, COLORS.backgroundTop);
  grad.addColorStop(1, COLORS.backgroundBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);

  // Two soft nebula blobs, drawn once per frame from fixed positions.
  const nebula = (x, y, r, color) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  nebula(240, 150, 320, 'rgba(59, 29, 110, 0.55)');
  nebula(1060, 560, 360, 'rgba(14, 58, 92, 0.5)');
  nebula(1020, 120, 220, 'rgba(120, 30, 90, 0.28)');

  // Faint grid so motion reads at a glance.
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= ARENA.width; x += 80) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, ARENA.height);
  }
  for (let y = 0; y <= ARENA.height; y += 80) {
    ctx.moveTo(0, y);
    ctx.lineTo(ARENA.width, y);
  }
  ctx.stroke();

  for (const s of stars) {
    const a = 0.35 + 0.65 * Math.abs(Math.sin(time * s.speed + s.twinkle));
    ctx.globalAlpha = a;
    ctx.fillStyle = '#cfe8ff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawShard(ctx, s) {
  const bob = Math.sin(s.bob) * 2;
  const isNova = s.kind === 'nova';
  const color = isNova ? COLORS.novaShard : COLORS.shard;
  const core = isNova ? '#ffd7f2' : COLORS.shardCore;
  const pulse = 0.75 + 0.25 * Math.sin(s.bob * 2);
  ctx.save();
  ctx.translate(s.x, s.y + bob);
  ctx.globalAlpha = 0.35 * pulse;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, s.radius * 1.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  // Four-point star.
  ctx.fillStyle = color;
  ctx.beginPath();
  const r = s.radius * pulse;
  ctx.moveTo(0, -r * 1.5);
  ctx.quadraticCurveTo(r * 0.28, -r * 0.28, r * 1.5, 0);
  ctx.quadraticCurveTo(r * 0.28, r * 0.28, 0, r * 1.5);
  ctx.quadraticCurveTo(-r * 0.28, r * 0.28, -r * 1.5, 0);
  ctx.quadraticCurveTo(-r * 0.28, -r * 0.28, 0, -r * 1.5);
  ctx.fill();
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWraith(ctx, w) {
  const color = {
    drifter: COLORS.wraithDrifter,
    dart: COLORS.wraithDart,
    splitter: COLORS.wraithSplitter,
    mote: COLORS.wraithMote,
  }[w.kind];
  ctx.save();
  ctx.translate(w.x, w.y);
  const flash = w.flash > 0;
  const telegraphing = w.telegraph > 0;
  ctx.globalAlpha = telegraphing ? 0.45 + 0.4 * Math.sin(performance.now() / 40) : 0.9;
  ctx.fillStyle = flash ? '#ffffff' : color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 18;
  if (w.kind === 'drifter') {
    // A spiked ring: a circle with six thorns.
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2 + w.wobble * 0.4;
      const r = i % 2 === 0 ? w.radius + 7 : w.radius - 2;
      const x = Math.cos(angle) * r;
      const y = Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  } else if (w.kind === 'dart') {
    // A sharp triangle pointing at its velocity.
    const angle = Math.atan2(w.vy, w.vx);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(w.radius + 8, 0);
    ctx.lineTo(-w.radius, w.radius * 0.8);
    ctx.lineTo(-w.radius * 0.4, 0);
    ctx.lineTo(-w.radius, -w.radius * 0.8);
    ctx.closePath();
    ctx.fill();
  } else if (w.kind === 'splitter') {
    // A hex shell with a hollow core.
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2 + w.wobble * 0.25;
      const x = Math.cos(angle) * w.radius;
      const y = Math.sin(angle) * w.radius;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(11, 6, 32, 0.85)';
    ctx.beginPath();
    ctx.arc(0, 0, w.radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // mote: a small fast orb with a tail.
    ctx.beginPath();
    ctx.arc(0, 0, w.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  // Eyes: two white dots with dark pupils, always facing the player.
  const eyeColor = flash ? '#111111' : '#ffffff';
  ctx.fillStyle = eyeColor;
  const ex = w.radius * 0.32;
  const ey = -w.radius * 0.18;
  ctx.beginPath();
  ctx.arc(-ex, ey, 3.2, 0, Math.PI * 2);
  ctx.arc(ex, ey, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPlayer(ctx, p, time) {
  // The comet tail: a fading ribbon through the last positions.
  const trail = p.trail;
  for (let i = 0; i < trail.length; i++) {
    const t = i / trail.length;
    ctx.globalAlpha = t * 0.4;
    ctx.fillStyle = COLORS.playerTrail;
    ctx.beginPath();
    ctx.arc(trail[i].x, trail[i].y, 3 + t * 9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const blinking = p.invuln > 0 && Math.floor(time * 14) % 2 === 0;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  if (!blinking) {
    ctx.shadowColor = COLORS.player;
    ctx.shadowBlur = 22;
    const dashing = p.dashTime > 0;
    ctx.fillStyle = dashing ? '#ffffff' : COLORS.player;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-12, 11);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, -11);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = COLORS.playerCore;
    ctx.beginPath();
    ctx.arc(2, 0, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Dash cooldown ring under the comet.
  if (p.dashCooldown > 0) {
    const frac = 1 - p.dashCooldown / PLAYER.dashCooldown;
    ctx.strokeStyle = 'rgba(125, 249, 255, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 24, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
  }
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, floaters) {
  for (const f of floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, (f.life / f.maxLife) * 1.6));
    ctx.fillStyle = f.color;
    ctx.font = f.big ? 'bold 26px system-ui, sans-serif' : 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function drawHearts(ctx, lives, x, y) {
  for (let i = 0; i < LIVES_START; i++) {
    const cx = x + i * 30;
    const filled = i < lives;
    ctx.save();
    ctx.translate(cx, y);
    ctx.fillStyle = filled ? COLORS.danger : 'rgba(255, 77, 109, 0.25)';
    ctx.shadowColor = filled ? COLORS.danger : 'transparent';
    ctx.shadowBlur = filled ? 10 : 0;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.bezierCurveTo(-11, -2, -7, -11, 0, -5);
    ctx.bezierCurveTo(7, -11, 11, -2, 0, 8);
    ctx.fill();
    ctx.restore();
  }
}

export function drawHUD(ctx, world) {
  const mult = Math.min(1 + Math.floor(world.combo / SCORING.comboStep), SCORING.comboMax);
  // Score, top centre, big and always readable.
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(125, 249, 255, 0.6)';
  ctx.shadowBlur = 12;
  ctx.fillText(String(world.score).padStart(6, '0'), ARENA.width / 2, 40);
  ctx.shadowBlur = 0;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillStyle = COLORS.hudDim;
  ctx.fillText('SCORE', ARENA.width / 2, 58);
  if (world.combo >= 2) {
    ctx.fillStyle = COLORS.novaShard;
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(`COMBO x${mult}  (${world.combo})`, ARENA.width / 2, 82);
  }
  // Lives, top left as hearts.
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('LIVES', 24, 24);
  drawHearts(ctx, world.lives, 34, 44);
  // Wave, top right, with the wave's kill progress underneath.
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`WAVE ${world.wave}`, ARENA.width - 24, 38);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(
    `SHATTER ${world.killsThisWave}/${waveKillTarget(world.wave)}`,
    ARENA.width - 24, 58,
  );
  // Wave banner, centre.
  if (world.banner && world.bannerTimer > 0) {
    ctx.globalAlpha = Math.min(1, world.bannerTimer);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.good;
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.shadowColor = 'rgba(125, 255, 158, 0.7)';
    ctx.shadowBlur = 14;
    ctx.fillText(world.banner, ARENA.width / 2, 130);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }
}

function drawPanel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8, 4, 24, 0.82)';
  ctx.strokeStyle = 'rgba(125, 249, 255, 0.35)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.stroke();
}

export function drawTitle(ctx, time) {
  // Dim the field behind the title so the words win.
  ctx.fillStyle = 'rgba(8, 4, 24, 0.45)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  drawPanel(ctx, 290, 128, 700, 470);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.player;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(125, 249, 255, 0.8)';
  ctx.shadowBlur = 24;
  ctx.fillText('NOVA HARVEST', ARENA.width / 2, 216);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.novaShard;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('a comet, a harvest, and the wraiths between them', ARENA.width / 2, 252);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '17px system-ui, sans-serif';
  const lines = [
    'Move  WASD / arrows / hold mouse      Dash  SPACE / click',
    'Collect shards. Dash THROUGH wraiths to shatter them.',
    'A touch while you are not dashing costs a life.',
    'Nova shards are worth 50 — they spawn where it is dangerous.',
    'Chain pickups to raise your combo. Clear the wave, earn a bonus.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, ARENA.width / 2, 308 + i * 30));
  const blink = 0.55 + 0.45 * Math.sin(time * 4);
  ctx.globalAlpha = blink;
  ctx.fillStyle = COLORS.good;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER OR CLICK TO PLAY', ARENA.width / 2, 540);
  ctx.globalAlpha = 1;
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('P pause    M mute    R restart', ARENA.width / 2, 572);
}

export function drawGameOver(ctx, world) {
  ctx.fillStyle = 'rgba(8, 4, 24, 0.55)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  drawPanel(ctx, 330, 150, 620, 420);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.danger;
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(255, 77, 109, 0.7)';
  ctx.shadowBlur = 20;
  ctx.fillText('GAME OVER', ARENA.width / 2, 232);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText(world.deathReason || 'The nebula claims another comet', ARENA.width / 2, 268);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('FINAL SCORE', ARENA.width / 2, 322);
  ctx.fillStyle = COLORS.shard;
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(255, 217, 74, 0.7)';
  ctx.shadowBlur = 16;
  ctx.fillText(String(world.score), ARENA.width / 2, 388);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillText(`Wave reached: ${world.wave}      Best: ${Math.max(world.best, world.score)}`, ARENA.width / 2, 432);
  ctx.fillStyle = COLORS.good;
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillText('PRESS R OR ENTER TO FLY AGAIN', ARENA.width / 2, 512);
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8, 4, 24, 0.6)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText('PAUSED', ARENA.width / 2, ARENA.height / 2 - 8);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Press P to keep flying', ARENA.width / 2, ARENA.height / 2 + 30);
}

// One frame of the live game (no panels).
export function drawWorld(ctx, world, stars, time) {
  ctx.save();
  if (world.shake > 0) {
    const s = world.shake;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  drawBackground(ctx, stars, time);
  for (const s of world.shards) drawShard(ctx, s);
  for (const w of world.wraiths) drawWraith(ctx, w);
  if (!world.over) drawPlayer(ctx, world.player, time);
  drawParticles(ctx, world.particles);
  drawFloaters(ctx, world.floaters);
  ctx.restore();
  if (world.flash > 0) {
    ctx.fillStyle = `rgba(255, 40, 70, ${world.flash * 0.5})`;
    ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  }
  drawHUD(ctx, world);
}
