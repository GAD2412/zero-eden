// Builds the persistent world: resource nodes, wildlife, rival settlements, the Titan's lair.
import { BIOMES, NODES } from '../data/biomes.js';
import { FACTIONS } from '../data/factions.js';
import { MAP_TILES, TILE, WORLD_SIZE, REGIONS, regionCenter, distance } from '../core/mathUtils.js';
import { nextRandom, randomRange } from '../core/random.js';
import { newId } from '../core/events.js';
import { biomeAt, isWaterAt } from './terrain.js';
import { createCreature, populateRegion } from '../creatures/spawning.js';
import { layoutFactionSettlement } from '../factions/factionSettlements.js';

export const weightedPick = (state, weights) => {
  const entries = Object.entries(weights);
  let roll = nextRandom(state) * entries.reduce((sum, [, w]) => sum + w, 0);
  for (const [key, weight] of entries) if ((roll -= weight) <= 0) return key;
  return entries[entries.length - 1][0];
};

export function createNode(state, type, x, y) {
  const node = { id: newId(state), type, x, y, hits: NODES[type].hits, regrowAt: 0 };
  state.nodes.push(node);
  return node;
}

export function generateWorld(state) {
  const start = { x: WORLD_SIZE * 0.5, y: WORLD_SIZE * 0.76 };
  state.startPoint = start;
  state.player.x = start.x;
  state.player.y = start.y;
  state.lair = { x: WORLD_SIZE * 0.42, y: WORLD_SIZE * 0.09 };

  const homes = Object.values(FACTIONS).map((f) => ({ x: f.home[0] * WORLD_SIZE, y: f.home[1] * WORLD_SIZE }));
  const reserved = (x, y) =>
    distance({ x, y }, start) < 150 || distance({ x, y }, state.lair) < 260 || homes.some((h) => distance({ x, y }, h) < 300);

  for (let ty = 1; ty < MAP_TILES - 1; ty++) {
    for (let tx = 1; tx < MAP_TILES - 1; tx++) {
      const x = (tx + 0.5) * TILE, y = (ty + 0.5) * TILE;
      const biome = BIOMES[biomeAt(state.seed, x, y)];
      if (nextRandom(state) > biome.density || reserved(x, y)) continue;
      let type = weightedPick(state, Object.fromEntries(biome.nodes));
      if (isWaterAt(state.seed, x, y)) type = 'pond';
      createNode(state, type, x + randomRange(state, -7, 7), y + randomRange(state, -7, 7));
    }
  }
  guaranteeStartResources(state, start);
  guaranteeBiomeResources(state);

  for (const [id, faction] of Object.entries(state.factions)) layoutFactionSettlement(state, id, faction);
  for (let region = 0; region < REGIONS * REGIONS; region++) populateRegion(state, region, true);

  const titan = createCreature(state, 'titan', state.lair.x, state.lair.y);
  titan.dormant = true;
  state.titanId = titan.id;
}

// Every seed offers the first tools, food, water and a little scrap next to the start.
function guaranteeStartResources(state, start) {
  const kit = ['tree', 'tree', 'tree', 'tree', 'rock', 'rock', 'rock', 'bush', 'bush', 'fibergrass', 'fibergrass', 'pond', 'wreck', 'herb'];
  kit.forEach((type, i) => {
    const angle = (i / kit.length) * Math.PI * 2;
    const radius = 175 + (i % 3) * 45;
    createNode(state, type, start.x + Math.cos(angle) * radius, start.y + Math.sin(angle) * radius);
  });
}

// Progression needs each of these somewhere reachable, whatever the seed rolled.
function guaranteeBiomeResources(state) {
  const required = { desert: ['wreck', 'fueldrum', 'ore'], city: ['crate', 'ruin'], marsh: ['glowcap', 'herb'], ridge: ['ore', 'rock'], deadzone: ['crystal'] };
  for (const [biomeId, types] of Object.entries(required)) {
    const [ax, ay] = BIOMES[biomeId].anchor;
    for (const type of types) {
      for (let i = 0; i < 6; i++) {
        const x = ax * WORLD_SIZE + randomRange(state, -320, 320);
        const y = ay * WORLD_SIZE + randomRange(state, -260, 260);
        createNode(state, type, x, y);
      }
    }
  }
}

export function regionBiome(state, region) {
  const center = regionCenter(region);
  return biomeAt(state.seed, center.x, center.y);
}
