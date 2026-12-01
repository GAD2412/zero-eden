// Player relations: trade, gifts, requests, alliances, real aid, hostility and raiding.
// Everything given or received moves out of somebody's stock.
import { FACTIONS, relationLabel } from '../data/factions.js';
import { ITEMS } from '../data/items.js';
import { distance, stepToward } from '../core/mathUtils.js';
import { randomRange, pickOne, randomInt } from '../core/random.js';
import { announce, playSound } from '../core/events.js';
import { carry, canPay, payCost, coreOf, countAvailable, addItem, insideSettlement } from '../survivor/inventory.js';
import { createPerson } from '../settlement/defenses.js';
import { createParty } from './factionConflict.js';
import { destroyFaction } from './factionSettlements.js';

const VALUE = {
  wood: 1, stone: 1, scrap: 1.5, fiber: 0.5, cooked_meat: 4, berries: 1, clean_water: 3, fuel: 3, metal: 6, cloth: 2, seeds: 1,
  bullet: 1, scrap_plate: 45, horde_lure: 22, antirad: 10, electronics: 8, core: 45, scanner: 50, ration: 6, medkit: 24, bow: 14,
};
const PAYMENT = { food: ['cooked_meat', 'berries'], water: ['clean_water'], materials: ['wood', 'scrap', 'stone'] };
const STOCK_OF = (id) => (['cooked_meat', 'berries', 'ration'].includes(id) ? 'food' : id === 'clean_water' ? 'water' : 'materials');
const DEALINGS_REACH = 420;
const TRADE_STOCK_COST = 0.35;

const caravanHere = (state, id) => id === 'wanderers' && state.merchantUntil > state.time && insideSettlement(state);
export const nearFaction = (state, id) => distance(state.player, state.factions[id]) < DEALINGS_REACH || caravanHere(state, id);
export const hasRadio = (state) => insideSettlement(state) && state.buildings.some((b) => b.owner === 'player' && b.type === 'radio');
const reachable = (state, id) => nearFaction(state, id) || hasRadio(state);

export function changeRelation(state, id, delta) {
  const f = state.factions[id];
  if (!f?.alive) return;
  const before = relationLabel(f.relation);
  f.relation = Math.max(-100, Math.min(100, f.relation + delta));
  if (f.alliance && f.relation < 40) {
    f.alliance = false;
    announce(state, `The ${FACTIONS[id].name} end your alliance`, 'danger');
  }
  const after = relationLabel(f.relation);
  if (after !== before) announce(state, `${FACTIONS[id].name}: ${before} → ${after}`, 'info');
}

/** What a faction will sell right now and what it costs you. */
export function tradeOffers(state, id) {
  const spec = FACTIONS[id];
  const f = state.factions[id];
  const discount = f.alliance ? 0.7 : f.relation >= 20 ? 0.85 : 1;
  const wanted = PAYMENT[spec.wants];
  const pay = wanted.find((item) => countAvailable(state, item) > 0) ?? wanted[0];
  return Object.entries(spec.sells).map(([item, count]) => ({
    item, count, pay,
    price: Math.max(1, Math.ceil((VALUE[item] * count * discount) / VALUE[pay])),
    stockNeeded: Math.ceil(VALUE[item] * count * TRADE_STOCK_COST),
  }));
}

export function tradeBlocker(state, id, offer) {
  const f = state.factions[id];
  if (!f.alive) return 'Destroyed';
  if (!nearFaction(state, id) && !hasRadio(state)) return 'Walk to their settlement, or build a Radio Relay';
  if (f.relation <= -20) return `They are ${relationLabel(f.relation)}`;
  if (f.stock.materials < offer.stockNeeded) return 'Their stores are too low';
  if (countAvailable(state, offer.pay) < offer.price) return `Needs ${offer.price} ${ITEMS[offer.pay].name}`;
  return null;
}

export function trade(state, id, index) {
  const offer = tradeOffers(state, id)[index];
  if (!offer || tradeBlocker(state, id, offer) || !payCost(state, { [offer.pay]: offer.price })) return false;
  const f = state.factions[id];
  f.stock.materials -= offer.stockNeeded;
  f.stock[STOCK_OF(offer.pay)] += offer.price * VALUE[offer.pay] * 0.5;
  const taken = carry(state, offer.item, offer.count);
  if (taken < offer.count) addItem(state.settlement.stock, offer.item, offer.count - taken);
  state.stats.trades++;
  changeRelation(state, id, 6);
  announce(state, `Traded ${offer.price} ${ITEMS[offer.pay].name} for ${offer.count} ${ITEMS[offer.item].name}`, 'good');
  playSound(state, 'craft');
  return true;
}

export function giftOptions(state) {
  return [{ item: 'cooked_meat', count: 5 }, { item: 'clean_water', count: 6 }, { item: 'wood', count: 20 }, { item: 'berries', count: 15 }]
    .filter((g) => canPay(state, { [g.item]: g.count }));
}

export function sendSupplies(state, id) {
  const f = state.factions[id];
  const gift = giftOptions(state)[0];
  if (!f.alive || !gift || !reachable(state, id) || !payCost(state, { [gift.item]: gift.count })) return false;
  f.stock[STOCK_OF(gift.item)] += gift.count * VALUE[gift.item] * 2;
  changeRelation(state, id, 14);
  state.stats.factionsHelped[id] = true;
  announce(state, `Sent ${gift.count} ${ITEMS[gift.item].name} to the ${FACTIONS[id].name}`, 'good');
  return true;
}

export function allianceBlocker(state, id) {
  const f = state.factions[id];
  if (!f.alive) return 'Destroyed';
  if (f.alliance) return 'Already allied';
  if (!coreOf(state)) return 'You need a settlement';
  if (f.relation < 40) return 'Needs relation 40+';
  if (!reachable(state, id)) return 'Visit them or build a Radio Relay';
  if (!canPay(state, { clean_water: 6, cooked_meat: 4 })) return 'Pact feast: 6 Clean Water, 4 Cooked Meat';
  return null;
}

export function formAlliance(state, id) {
  if (allianceBlocker(state, id) || !payCost(state, { clean_water: 6, cooked_meat: 4 })) return false;
  const f = state.factions[id];
  f.alliance = true;
  f.relation = Math.max(f.relation, 70);
  state.stats.alliances++;
  // Their enemies notice whose side you took.
  for (const [other, value] of Object.entries(state.factionRelations[id])) if (value <= -40) changeRelation(state, other, -12);
  announce(state, `ALLIANCE FORMED with the ${FACTIONS[id].name}: 30% cheaper trade, defenders, refuge`, 'good');
  playSound(state, 'tier');
  return true;
}

export function breakAlliance(state, id) {
  if (!state.factions[id].alliance) return false;
  state.factions[id].alliance = false;
  changeRelation(state, id, -55);
  return true;
}

export function declareHostility(state, id) {
  const f = state.factions[id];
  if (!f.alive) return false;
  f.alliance = false;
  changeRelation(state, id, -70 - f.relation);
  for (const [other, value] of Object.entries(state.factionRelations[id])) if (value >= 25) changeRelation(state, other, -15);
  return true;
}

export function aidBlocker(state, id) {
  const f = state.factions[id];
  if (!f.alive) return 'Destroyed';
  if (!f.alliance && f.relation < 40) return 'Needs an alliance or relation 40+';
  if (!coreOf(state)) return 'You need a settlement to defend';
  if (!reachable(state, id)) return 'Visit them or build a Radio Relay';
  if (f.military < 4) return 'They have no fighters to spare';
  if (state.parties.some((p) => p.from === id && p.kind === 'aid')) return 'Already on the way';
  if ((f.cooldown.aid ?? 0) > state.time) return 'Their fighters are resting';
  if (!canPay(state, { cooked_meat: 3 })) return 'Feed them: 3 Cooked Meat';
  return null;
}

export function requestReinforcements(state, id) {
  if (aidBlocker(state, id) || !payCost(state, { cooked_meat: 3 })) return false;
  const f = state.factions[id];
  const size = Math.min(5, Math.floor(f.military / 2) + 1);
  const tide = state.tides.find((t) => t.targetId === 'player');
  createParty(state, 'aid', id, 'player', size, { tideId: tide?.id ?? null });
  f.cooldown.aid = state.time + 150;
  state.stats.aidReceived++;
  changeRelation(state, id, -4);
  announce(state, `${size} ${FACTIONS[id].name} defenders are marching to your settlement`, 'good');
  return true;
}

export function requestResources(state, id) {
  const f = state.factions[id];
  if (!f.alive || !f.alliance || !coreOf(state) || !reachable(state, id) || (f.cooldown.supply ?? 0) > state.time) return false;
  const food = Math.min(10, Math.floor(f.stock.food / 8));
  const water = Math.min(10, Math.floor(f.stock.water / 8));
  if (food + water <= 0) return false;
  f.stock.food -= food * 4;
  f.stock.water -= water * 3;
  addItem(state.settlement.stock, 'ration', food);
  addItem(state.settlement.stock, 'clean_water', water);
  f.cooldown.supply = state.time + 180;
  changeRelation(state, id, -5);
  announce(state, `${FACTIONS[id].name} sent ${food} rations and ${water} water`, 'good');
  return true;
}

/** Aid parties walk to your core, fight as people, and go home when the danger passes. */
export function updateAid(state, dt) {
  for (const party of [...state.parties]) {
    if (party.kind !== 'aid' || party.state === 'return') continue;
    const core = coreOf(state);
    if (!core) { sendHome(state, party); continue; }
    if (party.state === 'out') {
      stepToward(party, core, 60 * dt);
      if (distance(party, core) > 180) continue;
      party.state = 'guarding';
      for (let i = 0; i < party.size; i++) {
        createPerson(state, party.from, 'defender', core.x + randomRange(state, -90, 90), core.y + randomRange(state, -90, 90), { partyId: party.id });
      }
      announce(state, `${party.size} ${FACTIONS[party.from].name} defenders have arrived`, 'good');
    } else {
      party.timer += dt;
      const danger = state.tides.some((t) => t.targetId === 'player') || state.surge;
      if (party.timer > 200 || (!danger && party.timer > 90)) sendHome(state, party);
    }
  }
}

function sendHome(state, party) {
  if (party.state === 'guarding') party.size = state.people.filter((p) => p.partyId === party.id).length;
  state.people = state.people.filter((p) => p.partyId !== party.id);
  party.state = 'return';
}

export function releaseAid(state, tideId) {
  for (const party of state.parties) if (party.kind === 'aid' && party.tideId === tideId && party.state === 'guarding') party.timer = Math.max(party.timer, 185);
}

export function onPersonKilled(state, person, source) {
  if (person.faction === 'player') {
    state.settlement.population = Math.max(0, state.settlement.population - 1);
    announce(state, `A settler was killed. Population ${state.settlement.population}`, 'danger');
    return;
  }
  const f = state.factions[person.faction];
  if (!f?.alive) return;
  // Party members already left the faction's books; garrisons are still on them.
  if (!person.partyId) {
    f.population = Math.max(0, f.population - 1);
    f.military = Math.max(0, f.military - 1);
  }
  if (source === 'player') changeRelation(state, person.faction, -8);
}

/** Walking into a settlement you attack (or that hates you) wakes its garrison; stores can be looted. */
export function updateRaiding(state) {
  for (const [id, f] of Object.entries(state.factions)) {
    if (!f.alive) continue;
    const away = distance(state.player, f);
    if (f.attacked) {
      f.attacked = false;
      if (!f.provoked) {
        f.provoked = true;
        declareHostility(state, id);
        state.stats.raidsLaunched++;
        announce(state, `You are attacking the ${FACTIONS[id].name}`, 'danger');
      }
    }
    const present = state.people.some((p) => p.faction === id && p.role === 'garrison');
    if (!present && away < 420 && f.relation <= -60 && f.military > 0) {
      const n = Math.min(6, f.military);
      for (let i = 0; i < n; i++) createPerson(state, id, 'garrison', f.x + randomRange(state, -100, 100), f.y + randomRange(state, -100, 100), { hostile: true });
    } else if (present && (away > 1100 || f.relation > -60)) {
      state.people = state.people.filter((p) => p.faction !== id || p.role !== 'garrison');
    }
    // A breached storehouse spills a share of their real stores.
    const stores = state.buildings.some((b) => b.owner === id && b.type === 'storage');
    if (f.hadStorage && !stores && f.provoked) {
      const items = {};
      const take = (key, item, per) => {
        const n = Math.floor((f.stock[key] * 0.4) / per);
        if (n > 0) { items[item] = n; f.stock[key] -= n * per; }
      };
      take('food', 'ration', 5);
      take('water', 'clean_water', 5);
      take('materials', 'scrap', 2);
      state.caches.push({ x: f.x - 80, y: f.y - 80, items, label: `${FACTIONS[id].name} stores` });
      announce(state, `${FACTIONS[id].name} storehouse breached`, 'good');
    }
    f.hadStorage = stores;
    if (f.coreDown) {
      destroyFaction(state, id, f.coreDown === 'player' ? 'your raid' : f.coreDown);
      if (f.coreDown === 'player') for (const other of Object.keys(state.factions)) if (other !== id && state.factionRelations[other][id] >= 20) changeRelation(state, other, -25);
    }
  }
}

const REQUESTS = [['cooked_meat', 6], ['clean_water', 8], ['wood', 25], ['bandage', 4], ['metal', 5], ['mutagen', 4]];

export function offerRequest(state) {
  const waiting = Object.entries(state.factions).filter(([, f]) => f.alive && !f.request && f.relation > -20);
  if (!waiting.length) return;
  const [id, f] = pickOne(state, waiting);
  const need = f.stock.water < f.population * 4 ? ['clean_water', 8] : f.stock.food < f.population * 4 ? ['cooked_meat', 6] : pickOne(state, REQUESTS);
  f.request = { item: need[0], count: need[1], cores: need[0] === 'mutagen' || need[0] === 'metal' ? 2 : 1, electronics: randomInt(state, 1, 3) };
  announce(state, `${FACTIONS[id].name} ask for ${need[1]} ${ITEMS[need[0]].name} (reward: Mutation Core)`, 'info');
}

export function fulfilRequest(state, id) {
  const f = state.factions[id];
  const r = f.request;
  if (!f.alive || !r || !reachable(state, id) || !payCost(state, { [r.item]: r.count })) return false;
  f.stock[STOCK_OF(r.item)] += r.count * (VALUE[r.item] ?? 3);
  carry(state, 'core', r.cores);
  carry(state, 'electronics', r.electronics);
  f.request = null;
  state.stats.factionsHelped[id] = true;
  changeRelation(state, id, 22);
  announce(state, `Request fulfilled: +${r.cores} Mutation Core, +${r.electronics} Electronics`, 'good');
  return true;
}
