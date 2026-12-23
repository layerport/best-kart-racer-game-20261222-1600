// main.ts — hands Coral Coast Kart Rally in: copies game/ and screenshots/ from
// this repository into the output directory and writes /output/dossier.json
// with buildDossier from vendor/makefun-game.ts. Node 22, standard library only.
//
// The output directory is a mount on the grader: this program deletes only its
// CONTENTS, never the directory itself (removing the mount fails the run).

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO_ROOT = dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || '/output';

/** Remove everything inside `dir`, leaving `dir` itself in place. */
function clearOutputContents(dir: string): void {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

/** Copy one directory tree, files and subdirectories, preserving contents. */
function copyTree(from: string, to: string): void {
  cpSync(from, to, { recursive: true });
}

/** Build the entry's output: game/, screenshots/ and the dossier that matches them. */
function main(): void {
  mkdirSync(OUTPUT_DIR, { recursive: true });
  clearOutputContents(OUTPUT_DIR);
  copyTree(join(REPO_ROOT, 'game'), join(OUTPUT_DIR, 'game'));
  copyTree(join(REPO_ROOT, 'screenshots'), join(OUTPUT_DIR, 'screenshots'));
  const dossier = buildDossier(OUTPUT_DIR, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
  writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossier);
}

main();
