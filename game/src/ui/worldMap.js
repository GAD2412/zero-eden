// The world at a glance: biomes, contamination, territory, settlements, tides, raids, resources.
import { BIOMES } from '../data/biomes.js';
import { FACTIONS, relationLabel } from '../data/factions.js';
import { MAP_TILES, WORLD_SIZE, REGIONS, REGION_SIZE } from '../core/mathUtils.js';
import { terrainFor } from '../world/terrain.js';
import { coreOf } from '../survivor/inventory.js';
import { territoryMap } from '../factions/worldRanking.js';
import { settlementById } from '../tide/tideTargeting.js';
import { label } from '../view/drawingKit.js';

const bases = new Map();

function baseMap(seed) {
  let canvas = bases.get(seed);
  if (canvas) return canvas;
  canvas = document.createElement('canvas');
  canvas.width = canvas.height = MAP_TILES;
  const g = canvas.getContext('2d');
  const terrain = terrainFor(seed);
  for (let i = 0; i < MAP_TILES * MAP_TILES; i++) {
    const biome = BIOMES[terrain.ids[terrain.biome[i]]];
    g.fillStyle = terrain.water[i] ? biome.water : biome.ground;
    g.fillRect(i % MAP_TILES, Math.floor(i / MAP_TILES), 1, 1);
  }
  bases.set(seed, canvas);
  return canvas;
}

const dot = (g, x, y, radius, color) => {
  g.beginPath();
  g.arc(x, y, radius, 0, Math.PI * 2);
  g.fillStyle = color;
  g.fill();
  g.lineWidth = 2;
  g.strokeStyle = '#000';
  g.stroke();
};

function paint(canvas, state, detailed) {
  const g = canvas.getContext('2d');
  const size = canvas.width;
  const scale = size / WORLD_SIZE;
  g.imageSmoothingEnabled = false;
  g.drawImage(baseMap(state.seed), 0, 0, size, size);
  const cell = REGION_SIZE * scale;
  const owners = territoryMap(state);
  for (let i = 0; i < REGIONS * REGIONS; i++) {
    const x = (i % REGIONS) * cell, y = Math.floor(i / REGIONS) * cell;
    const level = state.regions.level[i];
    if (level > 30) {
      g.fillStyle = level > 68 ? `rgba(180,60,255,${(level - 40) / 130})` : `rgba(170,230,30,${(level - 22) / 130})`;
      g.fillRect(x, y, cell + 1, cell + 1);
    }
    if (owners[i]) {
      g.globalAlpha = 0.3;
      g.fillStyle = owners[i] === 'player' ? '#ffd27a' : FACTIONS[owners[i]].color;
      g.fillRect(x, y, cell + 1, cell + 1);
      g.globalAlpha = 1;
    }
    if (detailed && !state.discovered.regions[i]) {
      g.fillStyle = 'rgba(0,0,0,0.28)';
      g.fillRect(x, y, cell + 1, cell + 1);
    }
  }
  const dotSize = detailed ? 8 : 5;

  if (detailed) {
    for (const n of state.nodes) {
      if (n.hits <= 0 || (n.type !== 'crate' && n.type !== 'crystal')) continue;
      g.fillStyle = n.type === 'crate' ? '#ffe27a' : '#e0a0ff';
      g.fillRect(n.x * scale - 2, n.y * scale - 2, 4, 4);
    }
    for (const [ax, ay, name] of Object.values(BIOMES).map((b) => [b.anchor[0], b.anchor[1], b.name])) label(g, name.toUpperCase(), ax * size, ay * size - 34, 17, '#ffffffcc');
  }

  for (const [id, f] of Object.entries(state.factions)) {
    dot(g, f.x * scale, f.y * scale, dotSize, f.alive ? FACTIONS[id].color : '#555');
    if (!f.alive) label(g, '✕', f.x * scale, f.y * scale + 5, 16, '#ff5a4a');
    if (detailed) label(g, f.alive ? `${FACTIONS[id].name} (${relationLabel(f.relation)})` : `${FACTIONS[id].name} ruins`, f.x * scale, f.y * scale + 24, 14, FACTIONS[id].color);
  }
  const core = coreOf(state);
  if (core) {
    dot(g, core.x * scale, core.y * scale, dotSize + 1, '#ffd27a');
    if (detailed) {
      label(g, 'YOUR SETTLEMENT', core.x * scale, core.y * scale - 14, 15, '#ffd27a');
      for (const [id, f] of Object.entries(state.factions)) {
        if (!f.alive || (!f.alliance && f.relation > -20)) continue;
        g.setLineDash(f.alliance ? [] : [6, 6]);
        g.strokeStyle = f.alliance ? '#8fff7a' : '#ff5a4a';
        g.lineWidth = 2.5;
        g.beginPath();
        g.moveTo(core.x * scale, core.y * scale);
        g.lineTo(f.x * scale, f.y * scale);
        g.stroke();
        g.setLineDash([]);
        label(g, FACTIONS[id].name, f.x * scale, f.y * scale - 12, 12, f.alliance ? '#8fff7a' : '#ff8a7a');
      }
    }
  }

  for (const tide of state.tides) {
    const target = settlementById(state, tide.targetId);
    if (target) {
      g.setLineDash([8, 5]);
      g.strokeStyle = '#ff3b2a';
      g.lineWidth = detailed ? 4 : 3;
      g.beginPath();
      g.moveTo(tide.x * scale, tide.y * scale);
      g.lineTo(target.x * scale, target.y * scale);
      g.stroke();
      g.setLineDash([]);
    }
    dot(g, tide.x * scale, tide.y * scale, dotSize + 2, '#ff3b2a');
    if (detailed) label(g, `TIDE ${tide.rank} ×${tide.materialized ? '' : tide.units.length}`, tide.x * scale, tide.y * scale - 14, 15, '#ff8a7a');
  }
  for (const party of state.parties) {
    g.fillStyle = FACTIONS[party.from].color;
    g.fillRect(party.x * scale - 4, party.y * scale - 4, 8, 8);
    if (detailed) label(g, `${party.kind}${party.state === 'return' ? ' ↩' : ''}`, party.x * scale, party.y * scale - 8, 12, '#fff');
  }
  for (const cache of state.caches) dot(g, cache.x * scale, cache.y * scale, 3, '#ffe27a');
  if (!state.titanDefeated) label(g, detailed ? '☠ TITAN LAIR' : '☠', state.lair.x * scale, state.lair.y * scale, detailed ? 17 : 22, '#ff8aff');
  dot(g, state.player.x * scale, state.player.y * scale, 6, '#fff');
}

export function drawMinimap(canvas, state) {
  // Repainted a few times a second; the map moves slowly.
  const stamp = Math.floor(state.time * 3);
  if (canvas.dataset.stamp === String(stamp)) return;
  canvas.dataset.stamp = stamp;
  paint(canvas, state, false);
}

export const drawWorldMap = (canvas, state) => paint(canvas, state, true);
