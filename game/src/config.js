// config.js — every tuning number for Nova Harvest lives here, so a balance
// change is one edit and the rest of the game never has to guess a value.
export const ARENA = { width: 1280, height: 720 };

export const PLAYER = {
  radius: 14,
  speed: 350,
  accel: 2600,
  friction: 6.5,
  dashSpeed: 980,
  dashTime: 0.16,
  dashCooldown: 0.85,
  invulnTime: 2.0,
  magnetRadius: 110,
  trailLength: 22,
};

export const LIVES_START = 3;

// A wave ends once this many wraiths have been shattered; the target grows
// so later waves last longer and throw more at the player.
export function waveKillTarget(wave) {
  return 7 + wave * 3;
}

// Wraiths arrive faster and move faster as the waves climb.
export function spawnInterval(wave) {
  return Math.max(0.55, 1.7 - wave * 0.13);
}
export function wraithSpeed(wave, kind) {
  const base = { drifter: 62, dart: 95, splitter: 52, mote: 150 }[kind] ?? 60;
  return base + wave * 7;
}

// Which wraith kinds a wave may spawn, with weights. Darts appear from
// wave 2, splitters from wave 3; motes only ever come from a split.
export function spawnTable(wave) {
  const table = [{ kind: 'drifter', weight: 10 }];
  if (wave >= 2) table.push({ kind: 'dart', weight: 4 + wave });
  if (wave >= 3) table.push({ kind: 'splitter', weight: 3 + wave });
  return table;
}

export const SCORING = {
  shard: 10,
  novaShard: 50,
  wraith: 25,
  splitterBonus: 15,
  waveBonus: 100,
  // Combo: every 4th chained pickup or shatter raises the multiplier by 1.
  comboStep: 4,
  comboMax: 5,
  comboWindow: 2.5,
};

export const SHARD = {
  radius: 9,
  novaRadius: 15,
  drift: 26,
  // A shard that sits uncollected too long fades out so the field stays fresh.
  lifetime: 14,
  spawnInterval: 0.9,
  maxOnField: 14,
};

export const COLORS = {
  backgroundTop: '#0b0620',
  backgroundBottom: '#160a33',
  nebulaA: '#3b1d6e',
  nebulaB: '#0e3a5c',
  grid: 'rgba(120, 90, 255, 0.07)',
  player: '#7df9ff',
  playerCore: '#ffffff',
  playerTrail: 'rgba(125, 249, 255, 0.35)',
  shard: '#ffd94a',
  shardCore: '#fff3b0',
  novaShard: '#ff7ad9',
  wraithDrifter: '#ff4d6d',
  wraithDart: '#ff9f1c',
  wraithSplitter: '#b388ff',
  wraithMote: '#e0aaff',
  hudText: '#f4f1ff',
  hudDim: '#9d8fd0',
  danger: '#ff4d6d',
  good: '#7dff9e',
};
