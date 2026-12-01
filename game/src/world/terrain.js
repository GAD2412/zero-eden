// Terrain is a pure function of the seed: which biome a tile belongs to and whether it is water.
import { BIOMES } from '../data/biomes.js';
import { MAP_TILES, TILE, clamp } from '../core/mathUtils.js';
import { smoothNoise } from '../core/random.js';

const cache = new Map();

export function terrainFor(seed) {
  let terrain = cache.get(seed);
  if (terrain) return terrain;
  const ids = Object.keys(BIOMES);
  const biome = new Uint8Array(MAP_TILES * MAP_TILES);
  const water = new Uint8Array(MAP_TILES * MAP_TILES);
  for (let ty = 0; ty < MAP_TILES; ty++) {
    for (let tx = 0; tx < MAP_TILES; tx++) {
      const warpX = tx / MAP_TILES + (smoothNoise(tx / 18, ty / 18, seed) - 0.5) * 0.16;
      const warpY = ty / MAP_TILES + (smoothNoise(tx / 18, ty / 18, seed + 7) - 0.5) * 0.16;
      let best = 0, bestDistance = Infinity;
      ids.forEach((id, index) => {
        const [ax, ay] = BIOMES[id].anchor;
        const d = (warpX - ax) ** 2 + (warpY - ay) ** 2;
        if (d < bestDistance) { bestDistance = d; best = index; }
      });
      const i = ty * MAP_TILES + tx;
      biome[i] = best;
      const amount = BIOMES[ids[best]].waterAmount;
      const pool = smoothNoise(tx / 7, ty / 7, seed + 31);
      const river = Math.abs(smoothNoise(tx / 30, ty / 30, seed + 53) - 0.5);
      water[i] = pool > 1 - amount * 0.2 || (river < 0.012 && amount > 0.5) ? 1 : 0;
    }
  }
  terrain = { ids, biome, water };
  cache.set(seed, terrain);
  return terrain;
}

const tileIndex = (x, y) =>
  clamp(Math.floor(y / TILE), 0, MAP_TILES - 1) * MAP_TILES + clamp(Math.floor(x / TILE), 0, MAP_TILES - 1);

export function biomeAt(seed, x, y) {
  const terrain = terrainFor(seed);
  return terrain.ids[terrain.biome[tileIndex(x, y)]];
}

export const isWaterAt = (seed, x, y) => terrainFor(seed).water[tileIndex(x, y)] === 1;
