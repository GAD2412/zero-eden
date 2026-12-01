// Each faction turn: produce, eat, grow or starve, build, arm, research and trade with
// neighbours. Every number moves because of another number.
import { FACTIONS } from '../data/factions.js';
import { chance } from '../core/random.js';
import { announce } from '../core/events.js';
import { contaminationAt } from '../world/contamination.js';
import { biomeAt } from '../world/terrain.js';
import { addLevelBuildings, mendWall, destroyFaction } from './factionSettlements.js';

export const FACTION_TURN = 20;
// Below 1 / 0.95 net rate a settlement slowly starves unless it trades or raids.
const BIOME_FARMING = { greenwood: 1.2, desert: 0.82, city: 0.95, marsh: 0.9, ridge: 0.95, deadzone: 0.7 };

export function createFactionRelations() {
  const ids = Object.keys(FACTIONS);
  const table = Object.fromEntries(ids.map((a) => [a, Object.fromEntries(ids.filter((b) => b !== a).map((b) => [b, 0]))]));
  const set = (a, b, v) => { table[a][b] = v; table[b][a] = v; };
  for (const id of ids) if (id !== 'raiders') set('raiders', id, -45);
  set('covenant', 'wanderers', 35);
  set('vanguard', 'nova', 15);
  set('vanguard', 'raiders', -65);
  set('covenant', 'nova', -10);
  return table;
}

export function shiftFactionRelation(state, a, b, delta) {
  const value = Math.max(-100, Math.min(100, state.factionRelations[a][b] + delta));
  const before = state.factionRelations[a][b];
  state.factionRelations[a][b] = value;
  state.factionRelations[b][a] = value;
  if (before < 60 && value >= 60) announce(state, `ALLIANCE: ${FACTIONS[a].name} and ${FACTIONS[b].name}`, 'info');
}

export function sustainability(faction) {
  return Math.min(faction.stock.food, faction.stock.water) / Math.max(1, faction.population);
}

function takeTurn(state, id, faction) {
  const spec = FACTIONS[id];
  const farming = BIOME_FARMING[biomeAt(state.seed, faction.x, faction.y)];
  const polluted = contaminationAt(state, faction.x, faction.y) > 50 ? 0.85 : 1;
  const weather = state.weather.type === 'drought' ? 0.55 : state.weather.type === 'rain' ? 1.5 : 1;
  const people = faction.population;
  const stock = faction.stock;

  stock.food += people * spec.rates.food * farming * polluted;
  stock.water += people * spec.rates.water * weather * polluted;
  stock.materials += people * spec.rates.materials * 0.8;
  stock.food -= people * 0.95;
  stock.water -= people * 0.95;
  let activity = 'producing';

  if (stock.food < 0 || stock.water < 0) {
    const losses = stock.food < 0 && stock.water < 0 ? 2 : 1;
    faction.population = Math.max(0, faction.population - losses);
    activity = stock.food < 0 ? 'starving' : 'parched';
  }
  stock.food = Math.max(0, Math.min(400, stock.food));
  stock.water = Math.max(0, Math.min(400, stock.water));

  if (sustainability(faction) > 6 && faction.population < 8 + faction.level * 5 && chance(state, 0.4)) {
    faction.population++;
    activity = 'growing';
  }
  if (faction.level < 5 && stock.materials >= 75 * faction.level && chance(state, 0.35)) {
    stock.materials -= 75 * faction.level;
    faction.level++;
    faction.defense += 22;
    addLevelBuildings(state, id, faction, faction.level);
    activity = 'expanding';
    announce(state, `The ${spec.name} reached settlement level ${faction.level}`, 'info');
  }
  if (stock.materials >= 30 && faction.defense < faction.level * 45) {
    stock.materials -= 18;
    faction.defense += 7;
    mendWall(state, id, faction);
    activity = 'fortifying';
  }
  const damaged = state.buildings.find((b) => b.owner === id && b.hp < b.maxHp);
  if (damaged && stock.materials >= 4) {
    stock.materials -= 4;
    damaged.hp = Math.min(damaged.maxHp, damaged.hp + damaged.maxHp * 0.5);
  }
  if (faction.military < Math.floor(faction.population * 0.7) && stock.food > 25) {
    faction.military++;
    stock.food -= 8;
  }
  if (stock.materials > 12) faction.tech += id === 'nova' ? 0.3 : 0.08;
  faction.military = Math.min(faction.military, faction.population);
  faction.activity = activity;
  if (faction.population <= 0) destroyFaction(state, id, 'starvation');
}

/** Friendly neighbours swap surplus for shortage: stock moves, nothing is created. */
function tradeBetweenFactions(state) {
  const alive = Object.keys(state.factions).filter((id) => state.factions[id].alive);
  for (const a of alive) {
    const giver = state.factions[a];
    for (const resource of ['food', 'water']) {
      if (giver.stock[resource] < giver.population * 9) continue;
      const b = alive.find((o) => o !== a && state.factionRelations[a][o] >= 0 && state.factions[o].stock[resource] < state.factions[o].population * 3 && state.factions[o].stock.materials >= 15);
      if (!b) continue;
      const receiver = state.factions[b];
      const amount = Math.min(30, giver.stock[resource] - giver.population * 6);
      giver.stock[resource] -= amount;
      receiver.stock[resource] += amount;
      const price = Math.min(receiver.stock.materials, amount * 0.6);
      receiver.stock.materials -= price;
      giver.stock.materials += price;
      shiftFactionRelation(state, a, b, 4);
      giver.activity = 'trading';
      receiver.activity = 'trading';
    }
  }
}

export function factionTurn(state) {
  for (const [id, faction] of Object.entries(state.factions)) if (faction.alive) takeTurn(state, id, faction);
  tradeBetweenFactions(state);
}
