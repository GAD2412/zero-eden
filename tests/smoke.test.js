import test from 'node:test';
import assert from 'node:assert/strict';
import { createState } from '../game/src/core/gameState.js';
import { stepSimulation, idleIntent } from '../game/src/core/simulation.js';

test('a fresh world simulates ten minutes without errors or invalid values', () => {
  const state = createState(7);
  state.player.invulnerable = 1e9;
  for (let i = 0; i < 30 * 600; i++) stepSimulation(state, idleIntent());
  for (const [id, f] of Object.entries(state.factions)) {
    for (const value of [f.population, f.military, f.stock.food, f.stock.water, f.stock.materials]) {
      assert.ok(Number.isFinite(value) && value >= -1e-6, `${id} has invalid value ${value}`);
    }
  }
  assert.ok(state.player.thirst >= 0 && state.player.hunger >= 0);
  console.log({
    creatures: state.creatures.length, evolutions: state.stats.evolutionsSeen, tidesFormed: state.tideDirector.formed,
    fallen: state.stats.factionsFallen, bloom: state.bloom.toFixed(1),
    factions: Object.entries(state.factions).map(([id, f]) => `${id}:L${f.level} p${f.population} f${Math.round(f.stock.food)} m${Math.round(f.stock.materials)} def${Math.round(f.defense)}`),
  });
  console.log(state.log.filter((l) => l.kind !== 'info').slice(-14).map((l) => `${Math.round(l.time)} ${l.text}`));
});
