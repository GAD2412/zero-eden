// Every item in the game. Fields used by code: weight, food, water, heal, contam, cure, damage,
// range, cooldown, ammo, armorBreak, gather, protect, filter, slow, quiet. icon = [shape, colour].

export const RARITY = {
  common: { label: 'Common', color: '#c9c6b8' },
  uncommon: { label: 'Uncommon', color: '#7fd47a' },
  rare: { label: 'Rare', color: '#5fb4ff' },
  epic: { label: 'Epic', color: '#c98bff' },
  legendary: { label: 'Legendary', color: '#ffb03a' },
  unique: { label: 'Unique', color: '#ff5f7e' },
};

const item = (name, kind, rarity, weight, icon, desc, extra = {}) => ({ name, kind, rarity, weight, icon, desc, ...extra });

export const ITEMS = {
  wood: item('Wood', 'resource', 'common', 1, ['log', '#b07a43'], 'Basic building timber.'),
  stone: item('Stone', 'resource', 'common', 1, ['rock', '#a8a7a2'], 'Walls, tools and furnaces.'),
  fiber: item('Fiber', 'resource', 'common', 0.5, ['leaf', '#9cc45a'], 'Rope, cloth and bandages.'),
  scrap: item('Scrap', 'resource', 'common', 1, ['gear', '#9aa4ad'], 'Salvaged metal. Smelt with fuel.'),
  ore: item('Iron Ore', 'resource', 'common', 1.5, ['rock', '#c07a52'], 'Smelt into metal.'),
  fuel: item('Fuel', 'resource', 'common', 1, ['can', '#d65a3a'], 'Burns in furnaces, generators and purifiers.'),
  metal: item('Metal', 'resource', 'uncommon', 1.5, ['bar', '#c9d2da'], 'Smelted bars for advanced work.'),
  cloth: item('Cloth', 'resource', 'common', 0.3, ['roll', '#d8cdb4'], 'Medicine and armour padding.'),
  hide: item('Hide', 'resource', 'common', 0.5, ['hide', '#a8774a'], 'Tanned into light armour.'),
  seeds: item('Seeds', 'resource', 'common', 0.1, ['seeds', '#e0c366'], 'Plant a farm.'),
  herbs: item('Herbs', 'resource', 'common', 0.2, ['leaf', '#5fbf7a'], 'Medicinal plant.'),
  glowcap: item('Glowcap', 'resource', 'uncommon', 0.3, ['mushroom', '#8dffb0'], 'Marsh fungus that binds contaminants.'),
  electronics: item('Electronics', 'resource', 'uncommon', 0.5, ['chip', '#58c9a6'], 'Salvaged circuits.'),
  mutagen: item('Mutagen', 'resource', 'uncommon', 0.3, ['flask', '#b6ff3b'], 'Mutant tissue. Research, lures, evolution.'),
  venom_gland: item('Venom Gland', 'resource', 'rare', 0.3, ['drop', '#7dff4a'], 'From venom weavers.'),
  armor_plate: item('Ironhide Plate', 'resource', 'rare', 3, ['armor', '#8f8578'], 'Chitin harder than steel.'),
  core: item('Mutation Core', 'resource', 'epic', 0.5, ['crystal', '#c98bff'], 'Crystallised mutation from alpha prey.'),
  behemoth_horn: item('Behemoth Horn', 'resource', 'legendary', 4, ['horn', '#ffb03a'], 'From a Siege Behemoth.'),
  colossus_heart: item('Colossus Heart', 'resource', 'legendary', 4, ['crystal', '#6dff9a'], 'From a Plague Colossus.'),
  genesis_core: item('Genesis Core', 'resource', 'unique', 1, ['star', '#ff5f7e'], 'The Titan’s heart. Feeds the Stabilizer.'),

  berries: item('Berries', 'food', 'common', 0.2, ['berries', '#6d7bff'], '+9 food, +3 water.', { food: 9, water: 3 }),
  raw_meat: item('Raw Meat', 'food', 'common', 0.8, ['meat', '#e0606a'], '+12 food, +6 contamination. Cook it.', { food: 12, contam: 6 }),
  cooked_meat: item('Cooked Meat', 'food', 'common', 0.6, ['meat', '#c07a3a'], '+35 food.', { food: 35 }),
  fish: item('Fish', 'food', 'common', 0.6, ['fish', '#8fc7d8'], '+18 food, +3 contamination.', { food: 18, contam: 3 }),
  ration: item('Canned Ration', 'food', 'uncommon', 0.5, ['can', '#c2b46a'], '+45 food.', { food: 45 }),
  stew: item('Field Stew', 'food', 'uncommon', 0.8, ['bowl', '#d8934a'], '+55 food, +25 water, +10 health.', { food: 55, water: 25, heal: 10 }),
  dirty_water: item('Dirty Water', 'drink', 'common', 1, ['drop', '#b08a4a'], '+35 water, +12 contamination.', { water: 35, contam: 12 }),
  clean_water: item('Clean Water', 'drink', 'common', 1, ['drop', '#5ac8ff'], '+40 water.', { water: 40 }),

  bandage: item('Bandage', 'med', 'common', 0.2, ['cross', '#f0e6d0'], '+25 health.', { heal: 25 }),
  medkit: item('Medkit', 'med', 'rare', 1, ['cross', '#ff6b6b'], '+70 health.', { heal: 70 }),
  antirad: item('Decon Tonic', 'med', 'uncommon', 0.3, ['flask', '#5affd8'], '-35 contamination.', { cure: 35 }),

  arrow: item('Arrow', 'ammo', 'common', 0.05, ['arrow', '#d8c59a'], 'For bows and watchtowers.'),
  bullet: item('Bullet', 'ammo', 'uncommon', 0.05, ['bullet', '#e8b84a'], 'For rifles and turrets.'),

  stone_axe: item('Stone Axe', 'weapon', 'common', 2, ['axe', '#b9b4a8'], 'Damage 14. Double wood.', { damage: 14, range: 46, cooldown: 0.55, gather: { tree: 2 } }),
  pickaxe: item('Pickaxe', 'weapon', 'common', 3, ['pick', '#b9b4a8'], 'Damage 11. Double stone, ore, scrap.', { damage: 11, range: 46, cooldown: 0.65, gather: { rock: 2, ore: 2, wreck: 2 } }),
  spear: item('Spear', 'weapon', 'common', 2, ['spear', '#d8c59a'], 'Damage 20, long reach.', { damage: 20, range: 70, cooldown: 0.65 }),
  bow: item('Hunting Bow', 'weapon', 'uncommon', 2, ['bow', '#c8a05a'], 'Damage 22, silent. Uses arrows.', { damage: 22, range: 360, cooldown: 0.8, ammo: 'arrow' }),
  pipe_rifle: item('Pipe Rifle', 'weapon', 'uncommon', 4, ['rifle', '#a8b0b8'], 'Damage 34. Loud. Uses bullets.', { damage: 34, range: 380, cooldown: 0.75, ammo: 'bullet', loud: true }),
  ranger_rifle: item('Ranger Rifle', 'weapon', 'rare', 5, ['rifle', '#5fb4ff'], 'Damage 55, very long range. Loud.', { damage: 55, range: 560, cooldown: 1.1, ammo: 'bullet', loud: true }),
  ironbreaker: item('Ironbreaker', 'weapon', 'epic', 6, ['hammer', '#c98bff'], 'Damage 40, ignores armour, hits all in arc.', { damage: 40, range: 62, cooldown: 0.85, armorBreak: true, cleave: true }),
  venom_bow: item('Venom Bow', 'weapon', 'epic', 3, ['bow', '#7dff4a'], 'Damage 28 + poison. Uses arrows.', { damage: 28, range: 400, cooldown: 0.7, ammo: 'arrow', poison: 12 }),
  titan_relic: item('Titan Relic', 'weapon', 'unique', 3, ['hammer', '#ff5f7e'], 'Damage 90 shockwave, ignores armour.', { damage: 90, range: 120, cooldown: 0.8, armorBreak: true, cleave: true }),

  hide_vest: item('Hide Vest', 'armor', 'common', 4, ['armor', '#a8774a'], '-20% damage taken.', { protect: 0.2 }),
  scrap_plate: item('Scrap Plate', 'armor', 'uncommon', 10, ['armor', '#9aa4ad'], '-40% damage, -10% speed.', { protect: 0.4, slow: 0.1 }),
  purifier_suit: item('Purifier Suit', 'armor', 'rare', 6, ['suit', '#5affd8'], '-15% damage, -70% contamination.', { protect: 0.15, filter: 0.7 }),
  carapace: item('Behemoth Carapace', 'armor', 'legendary', 9, ['armor', '#ffb03a'], '-55% damage, -35% contamination.', { protect: 0.55, filter: 0.35 }),

  silent_boots: item('Silent Boots', 'boots', 'rare', 1, ['boot', '#5fb4ff'], 'Creatures notice you 40% later.', { quiet: 0.4 }),
  scanner: item('Mutation Scanner', 'gadget', 'rare', 1, ['radar', '#5fb4ff'], 'Shows health, weakness and mutation progress.', { scan: true }),
  horde_lure: item('Horde Lure', 'gadget', 'uncommon', 2, ['horn', '#e8885a'], 'Redirect an approaching tide once.', { lure: true }),
  stabilizer: item('Stabilizer', 'gadget', 'unique', 8, ['star', '#7ef3ff'], 'Activate at your core to end the Collapse.'),
};
