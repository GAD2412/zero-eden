import test from 'node:test';
import assert from 'node:assert/strict';
import { createState } from '../game/src/core/gameState.js';
import { removeItem, payCost, carry, weightOf, capacityOf, coreOf } from '../game/src/survivor/inventory.js';
import { placeBuilding, buildCost, dismantleBuilding, upgradeBuilding, placementBlocker } from '../game/src/settlement/baseBuilding.js';
import { craft } from '../game/src/survivor/crafting.js';
import { TILE } from '../game/src/core/mathUtils.js';

export function stockedCamp(seed = 7) {
  const state = createState(seed);
  Object.assign(state.player.inventory, { wood: 20, stone: 10 });
  const tx = Math.floor(state.player.x / TILE) - 1, ty = Math.floor(state.player.y / TILE) - 3;
  assert.ok(placeBuilding(state, 'core', tx, ty), placementBlocker(state, 'core', tx, ty));
  return { state, tx, ty };
}

const finiteCounts = (bag) => Object.values(bag).every((n) => Number.isInteger(n) && n > 0);

test('removing zero or an invalid amount never corrupts a count', () => {
  const bag = {};
  assert.equal(removeItem(bag, 'wood', 0), true);
  assert.deepEqual(bag, {});
  assert.equal(removeItem(bag, 'wood', NaN), false);
  assert.equal(removeItem(bag, 'wood', 1), false);
  assert.deepEqual(bag, {});
});

test('a cost paid from settlement stock alone leaves the pack clean', () => {
  const { state } = stockedCamp();
  state.player.inventory = {};
  state.settlement.stock = { wood: 10 };
  assert.equal(payCost(state, { wood: 3 }), true);
  assert.deepEqual(state.player.inventory, {});
  assert.equal(state.settlement.stock.wood, 7);
});

test('crafting charges exactly, and changes nothing when materials are short', () => {
  const state = createState(3);
  state.player.inventory = { wood: 3, stone: 1 };
  assert.equal(craft(state, 'stone_axe'), false);
  assert.deepEqual(state.player.inventory, { wood: 3, stone: 1 });
  state.player.inventory.stone = 2;
  assert.equal(craft(state, 'stone_axe'), true);
  assert.deepEqual(state.player.inventory, { stone_axe: 1 });
});

test('carry stops at the weight limit', () => {
  const state = createState(3);
  state.player.inventory = {};
  assert.equal(carry(state, 'wood', 500), capacityOf(state));
  assert.equal(carry(state, 'wood', 1), 0);
  assert.ok(weightOf(state.player.inventory) <= capacityOf(state));
});

test('building pays its cost, dismantling refunds at most half, upgrades are paid', () => {
  const { state, tx, ty } = stockedCamp();
  state.player.inventory = { wood: 10 };
  const wall = placeBuilding(state, 'wall', tx + 4, ty);
  assert.ok(wall);
  assert.equal(state.player.inventory.wood, 10 - buildCost(state, 'wall').wood);
  assert.equal(placeBuilding(state, 'wall', tx + 4, ty), null, 'occupied tile is refused');
  assert.equal(upgradeBuilding(state, wall), false, 'reinforcing needs tier 2 and materials');
  assert.equal(dismantleBuilding(state, wall), true);
  assert.ok((state.settlement.stock.wood ?? 0) <= 1);
  assert.ok(finiteCounts(state.player.inventory));
  assert.ok(coreOf(state));
});
