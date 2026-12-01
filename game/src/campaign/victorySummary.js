// The end of a campaign, built only from counters the simulation kept.
import { dayOf } from '../world/dayNightWeather.js';
import { TIERS } from '../data/buildings.js';
import { ITEMS } from '../data/items.js';
import { announce, playSound } from '../core/events.js';

export function campaignScore(state, won) {
  const s = state.stats;
  const k = s.kills;
  return Math.round(
    k.E * 2 + k.D * 5 + k.C * 15 + k.B * 60 + k.A * 250 + k.S * 1500 +
    s.highestTier * 200 + s.tidesSurvived * 150 + s.tidesHelped * 120 + s.alliances * 100 +
    s.built * 4 + s.rareFound.length * 40 + Object.keys(state.discovered.regions).length * 3 +
    (won ? 3000 : 0),
  );
}

export function summaryRows(state, won) {
  const s = state.stats;
  const helped = Object.keys(s.factionsHelped).length;
  return [
    ['Days survived', dayOf(state)],
    ['Regions explored', `${Object.keys(state.discovered.regions).length} / 256`],
    ['Kills E / D / C / B / A / S', ['E', 'D', 'C', 'B', 'A', 'S'].map((r) => s.kills[r]).join(' / ')],
    ['Highest settlement', s.highestTier ? `Tier ${s.highestTier} ${TIERS[s.highestTier].name}` : 'None'],
    ['Structures built', s.built],
    ['Resources gathered', s.gathered],
    ['Beast tides survived', `${s.tidesSurvived} (helped others ${s.tidesHelped})`],
    ['Factions helped / fallen', `${helped} / ${s.factionsFallen.length}`],
    ['Best world rank', s.bestRank <= 6 ? `#${s.bestRank} of 6` : 'Unranked'],
    ['Rare equipment', s.rareFound.filter((id) => ITEMS[id].kind !== 'resource').map((id) => ITEMS[id].name).join(', ') || 'None'],
    ['Deaths', s.deaths],
    ['Survival score', campaignScore(state, won)],
  ];
}

export function endCampaign(state, won, reason) {
  if (state.status === 'victory' || state.status === 'defeat') return;
  state.status = won ? 'victory' : 'defeat';
  state.summary = { won, reason, rows: summaryRows(state, won) };
  announce(state, won ? 'THE COLLAPSE IS OVER' : 'THE WORLD IS LOST', won ? 'good' : 'danger');
  playSound(state, won ? 'tier' : 'death');
}
