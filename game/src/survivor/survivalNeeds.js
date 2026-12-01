// Hunger, thirst, stamina and contamination, each with consequences for what you can do.
import { ITEMS } from '../data/items.js';
import { BIOMES } from '../data/biomes.js';
import { clamp, distance } from '../core/mathUtils.js';
import { contaminationAt } from '../world/contamination.js';
import { biomeAt } from '../world/terrain.js';
import { modifier } from './research.js';
import { killPlayer } from './deathRecovery.js';

export const HUNGER_PER_SECOND = 100 / 420;
export const THIRST_PER_SECOND = 100 / 330;

const equipped = (state, slot) => ITEMS[state.player.equipment[slot]] ?? null;

export const contaminationFilter = (state) =>
  clamp((equipped(state, 'armor')?.filter ?? 0) + modifier(state, 'filter'), 0, 0.92);

export const damageProtection = (state) =>
  clamp((equipped(state, 'armor')?.protect ?? 0) + modifier(state, 'protect'), 0, 0.75);

export const quietness = (state) => equipped(state, 'boots')?.quiet ?? 0;

export const maxHealth = (state) => 100 - Math.max(0, state.player.contamination - 40) * 0.6;

/** Contamination points per second from the air where you stand. */
export function exposureRate(state) {
  const level = contaminationAt(state, state.player.x, state.player.y);
  const storm = state.weather.type === 'storm' ? 1.5 : 1;
  return (Math.max(0, level - 25) / 75) * 0.9 * storm * (1 - contaminationFilter(state));
}

export function thirstMultiplier(state) {
  const biome = BIOMES[biomeAt(state.seed, state.player.x, state.player.y)];
  const weather = state.weather.type === 'sandstorm' ? 1.5 : state.weather.type === 'drought' ? 1.3 : 1;
  return (biome.thirst ?? 1) * weather * Math.max(0.2, 1 + modifier(state, 'thirst'));
}

export function speedMultiplier(state) {
  const p = state.player;
  let speed = 1 + modifier(state, 'speed') - (equipped(state, 'armor')?.slow ?? 0);
  if (p.hunger < 25 || p.thirst < 25) speed -= 0.15;
  if (state.weather.type === 'sandstorm') speed -= 0.2;
  return Math.max(0.4, speed);
}

export function nearRestSpot(state) {
  return state.buildings.some((b) => b.owner === 'player' && (b.type === 'bedroll' || b.type === 'core') && distance(b, state.player) < 90);
}

export function contaminate(state, amount) {
  state.player.contamination = clamp(state.player.contamination + amount, 0, 100);
}

export function updateSurvival(state, dt) {
  const p = state.player;
  const work = p.running ? 1.6 : 1;
  p.hunger = clamp(p.hunger - HUNGER_PER_SECOND * Math.max(0.2, 1 + modifier(state, 'hunger')) * work * dt, 0, 100);
  p.thirst = clamp(p.thirst - THIRST_PER_SECOND * thirstMultiplier(state) * work * dt, 0, 100);

  const regen = p.hunger < 25 || p.thirst < 25 ? 7 : 15;
  p.stamina = clamp(p.stamina + (p.running ? -18 : regen) * dt, 0, 100);

  const exposure = exposureRate(state);
  contaminate(state, exposure > 0 ? exposure * dt : -0.06 * dt);

  let harm = 0;
  if (p.hunger <= 0) harm += 0.8;
  if (p.thirst <= 0) harm += 1.4;
  const sickness = 1 + Math.max(-0.9, modifier(state, 'maxContamDamage'));
  if (p.contamination >= 100) harm += 3 * sickness;
  else if (p.contamination > 70) harm += 0.6 * sickness;

  let heal = modifier(state, 'regen');
  if (p.hunger > 60 && p.thirst > 60 && p.contamination < 50) heal += nearRestSpot(state) ? 2.5 : 0.4;

  p.health = Math.min(maxHealth(state), p.health + (heal - harm) * dt);
  if (p.health <= 0) killPlayer(state, p.thirst <= 0 ? 'thirst' : p.hunger <= 0 ? 'starvation' : 'contamination sickness');
}
