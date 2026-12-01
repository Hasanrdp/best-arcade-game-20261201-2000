// world.js — the rules of Nova Harvest: waves, spawning, collisions,
// scoring and the combo. It owns no drawing and no input; main.js feeds it
// a movement vector and dash requests once a frame.
import { ARENA, COLORS, LIVES_START, PLAYER, SCORING, SHARD, spawnInterval, spawnTable, waveKillTarget } from './config.js';
import { burst, makeFloater, makePlayer, makeShard, makeWraith, startDash, updateFloaters, updateParticles, updatePlayer, updateShard, updateWraith } from './entities.js';
import { clamp, distance, makeRandom, pickEdgePoint, pickWeighted, range } from './random.js';

export function createWorld(seed) {
  const rng = makeRandom(seed);
  const world = {
    seed,
    rng,
    time: 0,
    score: 0,
    best: 0,
    lives: LIVES_START,
    wave: 1,
    combo: 0,
    comboTimer: 0,
    killsThisWave: 0,
    spawnTimer: 1.2,
    shardTimer: 0.4,
    novaTimer: 9,
    shake: 0,
    flash: 0,
    banner: null,
    bannerTimer: 0,
    deathReason: '',
    over: false,
    frozen: false,
    player: makePlayer(ARENA.width / 2, ARENA.height / 2),
    wraiths: [],
    shards: [],
    particles: [],
    floaters: [],
    events: [],
  };
  return world;
}

function multiplier(world) {
  return Math.min(1 + Math.floor(world.combo / SCORING.comboStep), SCORING.comboMax);
}

function addFloater(world, x, y, text, color, big = false) {
  // Stack popups that would land on top of each other so a busy moment
  // stays readable instead of printing one number over another.
  let lift = 0;
  for (const f of world.floaters) {
    if (Math.abs(f.x - x) < 70 && Math.abs(f.y - y) < 40) lift += 24;
  }
  world.floaters.push(makeFloater(x, y - lift, text, color, big));
}

function addScore(world, base, x, y, label) {
  const mult = multiplier(world);
  const gained = base * mult;
  world.score += gained;
  addFloater(world, x, y - 18, `+${gained}`, mult > 1 ? COLORS.novaShard : COLORS.hudText, mult > 1);
  if (label) world.events.push(label);
  return gained;
}

function chain(world) {
  world.combo += 1;
  world.comboTimer = SCORING.comboWindow;
  if (world.combo > 0 && world.combo % SCORING.comboStep === 0) {
    const mult = multiplier(world);
    addFloater(world, world.player.x, world.player.y - 34, `COMBO x${mult}`, COLORS.novaShard, true);
  }
}

function spawnWraith(world) {
  // The field caps out so the player is never buried under a crowd that
  // arrived while they were busy elsewhere.
  const maxWraiths = 5 + world.wave * 2;
  if (world.wraiths.length >= maxWraiths) return;
  const kind = pickWeighted(world.rng, spawnTable(world.wave));
  const p = pickEdgePoint(world.rng, ARENA.width, ARENA.height, 40);
  world.wraiths.push(makeWraith(world.rng, kind, p.x, p.y, world.wave));
}

function spawnShard(world, nova) {
  if (world.shards.length >= SHARD.maxOnField) return;
  world.shards.push(makeShard(world.rng, nova, world.player.x, world.player.y));
}

function shatterWraith(world, index, byDash) {
  const w = world.wraiths[index];
  world.wraiths.splice(index, 1);
  const color = { drifter: COLORS.wraithDrifter, dart: COLORS.wraithDart, splitter: COLORS.wraithSplitter, mote: COLORS.wraithMote }[w.kind];
  burst(world.rng, world.particles, w.x, w.y, color, w.kind === 'splitter' ? 22 : 14, 260);
  chain(world);
  addScore(world, SCORING.wraith + (w.kind === 'splitter' ? SCORING.splitterBonus : 0), w.x, w.y);
  world.events.push('shatter');
  world.killsThisWave += 1;
  if (w.kind === 'splitter') {
    for (let i = 0; i < 2; i++) {
      const angle = world.rng() * Math.PI * 2;
      const mote = makeWraith(world.rng, 'mote', w.x + Math.cos(angle) * 24, w.y + Math.sin(angle) * 24, world.wave);
      mote.lungeCooldown = 0.6;
      world.wraiths.push(mote);
    }
  }
  if (world.killsThisWave >= waveKillTarget(world.wave)) {
    const bonus = SCORING.waveBonus * world.wave;
    world.score += bonus;
    world.banner = `WAVE ${world.wave} CLEAR  +${bonus}`;
    world.bannerTimer = 2.2;
    world.events.push('waveClear');
    world.wave += 1;
    world.killsThisWave = 0;
    world.spawnTimer = 1.4;
  }
}

function hurtPlayer(world, w) {
  if (world.player.invuln > 0 || world.over) return;
  world.lives -= 1;
  world.combo = 0;
  world.comboTimer = 0;
  world.shake = 14;
  world.flash = 0.45;
  const names = { drifter: 'a Drifter', dart: 'a Dart', splitter: 'a Splitter', mote: 'a Mote' };
  world.deathReason = `Caught by ${names[w.kind] ?? 'a wraith'}`;
  world.events.push('hurt');
  burst(world.rng, world.particles, world.player.x, world.player.y, COLORS.danger, 26, 320);
  // Shove the player away from the hit so the next second is survivable.
  const d = Math.max(1, distance(world.player.x, world.player.y, w.x, w.y));
  world.player.vx = ((world.player.x - w.x) / d) * 420;
  world.player.vy = ((world.player.y - w.y) / d) * 420;
  world.player.invuln = PLAYER.invulnTime;
  world.player.trail.length = 0;
  if (world.lives <= 0) {
    world.over = true;
    world.best = Math.max(world.best, world.score);
    world.events.push('gameOver');
  }
}

export function startRun(world, seed) {
  const fresh = createWorld(seed);
  // Keep the same object identity so main.js never rebinds.
  for (const key of Object.keys(fresh)) world[key] = fresh[key];
  world.banner = 'WAVE 1 — COLLECT THE SHARDS';
  world.bannerTimer = 2.4;
  for (let i = 0; i < 5; i++) spawnShard(world, false);
}

// One fixed step. `move` is a normalised vector or null; `dash` is true on
// the frame the player asked to dash. Returns the events of this step
// (sounds and banners for main.js to play), then clears them.
export function updateWorld(world, move, dash, dt) {
  world.events.length = 0;
  if (world.over || world.frozen) return world.events;
  world.time += dt;
  if (world.bannerTimer > 0) world.bannerTimer -= dt;
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 30);
  if (world.flash > 0) world.flash = Math.max(0, world.flash - dt * 1.6);
  if (world.comboTimer > 0) {
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) world.combo = 0;
  }

  if (dash) {
    if (startDash(world.player, move)) world.events.push('dash');
  }
  updatePlayer(world.player, move, dash, dt);

  // Spawning: wraiths from the edges, shards drifting in, a nova shard
  // every so often as the risk-reward prize.
  world.spawnTimer -= dt;
  if (world.spawnTimer <= 0) {
    spawnWraith(world);
    world.spawnTimer = spawnInterval(world.wave) * range(world.rng, 0.8, 1.25);
  }
  world.shardTimer -= dt;
  if (world.shardTimer <= 0) {
    spawnShard(world, false);
    world.shardTimer = SHARD.spawnInterval * range(world.rng, 0.7, 1.3);
  }
  world.novaTimer -= dt;
  if (world.novaTimer <= 0) {
    spawnShard(world, true);
    world.events.push('novaSpawn');
    world.novaTimer = range(world.rng, 11, 17);
  }

  for (const w of world.wraiths) updateWraith(w, world.player, dt, world.rng);
  for (let i = world.shards.length - 1; i >= 0; i--) {
    const s = world.shards[i];
    updateShard(s, world.player, dt);
    if (s.age > s.lifetime) world.shards.splice(i, 1);
  }
  updateParticles(world.particles, dt);
  updateFloaters(world.floaters, dt);

  // Collisions. A dashing player shatters what it touches; otherwise a
  // touch costs a life. Shards are collected on contact.
  const p = world.player;
  const dashing = p.dashTime > 0;
  for (let i = world.wraiths.length - 1; i >= 0; i--) {
    const w = world.wraiths[i];
    if (distance(p.x, p.y, w.x, w.y) < p.radius + w.radius) {
      if (dashing) shatterWraith(world, i, true);
      else hurtPlayer(world, w);
      if (world.over) break;
    }
  }
  for (let i = world.shards.length - 1; i >= 0; i--) {
    const s = world.shards[i];
    if (distance(p.x, p.y, s.x, s.y) < p.radius + s.radius + 4) {
      world.shards.splice(i, 1);
      chain(world);
      addScore(world, s.kind === 'nova' ? SCORING.novaShard : SCORING.shard, s.x, s.y);
      burst(world.rng, world.particles, s.x, s.y, s.kind === 'nova' ? COLORS.novaShard : COLORS.shard, s.kind === 'nova' ? 18 : 8, 200);
      world.events.push(s.kind === 'nova' ? 'nova' : 'collect');
    }
  }
  return world.events;
}

// A scripted pilot for staged screenshots and headless tests: chase the
// nearest shard, dash through a wraith when one is close and the dash is
// ready, and back away when one is close and the dash is not.
export function botMove(world) {
  const p = world.player;
  let nearestWraith = null;
  let nearestWraithDist = Infinity;
  for (const w of world.wraiths) {
    const d = distance(p.x, p.y, w.x, w.y);
    if (d < nearestWraithDist) {
      nearestWraithDist = d;
      nearestWraith = w;
    }
  }
  if (nearestWraith && nearestWraithDist < 140) {
    if (p.dashCooldown <= 0) {
      const dx = nearestWraith.x - p.x;
      const dy = nearestWraith.y - p.y;
      const len = Math.max(1, Math.hypot(dx, dy));
      return { move: { x: dx / len, y: dy / len }, dash: true };
    }
    if (nearestWraithDist < 95) {
      // Too close to dash: run away from it.
      const dx = p.x - nearestWraith.x;
      const dy = p.y - nearestWraith.y;
      const len = Math.max(1, Math.hypot(dx, dy));
      return { move: { x: dx / len, y: dy / len }, dash: false };
    }
  }
  let target = null;
  let best = Infinity;
  for (const s of world.shards) {
    const d = distance(p.x, p.y, s.x, s.y);
    if (d < best) {
      best = d;
      target = s;
    }
  }
  if (!target) {
    // No shard on the field: drift back to the middle instead of stopping
    // dead in the crowd.
    const dx = ARENA.width / 2 - p.x;
    const dy = ARENA.height / 2 - p.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    if (len < 40) return { move: null, dash: false };
    return { move: { x: dx / len, y: dy / len }, dash: false };
  }
  const dx = target.x - p.x;
  const dy = target.y - p.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  return { move: { x: dx / len, y: dy / len }, dash: false };
}

export function aliveWraithKinds(world) {
  return [...new Set(world.wraiths.map((w) => w.kind))];
}

export function clampWorld(world) {
  world.player.x = clamp(world.player.x, PLAYER.radius, ARENA.width - PLAYER.radius);
  world.player.y = clamp(world.player.y, PLAYER.radius, ARENA.height - PLAYER.radius);
}
