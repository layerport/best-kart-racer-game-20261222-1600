// main.ts — Lantern Bay Kart Rally entrypoint (Node 22, standard library only).
// Copies game/ and screenshots/ into the output directory and writes the
// dossier with the kit's buildDossier, exactly as the scorer rebuilds it.
// Runs twice under the grader; both runs write the same bytes.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO_ROOT = dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function clearOutputContents(dir: string): void {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
    return;
  }
  // Delete only the contents: the output directory itself is a mount.
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

function copyTree(src: string, dest: string): void {
  if (!existsSync(src)) {
    throw new Error('missing input directory: ' + src);
  }
  cpSync(src, dest, { recursive: true, dereference: true });
}

clearOutputContents(OUTPUT_DIR);
copyTree(join(REPO_ROOT, 'game'), join(OUTPUT_DIR, 'game'));
copyTree(join(REPO_ROOT, 'screenshots'), join(OUTPUT_DIR, 'screenshots'));

const dossier = buildDossier(OUTPUT_DIR, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossier);
console.log('Lantern Bay Kart Rally: wrote ' + join(OUTPUT_DIR, 'dossier.json'));
