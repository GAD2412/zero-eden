// Occasional events, each caused by something in the world.
import { FACTIONS } from '../data/factions.js';
import { REGIONS, regionCenter } from '../core/mathUtils.js';
import { randomRange, pickOne, nextRandom } from '../core/random.js';
import { announce } from '../core/events.js';
import { createNode } from '../world/worldGeneration.js';
import { coreOf } from '../survivor/inventory.js';
import { offerRequest } from '../factions/diplomacy.js';

function supplyCache(state) {
  const p = state.player;
  const x = Math.max(60, p.x + randomRange(state, -900, 900));
  const y = Math.max(60, p.y + randomRange(state, -900, 900));
  state.caches.push({ x, y, items: { ration: 2, bullet: 10, bandage: 2, electronics: 1 }, label: 'Supply drop' });
  announce(state, 'A supply drop landed nearby (marked on your map)', 'info');
}

// A heavily contaminated region crystallises: rare resources where it is most dangerous.
function mutationBloom(state) {
  let hottest = 0;
  for (let i = 1; i < REGIONS * REGIONS; i++) {
    if (state.regions.level[i] + nextRandom(state) * 25 > state.regions.level[hottest]) hottest = i;
  }
  if (state.regions.level[hottest] < 45) return supplyCache(state);
  const c = regionCenter(hottest);
  for (let i = 0; i < 3; i++) createNode(state, 'crystal', c.x + randomRange(state, -90, 90), c.y + randomRange(state, -90, 90));
  announce(state, `Mutation Bloom: crystals formed where contamination is ${Math.round(state.regions.level[hottest])}%`, 'mutation');
}

function merchant(state) {
  const trader = state.factions.wanderers;
  if (!trader.alive || trader.relation <= -20 || !coreOf(state)) return offerRequest(state);
  state.merchantUntil = state.time + 60;
  announce(state, `A ${FACTIONS.wanderers.name} caravan is at your gate for 60 s (trade with F)`, 'info');
}

export function updateWorldEvents(state) {
  if (state.time < state.nextEventAt) return;
  state.nextEventAt = state.time + randomRange(state, 55, 95);
  pickOne(state, [supplyCache, mutationBloom, merchant, offerRequest, offerRequest])(state);
}
