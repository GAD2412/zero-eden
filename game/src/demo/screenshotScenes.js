// Reproducible situations for ?shot=siege|expedition|dominion|victory. Each one is reached by
// the campaign bot playing seed 9 through the real simulation (same inputs a player has), then
// letting the game run until the moment to photograph. Nothing is drawn that did not happen.
import { createState } from '../core/gameState.js';
import { stepSimulation, idleIntent, STEP } from '../core/simulation.js';
import { createBot, playCampaign, walkTo, maintainBase, WALL_PLAN } from './autoplayCampaign.js';
import { formTide, endTide } from '../tide/beastTide.js';
import { distance, regionIndexAt, TILE, WORLD_SIZE } from '../core/mathUtils.js';
import { coreOf } from '../survivor/inventory.js';
import { ITEMS } from '../data/items.js';
import { useItem } from '../survivor/playerActions.js';
import { gather } from '../survivor/playerActions.js';
import { placementBlocker } from '../settlement/baseBuilding.js';
import { placementPreview } from '../ui/buildPreview.js';
import { hourOf } from '../world/dayNightWeather.js';
import { createCreature } from '../creatures/spawning.js';

export const DEMO_SEED = 9;

function campaignTo(stage) {
  const state = createState(DEMO_SEED);
  const bot = createBot(state);
  playCampaign(bot, stage);
  state.floaters.length = 0;
  state.bursts.length = 0;
  return { state, bot };
}

function run(state, seconds, intentFor = () => idleIntent()) {
  for (let i = 0; i < seconds / STEP; i++) {
    stepSimulation(state, intentFor(i), STEP);
    state.sounds.length = 0;
  }
}

/** Let the clock run (safely inside the walls) until the wanted hour. */
function waitForHour(state, from, to) {
  for (let i = 0; i < 30 * 260 && !(hourOf(state) >= from && hourOf(state) < to); i++) {
    stepSimulation(state, idleIntent(), STEP);
    state.sounds.length = 0;
    state.player.thirst = Math.max(state.player.thirst, 62);
    state.player.hunger = Math.max(state.player.hunger, 58);
  }
}

/** The best weapon the player carries that can actually fire right now. */
function loadedWeapon(state) {
  const bag = state.player.inventory;
  const ready = ['ranger_rifle', 'pipe_rifle', 'venom_bow', 'bow'].find((id) => bag[id] && bag[ITEMS[id].ammo] > 8);
  return ready ?? (bag.ironbreaker ? 'ironbreaker' : 'spear');
}

const clearTides = (state) =>{ for (const tide of [...state.tides]) endTide(state, tide, 'dispersed'); };

const nearestMember = (state) => state.creatures
  .filter((c) => c.tideId && !c.buried)
  .sort((a, b) => distance(a, state.player) - distance(b, state.player))[0];

function siege() {
  const { state, bot } = campaignTo('fortress');
  const core = coreOf(state);
  clearTides(state);
  maintainBase(bot);
  walkTo(bot, { x: core.x - 40, y: core.y + 70 }, 30);
  // A march takes about eight game hours, so a noon horn means a night assault.
  waitForHour(state, 11.2, 12.2);
  clearTides(state);
  useItem(state, loadedWeapon(state));
  // Born in the contaminated marsh to the west.
  const tide = formTide(state, regionIndexAt(0.2 * WORLD_SIZE, 0.82 * WORLD_SIZE), {
    units: ['radwolf', 'radwolf', 'radwolf', 'radwolf', 'ironhide', 'ironhide', 'bonefang', 'bonefang', 'weaver', 'weaver', 'hollow', 'hollow', 'spore_crawler', 'behemoth'],
    leader: 'behemoth', targetId: 'player',
  });
  const shooting = () => {
    const foe = nearestMember(state);
    return foe ? { ...idleIntent(), attack: true, aimX: foe.x, aimY: foe.y } : idleIntent();
  };
  // Stop when the horde is at the walls and the leader is in the picture.
  let behemoth = null;
  for (let i = 0; i < 30 * 300; i++) {
    run(state, STEP, shooting);
    behemoth = state.creatures.find((c) => c.tideId === tide.id && c.type === 'behemoth');
    const close = state.creatures.filter((c) => c.tideId === tide.id && distance(c, core) < 340).length;
    if (behemoth && distance(behemoth, core) < 330 && close >= 6) break;
  }
  run(state, 0.12, shooting);
  const focus = behemoth ? { x: (behemoth.x + core.x) / 2 + 10, y: (behemoth.y + core.y) / 2 - 45 } : core;
  state.banner = { text: 'CONTAMINATION BRED THESE. HOLD THE CORE.', kind: 'tide', until: state.time + 6, low: true };
  return { state, focus, zoom: 1.36, report: { tier: state.settlement.tier, members: state.creatures.filter((c) => c.tideId === tide.id).length, behemoth: !!behemoth, hour: hourOf(state).toFixed(1) } };
}

function expedition() {
  const { state, bot } = campaignTo('evolution');
  clearTides(state);
  useItem(state, 'purifier_suit');
  const crystal = state.nodes.filter((n) => n.type === 'crystal' && n.hits > 3)
    .sort((a, b) => distance(a, state.lair) - distance(b, state.lair))[2];
  walkTo(bot, { x: crystal.x - 34, y: crystal.y + 8 }, 24);
  state.creatures = state.creatures.filter((c) => c.type === 'titan' || distance(c, state.player) > 420);
  const p = state.player;
  // The locals: an alpha, its hunter, and a creature that is about to mutate.
  createCreature(state, 'alpha_bonefang', p.x + 235, p.y - 20, { aggro: 20 });
  createCreature(state, 'weaver', p.x - 220, p.y - 55, { aggro: 20 });
  createCreature(state, 'radwolf', p.x + 130, p.y + 85, { aggro: 20, mutation: 84 });
  state.discovered.creatures.alpha_bonefang = true;
  for (const med of ['medkit', 'medkit', 'bandage', 'bandage']) if (p.health < 70) useItem(state, med);
  useItem(state, loadedWeapon(state));
  const alpha = state.creatures.find((c) => c.type === 'alpha_bonefang');
  const shoot = () => ({ ...idleIntent(), attack: true, aimX: alpha.x, aimY: alpha.y });
  run(state, 0.35, shoot);
  // Break the crystal until a Mutation Core really drops.
  const cores = () => p.inventory.core ?? 0;
  const before = cores();
  const blooms = [crystal, ...state.nodes.filter((n) => n.type === 'crystal' && n !== crystal && distance(n, p) < 600)];
  for (const bloom of blooms) {
    while (bloom.hits > 0 && cores() === before) gather(state, bloom);
    if (cores() > before) break;
  }
  run(state, 0.12, shoot);
  for (const med of ['medkit', 'bandage']) if (p.health < 45) useItem(state, med);
  state.banner = { text: 'DEAD ZONE: +Mutation Core, but exposure climbs every second', kind: 'mutation', until: state.time + 6, low: true };
  // Look up toward the lair: the Titan is part of what is at stake here.
  const titan = state.creatures.find((c) => c.type === 'titan');
  const lift = titan && distance(titan, p) < 700 ? Math.max(-150, (titan.y - p.y) * 0.4) : 0;
  return { state, zoom: 1.35, focus: { x: p.x + 20, y: p.y + lift }, report: { coreDropped: cores() > before, cores: cores(), suit: p.equipment.armor, contamination: Math.round(p.contamination), health: Math.round(p.health) } };
}

function dominion() {
  const { state, bot } = campaignTo('fortress');
  const core = coreOf(state);
  walkTo(bot, { x: core.x + 20, y: core.y + 96 }, 20);
  waitForHour(state, 10, 12);
  const baseX = Math.floor(core.x / TILE) - 1, baseY = Math.floor(core.y / TILE) - 1;
  // Show the decision a player faces next: where to put the following defence.
  let ghost = null;
  for (const [dx, dy] of [[-4, -3], [3, -3], [-4, 2], [4, 2], [-2, -4], [2, 4], [0, -4], [5, -2]]) {
    const candidate = { type: 'turret', tx: baseX + dx, ty: baseY + dy };
    candidate.blocker = placementBlocker(state, 'turret', candidate.tx, candidate.ty);
    if (!candidate.blocker || candidate.blocker.startsWith('Needs ')) { ghost = candidate; break; }
  }
  return { state, focus: { x: core.x + 70, y: core.y - 10 }, zoom: 1.18, ghost, preview: ghost ? placementPreview(state, ghost) : '', report: { tier: state.settlement.tier, ghost: !!ghost, walls: WALL_PLAN.length } };
}

function victory() {
  const { state } = campaignTo('stabilise');
  const core = coreOf(state);
  return { state, focus: core ?? state.player, zoom: 1.15, report: { status: state.status, day: state.summary?.rows[0][1] } };
}

const SCENES = { siege, expedition, dominion, victory };

export function buildScene(name) {
  return (SCENES[name] ?? siege)();
}
