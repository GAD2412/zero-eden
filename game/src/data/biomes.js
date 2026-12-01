// anchor: biome centre as a fraction of the map. nodes: [resource node type, weight].
// spawns: creature weights in clean land; hotSpawns: once the region's contamination passes 40.

export const BIOMES = {
  greenwood: {
    name: 'Greenwood', anchor: [0.5, 0.78], ground: '#3f5a34', accent: '#557a41', water: '#2e5f73', baseContamination: 6, waterAmount: 0.7,
    nodes: [['tree', 9], ['bush', 4], ['rock', 2], ['fibergrass', 3], ['pond', 1], ['herb', 1]], density: 0.062,
    spawns: { rabbit: 5, deer: 4, boar: 3, wolf: 2 }, hotSpawns: { radwolf: 3, irradiated_boar: 2, wolf: 1 },
    trait: 'Safe start. Wood, berries, game.',
  },
  desert: {
    name: 'Ash Desert', anchor: [0.84, 0.56], ground: '#8a7350', accent: '#a08a60', water: '#5d7a6a', baseContamination: 24, waterAmount: 0.06,
    nodes: [['wreck', 6], ['rock', 3], ['ore', 2], ['deadtree', 2], ['pond', 0.25], ['fueldrum', 2]], density: 0.04,
    spawns: { rabbit: 2, rat: 1, wolf: 1 }, hotSpawns: { burrower: 2, ironhide: 1, bonefang: 1, radwolf: 1 },
    trait: 'Scrap and fuel. Water is scarce (thirst x1.5). Sandstorms.', thirst: 1.5,
  },
  city: {
    name: 'Ruined City', anchor: [0.16, 0.55], ground: '#575a5c', accent: '#6d7072', water: '#3d5a62', baseContamination: 32, waterAmount: 0.15,
    nodes: [['ruin', 6], ['wreck', 3], ['crate', 2], ['rubble', 3], ['pond', 0.4]], density: 0.055,
    spawns: { rat: 5, hollow: 3 }, hotSpawns: { hollow: 4, rat: 3, radwolf: 2 },
    trait: 'Weapons, medicine, electronics. Walkers and rats.',
  },
  marsh: {
    name: 'Toxic Marsh', anchor: [0.17, 0.85], ground: '#46503a', accent: '#5a6b3f', water: '#4d6b2e', baseContamination: 56, waterAmount: 1,
    nodes: [['glowcap', 3], ['herb', 4], ['pond', 4], ['deadtree', 3], ['fibergrass', 3]], density: 0.052,
    spawns: { spore_crawler: 3, spiderling: 3 }, hotSpawns: { spore_crawler: 2, spiderling: 3, weaver: 2 },
    trait: 'Medicinal plants and mutagen. Poisoned water.',
  },
  ridge: {
    name: 'Iron Ridge', anchor: [0.8, 0.2], ground: '#5d5650', accent: '#756d64', water: '#2f566b', baseContamination: 18, waterAmount: 0.2,
    nodes: [['ore', 5], ['rock', 6], ['wreck', 2], ['tree', 2], ['fueldrum', 1], ['pond', 0.4]], density: 0.055,
    spawns: { wolf: 3, boar: 1 }, hotSpawns: { ironhide: 2, bonefang: 1, radwolf: 2 },
    trait: 'Stone, iron, fuel. Armoured beasts.',
  },
  deadzone: {
    name: 'Dead Zone', anchor: [0.42, 0.12], ground: '#33293d', accent: '#46344f', water: '#5a2f6b', baseContamination: 86, waterAmount: 0.3,
    nodes: [['crystal', 4], ['ruin', 3], ['deadtree', 3], ['glowcap', 2], ['pond', 1]], density: 0.045,
    spawns: { hollow: 2, bonefang: 2, spiderling: 1, radwolf: 2 }, hotSpawns: { bonefang: 3, hollow: 2, weaver: 2, alpha_bonefang: 0.4 },
    trait: 'Mutation Cores and the Genesis Titan. Lethal without protection.',
  },
};

// loot: item -> [min, max, chance]. tool: node class a gathering tool multiplies.
export const NODES = {
  tree: { name: 'Tree', hits: 5, tool: 'tree', loot: { wood: [2, 2, 1], fiber: [1, 1, 0.3], seeds: [1, 1, 0.12] } },
  deadtree: { name: 'Dead Tree', hits: 3, tool: 'tree', loot: { wood: [1, 2, 1] } },
  bush: { name: 'Berry Bush', hits: 2, loot: { berries: [2, 3, 1], seeds: [1, 2, 0.6], fiber: [1, 1, 0.5] } },
  fibergrass: { name: 'Tall Grass', hits: 1, loot: { fiber: [2, 3, 1], seeds: [1, 1, 0.3] } },
  herb: { name: 'Herb Patch', hits: 1, loot: { herbs: [1, 3, 1] } },
  glowcap: { name: 'Glowcap Cluster', hits: 2, loot: { glowcap: [1, 2, 1], herbs: [1, 1, 0.4] } },
  rock: { name: 'Boulder', hits: 5, tool: 'rock', loot: { stone: [2, 2, 1], ore: [1, 1, 0.12] } },
  rubble: { name: 'Rubble', hits: 3, tool: 'rock', loot: { stone: [1, 2, 1], scrap: [1, 1, 0.5] } },
  ore: { name: 'Iron Seam', hits: 5, tool: 'ore', loot: { ore: [2, 2, 1], stone: [1, 1, 0.5], fuel: [1, 1, 0.2] } },
  wreck: { name: 'Rusted Wreck', hits: 4, tool: 'wreck', loot: { scrap: [2, 3, 1], fuel: [1, 2, 0.4], electronics: [1, 1, 0.14] } },
  fueldrum: { name: 'Fuel Drum', hits: 2, loot: { fuel: [2, 4, 1] } },
  ruin: { name: 'Ruined Building', hits: 5, loot: { scrap: [1, 2, 0.8], cloth: [1, 2, 0.6], ration: [1, 1, 0.2], bullet: [3, 8, 0.2], electronics: [1, 2, 0.3], bandage: [1, 1, 0.2] } },
  crate: { name: 'Military Cache', hits: 3, regrow: 600, loot: { bullet: [8, 16, 1], medkit: [1, 1, 0.45], ration: [1, 2, 0.8], electronics: [1, 3, 0.7], pipe_rifle: [1, 1, 0.25] } },
  crystal: { name: 'Mutation Bloom', hits: 6, regrow: 480, loot: { mutagen: [2, 4, 1], core: [1, 1, 0.22], electronics: [1, 1, 0.2] } },
  pond: { name: 'Water', hits: 1, regrow: 4, water: true, loot: {} },
};
