// Raids between settlements: a party leaves home (its people with it), walks the map, fights,
// carries loot back. Parties aimed at you arrive as real armed raiders.
import { FACTIONS } from '../data/factions.js';
import { distance, stepToward } from '../core/mathUtils.js';
import { chance, randomRange, pickOne } from '../core/random.js';
import { announce, newId, playSound } from '../core/events.js';
import { coreOf } from '../survivor/inventory.js';
import { damageBuilding } from '../settlement/baseBuilding.js';
import { createPerson } from '../settlement/defenses.js';
import { destroyFaction } from './factionSettlements.js';
import { shiftFactionRelation } from './factionEconomy.js';

const RAIDS_BEGIN = 280;
const PARTY_SPEED = 34;
const RAID_TIME = 75;

export function createParty(state, kind, from, to, size, extra = {}) {
  const home = state.factions[from];
  const party = { id: newId(state), kind, from, to, x: home.x, y: home.y, size, state: 'out', loot: { food: 0, water: 0, materials: 0 }, timer: 0, ...extra };
  home.population -= size;
  home.military -= size;
  state.parties.push(party);
  return party;
}

function raidChoice(state, id) {
  const faction = state.factions[id];
  const targets = Object.entries(state.factions)
    .filter(([other, f]) => other !== id && f.alive && state.factionRelations[id][other] < 0)
    .map(([other, f]) => ({ id: other, strength: f.defense * 0.5 + f.military * 7, wealth: f.stock.food + f.stock.water + f.stock.materials }));
  const core = coreOf(state);
  if (core && faction.relation <= -20 && !faction.alliance && state.settlement.tier >= 2) {
    targets.push({ id: 'player', strength: 40 + state.settlement.population * 12, wealth: 150 });
  }
  targets.sort((a, b) => b.wealth / (b.strength + 20) - a.wealth / (a.strength + 20));
  return targets[0]?.id ?? null;
}

export function considerRaids(state) {
  for (const [id, faction] of Object.entries(state.factions)) {
    if (!faction.alive || faction.military < 4 || (faction.cooldown.raid ?? 0) > state.time) continue;
    if (state.parties.some((p) => p.from === id && p.kind === 'raid')) continue;
    // Hunger overrides the early truce.
    const hungry = faction.stock.food < faction.population * 4 || faction.stock.water < faction.population * 4;
    if (state.time < RAIDS_BEGIN && !hungry) continue;
    if (!chance(state, FACTIONS[id].aggression * (hungry ? 0.6 : 0.08))) continue;
    const to = raidChoice(state, id);
    if (!to) continue;
    faction.cooldown.raid = state.time + 200;
    faction.activity = 'raiding';
    createParty(state, 'raid', id, to, Math.max(3, Math.floor(faction.military * 0.6)));
    const name = to === 'player' ? 'YOUR SETTLEMENT' : `the ${FACTIONS[to].name}`;
    announce(state, `RAID: ${FACTIONS[id].name} march on ${name}`, to === 'player' ? 'tide' : 'danger');
    if (to === 'player') playSound(state, 'horn');
  }
}

function resolveRaid(state, party) {
  const attacker = state.factions[party.from];
  const target = state.factions[party.to];
  const attack = party.size * 10 * (1 + attacker.tech * 0.05) * randomRange(state, 0.7, 1.3);
  const defend = (target.defense * 0.5 + target.military * 7) * randomRange(state, 0.8, 1.2);
  const share = attack / (attack + defend);
  const raidersLost = Math.min(party.size, Math.round(party.size * (1 - share) * 0.7));
  const defendersLost = Math.min(target.military, Math.round(party.size * share * 0.6));
  party.size -= raidersLost;
  target.military -= defendersLost;
  target.population = Math.max(0, target.population - defendersLost);
  shiftFactionRelation(state, party.from, party.to, -15);
  const won = attack > defend;
  if (won) {
    for (const key of ['food', 'water', 'materials']) {
      const taken = Math.floor(target.stock[key] * 0.35);
      target.stock[key] -= taken;
      party.loot[key] += taken;
    }
    target.defense = Math.max(0, target.defense - 18);
    const walls = state.buildings.filter((b) => b.owner === party.to && b.type !== 'core');
    for (let i = 0; i < 4 && walls.length; i++) {
      const b = pickOne(state, walls);
      walls.splice(walls.indexOf(b), 1);
      damageBuilding(state, b, 260, 'raiders');
    }
  }
  target.recentlyHit = state.time + 200;
  announce(state, `${FACTIONS[party.from].name} ${won ? 'sacked' : 'were beaten back by'} the ${FACTIONS[party.to].name} (losses ${raidersLost} vs ${defendersLost})`, 'info');
  if (target.population <= 0 || (won && attack > defend * 2.2 && target.level <= 2)) destroyFaction(state, party.to, `the ${FACTIONS[party.from].name}`);
}

function raidPlayer(state, party) {
  const core = coreOf(state);
  const angle = Math.atan2(party.y - core.y, party.x - core.x);
  for (let i = 0; i < party.size; i++) {
    createPerson(state, party.from, 'raider', core.x + Math.cos(angle) * 460 + randomRange(state, -60, 60), core.y + Math.sin(angle) * 460 + randomRange(state, -60, 60), { hostile: true, partyId: party.id });
  }
  party.state = 'fighting';
  party.x = core.x;
  party.y = core.y;
  announce(state, `${party.size} ${FACTIONS[party.from].name} raiders are at your walls`, 'tide');
}

const returnHome = (party) => { party.state = 'return'; };

export function updateParties(state, dt) {
  for (const party of [...state.parties]) {
    // Aid parties on their way out are driven by diplomacy.updateAid.
    if (party.kind === 'aid' && party.state !== 'return') continue;
    const home = state.factions[party.from];
    if (!home.alive) { state.parties.splice(state.parties.indexOf(party), 1); state.people = state.people.filter((p) => p.partyId !== party.id); continue; }

    if (party.state === 'fighting') {
      party.timer += dt;
      const alive = state.people.filter((p) => p.partyId === party.id);
      if (!alive.length) {
        party.size = 0;
        returnHome(party);
        state.stats.raidsRepelled++;
        announce(state, 'The raiders are wiped out', 'good');
      } else if (party.timer > RAID_TIME || !coreOf(state)) {
        party.size = alive.length;
        state.people = state.people.filter((p) => p.partyId !== party.id);
        returnHome(party);
        announce(state, `${alive.length} raiders withdraw with what they grabbed`, 'info');
      }
      continue;
    }

    const goal = party.state === 'return' ? home : party.to === 'player' ? coreOf(state) : state.factions[party.to];
    if (!goal || (party.state === 'out' && party.to !== 'player' && !state.factions[party.to].alive)) { returnHome(party); continue; }
    stepToward(party, goal, PARTY_SPEED * dt);
    const arrive = party.state === 'out' && party.to === 'player' ? 520 : 150;
    if (distance(party, goal) > arrive) continue;

    if (party.state === 'return') {
      home.population += party.size;
      home.military += party.size;
      for (const key of Object.keys(party.loot)) home.stock[key] += party.loot[key];
      state.parties.splice(state.parties.indexOf(party), 1);
    } else if (party.to === 'player') {
      raidPlayer(state, party);
    } else {
      resolveRaid(state, party);
      returnHome(party);
    }
  }
}
