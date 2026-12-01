// Which settlement a tide walks to: a deterministic, explainable score.
import { FACTIONS } from '../data/factions.js';
import { distance } from '../core/mathUtils.js';
import { coreOf } from '../survivor/inventory.js';
import { contaminationAt } from '../world/contamination.js';

/** Every living settlement, the player's included, in one shape. */
export function settlements(state) {
  const list = [];
  const core = coreOf(state);
  if (core) {
    list.push({
      id: 'player', name: 'Your Settlement', x: core.x, y: core.y,
      population: state.settlement.population + 3,
      buildings: state.buildings.filter((b) => b.owner === 'player').length,
      noise: state.settlement.noise, activity: state.settlement.activity,
      recentlyHit: state.settlement.recentlyHit ?? 0,
    });
  }
  for (const [id, f] of Object.entries(state.factions)) {
    if (!f.alive) continue;
    list.push({
      id, name: FACTIONS[id].name, x: f.x, y: f.y, population: f.population,
      buildings: state.buildings.filter((b) => b.owner === id).length,
      noise: f.level, activity: f.level, recentlyHit: f.recentlyHit ?? 0,
    });
  }
  return list;
}

export const settlementById = (state, id) => settlements(state).find((s) => s.id === id) ?? null;

export function scoreSettlement(state, from, s) {
  const parts = {
    population: s.population * 2.5,
    structures: s.buildings * 1.2,
    noise: s.noise * 7,
    activity: Math.min(20, s.activity) * 2,
    contamination: contaminationAt(state, s.x, s.y) * 0.5,
  };
  const attraction = 15 + Object.values(parts).reduce((a, b) => a + b, 0);
  const proximity = 1 / (1 + distance(from, s) / 1100);
  // Freshly founded or freshly hit settlements are almost scentless for a while.
  const fatigue = s.recentlyHit > state.time ? 0.08 : 1;
  return { score: attraction * proximity * fatigue, parts, proximity };
}

export function chooseTarget(state, from, exclude = []) {
  let best = null;
  const open = settlements(state).filter((s) => !exclude.includes(s.id));
  // Beasts leave a freshly raided place alone while anything else is on offer.
  const rested = open.filter((s) => !(s.recentlyHit > state.time) && !state.tides.some((t) => t.targetId === s.id));
  for (const s of rested.length ? rested : open) {
    const result = scoreSettlement(state, from, s);
    if (!best || result.score > best.score) {
      const top = Object.entries(result.parts).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => k);
      best = { ...s, score: result.score, why: `${top.join(' + ')}, ${Math.round(distance(from, s) / 32)} tiles away` };
    }
  }
  return best;
}
