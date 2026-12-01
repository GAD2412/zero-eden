// Regional contamination: the value every other system reads. It drifts toward each biome's
// baseline (rising with the Genesis Bloom), spreads to neighbours and is pushed down by
// decontaminators. Pressure accumulates in hot regions and feeds beast tides.
import { BIOMES } from '../data/biomes.js';
import { REGIONS, REGION_SIZE, clamp, regionIndexAt, regionCenter } from '../core/mathUtils.js';
import { nextRandom } from '../core/random.js';
import { regionBiome } from './worldGeneration.js';

export const DIRTY_WATER_LEVEL = 25;

export function createRegions(state) {
  const count = REGIONS * REGIONS;
  state.regions = { base: [], level: [], purified: [], pressure: [] };
  for (let i = 0; i < count; i++) {
    const base = BIOMES[regionBiome(state, i)].baseContamination * (0.8 + nextRandom(state) * 0.4);
    state.regions.base.push(base);
    state.regions.level.push(base);
    state.regions.purified.push(0);
    state.regions.pressure.push(base > 40 ? nextRandom(state) * 2 : 0);
  }
}

export const contaminationAt = (state, x, y) => state.regions.level[regionIndexAt(x, y)];

export function addContamination(state, x, y, amount) {
  const i = regionIndexAt(x, y);
  state.regions.level[i] = clamp(state.regions.level[i] + amount, 0, 100);
}

/** Called by settlement production while a decontaminator is powered. */
export function purifyAround(state, x, y, strength, radius) {
  forRegionsNear(x, y, radius, (i) => {
    state.regions.purified[i] = Math.min(60, state.regions.purified[i] + strength);
  });
}

export function forRegionsNear(x, y, radius, visit) {
  for (let i = 0; i < REGIONS * REGIONS; i++) {
    const c = regionCenter(i);
    if (Math.hypot(c.x - x, c.y - y) <= radius + REGION_SIZE / 2) visit(i);
  }
}

/** One world tick (5 s of game time). */
export function updateContamination(state) {
  const { base, level, purified, pressure } = state.regions;
  const bloom = state.bloom * 0.18;
  const storm = state.weather.type === 'storm';
  const rain = state.weather.type === 'rain';
  const previous = level.slice();
  for (let i = 0; i < level.length; i++) {
    const x = i % REGIONS, y = Math.floor(i / REGIONS);
    let sum = 0, n = 0;
    if (x > 0) { sum += previous[i - 1]; n++; }
    if (x < REGIONS - 1) { sum += previous[i + 1]; n++; }
    if (y > 0) { sum += previous[i - REGIONS]; n++; }
    if (y < REGIONS - 1) { sum += previous[i + REGIONS]; n++; }
    const target = clamp(base[i] + bloom - purified[i], 0, 100);
    let value = previous[i] + (target - previous[i]) * 0.06 + (sum / n - previous[i]) * 0.02;
    if (storm) value += base[i] > 20 ? 1.6 : 0.8;
    if (rain) value -= 0.25;
    level[i] = clamp(value, 0, 100);
    purified[i] = Math.max(0, purified[i] - 0.15);
    pressure[i] = clamp(pressure[i] + Math.max(0, level[i] - 35) / 260, 0, 12);
  }
}

export const averageContamination = (state) =>
  state.regions.level.reduce((sum, v) => sum + v, 0) / state.regions.level.length;
