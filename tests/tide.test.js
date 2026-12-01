import test from 'node:test';
import assert from 'node:assert/strict';
import { createState } from '../game/src/core/gameState.js';
import { formTide, useLure, lureBlocker, tideStrength } from '../game/src/tide/beastTide.js';
import { chooseTarget, scoreSettlement, settlements } from '../game/src/tide/tideTargeting.js';
import { distance, regionIndexAt } from '../game/src/core/mathUtils.js';
import { fortifiedState, run } from './fixtures.js';

const HORDE = ['radwolf', 'radwolf', 'radwolf', 'ironhide', 'ironhide', 'bonefang', 'weaver', 'behemoth'];
const coreOfPlayer = (state) => state.buildings.find((b) => b.owner === 'player' && b.type === 'core');

test('a tide starts in its origin, walks to its target and reports a shrinking ETA', () => {
  const state = createState(7);
  const covenant = state.factions.covenant;
  const tide = formTide(state, regionIndexAt(covenant.x - 1500, covenant.y), { units: HORDE, leader: 'behemoth', targetId: 'covenant' });
  const start = { x: tide.x, y: tide.y };
  const before = distance(tide, covenant);
  state.player.invulnerable = 1e9;
  run(state, 10);
  assert.ok(distance(tide, start) > 50, 'it moved');
  assert.ok(distance(tide, covenant) < before, 'toward its target');
  assert.equal(tide.rank, 'A');
});

test('targeting is deterministic and weighs distance, population and noise', () => {
  const a = createState(5), b = createState(5);
  const from = { x: 2500, y: 600 };
  assert.equal(chooseTarget(a, from).id, chooseTarget(b, from).id);
  const base = { ...settlements(a)[0] };
  const near = scoreSettlement(a, from, base).score;
  assert.ok(scoreSettlement(a, from, { ...base, population: base.population + 10 }).score > near);
  assert.ok(scoreSettlement(a, from, { ...base, noise: base.noise + 5 }).score > near);
  assert.ok(scoreSettlement(a, from, { ...base, x: base.x + 3000 }).score < near);
});

test('an unwatched assault damages a rival settlement and can destroy it for good', () => {
  const state = createState(7);
  state.player.invulnerable = 1e9;
  const id = 'wanderers';
  const faction = state.factions[id];
  const buildings = () => state.buildings.filter((b) => b.owner === id).length;
  const before = { buildings: buildings(), population: faction.population };
  const horde = Array(16).fill('ironhide').concat('behemoth', 'colossus');
  formTide(state, regionIndexAt(faction.x, faction.y - 900), { units: horde, leader: 'behemoth', targetId: id });
  run(state, 200);
  assert.ok(buildings() < before.buildings, 'structures were wrecked');
  assert.equal(faction.alive, false);
  assert.equal(faction.population, 0);
  run(state, 120);
  assert.equal(faction.alive, false, 'no resurrection');
  assert.deepEqual(faction.stock, { food: 0, water: 0, materials: 0 }, 'a dead settlement produces nothing');
  assert.ok(state.caches.some((c) => c.label.startsWith('Ruins')), 'it leaves loot behind');
});

test('a manned, walled settlement repels a matching tide and is rewarded', () => {
  const state = fortifiedState({ population: 4 });
  state.player.invulnerable = 1e9;
  const core = coreOfPlayer(state);
  const units = ['radwolf', 'radwolf', 'spiderling', 'spiderling', 'spore_crawler', 'bonefang'];
  formTide(state, regionIndexAt(core.x - 1100, core.y), { units, leader: 'bonefang', targetId: 'player' });
  run(state, 300);
  assert.equal(state.stats.tidesSurvived, 1);
  assert.ok(coreOfPlayer(state));
  assert.ok(state.settlement.stock.mutagen > 0);
  assert.ok(state.settlement.stock.arrow < 120, 'towers spent arrows');
});

test('an undefended settlement loses structures to a heavy tide', () => {
  const state = fortifiedState({ population: 0, towers: 0, traps: 0 });
  state.player.invulnerable = 1e9;
  state.player.x += 2000;
  const core = coreOfPlayer(state);
  formTide(state, regionIndexAt(core.x - 1100, core.y), { units: HORDE, leader: 'behemoth', targetId: 'player' });
  run(state, 300);
  assert.ok(state.stats.buildingsLost > 3);
});

test('a lure costs an item, redirects once, and a Disaster tide only splits', () => {
  const state = fortifiedState({});
  const core = coreOfPlayer(state);
  const origin = regionIndexAt(core.x - 1500, core.y);
  const tide = formTide(state, origin, { units: HORDE, leader: 'behemoth', targetId: 'player' });
  assert.match(lureBlocker(state, tide), /Horde Lure/);
  state.player.inventory.horde_lure = 3;
  const before = tideStrength(tide.units);
  assert.equal(useLure(state, tide), true);
  assert.equal(state.player.inventory.horde_lure, 2);
  assert.equal(tide.targetId, 'player', 'the Disaster half keeps coming');
  assert.ok(tideStrength(tide.units) < before);
  assert.equal(state.tides.length, 2);
  for (const t of state.tides) assert.equal(useLure(state, t), false, 'no second redirect');
  assert.equal(state.player.inventory.horde_lure, 2);
});
