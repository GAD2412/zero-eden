// Six stages of objectives, each read from real state. Once met, an objective stays met.
import { announce, playSound } from '../core/events.js';
import { coreOf } from '../survivor/inventory.js';

const owns = (s, type, n = 1) => s.buildings.filter((b) => b.owner === 'player' && b.type === type).length >= n;
const walls = (s) => s.buildings.filter((b) => b.owner === 'player' && (b.type === 'wall' || b.type === 'stone_wall' || b.type === 'gate')).length;
const has = (s, id) => (s.player.inventory[id] ?? 0) > 0;
const objective = (id, text, test) => ({ id, text, test });

export const STAGES = [
  { name: 'I · Awakening', goals: [
    objective('drink', 'Drink water (E at a pond, then hotbar)', (s) => s.stats.drinks > 0),
    objective('axe', 'Craft a Stone Axe (C)', (s) => has(s, 'stone_axe') || s.stats.crafted >= 3),
    objective('core', 'Found a settlement: place a Core (B)', (s) => !!coreOf(s)),
  ] },
  { name: 'II · Survival', goals: [
    objective('bench', 'Build a Workbench and Rain Collector', (s) => owns(s, 'workbench') && owns(s, 'collector')),
    objective('wall6', 'Raise 6 walls', (s) => walls(s) >= 6),
    objective('farm', 'Grow food: build a Farm', (s) => owns(s, 'farm')),
    objective('tier3', 'Reach tier 3: Settlement', (s) => s.stats.highestTier >= 3),
  ] },
  { name: 'III · Evolution', goals: [
    objective('rankc', 'Kill a rank C creature or higher', (s) => s.stats.kills.C + s.stats.kills.B + s.stats.kills.A > 0),
    objective('coreitem', 'Obtain a Mutation Core', (s) => has(s, 'core') || (s.settlement.stock.core ?? 0) > 0),
    objective('study', 'Complete a research project (R)', (s) => s.research.done.length > 0),
  ] },
  { name: 'IV · Dominion', goals: [
    objective('trade', 'Trade twice with factions (F)', (s) => s.stats.trades >= 2),
    objective('ally', 'Form an alliance or help a faction', (s) => s.stats.alliances > 0 || Object.keys(s.stats.factionsHelped).length > 0),
    objective('tier4', 'Reach tier 4: Fortress', (s) => s.stats.highestTier >= 4),
  ] },
  { name: 'V · Beast Tide', goals: [
    objective('tide', 'Survive or break a beast tide', (s) => s.stats.tidesSurvived + s.stats.tidesHelped > 0),
    objective('disaster', 'Defeat a Disaster (rank A) tide or creature', (s) => s.stats.disasterTidesSurvived > 0 || s.stats.kills.A > 0),
  ] },
  { name: 'VI · Cataclysm', goals: [
    objective('titan', 'Slay the Genesis Titan in the Dead Zone', (s) => s.titanDefeated),
    objective('stabilizer', 'Forge the Stabilizer (Evolution Lab)', (s) => has(s, 'stabilizer') || !!s.surge || s.status === 'victory'),
    objective('hold', 'Activate it and hold your core', (s) => s.status === 'victory'),
  ] },
];

export function currentStage(state) {
  const index = STAGES.findIndex((stage) => !stage.goals.every((g) => state.objectives[g.id]));
  return index < 0 ? STAGES.length - 1 : index;
}

export function nextGoal(state) {
  return STAGES[currentStage(state)].goals.find((g) => !state.objectives[g.id]) ?? null;
}

export function updateCampaign(state) {
  const before = currentStage(state);
  for (const stage of STAGES) {
    for (const goal of stage.goals) {
      if (state.objectives[goal.id] || !goal.test(state)) continue;
      state.objectives[goal.id] = true;
      announce(state, `Objective complete: ${goal.text}`, 'info');
    }
  }
  const after = currentStage(state);
  if (after > before) {
    announce(state, `STAGE ${STAGES[after].name.toUpperCase()}`, 'good');
    playSound(state, 'tier');
  }
}
