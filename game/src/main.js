// main.js — Nova Harvest's entry point: the animation loop, the state
// machine (title / playing / paused / over), the sound triggers, and the
// ?shot= staging hook that sets up deterministic states for screenshots.
// The game is a single 1280x720 canvas, scaled by CSS to fit the window.
import { ARENA } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { drawGameOver, drawPaused, drawTitle, drawWorld, makeStars } from './render.js';
import { botMove, createWorld, startRun, updateWorld } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = ARENA.width;
canvas.height = ARENA.height;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') ?? 7) || 7;

const input = createInput(canvas);
const audio = createAudio();
const stars = makeStars(seed, 130);
const world = createWorld(seed);

let state = 'title'; // title | playing | paused | over
let lastTime = performance.now();
let elapsed = 0;

// Title-screen drift: a few shards and wraiths wander behind the panel so
// the title shot shows the game alive, not an empty field.
function seedAttract() {
  const rng = world.rng;
  for (let i = 0; i < 6; i++) {
    world.shards.push({
      kind: 'shard', x: 80 + rng() * 1120, y: 90 + rng() * 540,
      vx: 0, vy: 0, radius: 9, age: 0, lifetime: 9999, bob: rng() * 6,
    });
  }
  world.shards.push({
    kind: 'nova', x: 980, y: 180, vx: 0, vy: 0, radius: 15, age: 0, lifetime: 9999, bob: 1,
  });
  const spots = [[180, 520], [1120, 420], [640, 120]];
  for (const [x, y] of spots) {
    world.wraiths.push({
      kind: 'drifter', x, y, vx: 0, vy: 0, radius: 17, speed: 30,
      wobble: rng() * 6, lunge: 0, lungeCooldown: 2, telegraph: 0, flash: 0,
    });
  }
}

function playSound(event) {
  if (event === 'collect') audio.collect(world.combo);
  else if (event === 'nova') audio.nova();
  else if (event === 'shatter') audio.shatter();
  else if (event === 'dash') audio.dash();
  else if (event === 'hurt') audio.hurt();
  else if (event === 'waveClear') audio.waveClear();
  else if (event === 'gameOver') audio.gameOver();
}

function beginRun() {
  startRun(world, seed);
  state = 'playing';
  audio.unlock();
}

function frame(now) {
  const dt = Math.min((now - lastTime) / 1000, 1 / 30);
  lastTime = now;
  elapsed += dt;

  if (input.consume('muteQueued')) audio.toggleMute();

  if (state === 'title') {
    // The attract field drifts gently behind the title panel.
    for (const s of world.shards) {
      s.bob += dt * 3;
      s.y += Math.sin(s.bob) * 0.12;
    }
    for (const w of world.wraiths) {
      w.wobble += dt * 1.2;
      w.x += Math.cos(w.wobble) * 12 * dt;
      w.y += Math.sin(w.wobble * 0.7) * 10 * dt;
    }
    if (input.consume('startQueued')) beginRun();
    drawWorld(ctx, world, stars, elapsed);
    drawTitle(ctx, elapsed);
  } else if (state === 'playing') {
    if (input.consume('pausedQueued')) {
      state = 'paused';
    } else {
      const move = input.moveVector(world.player.x, world.player.y);
      const dash = input.consume('dashQueued');
      const events = updateWorld(world, move, dash, dt);
      for (const event of events) playSound(event);
      if (world.over) state = 'over';
      drawWorld(ctx, world, stars, elapsed);
    }
  } else if (state === 'paused') {
    if (input.consume('pausedQueued') || input.consume('startQueued')) state = 'playing';
    drawWorld(ctx, world, stars, elapsed);
    drawPaused(ctx);
  } else {
    // over
    if (input.consume('restartQueued') || input.consume('startQueued')) beginRun();
    drawWorld(ctx, world, stars, elapsed);
    drawGameOver(ctx, world);
  }

  requestAnimationFrame(frame);
}

// ---- deterministic staging for screenshots (?shot=start|play|combo|end) ----
// Each staged state is built from the seeded world only, then frozen, so a
// screenshot taken of it is the same render every time.
function stageShot() {
  if (!shot) return false;
  if (shot === 'start') {
    seedAttract();
    state = 'title';
  } else if (shot === 'play') {
    beginRun();
    // Play until wave 2 so the shot shows the escalation (darts join the
    // drifters) and a field that has had time to fill up.
    for (let i = 0; i < 3600 && world.wave < 2; i++) {
      const { move, dash } = botMove(world);
      updateWorld(world, move, dash, 1 / 60);
      if (world.over) break;
    }
    if (world.over || world.wave < 2) {
      // The bot died before wave 2: try once more from a fresh run.
      beginRun();
      for (let i = 0; i < 3600 && world.wave < 2; i++) {
        const { move, dash } = botMove(world);
        updateWorld(world, move, dash, 1 / 60);
        if (world.over) break;
      }
    }
    world.frozen = true;
    state = 'playing';
  } else if (shot === 'combo') {
    beginRun();
    // Freeze on the exact frame a dash shatters a wraith: the burst is
    // fresh, the +points popup is up, and the comet is mid-dash.
    let frozen = false;
    for (let i = 0; i < 1800 && !frozen; i++) {
      const killsBefore = world.killsThisWave;
      const { move, dash } = botMove(world);
      updateWorld(world, move, dash, 1 / 60);
      if (world.killsThisWave > killsBefore && world.player.dashTime > 0) {
        // Let the burst spread for four frames so it reads, then freeze.
        for (let j = 0; j < 4; j++) updateWorld(world, move, false, 1 / 60);
        frozen = true;
      }
      if (world.over) break;
    }
    if (!frozen) {
      // Fallback: hand-place the moment and let the dash really land —
      // run the ticks so the shatter happens in the world, not in paint.
      beginRun();
      world.player.x = 560;
      world.player.y = 360;
      world.player.vx = 980;
      world.player.vy = 0;
      world.player.angle = 0;
      world.player.dashTime = 0.12;
      world.player.dashCooldown = 0.7;
      world.wraiths.push({
        kind: 'drifter', x: 660, y: 360, vx: 0, vy: 0, radius: 17, speed: 60,
        wobble: 0, lunge: 0, lungeCooldown: 2, telegraph: 0, flash: 0,
      });
      world.wraiths.push({
        kind: 'dart', x: 760, y: 300, vx: 0, vy: 0, radius: 14, speed: 90,
        wobble: 0, lunge: 0, lungeCooldown: 2, telegraph: 0, flash: 0,
      });
      world.shards.push(
        { kind: 'shard', x: 420, y: 220, vx: 0, vy: 0, radius: 9, age: 0, lifetime: 14, bob: 1 },
        { kind: 'shard', x: 900, y: 480, vx: 0, vy: 0, radius: 9, age: 0, lifetime: 14, bob: 2 },
        { kind: 'nova', x: 980, y: 180, vx: 0, vy: 0, radius: 15, age: 0, lifetime: 14, bob: 0.5 },
      );
      world.combo = 5;
      world.score = 1240;
      for (let i = 0; i < 8; i++) updateWorld(world, { x: 1, y: 0 }, false, 1 / 60);
    }
    world.shake = 0;
    world.flash = 0;
    world.frozen = true;
    state = 'playing';
  } else if (shot === 'end') {
    beginRun();
    // Play a while first so the field behind the panel is a real late
    // game, then set the final numbers on top of it.
    for (let i = 0; i < 1800; i++) {
      const { move, dash } = botMove(world);
      updateWorld(world, move, dash, 1 / 60);
      if (world.over) break;
    }
    world.score = 2840;
    world.wave = 5;
    world.lives = 0;
    world.over = true;
    world.best = 2840;
    world.deathReason = 'Caught by a Dart';
    world.banner = null;
    world.bannerTimer = 0;
    world.shake = 0;
    world.flash = 0;
    state = 'over';
  } else {
    return false;
  }
  // One frame through the normal renderer, then signal readiness.
  drawWorld(ctx, world, stars, elapsed);
  if (state === 'title') drawTitle(ctx, elapsed);
  if (state === 'over') drawGameOver(ctx, world);
  window.__shotReady = true;
  return true;
}

// Exposed for the headless play-test and for anyone poking at the game.
window.__game = { world, get state() { return state; }, beginRun, audio };
window.__shotReady = false;

if (stageShot()) {
  // A staged shot keeps rendering the frozen frame (the loop still runs so
  // the canvas paints), but the world never advances past the staged state.
  requestAnimationFrame(frame);
} else {
  if (shot === null) seedAttract();
  requestAnimationFrame(frame);
}
