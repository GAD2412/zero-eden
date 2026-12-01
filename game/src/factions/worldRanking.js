// Power and territory, always computed from what each settlement actually has right now.
import { FACTIONS } from '../data/factions.js';
import { ITEMS } from '../data/items.js';
import { REGIONS, REGION_SIZE, regionCenter, distance } from '../core/mathUtils.js';
import { coreOf } from '../survivor/inventory.js';
import { sustainability } from './factionEconomy.js';

export const territoryRadius = (level) => 220 + level * 130;

/** Region index -> owner id, nearest claim wins; destroyed settlements claim nothing. */
export function territoryMap(state) {
  const claims = Object.entries(state.factions).filter(([, f]) => f.alive).map(([id, f]) => ({ id, x: f.x, y: f.y, r: territoryRadius(f.level) }));
  const core = coreOf(state);
  if (core) claims.push({ id: 'player', x: core.x, y: core.y, r: territoryRadius(state.settlement.tier) });
  const owners = new Array(REGIONS * REGIONS).fill(null);
  for (let i = 0; i < owners.length; i++) {
    const c = regionCenter(i);
    let best = Infinity;
    for (const claim of claims) {
      const reach = distance(c, claim) - claim.r;
      if (reach <= REGION_SIZE / 2 && reach < best) { best = reach; owners[i] = claim.id; }
    }
  }
  return owners;
}

function playerEntry(state, territory) {
  const s = state.settlement;
  const mine = state.buildings.filter((b) => b.owner === 'player');
  const defense = Math.round(mine.reduce((sum, b) => sum + (b.type === 'turret' ? 35 : b.type === 'tower' ? 20 : b.type === 'trap' ? 4 : b.type === 'gate' || b.type.endsWith('wall') ? b.maxHp / 80 : 0), 0));
  const weapon = ITEMS[state.player.equipment.weapon]?.damage ?? 4;
  const stock = Object.values(s.stock).reduce((a, b) => a + b, 0);
  const achievements = state.stats.tidesSurvived * 40 + state.stats.tidesHelped * 25 + state.stats.kills.B * 15 + state.stats.kills.A * 60 + state.stats.kills.S * 300;
  const parts = {
    population: (s.population + 1) * 10,
    level: s.tier * 60,
    defense,
    military: Math.round(s.population * 4 + weapon),
    technology: state.research.done.length * 25,
    supplies: Math.round(Math.min(120, stock * 0.3)),
    territory: territory * 4,
    achievements,
  };
  return { id: 'player', name: 'Your Settlement', color: '#ffd27a', alive: !!coreOf(state), parts, population: s.population + 1, level: s.tier, defense, territory };
}

function factionEntry(id, f, territory) {
  const parts = {
    population: f.population * 10,
    level: f.level * 60,
    defense: Math.round(f.defense),
    military: f.military * 8,
    technology: Math.round(f.tech * 12),
    supplies: Math.round(Math.min(120, sustainability(f) * 4 + f.stock.materials * 0.2)),
    territory: territory * 4,
    achievements: 0,
  };
  return { id, name: FACTIONS[id].name, color: FACTIONS[id].color, alive: f.alive, parts, population: f.population, level: f.level, defense: Math.round(f.defense), territory };
}

export function worldRanking(state) {
  const owners = territoryMap(state);
  const held = (id) => owners.filter((o) => o === id).length;
  const list = [playerEntry(state, held('player')), ...Object.entries(state.factions).map(([id, f]) => factionEntry(id, f, held(id)))];
  for (const entry of list) entry.power = entry.alive ? Object.values(entry.parts).reduce((a, b) => a + b, 0) : 0;
  return list.sort((a, b) => b.power - a.power);
}

export function updateRanking(state) {
  const rank = worldRanking(state).findIndex((e) => e.id === 'player') + 1;
  if (coreOf(state)) {
    if (state.stats.rank && rank < state.stats.rank) state.log.push({ time: state.time, text: `World ranking up: #${rank}`, kind: 'good' });
    state.stats.bestRank = Math.min(state.stats.bestRank, rank);
  }
  state.stats.rank = rank;
}
