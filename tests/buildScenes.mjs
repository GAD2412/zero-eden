// Plays the four screenshot situations in Node and writes each as JSON, so the browser renders
// exactly that play-through (engines differ in floating point, so a replay there would diverge).
// Usage: node tests/buildScenes.mjs <outputDir> [scene ...]
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildScene } from '../game/src/demo/screenshotScenes.js';
import { serialize } from '../game/src/core/saveGame.js';

const [outputDir, ...wanted] = process.argv.slice(2);
for (const name of wanted.length ? wanted : ['siege', 'expedition', 'dominion', 'victory']) {
  const scene = buildScene(name);
  const projectiles = scene.state.projectiles;
  const { floaters, bursts } = scene.state;
  const state = { ...JSON.parse(serialize(scene.state)), projectiles, floaters, bursts };
  writeFileSync(join(outputDir, `scene-${name}.json`), JSON.stringify({ ...scene, state }));
  console.log(name, JSON.stringify(scene.report));
}
