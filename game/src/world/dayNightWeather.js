// 240 s of play is one day (10 s per hour). Weather is rolled per spell and changes
// water production, travel, thirst and contamination.
import { announce } from '../core/events.js';
import { nextRandom, randomRange } from '../core/random.js';

export const SECONDS_PER_DAY = 240;
const SECONDS_PER_HOUR = 10;
const START_HOUR = 7;

export const hourOf = (state) => (START_HOUR + state.time / SECONDS_PER_HOUR) % 24;
export const dayOf = (state) => Math.floor((START_HOUR + state.time / SECONDS_PER_HOUR) / 24) + 1;
export const isNight = (state) => { const h = hourOf(state); return h >= 20 || h < 5; };

/** 0 = full daylight, 1 = deepest night. */
export function darkness(state) {
  const h = hourOf(state);
  if (h >= 7 && h < 18) return 0;
  if (h >= 21 || h < 4) return 1;
  return h >= 18 ? (h - 18) / 3 : (7 - h) / 3;
}

export const clockText = (state) => {
  const h = hourOf(state);
  return `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
};

export const WEATHER = {
  clear: { name: 'Clear', effect: 'Normal conditions.' },
  rain: { name: 'Rain', effect: 'Collectors x2. Washes a little contamination.' },
  sandstorm: { name: 'Sandstorm', effect: 'Move -20%, thirst x1.5, sight reduced.' },
  storm: { name: 'Contamination Storm', effect: 'Contamination rises everywhere. Exposure x1.5.' },
  drought: { name: 'Water Shortage', effect: 'Collectors -60%, thirst x1.3.' },
};

export function updateWeather(state) {
  if (state.time < state.weather.until) return;
  const roll = nextRandom(state);
  const type = state.weather.type !== 'clear' || roll < 0.45 ? 'clear' : roll < 0.65 ? 'rain' : roll < 0.77 ? 'sandstorm' : roll < 0.89 ? 'storm' : 'drought';
  state.weather = { type, until: state.time + randomRange(state, 45, type === 'clear' ? 150 : 80) };
  if (type !== 'clear') announce(state, `${WEATHER[type].name}: ${WEATHER[type].effect}`, 'weather');
}
