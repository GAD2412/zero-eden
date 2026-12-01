// Creatures are persistent entities. Each region keeps a small population whose species
// depends on how contaminated it currently is.
import { BIOMES } from '../data/biomes.js';
import { CREATURES } from '../data/creatures.js';
import { REGION_SIZE, regionCenter, distance, regionIndexAt, clamp, WORLD_SIZE } from '../core/mathUtils.js';
import { randomRange, nextRandom } from '../core/random.js';
import { newId } from '../core/events.js';
import { regionBiome, weightedPick } from '../world/worldGeneration.js';

const REGION_CAP = { greenwood: 1.6, desert: 1, city: 1.8, marsh: 1.8, ridge: 1.2, deadzone: 2 };

export function createCreature(state, type, x, y, extra = {}) {
  const spec = CREATURES[type];
  const creature = {
    id: newId(state), type,
    x: clamp(x, 20, WORLD_SIZE - 20), y: clamp(y, 20, WORLD_SIZE - 20),
    homeX: x, homeY: y, hp: spec.hp, maxHp: spec.hp,
    mutation: 0, facing: 0, cooldown: 0, aggro: 0, poison: 0, poisonLeft: 0, flash: 0, power: 1,
    ...extra,
  };
  state.creatures.push(creature);
  return creature;
}

export const hotThreshold = 40;

export function populateRegion(state, region, initial = false) {
  const biomeId = regionBiome(state, region);
  const biome = BIOMES[biomeId];
  const center = regionCenter(region);
  const count = state.creatures.reduce((n, c) => n + (!c.tideId && regionIndexAt(c.homeX, c.homeY) === region ? 1 : 0), 0);
  const cap = REGION_CAP[biomeId];
  const wanted = Math.floor(cap) + (nextRandom(state) < cap % 1 ? 1 : 0);
  if (count >= wanted) return;
  const spawns = initial ? wanted - count : 1;
  for (let i = 0; i < spawns; i++) {
    const x = center.x + randomRange(state, -0.45, 0.45) * REGION_SIZE;
    const y = center.y + randomRange(state, -0.45, 0.45) * REGION_SIZE;
    // Nothing appears next to the player, on the start clearing or inside a settlement.
    if (distance({ x, y }, state.player) < (initial ? 480 : 720)) continue;
    if (state.buildings.some((b) => distance({ x, y }, b) < 260)) continue;
    const table = state.regions.level[region] >= hotThreshold ? biome.hotSpawns : biome.spawns;
    createCreature(state, weightedPick(state, table), x, y);
  }
}

export function repopulate(state) {
  const regions = state.regions.level.length;
  // A few regions per world tick keeps wildlife recovering without ever flooding the map.
  for (let i = 0; i < 4; i++) populateRegion(state, Math.floor(nextRandom(state) * regions));
}
