// Shared test set-ups. They place real buildings with the same function the player uses.
import { createState } from '../game/src/core/gameState.js';
import { addBuilding } from '../game/src/settlement/baseBuilding.js';
import { updateTier } from '../game/src/settlement/settlementProduction.js';
import { stepSimulation, idleIntent } from '../game/src/core/simulation.js';
import { WALL_PLAN } from '../game/src/demo/autoplayCampaign.js';
import { TILE } from '../game/src/core/mathUtils.js';

export function fortifiedState({ seed = 7, towers = 2, traps = 4, arrows = 120, population = 4, walls = true } = {}) {
  const state = createState(seed);
  const tx = Math.floor(state.player.x / TILE) - 1, ty = Math.floor(state.player.y / TILE) - 3;
  addBuilding(state, 'core', tx, ty, 'player');
  if (walls) for (const [dx, dy, type] of WALL_PLAN) addBuilding(state, type, tx + dx, ty + dy, 'player');
  addBuilding(state, 'workbench', tx + 3, ty, 'player');
  addBuilding(state, 'collector', tx - 3, ty - 2, 'player');
  [[-5, -5], [4, -5], [-5, 4], [4, 4]].slice(0, towers).forEach(([dx, dy]) => addBuilding(state, 'tower', tx + dx, ty + dy, 'player'));
  for (let i = 0; i < traps; i++) addBuilding(state, 'trap', tx - 2 + i * 2, ty + 9, 'player');
  state.settlement.population = population;
  state.settlement.stock = { arrow: arrows, berries: 60, clean_water: 60 };
  updateTier(state);
  return state;
}

export function run(state, seconds, intent = () => idleIntent()) {
  for (let i = 0; i < seconds * 30; i++) stepSimulation(state, intent(state, i));
}
