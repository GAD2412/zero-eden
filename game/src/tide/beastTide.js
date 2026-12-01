// Beast tides: born where mutation pressure peaks, made of creatures that live there, they walk
// the map to a chosen settlement and damage it, whether or not the player is watching.
import { CREATURES, RANKS } from '../data/creatures.js';
import { BIOMES } from '../data/biomes.js';
import { FACTIONS } from '../data/factions.js';
import { REGIONS, regionCenter, distance, stepToward } from '../core/mathUtils.js';
import { randomRange, randomInt, chance, pickOne } from '../core/random.js';
import { announce, newId, playSound } from '../core/events.js';
import { regionBiome, weightedPick } from '../world/worldGeneration.js';
import { createCreature } from '../creatures/spawning.js';
import { createPerson } from '../settlement/defenses.js';
import { dayOf } from '../world/dayNightWeather.js';
import { addItem } from '../survivor/inventory.js';
import { damageBuilding } from '../settlement/baseBuilding.js';
import { destroyFaction } from '../factions/factionSettlements.js';
import { changeRelation, releaseAid } from '../factions/diplomacy.js';
import { chooseTarget, settlementById } from './tideTargeting.js';

const FIRST_TIDE_AT = 200;
const ARRIVAL = 620;
const MARCH_SPEED = 22;

export const createTideDirector = () => ({ nextAt: FIRST_TIDE_AT, formed: 0 });

export const tideStrength = (units) => units.reduce((sum, type) => sum + RANKS[CREATURES[type].rank].strength, 0);

export const tideRank = (units) => {
  const order = 'EDCBAS';
  return units.reduce((best, type) => (order.indexOf(CREATURES[type].rank) > order.indexOf(best) ? CREATURES[type].rank : best), 'E');
};

export const tideName = (tide) => `${RANKS[tide.rank].label.toUpperCase()}-CLASS BEAST TIDE`;

export function tideCount(state, tide) {
  return tide.materialized ? state.creatures.filter((c) => c.tideId === tide.id && c.hp > 0).length : tide.units.length;
}

export function tideEta(state, tide) {
  const target = settlementById(state, tide.targetId);
  if (!target || tide.state !== 'march') return 0;
  return Math.max(0, (distance(tide, target) - ARRIVAL) / tide.speed);
}

function pickOrigin(state) {
  let best = -1, bestScore = 1.2;
  const core = state.buildings.find((b) => b.owner === 'player' && b.type === 'core');
  for (let i = 0; i < REGIONS * REGIONS; i++) {
    const center = regionCenter(i);
    // Noise from your settlement stirs the contaminated land around it.
    let pull = 1;
    if (core) {
      const d = distance(center, core);
      if (d < 750) continue;
      pull += (state.settlement.noise * 0.08) / (1 + d / 900);
    }
    const score = state.regions.pressure[i] * pull;
    if (score > bestScore) { best = i; bestScore = score; }
  }
  return best;
}

function composeTide(state, region) {
  const director = state.tideDirector;
  const biome = BIOMES[regionBiome(state, region)];
  const late = dayOf(state) >= 3 || state.settlement.tier >= 3;
  const wave = director.formed;
  const size = Math.min(20, 6 + wave * 3);
  const units = [];
  // Mutants really living nearby leave home to join.
  const center = regionCenter(region);
  const locals = state.creatures.filter((c) => !c.tideId && !c.dormant && 'DCB'.includes(CREATURES[c.type].rank) && distance(c, center) < 520 && distance(c, state.player) > 700);
  for (const c of locals.slice(0, Math.ceil(size * 0.6))) {
    units.push(c.type);
    state.creatures.splice(state.creatures.indexOf(c), 1);
  }
  const table = wave === 0 ? { radwolf: 4, rat: 3, hollow: 2, irradiated_boar: 1 } : biome.hotSpawns;
  while (units.length < size) {
    let type = weightedPick(state, table);
    if ('EBA'.includes(CREATURES[type].rank)) type = 'radwolf';
    units.push(type);
  }
  let leader = null;
  if (wave >= 2 && late) leader = wave % 2 === 0 ? 'behemoth' : 'colossus';
  else if (wave >= 1) leader = biome.name === 'Toxic Marsh' ? 'broodmother' : 'alpha_bonefang';
  if (wave === 0) units.splice(0, 1, 'ironhide');
  else units.push(leader, ...(wave >= 2 ? ['ironhide', 'ironhide'] : ['ironhide']));
  return { units: units.filter(Boolean), leader: leader ?? 'ironhide' };
}

/**
 * A tide is no larger than what its target's development has drawn, yours or a rival's: a camp
 * or outpost faces scouts, a Settlement draws an Alpha, a Fortress draws a Disaster.
 */
function scaleForTarget(composed, tier) {
  const allowed = tier >= 4 ? 'EDCBA' : tier === 3 ? 'EDCB' : 'EDC';
  const size = 3 + tier * 3;
  const fits = composed.units.filter((type) => allowed.includes(CREATURES[type].rank));
  const leader = fits.includes(composed.leader) ? composed.leader : tier >= 3 ? 'alpha_bonefang' : tier === 2 ? 'bonefang' : 'radwolf';
  let heavy = 0;
  const units = fits.filter((type) => type !== leader && (CREATURES[type].rank !== 'C' || ++heavy < tier));
  return { units: [...units.slice(0, size - 1), leader], leader };
}

export function formTide(state, region, forced = {}) {
  const origin = regionCenter(region);
  let composed = forced.units ? { units: forced.units.slice(), leader: forced.leader } : composeTide(state, region);
  const target = forced.targetId ? settlementById(state, forced.targetId) : chooseTarget(state, origin);
  if (!target) return null;
  if (!forced.units) composed = scaleForTarget(composed, target.id === 'player' ? state.settlement.tier : state.factions[target.id].level);
  const rank = tideRank(composed.units);
  const tide = {
    id: newId(state), x: origin.x, y: origin.y, originName: BIOMES[regionBiome(state, region)].name,
    originX: origin.x, originY: origin.y, targetId: target.id, why: target.why ?? 'drawn to settlement',
    units: composed.units, leader: composed.leader, rank, total: composed.units.length,
    strength: tideStrength(composed.units), worth: tideStrength(composed.units), state: 'march', materialized: false, lured: false,
    speed: Math.min(rank === 'A' ? MARCH_SPEED * 0.85 : MARCH_SPEED, Math.max(8, (distance(origin, target) - ARRIVAL) / 45)),
    playerKills: 0, timer: 0, age: 0, aidPower: 0,
  };
  state.tides.push(tide);
  state.tideDirector.formed++;
  state.regions.pressure[region] = 0;
  const mine = target.id === 'player';
  announce(state, `${tideName(tide)}: ${tide.total} creatures from the ${tide.originName} march on ${target.name}`, mine ? 'tide' : 'danger');
  if (mine || rank === 'A') playSound(state, 'horn');
  return tide;
}

export function materialize(state, tide) {
  if (tide.materialized) return;
  const target = settlementById(state, tide.targetId);
  if (!target) return;
  tide.materialized = true;
  // A watched rival settlement fields its own fighters.
  const faction = state.factions[tide.targetId];
  if (faction) {
    for (let i = 0; i < Math.min(8, faction.military); i++) {
      createPerson(state, tide.targetId, 'guard', faction.x + randomRange(state, -120, 120), faction.y + randomRange(state, -120, 120), { guarding: tide.id });
    }
  }
  const heading = Math.atan2(target.y - tide.y, target.x - tide.x);
  tide.units.slice(0, 26).forEach((type, i) => {
    const row = Math.floor(i / 6), column = (i % 6) - 2.5;
    const back = row * 55 + (type === tide.leader ? 40 : 0) + randomRange(state, -15, 15);
    const side = column * 62 + randomRange(state, -15, 15);
    createCreature(state, type,
      tide.x - Math.cos(heading) * back - Math.sin(heading) * side,
      tide.y - Math.sin(heading) * back + Math.cos(heading) * side,
      { tideId: tide.id, goal: { x: target.x, y: target.y }, goalOwner: target.id, aggro: 30, facing: heading, isLeader: type === tide.leader });
  });
}

/** Scattering beasts flee the field and leave the map's active population. */
function scatter(state, tide, fraction) {
  const members = state.creatures.filter((c) => c.tideId === tide.id);
  const gone = new Set(members.slice(0, Math.ceil(members.length * fraction)));
  state.creatures = state.creatures.filter((c) => !gone.has(c));
}

export function endTide(state, tide, outcome) {
  const index = state.tides.indexOf(tide);
  if (index < 0) return;
  state.tides.splice(index, 1);
  // A tide that has fed or broken up moves on; it does not camp on the ruins.
  scatter(state, tide, 1);
  releaseAid(state, tide.id);
  const hitUntil = state.time + (tide.targetId === 'player' ? 720 : 420);
  state.people = state.people.filter((p) => p.guarding !== tide.id);
  const reward = Math.ceil(tide.worth / 5);
  if (tide.targetId === 'player') {
    state.settlement.recentlyHit = hitUntil;
    if (outcome === 'repelled') {
      state.stats.tidesSurvived++;
      if ('AS'.includes(tide.rank)) state.stats.disasterTidesSurvived++;
      addItem(state.settlement.stock, 'mutagen', reward);
      if ('BA'.includes(tide.rank)) addItem(state.settlement.stock, 'core', tide.rank === 'A' ? 2 : 1);
      state.research.points += reward * 2;
      for (const id of Object.keys(state.factions)) changeRelation(state, id, 3);
      announce(state, `TIDE REPELLED. +${reward} mutagen, +${reward * 2} research, reputation +3`, 'good');
      playSound(state, 'tier');
    }
    return;
  }
  const faction = state.factions[tide.targetId];
  if (!faction) return;
  faction.recentlyHit = hitUntil;
  if (outcome === 'repelled' && faction.alive) {
    faction.stock.materials += reward;
    if (tide.playerKills > 0) {
      state.stats.tidesHelped++;
      if ('AS'.includes(tide.rank)) state.stats.disasterTidesSurvived++;
      changeRelation(state, tide.targetId, 25);
      addItem(state.settlement.stock, 'mutagen', Math.ceil(reward / 2));
      addItem(state.player.inventory, 'core', 1);
      announce(state, `You helped the ${FACTIONS[tide.targetId].name} hold. Relation +25, +1 Mutation Core`, 'good');
    } else announce(state, `${FACTIONS[tide.targetId].name} repelled the tide (pop ${faction.population})`, 'info');
  }
}

/** One aggregate round of a battle nobody is close enough to see. */
function assaultRound(state, tide) {
  const faction = state.factions[tide.targetId];
  if (!faction?.alive) { endTide(state, tide, 'overrun'); return; }
  const walls = state.buildings.filter((b) => b.owner === tide.targetId && b.type !== 'core');
  let defence = faction.military * 1.1 + faction.defense * 0.08 + faction.tech * 0.6 + tide.aidPower;
  defence *= randomRange(state, 0.7, 1.3);
  // Weakest attackers fall first.
  tide.units.sort((a, b) => RANKS[CREATURES[a].rank].strength - RANKS[CREATURES[b].rank].strength);
  while (tide.units.length && defence >= RANKS[CREATURES[tide.units[0]].rank].strength) {
    defence -= RANKS[CREATURES[tide.units.shift()].rank].strength;
  }
  if (!tide.units.length) { endTide(state, tide, 'repelled'); return; }
  let force = tideStrength(tide.units) * 5;
  faction.defense = Math.max(0, faction.defense - force * 0.08);
  while (force > 0 && walls.length) {
    const b = pickOne(state, walls);
    const hit = Math.min(force, 120);
    damageBuilding(state, b, hit, 'a beast tide');
    if (!state.buildings.includes(b)) walls.splice(walls.indexOf(b), 1);
    force -= 120;
  }
  const losses = randomInt(state, 0, Math.ceil(tideStrength(tide.units) / 30));
  faction.population = Math.max(0, faction.population - losses);
  faction.military = Math.max(0, faction.military - Math.ceil(losses / 2));
  faction.stock.food = Math.max(0, faction.stock.food - tideStrength(tide.units) * 0.5);
  const core = state.buildings.find((b) => b.owner === tide.targetId && b.type === 'core');
  if (core && walls.length < 4) damageBuilding(state, core, tideStrength(tide.units) * 3, 'a beast tide');
  faction.activity = 'under siege';
  if (faction.population <= 0 || faction.coreDown || !state.buildings.some((b) => b.owner === tide.targetId && b.type === 'core')) {
    destroyFaction(state, tide.targetId, 'a beast tide');
    endTide(state, tide, 'overrun');
  } else if (++tide.rounds > 12) {
    announce(state, `The tide at ${FACTIONS[tide.targetId].name} disperses, leaving ruins`, 'info');
    endTide(state, tide, 'dispersed');
  }
}

export function updateTides(state, dt) {
  for (const tide of [...state.tides]) {
    tide.age += dt;
    const target = settlementById(state, tide.targetId);
    if (!target) {
      // Its objective is gone: pick another, or break up.
      const next = !tide.materialized && chooseTarget(state, tide, [tide.targetId]);
      if (next) { tide.targetId = next.id; tide.state = 'march'; announce(state, `A beast tide turns toward ${next.name}`, 'danger'); }
      else endTide(state, tide, 'dispersed');
      continue;
    }
    const watched = tide.targetId === 'player' || distance(state.player, target) < 1100;

    if (tide.materialized) {
      const members = state.creatures.filter((c) => c.tideId === tide.id);
      if (!members.length) { endTide(state, tide, 'repelled'); continue; }
      tide.x = members.reduce((s, c) => s + c.x, 0) / members.length;
      tide.y = members.reduce((s, c) => s + c.y, 0) / members.length;
      tide.strength = tideStrength(members.map((c) => c.type));
      if (distance(tide, target) < ARRIVAL) tide.state = 'assault';
      // Killing the leader breaks the formation: half the tide scatters.
      if (!tide.broken && !members.some((c) => c.isLeader) && tide.total > 4) {
        tide.broken = true;
        scatter(state, tide, 0.5);
        announce(state, `${CREATURES[tide.leader].name} is dead: the tide breaks, half of it scatters`, 'good');
      }
      if (tide.state === 'assault') tide.timer += dt;
      // Still standing after three minutes of assault: the tide gives up.
      if (tide.timer > 180) endTide(state, tide, tide.targetId === 'player' ? 'repelled' : 'dispersed');
      continue;
    }

    if (distance(state.player, tide) < 560) { materialize(state, tide); continue; }
    if (tide.state === 'march') {
      stepToward(tide, target, tide.speed * dt);
      if (distance(tide, target) <= ARRIVAL) {
        tide.state = 'assault';
        tide.rounds = 0;
        if (watched) materialize(state, tide);
        else announce(state, `A beast tide is assaulting the ${FACTIONS[tide.targetId].name}`, 'danger');
      }
    } else if (watched) {
      materialize(state, tide);
    } else {
      tide.timer += dt;
      if (tide.timer >= 5) { tide.timer = 0; assaultRound(state, tide); }
    }
  }
}

/** One world tick (5 s). */
export function directTides(state) {
  const director = state.tideDirector;
  if (state.time < director.nextAt || state.tides.length >= 2) return;
  const region = pickOrigin(state);
  if (region < 0) return;
  if (formTide(state, region)) director.nextAt = state.time + randomRange(state, 170, 240);
}

export function tideOnKill(state, creature, source) {
  const tide = state.tides.find((t) => t.id === creature.tideId);
  if (tide && source === 'player') tide.playerKills++;
}

export function lureBlocker(state, tide) {
  if (!tide) return 'No tide to redirect';
  if (!(state.player.inventory.horde_lure > 0)) return 'Needs a Horde Lure (3 mutagen, 3 raw meat, 2 fuel)';
  if (tide.lured) return 'This tide already ignores lures';
  if (tide.materialized && distance(state.player, tide) > 700) return 'Get closer to the tide';
  if (!chooseTarget(state, tide, [tide.targetId, 'player'])) return 'No other target within reach';
  return null;
}

/** Spend a lure. Disaster tides only split; a settlement you aim it at may trace it to you. */
export function useLure(state, tide) {
  if (lureBlocker(state, tide)) return false;
  const next = chooseTarget(state, tide, [tide.targetId, 'player']);
  state.player.inventory.horde_lure--;
  if (!state.player.inventory.horde_lure) delete state.player.inventory.horde_lure;
  const wasMaterial = tide.materialized;
  if (wasMaterial) {
    tide.units = state.creatures.filter((c) => c.tideId === tide.id).map((c) => c.type);
    state.creatures = state.creatures.filter((c) => c.tideId !== tide.id);
    tide.materialized = false;
  }
  tide.lured = true;
  let diverted = tide;
  if (tide.rank === 'A') {
    const half = tide.units.filter((type, i) => i % 2 === 0 && type !== tide.leader);
    tide.units = tide.units.filter((type, i) => !(i % 2 === 0 && type !== tide.leader));
    diverted = { ...tide, id: newId(state), units: half, total: half.length, rank: tideRank(half), strength: tideStrength(half), leader: half[0], materialized: false };
    state.tides.push(diverted);
    announce(state, `The Disaster leader ignores the lure: only ${half.length} creatures turn away`, 'danger');
  }
  diverted.targetId = next.id;
  diverted.state = 'march';
  diverted.why = 'lured';
  diverted.speed = MARCH_SPEED;
  state.stats.tidesRedirected++;
  state.settlement.activity += 3;
  announce(state, `Lure sounds: ${diverted.units.length} creatures turn toward ${next.name}`, 'tide');
  if (state.factions[next.id] && chance(state, 0.6)) {
    changeRelation(state, next.id, -40);
    announce(state, `${FACTIONS[next.id].name} traced the lure to you. Relation -40`, 'danger');
  }
  return true;
}

export const tideSummary = (state, tide) => ({
  target: tide.targetId === 'player' ? 'YOUR SETTLEMENT' : FACTIONS[tide.targetId].name,
  count: tideCount(state, tide), leader: CREATURES[tide.leader]?.name ?? 'none',
  eta: tideEta(state, tide),
});
