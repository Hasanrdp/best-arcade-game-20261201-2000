// main.ts — hands Nova Harvest in (Node 22, standard library only). It
// copies this repository's game/ and screenshots/ to /output and writes
// /output/dossier.json with the vendored make.fun library, exactly as the
// kit's program/v1 harness expects. Outside the grader, MAKEFUN_OUTPUT_DIR
// stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The run is deterministic: the same repository always writes the same
// bytes, so the grader's two runs agree. After writing the dossier this
// program reads it back and checks it against the pinned sha256 and byte
// count below, so a changed output fails loudly here instead of silently
// reaching the gate.

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Pinned by the author after a local run: the dossier this repository
// writes, byte for byte. Filled in once the first run has produced it.
const EXPECTED_DOSSIER_SHA256 = 'acbe070b31c66335e6c3f6379bb44755b0c3af94472d6846bf3f2352b756b89d';
const EXPECTED_DOSSIER_BYTES = 305316;

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}

if (process.exitCode !== 1) {
  const dossier = readFileSync(join(out, 'dossier.json'));
  const sha256 = createHash('sha256').update(dossier).digest('hex');
  console.log(`dossier.json: ${dossier.length} bytes sha256 ${sha256}`);
  if (EXPECTED_DOSSIER_SHA256 !== '' && sha256 !== EXPECTED_DOSSIER_SHA256) {
    console.error(`main.ts: dossier sha256 ${sha256} does not match the pinned ${EXPECTED_DOSSIER_SHA256}`);
    process.exitCode = 1;
  }
  if (EXPECTED_DOSSIER_BYTES !== 0 && dossier.length !== EXPECTED_DOSSIER_BYTES) {
    console.error(`main.ts: dossier is ${dossier.length} bytes, pinned ${EXPECTED_DOSSIER_BYTES}`);
    process.exitCode = 1;
  }
  if (process.exitCode !== 1) {
    console.log(`game/: ${countFiles(join(out, 'game'))} files, screenshots/: ${countFiles(join(out, 'screenshots'))} files`);
  }
}

function countFiles(dir: string): number {
  let n = 0;
  const walk = (d: string) => {
    for (const entry of readdirSync(d)) {
      const path = join(d, entry);
      if (statSync(path).isDirectory()) walk(path);
      else n++;
    }
  };
  walk(dir);
  return n;
}
