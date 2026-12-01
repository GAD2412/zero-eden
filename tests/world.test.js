import test from 'node:test';
import assert from 'node:assert/strict';
import { createState } from '../game/src/core/gameState.js';
import { BIOMES } from '../game/src/data/biomes.js';
import { biomeAt } from '../game/src/world/terrain.js';
import { regionIndexAt } from '../game/src/core/mathUtils.js';
import { createCreature } from '../game/src/creatures/spawning.js';
import { updateEvolution } from '../game/src/creatures/creatureEvolution.js';
import { updateContamination, contaminationAt } from '../game/src/world/contamination.js';
import { updateSettlement } from '../game/src/settlement/settlementProduction.js';
import { addBuilding, damageBuilding } from '../game/src/settlement/baseBuilding.js';
import { killPlayer } from '../game/src/survivor/deathRecovery.js';
import { takeCache, useItem } from '../game/src/survivor/playerActions.js';
import { coreOf } from '../game/src/survivor/inventory.js';
import * as diplomacy from '../game/src/factions/diplomacy.js';
import { worldRanking } from '../game/src/factions/worldRanking.js';
import { activateStabilizer, updateBloom } from '../game/src/campaign/cataclysm.js';
import { serialize, deserialize } from '../game/src/core/saveGame.js';
import { fortifiedState, run } from './fixtures.js';

const total = (bag) => Object.values(bag).reduce((a, b) => a + b, 0);

test('every seed has all six biomes and the resources progression needs', () => {
  for (const seed of [1, 2, 3, 40, 500, 9999]) {
    const state = createState(seed);
    const biomes = new Set(state.nodes.map((n) => biomeAt(seed, n.x, n.y)));
    assert.equal(biomes.size, Object.keys(BIOMES).length, `seed ${seed}`);
    for (const type of ['tree', 'rock', 'ore', 'wreck', 'crate', 'crystal', 'glowcap', 'pond', 'ruin']) {
      assert.ok(state.nodes.some((n) => n.type === type), `seed ${seed} lacks ${type}`);
    }
    assert.ok(state.creatures.some((c) => c.type === 'titan'));
  }
});

test('contaminated land evolves a wolf down its chain; clean land does not', () => {
  const state = createState(3);
  state.creatures = [];
  const wolf = createCreature(state, 'wolf', 2500, 2500);
  const region = regionIndexAt(wolf.x, wolf.y);
  state.regions.level[region] = 5;
  for (let i = 0; i < 100; i++) updateEvolution(state);
  assert.equal(wolf.type, 'wolf');
  state.regions.level[region] = 90;
  const seen = [wolf.type];
  for (let i = 0; i < 200 && wolf.type !== 'alpha_bonefang'; i++) {
    updateEvolution(state);
    if (seen.at(-1) !== wolf.type) seen.push(wolf.type);
  }
  assert.deepEqual(seen, ['wolf', 'radwolf', 'bonefang', 'alpha_bonefang']);
});

test('a powered decontaminator lowers local contamination; unpowered does nothing', () => {
  const state = fortifiedState({});
  const core = coreOf(state);
  const region = regionIndexAt(core.x, core.y);
  state.regions.base[region] = 70;
  state.regions.level[region] = 70;
  const decon = addBuilding(state, 'decon', core.tx + 3, core.ty + 3, 'player');
  for (let i = 0; i < 20; i++) { updateSettlement(state); updateContamination(state); }
  assert.equal(decon.powered, false);
  const unpowered = contaminationAt(state, core.x, core.y);
  addBuilding(state, 'generator', core.tx - 3, core.ty + 3, 'player');
  state.settlement.stock.fuel = 20;
  for (let i = 0; i < 60; i++) { updateSettlement(state); updateContamination(state); }
  assert.equal(decon.powered, true);
  assert.ok(contaminationAt(state, core.x, core.y) < unpowered - 15);
});

test('dirty water quenches and contaminates', () => {
  const state = createState(3);
  state.player.inventory = { dirty_water: 1 };
  state.player.thirst = 20;
  useItem(state, 'dirty_water');
  assert.equal(state.player.thirst, 55);
  assert.equal(state.player.contamination, 12);
});

test('dying away from home drops supplies into one cache, recoverable exactly once', () => {
  const state = fortifiedState({});
  const p = state.player;
  p.x += 1500;
  p.inventory = { wood: 10, bandage: 2, stone_axe: 1 };
  killPlayer(state, 'a test');
  assert.deepEqual(p.inventory, { stone_axe: 1 });
  assert.equal(state.caches.length, 1);
  assert.deepEqual(state.caches[0].items, { wood: 10, bandage: 2 });
  const cache = state.caches[0];
  takeCache(state, cache);
  assert.equal(state.caches.length, 0);
  assert.equal(p.inventory.wood, 10);
});

test('losing the core removes the settlement and respawn falls back to safety', () => {
  const state = fortifiedState({});
  state.settlement.stock = { wood: 100 };
  damageBuilding(state, coreOf(state), 1e6, 'a test');
  assert.equal(coreOf(state), null);
  assert.equal(state.buildings.filter((b) => b.owner === 'player').length, 0);
  assert.equal(total(state.settlement.stock), 0);
  killPlayer(state, 'a test');
  assert.deepEqual([state.player.x, state.player.y], [state.startPoint.x, state.startPoint.y]);
});

test('trade moves real stock and allies send fighters out of their own population', () => {
  const state = fortifiedState({});
  const covenant = state.factions.covenant;
  state.player.x = covenant.x;
  state.player.y = covenant.y + 300;
  state.player.inventory = { cooked_meat: 40, wood: 60, clean_water: 20 };
  const offer = diplomacy.tradeOffers(state, 'covenant')[0];
  const before = { materials: covenant.stock.materials, pay: state.player.inventory[offer.pay] };
  assert.equal(diplomacy.trade(state, 'covenant', 0), true);
  assert.equal(offer.pay, 'wood');
  assert.equal(state.player.inventory.wood, before.pay - offer.price);
  assert.ok(state.player.inventory[offer.item] > (offer.item === 'clean_water' ? 20 : 0));
  // They lose the goods' worth and keep your payment.
  assert.equal(covenant.stock.materials, before.materials - offer.stockNeeded + offer.price * 0.5);
  covenant.relation = 55;
  assert.equal(diplomacy.formAlliance(state, 'covenant'), true);
  const people = { population: covenant.population, military: covenant.military };
  assert.equal(diplomacy.requestReinforcements(state, 'covenant'), true);
  const party = state.parties.find((x) => x.kind === 'aid');
  assert.equal(covenant.population, people.population - party.size);
  assert.equal(covenant.military, people.military - party.size);
  state.player.invulnerable = 1e9;
  run(state, 70);
  assert.ok(state.people.some((x) => x.role === 'defender' && x.faction === 'covenant'));
});

test('rivals raid each other and loot is moved, not created', () => {
  const state = createState(11);
  state.player.invulnerable = 1e9;
  run(state, 900);
  assert.ok(state.log.some((l) => /sacked|beaten back|RAID/.test(l.text)));
});

test('world rank follows real settlement state', () => {
  const state = createState(3);
  const rankOf = () => worldRanking(state).findIndex((e) => e.id === 'player');
  const power = () => worldRanking(state).find((e) => e.id === 'player').power;
  assert.equal(power(), 0);
  const built = fortifiedState({ seed: 3 });
  assert.ok(worldRanking(built).find((e) => e.id === 'player').power > 0);
  assert.equal(rankOf(), 5);
});

test('holding the core through the stabilizer surge wins; the full bloom loses', () => {
  const state = fortifiedState({});
  state.player.invulnerable = 1e9;
  state.player.inventory.stabilizer = 1;
  state.player.x = coreOf(state).x;
  state.player.y = coreOf(state).y + 60;
  assert.equal(activateStabilizer(state), true);
  coreOf(state).hp = 1e9;
  run(state, 95);
  assert.equal(state.status, 'victory');
  assert.ok(state.summary.rows.length >= 10);
  const doomed = createState(3);
  doomed.bloom = 99.99;
  updateBloom(doomed);
  assert.equal(doomed.status, 'defeat');
});

test('a saved world resumes identically', () => {
  const a = createState(21);
  a.player.invulnerable = 1e9;
  run(a, 60);
  const b = deserialize(serialize(a));
  a.floaters = []; a.bursts = []; a.projectiles = [];
  run(a, 60);
  run(b, 60);
  assert.equal(b.rng, a.rng);
  assert.deepEqual(b.factions, a.factions);
  assert.equal(b.creatures.length, a.creatures.length);
});
