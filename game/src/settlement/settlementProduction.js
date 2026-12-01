// The settlement economy: production, consumption, power, recruitment and tier.
import { BUILDINGS, TIERS } from '../data/buildings.js';
import { ITEMS } from '../data/items.js';
import { announce, playSound } from '../core/events.js';
import { contaminationAt, purifyAround, DIRTY_WATER_LEVEL } from '../world/contamination.js';
import { modifier } from '../survivor/research.js';
import { addItem, removeItem, coreOf, countItem } from '../survivor/inventory.js';

const TICK = 5;
const FOOD_ORDER = ['berries', 'raw_meat', 'fish', 'cooked_meat', 'ration', 'stew'];

const ownBuildings = (state) => state.buildings.filter((b) => b.owner === 'player');

export const populationCap = (state) =>
  2 + ownBuildings(state).reduce((sum, b) => sum + (b.type === 'bedroll' ? (b.level > 1 ? 2 : 1) : 0), 0);

/** Capacity applies per item, so one surplus never blocks everything else. */
export const storageCapacity = (state) =>
  200 + ownBuildings(state).reduce((sum, b) => sum + (b.type === 'storage' ? (b.level > 1 ? 250 : 150) : 0), 0);

export const stockRoom = (state, id) => Math.max(0, storageCapacity(state) - countItem(state.settlement.stock, id));

export function tierProgress(state, tier) {
  const mine = ownBuildings(state);
  return TIERS[tier].needs.map(([key, wanted, label]) => {
    let have;
    if (key === 'population') have = state.settlement.population;
    else if (key === 'structures') have = mine.length;
    else if (key === 'wall') have = mine.filter((b) => BUILDINGS[b.type].wall).length;
    else have = mine.filter((b) => b.type === key).length;
    return { label, have, wanted, done: have >= wanted };
  });
}

export function updateTier(state) {
  let tier = coreOf(state) ? 1 : 0;
  while (tier >= 1 && tier < 5 && tierProgress(state, tier + 1).every((n) => n.done)) tier++;
  if (tier === state.settlement.tier) return;
  const rose = tier > state.settlement.tier;
  state.settlement.tier = tier;
  state.stats.highestTier = Math.max(state.stats.highestTier, tier);
  if (rose && tier > 1) {
    announce(state, `Your settlement is now a ${TIERS[tier].name.toUpperCase()} (tier ${tier})`, 'good');
    playSound(state, 'tier');
  }
}

const eatOne = (stock) => {
  const food = FOOD_ORDER.find((id) => countItem(stock, id) > 0);
  return food ? removeItem(stock, food, 1) : false;
};
const drinkOne = (stock) => removeItem(stock, 'clean_water', 1) || removeItem(stock, 'dirty_water', 1);

/** Add to stock up to capacity; returns how much fitted. */
function store(state, id, count) {
  const fits = Math.max(0, Math.min(count, stockRoom(state, id)));
  addItem(state.settlement.stock, id, fits);
  return fits;
}

/** Fractional production accumulates until a whole unit is ready. */
function accumulate(b, amount) {
  b.progress = (b.progress ?? 0) + amount;
  const whole = Math.floor(b.progress + 1e-9);
  b.progress -= whole;
  return whole;
}

export function updateSettlement(state) {
  const s = state.settlement;
  const core = coreOf(state);
  s.activity = Math.max(0, s.activity * 0.97 - 0.02);
  if (!core) { s.rates = { water: 0, food: 0, research: 0 }; s.power = { supply: 0, demand: 0 }; return; }
  state.lastCore = { x: core.x, y: core.y };

  const stock = s.stock;
  const mine = ownBuildings(state);
  const boost = 1 + modifier(state, 'production');
  const labour = 1 + Math.min(1, s.population * 0.1);
  const rates = { water: 0, food: 0, research: 0 };
  const perMinute = (key, amount) => { rates[key] += (amount * 60) / TICK; };

  let supply = 0;
  let noise = 0;
  for (const b of mine.filter((m) => m.type === 'generator')) {
    b.fuelLeft = (b.fuelLeft ?? 0) - TICK;
    if (b.fuelLeft <= 0 && removeItem(stock, 'fuel', 1)) b.fuelLeft = 60;
    if (b.fuelLeft > 0) {
      supply += BUILDINGS.generator.power * (b.level > 1 ? 1.5 : 1) + modifier(state, 'power');
      noise += BUILDINGS.generator.noise;
    }
  }
  let demand = 0;
  let available = supply;

  for (const b of mine) {
    const spec = BUILDINGS[b.type];
    const scale = (b.level > 1 ? 1.5 : 1) * boost;
    if (spec.power < 0) {
      demand -= spec.power;
      b.powered = available >= -spec.power;
      if (b.powered) available += spec.power;
    }
    if (spec.work === 'collect') {
      const weather = state.weather.type === 'rain' ? 2 : state.weather.type === 'drought' ? 0.4 : 1;
      const amount = (TICK / 8) * weather * scale;
      const id = contaminationAt(state, b.x, b.y) > DIRTY_WATER_LEVEL ? 'dirty_water' : 'clean_water';
      perMinute('water', amount);
      store(state, id, accumulate(b, amount));
    } else if (spec.work === 'purify') {
      b.burn = (b.burn ?? 0);
      let amount = accumulate(b, (TICK / 6) * scale);
      while (amount-- > 0 && countItem(stock, 'dirty_water') > 0) {
        if (b.burn <= 0 && removeItem(stock, 'wood', 1)) b.burn = 5;
        if (b.burn <= 0) break;
        b.burn--;
        removeItem(stock, 'dirty_water', 1);
        store(state, 'clean_water', 1);
      }
    } else if (spec.work === 'farm') {
      // A farm drinks one clean water for every harvest of four food.
      const amount = (TICK / 24) * scale * labour;
      b.watered = countItem(stock, 'clean_water') > 0;
      if (b.watered) {
        perMinute('food', amount * 4);
        let harvests = accumulate(b, amount);
        while (harvests-- > 0 && removeItem(stock, 'clean_water', 1)) store(state, 'berries', 4);
      }
    } else if (spec.work === 'pen') {
      let cycles = accumulate(b, (TICK / 40) * scale);
      while (cycles-- > 0 && removeItem(stock, 'berries', 2)) {
        store(state, 'raw_meat', 2);
        store(state, 'hide', 1);
      }
    } else if (spec.work === 'study') {
      const amount = (TICK / 8) * scale * labour;
      perMinute('research', amount);
      state.research.points += amount;
    } else if (spec.work === 'decon' && b.powered) {
      purifyAround(state, b.x, b.y, 1.4 * (b.level > 1 ? 1.5 : 1), 520);
    } else if (spec.work === 'radio') {
      b.recruit = (b.recruit ?? 0) + TICK;
      if (b.recruit >= 45 && s.population < populationCap(state) && eatOne(stock)) {
        b.recruit = 0;
        s.population++;
        announce(state, `A survivor answered the radio. Population ${s.population}.`, 'good');
      }
    }
  }

  // Settlers eat and drink; two missed meals running costs a life.
  s.ration = (s.ration ?? 0) + s.population * (TICK / 45);
  while (s.ration >= 1) {
    s.ration -= 1;
    const fed = eatOne(stock);
    const watered = drinkOne(stock);
    s.shortage = fed && watered ? 0 : (s.shortage ?? 0) + 1;
    // Your first companion forages for themselves and never leaves over hunger.
    if (s.shortage >= 3 && s.population > 1) {
      s.shortage = 0;
      s.population--;
      announce(state, `A settler left: not enough ${fed ? 'water' : 'food'}. Population ${s.population}.`, 'danger');
    }
  }
  perMinute('food', -s.population * (TICK / 45));
  perMinute('water', -s.population * (TICK / 45));

  // Word spreads even without a radio: bedrolls and food attract an occasional settler.
  s.drift = (s.drift ?? 0) + TICK;
  if (s.drift >= 90) {
    s.drift = 0;
    if (s.population < populationCap(state) && FOOD_ORDER.reduce((n, id) => n + countItem(stock, id), 0) >= 6) {
      s.population++;
      announce(state, `A wanderer joined your settlement. Population ${s.population}.`, 'good');
    }
  }

  s.rates = rates;
  s.power = { supply, demand };
  s.noise = noise + s.activity * 0.2;
  updateTier(state);
}

/** Total food units in stock, for UI and rankings. */
export const foodInStock = (state) => FOOD_ORDER.reduce((n, id) => n + countItem(state.settlement.stock, id), 0);
export const waterInStock = (state) => countItem(state.settlement.stock, 'clean_water') + countItem(state.settlement.stock, 'dirty_water');
export const materialsInStock = (state) =>
  Object.entries(state.settlement.stock).reduce((n, [id, c]) => n + (ITEMS[id].kind === 'resource' ? c : 0), 0);
