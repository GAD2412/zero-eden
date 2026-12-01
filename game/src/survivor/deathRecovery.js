// Death costs something and never ends a campaign by itself (except in hardcore).
// At home: a share of carried supplies is lost. Away: supplies drop into one recoverable cache.
import { ITEMS } from '../data/items.js';
import { FACTIONS } from '../data/factions.js';
import { CREATURES } from '../data/creatures.js';
import { WORLD_SIZE, distance } from '../core/mathUtils.js';
import { announce, playSound } from '../core/events.js';
import { BUILD_RADIUS, coreOf, removeItem, addItem } from './inventory.js';
import { endCampaign } from '../campaign/victorySummary.js';

const DROPPABLE = new Set(['resource', 'food', 'drink', 'med', 'ammo']);

export function respawnPoint(state) {
  const core = coreOf(state);
  const besieged = core && state.creatures.filter((c) => c.tideId && distance(c, core) < 420).length > 2;
  if (core && !besieged) {
    const bed = state.buildings.find((b) => b.owner === 'player' && b.type === 'bedroll');
    return { x: (bed ?? core).x, y: (bed ?? core).y + 40, where: bed ? 'your bedroll' : 'your Settlement Core' };
  }
  const ally = Object.entries(state.factions).find(([, f]) => f.alive && f.alliance);
  if (ally) return { x: ally[1].x, y: ally[1].y + 120, where: `refuge with the ${FACTIONS[ally[0]].name}` };
  return { ...state.startPoint, where: besieged ? 'the old clearing (your home is under siege)' : 'the old clearing' };
}

export function killPlayer(state, cause) {
  const p = state.player;
  if (state.status !== 'playing' && state.status !== 'endless') return;
  state.stats.deaths++;
  playSound(state, 'death');
  if (state.hardcore) {
    p.health = 0;
    endCampaign(state, false, `You died of ${cause}. Hardcore mode allows no second life.`);
    return;
  }
  const core = coreOf(state);
  const atHome = !!core && distance(core, p) <= BUILD_RADIUS;
  const spawn = respawnPoint(state);
  let lost = 0;
  if (atHome) {
    for (const [id, n] of Object.entries(p.inventory)) {
      if (!DROPPABLE.has(ITEMS[id].kind) || ITEMS[id].rarity === 'unique') continue;
      const penalty = Math.floor(n * 0.2);
      removeItem(p.inventory, id, penalty);
      lost += penalty;
    }
    announce(state, `You fell to ${cause}. Woke at ${spawn.where}; ${lost} supplies spoiled.`, 'danger');
  } else {
    const cache = { x: p.x, y: p.y, items: {}, label: 'Your lost pack' };
    for (const [id, n] of Object.entries(p.inventory)) {
      if (!DROPPABLE.has(ITEMS[id].kind) || ITEMS[id].rarity === 'unique') continue;
      removeItem(p.inventory, id, n);
      addItem(cache.items, id, n);
      lost += n;
    }
    if (lost > 0) state.caches.push(cache);
    announce(state, `You fell to ${cause}. ${lost} supplies lie where you died. Woke at ${spawn.where}.`, 'danger');
  }
  p.x = Math.min(WORLD_SIZE - 40, spawn.x);
  p.y = Math.min(WORLD_SIZE - 40, spawn.y);
  // A respawn point is safe: predators that settled around it have moved on.
  state.creatures = state.creatures.filter((c) => c.tideId || c.type === 'titan' || CREATURES[c.type].damage === 0 || distance(c, p) > 520);
  p.health = 70;
  p.hunger = Math.max(p.hunger, 45);
  p.thirst = Math.max(p.thirst, 45);
  p.contamination = Math.min(p.contamination, 35);
  p.stamina = 100;
  p.invulnerable = 4;
  state.time += 20;
  // Whatever was chasing you loses the scent.
  for (const c of state.creatures) if (!c.tideId) c.aggro = 0;
}
