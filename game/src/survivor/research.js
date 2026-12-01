// Unlocked research changes play through named modifiers.
import { RESEARCH } from '../data/research.js';
import { announce, playSound } from '../core/events.js';
import { countAvailable, payCost } from './inventory.js';

export function modifier(state, key) {
  let total = 0;
  for (const id of state.research.done) total += RESEARCH[id].effect[key] ?? 0;
  return total;
}

export function researchBlocker(state, id) {
  const node = RESEARCH[id];
  if (state.research.done.includes(id)) return 'Done';
  if (node.needs && !state.research.done.includes(node.needs)) return `Needs ${RESEARCH[node.needs].name}`;
  if (state.research.points < node.points) return `Needs ${node.points} points (research station, kills)`;
  if (countAvailable(state, 'core') < node.cores) return `Needs ${node.cores} Mutation Core`;
  return null;
}

export function unlockResearch(state, id) {
  if (researchBlocker(state, id)) return false;
  const node = RESEARCH[id];
  if (node.cores && !payCost(state, { core: node.cores })) return false;
  state.research.points -= node.points;
  state.research.done.push(id);
  announce(state, `Research complete: ${node.name}. ${node.desc}`, 'good');
  playSound(state, 'craft');
  return true;
}
