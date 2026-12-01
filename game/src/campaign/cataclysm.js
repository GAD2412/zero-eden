// The Genesis Bloom (the defeat clock), the Titan, and the final stabilisation.
// Win: kill the Titan, forge the Stabilizer from its Genesis Core, activate it at your core and
// keep the core standing through the final surge.
import { distance, clamp } from '../core/mathUtils.js';
import { announce, playSound } from '../core/events.js';
import { createCreature } from '../creatures/spawning.js';
import { carry, coreOf, insideSettlement, addItem, removeItem } from '../survivor/inventory.js';
import { tideOnKill } from '../tide/beastTide.js';
import { endCampaign } from './victorySummary.js';

// 48 world ticks a day: the Bloom takes about 45 days (three hours of play) if nothing slows it.
export const BLOOM_PER_TICK = 100 / (45 * 48);
export const SURGE_SECONDS = 90;
export const SURGE_TIDE_ID = -1;
const SURGE_WAVES = [
  ['radwolf', 'radwolf', 'radwolf', 'hollow', 'hollow', 'bonefang'],
  ['ironhide', 'bonefang', 'weaver', 'radwolf', 'radwolf', 'hollow', 'hollow'],
  ['behemoth', 'ironhide', 'bonefang', 'bonefang', 'weaver', 'radwolf'],
  ['alpha_bonefang', 'ironhide', 'radwolf', 'radwolf', 'radwolf', 'burrower'],
];

export function onCreatureKilled(state, creature, source) {
  tideOnKill(state, creature, source);
  if (creature.type !== 'titan') return;
  state.titanDefeated = true;
  state.bloomHalted = true;
  if (!state.titanRewarded) {
    state.titanRewarded = true;
    carry(state, 'titan_relic', 1) || addItem(state.settlement.stock, 'titan_relic', 1);
    // The Genesis Core must never be lost: make sure it reaches the pack.
    if (!(state.player.inventory.genesis_core > 0)) {
      removeItem(state.settlement.stock, 'genesis_core', 1);
      addItem(state.player.inventory, 'genesis_core', 1);
    }
  }
  announce(state, 'THE GENESIS TITAN HAS FALLEN. Forge the Stabilizer at an Evolution Lab.', 'good');
}

export function updateBloom(state) {
  if (state.bloomHalted || state.status !== 'playing') return;
  const cleaners = state.buildings.filter((b) => b.owner === 'player' && b.type === 'decon' && b.powered).length;
  const fallen = state.stats.factionsFallen.length;
  state.bloom = clamp(state.bloom + BLOOM_PER_TICK * Math.max(0.25, 1 + fallen * 0.1 - cleaners * 0.3), 0, 100);
  if (state.bloom >= 100) endCampaign(state, false, 'The Genesis Bloom swallowed the land before the Titan was stopped.');
}

export function stabilizerBlocker(state) {
  if (!(state.player.inventory.stabilizer > 0)) return 'You do not carry the Stabilizer';
  if (!coreOf(state) || !insideSettlement(state)) return 'Activate it inside your settlement';
  if (state.surge) return 'Already running';
  return null;
}

export function activateStabilizer(state) {
  if (stabilizerBlocker(state)) return false;
  removeItem(state.player.inventory, 'stabilizer', 1);
  state.surge = { left: SURGE_SECONDS, wave: 0, next: 0 };
  announce(state, 'STABILIZER ACTIVE. Hold your core for 90 seconds: the Bloom throws everything at you.', 'tide');
  playSound(state, 'horn');
  return true;
}

function spawnWave(state, core, units) {
  const base = (state.surge.wave * Math.PI) / 2 + 0.6;
  units.forEach((type, i) => {
    const angle = base + (i - units.length / 2) * 0.12;
    const radius = 520 + (i % 3) * 45;
    createCreature(state, type, core.x + Math.cos(angle) * radius, core.y + Math.sin(angle) * radius,
      { tideId: SURGE_TIDE_ID, goal: { x: core.x, y: core.y }, goalOwner: 'player', aggro: 60 });
  });
}

export function updateSurge(state, dt) {
  const surge = state.surge;
  if (!surge) return;
  const core = coreOf(state);
  if (!core) {
    state.surge = null;
    // Never a dead end: the device survives in the ruins and can be used again.
    state.caches.push({ x: state.lastCore.x, y: state.lastCore.y, items: { stabilizer: 1 }, label: 'Stabilizer in the ruins' });
    announce(state, 'The surge broke your core. Recover the Stabilizer from the ruins and try again.', 'danger');
    return;
  }
  surge.left -= dt;
  surge.next -= dt;
  if (surge.next <= 0 && surge.wave < SURGE_WAVES.length) {
    spawnWave(state, core, SURGE_WAVES[surge.wave]);
    surge.wave++;
    surge.next = 20;
  }
  if (surge.left > 0) return;
  state.surge = null;
  state.creatures = state.creatures.filter((c) => c.tideId !== SURGE_TIDE_ID);
  state.regions.base = state.regions.base.map((v) => v * 0.35);
  state.regions.level = state.regions.level.map((v) => v * 0.35);
  state.bloom = 0;
  endCampaign(state, true, `The Stabilizer holds. ${Math.round(distance(core, state.lair) / 32)} tiles from the lair, your settlement ends the Collapse.`);
}
