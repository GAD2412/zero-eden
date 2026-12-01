// Item icons drawn as small vector shapes, in the same flat, dark-outlined style as the world.
import { ITEMS } from '../data/items.js';

const SHAPES = {
  log: '<rect x="4" y="11" width="24" height="10" rx="5"/><circle cx="23" cy="16" r="3" fill="#0004"/>',
  rock: '<path d="M5 23 L9 11 L18 7 L27 14 L26 25 L12 27 Z"/>',
  leaf: '<path d="M6 26 C6 12 16 5 27 5 C27 18 19 27 6 26 Z"/><path d="M8 24 L21 11" fill="none"/>',
  gear: '<path d="M13 4h6l1 4 3 2 4-2 3 5-3 3v3l3 3-3 5-4-2-3 2-1 4h-6l-1-4-3-2-4 2-3-5 3-3v-3L2 13l3-5 4 2 3-2z"/><circle cx="16" cy="16" r="4" fill="#1c1a16"/>',
  can: '<rect x="8" y="6" width="16" height="22" rx="3"/><path d="M8 12h16M8 22h16" fill="none"/>',
  bar: '<path d="M4 22 L9 12 H27 L22 22 Z"/><path d="M22 22 L27 12 V17 L22 27 H4 V22 Z"/>',
  roll: '<rect x="5" y="9" width="22" height="15" rx="6"/><path d="M12 9v15M19 9v15" fill="none"/>',
  hide: '<path d="M9 5l7 3 7-3 2 8 3 4-5 3-1 8-6-3-6 3-1-8-5-3 3-4z"/>',
  seeds: '<ellipse cx="11" cy="20" rx="4" ry="6"/><ellipse cx="21" cy="20" rx="4" ry="6"/><ellipse cx="16" cy="10" rx="4" ry="6"/>',
  mushroom: '<path d="M4 16c0-14 24-14 24 0z"/><rect x="12" y="16" width="8" height="12" rx="3"/>',
  chip: '<rect x="8" y="8" width="16" height="16" rx="2"/><path d="M12 8V3M20 8V3M12 29v-5M20 29v-5M8 12H3M8 20H3M29 12h-5M29 20h-5" fill="none"/>',
  flask: '<path d="M13 4h6v8l8 13c1 2 0 3-2 3H7c-2 0-3-1-2-3l8-13z"/>',
  drop: '<path d="M16 3C22 13 26 17 26 21a10 8 0 0 1-20 0c0-4 4-8 10-18z"/>',
  armor: '<path d="M6 7l6-3 4 3 4-3 6 3-2 9v11l-8 3-8-3V16z"/>',
  suit: '<circle cx="16" cy="9" r="6"/><path d="M7 29l2-14h14l2 14z"/>',
  crystal: '<path d="M16 2l8 10-8 18-8-18z"/><path d="M8 12h16M16 2v28" fill="none"/>',
  horn: '<path d="M4 20L22 8c5-3 8 8 4 12-3 3-6 0-9 0L8 25z"/>',
  star: '<path d="M16 2l4 9 10 1-8 7 3 10-9-5-9 5 3-10-8-7 10-1z"/>',
  berries: '<circle cx="11" cy="20" r="6"/><circle cx="21" cy="21" r="6"/><circle cx="17" cy="11" r="6"/>',
  meat: '<path d="M7 20C3 10 14 3 22 8s5 17-4 18-9-1-11-6z"/><circle cx="19" cy="15" r="3" fill="#f6ead2"/>',
  fish: '<path d="M4 16c6-10 15-10 20 0-5 10-14 10-20 0z"/><path d="M23 16l7-6v12z"/>',
  bowl: '<path d="M4 15h24c0 8-5 13-12 13S4 23 4 15z"/><path d="M11 10c-2-3 2-4 0-7M19 10c-2-3 2-4 0-7" fill="none"/>',
  cross: '<path d="M12 4h8v8h8v8h-8v8h-8v-8H4v-8h8z"/>',
  arrow: '<path d="M5 27L23 9" fill="none" stroke-width="4"/><path d="M28 4l-2 12-10-10z"/><path d="M4 22l6 6H4z"/>',
  bullet: '<path d="M11 29V13c0-12 10-12 10 0v16z"/>',
  axe: '<path d="M8 29L22 7" fill="none" stroke-width="4"/><path d="M15 5c7-4 14 0 13 11-4-3-8-3-12-2z"/>',
  pick: '<path d="M10 29L19 8" fill="none" stroke-width="4"/><path d="M4 12C12 2 24 3 29 11c-8-3-17-3-25 1z"/>',
  spear: '<path d="M4 28L23 9" fill="none" stroke-width="3"/><path d="M29 3l-3 12-9-9z"/>',
  bow: '<path d="M9 3c20 5 20 21 0 26" fill="none" stroke-width="4"/><path d="M9 3v26" fill="none" stroke-width="1.5"/>',
  rifle: '<path d="M3 19l8-2 3-5h15v5H19l-2 4h-5l-2 7H4z"/>',
  hammer: '<path d="M7 29L19 12" fill="none" stroke-width="4"/><rect x="13" y="3" width="17" height="11" rx="2" transform="rotate(22 21 8)"/>',
  boot: '<path d="M9 4h10v14l9 4v6H8z"/>',
  radar: '<circle cx="16" cy="16" r="12"/><circle cx="16" cy="16" r="6" fill="#1c1a16"/><path d="M16 16l9-9" fill="none"/>',
};

export function iconSvg(shape, color, size = 32) {
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 32 32" fill="${color}" stroke="${color}" stroke-linejoin="round" stroke-linecap="round" stroke-width="2" style="filter:drop-shadow(0 2px 0 #000a)">${SHAPES[shape] ?? SHAPES.rock}</svg>`;
}

export const itemIcon = (id, size) => iconSvg(ITEMS[id].icon[0], ITEMS[id].icon[1], size);
