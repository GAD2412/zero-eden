// The single persistent world. Plain JSON, so saving is serialising it.
import { generateWorld } from '../world/worldGeneration.js';
import { createRegions } from '../world/contamination.js';
import { createFactions } from '../factions/factionSettlements.js';
import { createFactionRelations } from '../factions/factionEconomy.js';
import { createTideDirector } from '../tide/beastTide.js';
import { announce } from './events.js';

export const SAVE_VERSION = 3;

export function createState(seed = 1, { hardcore = false } = {}) {
  const state = {
    version: SAVE_VERSION, seed: seed >>> 0, rng: seed >>> 0, time: 0, dt: 0, lastId: 0, hardcore,
    status: 'playing', summary: null,
    player: {
      x: 0, y: 0, facing: 0, health: 100, hunger: 80, thirst: 70, stamina: 100, contamination: 0,
      inventory: { berries: 4, clean_water: 2, bandage: 1 }, equipment: { weapon: null, armor: null, boots: null, gadget: null },
      cooldown: 0, swing: 0, hurt: 0, noise: 0, invulnerable: 0, moving: false, running: false,
    },
    nodes: [], creatures: [], buildings: [], buildingVersion: 0, people: [], caches: [], projectiles: [],
    floaters: [], bursts: [], sounds: [], log: [], banner: null,
    settlement: { stock: {}, population: 0, tier: 0, activity: 0, noise: 0, rates: { water: 0, food: 0, research: 0 }, power: { supply: 0, demand: 0 } },
    factions: createFactions(), factionRelations: createFactionRelations(), parties: [],
    tides: [], tideDirector: createTideDirector(),
    weather: { type: 'clear', until: 70 },
    research: { points: 0, done: [] },
    discovered: { regions: {}, creatures: {} },
    objectives: {},
    stats: {
      kills: { E: 0, D: 0, C: 0, B: 0, A: 0, S: 0 }, gathered: 0, crafted: 0, built: 0, drinks: 0, trades: 0, alliances: 0, deaths: 0,
      tidesSurvived: 0, tidesHelped: 0, tidesRedirected: 0, disasterTidesSurvived: 0, evolutionsSeen: 0, buildingsLost: 0, settlementsLost: 0,
      raidsRepelled: 0, raidsLaunched: 0, aidReceived: 0, highestTier: 0, rank: 6, bestRank: 6, factionsHelped: {}, factionsFallen: [], rareFound: [],
    },
    bloom: 0, bloomHalted: false, titanDefeated: false, titanRewarded: false, surge: null,
    merchantUntil: 0, nextEventAt: 80, clocks: { world: 0, faction: 0 },
  };
  createRegions(state);
  generateWorld(state);
  announce(state, 'The Collapse took the cities. The contamination is still changing everything. Find water.', 'good');
  return state;
}
