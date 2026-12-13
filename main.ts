// Lantern Tide — the hand-in entrypoint for this repository (Node 22, standard library only).
//
// Lantern Tide is a night-harbour fishing game: you cast from a lantern-lit pier into black
// water, read the bite, and play the fish in on a line that visibly strains. The day's haul is
// kept in the tide ledger, the log that prices every catch so the settlement shows what the
// night was worth. The catalogue the game is built from: 65 species across 8 fishing spots,
// 12 rods, 24 lures, 12 quests and 16 badges, each changing what bites and what the catch pays.
//
// This file is only the delivery step; the game itself lives in game/ as plain static files a
// desktop browser opens offline (game/index.html plus its modules, nothing fetched over a
// network). Running this file hands the game in, in three steps:
//   1. a preflight check of the repository as it stands (see checkReadyToHandIn);
//   2. a copy of game/ and screenshots/ into the hand-in folder;
//   3. dossier.json written into that folder by the vendored make.fun library, the summary
//      the judge reads alongside the screenshots.
// The hand-in folder is /output in the grader's container; outside it, MAKEFUN_OUTPUT_DIR
// names the folder instead, e.g. `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.
// Serve game/ locally with `node serve.ts`, then open http://localhost:8080.

import { closeSync, cpSync, existsSync, lstatSync, mkdirSync, openSync, readdirSync, readSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const handInDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The limits this hand-in holds itself to, matching the scorer's own caps: the dossier's text
// is shaped by the 160 KiB text cap, and the rest refuse an entry the scorer would refuse —
// more than 4 screenshots or one over 256 KiB, more than 993 entries or 48 MiB under game/,
// or a path under game/ longer than 1000 bytes.
const tideCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function isDirectoryAt(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

/** The image files in a screenshots folder, by name: plain files not starting with '.', PNG or JPEG. */
function screenshotNamesIn(dir: string): string[] {
  if (!isDirectoryAt(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.') && /\.(png|jpe?g)$/i.test(entry.name))
    .map((entry) => entry.name)
    .sort();
}

// Preflight: the two things a Lantern Tide hand-in cannot be without, checked in the repository
// before anything is copied, so a broken hand-in fails here with the reason named instead of
// halfway through the copy. The game opens from game/index.html, and screenshots/ must hold
// the 3 or 4 images the entry is judged from, the first by name being the cover.
function checkReadyToHandIn(root: string): void {
  const problems: string[] = [];
  if (!existsSync(join(root, 'game', 'index.html'))) {
    problems.push("game/index.html is missing: Lantern Tide opens from that page, so it must sit at game/'s root");
  }
  const shots = screenshotNamesIn(join(root, 'screenshots'));
  if (shots.length < 3 || shots.length > 4) {
    problems.push(`screenshots/ holds ${shots.length} image(s)${shots.length > 0 ? ` (${shots.join(', ')})` : ''}; a Lantern Tide hand-in carries 3 or 4 PNG or JPEG screenshots, the first by name the cover`);
  }
  if (problems.length > 0) {
    console.error('Lantern Tide hand-in preflight failed; nothing was copied:');
    for (const problem of problems) console.error(`  ${problem}`);
    process.exit(1);
  }
}

/** How many entries (files and folders together) a staged folder holds, walked once. */
function countStagedEntries(dir: string): number {
  let total = 0;
  const pending = [dir];
  while (pending.length > 0) {
    const current = pending.pop()!;
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      total++;
      if (entry.isDirectory()) pending.push(join(current, entry.name));
    }
  }
  return total;
}

/** One line on stdout saying what the copy staged, so a local run shows the hand-in taking shape. */
function noteWhatWasStaged(dir: string): void {
  const gameEntries = isDirectoryAt(join(dir, 'game')) ? countStagedEntries(join(dir, 'game')) : 0;
  const shotCount = screenshotNamesIn(join(dir, 'screenshots')).length;
  console.log(`Lantern Tide: staged game/ (${gameEntries} entries) and ${shotCount} screenshot(s) into ${dir}`);
}

checkReadyToHandIn(repoDir);

mkdirSync(handInDir, { recursive: true });
cpSync(join(repoDir, 'game'), join(handInDir, 'game'), { recursive: true });
mkdirSync(join(handInDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoDir, 'screenshots'))) {
  cpSync(join(repoDir, 'screenshots'), join(handInDir, 'screenshots'), { recursive: true });
}
noteWhatWasStaged(handInDir);

try {
  writeFileSync(join(handInDir, 'dossier.json'), buildDossier(handInDir, tideCaps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at the first refusal it meets; the report below re-checks the staged
  // folder and names every problem at once. A local run is where these lines are read, since
  // the grader keeps a run's output from the entrant.
  console.error(renderRefusalReport(handInDir, tideCaps, err));
  process.exitCode = 1;
}

// ---- when the dossier is refused: every reason, spelled out ----
// buildDossier stops at its first refusal, so this walk re-checks the staged hand-in the same
// way and collects each problem with the cap it breaks: a `dossier cap:` line carries the path
// over the cap and what was measured, a `dossier:` line names a rule a file breaks. It reads
// only directory listings and each screenshot's first 8 bytes.

function collectRefusals(handIn: string, caps: DossierCaps): string[] {
  const problems: string[] = [];
  const show = (n: number): string => n.toLocaleString('en-US');
  const listOf = (path: string, label: string) => {
    try {
      return readdirSync(path, { withFileTypes: true });
    } catch {
      problems.push(`dossier: ${label} cannot be read`);
      return [];
    }
  };

  const gameDir = join(handIn, 'game');
  const entryCap = caps.game_max_files ?? Infinity;
  const byteCap = caps.game_max_bytes ?? Infinity;
  const pathCap = caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;
  if (!isDirectoryAt(gameDir)) {
    problems.push('dossier: game/ is missing or not a directory (it is a directory of static files, its index.html at its root)');
  } else {
    const files: { path: string; bytes: number }[] = [];
    const folders: string[] = [];
    const overLongPaths: string[] = [];
    const entriesPerTopFolder = new Map<string, number>();
    let entryTotal = 0;
    const descend = (rel: string): void => {
      for (const entry of listOf(rel === '' ? gameDir : join(gameDir, rel), rel === '' ? 'game/' : `game/${rel}/`)) {
        const relPath = rel === '' ? entry.name : `${rel}/${entry.name}`;
        const pathBytes = Buffer.byteLength(relPath);
        if (pathBytes > pathCap) {
          overLongPaths.push(`dossier cap: game/${relPath} is a path of ${show(pathBytes)} bytes (max ${show(pathCap)})`);
        }
        entryTotal++;
        if (rel !== '') {
          const top = relPath.split('/')[0]!;
          entriesPerTopFolder.set(top, (entriesPerTopFolder.get(top) ?? 0) + 1);
        }
        const st = lstatSync(join(gameDir, relPath));
        if (st.isDirectory()) {
          folders.push(relPath);
          descend(relPath);
        } else if (st.isFile()) {
          files.push({ path: relPath, bytes: st.size });
        } else {
          problems.push(`dossier: game/${relPath} is a symbolic link or special file (game/ holds plain files and directories only)`);
        }
      }
    };
    descend('');
    problems.push(...overLongPaths.slice(0, 5));
    if (overLongPaths.length > 5) {
      problems.push(`dossier cap: ... and ${show(overLongPaths.length - 5)} more paths under game/ over ${show(pathCap)} bytes`);
    }
    if (entryTotal > entryCap) {
      const busiest = [...entriesPerTopFolder]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([top, count]) => `game/${top}/ (${show(count)})`);
      problems.push(`dossier cap: game/ has ${show(entryTotal)} files and directories (max ${show(entryCap)})${busiest.length > 0 ? `; the most in ${busiest.join(', ')}` : ''}`);
    }
    const byteTotal = files.reduce((sum, f) => sum + f.bytes, 0);
    if (byteTotal > byteCap) {
      const biggest = [...files]
        .sort((a, b) => b.bytes - a.bytes)
        .slice(0, 3)
        .map((f) => `game/${f.path} (${show(f.bytes)} bytes)`);
      problems.push(`dossier cap: game/'s files come to ${show(byteTotal)} bytes (max ${show(byteCap)}); the largest: ${biggest.join(', ')}`);
    }
    const page = files.find((f) => f.path === 'index.html');
    if (folders.includes('index.html')) {
      problems.push('dossier: game/index.html is a directory, not the page');
    } else if (page === undefined) {
      problems.push("dossier: game/index.html is missing (the page a browser opens, at game/'s root)");
    } else if (page.bytes > INDEX_HTML_MAX_BYTES) {
      problems.push(`dossier cap: game/index.html is ${show(page.bytes)} bytes (max ${show(INDEX_HTML_MAX_BYTES)})`);
    }
  }

  const shotsDir = join(handIn, 'screenshots');
  const shotCap = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const shotByteCap = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDirectoryAt(shotsDir)) {
    problems.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  } else {
    const shots = listOf(shotsDir, 'screenshots/')
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) problems.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > shotCap) problems.push(`dossier cap: screenshots/ has ${show(shots.length)} files (max ${show(shotCap)}): ${shots.join(', ')}`);
    const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const shotPath = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const bytes = lstatSync(shotPath).size;
      if (bytes > shotByteCap) problems.push(`dossier cap: screenshots/${name} is ${show(bytes)} bytes (max ${show(shotByteCap)})`);
      const header = Buffer.alloc(8);
      const handle = openSync(shotPath, 'r');
      try {
        readSync(handle, header, 0, 8, 0);
      } finally {
        closeSync(handle);
      }
      if (!header.equals(pngSignature) && !(header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff)) {
        problems.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
      }
    }
  }
  return problems;
}

/** The stderr report for a refused dossier: every problem found, then buildDossier's own words. */
function renderRefusalReport(handIn: string, caps: DossierCaps, err: Error): string {
  let problems: string[] = [];
  try {
    problems = collectRefusals(handIn, caps);
  } catch {
    // A file went away mid-walk; buildDossier's own message below still names the refusal.
  }
  if (problems.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${problems.length === 1 ? '1 reason' : `${problems.length} reasons`}):`,
    ...problems.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
