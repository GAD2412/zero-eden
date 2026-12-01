// Rival settlements are real buildings on the map: laid out from their level, grown with
// materials, repaired, and gone for good once their core falls.
import { FACTIONS } from '../data/factions.js';
import { TILE, WORLD_SIZE } from '../core/mathUtils.js';
import { announce, burst } from '../core/events.js';
import { addBuilding, buildingOnTile } from '../settlement/baseBuilding.js';
import { addItem } from '../survivor/inventory.js';

const WALL_RADIUS = 6;
const LEVEL_EXTRAS = {
  1: [['storage', -3, -3], ['collector', 2, -3], ['campfire', -3, 2], ['bedroll', 2, 2]],
  2: [['farm', -3, 0], ['workbench', 3, 0], ['tower', 3, -4]],
  3: [['furnace', 0, -4], ['tower', -5, 3], ['bedroll', 0, 3]],
  4: [['turret', 4, 3], ['research', -5, -5], ['generator', 2, 3]],
  5: [['turret', -2, 4], ['decon', 3, 2]],
};

export function layoutFactionSettlement(state, id, faction) {
  const cx = Math.floor(faction.x / TILE) - 1, cy = Math.floor(faction.y / TILE) - 1;
  faction.tx = cx;
  faction.ty = cy;
  const core = addBuilding(state, 'core', cx, cy, id);
  // Rivals have had years to dig in.
  core.hp = core.maxHp = core.maxHp * 2;
  for (let level = 1; level <= faction.level; level++) addLevelBuildings(state, id, faction, level);
  const wallType = faction.level >= 3 ? 'stone_wall' : 'wall';
  for (const [dx, dy] of wallRing()) {
    if (!buildingOnTile(state, cx + dx, cy + dy)) addBuilding(state, dx === 0 && dy > 0 ? 'gate' : wallType, cx + dx, cy + dy, id);
  }
}

function wallRing() {
  const ring = [];
  for (let d = -WALL_RADIUS; d <= WALL_RADIUS; d++) ring.push([d, -WALL_RADIUS], [d, WALL_RADIUS]);
  for (let d = -WALL_RADIUS + 1; d < WALL_RADIUS; d++) ring.push([-WALL_RADIUS, d], [WALL_RADIUS, d]);
  return ring;
}

export function addLevelBuildings(state, id, faction, level) {
  for (const [type, dx, dy] of LEVEL_EXTRAS[level] ?? []) {
    if (!buildingOnTile(state, faction.tx + dx, faction.ty + dy)) addBuilding(state, type, faction.tx + dx, faction.ty + dy, id);
  }
}

/** Rebuild one missing wall segment; used when a faction spends materials on defence. */
export function mendWall(state, id, faction) {
  for (const [dx, dy] of wallRing()) {
    if (buildingOnTile(state, faction.tx + dx, faction.ty + dy)) continue;
    addBuilding(state, faction.level >= 3 ? 'stone_wall' : 'wall', faction.tx + dx, faction.ty + dy, id);
    return true;
  }
  return false;
}

export function destroyFaction(state, id, cause) {
  const faction = state.factions[id];
  if (!faction.alive) return;
  faction.alive = false;
  faction.alliance = false;
  faction.activity = `destroyed by ${cause}`;
  faction.destroyedAt = state.time;
  const loot = {};
  addItem(loot, 'scrap', Math.min(60, Math.floor(faction.stock.materials * 0.25)));
  addItem(loot, 'metal', Math.min(20, Math.floor(faction.stock.materials * 0.08)));
  addItem(loot, 'ration', Math.min(15, Math.floor(faction.stock.food * 0.1)));
  addItem(loot, 'clean_water', Math.min(15, Math.floor(faction.stock.water * 0.1)));
  if (faction.tech >= 4) addItem(loot, 'core', 1);
  for (const key of Object.keys(loot)) if (!loot[key]) delete loot[key];
  state.caches.push({ x: faction.x, y: faction.y + 60, items: loot, label: `Ruins of the ${FACTIONS[id].name}` });
  faction.stock = { food: 0, water: 0, materials: 0 };
  faction.population = 0;
  faction.military = 0;
  faction.defense = 0;
  // The shell stays as broken walls; the core and everything that worked is gone.
  const shell = state.buildings.filter((b) => b.owner === id && (b.type === 'wall' || b.type === 'stone_wall'));
  state.buildings = state.buildings.filter((b) => b.owner !== id || (shell.includes(b) && shell.indexOf(b) % 3 === 0));
  state.buildingVersion++;
  state.people = state.people.filter((p) => p.faction !== id);
  state.parties = state.parties.filter((p) => p.from !== id);
  state.stats.factionsFallen.push(id);
  burst(state, faction.x, faction.y, '#ff8844', 40);
  announce(state, `SETTLEMENT DESTROYED: the ${FACTIONS[id].name} fell to ${cause}`, 'danger');
}

export function createFactions() {
  return Object.fromEntries(Object.entries(FACTIONS).map(([id, f]) => [id, {
    x: Math.round((f.home[0] * WORLD_SIZE) / TILE) * TILE,
    y: Math.round((f.home[1] * WORLD_SIZE) / TILE) * TILE,
    alive: true, population: f.pop, level: f.level, defense: f.defense, military: f.military, tech: f.tech,
    stock: { ...f.stock }, relation: f.relation, alliance: false, activity: 'settling', cooldown: {}, request: null,
  }]));
}
