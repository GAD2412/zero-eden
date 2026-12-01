// Damage, death, drops and projectiles for player, creatures and people.
import { CREATURES, RANKS } from '../data/creatures.js';
import { ITEMS } from '../data/items.js';
import { distance, WORLD_SIZE } from '../core/mathUtils.js';
import { randomInt } from '../core/random.js';
import { announce, burst, floatText, newId, playSound } from '../core/events.js';
import { modifier } from '../survivor/research.js';
import { carry, addItem } from '../survivor/inventory.js';
import { contaminate, contaminationFilter, damageProtection } from '../survivor/survivalNeeds.js';
import { killPlayer } from '../survivor/deathRecovery.js';
import { onCreatureKilled } from '../campaign/cataclysm.js';
import { onPersonKilled } from '../factions/diplomacy.js';
import { buildingAt, damageBuilding } from '../settlement/baseBuilding.js';

export function damagePlayer(state, amount, taint = 0, source = 'wounds') {
  const p = state.player;
  if (p.invulnerable > 0 || (state.status !== 'playing' && state.status !== 'endless')) return;
  const dealt = amount * 0.8 * (1 - damageProtection(state));
  p.health -= dealt;
  p.hurt = 0.25;
  if (taint) contaminate(state, taint * (1 - contaminationFilter(state)));
  floatText(state, p.x, p.y - 24, `-${Math.round(dealt)}`, '#ff6b6b');
  playSound(state, 'hurt');
  if (p.health <= 0) killPlayer(state, source);
}

/** source: 'player' | 'ally' | 'defence' | 'faction'. */
export function damageCreature(state, creature, amount, source, options = {}) {
  const spec = CREATURES[creature.type];
  if (creature.hp <= 0 || creature.buried) return 0;
  let dealt = amount * (options.armorBreak ? 1 : 1 - (spec.armor ?? 0));
  if (source === 'player' && 'BAS'.includes(spec.rank)) dealt *= 1 + modifier(state, 'bossDamage');
  creature.hp -= dealt;
  creature.flash = 0.12;
  creature.aggro = 8;
  creature.dormant = false;
  if (source === 'player') {
    creature.provoked = true;
    state.discovered.creatures[creature.type] = true;
    floatText(state, creature.x, creature.y - spec.size - 8, `-${Math.round(dealt)}${spec.armor && !options.armorBreak ? ' (armour)' : ''}`, '#fff');
  }
  if (options.poison) { creature.poison = options.poison; creature.poisonLeft = 4; }
  if (creature.hp <= 0) killCreature(state, creature, source);
  return dealt;
}

export function killCreature(state, creature, source) {
  const index = state.creatures.indexOf(creature);
  if (index < 0) return;
  state.creatures.splice(index, 1);
  creature.hp = 0;
  const spec = CREATURES[creature.type];
  burst(state, creature.x, creature.y, spec.rank === 'E' ? '#b24a3a' : '#a6e22e', 8 + spec.size / 2);
  const loot = {};
  for (const [id, [min, max]] of Object.entries(spec.drops)) addItem(loot, id, randomInt(state, min, max));

  const byPlayer = source === 'player';
  if (byPlayer) {
    state.stats.kills[spec.rank]++;
    state.research.points += RANKS[spec.rank].points / 3;
    state.discovered.creatures[creature.type] = true;
    state.settlement.activity += 0.2;
  }
  // Your kills near you go to the pack; your settlement's kills go to its stock; others drop.
  if (byPlayer && distance(creature, state.player) < 640) {
    const got = [];
    for (const [id, n] of Object.entries(loot)) {
      const taken = carry(state, id, n);
      if (taken) got.push(`+${taken} ${ITEMS[id].name}`);
      if (taken < n) dropCache(state, creature, id, n - taken);
    }
    if (got.length) floatText(state, creature.x, creature.y, got.join('  '), '#ffe27a');
  } else if (source === 'defence' || source === 'ally') {
    for (const [id, n] of Object.entries(loot)) addItem(state.settlement.stock, id, n);
  } else if ('BAS'.includes(spec.rank)) {
    for (const [id, n] of Object.entries(loot)) dropCache(state, creature, id, n);
  }
  if ('BAS'.includes(spec.rank) && (byPlayer || source === 'defence')) {
    announce(state, `${spec.name} (rank ${spec.rank}) slain!`, 'good');
  }
  onCreatureKilled(state, creature, source);
}

function dropCache(state, at, id, n) {
  if (n <= 0) return;
  let cache = state.caches.find((c) => c.label === 'Spoils' && distance(c, at) < 60);
  if (!cache) state.caches.push(cache = { x: at.x, y: at.y, items: {}, label: 'Spoils' });
  addItem(cache.items, id, n);
}

export function damagePerson(state, person, amount, source) {
  if (person.hp <= 0) return;
  person.hp -= amount;
  person.flash = 0.12;
  if (person.hp > 0) return;
  state.people.splice(state.people.indexOf(person), 1);
  burst(state, person.x, person.y, '#b24a3a', 8);
  onPersonKilled(state, person, source);
}

export function fireProjectile(state, from, angle, options) {
  const speed = options.speed ?? 520;
  state.projectiles.push({
    id: newId(state), x: from.x, y: from.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
    life: (options.range ?? 360) / speed, side: options.side, damage: options.damage,
    taint: options.taint ?? 0, poison: options.poison ?? 0, armorBreak: !!options.armorBreak,
    faction: options.faction ?? null, color: options.color ?? '#ffe9a8',
  });
}

/** side: 'player' and 'ally' hit creatures and hostile people; 'creature' and 'hostile' hit yours. */
export function updateProjectiles(state, dt) {
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const s = state.projectiles[i];
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.life -= dt;
    let hit = s.life <= 0 || s.x < 0 || s.y < 0 || s.x > WORLD_SIZE || s.y > WORLD_SIZE;
    if (s.side === 'player' || s.side === 'ally') {
      const target = state.creatures.find((c) => !c.buried && distance(c, s) < CREATURES[c.type].size + 5);
      if (target) {
        damageCreature(state, target, s.damage, s.side === 'player' ? 'player' : 'defence', s);
        hit = true;
      } else {
        const foe = state.people.find((p) => p.hostile && distance(p, s) < 12);
        if (foe) { damagePerson(state, foe, s.damage, s.side); hit = true; }
        else if (s.side === 'player') {
          const b = buildingAt(state, s.x, s.y);
          if (b && b.owner !== 'player') { damageBuilding(state, b, s.damage * 0.5, 'player'); hit = true; }
        }
      }
    } else if (distance(state.player, s) < 12 && (s.side === 'creature' || s.faction)) {
      damagePlayer(state, s.damage, s.taint, s.side === 'creature' ? 'venom' : 'a rifle shot');
      hit = true;
    } else {
      const person = state.people.find((p) => !p.hostile && distance(p, s) < 12);
      if (person) { damagePerson(state, person, s.damage, s.side); hit = true; }
    }
    if (hit) state.projectiles.splice(i, 1);
  }
}
