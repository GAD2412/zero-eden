// Hands ZERO EDEN to the grader: copies the static game and its screenshots to the output
// directory and writes the dossier with the vendored make.fun library.
// Local run: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const projectRoot = fileURLToPath(new URL('.', import.meta.url));
const outputRoot = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const SCORER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

for (const folder of ['game', 'screenshots']) {
  mkdirSync(join(outputRoot, folder), { recursive: true });
  cpSync(join(projectRoot, folder), join(outputRoot, folder), { recursive: true });
}
writeFileSync(join(outputRoot, 'dossier.json'), buildDossier(outputRoot, SCORER_CAPS));
