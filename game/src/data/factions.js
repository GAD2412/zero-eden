// Rival settlements. home is a fraction of the map. rates are per faction turn per settler.
// sells: what trade offers draw from their stock; wants: what they pay with extra goodwill.

export const FACTIONS = {
  vanguard: {
    name: 'Iron Vanguard', color: '#6d9bd1', home: [0.7, 0.28], pop: 14, level: 3, defense: 90, military: 9, tech: 3,
    stock: { food: 120, water: 110, materials: 120 }, rates: { food: 1.15, water: 1.15, materials: 1.3 }, aggression: 0.35, relation: 0,
    motto: 'Order behind iron.', sells: { bullet: 10, metal: 3, scrap_plate: 1 }, wants: 'food',
  },
  covenant: {
    name: 'Green Covenant', color: '#69c26d', home: [0.66, 0.78], pop: 13, level: 2, defense: 50, military: 4, tech: 2,
    stock: { food: 160, water: 150, materials: 60 }, rates: { food: 1.9, water: 1.7, materials: 0.6 }, aggression: 0.05, relation: 20,
    motto: 'The soil remembers.', sells: { clean_water: 6, cooked_meat: 4, seeds: 8, antirad: 2 }, wants: 'materials',
  },
  raiders: {
    name: 'Ash Raiders', color: '#e0653a', home: [0.84, 0.66], pop: 12, level: 2, defense: 45, military: 8, tech: 1,
    stock: { food: 130, water: 110, materials: 90 }, rates: { food: 1.12, water: 1.12, materials: 1.1 }, aggression: 0.75, relation: -35,
    motto: 'Everything is salvage.', sells: { fuel: 6, scrap: 10, horde_lure: 1 }, wants: 'water',
  },
  nova: {
    name: 'Nova Collective', color: '#b48cff', home: [0.28, 0.34], pop: 11, level: 3, defense: 65, military: 5, tech: 6,
    stock: { food: 110, water: 110, materials: 100 }, rates: { food: 1.25, water: 1.25, materials: 0.9 }, aggression: 0.15, relation: 0,
    motto: 'Mutation is data.', sells: { electronics: 3, antirad: 3, core: 1, scanner: 1 }, wants: 'materials',
  },
  wanderers: {
    name: 'Free Wanderers', color: '#e8c65a', home: [0.28, 0.68], pop: 9, level: 1, defense: 25, military: 4, tech: 2,
    stock: { food: 90, water: 90, materials: 70 }, rates: { food: 1.25, water: 1.25, materials: 1.2 }, aggression: 0.1, relation: 10,
    motto: 'Keep moving, keep trading.', sells: { ration: 4, cloth: 6, medkit: 1, bow: 1 }, wants: 'food',
  },
};

export const RELATION_LEVELS = [
  [60, 'Allied'], [20, 'Friendly'], [-20, 'Neutral'], [-60, 'Hostile'], [-101, 'At War'],
];

export const relationLabel = (value) => RELATION_LEVELS.find(([floor]) => value >= floor)[1];
