// One fixed step of the whole world. Frame systems run every step; world systems every 5 s;
// faction turns every 20 s. No DOM here: tests drive exactly what the browser drives.
import { updateWeather } from '../world/dayNightWeather.js';
import { updateContamination } from '../world/contamination.js';
import { updateSurvival } from '../survivor/survivalNeeds.js';
import { movePlayer, attack, interact, markExplored, regrowNodes } from '../survivor/playerActions.js';
import { updateCreatures } from '../creatures/creatureBehaviors.js';
import { updateEvolution } from '../creatures/creatureEvolution.js';
import { repopulate } from '../creatures/spawning.js';
import { updateProjectiles } from '../combat/combat.js';
import { updateDefenses } from '../settlement/defenses.js';
import { updateSettlement } from '../settlement/settlementProduction.js';
import { updateTides, directTides } from '../tide/beastTide.js';
import { factionTurn, FACTION_TURN } from '../factions/factionEconomy.js';
import { considerRaids, updateParties } from '../factions/factionConflict.js';
import { updateAid, updateRaiding } from '../factions/diplomacy.js';
import { updateRanking } from '../factions/worldRanking.js';
import { updateCampaign } from '../campaign/campaignStages.js';
import { updateBloom, updateSurge } from '../campaign/cataclysm.js';
import { updateWorldEvents } from '../campaign/worldEvents.js';

export const STEP = 1 / 30;
const WORLD_TICK = 5;

export const idleIntent = () => ({ moveX: 0, moveY: 0, run: false, attack: false, interact: false, aimX: 0, aimY: 0 });

export function worldTick(state) {
  updateContamination(state);
  updateEvolution(state);
  updateSettlement(state);
  repopulate(state);
  regrowNodes(state);
  directTides(state);
  updateWorldEvents(state);
  updateBloom(state);
  updateRanking(state);
}

export function stepSimulation(state, intent = idleIntent(), dt = STEP) {
  if (state.status !== 'playing' && state.status !== 'endless') return;
  state.dt = dt;
  state.time += dt;
  const p = state.player;
  p.cooldown = Math.max(0, p.cooldown - dt);
  p.swing = Math.max(0, p.swing - dt);
  p.hurt = Math.max(0, p.hurt - dt);
  p.invulnerable = Math.max(0, p.invulnerable - dt);

  movePlayer(state, intent, dt);
  if (intent.attack) attack(state, intent.aimX, intent.aimY);
  if (intent.interact) interact(state);
  updateSurvival(state, dt);
  updateCreatures(state, dt);
  updateDefenses(state, dt);
  updateProjectiles(state, dt);
  updateTides(state, dt);
  updateParties(state, dt);
  updateAid(state, dt);
  updateRaiding(state);
  updateSurge(state, dt);
  updateWeather(state);

  state.clocks.world += dt;
  if (state.clocks.world >= WORLD_TICK) {
    state.clocks.world -= WORLD_TICK;
    worldTick(state);
    markExplored(state);
    updateCampaign(state);
  }
  state.clocks.faction += dt;
  if (state.clocks.faction >= FACTION_TURN) {
    state.clocks.faction -= FACTION_TURN;
    factionTurn(state);
    considerRaids(state);
  }

  for (const list of [state.floaters, state.bursts]) {
    for (let i = list.length - 1; i >= 0; i--) if ((list[i].life -= dt) <= 0) list.splice(i, 1);
  }
  if (state.banner && state.time > state.banner.until) state.banner = null;
}
