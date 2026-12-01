// Ranks drive health pools, tide strength and rewards. behaviors are composed in
// creatureBehaviors.js. evolves: the creature turns into that species once it has absorbed
// `evolveAt` mutation from the contamination it lives in.

export const RANKS = {
  E: { label: 'Normal', color: '#d8d3c0', strength: 1, points: 2 },
  D: { label: 'Mutated', color: '#a6e22e', strength: 2, points: 5 },
  C: { label: 'Dangerous', color: '#ffd23f', strength: 4, points: 14 },
  B: { label: 'Alpha', color: '#ff8c1a', strength: 10, points: 40 },
  A: { label: 'Disaster', color: '#ff3b3b', strength: 30, points: 150 },
  S: { label: 'Cataclysm', color: '#e05bff', strength: 100, points: 1000 },
};

const creature = (name, rank, stats, behaviors, drops, info, extra = {}) => ({ name, rank, ...stats, behaviors, drops, ...info, ...extra });
const stats = (hp, speed, damage, size, sight = 190) => ({ hp, speed, damage, size, sight });

export const CREATURES = {
  rabbit: creature('Rabbit', 'E', stats(14, 118, 0, 9, 140), ['flee'], { raw_meat: [1, 1] },
    { habitat: 'Greenwood, Ash Desert', weakness: 'Anything. Quiet approach or a bow.', note: 'Bolts when it sees you.' }),
  deer: creature('Deer', 'E', stats(48, 112, 0, 15, 220), ['flee'], { raw_meat: [2, 3], hide: [1, 2] },
    { habitat: 'Greenwood', weakness: 'Ranged weapons before it spots you.', note: 'Cautious: long sight.' }),
  boar: creature('Wild Boar', 'E', stats(70, 82, 12, 15, 120), ['defend'], { raw_meat: [2, 3], hide: [1, 1] },
    { habitat: 'Greenwood', weakness: 'Spear reach.', note: 'Peaceful until hurt.' }, { evolves: 'irradiated_boar', evolveAt: 60 }),
  wolf: creature('Grey Wolf', 'E', stats(45, 100, 9, 13, 170), ['hunt', 'pack', 'timid'], { raw_meat: [1, 2], hide: [1, 1] },
    { habitat: 'Greenwood, Iron Ridge', weakness: 'Flees when badly hurt.', note: 'Hunts in pairs, bolder at night.' }, { evolves: 'radwolf', evolveAt: 55 }),
  radwolf: creature('Radwolf', 'D', stats(70, 128, 13, 15, 230), ['hunt', 'pack'], { mutagen: [1, 1], raw_meat: [0, 1] },
    { habitat: 'Contaminated forest and city', weakness: 'Walls; spear.', note: 'Fast pack predator. Contaminating bite.' }, { evolves: 'bonefang', evolveAt: 90, taint: 5 }),
  rat: creature('Scavenger Rat', 'D', stats(24, 104, 5, 9, 150), ['hunt', 'swarm'], { fiber: [0, 2], scrap: [0, 1] },
    { habitat: 'Ruined City', weakness: 'Cleaving weapons.', note: 'Comes in groups.' }, { taint: 3 }),
  hollow: creature('Hollow Walker', 'D', stats(90, 58, 14, 14, 200), ['hunt', 'relentless'], { cloth: [1, 2], electronics: [0, 1], mutagen: [0, 1] },
    { habitat: 'Ruined City, Dead Zone', weakness: 'Slow: keep moving.', note: 'Never gives up a chase.' }, { taint: 4 }),
  spore_crawler: creature('Spore Crawler', 'D', stats(60, 66, 6, 13, 160), ['hunt', 'cloud'], { glowcap: [1, 2], mutagen: [0, 1] },
    { habitat: 'Toxic Marsh', weakness: 'Bow: stay out of its cloud.', note: 'Contaminating spore cloud.' }),
  irradiated_boar: creature('Irradiated Boar', 'D', stats(130, 94, 18, 18, 170), ['hunt', 'charge'], { raw_meat: [2, 3], mutagen: [1, 2] },
    { habitat: 'Contaminated farmland', weakness: 'Sidestep the charge.', note: 'Charges.' }, { evolves: 'ironhide', evolveAt: 95, taint: 4 }),
  spiderling: creature('Web Spiderling', 'D', stats(34, 96, 7, 10, 150), ['hunt'], { fiber: [2, 3] },
    { habitat: 'Marsh, Dead Zone', weakness: 'Fragile.', note: 'Young weaver.' }, { evolves: 'weaver', evolveAt: 55, taint: 3 }),
  ironhide: creature('Ironhide', 'C', stats(240, 62, 24, 22, 180), ['hunt', 'wreck'], { armor_plate: [1, 2], mutagen: [2, 3], core: [0, 1] },
    { habitat: 'Iron Ridge, Ash Desert', weakness: 'Ironbreaker. Armour halves other hits.', note: 'Armoured wall breaker.' }, { armor: 0.5, siege: 2, evolves: 'behemoth', evolveAt: 220 }),
  weaver: creature('Venom Weaver', 'C', stats(110, 74, 15, 17, 280), ['ranged', 'hunt'], { venom_gland: [1, 1], mutagen: [1, 2] },
    { habitat: 'Toxic Marsh', weakness: 'Close in fast.', note: 'Spits venom from range.' }, { evolves: 'broodmother', evolveAt: 150, taint: 8 }),
  bonefang: creature('Bonefang', 'C', stats(180, 122, 22, 19, 260), ['hunt', 'pack'], { mutagen: [2, 3], hide: [1, 2], core: [0, 1] },
    { habitat: 'Hot forest, desert, Dead Zone', weakness: 'Turrets and spike traps.', note: 'Heavy predator.' }, { evolves: 'alpha_bonefang', evolveAt: 150, taint: 6 }),
  burrower: creature('Burrower', 'C', stats(130, 90, 20, 16, 240), ['burrow', 'hunt'], { armor_plate: [0, 1], mutagen: [1, 2], ore: [1, 3] },
    { habitat: 'Ash Desert', weakness: 'Hit it when it surfaces.', note: 'Tunnels under walls.' }),
  alpha_bonefang: creature('Alpha Bonefang', 'B', stats(520, 118, 32, 27, 320), ['hunt', 'leader'], { core: [1, 2], mutagen: [4, 6], hide: [3, 4] },
    { habitat: 'Wherever Bonefangs fed too long', weakness: 'Kill it and the pack or tide breaks.', note: 'Leads and strengthens a pack.' }, { siege: 1.4, taint: 8 }),
  broodmother: creature('Broodmother', 'B', stats(620, 52, 24, 30, 300), ['ranged', 'brood', 'leader'], { core: [1, 2], venom_gland: [2, 3], mutagen: [4, 6] },
    { habitat: 'Deep marsh', weakness: 'Burst it before the brood piles up.', note: 'Spawns spiderlings.' }, { taint: 8 }),
  behemoth: creature('Siege Behemoth', 'A', stats(1500, 46, 48, 42, 320), ['hunt', 'wreck', 'leader'], { behemoth_horn: [1, 1], core: [2, 3], armor_plate: [3, 4] },
    { habitat: 'Beast tides', weakness: 'Armour: Ironbreaker, turrets, allies.', note: 'Flattens walls.' }, { armor: 0.35, siege: 4 }),
  colossus: creature('Plague Colossus', 'A', stats(1300, 42, 34, 40, 320), ['hunt', 'plague', 'leader'], { colossus_heart: [1, 1], core: [2, 3], mutagen: [8, 10] },
    { habitat: 'Beast tides, Dead Zone', weakness: 'Stay out of its miasma; ranged fire.', note: 'Contaminates the land it walks.' }, { siege: 2 }),
  titan: creature('Genesis Titan', 'S', stats(3600, 52, 55, 68, 600), ['hunt', 'titan'], { genesis_core: [1, 1], core: [5, 5] },
    { habitat: 'Dead Zone', weakness: 'Phases at 66% and 33%. Bring suit, tonics and your best weapon.', note: 'Source of the Collapse.' }, { armor: 0.25, siege: 5, taint: 6 }),
};
