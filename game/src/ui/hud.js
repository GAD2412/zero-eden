// The always-on readouts. Every number is read from the running simulation.
import { ITEMS } from '../data/items.js';
import { BIOMES } from '../data/biomes.js';
import { BUILDINGS, TIERS } from '../data/buildings.js';
import { FACTIONS, relationLabel } from '../data/factions.js';
import { worldRanking } from '../factions/worldRanking.js';
import { formatClock } from '../core/mathUtils.js';
import { dayOf, clockText, isNight, WEATHER } from '../world/dayNightWeather.js';
import { contaminationAt } from '../world/contamination.js';
import { biomeAt } from '../world/terrain.js';
import { exposureRate, maxHealth } from '../survivor/survivalNeeds.js';
import { weightOf, capacityOf, coreOf } from '../survivor/inventory.js';
import { hotbar, interactionAt } from '../survivor/playerActions.js';
import { foodInStock, waterInStock, populationCap, tierProgress } from '../settlement/settlementProduction.js';
import { tideName, tideSummary } from '../tide/beastTide.js';
import { currentStage, STAGES } from '../campaign/campaignStages.js';
import { itemIcon } from './icons.js';
import { drawMinimap } from './worldMap.js';

const element = (id) => document.getElementById(id);
const cached = new Map();

/** Only touch the DOM when the markup actually changes. */
function put(id, html) {
  if (cached.get(id) === html) return;
  cached.set(id, html);
  element(id).innerHTML = html;
}

const vital = (name, value, color, warn) =>
  `<div class="vital"><span class="${warn ? 'bad' : ''}">${name}</span><span class="meter"><i style="width:${Math.max(0, Math.min(100, value))}%;background:${color}"></i></span><b class="${warn ? 'bad' : ''}">${Math.round(value)}</b></div>`;

function vitals(state) {
  const p = state.player;
  const exposure = exposureRate(state);
  const effects = [];
  if (exposure > 0.01) effects.push(`<span class="toxic">☢ Exposure +${(exposure * 60).toFixed(0)}/min</span>`);
  if (p.contamination > 40) effects.push(`<span class="bad">Max health ${Math.round(maxHealth(state))}</span>`);
  if (p.hunger < 25 || p.thirst < 25) effects.push('<span class="bad">Weak: slow, poor recovery</span>');
  if (p.hunger <= 0 || p.thirst <= 0 || p.contamination > 70) effects.push('<span class="bad">LOSING HEALTH</span>');
  put('vitals', [
    vital('Health', p.health, '#e0453a', p.health < 30),
    vital('Hunger', p.hunger, '#e8a13a', p.hunger < 25),
    vital('Thirst', p.thirst, '#3aa8e8', p.thirst < 25),
    vital('Stamina', p.stamina, '#d8d060', p.stamina < 15),
    vital('Toxin', p.contamination, '#9dd11e', p.contamination > 40),
    `<div class="effects">${effects.join(' · ') || `<span class="dim">Pack ${weightOf(p.inventory).toFixed(0)}/${capacityOf(state)} · Research ${Math.floor(state.research.points)}</span>`}</div>`,
  ].join(''));
}

function defenceLine(state) {
  const mine = state.buildings.filter((b) => b.owner === 'player');
  const walls = mine.filter((b) => BUILDINGS[b.type].wall).length;
  const guns = mine.filter((b) => b.type === 'tower' || b.type === 'turret').length;
  const traps = mine.filter((b) => b.type === 'trap').length;
  const allies = state.people.filter((p) => p.role === 'defender').length;
  const coming = state.parties.filter((p) => p.kind === 'aid' && p.state === 'out').reduce((n, p) => n + p.size, 0);
  const core = coreOf(state);
  return `Walls ${walls} · Guns ${guns} · Traps ${traps} · Ammo ${state.settlement.stock.arrow ?? 0}➹ ${state.settlement.stock.bullet ?? 0}• · Core ${core ? Math.round((100 * core.hp) / core.maxHp) : 0}%${allies ? ` · ${allies} allies fighting` : ''}${coming ? ` · ${coming} allies en route` : ''}`;
}

function threats(state) {
  const cards = [];
  if (state.surge) {
    cards.push(`<div class="alarm"><h2>STABILIZER SURGE · ${formatClock(state.surge.left)}</h2><p>Wave ${state.surge.wave}/4 · Hold your core to end the Collapse</p><p class="def">${defenceLine(state)}</p></div>`);
  }
  const titan = state.creatures.find((c) => c.type === 'titan' && !c.dormant && Math.hypot(c.x - state.player.x, c.y - state.player.y) < 800);
  if (titan) cards.push(`<div class="alarm"><h2>THE GENESIS TITAN · CATACLYSM</h2><p>${Math.ceil(titan.hp)} / ${titan.maxHp} HP · Phase ${titan.phase ?? 1} of 3</p></div>`);
  const sorted = [...state.tides].sort((a, b) => (b.targetId === 'player') - (a.targetId === 'player'));
  for (const tide of sorted.slice(0, 2)) {
    const t = tideSummary(state, tide);
    const mine = tide.targetId === 'player';
    const when = tide.state === 'march' ? `arrives in ${formatClock(t.eta)}` : 'ATTACKING NOW';
    const lure = (state.player.inventory.horde_lure ?? 0) > 0 && !tide.lured ? ' · Q: sound Horde Lure' : '';
    cards.push(`<div class="alarm ${mine ? '' : 'elsewhere'}"><h2>${mine ? '⚠ ' : ''}${tideName(tide)} → ${t.target}</h2>
      <p>${t.count} creatures · leader ${t.leader} · ${when} · from ${tide.originName}${lure}</p>
      ${mine ? `<p class="def">${defenceLine(state)}</p>` : `<p class="dim">Why: ${tide.why}</p>`}</div>`);
  }
  const raid = state.parties.find((p) => p.kind === 'raid' && p.to === 'player' && p.state !== 'return');
  if (raid) cards.push(`<div class="alarm elsewhere"><h2>RAID: ${FACTIONS[raid.from].name} → YOU</h2><p>${raid.size} armed raiders</p></div>`);
  put('threat', cards.slice(0, 2).join(''));
}

function clock(state) {
  const p = state.player;
  const biome = BIOMES[biomeAt(state.seed, p.x, p.y)];
  const level = Math.round(contaminationAt(state, p.x, p.y));
  const host = element('clock');
  if (!host.firstChild) host.innerHTML = '<div></div><canvas width="224" height="224"></canvas>';
  const html = `<div class="time">Day ${dayOf(state)}</div><div class="time" style="color:${isNight(state) ? '#9ab4ff' : '#ffd27a'}">${clockText(state)} ${isNight(state) ? '☾' : '☀'}</div>
    <div>${isNight(state) ? 'Night: beasts bolder' : WEATHER[state.weather.type].name}</div><div class="dim">${biome.name}</div>
    <div class="${level > 40 ? 'toxic' : ''}">☢ Land ${level}%</div><div class="dim">Bloom ${state.bloom.toFixed(0)}%</div>`;
  if (cached.get('clocktext') !== html) { cached.set('clocktext', html); host.firstChild.innerHTML = html; }
  drawMinimap(host.lastChild, state);
}

/** Rivals live their own lives; their power and your standing are always in view. */
function ranking(state) {
  const rows = worldRanking(state).map((e, i) => {
    const f = state.factions[e.id];
    const stance = !f ? '' : !f.alive ? 'ruins' : f.alliance ? 'Allied' : relationLabel(f.relation);
    const color = stance === 'Allied' || stance === 'Friendly' ? 'good' : stance === 'Hostile' || stance === 'At War' ? 'bad' : 'dim';
    return `<div class="row ${e.id === 'player' ? 'me' : ''}"><span style="color:${e.color}">${i + 1}. ${e.id === 'player' ? 'YOU' : e.name}</span><span><span class="${color}">${stance}</span> <b>${e.power}</b></span></div>`;
  });
  put('ranking', `<h3>World power</h3>${rows.join('')}`);
}

function objective(state) {
  if (state.status === 'victory' || state.status === 'endless') {
    put('objective', '<h3>VI · Cataclysm</h3><ul><li class="done">The Titan is dead</li><li class="done">The Stabilizer holds</li></ul>');
    return;
  }
  const stage = STAGES[currentStage(state)];
  put('objective', `<h3>${stage.name}</h3><ul>${stage.goals.map((g) => `<li class="${state.objectives[g.id] ? 'done' : ''}">${g.text}</li>`).join('')}</ul>`);
}

function settlement(state) {
  const s = state.settlement;
  const rank = `World rank <b>#${state.stats.rank}</b>`;
  if (!coreOf(state)) {
    put('settlement', `<h3>No settlement</h3><div>Press B and place a Core.</div><div class="dim">${rank}</div>`);
    return;
  }
  const next = s.tier < 5 ? tierProgress(state, s.tier + 1).filter((n) => !n.done).slice(0, 2).map((n) => `${n.label} ${n.have}/${n.wanted}`).join(', ') : 'Citadel complete';
  const signed = (v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}`;
  const power = s.power.supply || s.power.demand ? `<div class="row"><span>Power</span><span class="${s.power.demand > s.power.supply ? 'bad' : ''}">${s.power.demand}/${s.power.supply} used</span></div>` : '';
  put('settlement', `<h3>Tier ${s.tier} ${TIERS[s.tier]?.name ?? ''}</h3>
    <div class="row"><span>Settlers ${s.population}/${populationCap(state)}</span><span>${rank}</span></div>
    <div class="row"><span>Food ${foodInStock(state)}</span><span class="${s.rates.food < 0 ? 'bad' : 'good'}">${signed(s.rates.food)}/min</span></div>
    <div class="row"><span>Water ${waterInStock(state)}</span><span class="${s.rates.water < 0 ? 'bad' : 'good'}">${signed(s.rates.water)}/min</span></div>
    ${power}<div class="dim">Next tier: ${next}</div>`);
}

function slots(state) {
  const p = state.player;
  const ids = hotbar(state);
  const cells = Array.from({ length: 8 }, (_, i) => {
    const id = ids[i];
    return `<div class="slot ${id && p.equipment.weapon === id ? 'on' : ''}"><em>${i + 1}</em>${id ? `${itemIcon(id)}<b>${p.inventory[id] > 1 ? p.inventory[id] : ''}</b>` : ''}</div>`;
  }).join('');
  const weapon = ITEMS[p.equipment.weapon];
  const ammo = weapon?.ammo ? ` · ${p.inventory[weapon.ammo] ?? 0} ${ITEMS[weapon.ammo].name}s` : '';
  const worn = ['armor', 'boots', 'gadget'].map((s) => ITEMS[p.equipment[s]]?.name).filter(Boolean).join(' · ');
  put('hotbar', `<div class="held">${weapon ? `${weapon.name} (${weapon.damage})` : 'Fists (6)'}${ammo}${worn ? ` · <span class="dim">${worn}</span>` : ''}</div><div class="slots">${cells}</div>`);
}

export function updateHud(state, { buildMode }) {
  vitals(state);
  threats(state);
  clock(state);
  objective(state);
  settlement(state);
  ranking(state);
  slots(state);
  const action = state.status === 'victory' || state.status === 'defeat' ? null : interactionAt(state);
  put('prompt', buildMode ? `Placing <b>${BUILDINGS[buildMode].name}</b>: click to build · Esc to stop` : action ? `<b>E</b> ${action.label}` : '');
  put('log', state.log.slice(-4).map((l) => `<div class="${l.kind}">${l.text}</div>`).join(''));
  put('keys', 'WASD move · Shift run · Click attack/gather · E use<br>I pack · C craft · B build · V settlement<br>M map · F factions · R research · K bestiary');
  const banner = element('banner');
  banner.className = `${state.banner?.kind ?? ''} ${state.banner?.low ? 'low' : ''}`;
  const shown = state.banner && !state.summary && ['good', 'mutation', 'tide', 'danger'].includes(state.banner.kind);
  put('banner', shown ? state.banner.text : '');
}
