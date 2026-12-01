// Seeded random numbers whose whole state lives in the game state, so saves replay identically.

export function nextRandom(state) {
  state.rng = (state.rng + 0x6d2b79f5) >>> 0;
  let t = state.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const randomRange = (state, min, max) => min + nextRandom(state) * (max - min);
export const randomInt = (state, min, max) => Math.floor(randomRange(state, min, max + 1));
export const pickOne = (state, list) => list[Math.floor(nextRandom(state) * list.length)];
export const chance = (state, probability) => nextRandom(state) < probability;

/** Position-only hash in [0,1): terrain detail that never needs to be stored. */
export function hashNoise(x, y, seed = 0) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function smoothNoise(x, y, seed) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = x - x0, fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hashNoise(x0, y0, seed), b = hashNoise(x0 + 1, y0, seed);
  const c = hashNoise(x0, y0 + 1, seed), d = hashNoise(x0 + 1, y0 + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
