// Composes the world: camera, ground, everything sorted by depth, effects, light and weather.
import { CREATURES, RANKS } from '../data/creatures.js';
import { BUILDINGS } from '../data/buildings.js';
import { ITEMS } from '../data/items.js';
import { FACTIONS } from '../data/factions.js';
import { TILE, WORLD_SIZE, distance, clamp } from '../core/mathUtils.js';
import { hashNoise } from '../core/random.js';
import { darkness } from '../world/dayNightWeather.js';
import { contaminationAt } from '../world/contamination.js';
import { coreOf, BUILD_RADIUS } from '../survivor/inventory.js';
import { weaponOf } from '../survivor/playerActions.js';
import { drawTerrain, drawContamination } from './terrainRenderer.js';
import { drawCreature } from './creatureArt.js';
import { drawBuilding } from './buildingArt.js';
import { drawNode, drawCache, drawPerson, weaponShape } from './sceneryArt.js';
import { bar, box, glow, label, oval, stroke } from './drawingKit.js';

let darkCanvas = null;

export function createCamera() {
  return { x: 0, y: 0, zoom: 1.4, ready: false, focus: null, shake: 0 };
}

/** The camera leans toward the nearest danger so you see it before it arrives. */
export function updateCamera(camera, state, width, height) {
  const p = state.player;
  camera.zoom = camera.fixedZoom ?? clamp(Math.min(width / 900, height / 560), 0.75, 2);
  let tx = p.x, ty = p.y;
  if (camera.focus) { tx = camera.focus.x; ty = camera.focus.y; }
  else {
    let threat = null, nearest = 760;
    for (const c of state.creatures) {
      if (!c.tideId && CREATURES[c.type].rank !== 'S') continue;
      const d = distance(c, p);
      if (d < nearest) { nearest = d; threat = c; }
    }
    if (threat) {
      tx += clamp((threat.x - p.x) * 0.3, -170, 170);
      ty += clamp((threat.y - p.y) * 0.3, -110, 110);
    }
  }
  const ease = camera.ready && !camera.focus ? 0.12 : 1;
  camera.x += (tx - camera.x) * ease;
  camera.y += (ty - camera.y) * ease;
  const halfW = width / camera.zoom / 2, halfH = height / camera.zoom / 2;
  camera.x = clamp(camera.x, halfW, WORLD_SIZE - halfW);
  camera.y = clamp(camera.y, halfH, WORLD_SIZE - halfH);
  camera.ready = true;
}

export const screenToWorld = (camera, canvas, sx, sy) => ({
  x: camera.x + (sx - canvas.clientWidth / 2) / camera.zoom,
  y: camera.y + (sy - canvas.clientHeight / 2) / camera.zoom,
});

const inside = (view, o, pad = 120) => o.x > view.left - pad && o.x < view.right + pad && o.y > view.top - pad && o.y < view.bottom + pad;

const ownerColor = (state, owner) => (owner === 'player' ? '#ffd27a' : FACTIONS[owner].color);

function drawGroundMarks(g, state, view) {
  const core = coreOf(state);
  if (core) {
    g.setLineDash([10, 10]);
    g.strokeStyle = 'rgba(255,210,122,0.45)';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(core.x, core.y, BUILD_RADIUS, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);
  }
  for (const [id, f] of Object.entries(state.factions)) {
    if (!inside(view, f, 320)) continue;
    g.globalAlpha = f.alive ? 0.16 : 0.1;
    oval(g, f.x, f.y, 250, 250, f.alive ? FACTIONS[id].color : '#000', 0);
    g.globalAlpha = 1;
  }
  // Tide members stand on a red ring so a horde reads at a glance.
  for (const c of state.creatures) {
    if (!c.tideId || c.buried || !inside(view, c)) continue;
    const size = CREATURES[c.type].size;
    oval(g, c.x, c.y + size * 0.4, size * 1.35, size * 0.6, 'rgba(255,50,40,0.28)', 0);
  }
}

function drawStructure(g, state, b, time) {
  const working = b.type === 'generator' ? b.fuelLeft > 0 : b.type === 'turret' || b.type === 'decon' ? b.powered !== false : b.type === 'farm' ? b.watered !== false : true;
  if (b.flash > 0) g.filter = 'brightness(1.9)';
  drawBuilding(g, b.type, b.x, b.y, time, { color: ownerColor(state, b.owner), level: b.level, working });
  g.filter = 'none';
  if (b.hp < b.maxHp - 1) bar(g, b.x, b.y + BUILDINGS[b.type].size * TILE * 0.5 - 4, BUILDINGS[b.type].size * 28, b.hp / b.maxHp, b.hp / b.maxHp > 0.5 ? '#8fe06a' : '#ff6a4a');
  if (b.owner === 'player' && b.status) label(g, b.status, b.x, b.y - 44, 11, '#ffb0a0');
}

function drawMonster(g, state, c, time, scanning) {
  const spec = CREATURES[c.type];
  if (c.buried) {
    oval(g, c.x, c.y + 6, 18, 8, '#7a5a38');
    for (let i = 0; i < 3; i++) oval(g, c.x - 12 + i * 12, c.y + 2 - ((time * 14 + i * 5) % 9), 3, 3, '#a8865a', 0);
    return;
  }
  if (c.flash > 0) g.filter = 'brightness(2.4)';
  const moving = c.aggro > 0 || c.tideId || c.wander;
  drawCreature(g, c.type, c.x, c.y, c.facing, time + c.id, { still: !moving, lunge: c.strike > 0 ? 1 : 0 });
  g.filter = 'none';
  const top = c.y - spec.size * ('BAS'.includes(spec.rank) ? 2.3 : 2) - 4;
  const named = 'BAS'.includes(spec.rank) || (spec.rank === 'C') || (scanning && distance(c, state.player) < 420) || c.mutation > (spec.evolveAt ?? 1e9) * 0.6;
  if (c.hp < c.maxHp) bar(g, c.x, top, Math.max(26, spec.size * 2), c.hp / c.maxHp, '#ff5a4a', 'BAS'.includes(spec.rank) ? 8 : 4);
  if (named) label(g, `[${spec.rank}] ${spec.name}`, c.x, top - 6, 'BAS'.includes(spec.rank) ? 15 : 11, RANKS[spec.rank].color);
  if (spec.evolves && c.mutation > spec.evolveAt * 0.35 && (scanning || distance(c, state.player) < 260)) {
    bar(g, c.x, top + 6, 28, c.mutation / spec.evolveAt, '#b6ff3b', 3);
    if (c.mutation > spec.evolveAt * 0.6) label(g, `mutating ${Math.round((100 * c.mutation) / spec.evolveAt)}%`, c.x, top - 19, 10, '#b6ff3b');
  }
  if (scanning && distance(c, state.player) < 170) label(g, `${Math.ceil(c.hp)} hp · ${spec.weakness}`, c.x, c.y + spec.size + 14, 10, '#cfeaff');
}

function drawHuman(g, state, o, time) {
  const color = o.faction === 'player' ? '#c8a05a' : FACTIONS[o.faction].color;
  if (o.flash > 0) g.filter = 'brightness(2)';
  drawPerson(g, o.x, o.y, o.facing, time + o.id, {
    body: color, trim: o.hostile ? '#ff4a3a' : '#fff8', hair: o.role === 'settler' ? '#6a4a2a' : '#222', legs: '#3a3a3a',
    weapon: o.role === 'settler' ? 'spear' : 'rifle', scale: 0.9, moving: false,
  });
  g.filter = 'none';
  if (o.hp < o.maxHp) bar(g, o.x, o.y - 44, 24, o.hp / o.maxHp, o.hostile ? '#ff5a4a' : '#8fe06a', 3);
  if (o.role === 'defender') label(g, `ALLY · ${FACTIONS[o.faction].name}`, o.x, o.y - 48, 10, color);
  if (o.role === 'raider') label(g, 'RAIDER', o.x, o.y - 48, 11, '#ff7a5a');
}

function drawPlayer(g, state, time) {
  const p = state.player;
  const armor = p.equipment.armor;
  const body = armor === 'purifier_suit' ? '#d8fff4' : armor === 'carapace' ? '#a8602a' : armor === 'scrap_plate' ? '#8a949c' : armor === 'hide_vest' ? '#8a5a34' : '#2f7f8a';
  glow(g, p.x, p.y + 6, 34, '#ffe9b0', 0.35);
  oval(g, p.x, p.y + 11, 17, 8, 'rgba(255,225,120,0.35)', 0);
  g.globalAlpha = p.invulnerable > 0 && Math.floor(time * 10) % 2 ? 0.5 : 1;
  if (p.hurt > 0) g.filter = 'brightness(1.8) saturate(2)';
  drawPerson(g, p.x, p.y, p.facing, time, {
    body, trim: '#ffd27a', pack: true, suit: armor === 'purifier_suit', moving: p.moving, swing: p.swing,
    weapon: weaponShape(p.equipment.weapon), scale: 1.15,
  });
  g.filter = 'none';
  g.globalAlpha = 1;
  label(g, 'YOU', p.x, p.y - 52, 11, '#ffe27a');
  if (p.swing > 0) {
    const range = weaponOf(state).range ?? 40;
    g.beginPath();
    g.arc(p.x, p.y - 8, range, p.facing - 0.9, p.facing + 0.9);
    g.strokeStyle = 'rgba(255,255,255,0.75)';
    g.lineWidth = 6 * (p.swing / 0.18);
    g.stroke();
  }
}

function drawEffects(g, state) {
  for (const s of state.projectiles) {
    stroke(g, '#000a', 5, [[s.x, s.y - 8], [s.x - s.vx * 0.022, s.y - 8 - s.vy * 0.022]]);
    stroke(g, s.color, 3, [[s.x, s.y - 8], [s.x - s.vx * 0.022, s.y - 8 - s.vy * 0.022]]);
  }
  for (const b of state.bursts) {
    const t = 1 - b.life / 0.45;
    g.globalAlpha = Math.max(0, 1 - t);
    for (let i = 0; i < b.count; i++) {
      const angle = hashNoise(i, Math.round(b.x), 2) * Math.PI * 2;
      const reach = 8 + t * (22 + hashNoise(i, Math.round(b.y), 3) * 40);
      oval(g, b.x + Math.cos(angle) * reach, b.y - 8 + Math.sin(angle) * reach * 0.7, 3.5, 3.5, b.color, 0);
    }
    g.globalAlpha = 1;
  }
  for (const f of state.floaters) {
    g.globalAlpha = Math.min(1, f.life * 2);
    label(g, f.text, f.x, f.y - (1.1 - f.life) * 28, 15, f.color);
    g.globalAlpha = 1;
  }
}

function drawDarkness(g, state, camera, width, height, view) {
  const dark = darkness(state);
  if (dark <= 0.02) return;
  darkCanvas ??= document.createElement('canvas');
  const w = Math.ceil(width / 2), h = Math.ceil(height / 2);
  if (darkCanvas.width !== w || darkCanvas.height !== h) { darkCanvas.width = w; darkCanvas.height = h; }
  const d = darkCanvas.getContext('2d');
  d.globalCompositeOperation = 'source-over';
  d.clearRect(0, 0, w, h);
  d.fillStyle = `rgba(10,14,42,${dark * 0.68})`;
  d.fillRect(0, 0, w, h);
  d.globalCompositeOperation = 'destination-out';
  const scale = camera.zoom / 2;
  const light = (x, y, radius) => {
    const sx = (x - view.left) * scale, sy = (y - view.top) * scale, r = radius * scale;
    const gradient = d.createRadialGradient(sx, sy, r * 0.15, sx, sy, r);
    gradient.addColorStop(0, 'rgba(0,0,0,1)');
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    d.fillStyle = gradient;
    d.fillRect(sx - r, sy - r, r * 2, r * 2);
  };
  light(state.player.x, state.player.y, 210);
  for (const b of state.buildings) {
    if (!inside(view, b, 260)) continue;
    const radius = BUILDINGS[b.type].light ?? (b.type === 'core' ? 240 : b.type === 'tower' ? 170 : b.type === 'decon' || b.type === 'evo_lab' ? 150 : b.type === 'gate' ? 90 : 0);
    if (radius) light(b.x, b.y, radius);
  }
  for (const n of state.nodes) if ((n.type === 'crystal' || n.type === 'glowcap') && n.hits > 0 && inside(view, n)) light(n.x, n.y, 75);
  for (const c of state.creatures) if ('BAS'.includes(CREATURES[c.type].rank) && inside(view, c)) light(c.x, c.y - 20, CREATURES[c.type].size * 4);
  g.drawImage(darkCanvas, 0, 0, width, height);
}

function drawWeather(g, state, width, height, time) {
  const type = state.weather.type;
  if (type === 'rain') {
    g.strokeStyle = 'rgba(180,210,255,0.4)';
    g.lineWidth = 1.5;
    g.beginPath();
    for (let i = 0; i < 160; i++) {
      const x = (hashNoise(i, 1) * width + time * 90) % width;
      const y = (hashNoise(i, 2) * height + time * 620) % height;
      g.moveTo(x, y);
      g.lineTo(x - 4, y + 15);
    }
    g.stroke();
  } else if (type === 'sandstorm') {
    g.fillStyle = 'rgba(190,150,90,0.22)';
    g.fillRect(0, 0, width, height);
    g.fillStyle = 'rgba(240,210,150,0.6)';
    for (let i = 0; i < 140; i++) g.fillRect((hashNoise(i, 3) * width + time * 520) % width, hashNoise(i, 4) * height, 9, 2);
  } else if (type === 'storm') {
    g.fillStyle = 'rgba(120,200,40,0.14)';
    g.fillRect(0, 0, width, height);
    g.fillStyle = 'rgba(200,255,90,0.7)';
    for (let i = 0; i < 90; i++) g.fillRect((hashNoise(i, 5) * width + time * 40) % width, (hashNoise(i, 6) * height + time * 80) % height, 3, 3);
  }
  const edge = g.createRadialGradient(width / 2, height / 2, height * 0.35, width / 2, height / 2, width * 0.72);
  edge.addColorStop(0, 'transparent');
  edge.addColorStop(1, state.player.health < 30 ? 'rgba(150,0,0,0.6)' : 'rgba(0,0,0,0.45)');
  g.fillStyle = edge;
  g.fillRect(0, 0, width, height);
}

/** Arrows on the screen edge toward tides that are still out of sight. */
function drawThreatArrows(g, state, camera, width, height) {
  for (const tide of state.tides) {
    const sx = (tide.x - camera.x) * camera.zoom + width / 2;
    const sy = (tide.y - camera.y) * camera.zoom + height / 2;
    if (sx > 40 && sx < width - 40 && sy > 40 && sy < height - 40) continue;
    const angle = Math.atan2(sy - height / 2, sx - width / 2);
    const x = width / 2 + Math.cos(angle) * (width * 0.3), y = height / 2 + Math.sin(angle) * (height * 0.31);
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.fillStyle = tide.targetId === 'player' ? '#ff4a3a' : '#ffb03a';
    g.strokeStyle = '#000';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(22, 0);
    g.lineTo(-10, -15);
    g.lineTo(-3, 0);
    g.lineTo(-10, 15);
    g.closePath();
    g.stroke();
    g.fill();
    g.restore();
    label(g, `TIDE ${tide.rank}`, x, y + 32, 14, '#ffd0c0');
  }
}

function drawGhost(g, ghost, time) {
  const size = BUILDINGS[ghost.type].size * TILE;
  const x = ghost.tx * TILE, y = ghost.ty * TILE;
  g.globalAlpha = 0.7;
  drawBuilding(g, ghost.type, x + size / 2, y + size / 2, time, {});
  g.globalAlpha = 1;
  box(g, x, y, size, size, ghost.blocker ? 'rgba(255,60,50,0.28)' : 'rgba(90,255,120,0.25)', 2);
  const range = BUILDINGS[ghost.type].range;
  if (range) {
    g.beginPath();
    g.arc(x + size / 2, y + size / 2, range, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(126,243,255,0.7)';
    g.lineWidth = 2;
    g.stroke();
  }
}

export function renderWorld(g, state, camera, width, height, time, ghost = null) {
  const view = {
    left: camera.x - width / camera.zoom / 2, right: camera.x + width / camera.zoom / 2,
    top: camera.y - height / camera.zoom / 2, bottom: camera.y + height / camera.zoom / 2,
  };
  g.fillStyle = '#0b0d0c';
  g.fillRect(0, 0, width, height);
  g.save();
  g.scale(camera.zoom, camera.zoom);
  g.translate(-view.left, -view.top);
  drawTerrain(g, state.seed, view);
  drawGroundMarks(g, state, view);

  const items = [];
  for (const n of state.nodes) if (inside(view, n)) items.push([n.type === 'pond' ? n.y - 60 : n.y, () => drawNode(g, n, time, contaminationAt(state, n.x, n.y))]);
  for (const b of state.buildings) if (inside(view, b)) items.push([b.type === 'farm' || b.type === 'trap' || b.type === 'bedroll' ? b.y - 50 : b.y, () => drawStructure(g, state, b, time)]);
  const scanning = !!ITEMS[state.player.equipment.gadget]?.scan;
  for (const c of state.creatures) if (inside(view, c, 160)) items.push([c.y, () => drawMonster(g, state, c, time, scanning)]);
  for (const o of state.people) if (inside(view, o)) items.push([o.y, () => drawHuman(g, state, o, time)]);
  for (const cache of state.caches) if (inside(view, cache)) items.push([cache.y, () => drawCache(g, cache, time)]);
  items.push([state.player.y, () => drawPlayer(g, state, time)]);
  items.sort((a, b) => a[0] - b[0]);
  for (const [, draw] of items) draw();

  drawContamination(g, state, view, time);
  for (const [id, f] of Object.entries(state.factions)) {
    if (!inside(view, f, 300)) continue;
    label(g, f.alive ? `${FACTIONS[id].name} · L${f.level} · pop ${f.population}` : `Ruins of the ${FACTIONS[id].name}`, f.x, f.y - 235, 16, f.alive ? FACTIONS[id].color : '#aaa');
  }
  for (const party of state.parties) {
    if (party.state === 'fighting' || party.state === 'guarding' || !inside(view, party)) continue;
    for (let i = 0; i < Math.min(5, party.size); i++) drawPerson(g, party.x + (i - 2) * 20, party.y + (i % 2) * 12, 0, time + i, { body: FACTIONS[party.from].color, weapon: 'rifle', scale: 0.85, moving: true });
    label(g, `${FACTIONS[party.from].name} ${party.state === 'return' ? 'returning' : party.kind}`, party.x, party.y - 46, 12, FACTIONS[party.from].color);
  }
  if (ghost) drawGhost(g, ghost, time);
  g.restore();

  drawDarkness(g, state, camera, width, height, view);
  // Projectiles, sparks and numbers stay bright at night.
  g.save();
  g.scale(camera.zoom, camera.zoom);
  g.translate(-view.left, -view.top);
  drawEffects(g, state);
  g.restore();
  drawWeather(g, state, width, height, time);
  drawThreatArrows(g, state, camera, width, height);
}
