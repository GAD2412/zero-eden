// Placing, upgrading, repairing, dismantling and wrecking structures. Rival settlements use the
// same building records (owner = faction id), so damage works identically everywhere.
import { BUILDINGS, TIERS } from '../data/buildings.js';
import { TILE, MAP_TILES, distance } from '../core/mathUtils.js';
import { announce, burst, newId, playSound } from '../core/events.js';
import { isWaterAt } from '../world/terrain.js';
import { modifier } from '../survivor/research.js';
import { BUILD_RADIUS, coreOf, canPay, payCost, describeCost, addItem } from '../survivor/inventory.js';
import { settlementLost } from './relocation.js';
import { updateTier } from './settlementProduction.js';

const caches = new WeakMap();

function occupancy(state) {
  let entry = caches.get(state);
  if (!entry || entry.version !== state.buildingVersion) {
    const tiles = new Map();
    for (const b of state.buildings) {
      const size = BUILDINGS[b.type].size;
      for (let y = b.ty; y < b.ty + size; y++) for (let x = b.tx; x < b.tx + size; x++) tiles.set(y * MAP_TILES + x, b);
    }
    entry = { version: state.buildingVersion, tiles };
    caches.set(state, entry);
  }
  return entry.tiles;
}

export const buildingOnTile = (state, tx, ty) => occupancy(state).get(ty * MAP_TILES + tx) ?? null;
export const buildingAt = (state, x, y) => buildingOnTile(state, Math.floor(x / TILE), Math.floor(y / TILE));

export function buildCost(state, type) {
  const scale = Math.max(0.3, 1 + modifier(state, 'buildCost'));
  return Object.fromEntries(Object.entries(BUILDINGS[type].cost).map(([id, n]) => [id, Math.max(1, Math.round(n * scale))]));
}

export function placementBlocker(state, type, tx, ty) {
  const spec = BUILDINGS[type];
  if (spec.minTier && state.settlement.tier < spec.minTier) return `Needs tier ${spec.minTier} (${TIERS[spec.minTier].name})`;
  const core = coreOf(state);
  if (type === 'core') {
    if (core) return 'You already have a core';
  } else if (!core) return 'Place a Settlement Core first';
  const center = { x: (tx + spec.size / 2) * TILE, y: (ty + spec.size / 2) * TILE };
  if (type !== 'core' && distance(center, core) > BUILD_RADIUS) return 'Outside your settlement radius';
  if (type === 'core' && Object.values(state.factions).some((f) => f.alive && distance(f, center) < 600)) return 'Too close to another settlement';
  for (let y = ty; y < ty + spec.size; y++) {
    for (let x = tx; x < tx + spec.size; x++) {
      if (x < 1 || y < 1 || x >= MAP_TILES - 1 || y >= MAP_TILES - 1) return 'Off the map';
      if (buildingOnTile(state, x, y)) return 'Occupied';
      if (isWaterAt(state.seed, (x + 0.5) * TILE, (y + 0.5) * TILE)) return 'Water';
    }
  }
  const half = (spec.size * TILE) / 2;
  if (spec.solid && Math.abs(state.player.x - center.x) < half + 8 && Math.abs(state.player.y - center.y) < half + 8) return 'You are standing there';
  const cost = buildCost(state, type);
  if (!canPay(state, cost)) return `Needs ${describeCost(cost)}`;
  return null;
}

export function structureHp(state, type, level, owner) {
  const research = owner === 'player' ? 1 + modifier(state, 'structureHp') : 1;
  return Math.round(BUILDINGS[type].hp * (level > 1 ? 1.5 : 1) * research);
}

/** Raw placement used by world generation and by the player after paying. */
export function addBuilding(state, type, tx, ty, owner) {
  const size = BUILDINGS[type].size;
  const hp = structureHp(state, type, 1, owner);
  const b = { id: newId(state), type, tx, ty, x: (tx + size / 2) * TILE, y: (ty + size / 2) * TILE, owner, level: 1, hp, maxHp: hp, cooldown: 0, flash: 0 };
  state.buildings.push(b);
  state.buildingVersion++;
  // Anything growing or lying under the footprint is cleared.
  const half = (size * TILE) / 2 + 6;
  state.nodes = state.nodes.filter((n) => Math.abs(n.x - b.x) > half || Math.abs(n.y - b.y) > half);
  return b;
}

export function placeBuilding(state, type, tx, ty) {
  if (placementBlocker(state, type, tx, ty)) return null;
  // The core is paid before it exists, so only the pack can pay for it.
  if (!payCost(state, buildCost(state, type))) return null;
  const b = addBuilding(state, type, tx, ty, 'player');
  state.stats.built++;
  state.settlement.activity += 1;
  if (type === 'core') {
    // The first settler has been following your fire.
    state.settlement.population = 1;
    state.settlement.ration = 0;
    state.settlement.shortage = 0;
    state.settlement.recentlyHit = state.time + 420;
    announce(state, 'Settlement founded. A survivor joins you. Its stock is shared; you wake here.', 'good');
  }
  updateTier(state);
  playSound(state, 'build');
  burst(state, b.x, b.y, '#d9b36c', 10);
  return b;
}

export function upgradeTarget(state, b) {
  const spec = BUILDINGS[b.type];
  if (spec.upgrade) {
    return { type: spec.upgrade, level: 1, cost: buildCost(state, spec.upgrade), minTier: BUILDINGS[spec.upgrade].minTier };
  }
  if (b.level >= 2 || b.type === 'trap') return null;
  const cost = Object.fromEntries(Object.entries(buildCost(state, b.type)).filter(([id]) => id !== 'core').map(([id, n]) => [id, Math.ceil(n * 0.8)]));
  return { type: b.type, level: 2, cost };
}

export function upgradeBuilding(state, b) {
  const target = upgradeTarget(state, b);
  if (!target || b.owner !== 'player') return false;
  if (target.minTier && state.settlement.tier < target.minTier) return false;
  if (!payCost(state, target.cost)) return false;
  b.type = target.type;
  b.level = target.level;
  b.maxHp = structureHp(state, b.type, b.level, 'player');
  b.hp = b.maxHp;
  state.buildingVersion++;
  updateTier(state);
  playSound(state, 'build');
  return true;
}

export function repairCost(state, b) {
  const missing = 1 - b.hp / b.maxHp;
  if (missing <= 0.001) return null;
  const scale = Math.max(0.2, 1 + modifier(state, 'repairCost')) * missing * 0.6;
  return Object.fromEntries(Object.entries(BUILDINGS[b.type].cost).filter(([id]) => id !== 'core').map(([id, n]) => [id, Math.max(1, Math.round(n * scale))]));
}

export function repairBuilding(state, b) {
  const cost = repairCost(state, b);
  if (!cost || b.owner !== 'player' || !payCost(state, cost)) return false;
  b.hp = b.maxHp;
  playSound(state, 'build');
  return true;
}

export function removeBuilding(state, b) {
  state.buildings.splice(state.buildings.indexOf(b), 1);
  state.buildingVersion++;
}

export function dismantleBuilding(state, b) {
  if (b.owner !== 'player' || b.type === 'core') return false;
  const share = 0.5 * (b.hp / b.maxHp);
  for (const [id, n] of Object.entries(BUILDINGS[b.type].cost)) addItem(state.settlement.stock, id, Math.floor(n * share));
  removeBuilding(state, b);
  updateTier(state);
  return true;
}

export function damageBuilding(state, b, amount, source = 'creature') {
  const resist = BUILDINGS[b.type].resist ?? 0;
  b.hp -= amount * (1 - resist);
  b.flash = 0.15;
  if (b.hp > 0) return;
  if (!state.buildings.includes(b)) return;
  removeBuilding(state, b);
  burst(state, b.x, b.y, '#ff8844', 18);
  playSound(state, 'crash');
  if (b.owner === 'player') {
    state.stats.buildingsLost++;
    if (b.type === 'core') settlementLost(state, source);
    else {
      announce(state, `${BUILDINGS[b.type].name} destroyed`, 'danger');
      updateTier(state);
    }
  } else if (b.type === 'core') {
    state.factions[b.owner].coreDown = source;
  }
}
