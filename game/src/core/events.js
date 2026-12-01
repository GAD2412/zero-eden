// The world log and the banner players see. Systems report what happened; the HUD renders it.

export function announce(state, text, kind = 'info') {
  state.log.push({ time: state.time, text, kind });
  if (state.log.length > 60) state.log.shift();
  if (kind !== 'info') state.banner = { text, kind, until: state.time + 6 };
}

/** Short floating combat/loot text in the world. */
export function floatText(state, x, y, text, color = '#fff') {
  state.floaters.push({ x, y, text, color, life: 1.1 });
  if (state.floaters.length > 60) state.floaters.shift();
}

export function burst(state, x, y, color, count = 6) {
  state.bursts.push({ x, y, color, count, life: 0.45 });
  if (state.bursts.length > 50) state.bursts.shift();
}

export function playSound(state, name) {
  if (state.sounds.length < 12) state.sounds.push(name);
}

export const newId = (state) => ++state.lastId;
