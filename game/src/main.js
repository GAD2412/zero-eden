// Boot, the fixed-step loop, and the glue between input, simulation, renderer and interface.
import { createState } from './core/gameState.js';
import { stepSimulation, STEP, idleIntent } from './core/simulation.js';
import { saveGame, loadGame, clearSave } from './core/saveGame.js';
import { TILE } from './core/mathUtils.js';
import { BUILDINGS } from './data/buildings.js';
import { hotbar, useItem } from './survivor/playerActions.js';
import { placeBuilding, placementBlocker, buildingAt, upgradeBuilding, repairBuilding, dismantleBuilding } from './settlement/baseBuilding.js';
import { createCamera, updateCamera, renderWorld, screenToWorld } from './view/worldRenderer.js';
import { updateHud } from './ui/hud.js';
import { renderPanel, runAction, PANELS } from './ui/panels.js';
import { placementPreview, structurePreview } from './ui/buildPreview.js';
import { createInput, readIntent } from './input.js';
import { unlockAudio, playSounds, toggleMute } from './audio.js';
import { buildScene } from './demo/screenshotScenes.js';

const canvas = document.getElementById('world');
const context = canvas.getContext('2d');
const panel = document.getElementById('panel');
const screen = document.getElementById('screen');
const preview = document.getElementById('preview');
const input = createInput(canvas);
const params = new URLSearchParams(location.search);

const app = { state: null, camera: createCamera(), mode: 'title', panel: null, buildType: null, ghost: null, accumulator: 0, last: 0, clock: 0, saveAt: 0, frozen: false };

function resize() {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * ratio);
  canvas.height = Math.round(window.innerHeight * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function start(state) {
  app.state = state;
  app.camera = createCamera();
  app.mode = 'playing';
  app.buildType = null;
  closePanel();
  screen.className = '';
  window.zeroEden = state;
}

const newSeed = () => Number(params.get('seed')) || (Date.now() % 100000) + 1;

function showScreen(html, cls = '') {
  screen.innerHTML = `<div class="sheet">${html}</div>`;
  screen.className = `open ${cls}`;
}

function titleScreen() {
  app.mode = 'title';
  const saved = loadGame();
  showScreen(`<h1>ZERO EDEN</h1><h2>AGE OF MUTATION</h2><p style="font-size:22px">THE WORLD MUTATES. EVOLVE OR PERISH.</p>
    <p class="dim" style="margin-top:10px">The Collapse left a mutagen in the ground. Hot land breeds stronger beasts, stronger beasts form tides, and tides walk into settlements: yours or your rivals'.<br>
    Gather, build, ally, evolve, then end it in the Dead Zone.</p>
    <div class="actions">${saved && saved.status === 'playing' ? '<button data-act="continue">Continue</button>' : ''}<button data-act="new">New survivor</button><button data-act="hardcore">Hardcore (one life)</button></div>
    <p class="dim" style="margin-top:10px">WASD move · mouse aim and attack · E use · B build · C craft · M map · F factions · Esc menu</p>`);
}

function endScreen() {
  const { won, reason, rows } = app.state.summary;
  app.mode = 'ended';
  closePanel();
  showScreen(`<h1>${won ? 'THE AGE OF SURVIVAL' : 'THE WORLD IS LOST'}</h1><p>${reason}</p>
    <table>${rows.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</table>
    <div class="actions">${won ? '<button data-act="endless">Keep playing (endless)</button>' : ''}<button data-act="new">New world</button><button data-act="replay">Replay this seed</button></div>`, 'ended');
}

function pauseScreen() {
  app.mode = 'paused';
  showScreen(`<h1>PAUSED</h1><div class="actions"><button data-act="resume">Resume</button><button data-act="save">Save</button><button data-act="mute">Sound on/off</button><button data-act="title">Main menu</button></div>`);
}

screen.addEventListener('click', (event) => {
  const act = event.target.closest('button')?.dataset.act;
  if (!act) return;
  unlockAudio();
  if (act === 'continue') start(loadGame());
  else if (act === 'new') { clearSave(); start(createState(newSeed())); }
  else if (act === 'hardcore') { clearSave(); start(createState(newSeed(), { hardcore: true })); }
  else if (act === 'replay') { clearSave(); start(createState(app.state.seed, { hardcore: app.state.hardcore })); }
  else if (act === 'endless') { app.state.status = 'endless'; app.mode = 'playing'; screen.className = ''; }
  else if (act === 'resume') { app.mode = 'playing'; screen.className = ''; }
  else if (act === 'save') { saveGame(app.state); event.target.textContent = 'Saved'; }
  else if (act === 'mute') toggleMute();
  else if (act === 'title') { saveGame(app.state); screen.className = ''; titleScreen(); }
});

function openPanel(name) {
  app.panel = name;
  app.buildType = null;
  panel.classList.add('open');
  renderPanel(panel, app.state, name);
}

function closePanel() {
  app.panel = null;
  panel.classList.remove('open');
}

// mousedown, not click: the panel re-renders often and a replaced button would swallow a click.
panel.addEventListener('mousedown', (event) => {
  const target = event.target.closest('button');
  if (!target || target.disabled) return;
  const { act, arg } = target.dataset;
  if (act === 'close') closePanel();
  else if (act === 'open') openPanel(arg);
  else if (act === 'place') { closePanel(); app.buildType = arg; }
  else {
    runAction(app.state, act, arg);
    renderPanel(panel, app.state, app.panel);
  }
});

function hoveredTile() {
  const point = screenToWorld(app.camera, canvas, input.mouseX, input.mouseY);
  return { point, size: app.buildType ? BUILDINGS[app.buildType].size : 1 };
}

function updateBuildMode() {
  if (!app.buildType) {
    app.ghost = null;
    if (!app.frozen) preview.innerHTML = '';
    return;
  }
  const { point, size } = hoveredTile();
  const tx = Math.floor(point.x / TILE - (size - 1) / 2), ty = Math.floor(point.y / TILE - (size - 1) / 2);
  const existing = buildingAt(app.state, point.x, point.y);
  if (existing?.owner === 'player') {
    app.ghost = null;
    app.hovered = existing;
    preview.innerHTML = structurePreview(app.state, existing);
    return;
  }
  app.hovered = null;
  app.ghost = { type: app.buildType, tx, ty, blocker: placementBlocker(app.state, app.buildType, tx, ty) };
  preview.innerHTML = placementPreview(app.state, app.ghost);
  if (input.clicked && !app.ghost.blocker) {
    placeBuilding(app.state, app.buildType, tx, ty);
    if (app.buildType === 'core') app.buildType = null;
  }
}

function handleKeys() {
  const state = app.state;
  for (const key of input.pressed.splice(0)) {
    unlockAudio();
    if (app.mode === 'paused' && key === 'Escape') { app.mode = 'playing'; screen.className = ''; continue; }
    if (app.mode !== 'playing') continue;
    if (key === 'Escape') {
      if (app.panel) closePanel();
      else if (app.buildType) app.buildType = null;
      else pauseScreen();
      continue;
    }
    const wanted = Object.keys(PANELS).find((name) => PANELS[name][2].toLowerCase() === key);
    if (wanted) { if (app.panel === wanted) closePanel(); else openPanel(wanted); continue; }
    if (app.panel) continue;
    if (/^[1-8]$/.test(key)) { const id = hotbar(state)[Number(key) - 1]; if (id) useItem(state, id); }
    else if (key === 'q') { const tide = state.tides[0]; if (tide && state.player.inventory.horde_lure) useItem(state, 'horde_lure'); }
    else if (key === 'u' && app.hovered) upgradeBuilding(state, app.hovered);
    else if (key === 'x' && app.hovered) repairBuilding(state, app.hovered);
    else if ((key === 'Delete' || key === 'Backspace') && app.hovered) dismantleBuilding(state, app.hovered);
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.min(0.1, (now - app.last) / 1000 || 0);
  app.last = now;
  const state = app.state;
  if (!state) return;
  handleKeys();
  const running = app.mode === 'playing' && !app.panel && !app.frozen;
  if (running) {
    app.clock += elapsed;
    app.accumulator += elapsed;
    const aim = screenToWorld(app.camera, canvas, input.mouseX, input.mouseY);
    while (app.accumulator >= STEP) {
      const intent = app.buildType ? { ...readIntent(input, aim), attack: false } : readIntent(input, aim);
      stepSimulation(state, intent ?? idleIntent(), STEP);
      app.accumulator -= STEP;
    }
    if (app.clock > app.saveAt) { app.saveAt = app.clock + 20; if (state.status === 'playing') saveGame(state); }
  }
  if (app.mode === 'playing' && state.summary && state.status !== 'endless') endScreen();

  updateCamera(app.camera, state, window.innerWidth, window.innerHeight);
  if (app.mode === 'playing' && !app.panel) updateBuildMode();
  input.clicked = false;
  renderWorld(context, state, app.camera, window.innerWidth, window.innerHeight, app.frozen ? app.sceneClock : app.clock, app.ghost);
  updateHud(state, { buildMode: app.buildType });
  if (app.frozen) document.getElementById('prompt').hidden = true;
  if (app.panel && Math.floor(now / 500) !== app.panelStamp) {
    app.panelStamp = Math.floor(now / 500);
    renderPanel(panel, state, app.panel);
  }
  playSounds(state.sounds);
}

// A scene is a game state reached by play, plus where to point the camera. It holds still.
function applyScene(scene) {
  start(scene.state);
  app.camera.focus = scene.focus ?? null;
  app.camera.fixedZoom = scene.zoom;
  app.frozen = true;
  app.sceneClock = 12.34;
  if (scene.panel) openPanel(scene.panel);
  if (scene.preview) preview.innerHTML = scene.preview;
  if (scene.ghost) app.ghost = scene.ghost;
  if (scene.state.summary) endScreen();
  window.sceneReport = scene.report;
}

// ?shot=<name> plays up to that moment with the campaign bot before showing it.
if (params.has('shot')) applyScene(buildScene(params.get('shot')));
else {
  app.state = createState(newSeed());
  titleScreen();
}
window.addEventListener('beforeunload', () => { if (app.mode !== 'title' && app.state?.status === 'playing') saveGame(app.state); });
window.zeroEdenApp = { app, applyScene };
requestAnimationFrame(frame);
