// Contamination breeds stronger creatures. Every creature, near or far, absorbs mutation from
// the region it lives in and changes species when its chain threshold is reached.
import { CREATURES, RANKS } from '../data/creatures.js';
import { BIOMES } from '../data/biomes.js';
import { announce, burst, floatText } from '../core/events.js';
import { distance } from '../core/mathUtils.js';
import { contaminationAt } from '../world/contamination.js';
import { biomeAt } from '../world/terrain.js';

export const MUTATION_FLOOR = 30;
const WILD_CAP = { B: 5, A: 1 };

export function mutationRate(state, creature) {
  return Math.max(0, contaminationAt(state, creature.x, creature.y) - MUTATION_FLOOR) / 22;
}

export function evolveCreature(state, creature) {
  const from = CREATURES[creature.type];
  const type = from.evolves;
  const to = CREATURES[type];
  creature.type = type;
  creature.maxHp = to.hp;
  creature.hp = to.hp;
  creature.mutation = 0;
  state.stats.evolutionsSeen++;
  const where = BIOMES[biomeAt(state.seed, creature.x, creature.y)].name;
  if (distance(creature, state.player) < 700) {
    burst(state, creature.x, creature.y, '#b6ff3b', 22);
    floatText(state, creature.x, creature.y - 30, `EVOLVED: ${to.name} [${to.rank}]`, '#b6ff3b');
    announce(state, `${from.name} evolved into ${to.name} (rank ${to.rank}) from contamination`, 'mutation');
  } else if (to.rank === 'B' || to.rank === 'A') {
    announce(state, `A ${RANKS[to.rank].label} ${to.name} evolved in the ${where}`, 'mutation');
  }
}

/** One world tick (5 s). */
export function updateEvolution(state) {
  const population = {};
  for (const c of state.creatures) population[CREATURES[c.type].rank] = (population[CREATURES[c.type].rank] ?? 0) + 1;
  for (const creature of state.creatures) {
    const spec = CREATURES[creature.type];
    if (!spec.evolves) continue;
    creature.mutation = Math.min(spec.evolveAt, creature.mutation + mutationRate(state, creature));
    if (creature.mutation < spec.evolveAt) continue;
    const rank = CREATURES[spec.evolves].rank;
    if (WILD_CAP[rank] !== undefined && (population[rank] ?? 0) >= WILD_CAP[rank]) continue;
    population[rank] = (population[rank] ?? 0) + 1;
    evolveCreature(state, creature);
  }
}
