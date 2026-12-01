// entities.js — the things that live in the arena: the player comet, the
// wraiths, the shards, and the short-lived particles and popup texts.
// Nothing here knows about waves or scoring; world.js owns that.
import { ARENA, PLAYER, SHARD, wraithSpeed } from './config.js';
import { clamp, distance, range } from './random.js';

export function makePlayer(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2,
    radius: PLAYER.radius,
    dashTime: 0,
    dashCooldown: 0,
    invuln: 0,
    trail: [],
  };
}

export function makeWraith(rng, kind, x, y, wave) {
  const radius = { drifter: 17, dart: 14, splitter: 21, mote: 10 }[kind] ?? 15;
  return {
    kind,
    x, y,
    vx: 0, vy: 0,
    radius,
    speed: wraithSpeed(wave, kind),
    wobble: range(rng, 0, Math.PI * 2),
    lunge: 0,
    lungeCooldown: range(rng, 1.2, 2.4),
    telegraph: 0,
    flash: 0,
  };
}

export function makeShard(rng, nova, playerX, playerY) {
  // Shards fall inside the arena; nova shards land close to the player on
  // purpose — the big prize sits where the wraiths hunt.
  let x;
  let y;
  if (nova) {
    const angle = rng() * Math.PI * 2;
    const dist = range(rng, 90, 240);
    x = clamp(playerX + Math.cos(angle) * dist, 30, ARENA.width - 30);
    y = clamp(playerY + Math.sin(angle) * dist, 30, ARENA.height - 30);
  } else {
    x = range(rng, 30, ARENA.width - 30);
    y = range(rng, 30, ARENA.height - 30);
  }
  return {
    kind: nova ? 'nova' : 'shard',
    x, y,
    vx: range(rng, -SHARD.drift, SHARD.drift),
    vy: range(rng, -SHARD.drift, SHARD.drift),
    radius: nova ? SHARD.novaRadius : SHARD.radius,
    age: 0,
    lifetime: SHARD.lifetime,
    bob: range(rng, 0, Math.PI * 2),
  };
}

export function makeParticle(x, y, vx, vy, life, size, color) {
  return { x, y, vx, vy, life, maxLife: life, size, color };
}

export function burst(rng, particles, x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const angle = rng() * Math.PI * 2;
    const v = range(rng, speed * 0.3, speed);
    particles.push(makeParticle(
      x, y,
      Math.cos(angle) * v, Math.sin(angle) * v,
      range(rng, 0.35, 0.8),
      range(rng, 2, 5),
      color,
    ));
  }
}

export function makeFloater(x, y, text, color, big = false) {
  return { x, y, text, color, life: 1.1, maxLife: 1.1, big };
}

export function updatePlayer(player, move, dash, dt) {
  if (player.dashTime > 0) {
    // A dash keeps its launch direction and ignores steering.
    player.dashTime -= dt;
  } else if (move) {
    player.vx += move.x * PLAYER.accel * dt;
    player.vy += move.y * PLAYER.accel * dt;
    player.angle = Math.atan2(move.y, move.x);
  }
  // A dash is a committed burst: no friction while it lasts, so it covers
  // its full reach instead of dying halfway to the wraith it targets.
  if (player.dashTime <= 0) {
    const drag = Math.exp(-PLAYER.friction * dt);
    player.vx *= drag;
    player.vy *= drag;
  }
  const speed = Math.hypot(player.vx, player.vy);
  const maxSpeed = player.dashTime > 0 ? PLAYER.dashSpeed : PLAYER.speed;
  if (speed > maxSpeed) {
    player.vx = (player.vx / speed) * maxSpeed;
    player.vy = (player.vy / speed) * maxSpeed;
  }
  player.x = clamp(player.x + player.vx * dt, PLAYER.radius, ARENA.width - PLAYER.radius);
  player.y = clamp(player.y + player.vy * dt, PLAYER.radius, ARENA.height - PLAYER.radius);
  if (player.dashCooldown > 0) player.dashCooldown -= dt;
  if (player.invuln > 0) player.invuln -= dt;
  player.trail.push({ x: player.x, y: player.y });
  if (player.trail.length > PLAYER.trailLength) player.trail.shift();
  return dash;
}

export function startDash(player, move) {
  if (player.dashCooldown > 0 || player.dashTime > 0) return false;
  let dx = player.vx;
  let dy = player.vy;
  if (move) {
    dx = move.x;
    dy = move.y;
  }
  const len = Math.hypot(dx, dy);
  if (len < 0.01) {
    dx = Math.cos(player.angle);
    dy = Math.sin(player.angle);
  } else {
    dx /= len;
    dy /= len;
  }
  player.vx = dx * PLAYER.dashSpeed;
  player.vy = dy * PLAYER.dashSpeed;
  player.angle = Math.atan2(dy, dx);
  player.dashTime = PLAYER.dashTime;
  player.dashCooldown = PLAYER.dashCooldown;
  return true;
}

// Wraith steering per kind: drifters wobble home, darts telegraph then
// lunge, splitters and motes just chase.
export function updateWraith(w, player, dt, rng) {
  const d = Math.max(1, distance(w.x, w.y, player.x, player.y));
  const ux = (player.x - w.x) / d;
  const uy = (player.y - w.y) / d;
  w.wobble += dt * 2.2;
  if (w.flash > 0) w.flash -= dt;
  if (w.kind === 'drifter') {
    const px = -uy * Math.sin(w.wobble) * 0.7;
    const py = ux * Math.sin(w.wobble) * 0.7;
    w.vx = (ux + px) * w.speed;
    w.vy = (uy + py) * w.speed;
  } else if (w.kind === 'dart') {
    w.lungeCooldown -= dt;
    if (w.telegraph > 0) {
      w.telegraph -= dt;
      w.vx *= 0.9;
      w.vy *= 0.9;
      if (w.telegraph <= 0) {
        w.lunge = 0.45;
        w.vx = ux * w.speed * 3.4;
        w.vy = uy * w.speed * 3.4;
      }
    } else if (w.lunge > 0) {
      w.lunge -= dt;
      if (w.lunge <= 0) w.lungeCooldown = range(rng, 1.4, 2.6);
    } else {
      w.vx = ux * w.speed;
      w.vy = uy * w.speed;
      if (w.lungeCooldown <= 0 && d < 260) w.telegraph = 0.5;
    }
  } else {
    // splitter and mote
    w.vx = ux * w.speed;
    w.vy = uy * w.speed;
  }
  w.x += w.vx * dt;
  w.y += w.vy * dt;
}

export function updateShard(shard, player, dt) {
  shard.age += dt;
  shard.bob += dt * 3;
  // Shards drift slowly and get pulled toward a near player.
  const d = distance(shard.x, shard.y, player.x, player.y);
  if (d < PLAYER.magnetRadius && d > 1) {
    const pull = 420 * (1 - d / PLAYER.magnetRadius);
    shard.vx += ((player.x - shard.x) / d) * pull * dt;
    shard.vy += ((player.y - shard.y) / d) * pull * dt;
  }
  shard.vx *= Math.exp(-1.5 * dt);
  shard.vy *= Math.exp(-1.5 * dt);
  shard.x = clamp(shard.x + shard.vx * dt, shard.radius, ARENA.width - shard.radius);
  shard.y = clamp(shard.y + shard.vy * dt, shard.radius, ARENA.height - shard.radius);
}

export function updateParticles(particles, dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.exp(-2 * dt);
    p.vy *= Math.exp(-2 * dt);
  }
}

export function updateFloaters(floaters, dt) {
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i];
    f.life -= dt;
    f.y -= 34 * dt;
    if (f.life <= 0) floaters.splice(i, 1);
  }
}
