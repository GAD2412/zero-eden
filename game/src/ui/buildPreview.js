// "Now -> after" for a construction decision, computed with the same rules the simulation uses.
import { BUILDINGS, TIERS } from '../data/buildings.js';
import { ITEMS } from '../data/items.js';
import { TILE } from '../core/mathUtils.js';
import { contaminationAt, DIRTY_WATER_LEVEL } from '../world/contamination.js';
import { countAvailable } from '../survivor/inventory.js';
import { buildCost, structureHp, upgradeTarget, repairCost } from '../settlement/baseBuilding.js';
import { populationCap, storageCapacity, tierProgress } from '../settlement/settlementProduction.js';
import { modifier } from '../survivor/research.js';

const mine = (state) => state.buildings.filter((b) => b.owner === 'player');
const wallHp = (state) => mine(state).filter((b) => BUILDINGS[b.type].wall).reduce((sum, b) => sum + b.maxHp, 0);

const costRows = (state, cost) => Object.entries(cost)
  .map(([id, n]) => `<span class="${countAvailable(state, id) >= n ? '' : 'bad'}">${ITEMS[id].name} ${countAvailable(state, id)}/${n}</span>`)
  .join(' · ');

function effectRows(state, type, tile) {
  const spec = BUILDINGS[type];
  const boost = 1 + modifier(state, 'production');
  const rows = [];
  const add = (name, now, after, unit = '') => rows.push([name, `${now}${unit}`, `${after}${unit}`]);
  if (spec.wall) add('Total wall HP', wallHp(state), wallHp(state) + structureHp(state, type, 1, 'player'));
  if (type === 'collector') {
    const dirty = contaminationAt(state, (tile.tx + 0.5) * TILE, (tile.ty + 0.5) * TILE) > DIRTY_WATER_LEVEL;
    add(`${dirty ? 'DIRTY' : 'Clean'} water/min`, state.settlement.rates.water.toFixed(1), (state.settlement.rates.water + 7.5 * boost).toFixed(1));
  }
  if (type === 'farm') add('Food/min', state.settlement.rates.food.toFixed(1), (state.settlement.rates.food + 10 * boost).toFixed(1));
  if (type === 'bedroll') add('Settler room', populationCap(state), populationCap(state) + 1);
  if (type === 'storage') add('Stock room per item', storageCapacity(state), storageCapacity(state) + 150);
  if (type === 'research') add('Research/min', state.settlement.rates.research.toFixed(1), (state.settlement.rates.research + 7.5 * boost).toFixed(1));
  if (spec.power) {
    const { supply, demand } = state.settlement.power;
    add('Power used/made', `${demand}/${supply}`, spec.power > 0 ? `${demand}/${supply + spec.power}` : `${demand - spec.power}/${supply}`);
  }
  if (type === 'tower' || type === 'turret') {
    const guns = mine(state).filter((b) => b.type === 'tower' || b.type === 'turret').length;
    add('Guns on the wall', guns, guns + 1);
    add(type === 'tower' ? 'Arrows in stock' : 'Bullets in stock', state.settlement.stock[type === 'tower' ? 'arrow' : 'bullet'] ?? 0, 'drawn per shot');
  }
  if (type === 'decon') {
    const land = Math.round(contaminationAt(state, tile.tx * TILE, tile.ty * TILE));
    add('Land contamination', land, Math.max(0, land - 25), '%');
    rows.push(['Mutant resources nearby', 'normal', 'fewer']);
  }
  if (type === 'generator') rows.push(['Noise (draws tides)', state.settlement.noise.toFixed(1), (state.settlement.noise + 3).toFixed(1)]);
  return rows;
}

function table(rows) {
  if (!rows.length) return '';
  return `<table><tr class="dim"><td></td><td>NOW</td><td>AFTER</td></tr>${rows.map((r) => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</table>`;
}

export function placementPreview(state, ghost) {
  const spec = BUILDINGS[ghost.type];
  const tier = state.settlement.tier;
  const next = tier >= 1 && tier < 5 ? tierProgress(state, tier + 1).filter((n) => !n.done)[0] : null;
  return `<h3>Build ${spec.name}</h3><div class="dim">${spec.desc}</div>
    ${table(effectRows(state, ghost.type, ghost))}
    <div>${costRows(state, buildCost(state, ghost.type))}</div>
    ${next ? `<div class="dim">${TIERS[tier + 1].name} needs ${next.label} ${next.have}/${next.wanted}</div>` : ''}
    <div class="${ghost.blocker ? 'bad' : 'good'}">${ghost.blocker ?? 'Click to build'}</div>`;
}

/** Card for a structure under the cursor: upgrade, repair or dismantle, with the numbers. */
export function structurePreview(state, b) {
  const spec = BUILDINGS[b.type];
  const upgrade = upgradeTarget(state, b);
  const repair = repairCost(state, b);
  const rows = [['Structure HP', Math.ceil(b.hp), upgrade ? structureHp(state, upgrade.type, upgrade.level, 'player') : Math.ceil(b.hp)]];
  if (upgrade && spec.upgrade) rows.push(['Damage resisted', `${Math.round((spec.resist ?? 0) * 100)}%`, `${Math.round((BUILDINGS[upgrade.type].resist ?? 0) * 100)}%`]);
  if (upgrade && !spec.upgrade && spec.work) rows.push(['Output', '100%', '150%']);
  return `<h3>${spec.name}${b.level > 1 ? ' II' : ''}</h3>${table(rows)}
    ${upgrade ? `<div><b>U</b> upgrade${upgrade.minTier && state.settlement.tier < upgrade.minTier ? ` <span class="bad">(tier ${upgrade.minTier})</span>` : ''}: ${costRows(state, upgrade.cost)}</div>` : '<div class="dim">Fully upgraded</div>'}
    ${repair ? `<div><b>X</b> repair: ${costRows(state, repair)}</div>` : ''}
    ${b.type === 'core' ? '' : '<div class="dim"><b>Delete</b> dismantle (half the materials back)</div>'}`;
}
