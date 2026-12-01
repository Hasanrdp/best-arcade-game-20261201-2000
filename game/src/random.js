// random.js — a small seeded generator (mulberry32) plus the helpers the
// world uses. The whole game runs off one seeded stream, so a screenshot
// staged with ?seed=7 always stages the same field.
export function makeRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function range(rng, min, max) {
  return min + rng() * (max - min);
}

export function pickWeighted(rng, table) {
  let total = 0;
  for (const entry of table) total += entry.weight;
  let roll = rng() * total;
  for (const entry of table) {
    roll -= entry.weight;
    if (roll <= 0) return entry.kind;
  }
  return table[table.length - 1].kind;
}

export function pickEdgePoint(rng, width, height, margin) {
  // A point just outside one of the four edges, for spawning wraiths.
  const side = Math.floor(rng() * 4);
  if (side === 0) return { x: range(rng, 0, width), y: -margin };
  if (side === 1) return { x: width + margin, y: range(rng, 0, height) };
  if (side === 2) return { x: range(rng, 0, width), y: height + margin };
  return { x: -margin, y: range(rng, 0, height) };
}

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function distance(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}
