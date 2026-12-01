// A bot that plays a whole campaign using only what a player can do: walk, strike, interact,
// craft, build, use items, trade and research. It is the end-to-end proof that a fresh world can
// be won, and it supplies the situations for the ?shot= screenshots. It never grants itself
// items, health or progress.
import { ITEMS } from '../data/items.js';
import { NODES } from '../data/biomes.js';
import { RECIPES } from '../data/recipes.js';
import { BUILDINGS } from '../data/buildings.js';
import { CREATURES } from '../data/creatures.js';
import { RESEARCH } from '../data/research.js';
import { TILE, MAP_TILES, distance } from '../core/mathUtils.js';
import { contaminationAt, DIRTY_WATER_LEVEL } from '../world/contamination.js';
import { stepSimulation, idleIntent, STEP } from '../core/simulation.js';
import { useItem } from '../survivor/playerActions.js';
import { craft } from '../survivor/crafting.js';
import { coreOf, countAvailable, weightOf, capacityOf, insideSettlement } from '../survivor/inventory.js';
import { unlockResearch, researchBlocker } from '../survivor/research.js';
import { placeBuilding, placementBlocker, buildCost, upgradeBuilding, repairBuilding, buildingOnTile } from '../settlement/baseBuilding.js';
import { depositAll, withdraw } from '../settlement/relocation.js';
import { tierProgress } from '../settlement/settlementProduction.js';
import { activateStabilizer } from '../campaign/cataclysm.js';
import * as diplomacy from '../factions/diplomacy.js';

export class OutOfTime extends Error {}

export function createBot(state, { maxSeconds = 6 * 3600 } = {}) {
  const bot = { state, maxSeconds, log: [], tick: 0 };
  return bot;
}

const note = (bot, text) => bot.log.push(`${Math.round(bot.state.time)}s ${text}`);
const have = (bot, id) => countAvailable(bot.state, id);

function step(bot, intent = idleIntent()) {
  const { state } = bot;
  if (state.time > bot.maxSeconds) throw new OutOfTime('time budget');
  if (state.status !== 'playing') throw new OutOfTime(state.status);
  stepSimulation(state, intent, STEP);
  state.sounds.length = 0;
  if (++bot.tick % 15 === 0) maintain(bot);
}

// useItem draws from the stock when the bot is at home, exactly as it does for a player.
const consume = (state, ids) => ids.some((id) => useItem(state, id));

function maintain(bot) {
  const { state } = bot;
  const p = state.player;
  if (p.contamination > 75) consume(state, ['antirad']);
  if (p.thirst < 55) consume(state, ['clean_water', 'dirty_water']);
  if (p.hunger < 55) consume(state, ['stew', 'cooked_meat', 'ration', 'berries', 'fish', 'raw_meat']);
  if (p.health < 60) consume(state, ['medkit', 'bandage']);
  if (p.contamination > 55) consume(state, ['antirad']);
  for (const id of Object.keys(RESEARCH)) if (!researchBlocker(state, id) && (RESEARCH[id].cores === 0 || have(bot, 'core') > 5)) unlockResearch(state, id);
}

const meleeId = (state) => ['titan_relic', 'ironbreaker', 'spear', 'stone_axe'].find((id) => state.player.inventory[id] > 0);

function rangedId(state) {
  const inventory = state.player.inventory;
  return ['ranger_rifle', 'pipe_rifle', 'venom_bow', 'bow'].find((id) => inventory[id] > 0 && inventory[ITEMS[id].ammo] > 0);
}

/** Fight whatever is on top of us: shoot and back away from big things, strike small ones. */
function combatIntent(bot, foe) {
  const { state } = bot;
  const p = state.player;
  const spec = CREATURES[foe.type] ?? { size: 10, rank: 'D' };
  const gap = distance(p, foe);
  const gun = rangedId(state);
  const intent = { ...idleIntent(), attack: true, aimX: foe.x, aimY: foe.y };
  if (gun) {
    p.equipment.weapon = gun;
    if (gap > ITEMS[gun].range - 60) { intent.moveX = foe.x - p.x; intent.moveY = foe.y - p.y; }
    else if (gap < 220) {
      intent.moveX = p.x - foe.x;
      intent.moveY = p.y - foe.y;
      // Circle instead of backing into the map edge.
      intent.moveX += (p.y - foe.y) * 0.8;
      intent.moveY -= (p.x - foe.x) * 0.8;
      intent.run = p.stamina > 30;
    }
  } else {
    p.equipment.weapon = meleeId(state) ?? p.equipment.weapon;
    const reach = (ITEMS[p.equipment.weapon]?.range ?? 34) + spec.size - 6;
    if (gap > reach) { intent.moveX = foe.x - p.x; intent.moveY = foe.y - p.y; }
    else if (p.cooldown > 0.2 && 'CBAS'.includes(spec.rank)) { intent.moveX = p.x - foe.x; intent.moveY = p.y - foe.y; }
  }
  return intent;
}

const nearestThreat = (state, range) => state.creatures
  .filter((c) => !c.buried && !c.dormant && CREATURES[c.type].damage > 0 && (c.aggro > 0 || c.tideId) && distance(c, state.player) < range)
  .sort((a, b) => distance(a, state.player) - distance(b, state.player))[0];

/** A tide at the gate comes first: go home and shoot from inside the walls. */
function defendHome(bot) {
  const { state } = bot;
  const core = coreOf(state);
  if (!core || bot.defending) return;
  const attackers = () => state.creatures.filter((c) => c.tideId && c.goalOwner === 'player' && !c.buried && distance(c, core) < 620);
  const marching = state.tides.find((t) => t.targetId === 'player');
  if (!attackers().length && !(marching && distance(marching, core) < 660)) return;
  bot.defending = true;
  note(bot, `defending against a tide (${attackers().length} at the walls)`);
  walkTo(bot, { x: core.x, y: core.y + 75 }, 45);
  depositAll(state);
  for (let i = 0; i < 30 * 240 && coreOf(state) && (attackers().length || state.tides.some((t) => t.targetId === 'player' && distance(t, core) < 700)); i++) {
    const foe = attackers().sort((a, b) => (b.isLeader ? 1 : 0) - (a.isLeader ? 1 : 0) || distance(a, state.player) - distance(b, state.player))[0];
    if (!foe) { step(bot); continue; }
    const intent = combatIntent(bot, foe);
    // Stay near the core instead of running off after the target.
    if (distance(state.player, core) > 110) { intent.moveX = core.x - state.player.x; intent.moveY = core.y + 40 - state.player.y; }
    step(bot, intent);
  }
  if (coreOf(state)) maintainBase(bot);
  bot.defending = false;
}

function foundCamp(bot) {
  const { state } = bot;
  if (coreOf(state)) return;
  obtainAll(bot, BUILDINGS.core.cost);
  walkTo(bot, state.startPoint, 40);
  const tx = Math.floor(state.player.x / TILE) - 1, ty = Math.floor(state.player.y / TILE) - 3;
  if (placeBuilding(state, 'core', tx, ty)) note(bot, 'settlement refounded');
}

const blocksPlayer = (state, tx, ty) => {
  const b = buildingOnTile(state, tx, ty);
  return !!b && BUILDINGS[b.type].solid && !BUILDINGS[b.type].gate;
};

/** Breadth-first route over tiles, so the bot uses its gates like a person would. */
function findPath(state, from, to) {
  const start = Math.floor(from.y / TILE) * MAP_TILES + Math.floor(from.x / TILE);
  const goal = Math.floor(to.y / TILE) * MAP_TILES + Math.floor(to.x / TILE);
  const parent = new Int32Array(MAP_TILES * MAP_TILES).fill(-1);
  parent[start] = start;
  const queue = [start];
  for (let head = 0; head < queue.length && parent[goal] < 0; head++) {
    const at = queue[head];
    const x = at % MAP_TILES, y = Math.floor(at / MAP_TILES);
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      const next = ny * MAP_TILES + nx;
      if (nx < 0 || ny < 0 || nx >= MAP_TILES || ny >= MAP_TILES || parent[next] >= 0) continue;
      if (next !== goal && blocksPlayer(state, nx, ny)) continue;
      parent[next] = at;
      queue.push(next);
    }
  }
  if (parent[goal] < 0) return [to];
  const path = [];
  for (let at = goal; at !== start; at = parent[at]) path.push({ x: ((at % MAP_TILES) + 0.5) * TILE, y: (Math.floor(at / MAP_TILES) + 0.5) * TILE });
  path.reverse();
  path[path.length - 1] = to;
  return path;
}

export function walkTo(bot, point, tolerance = 30) {
  const { state } = bot;
  const p = state.player;
  defendHome(bot);
  let stuck = 0, last = { x: p.x, y: p.y };
  let path = state.buildings.length ? findPath(state, p, point) : [point];
  for (let i = 0; i < 30 * 300; i++) {
    if (distance(p, point) <= tolerance) return true;
    const threat = nearestThreat(state, 110);
    if (threat && p.health > 35) { step(bot, combatIntent(bot, threat)); continue; }
    while (path.length > 1 && distance(p, path[0]) < 12) path.shift();
    const next = path[0] ?? point;
    const intent = { ...idleIntent(), moveX: next.x - p.x, moveY: next.y - p.y, run: p.stamina > 45 || (p.running && p.stamina > 5) };
    if (stuck > 30) { intent.moveX = -(next.y - p.y); intent.moveY = next.x - p.x; }
    if (stuck > 70) { stuck = 0; path = findPath(state, p, point); }
    step(bot, intent);
    if (i % 10 === 9) {
      stuck = distance(p, last) < 6 ? stuck + 10 : Math.max(0, stuck - 5);
      last = { x: p.x, y: p.y };
    }
  }
  return false;
}

const DANGER = { C: 0.4, B: 2, A: 4, S: 6 };
const dangerAt = (state, point) => state.creatures.reduce((sum, c) => (!c.tideId && distance(c, point) < 320 ? sum + (DANGER[CREATURES[c.type].rank] ?? 0) : sum), 0);

function nearestSource(bot, item, skip) {
  const { state } = bot;
  let best = null, bestScore = Infinity;
  for (const node of state.nodes) {
    if (node.hits <= 0 || skip.has(node.id)) continue;
    const loot = NODES[node.type].loot[item];
    const water = item === 'clean_water' && node.type === 'pond' && contaminationAt(state, node.x, node.y) <= DIRTY_WATER_LEVEL;
    if (!loot && !water) continue;
    const yieldPerTrip = water ? 2 : loot[2] * (loot[0] + loot[1]);
    const score = (distance(node, state.player) + 200) / yieldPerTrip + dangerAt(state, node) * 800;
    if (score < bestScore) { best = node; bestScore = score; }
  }
  return best;
}

function equipTool(state, node) {
  const tool = NODES[node.type].tool;
  const id = tool === 'tree' ? 'stone_axe' : tool ? 'pickaxe' : null;
  if (id && state.player.inventory[id] > 0) state.player.equipment.weapon = id;
  else state.player.equipment.weapon = meleeId(state) ?? null;
}

/** Make room by sending supplies home when the pack is nearly full. */
function unload(bot) {
  const { state } = bot;
  const core = coreOf(state);
  if (!core || weightOf(state.player.inventory) < capacityOf(state) - 8) return;
  walkTo(bot, core, 60);
  depositAll(state);
}

export function gatherItem(bot, item, amount) {
  const { state } = bot;
  const skip = new Set();
  for (let guard = 0; guard < 400 && have(bot, item) < amount; guard++) {
    unload(bot);
    const node = nearestSource(bot, item, skip);
    if (!node) { for (let i = 0; i < 150; i++) step(bot); skip.clear(); continue; }
    if (!walkTo(bot, { x: node.x, y: node.y + 4 }, 38)) { skip.add(node.id); continue; }
    equipTool(state, node);
    const before = have(bot, item);
    for (let i = 0; i < 200 && node.hits > 0 && have(bot, item) < amount; i++) {
      const threat = nearestThreat(state, 120);
      if (threat) { step(bot, combatIntent(bot, threat)); continue; }
      if (distance(state.player, node) > 55) walkTo(bot, node, 38);
      if (node.type === 'pond') { step(bot, { ...idleIntent(), interact: i % 15 === 0 }); if (i > 40) break; }
      else step(bot, { ...idleIntent(), attack: true, aimX: node.x, aimY: node.y });
    }
    if (have(bot, item) === before) skip.add(node.id);
  }
  return have(bot, item) >= amount;
}

export function hunt(bot, types, item, amount) {
  const { state } = bot;
  for (let guard = 0; guard < 80 && have(bot, item) < amount; guard++) {
    const prey = state.creatures.filter((c) => types.includes(c.type) && !c.tideId && !c.dormant && dangerAt(state, c) === (types.includes(c.type) && 'BA'.includes(CREATURES[c.type].rank) ? 1 : 0))
      .sort((a, b) => distance(a, state.player) - distance(b, state.player))[0];
    if (!prey) { for (let i = 0; i < 300; i++) step(bot); continue; }
    slay(bot, prey);
  }
  return have(bot, item) >= amount;
}

export function slay(bot, foe, maxSteps = 30 * 150) {
  const { state } = bot;
  if (distance(state.player, foe) > 330) walkTo(bot, foe, 300);
  const deaths = state.stats.deaths;
  for (let i = 0; i < maxSteps && state.creatures.includes(foe); i++) {
    if (state.stats.deaths > deaths) return false;
    // Anything on top of us is dealt with before the chosen prey.
    const near = nearestThreat(state, 150);
    if (foe.buried && !near) { step(bot, { ...idleIntent() }); continue; }
    step(bot, combatIntent(bot, near ?? foe));
  }
  return !state.creatures.includes(foe);
}

/** Acquire `amount` of any item: pick it up, craft it, smelt it or hunt for it. */
export function obtain(bot, item, amount, depth = 0) {
  if (have(bot, item) >= amount) return true;
  if (depth > 5) return false;
  const { state } = bot;
  if (item === 'metal') {
    obtain(bot, 'fuel', Math.ceil(amount - have(bot, 'metal')), depth + 1);
    const useOre = state.nodes.some((n) => n.type === 'ore' && n.hits > 0 && distance(n, coreOf(state) ?? state.player) < 1400);
    while (have(bot, 'metal') < amount) {
      const recipe = useOre ? 'metal_x2' : 'metal';
      if (useOre) obtain(bot, 'ore', 3, depth + 1);
      else obtain(bot, 'scrap', 3, depth + 1);
      obtain(bot, 'fuel', 1, depth + 1);
      if (!makeAtStation(bot, recipe)) return false;
    }
    return true;
  }
  if (item === 'raw_meat') return hunt(bot, ['deer', 'boar', 'rabbit'], 'raw_meat', amount);
  if (item === 'hide') return hunt(bot, ['deer', 'boar', 'wolf'], 'hide', amount);
  if (item === 'mutagen') return hunt(bot, ['radwolf', 'irradiated_boar', 'spore_crawler', 'hollow'], 'mutagen', amount) || true;
  if (item === 'clean_water' || (item !== 'core' && Object.values(NODES).some((n) => n.loot[item]))) return gatherItem(bot, item, amount);
  if (item === 'core') {
    while (have(bot, 'core') < amount) {
      const crystal = state.nodes.some((n) => n.type === 'crystal' && n.hits > 0);
      const beast = state.creatures.filter((c) => c.type === 'bonefang' || c.type === 'ironhide').sort((a, b) => distance(a, state.player) - distance(b, state.player))[0];
      if (beast && rangedId(state)) slay(bot, beast);
      else if (crystal) { obtain(bot, 'antirad', 2, depth + 1); gatherItem(bot, 'core', have(bot, 'core') + 1); }
      else for (let i = 0; i < 900; i++) step(bot);
    }
    return true;
  }
  const recipe = RECIPES.find((r) => r.output === item);
  if (!recipe) return false;
  while (have(bot, item) < amount) {
    // Fetch ingredients for the whole batch in one trip.
    const batches = Math.min(15, Math.ceil((amount - have(bot, item)) / recipe.count));
    for (const [id, n] of Object.entries(recipe.cost)) obtain(bot, id, n * batches, depth + 1);
    for (let i = 0; i < batches && have(bot, item) < amount; i++) if (!makeAtStation(bot, recipe.id)) return i > 0;
  }
  return true;
}

function makeAtStation(bot, recipeId) {
  const { state } = bot;
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (recipe.station) {
    const station = state.buildings.find((b) => b.owner === 'player' && BUILDINGS[b.type].station === recipe.station);
    if (!station) return false;
    walkTo(bot, station, 90);
  }
  const done = craft(state, recipeId);
  step(bot);
  return done;
}

export function obtainAll(bot, cost) {
  // Two passes: crafting a later ingredient may consume an earlier one.
  for (let pass = 0; pass < 3; pass++) for (const [id, n] of Object.entries(cost)) obtain(bot, id, n);
}

function spotNear(state, type, ox, oy) {
  const core = coreOf(state);
  const baseX = Math.floor(core.x / TILE) - 1, baseY = Math.floor(core.y / TILE) - 1;
  for (let ring = 0; ring < 6; ring++) {
    for (let dx = -ring; dx <= ring; dx++) {
      for (let dy = -ring; dy <= ring; dy++) {
        const tx = baseX + ox + dx, ty = baseY + oy + dy;
        const blocker = placementBlocker(state, type, tx, ty);
        if (!blocker || blocker.startsWith('Needs ') && !blocker.startsWith('Needs tier') || blocker === 'You are standing there') return { tx, ty };
      }
    }
  }
  return null;
}

/** Never march on empty: keep water, food and bandages in the pack. */
function provision(bot) {
  const { state } = bot;
  const p = state.player;
  if ((p.inventory.clean_water ?? 0) < 2) {
    if (insideSettlement(state)) withdraw(state, 'clean_water', 5);
    // have() counts only the pack once the bot walks out of the settlement.
    if ((p.inventory.clean_water ?? 0) < 2 && !insideSettlement(state)) gatherItem(bot, 'clean_water', 5);
  }
  const food = ['cooked_meat', 'ration', 'stew', 'berries'].reduce((n, id) => n + have(bot, id), 0);
  if (food < 3) gatherItem(bot, 'berries', have(bot, 'berries') + 20);
  if (!p.inventory.bandage) obtain(bot, 'bandage', 3);
  // Towers drink arrows from stock.
  if (coreOf(state) && count(state, 'tower') && (state.settlement.stock.arrow ?? 0) < 30 && have(bot, 'arrow') < 60) obtain(bot, 'arrow', 80);
  if (rangedId(state) === undefined && (p.inventory.bow || p.inventory.pipe_rifle)) obtain(bot, p.inventory.bow ? 'arrow' : 'bullet', 40);
}

/** Gather the cost, walk home and build near the planned offset from the core. */
export function construct(bot, type, ox, oy) {
  const { state } = bot;
  foundCamp(bot);
  provision(bot);
  obtainAll(bot, buildCost(state, type));
  if (!coreOf(state)) return null;
  walkTo(bot, { x: coreOf(state).x, y: coreOf(state).y + 70 }, 40);
  if (!coreOf(state)) return null;
  const spot = spotNear(state, type, ox, oy);
  if (!spot) { note(bot, `no free spot for ${type}`); return null; }
  const built = placeBuilding(state, type, spot.tx, spot.ty);
  note(bot, built ? `built ${type} (tier ${state.settlement.tier})` : `could not build ${type}: ${placementBlocker(state, type, spot.tx, spot.ty)}`);
  step(bot);
  return built;
}

const count = (state, type) => state.buildings.filter((b) => b.owner === 'player' && b.type === type).length;
const ensure = (bot, type, ox, oy, n = 1) => { for (let i = count(bot.state, type); i < n; i++) if (!construct(bot, type, ox + i * 2, oy)) break; };

// The fort: a 13 x 12 enclosure around the core with a gate on every side.
export const WALL_PLAN = (() => {
  const plan = [];
  for (let x = -6; x <= 7; x++) plan.push([x, -6, x === 0 || x === 1 ? 'gate' : 'wall'], [x, 7, x === 0 || x === 1 ? 'gate' : 'wall']);
  for (let y = -5; y <= 6; y++) plan.push([-6, y, y === 0 ? 'gate' : 'wall'], [7, y, y === 0 ? 'gate' : 'wall']);
  return plan;
})();

export function raiseWalls(bot) {
  const { state } = bot;
  foundCamp(bot);
  obtain(bot, 'wood', 60);
  for (const [dx, dy, type] of WALL_PLAN) {
    const core = coreOf(state);
    if (!core) return;
    const baseX = Math.floor(core.x / TILE) - 1, baseY = Math.floor(core.y / TILE) - 1;
    if (placementBlocker(state, type, baseX + dx, baseY + dy) === 'Occupied') continue;
    if (type === 'gate' && have(bot, 'metal') < 1) { obtain(bot, 'metal', 8); if (have(bot, 'metal') < 1) continue; }
    // Fell timber in loads, not one wall at a time.
    if (have(bot, 'wood') < buildCost(state, type).wood) obtain(bot, 'wood', 60);
    obtainAll(bot, buildCost(state, type));
    if (distance(state.player, core) > 200) walkTo(bot, { x: core.x, y: core.y + 70 }, 60);
    placeBuilding(state, type, baseX + dx, baseY + dy);
    step(bot);
  }
}

export function maintainBase(bot) {
  const { state } = bot;
  const core = coreOf(state);
  if (!core) return;
  walkTo(bot, { x: core.x, y: core.y + 70 }, 60);
  depositAll(state);
  for (const b of state.buildings.filter((b) => b.owner === 'player' && b.hp < b.maxHp * 0.7)) repairBuilding(state, b);
}

/** Load an expedition pack from the stores. */
function pack(bot, wanted) {
  const { state } = bot;
  const core = coreOf(state);
  if (!core) return;
  walkTo(bot, { x: core.x, y: core.y + 70 }, 50);
  depositAll(state);
  for (const [id, n] of Object.entries(wanted)) withdraw(state, id, n - (state.player.inventory[id] ?? 0));
}

export const STAGES = {
  camp(bot) {
    const { state } = bot;
    gatherItem(bot, 'clean_water', 3);
    useItem(state, 'clean_water');
    obtain(bot, 'stone_axe', 1);
    obtainAll(bot, { wood: 8, stone: 6 });
    // The home clearing is a few steps from the start.
    walkTo(bot, { x: state.startPoint.x, y: state.startPoint.y }, 40);
    const tx = Math.floor(state.player.x / TILE) - 1, ty = Math.floor(state.player.y / TILE) - 3;
    if (!coreOf(state)) placeBuilding(state, 'core', tx, ty);
    obtain(bot, 'pickaxe', 1);
    obtain(bot, 'spear', 1);
    note(bot, 'camp founded');
  },
  outpost(bot) {
    ensure(bot, 'campfire', -2, 0);
    ensure(bot, 'workbench', 3, 0);
    ensure(bot, 'collector', -3, -2, 2);
    ensure(bot, 'bedroll', -3, 2, 3);
    obtain(bot, 'bow', 1);
    obtain(bot, 'arrow', 60);
    obtain(bot, 'hide_vest', 1);
    ensure(bot, 'furnace', 3, 3);
    raiseWalls(bot);
    obtain(bot, 'clean_water', 5);
  },
  settlement(bot) {
    ensure(bot, 'tower', -5, -5, 1);
    ensure(bot, 'tower', 4, -5, 2);
    ensure(bot, 'furnace', 3, 3);
    ensure(bot, 'trap', 0, 9, 4);
    obtain(bot, 'arrow', 120);
    maintainBase(bot);
    ensure(bot, 'farm', -5, 3, 2);
    ensure(bot, 'storage', 4, -4);
    ensure(bot, 'bedroll', -3, 4, 7);
    obtain(bot, 'cooked_meat', 10);
    maintainBase(bot);
    for (let i = 0; i < 20 && bot.state.settlement.tier < 3; i++) {
      note(bot, `settlement loop ${i}: ${tierProgress(bot.state, 3).map((n) => `${n.label} ${n.have}`).join(', ')}`);
      raiseWalls(bot);
      ensure(bot, 'workbench', 3, 0);
      ensure(bot, 'collector', -3, -2, 2);
      ensure(bot, 'farm', -5, 3, 2);
      ensure(bot, 'furnace', 3, 3);
      provision(bot);
      obtain(bot, 'berries', 12);
      maintainBase(bot);
      ensure(bot, 'trap', 0, 9, 4);
      for (let t = 0; t < 900; t++) step(bot);
    }
    note(bot, `tier ${bot.state.settlement.tier}, pop ${bot.state.settlement.population}`);
  },
  industry(bot) {
    ensure(bot, 'workshop', 4, 4);
    ensure(bot, 'ammo_station', -4, -4);
    ensure(bot, 'radio', 2, -4);
    obtain(bot, 'pipe_rifle', 1);
    obtain(bot, 'bullet', 120);
    obtain(bot, 'scrap_plate', 1);
    obtain(bot, 'bandage', 5);
    ensure(bot, 'tower', -5, -5, 1);
    ensure(bot, 'tower', 4, -5, 2);
    maintainBase(bot);
    obtain(bot, 'arrow', 120);
    maintainBase(bot);
  },
  trade(bot) {
    const { state } = bot;
    obtain(bot, 'cooked_meat', 8);
    obtain(bot, 'wood', 40);
    obtain(bot, 'clean_water', 14);
    const id = ['covenant', 'wanderers', 'vanguard', 'nova'].find((f) => state.factions[f].alive && state.factions[f].relation > -20);
    if (!id) return;
    pack(bot, { cooked_meat: 8, wood: 40, clean_water: 14 });
    walkTo(bot, { x: state.factions[id].x, y: state.factions[id].y + 330 }, 60);
    for (let i = 0; i < 3; i++) {
      diplomacy.formAlliance(state, id);
      const offers = diplomacy.tradeOffers(state, id);
      const index = offers.findIndex((o) => !diplomacy.tradeBlocker(state, id, o));
      if (index >= 0) diplomacy.trade(state, id, index);
      diplomacy.sendSupplies(state, id);
    }
    diplomacy.formAlliance(state, id);
    note(bot, `traded with ${id}, relation ${state.factions[id].relation}, allied ${state.factions[id].alliance}`);
  },
  fortress(bot) {
    const { state } = bot;
    ensure(bot, 'research', -5, -3);
    const walls = () => state.buildings.filter((b) => b.owner === 'player' && b.type === 'wall');
    for (const wall of walls().slice(0, 14)) {
      obtainAll(bot, buildCost(state, 'stone_wall'));
      walkTo(bot, coreOf(state), 90);
      upgradeBuilding(state, wall);
      step(bot);
    }
    obtain(bot, 'berries', 20);
    maintainBase(bot);
    for (let i = 0; i < 25 && state.settlement.tier < 4; i++) {
      raiseWalls(bot);
      ensure(bot, 'research', -5, -3);
      ensure(bot, 'bedroll', -3, 4, 7);
      for (const wall of walls().slice(0, Math.max(0, 8 - count(state, 'stone_wall')))) {
        obtainAll(bot, buildCost(state, 'stone_wall'));
        if (coreOf(state)) walkTo(bot, coreOf(state), 90);
        upgradeBuilding(state, wall);
        step(bot);
      }
      provision(bot);
      ensure(bot, 'farm', -5, 1, 2);
      ensure(bot, 'tower', 4, -5, 2);
      obtain(bot, 'berries', 14);
      maintainBase(bot);
      for (let t = 0; t < 900; t++) step(bot);
    }
    note(bot, `tier ${state.settlement.tier}`);
  },
  evolution(bot) {
    obtain(bot, 'antirad', 4);
    obtain(bot, 'core', 5);
    maintainBase(bot);
    ensure(bot, 'evo_lab', -2, -5);
    ensure(bot, 'generator', 3, -2, 2);
    ensure(bot, 'turret', -2, 5, 2);
    obtain(bot, 'fuel', 20);
    obtain(bot, 'bullet', 200);
    maintainBase(bot);
    obtain(bot, 'purifier_suit', 1);
    useItem(bot.state, 'purifier_suit');
  },
  cataclysm(bot) {
    const { state } = bot;
    for (let attempt = 0; attempt < 18 && !state.titanDefeated; attempt++) {
      if (state.research.done.includes('armory')) obtain(bot, 'ranger_rifle', 1);
      obtain(bot, 'bullet', 220);
      obtain(bot, 'medkit', 5);
      obtain(bot, 'antirad', 4);
      obtain(bot, 'cooked_meat', 6);
      obtain(bot, 'clean_water', 6);
      pack(bot, { bullet: 220, medkit: 5, antirad: 4, clean_water: 6, cooked_meat: 6, bandage: 6 });
      state.player.equipment.armor = state.player.inventory.purifier_suit ? 'purifier_suit' : state.player.equipment.armor;
      walkTo(bot, { x: state.lair.x, y: state.lair.y + 380 }, 60);
      const titan = state.creatures.find((c) => c.type === 'titan');
      if (!titan) break;
      note(bot, `engaging titan at ${Math.ceil(titan.hp)} hp`);
      slay(bot, titan, 30 * 600);
    }
    if (!state.titanDefeated) return;
    note(bot, 'titan down');
  },
  stabilise(bot) {
    const { state } = bot;
    for (let attempt = 0; attempt < 4; attempt++) {
      if (!state.player.inventory.stabilizer) {
        obtain(bot, 'core', 3);
        obtain(bot, 'metal', 15);
        obtain(bot, 'electronics', 8);
        obtain(bot, 'stabilizer', 1);
      }
      obtain(bot, 'bullet', 150);
      maintainBase(bot);
      obtain(bot, 'fuel', 10);
      maintainBase(bot);
      const core = coreOf(state);
      walkTo(bot, { x: core.x, y: core.y + 80 }, 50);
      if (!insideSettlement(state) || !activateStabilizer(state)) return;
      note(bot, 'stabilizer active');
      while (state.surge) {
        const threat = nearestThreat(state, 420);
        step(bot, threat ? combatIntent(bot, threat) : idleIntent());
      }
    }
  },
};

/** Run stages in order, stopping after `until`. Returns the last stage completed. */
export function playCampaign(bot, until = 'stabilise') {
  let reached = null;
  try {
    for (const [name, run] of Object.entries(STAGES)) {
      run(bot);
      reached = name;
      if (name === until) break;
    }
  } catch (error) {
    if (!(error instanceof OutOfTime)) throw error;
    note(bot, `stopped: ${error.message}`);
  }
  return reached;
}
