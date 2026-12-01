import { SAVE_VERSION } from './gameState.js';

const KEY = 'zero-eden-save';

export function serialize(state) {
  return JSON.stringify({ ...state, floaters: [], bursts: [], sounds: [], projectiles: [] });
}

export function deserialize(text) {
  const state = JSON.parse(text);
  if (state.version !== SAVE_VERSION) throw new Error('Save from another version');
  return state;
}

export function saveGame(state, storage = globalThis.localStorage) {
  try {
    storage.setItem(KEY, serialize(state));
    return true;
  } catch {
    return false;
  }
}

export function loadGame(storage = globalThis.localStorage) {
  try {
    const text = storage.getItem(KEY);
    return text ? deserialize(text) : null;
  } catch {
    return null;
  }
}

export const clearSave = (storage = globalThis.localStorage) => storage.removeItem(KEY);
