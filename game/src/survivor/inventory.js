// Carried items are a count per item id. The settlement stock is the second source and can be
// spent from only while the player stands inside the settlement.
import { ITEMS } from '../data/items.js';
import { RESEARCH } from '../data/research.js';
import { distance } from '../core/mathUtils.js';

export const BUILD_RADIUS = 380;
const BASE_CAPACITY = 90;

export const capacityOf = (state) =>
  BASE_CAPACITY + state.research.done.reduce((sum, id) => sum + (RESEARCH[id].effect.capacity ?? 0), 0);

export const weightOf = (inventory) =>
  Object.entries(inventory).reduce((sum, [id, n]) => sum + ITEMS[id].weight * n, 0);

export const countItem = (inventory, id) => inventory[id] ?? 0;

export function addItem(inventory, id, count) {
  if (count <= 0) return;
  inventory[id] = (inventory[id] ?? 0) + count;
}

/** Removes exactly `count`, or nothing when there is not enough. */
export function removeItem(inventory, id, count) {
  if (count === 0) return true;
  if (!(count > 0) || (inventory[id] ?? 0) < count) return false;
  inventory[id] -= count;
  if (inventory[id] === 0) delete inventory[id];
  return true;
}

/** Add to the player's pack up to its weight limit. Returns how many were taken. */
export function carry(state, id, count) {
  const room = capacityOf(state) - weightOf(state.player.inventory);
  const taken = Math.max(0, Math.min(count, Math.floor((room + 1e-9) / ITEMS[id].weight)));
  addItem(state.player.inventory, id, taken);
  if (taken > 0) noteAcquired(state, id);
  return taken;
}

export function noteAcquired(state, id) {
  const rarity = ITEMS[id].rarity;
  if ((rarity === 'rare' || rarity === 'epic' || rarity === 'legendary' || rarity === 'unique') && !state.stats.rareFound.includes(id)) {
    state.stats.rareFound.push(id);
  }
}

export function insideSettlement(state) {
  const core = coreOf(state);
  return !!core && distance(core, state.player) <= BUILD_RADIUS;
}

export const coreOf = (state) => state.buildings.find((b) => b.owner === 'player' && b.type === 'core') ?? null;

export const countAvailable = (state, id) =>
  countItem(state.player.inventory, id) + (insideSettlement(state) ? countItem(state.settlement.stock, id) : 0);

export const canPay = (state, cost) => Object.entries(cost).every(([id, n]) => countAvailable(state, id) >= n);

/** Pay a cost from the pack first, then the stock. All or nothing. */
export function payCost(state, cost) {
  if (!canPay(state, cost)) return false;
  for (const [id, n] of Object.entries(cost)) {
    const fromPack = Math.min(n, countItem(state.player.inventory, id));
    removeItem(state.player.inventory, id, fromPack);
    if (n > fromPack) removeItem(state.settlement.stock, id, n - fromPack);
  }
  return true;
}

export const describeCost = (cost) =>
  Object.entries(cost).map(([id, n]) => `${n} ${ITEMS[id].name}`).join(', ');
