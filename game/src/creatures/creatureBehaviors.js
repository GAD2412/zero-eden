// One AI, composed from each species' behaviour tags.
import { CREATURES } from '../data/creatures.js';
import { distance, stepToward, TILE, WORLD_SIZE, clamp } from '../core/mathUtils.js';
import { nextRandom, randomRange } from '../core/random.js';
import { burst, playSound, announce } from '../core/events.js';
import { isNight } from '../world/dayNightWeather.js';
import { addContamination } from '../world/contamination.js';
import { isWaterAt } from '../world/terrain.js';
import { quietness, contaminate, contaminationFilter } from '../survivor/survivalNeeds.js';
import { damagePlayer, damagePerson, fireProjectile, damageCreature } from '../combat/combat.js';
import { buildingAt, damageBuilding } from '../settlement/baseBuilding.js';
import { createCreature } from './spawning.js';

const ACTIVE_RANGE = 950;

const has = (spec, tag) => spec.behaviors.includes(tag);

export function sightOf(state, creature) {
  let sight = CREATURES[creature.type].sight;
  if (isNight(state)) sight *= 1.35;
  if (state.weather.type === 'sandstorm') sight *= 0.7;
  return sight;
}

/** Move, attacking whatever structure stands in the way. */
function advance(state, c, point, step) {
  const spec = CREATURES[c.type];
  const before = { x: c.x, y: c.y };
  if (isWaterAt(state.seed, c.x, c.y)) step *= 0.65;
  stepToward(c, point, step);
  c.x = clamp(c.x, 10, WORLD_SIZE - 10);
  c.y = clamp(c.y, 10, WORLD_SIZE - 10);
  if (c.buried) return;
  const reach = spec.size * 0.6;
  const block = buildingAt(state, c.x + Math.cos(c.facing) * reach, c.y + Math.sin(c.facing) * reach);
  if (block && block.type !== 'trap') {
    c.x = before.x;
    c.y = before.y;
    // Wildlife that is merely wandering turns away; anything angry or marching tears at it.
    if (c.aggro > 0 || c.tideId) strikeBuilding(state, c, block);
    else c.wander = null;
  }
}

function strikeBuilding(state, c, building) {
  const spec = CREATURES[c.type];
  if (c.cooldown > 0 || spec.damage <= 0) return;
  c.cooldown = 1.1;
  c.strike = 0.2;
  damageBuilding(state, building, spec.damage * (spec.siege ?? 1) * c.power, spec.name);
}

function strikeTarget(state, c, target) {
  const spec = CREATURES[c.type];
  if (c.cooldown > 0 || spec.damage <= 0) return;
  c.cooldown = spec.rank === 'S' ? 1.4 : 1.1;
  c.strike = 0.2;
  if (target === state.player) damagePlayer(state, spec.damage * c.power, spec.taint ?? 0, spec.name);
  else damagePerson(state, target, spec.damage * c.power, 'creature');
}

function nearestOf(list, from, range) {
  let best = null, bestDistance = range;
  for (const item of list) {
    const d = distance(item, from);
    if (d < bestDistance) { best = item; bestDistance = d; }
  }
  return best;
}

function wander(state, c, step) {
  if (!c.wander || distance(c, c.wander) < 6) {
    if (nextRandom(state) > 0.02) return;
    c.wander = { x: c.homeX + randomRange(state, -120, 120), y: c.homeY + randomRange(state, -120, 120) };
  }
  advance(state, c, c.wander, step * 0.4);
}

function flee(state, c, step) {
  const p = state.player;
  const angle = Math.atan2(c.y - p.y, c.x - p.x);
  advance(state, c, { x: c.x + Math.cos(angle) * 100, y: c.y + Math.sin(angle) * 100 }, step);
}

function titanPhases(state, c) {
  const phase = c.hp < c.maxHp * 0.33 ? 3 : c.hp < c.maxHp * 0.66 ? 2 : 1;
  if (phase > (c.phase ?? 1)) {
    c.phase = phase;
    announce(state, `The Genesis Titan enters phase ${phase}`, 'danger');
    const adds = phase === 2 ? ['hollow', 'hollow', 'bonefang'] : ['bonefang', 'weaver', 'radwolf', 'radwolf'];
    adds.forEach((type, i) => {
      const angle = (i / adds.length) * Math.PI * 2;
      createCreature(state, type, c.x + Math.cos(angle) * 110, c.y + Math.sin(angle) * 110, { aggro: 30, power: 1 });
    });
  }
  // Slam: a telegraphed ring that hurts anything close.
  c.slam = (c.slam ?? 5) - state.dt;
  if (c.slam <= 0) {
    c.slam = c.phase === 3 ? 4 : 6;
    burst(state, c.x, c.y, '#e05bff', 40);
    playSound(state, 'crash');
    if (distance(c, state.player) < 170) damagePlayer(state, 34, 8, 'the Titan’s shockwave');
  }
}

function special(state, c, spec, targetDistance) {
  if (has(spec, 'cloud') || has(spec, 'plague')) {
    const radius = spec.rank === 'A' ? 190 : 80;
    if (distance(c, state.player) < radius) contaminate(state, 3 * (1 - contaminationFilter(state)) * state.dt);
  }
  if (has(spec, 'plague')) addContamination(state, c.x, c.y, 1.2 * state.dt);
  if (has(spec, 'brood')) {
    c.brood = (c.brood ?? 6) - state.dt;
    if (c.brood <= 0 && targetDistance < 500) {
      c.brood = 9;
      const young = state.creatures.filter((o) => o.parent === c.id).length;
      if (young < 5) {
        createCreature(state, 'spiderling', c.x + randomRange(state, -30, 30), c.y + randomRange(state, -30, 30), { parent: c.id, tideId: c.tideId, aggro: 20, power: 1 });
      }
    }
  }
  if (has(spec, 'titan')) titanPhases(state, c);
}

export function updateCreatures(state, dt) {
  const player = state.player;
  const quiet = quietness(state);
  const leaders = state.creatures.filter((c) => has(CREATURES[c.type], 'leader'));
  const defenders = state.people.filter((p) => !p.hostile);
  const night = isNight(state);

  for (const c of [...state.creatures]) {
    if (c.hp <= 0) continue;
    const spec = CREATURES[c.type];
    c.flash = Math.max(0, c.flash - dt);
    c.strike = Math.max(0, (c.strike ?? 0) - dt);
    c.cooldown = Math.max(0, c.cooldown - dt);
    const playerDistance = distance(c, player);
    if (!c.tideId && playerDistance > ACTIVE_RANGE) continue;
    if (c.dormant) {
      if (playerDistance > 420) continue;
      c.dormant = false;
      announce(state, 'THE GENESIS TITAN AWAKENS', 'danger');
    }
    if (c.poisonLeft > 0) {
      c.poisonLeft -= dt;
      damageCreature(state, c, c.poison * dt, c.provoked ? 'player' : 'defence', { armorBreak: true });
      if (c.hp <= 0) continue;
    }

    const led = leaders.some((l) => l !== c && distance(l, c) < 260);
    c.power = (led ? 1.25 : 1) * (night ? 1.1 : 1);
    c.aggro = Math.max(0, c.aggro - dt);
    let step = spec.speed * (night ? 1.1 : 1) * (led ? 1.1 : 1) * dt;
    const sight = sightOf(state, c);
    const seesPlayer = playerDistance < sight * (1 - quiet) || (player.noise > 0 && playerDistance < 560);

    if (has(spec, 'flee') && (seesPlayer || c.aggro > 0) && playerDistance < sight * 1.4) { flee(state, c, step); continue; }
    if (has(spec, 'timid') && c.hp < c.maxHp * 0.35 && !c.tideId) { flee(state, c, step); continue; }

    const defends = has(spec, 'defend');
    // A grey wolf alone hesitates by day; its pack or the night makes it bold.
    const bold = c.type !== 'wolf' || night || c.provoked || state.creatures.some((o) => o !== c && o.type === 'wolf' && distance(o, c) < 220);
    if (seesPlayer && bold && !has(spec, 'flee') && (!defends || c.provoked)) {
      if (c.aggro <= 0 && has(spec, 'pack')) {
        for (const other of state.creatures) if (other.type === c.type && distance(other, c) < 240) other.aggro = Math.max(other.aggro, 6);
      }
      c.aggro = Math.max(c.aggro, has(spec, 'relentless') ? 60 : 5);
    }

    let target = null;
    if (c.aggro > 0 && (!defends || c.provoked) && playerDistance < Math.max(sight * 1.6, 420)) target = player;
    const defender = nearestOf(defenders, c, 220);
    if (defender && (!target || distance(defender, c) < playerDistance)) target = defender;
    // Marching creatures ignore a distant player and keep to their objective.
    if (c.tideId && target === player && playerDistance > 170) target = null;

    const targetDistance = target ? distance(c, target) : Infinity;
    special(state, c, spec, target ? targetDistance : playerDistance);

    if (c.buried) c.buried = targetDistance > 70 || (c.tideId && targetDistance === Infinity);
    else if (has(spec, 'burrow') && targetDistance > 150 && (target || c.tideId)) c.buried = true;
    if (c.buried) step *= 1.25;
    if (c.buried && c.tideId && c.goal && distance(c, c.goal) < 90) c.buried = false;

    // Wreckers go for the nearest structure of their objective before anything far away.
    if (c.tideId && has(spec, 'wreck') && targetDistance > 90) target = null;

    if (target) {
      const reach = spec.size + 14;
      const gap = distance(c, target);
      if (has(spec, 'ranged') && gap < 270 && gap > reach) {
        c.facing = Math.atan2(target.y - c.y, target.x - c.x);
        if (c.cooldown <= 0) {
          c.cooldown = 1.9;
          fireProjectile(state, c, c.facing, { side: 'creature', damage: spec.damage * c.power, taint: spec.taint ?? 4, speed: 300, range: 300, color: '#8dff5a' });
        }
        if (gap < 150) continue;
      }
      if (has(spec, 'charge') && gap > 90 && gap < 230) step *= 1.8;
      if (gap > reach) advance(state, c, target, step);
      else { c.facing = Math.atan2(target.y - c.y, target.x - c.x); strikeTarget(state, c, target); }
    } else if (c.tideId && c.goal) {
      const owner = c.goalOwner;
      const structure = nearestOf(state.buildings.filter((b) => b.owner === owner && b.type !== 'trap'), c, has(spec, 'wreck') ? 520 : 300);
      if (structure) {
        if (distance(c, structure) > spec.size + TILE * 0.7) { c.aggro = 5; advance(state, c, structure, step); }
        else { c.facing = Math.atan2(structure.y - c.y, structure.x - c.x); strikeBuilding(state, c, structure); }
      } else if (distance(c, c.goal) > 40) advance(state, c, c.goal, step);
    } else if (playerDistance < ACTIVE_RANGE) {
      wander(state, c, step);
    }
  }
  separate(state);
  if (state.player.noise > 0) state.player.noise = Math.max(0, state.player.noise - dt);
}

// Cheap crowd separation so a horde reads as many bodies, not one.
function separate(state) {
  const near = state.creatures.filter((c) => c.tideId || distance(c, state.player) < 600);
  for (let i = 0; i < near.length; i++) {
    for (let j = i + 1; j < near.length; j++) {
      const a = near[i], b = near[j];
      const min = (CREATURES[a.type].size + CREATURES[b.type].size) * 0.7;
      const dx = b.x - a.x, dy = b.y - a.y;
      if (Math.abs(dx) > min || Math.abs(dy) > min) continue;
      const d = Math.hypot(dx, dy) || 1;
      if (d >= min) continue;
      const push = ((min - d) / d) * 0.15;
      if (!buildingAt(state, a.x - dx * push, a.y - dy * push)) { a.x -= dx * push; a.y -= dy * push; }
      if (!buildingAt(state, b.x + dx * push, b.y + dy * push)) { b.x += dx * push; b.y += dy * push; }
    }
  }
}
