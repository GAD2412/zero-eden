import { RECIPES } from '../data/recipes.js';
import { BUILDINGS } from '../data/buildings.js';
import { ITEMS } from '../data/items.js';
import { RESEARCH } from '../data/research.js';
import { distance, TILE } from '../core/mathUtils.js';
import { announce, playSound } from '../core/events.js';
import { addItem, canPay, payCost, carry } from './inventory.js';

const STATION_REACH = TILE * 5;

export const stationNear = (state, station) =>
  state.buildings.some((b) => b.owner === 'player' && BUILDINGS[b.type].station === station && distance(b, state.player) <= STATION_REACH);

export function craftBlocker(state, recipe) {
  if (recipe.research && !state.research.done.includes(recipe.research)) return `Research ${RESEARCH[recipe.research].name}`;
  if (recipe.station && !stationNear(state, recipe.station)) return `Stand near a ${BUILDINGS[Object.keys(BUILDINGS).find((k) => BUILDINGS[k].station === recipe.station)].name}`;
  if (ITEMS[recipe.output].rarity === 'unique' && (state.player.inventory[recipe.output] ?? 0) > 0) return 'Only one can exist';
  if (!canPay(state, recipe.cost)) return 'Missing materials';
  return null;
}

export function craft(state, recipeId) {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe || craftBlocker(state, recipe) || !payCost(state, recipe.cost)) return false;
  const taken = carry(state, recipe.output, recipe.count);
  // Anything the pack cannot hold stays at your feet instead of vanishing.
  if (taken < recipe.count) {
    const cache = { x: state.player.x, y: state.player.y + 20, items: {}, label: 'Overflow' };
    addItem(cache.items, recipe.output, recipe.count - taken);
    state.caches.push(cache);
  }
  state.stats.crafted += recipe.count;
  announce(state, `Crafted ${recipe.count} ${ITEMS[recipe.output].name}`);
  playSound(state, 'craft');
  autoEquip(state, recipe.output);
  return true;
}

/** First weapon, armour, boots or gadget of a slot goes straight on. */
export function autoEquip(state, id) {
  const item = ITEMS[id];
  const equipment = state.player.equipment;
  if (item.kind === 'weapon' && (!equipment.weapon || item.damage > ITEMS[equipment.weapon].damage) && !item.ammo) equipment.weapon = id;
  if (item.kind === 'armor' && (!equipment.armor || (item.protect ?? 0) > (ITEMS[equipment.armor].protect ?? 0))) equipment.armor = id;
  if (item.kind === 'boots') equipment.boots = id;
  if (id === 'scanner') equipment.gadget = id;
}
