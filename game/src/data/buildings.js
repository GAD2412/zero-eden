// size is in tiles. solid buildings block movement. station names match recipes.js.
// power: positive generates, negative consumes. work: what settlementProduction/defenses run.

const building = (name, size, hp, cost, desc, extra = {}) => ({ name, size, hp, cost, desc, ...extra });

export const BUILDINGS = {
  core: building('Settlement Core', 2, 1100,{ wood: 8, stone: 6 }, 'Heart of your settlement: respawn, shared stock, build radius.', { solid: true }),
  campfire: building('Campfire', 1, 80, { wood: 4, stone: 2 }, 'Cook food, boil water, warm light.', { station: 'campfire', light: 150 }),
  bedroll: building('Bedroll', 1, 60, { wood: 3, fiber: 6 }, 'Respawn point. +1 settler room. Heal faster beside it.'),
  storage: building('Storehouse', 2, 200, { wood: 12 }, '+150 stock room for every item.', { solid: true }),
  collector: building('Rain Collector', 1, 80, { wood: 6, fiber: 4 }, 'Water into stock; dirty on contaminated land.', { work: 'collect' }),
  purifier: building('Water Purifier', 1, 120, { wood: 6, stone: 6, scrap: 4 }, 'Dirty water to clean water. Burns wood.', { work: 'purify' }),
  farm: building('Farm Plot', 2, 80, { wood: 6, seeds: 4 }, 'Grows food. Drinks clean water from stock.', { work: 'farm' }),
  pen: building('Animal Pen', 2, 150, { wood: 14, fiber: 6 }, 'Berries become meat and hide.', { work: 'pen', minTier: 3 }),
  workbench: building('Workbench', 1, 150, { wood: 8, stone: 4 }, 'Craft bows, arrows, cloth, tonics.', { station: 'workbench' }),
  furnace: building('Furnace', 1, 200, { stone: 12, wood: 4 }, 'Smelt metal and refine fuel.', { station: 'furnace', light: 90 }),
  workshop: building('Workshop', 2, 220, { wood: 10, metal: 4, stone: 6 }, 'Armour, rifles, medkits, gadgets.', { station: 'workshop', solid: true, minTier: 2 }),
  ammo_station: building('Ammo Station', 1, 150, { metal: 3, wood: 6 }, 'Press bullets.', { station: 'ammo_station', minTier: 2 }),
  generator: building('Generator', 1, 160, { metal: 5, scrap: 8, electronics: 2 }, '+6 power while fuelled. Loud: draws beasts.', { power: 6, work: 'generate', noise: 3, minTier: 2 }),
  research: building('Research Station', 2, 160, { wood: 10, metal: 3, electronics: 2 }, 'Research points; settlers speed it up.', { work: 'study', solid: true, minTier: 3 }),
  wall: building('Wooden Wall', 1, 240,{ wood: 3 }, 'Blocks creatures.', { solid: true, wall: true, upgrade: 'stone_wall' }),
  stone_wall: building('Reinforced Wall', 1, 640,{ stone: 5, metal: 1 }, 'Nearly 3x tougher, resists 30% damage.', { solid: true, wall: true, resist: 0.3, minTier: 2 }),
  gate: building('Gate', 1, 300, { wood: 8, metal: 1 }, 'You pass; creatures must break it.', { solid: true, wall: true, gate: true }),
  trap: building('Spike Trap', 1, 100, { wood: 3, stone: 2, scrap: 1 }, '30 damage to creatures crossing; wears out.', { work: 'trap' }),
  tower: building('Watchtower', 2, 260, { wood: 16, stone: 6 }, 'A settler shoots from it. Uses arrows from stock.', { work: 'tower', solid: true, range: 300 }),
  turret: building('Auto Turret', 1, 220, { metal: 8, electronics: 3 }, 'Fast fire. 2 power and bullets from stock.', { work: 'turret', solid: true, power: -2, range: 340, minTier: 3 }),
  decon: building('Decontaminator', 2, 240, { metal: 10, electronics: 4, mutagen: 4 }, 'Cleans nearby land. 2 power. Fewer mutants, fewer rare finds.', { work: 'decon', solid: true, power: -2, minTier: 3 }),
  radio: building('Radio Relay', 1, 140, { metal: 3, electronics: 3 }, 'Recruits survivors; trade and call allies from home.', { work: 'radio', minTier: 2 }),
  evo_lab: building('Evolution Lab', 2, 280, { metal: 14, electronics: 6, core: 1 }, 'Core-forged gear and the Stabilizer.', { station: 'evo_lab', solid: true, minTier: 4 }),
};

export const TIERS = [
  null,
  { name: 'Camp', needs: [] },
  { name: 'Outpost', needs: [['wall', 6, 'walls'], ['workbench', 1, 'workbench'], ['collector', 1, 'rain collector']] },
  { name: 'Settlement', needs: [['farm', 1, 'farm'], ['furnace', 1, 'furnace'], ['population', 3, 'settlers'], ['structures', 14, 'structures']] },
  { name: 'Fortress', needs: [['stone_wall', 8, 'reinforced walls'], ['tower', 2, 'watchtowers'], ['research', 1, 'research station'], ['population', 6, 'settlers']] },
  { name: 'Citadel', needs: [['turret', 2, 'turrets'], ['decon', 1, 'decontaminator'], ['evo_lab', 1, 'evolution lab'], ['population', 9, 'settlers']] },
];
