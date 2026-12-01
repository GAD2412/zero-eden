// station: null = anywhere, otherwise a building of that type must be within reach.
// research: id from research.js that must be unlocked first.

const recipe = (output, count, cost, station = null, research = null) => ({ id: `${output}${count > 1 ? '_x' + count : ''}`, output, count, cost, station, research });

export const RECIPES = [
  recipe('stone_axe', 1, { wood: 3, stone: 2 }),
  recipe('pickaxe', 1, { wood: 3, stone: 3 }),
  recipe('bandage', 1, { fiber: 3 }),
  recipe('spear', 1, { wood: 5, stone: 2 }),
  recipe('cooked_meat', 1, { raw_meat: 1, wood: 1 }, 'campfire'),
  recipe('clean_water', 1, { dirty_water: 1, wood: 1 }, 'campfire'),
  recipe('stew', 1, { raw_meat: 1, berries: 3, clean_water: 1 }, 'campfire'),
  recipe('bow', 1, { wood: 6, fiber: 6 }, 'workbench'),
  recipe('arrow', 10, { wood: 2, stone: 1 }, 'workbench'),
  recipe('hide_vest', 1, { hide: 5, fiber: 4 }, 'workbench'),
  recipe('cloth', 2, { fiber: 4 }, 'workbench'),
  recipe('antirad', 1, { herbs: 3, glowcap: 1 }, 'workbench'),
  recipe('horde_lure', 1, { mutagen: 3, raw_meat: 3, fuel: 2 }, 'workbench'),
  recipe('metal', 1, { scrap: 3, fuel: 1 }, 'furnace'),
  recipe('metal', 2, { ore: 3, fuel: 1 }, 'furnace'),
  recipe('fuel', 2, { wood: 5 }, 'furnace'),
  recipe('scrap_plate', 1, { metal: 6, cloth: 3 }, 'workshop'),
  recipe('pipe_rifle', 1, { metal: 5, scrap: 6, wood: 3 }, 'workshop'),
  recipe('medkit', 1, { cloth: 3, herbs: 5, clean_water: 1 }, 'workshop'),
  recipe('silent_boots', 1, { hide: 6, cloth: 4 }, 'workshop', 'fieldcraft'),
  recipe('scanner', 1, { electronics: 4, metal: 2, mutagen: 2 }, 'workshop'),
  recipe('ironbreaker', 1, { metal: 10, armor_plate: 2, wood: 4 }, 'workshop', 'armory'),
  recipe('ranger_rifle', 1, { metal: 9, electronics: 3, wood: 4 }, 'workshop', 'armory'),
  recipe('bullet', 10, { metal: 1, fuel: 1 }, 'ammo_station'),
  recipe('venom_bow', 1, { venom_gland: 3, wood: 8, core: 1 }, 'evo_lab'),
  recipe('purifier_suit', 1, { cloth: 8, electronics: 3, core: 1 }, 'evo_lab'),
  recipe('carapace', 1, { behemoth_horn: 1, armor_plate: 3, metal: 8 }, 'evo_lab'),
  recipe('antirad_x3', 1, { mutagen: 2, herbs: 3, clean_water: 1 }, 'evo_lab'),
  recipe('stabilizer', 1, { genesis_core: 1, core: 3, metal: 15, electronics: 8 }, 'evo_lab'),
];

// The lab recipe that makes three tonics at once reuses the antirad item.
const batch = RECIPES.find((r) => r.id === 'antirad_x3');
batch.output = 'antirad';
batch.count = 3;
