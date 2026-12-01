// The full-screen interfaces: pack, crafting, building, settlement, map, factions, research,
// bestiary. Each button carries data-act; one click handler runs the matching simulation call.
import { ITEMS, RARITY } from '../data/items.js';
import { RECIPES } from '../data/recipes.js';
import { BUILDINGS, TIERS } from '../data/buildings.js';
import { CREATURES, RANKS } from '../data/creatures.js';
import { FACTIONS, relationLabel } from '../data/factions.js';
import { RESEARCH } from '../data/research.js';
import { BIOMES } from '../data/biomes.js';
import { weightOf, capacityOf, insideSettlement, coreOf, countAvailable } from '../survivor/inventory.js';
import { useItem } from '../survivor/playerActions.js';
import { craft, craftBlocker } from '../survivor/crafting.js';
import { unlockResearch, researchBlocker } from '../survivor/research.js';
import { buildCost } from '../settlement/baseBuilding.js';
import { tierProgress, populationCap, storageCapacity, stockCount } from '../settlement/settlementProduction.js';
import { abandonSettlement, depositAll, evacuateStock, withdraw } from '../settlement/relocation.js';
import * as diplomacy from '../factions/diplomacy.js';
import { worldRanking } from '../factions/worldRanking.js';
import { useLure, lureBlocker, tideSummary } from '../tide/beastTide.js';
import { STAGES } from '../campaign/campaignStages.js';
import { averageContamination } from '../world/contamination.js';
import { formatClock } from '../core/mathUtils.js';
import { itemIcon } from './icons.js';
import { drawWorldMap } from './worldMap.js';
import { drawBuilding } from '../view/buildingArt.js';
import { drawCreature } from '../view/creatureArt.js';

const button = (act, arg, text, blocker = null, cls = '') =>
  `<button class="${cls}" data-act="${act}" data-arg="${arg}" ${blocker ? `disabled title="${blocker}"` : ''}>${text}</button>`;

const costText = (state, cost) => Object.entries(cost)
  .map(([id, n]) => `<span class="${countAvailable(state, id) >= n ? '' : 'bad'}">${n} ${ITEMS[id].name}</span>`)
  .join(', ');

const named = (id) => `<span style="color:${RARITY[ITEMS[id].rarity].color}">${ITEMS[id].name}</span>`;

function inventoryCard(state, id, count, actions) {
  const item = ITEMS[id];
  return `<div class="entry">${itemIcon(id, 46)}<div><h4>${named(id)} ×${count}</h4>
    <p class="dim">${RARITY[item.rarity].label} · ${(item.weight * count).toFixed(1)} weight</p><p>${item.desc}</p><div class="actions">${actions}</div></div></div>`;
}

function pack(state) {
  const p = state.player;
  const verb = { weapon: 'Equip', armor: 'Wear', boots: 'Wear', gadget: 'Use', food: 'Eat', drink: 'Drink', med: 'Use' };
  const cards = Object.entries(p.inventory).map(([id, n]) => {
    const worn = Object.values(p.equipment).includes(id);
    return inventoryCard(state, id, n, ITEMS[id].kind in verb ? button('use', id, worn ? (ITEMS[id].kind === 'armor' ? 'Take off' : 'Equipped') : verb[ITEMS[id].kind]) : '');
  });
  const inside = insideSettlement(state);
  const stock = Object.entries(state.settlement.stock).filter(([, n]) => n > 0)
    .map(([id, n]) => button('withdraw', id, `${n} ${named(id)} ⇧`, insideSettlement(state) ? null : 'Stand inside your settlement')).join(' ');
  return `<p>Carried weight <b>${weightOf(p.inventory).toFixed(1)} / ${capacityOf(state)}</b>. Weapon, armour, boots and gadget slots apply automatically when equipped.</p>
    <div class="grid">${cards.join('') || '<p class="dim">Your pack is empty.</p>'}</div>
    <h3 style="margin-top:12px">Settlement stock ${coreOf(state) ? `(${stockCount(state)}/${storageCapacity(state)})` : ''} <small class="dim">click to take 50</small></h3>
    <p>${stock || '<span class="dim">Empty.</span>'}</p>
    <p>${button('deposit', '', 'Deposit supplies', inside ? null : 'Stand inside your settlement')} ${button('evacuate', '', 'Take stock (evacuate)', inside ? null : 'Stand inside your settlement')}</p>`;
}

function crafting(state) {
  const cards = RECIPES.map((r) => {
    const blocker = craftBlocker(state, r);
    const station = r.station ? BUILDINGS[Object.keys(BUILDINGS).find((k) => BUILDINGS[k].station === r.station)].name : 'By hand';
    return { blocker, html: `<div class="entry">${itemIcon(r.output, 46)}<div><h4>${named(r.output)}${r.count > 1 ? ` ×${r.count}` : ''}</h4>
      <p>${ITEMS[r.output].desc}</p><p class="dim">${station}${r.research ? ` · ${RESEARCH[r.research].name}` : ''}</p><p>${costText(state, r.cost)}</p>
      <div class="actions">${button('craft', r.id, 'Craft', blocker)}${blocker ? `<span class="dim">${blocker}</span>` : ''}</div></div></div>` };
  });
  cards.sort((a, b) => !!a.blocker - !!b.blocker);
  return `<div class="grid">${cards.map((c) => c.html).join('')}</div>`;
}

function building(state) {
  const cards = Object.entries(BUILDINGS).map(([type, spec]) => {
    const locked = spec.minTier && state.settlement.tier < spec.minTier ? `Needs tier ${spec.minTier} ${TIERS[spec.minTier].name}` : type !== 'core' && !coreOf(state) ? 'Place a Core first' : type === 'core' && coreOf(state) ? 'Already placed' : null;
    return `<div class="entry"><canvas width="80" height="90" data-building="${type}"></canvas><div><h4>${spec.name}</h4><p>${spec.desc}</p>
      <p>${costText(state, buildCost(state, type))} · ${spec.hp} HP</p><div class="actions">${button('place', type, 'Place', locked)}${locked ? `<span class="dim">${locked}</span>` : ''}</div></div></div>`;
  });
  return `<p>Materials come from your pack, then from stock while inside the settlement. Hover a built structure in the world while placing to upgrade (U), repair (X) or dismantle (Delete).</p><div class="grid">${cards.join('')}</div>`;
}

function settlementPanel(state) {
  const s = state.settlement;
  if (!coreOf(state)) return '<p>You have no settlement. Open Build and place a Settlement Core anywhere away from other settlements.</p>';
  const tiers = TIERS.slice(2).map((tier, i) => {
    const level = i + 2;
    const needs = tierProgress(state, level).map((n) => `<span class="${n.done ? 'good' : 'bad'}">${n.label} ${n.have}/${n.wanted}</span>`).join(' · ');
    return `<tr><td><b>${level}. ${tier.name}</b>${s.tier >= level ? ' ✔' : ''}</td><td>${needs}</td></tr>`;
  }).join('');
  return `<div class="columns"><div><h3>Growth</h3><table class="data">${tiers}</table></div><div>
    <h3>Production per minute</h3><table class="data">
    <tr><td>Water</td><td>${s.rates.water.toFixed(1)}</td></tr><tr><td>Food</td><td>${s.rates.food.toFixed(1)}</td></tr>
    <tr><td>Research</td><td>${s.rates.research.toFixed(1)}</td></tr><tr><td>Power used / made</td><td>${s.power.demand} / ${s.power.supply}</td></tr>
    <tr><td>Settlers</td><td>${s.population} / ${populationCap(state)} (eat and drink from stock)</td></tr>
    <tr><td>Noise drawing tides</td><td>${s.noise.toFixed(1)}</td></tr></table>
    <p style="margin-top:10px">${button('deposit', '', 'Deposit supplies', insideSettlement(state) ? null : 'Stand inside')}
    ${button('abandon', '', 'Abandon settlement', insideSettlement(state) ? null : 'Stand inside', 'hot')}</p>
    <p class="dim">Abandoning packs what you can carry, leaves the rest in a cache and lets you found a new core elsewhere.</p></div></div>`;
}

function mapPanel(state) {
  const tides = state.tides.map((tide) => {
    const t = tideSummary(state, tide);
    const blocker = lureBlocker(state, tide);
    return `<tr><td><b style="color:#ff8a7a">Rank ${tide.rank} tide</b> × ${t.count}<br>leader ${t.leader}</td><td>→ ${t.target}<br><span class="dim">${tide.why}</span></td><td>${tide.state === 'march' ? formatClock(t.eta) : 'attacking'}<br>${button('lure', tide.id, 'Lure away', blocker)}</td></tr>`;
  }).join('');
  return `<div class="columns"><canvas id="worldmap" width="900" height="900"></canvas><div>
    <h3>Beast tides</h3>${tides ? `<table class="data">${tides}</table>` : '<p class="dim">No tide is marching. Pressure builds where contamination is high.</p>'}
    <h3 style="margin-top:12px">Legend</h3><p>Green/violet haze: contamination. Colour wash: territory. ☠ Titan lair. Yellow squares: military caches. Violet: mutation crystals. Dark: unexplored.</p>
    <h3 style="margin-top:12px">World</h3><p>Average contamination ${averageContamination(state).toFixed(0)}% · Genesis Bloom ${state.bloom.toFixed(1)}% (100% = the world is lost)</p></div></div>`;
}

function factions(state) {
  const ranking = worldRanking(state);
  const rows = ranking.map((e, i) => `<tr style="${e.id === 'player' ? 'background:#4a3a1c' : ''}"><td>#${i + 1}</td>
    <td><b style="color:${e.color}">${e.name}</b></td><td><b>${e.alive ? e.power : e.id === 'player' ? 'no core' : 'DESTROYED'}</b></td>
    <td>${e.population}</td><td>${e.level}</td><td>${e.defense}</td><td>${e.territory}</td></tr>`).join('');
  const cards = Object.entries(FACTIONS).map(([id, spec]) => {
    const f = state.factions[id];
    if (!f.alive) return `<div class="entry"><div><h4 style="color:${spec.color}">${spec.name}</h4><p class="bad">Destroyed: ${f.activity.replace('destroyed by ', 'by ')}.</p></div></div>`;
    const offers = diplomacy.tradeOffers(state, id).map((o, i) => button('trade', `${id}:${i}`, `${o.count} ${ITEMS[o.item].name} ⇄ ${o.price} ${ITEMS[o.pay].name}`, diplomacy.tradeBlocker(state, id, o))).join('');
    const near = diplomacy.nearFaction(state, id) || diplomacy.hasRadio(state);
    const reach = near ? null : 'Visit them or build a Radio Relay';
    const request = f.request ? `<p class="toxic">Asks: ${f.request.count} ${ITEMS[f.request.item].name} → ${f.request.cores} Mutation Core ${button('fulfil', id, 'Deliver', reach)}</p>` : '';
    const enemies = Object.entries(state.factionRelations[id]).filter(([o, v]) => v <= -40 && state.factions[o].alive).map(([o]) => FACTIONS[o].name);
    const friends = Object.entries(state.factionRelations[id]).filter(([o, v]) => v >= 25 && state.factions[o].alive).map(([o]) => FACTIONS[o].name);
    return `<div class="entry"><div><h4 style="color:${spec.color}">${spec.name} · ${f.alliance ? 'ALLIED' : relationLabel(f.relation)} (${f.relation})</h4>
      <p class="dim">“${spec.motto}” Now: ${f.activity}</p>
      <p>Pop ${f.population} · Fighters ${f.military} · Food ${Math.round(f.stock.food)} · Water ${Math.round(f.stock.water)} · Materials ${Math.round(f.stock.materials)} · Tech ${f.tech.toFixed(1)}</p>
      <p class="dim">${friends.length ? `Friends: ${friends.join(', ')}. ` : ''}${enemies.length ? `Enemies: ${enemies.join(', ')}.` : ''}</p>${request}
      <div class="actions">${offers}</div><div class="actions">
      ${button('gift', id, 'Send supplies', reach)} ${button('ally', id, 'Form alliance', diplomacy.allianceBlocker(state, id))}
      ${button('aid', id, 'Call defenders', diplomacy.aidBlocker(state, id))} ${button('supplies', id, 'Ask supplies', f.alliance ? reach : 'Allies only')}
      ${f.alliance ? button('break', id, 'Break alliance', null, 'hot') : button('hostile', id, 'Declare hostility', null, 'hot')}</div></div></div>`;
  }).join('');
  return `<table class="data"><tr><th>Rank</th><th>Settlement</th><th>Power</th><th>Pop</th><th>Level</th><th>Defence</th><th>Territory</th></tr>${rows}</table>
    <p class="dim">Trade, requests and aid need you at their settlement, a Radio Relay at home, or their caravan. To raid, attack their walls and storehouse in person.</p>
    <div class="grid" style="margin-top:8px">${cards}</div>`;
}

function research(state) {
  const branches = ['Survival', 'Engineering', 'Combat', 'Evolution'];
  const columns = branches.map((branch) => `<div><h3>${branch}</h3>${Object.entries(RESEARCH).filter(([, n]) => n.branch === branch).map(([id, n]) => {
    const blocker = researchBlocker(state, id);
    return `<div class="entry" style="margin-top:6px"><div><h4>${n.name} ${state.research.done.includes(id) ? '✔' : ''}</h4><p>${n.desc}</p>
      <p class="dim">${n.points} points${n.cores ? ` + ${n.cores} Mutation Core` : ''}</p><div class="actions">${button('research', id, 'Research', blocker)}</div></div></div>`;
  }).join('')}</div>`).join('');
  return `<p>Research points: <b>${Math.floor(state.research.points)}</b>. Sources: Research Station, kills, repelled tides.</p><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px">${columns}</div>`;
}

function bestiary(state) {
  const cards = Object.entries(CREATURES).map(([type, c]) => {
    if (!state.discovered.creatures[type]) return `<div class="entry"><div><h4 class="dim">??? · rank ${c.rank}</h4><p class="dim">Not yet encountered.</p></div></div>`;
    const chain = c.evolves ? `Evolves into ${CREATURES[c.evolves].name} in contaminated land.` : '';
    return `<div class="entry"><canvas width="110" height="100" data-creature="${type}"></canvas><div><h4 style="color:${RANKS[c.rank].color}">[${c.rank}] ${c.name}</h4>
      <p>${RANKS[c.rank].label} · ${c.hp} HP · ${c.damage} damage${c.armor ? ` · armour ${c.armor * 100}%` : ''}</p><p>${c.note} ${chain}</p>
      <p class="dim">Habitat: ${c.habitat}</p><p class="toxic">Counter: ${c.weakness}</p><p class="dim">Drops: ${Object.keys(c.drops).map((id) => ITEMS[id].name).join(', ')}</p></div></div>`;
  }).join('');
  const lands = Object.values(BIOMES).map((b) => `<b>${b.name}</b>: ${b.trait}`).join(' · ');
  return `<p class="dim">${lands}</p><div class="grid" style="margin-top:8px">${cards}</div>`;
}

function journal(state) {
  const stages = STAGES.map((stage) => `<h3>${stage.name}</h3><p>${stage.goals.map((g) => `${state.objectives[g.id] ? '✔' : '□'} ${g.text}`).join('<br>')}</p>`).join('');
  return `<div class="columns"><div>${stages}</div><div><h3>World log</h3>${state.log.slice(-30).reverse().map((l) => `<p>${formatClock(l.time)} ${l.text}</p>`).join('')}</div></div>`;
}

export const PANELS = {
  inventory: ['Pack', pack, 'I'], crafting: ['Craft', crafting, 'C'], build: ['Build', building, 'B'], settlement: ['Settlement', settlementPanel, 'V'],
  map: ['World Map', mapPanel, 'M'], factions: ['Factions & Ranking', factions, 'F'], research: ['Research', research, 'R'],
  bestiary: ['Bestiary', bestiary, 'K'], journal: ['Campaign', journal, 'J'],
};

export function renderPanel(host, state, name) {
  const [title, body] = PANELS[name];
  const tabs = Object.entries(PANELS).map(([key, [text, , hot]]) => button('open', key, `${text} <small>${hot}</small>`, null, key === name ? 'on' : '')).join('');
  const html = `<header><h2>${title}</h2>${tabs}${button('close', '', '✕')}</header><main>${body(state)}</main>`;
  const changed = host.dataset.html !== html;
  if (changed) {
    const scroll = host.dataset.name === name ? host.querySelector('main')?.scrollTop ?? 0 : 0;
    host.innerHTML = html;
    host.dataset.html = html;
    host.dataset.name = name;
    host.querySelector('main').scrollTop = scroll;
    for (const canvas of host.querySelectorAll('canvas[data-building]')) drawBuilding(canvas.getContext('2d'), canvas.dataset.building, 40, 62, 1, {});
    for (const canvas of host.querySelectorAll('canvas[data-creature]')) {
      const g = canvas.getContext('2d');
      const type = canvas.dataset.creature;
      const scale = { titan: 0.4, behemoth: 0.55, colossus: 0.55, broodmother: 0.7, alpha_bonefang: 0.8, ironhide: 1, bonefang: 1.05 }[type] ?? 1.4;
      g.scale(scale, scale);
      drawCreature(g, type, 55 / scale, 74 / scale, 0, 0, { still: true });
    }
  }
  const map = host.querySelector('#worldmap');
  if (map) drawWorldMap(map, state);
}

const ACTIONS = {
  use: (s, id) => useItem(s, id),
  craft: (s, id) => craft(s, id),
  deposit: (s) => depositAll(s),
  withdraw: (s, id) => withdraw(s, id, 50),
  evacuate: (s) => evacuateStock(s),
  abandon: (s) => abandonSettlement(s),
  research: (s, id) => unlockResearch(s, id),
  trade: (s, arg) => { const [id, i] = arg.split(':'); return diplomacy.trade(s, id, Number(i)); },
  gift: (s, id) => diplomacy.sendSupplies(s, id),
  ally: (s, id) => diplomacy.formAlliance(s, id),
  break: (s, id) => diplomacy.breakAlliance(s, id),
  hostile: (s, id) => diplomacy.declareHostility(s, id),
  aid: (s, id) => diplomacy.requestReinforcements(s, id),
  supplies: (s, id) => diplomacy.requestResources(s, id),
  fulfil: (s, id) => diplomacy.fulfilRequest(s, id),
  lure: (s, id) => useLure(s, s.tides.find((t) => t.id === Number(id))),
};

export const runAction = (state, act, arg) => ACTIONS[act]?.(state, arg);
