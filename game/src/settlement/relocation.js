// Losing or leaving a settlement: structures and stock go, progression stays possible.
import { ITEMS } from '../data/items.js';
import { announce } from '../core/events.js';
import { storageCapacity, stockCount } from './settlementProduction.js';
import { coreOf, carry, addItem, removeItem, insideSettlement } from '../survivor/inventory.js';

/** The core was destroyed. Structures are ruined, the stock is lost to looters. */
export function settlementLost(state, source) {
  const s = state.settlement;
  const loot = {};
  for (const [id, n] of Object.entries(s.stock)) {
    const left = Math.floor(n * 0.2);
    if (left > 0) addItem(loot, id, left);
  }
  const remains = state.buildings.find((b) => b.owner === 'player') ?? state.lastCore;
  if (remains && Object.keys(loot).length) state.caches.push({ x: remains.x, y: remains.y, items: loot, label: 'Ruins of your settlement' });
  state.buildings = state.buildings.filter((b) => b.owner !== 'player');
  state.buildingVersion++;
  state.people = state.people.filter((p) => p.faction !== 'player');
  s.stock = {};
  s.population = 0;
  s.tier = 0;
  state.stats.settlementsLost++;
  announce(state, `YOUR SETTLEMENT HAS FALLEN (${source}). Rebuild a core anywhere free.`, 'danger');
}

/** Voluntary evacuation: take what you can carry, take down the rest, move on. */
export function abandonSettlement(state) {
  const core = coreOf(state);
  if (!core || !insideSettlement(state)) return false;
  const taken = evacuateStock(state);
  const left = Object.values(state.settlement.stock).reduce((a, b) => a + b, 0);
  if (left > 0) state.caches.push({ x: core.x, y: core.y, items: { ...state.settlement.stock }, label: 'Left behind' });
  state.buildings = state.buildings.filter((b) => b.owner !== 'player');
  state.buildingVersion++;
  state.people = state.people.filter((p) => p.faction !== 'player');
  state.settlement.stock = {};
  state.settlement.population = 0;
  state.settlement.tier = 0;
  announce(state, `Settlement abandoned. Carried off ${taken} items; ${left} left in a cache.`, 'info');
  return true;
}

const VALUE_ORDER = ['unique', 'legendary', 'epic', 'rare', 'uncommon', 'common'];

/** Move stock into the pack, most valuable first, until it is full. */
export function evacuateStock(state) {
  if (!insideSettlement(state)) return 0;
  const ids = Object.keys(state.settlement.stock).sort((a, b) => VALUE_ORDER.indexOf(ITEMS[a].rarity) - VALUE_ORDER.indexOf(ITEMS[b].rarity));
  let total = 0;
  for (const id of ids) {
    const taken = carry(state, id, state.settlement.stock[id]);
    removeItem(state.settlement.stock, id, taken);
    total += taken;
  }
  return total;
}

/** Take up to `count` of one item from stock into the pack, e.g. ammunition for an expedition. */
export function withdraw(state, id, count) {
  if (!insideSettlement(state)) return 0;
  const taken = carry(state, id, Math.min(count, state.settlement.stock[id] ?? 0));
  removeItem(state.settlement.stock, id, taken);
  return taken;
}

/** Deposit materials, food and ammunition from the pack into the shared stock. */
export function depositAll(state) {
  if (!insideSettlement(state)) return 0;
  let total = 0;
  const keep = { clean_water: 2, cooked_meat: 3, ration: 2, bandage: 4, medkit: 2, antirad: 3, arrow: 30, bullet: 40 };
  for (const [id, n] of Object.entries(state.player.inventory)) {
    if (!['resource', 'food', 'drink', 'med', 'ammo'].includes(ITEMS[id].kind) || ITEMS[id].rarity === 'unique') continue;
    const room = storageCapacity(state) - stockCount(state);
    const moved = Math.max(0, Math.min(room, n - (keep[id] ?? 0)));
    if (moved && removeItem(state.player.inventory, id, moved)) {
      addItem(state.settlement.stock, id, moved);
      total += moved;
    }
  }
  return total;
}
