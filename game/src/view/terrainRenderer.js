// Ground, drawn once per 512 px chunk and cached; contamination haze is drawn live.
import { BIOMES } from '../data/biomes.js';
import { TILE, REGION_SIZE, REGIONS, MAP_TILES, regionCenter } from '../core/mathUtils.js';
import { hashNoise, smoothNoise } from '../core/random.js';
import { terrainFor } from '../world/terrain.js';
import { oval, stroke, poly, glow } from './drawingKit.js';

const CHUNK_TILES = 16;
const CHUNK = CHUNK_TILES * TILE;
const cache = new Map();

const DETAILS = {
  greenwood(g, x, y, r) {
    for (let i = -1; i <= 1; i++) stroke(g, '#6f9a4a', 1.6, [[x + i * 3, y + 4], [x + i * 6, y - 5]]);
    if (r < 0.2) oval(g, x + 8, y + 2, 2.2, 2.2, '#f4e27a', 0);
  },
  desert(g, x, y, r) {
    stroke(g, '#6f5a3c', 1.4, [[x - 10, y], [x - 2, y + 3], [x + 5, y - 2], [x + 12, y + 1]]);
    if (r < 0.3) oval(g, x, y + 8, 5, 3, '#b59e72', 0);
  },
  city(g, x, y, r) {
    g.fillStyle = r < 0.5 ? '#4a4d50' : '#66696b';
    g.fillRect(x - 12, y - 9, 22, 16);
    if (r < 0.25) stroke(g, '#c9b04a', 2.5, [[x - 8, y], [x + 8, y]]);
    if (r > 0.8) stroke(g, '#a0603a', 2, [[x - 6, y - 12], [x + 4, y + 6]]);
  },
  marsh(g, x, y, r) {
    oval(g, x, y, 9, 5, 'rgba(110,140,40,0.55)', 0);
    if (r < 0.4) oval(g, x + 3, y - 1, 2.5, 2.5, '#a8c84a', 0);
    stroke(g, '#2f3a24', 1.6, [[x - 8, y + 5], [x - 9, y - 7]]);
  },
  ridge(g, x, y, r) {
    poly(g, [[x - 8, y + 4], [x - 2, y - 5], [x + 7, y + 3]], r < 0.5 ? '#6f675f' : '#4a443f', 0);
  },
  deadzone(g, x, y, r) {
    stroke(g, 'rgba(190,90,255,0.45)', 2, [[x - 12, y - 4], [x - 2, y + 2], [x + 3, y - 6], [x + 13, y + 3]]);
    if (r < 0.18) glow(g, x, y, 15, '#d06bff', 0.7);
  },
};

function paintChunk(seed, cx, cy) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = CHUNK;
  const g = canvas.getContext('2d');
  const terrain = terrainFor(seed);
  const waterAt = (tx, ty) => tx >= 0 && ty >= 0 && tx < MAP_TILES && ty < MAP_TILES && terrain.water[ty * MAP_TILES + tx];
  const details = [];
  for (let j = 0; j < CHUNK_TILES; j++) {
    for (let i = 0; i < CHUNK_TILES; i++) {
      const tx = cx * CHUNK_TILES + i, ty = cy * CHUNK_TILES + j;
      if (tx >= MAP_TILES || ty >= MAP_TILES) continue;
      const id = terrain.ids[terrain.biome[ty * MAP_TILES + tx]];
      const biome = BIOMES[id];
      const x = i * TILE, y = j * TILE;
      const water = waterAt(tx, ty);
      g.fillStyle = water ? biome.water : biome.ground;
      g.fillRect(x, y, TILE, TILE);
      const shade = smoothNoise(tx / 3.5, ty / 3.5, seed + 99);
      g.globalAlpha = Math.abs(shade - 0.5) * 0.55;
      g.fillStyle = water ? '#fff' : shade > 0.5 ? biome.accent : '#000';
      g.fillRect(x, y, TILE, TILE);
      g.globalAlpha = 1;
      if (water) {
        g.fillStyle = 'rgba(220,240,255,0.28)';
        if (hashNoise(tx, ty, 5) < 0.35) g.fillRect(x + 6, y + 14, 14, 2);
        g.fillStyle = 'rgba(0,0,0,0.25)';
        if (!waterAt(tx, ty - 1)) g.fillRect(x, y, TILE, 5);
      } else {
        const r = hashNoise(tx, ty, 11);
        if (r < 0.17) details.push([id, x + 6 + hashNoise(tx, ty, 12) * 20, y + 6 + hashNoise(tx, ty, 13) * 20, hashNoise(tx, ty, 14)]);
      }
    }
  }
  for (const [id, x, y, r] of details) DETAILS[id](g, x, y, r);
  return canvas;
}

export function drawTerrain(g, seed, view) {
  const x0 = Math.max(0, Math.floor(view.left / CHUNK)), x1 = Math.floor(view.right / CHUNK);
  const y0 = Math.max(0, Math.floor(view.top / CHUNK)), y1 = Math.floor(view.bottom / CHUNK);
  for (let cy = y0; cy <= y1; cy++) {
    for (let cx = x0; cx <= x1; cx++) {
      if (cx * CHUNK >= MAP_TILES * TILE || cy * CHUNK >= MAP_TILES * TILE) continue;
      const key = `${seed}:${cx}:${cy}`;
      let chunk = cache.get(key);
      if (!chunk) {
        chunk = paintChunk(seed, cx, cy);
        cache.set(key, chunk);
        if (cache.size > 80) cache.delete(cache.keys().next().value);
      }
      g.drawImage(chunk, cx * CHUNK, cy * CHUNK);
    }
  }
}

/** Green haze for moderate contamination, violet for severe: you can see where not to drink. */
export function drawContamination(g, state, view, time) {
  for (let i = 0; i < REGIONS * REGIONS; i++) {
    const level = state.regions.level[i];
    if (level < 28) continue;
    const c = regionCenter(i);
    if (c.x < view.left - REGION_SIZE || c.x > view.right + REGION_SIZE || c.y < view.top - REGION_SIZE || c.y > view.bottom + REGION_SIZE) continue;
    const color = level > 68 ? '#a63cff' : '#9dd11e';
    glow(g, c.x, c.y, REGION_SIZE * 0.85, color, Math.min(0.34, (level - 22) / 200));
    for (let k = 0; k < level / 18; k++) {
      const x = c.x + (hashNoise(i, k, 3) - 0.5) * REGION_SIZE;
      const drift = (time * (6 + hashNoise(i, k, 4) * 10) + hashNoise(i, k, 5) * 200) % 80;
      const y = c.y + (hashNoise(i, k, 6) - 0.5) * REGION_SIZE - drift;
      g.globalAlpha = 0.7 * (1 - drift / 80);
      g.fillStyle = level > 68 ? '#e0a0ff' : '#d6ff6a';
      g.fillRect(x, y, 3, 3);
      g.globalAlpha = 1;
    }
  }
}
