// Everything the player does with their hands: walk, fight, gather, pick up, eat, equip.
import { ITEMS } from '../data/items.js';
import { NODES } from '../data/biomes.js';
import { CREATURES } from '../data/creatures.js';
import { BUILDINGS } from '../data/buildings.js';
import { distance, clamp, WORLD_SIZE, regionIndexAt, TILE } from '../core/mathUtils.js';
import { nextRandom, randomInt } from '../core/random.js';
import { announce, burst, floatText, playSound } from '../core/events.js';
import { isWaterAt, biomeAt } from '../world/terrain.js';
import { contaminationAt, DIRTY_WATER_LEVEL } from '../world/contamination.js';
import { damageCreature, damagePerson, fireProjectile } from '../combat/combat.js';
import { buildingAt, damageBuilding } from '../settlement/baseBuilding.js';
import { useLure } from '../tide/beastTide.js';
import { activateStabilizer } from '../campaign/cataclysm.js';
import { carry, removeItem, noteAcquired, coreOf, insideSettlement } from './inventory.js';
import { modifier } from './research.js';
import { speedMultiplier, maxHealth, contaminate, contaminationFilter } from './survivalNeeds.js';

const WALK_SPEED = 132;
const FISTS = { name: 'Fists', damage: 6, range: 34, cooldown: 0.45 };

export const weaponOf = (state) => ITEMS[state.player.equipment.weapon] ?? FISTS;

function blocked(state, x, y) {
  for (const [ox, oy] of [[-8, -6], [8, -6], [-8, 8], [8, 8]]) {
    const b = buildingAt(state, x + ox, y + oy);
    if (!b || !BUILDINGS[b.type].solid) continue;
    if (BUILDINGS[b.type].gate && (b.owner === 'player' || state.factions[b.owner]?.relation > -60)) continue;
    return true;
  }
  return false;
}

export function movePlayer(state, intent, dt) {
  const p = state.player;
  const length = Math.hypot(intent.moveX, intent.moveY);
  p.moving = length > 0;
  p.running = p.moving && intent.run && p.stamina > (p.running ? 1 : 15);
  if (!p.moving) return;
  let speed = WALK_SPEED * speedMultiplier(state) * (p.running ? 1.55 : 1);
  if (isWaterAt(state.seed, p.x, p.y)) speed *= 0.6;
  const dx = (intent.moveX / length) * speed * dt, dy = (intent.moveY / length) * speed * dt;
  const trapped = blocked(state, p.x, p.y);
  const nx = clamp(p.x + dx, 16, WORLD_SIZE - 16);
  if (trapped || !blocked(state, nx, p.y)) p.x = nx;
  const ny = clamp(p.y + dy, 16, WORLD_SIZE - 16);
  if (trapped || !blocked(state, p.x, ny)) p.y = ny;
  p.walkTime = (p.walkTime ?? 0) + dt;
  // Running is loud.
  if (p.running) p.noise = Math.max(p.noise, 0.2);
}

export function markExplored(state) {
  const p = state.player;
  for (const [ox, oy] of [[0, 0], [260, 0], [-260, 0], [0, 200], [0, -200]]) {
    state.discovered.regions[regionIndexAt(p.x + ox, p.y + oy)] = true;
  }
  for (const c of state.creatures) if (!c.dormant && !c.buried && distance(c, p) < 420) state.discovered.creatures[c.type] = true;
}

export function gather(state, node) {
  const spec = NODES[node.type];
  if (spec.water) return fillWater(state);
  if (node.hits <= 0) return false;
  const tool = weaponOf(state).gather?.[spec.tool] ?? 1;
  const multiplier = tool * (1 + modifier(state, 'gather'));
  const got = [];
  let full = false;
  for (const [id, [min, max, odds]] of Object.entries(spec.loot)) {
    if (nextRandom(state) >= odds) continue;
    const base = randomInt(state, min, max);
    const amount = ['resource', 'food', 'ammo'].includes(ITEMS[id].kind) ? Math.round(base * multiplier) : base;
    const taken = carry(state, id, amount);
    if (taken < amount) full = true;
    if (taken) {
      got.push(`+${taken} ${ITEMS[id].name}`);
      state.stats.gathered += taken;
      if (['rare', 'epic', 'legendary', 'unique'].includes(ITEMS[id].rarity)) announce(state, `${ITEMS[id].rarity.toUpperCase()} find: ${ITEMS[id].name}`, 'good');
    }
  }
  node.hits--;
  if (node.hits <= 0) node.regrowAt = state.time + (spec.regrow ?? 260);
  state.settlement.activity += 0.03;
  burst(state, node.x, node.y, '#c9a56a', 5);
  floatText(state, node.x, node.y - 24, got.join('  ') || (full ? 'Pack full' : '...'), full && !got.length ? '#ff8080' : '#ffe27a');
  playSound(state, 'chop');
  return true;
}

function fillWater(state) {
  const p = state.player;
  const dirty = contaminationAt(state, p.x, p.y) > DIRTY_WATER_LEVEL;
  const id = dirty ? 'dirty_water' : 'clean_water';
  const taken = carry(state, id, 2);
  floatText(state, p.x, p.y - 30, taken ? `+${taken} ${ITEMS[id].name}` : 'Pack full', dirty ? '#d3a35a' : '#7fd8ff');
  const biome = biomeAt(state.seed, p.x, p.y);
  if (nextRandom(state) < 0.3 && ['greenwood', 'ridge', 'marsh'].includes(biome) && carry(state, 'fish', 1)) floatText(state, p.x, p.y - 46, '+1 Fish', '#ffe27a');
  playSound(state, 'splash');
  return taken > 0;
}

const angleBetween = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

export function attack(state, aimX, aimY) {
  const p = state.player;
  if (p.cooldown > 0) return false;
  const weapon = weaponOf(state);
  const angle = Math.atan2(aimY - p.y, aimX - p.x);
  p.facing = angle;
  let damage = weapon.damage * (1 + modifier(state, 'damage'));
  if (p.stamina < 8) damage *= 0.6;

  if (weapon.ammo) {
    if (!removeItem(p.inventory, weapon.ammo, 1)) {
      floatText(state, p.x, p.y - 30, `No ${ITEMS[weapon.ammo].name}s`, '#ff8080');
      p.cooldown = 0.4;
      return false;
    }
    p.cooldown = weapon.cooldown;
    fireProjectile(state, p, angle, { side: 'player', damage, range: weapon.range, speed: 760, armorBreak: weapon.armorBreak, poison: weapon.poison });
    if (weapon.loud) {
      p.noise = 2.5;
      state.settlement.activity += 0.15;
      for (const c of state.creatures) if (distance(c, p) < 560 && !c.dormant) c.aggro = Math.max(c.aggro, 4);
    }
    playSound(state, weapon.loud ? 'shot' : 'bow');
    return true;
  }

  p.cooldown = weapon.cooldown;
  p.swing = 0.18;
  p.stamina = Math.max(0, p.stamina - 3);
  playSound(state, 'swing');
  const inArc = (target, size) => distance(p, target) < weapon.range + size && angleBetween(Math.atan2(target.y - p.y, target.x - p.x), angle) < 1.15;

  let foes = state.creatures.filter((c) => !c.buried && inArc(c, CREATURES[c.type].size)).sort((a, b) => distance(a, p) - distance(b, p));
  if (!weapon.cleave) foes = foes.slice(0, 1);
  for (const foe of foes) {
    damageCreature(state, foe, damage, 'player', weapon);
    burst(state, foe.x, foe.y, '#ffffff', 4);
  }
  if (foes.length) return true;

  const person = state.people.find((o) => o.faction !== 'player' && (o.hostile || state.factions[o.faction]?.provoked) && inArc(o, 10));
  if (person) { damagePerson(state, person, damage, 'player'); return true; }

  const node = state.nodes.filter((n) => n.hits > 0 && !NODES[n.type].water && inArc(n, 18)).sort((a, b) => distance(a, p) - distance(b, p))[0];
  if (node) return gather(state, node);

  const wall = buildingAt(state, p.x + Math.cos(angle) * TILE * 0.9, p.y + Math.sin(angle) * TILE * 0.9);
  if (wall && wall.owner !== 'player') damageBuilding(state, wall, damage, 'player');
  return true;
}

/** What E would do right now, so the HUD can name it. */
export function interactionAt(state) {
  const p = state.player;
  const cache = state.caches.find((c) => distance(c, p) < 56);
  if (cache) return { kind: 'cache', cache, label: `Take ${cache.label}` };
  const node = state.nodes.filter((n) => n.hits > 0 && distance(n, p) < (n.type === 'pond' ? 62 : 52)).sort((a, b) => distance(a, p) - distance(b, p))[0];
  if (node) return { kind: 'node', node, label: node.type === 'pond' ? 'Fill water' : `Gather ${NODES[node.type].name}` };
  if (isWaterAt(state.seed, p.x, p.y)) return { kind: 'water', label: 'Fill water' };
  const core = coreOf(state);
  if (core && distance(core, p) < 80) return { kind: 'stores', label: 'Eat and drink from stores' };
  const faction = Object.entries(state.factions).find(([, f]) => f.alive && distance(f, p) < 260);
  if (faction) return { kind: 'faction', id: faction[0], label: 'Open diplomacy' };
  return null;
}

export function interact(state) {
  const action = interactionAt(state);
  if (!action || state.player.cooldown > 0) return null;
  state.player.cooldown = 0.35;
  if (action.kind === 'water') fillWater(state);
  else if (action.kind === 'node') gather(state, action.node);
  else if (action.kind === 'cache') takeCache(state, action.cache);
  else if (action.kind === 'stores') refreshFromStores(state);
  return action;
}

export function refreshFromStores(state) {
  const p = state.player;
  const stock = state.settlement.stock;
  const first = (ids) => ids.find((id) => p.inventory[id] > 0 || stock[id] > 0);
  const water = first(['clean_water', 'dirty_water']);
  const food = first(['cooked_meat', 'ration', 'stew', 'berries']);
  let used = false;
  if (p.thirst < 80 && water) used = useItem(state, water);
  if (p.hunger < 80 && food) used = useItem(state, food) || used;
  if (!used) floatText(state, p.x, p.y - 30, p.thirst >= 80 && p.hunger >= 80 ? 'Not hungry or thirsty' : 'Stores are empty', '#bdb199');
  return used;
}

export function takeCache(state, cache) {
  const got = [];
  for (const [id, n] of Object.entries(cache.items)) {
    const taken = carry(state, id, n);
    if (taken) { got.push(`+${taken} ${ITEMS[id].name}`); noteAcquired(state, id); }
    cache.items[id] -= taken;
    if (cache.items[id] <= 0) delete cache.items[id];
  }
  if (!Object.keys(cache.items).length) state.caches.splice(state.caches.indexOf(cache), 1);
  floatText(state, state.player.x, state.player.y - 30, got.slice(0, 4).join('  ') || 'Pack full', '#ffe27a');
  playSound(state, 'chop');
}

/** At home you can eat, drink and treat yourself straight from the settlement stock. */
export function useItem(state, id) {
  const p = state.player;
  const item = ITEMS[id];
  if (!item) return false;
  const consumable = ['food', 'drink', 'med'].includes(item.kind);
  const source = p.inventory[id] > 0 ? p.inventory : consumable && insideSettlement(state) && state.settlement.stock[id] > 0 ? state.settlement.stock : null;
  if (!source) return false;
  if (item.kind === 'weapon') { p.equipment.weapon = id; return true; }
  if (item.kind === 'armor') { p.equipment.armor = p.equipment.armor === id ? null : id; return true; }
  if (item.kind === 'boots') { p.equipment.boots = id; return true; }
  if (id === 'scanner') { p.equipment.gadget = id; return true; }
  if (id === 'horde_lure') {
    const tide = [...state.tides].sort((a, b) => distance(a, p) - distance(b, p))[0];
    return useLure(state, tide);
  }
  if (id === 'stabilizer') return activateStabilizer(state);
  if (!consumable) return false;

  removeItem(source, id, 1);
  const parts = [];
  if (item.food) { p.hunger = Math.min(100, p.hunger + item.food); parts.push(`+${item.food} food`); }
  if (item.water) { p.thirst = Math.min(100, p.thirst + item.water); parts.push(`+${item.water} water`); }
  if (item.heal) { p.health = Math.min(maxHealth(state), p.health + item.heal); parts.push(`+${item.heal} health`); }
  if (item.cure) { p.contamination = Math.max(0, p.contamination - item.cure); parts.push(`-${item.cure} contamination`); }
  if (item.contam) {
    const taken = Math.round(item.contam * (1 - contaminationFilter(state)));
    contaminate(state, taken);
    parts.push(`+${taken} contamination`);
  }
  if (item.kind === 'drink') state.stats.drinks++;
  floatText(state, p.x, p.y - 30, parts.join('  '), item.contam ? '#c8e05a' : '#9dff9d');
  playSound(state, 'eat');
  return true;
}

const HOTBAR_ORDER = ['clean_water', 'dirty_water', 'cooked_meat', 'stew', 'ration', 'berries', 'raw_meat', 'fish', 'bandage', 'medkit', 'antirad', 'horde_lure', 'stabilizer'];

/** Eight quick slots: up to three weapons, then what you can consume. */
export function hotbar(state) {
  const inventory = state.player.inventory;
  const weapons = Object.keys(inventory).filter((id) => ITEMS[id].kind === 'weapon').sort((a, b) => ITEMS[b].damage - ITEMS[a].damage).slice(0, 3);
  const others = HOTBAR_ORDER.filter((id) => inventory[id] > 0);
  return [...weapons, ...others].slice(0, 8);
}

export function regrowNodes(state) {
  for (const node of state.nodes) {
    if (node.hits > 0 || state.time < node.regrowAt) continue;
    // Purified land stops growing mutant resources.
    if ((node.type === 'crystal' || node.type === 'glowcap') && contaminationAt(state, node.x, node.y) < 35) continue;
    node.hits = NODES[node.type].hits;
  }
}
