// Towers, turrets, traps, and the people who fight: your settlers, allied defenders, raiders.
import { BUILDINGS } from '../data/buildings.js';
import { CREATURES } from '../data/creatures.js';
import { distance, stepToward, TILE } from '../core/mathUtils.js';
import { randomRange, nextRandom } from '../core/random.js';
import { newId, burst, playSound } from '../core/events.js';
import { modifier } from '../survivor/research.js';
import { coreOf, removeItem } from '../survivor/inventory.js';
import { damageCreature, fireProjectile } from '../combat/combat.js';
import { damageBuilding, buildingAt } from './baseBuilding.js';

export function createPerson(state, faction, role, x, y, extra = {}) {
  const person = { id: newId(state), faction, role, x, y, homeX: x, homeY: y, hp: role === 'settler' ? 60 : 80, cooldown: 0, flash: 0, facing: 0, hostile: false, ...extra };
  person.maxHp = person.hp;
  state.people.push(person);
  return person;
}

function nearestCreature(state, from, range) {
  let best = null, bestDistance = Infinity;
  for (const c of state.creatures) {
    if (c.buried || c.dormant) continue;
    const d = distance(c, from);
    if (d >= range || !(c.tideId || c.aggro > 0)) continue;
    // Shoot tide members and angry beasts, not grazing wildlife; a tide leader comes first.
    const score = c.isLeader ? d - 1000 : d;
    if (score < bestDistance) { best = c; bestDistance = score; }
  }
  return best;
}

const aim = (from, to) => Math.atan2(to.y - from.y, to.x - from.x);

function updateEmplacements(state, dt) {
  const boost = 1 + modifier(state, 'defenderDamage');
  for (const b of state.buildings) {
    b.flash = Math.max(0, b.flash - dt);
    const work = BUILDINGS[b.type].work;
    if (work !== 'tower' && work !== 'turret' && work !== 'trap') continue;
    const mine = b.owner === 'player';

    if (work === 'trap') {
      b.cooldown = Math.max(0, b.cooldown - dt);
      if (b.cooldown > 0) continue;
      const victim = state.creatures.find((c) => !c.buried && distance(c, b) < TILE * 0.7 + CREATURES[c.type].size * 0.5);
      if (!victim) continue;
      b.cooldown = 1;
      damageCreature(state, victim, 30, mine ? 'defence' : 'faction');
      burst(state, b.x, b.y, '#d8d8d8', 6);
      damageBuilding(state, b, 10, 'wear');
      continue;
    }

    b.cooldown -= dt;
    if (b.cooldown > 0) continue;
    const range = BUILDINGS[b.type].range * (b.level > 1 ? 1.15 : 1);
    const target = nearestCreature(state, b, range) ?? state.people.find((p) => (mine ? p.hostile && distance(p, b) < range : false));
    const intruder = !mine && state.factions[b.owner]?.provoked && distance(state.player, b) < range;
    if (!target && !intruder) { b.cooldown = 0.25; continue; }

    if (mine) {
      const ammo = work === 'turret' ? 'bullet' : 'arrow';
      if (work === 'tower' && state.settlement.population <= 0) { b.status = 'No settler to man it'; b.cooldown = 1; continue; }
      if (work === 'turret' && !b.powered) { b.status = 'No power'; b.cooldown = 1; continue; }
      if (!removeItem(state.settlement.stock, ammo, 1)) { b.status = `No ${ammo}s in stock`; b.cooldown = 1; continue; }
      b.status = null;
    }
    b.cooldown = work === 'turret' ? 0.4 : 1.2;
    const mark = target ?? state.player;
    const damage = (work === 'turret' ? 17 : 24) * (b.level > 1 ? 1.4 : 1) * (mine ? boost : 1);
    fireProjectile(state, b, aim(b, mark), {
      side: intruder && !target ? 'hostile' : 'ally', faction: mine ? null : b.owner,
      damage: intruder && !target ? damage * 0.5 : damage, range: range + 40, speed: 640, color: work === 'turret' ? '#7ef3ff' : '#f3d58a',
    });
    if (mine && nextRandom(state) < 0.4) playSound(state, 'shot');
  }
}

/** Keep one visible settler per head of population, up to a dozen. */
function syncSettlers(state) {
  const core = coreOf(state);
  const wanted = core ? Math.min(12, state.settlement.population) : 0;
  const settlers = state.people.filter((p) => p.faction === 'player' && p.role === 'settler');
  for (let i = settlers.length; i < wanted; i++) {
    // Settlers take posts all around the yard.
    const angle = i * 2.4;
    const radius = 85 + (i % 3) * 38;
    createPerson(state, 'player', 'settler', core.x + Math.cos(angle) * radius, core.y + Math.sin(angle) * radius * 0.8);
  }
  for (const extra of settlers.slice(wanted)) state.people.splice(state.people.indexOf(extra), 1);
}

function walk(state, person, goal, speed, dt) {
  const before = { x: person.x, y: person.y };
  stepToward(person, goal, speed * dt);
  const wall = buildingAt(state, person.x, person.y);
  if (!wall || !BUILDINGS[wall.type].solid) return null;
  const friendly = wall.owner === person.faction;
  if (friendly && BUILDINGS[wall.type].gate) return null;
  person.x = before.x;
  person.y = before.y;
  return friendly ? null : wall;
}

function raiderThink(state, person, dt) {
  const core = coreOf(state);
  const player = state.player;
  const defender = state.people.find((p) => !p.hostile && distance(p, person) < 220);
  const mark = distance(player, person) < 240 ? player : defender;
  if (mark) {
    person.facing = aim(person, mark);
    if (distance(person, mark) > 170) walk(state, person, mark, 60, dt);
    if (person.cooldown <= 0) {
      person.cooldown = 1.7;
      fireProjectile(state, person, person.facing + randomRange(state, -0.12, 0.12), { side: 'hostile', faction: person.faction, damage: 7, range: 240, speed: 460, color: '#ff9a6b' });
    }
    return;
  }
  if (!core) return;
  if (distance(person, core) > 46) {
    const wall = walk(state, person, core, 55, dt);
    if (wall && person.cooldown <= 0) { person.cooldown = 1.2; damageBuilding(state, wall, 16, 'raiders'); }
    return;
  }
  // At the core: grab supplies and carry them in the party's name.
  if (person.cooldown > 0) return;
  person.cooldown = 2;
  const party = state.parties.find((p) => p.id === person.partyId);
  const id = Object.keys(state.settlement.stock)[0];
  if (id && party) {
    const n = Math.min(4, state.settlement.stock[id]);
    removeItem(state.settlement.stock, id, n);
    party.loot.materials += n;
  } else damageBuilding(state, core, 12, 'raiders');
}

function guardThink(state, person, dt) {
  const hostile = person.hostile;
  let mark = null;
  if (hostile) mark = distance(state.player, person) < 330 ? state.player : null;
  else mark = nearestCreature(state, person, 260) ?? state.people.find((p) => p.hostile && distance(p, person) < 260) ?? null;
  if (!mark) {
    const home = { x: person.homeX, y: person.homeY };
    if (distance(person, home) > 20) walk(state, person, home, 45, dt);
    else if (nextRandom(state) < 0.005) {
      person.homeX += randomRange(state, -50, 50);
      person.homeY += randomRange(state, -50, 50);
    }
    return;
  }
  person.facing = aim(person, mark);
  if (person.cooldown > 0) return;
  const settler = person.role === 'settler';
  person.cooldown = settler ? 1.8 : 1.1;
  const boost = person.faction === 'player' ? 1 + modifier(state, 'defenderDamage') : 1;
  fireProjectile(state, person, person.facing, {
    side: hostile ? 'hostile' : 'ally', faction: person.faction,
    damage: (settler ? 9 : hostile ? 9 : 20) * boost, range: 300, speed: 500, color: hostile ? '#ff9a6b' : '#c8f08a',
  });
}

export function updateDefenses(state, dt) {
  updateEmplacements(state, dt);
  syncSettlers(state);
  for (const person of [...state.people]) {
    if (person.hp <= 0) continue;
    person.cooldown = Math.max(0, person.cooldown - dt);
    person.flash = Math.max(0, person.flash - dt);
    if (person.role === 'raider') raiderThink(state, person, dt);
    else guardThink(state, person, dt);
  }
}
