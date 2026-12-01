export const TILE = 32;
export const MAP_TILES = 160;
export const WORLD_SIZE = TILE * MAP_TILES;
export const REGION_TILES = 10;
export const REGIONS = MAP_TILES / REGION_TILES;
export const REGION_SIZE = TILE * REGION_TILES;

export const clamp = (value, min, max) => (value < min ? min : value > max ? max : value);
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Move an entity toward a point; returns the distance still left. */
export function stepToward(entity, target, step) {
  const dx = target.x - entity.x, dy = target.y - entity.y;
  const length = Math.hypot(dx, dy);
  if (length <= step || length === 0) {
    entity.x = target.x;
    entity.y = target.y;
    return 0;
  }
  entity.x += (dx / length) * step;
  entity.y += (dy / length) * step;
  entity.facing = Math.atan2(dy, dx);
  return length - step;
}

export function regionIndexAt(x, y) {
  const rx = clamp(Math.floor(x / REGION_SIZE), 0, REGIONS - 1);
  const ry = clamp(Math.floor(y / REGION_SIZE), 0, REGIONS - 1);
  return ry * REGIONS + rx;
}

export const regionCenter = (index) => ({
  x: ((index % REGIONS) + 0.5) * REGION_SIZE,
  y: (Math.floor(index / REGIONS) + 0.5) * REGION_SIZE,
});

export function formatClock(seconds) {
  const s = Math.max(0, Math.round(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
