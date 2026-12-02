import { generateProblem } from './math';
import type { Progress, Region } from './types';

export const CHALLENGES_PER_REGION = 6;
const STORAGE_KEY = 'blockmatte-save-v1';
const CHALLENGE_ID = /^crystal-[0-5]$/;

export const REGIONS: Region[] = [
  { id: 'meadow', name: 'Ängsmarken', subtitle: 'Ditt första stora äventyr', topic: 'Plus, minus och mönster till 20', color: '#85c964', skin: 'explorer', skinName: 'Upptäckaren' },
  { id: 'birch', name: 'Björkskogen', subtitle: 'Följ stigen mellan träden', topic: 'Plus och minus till 20', color: '#62bd96', skin: 'forester', skinName: 'Skogsvännen' },
  { id: 'mountains', name: 'Stenbergen', subtitle: 'Nya höjder väntar', topic: 'Tal till 100 och lika grupper', color: '#9eafbf', skin: 'miner', skinName: 'Bergsbyggaren' },
  { id: 'desert', name: 'Ökenbyn', subtitle: 'Upptäck den gyllene byn', topic: 'Multiplikationstabeller', color: '#e7bf6a', skin: 'adventurer', skinName: 'Äventyraren' },
  { id: 'cavern', name: 'Kristallgrottan', subtitle: 'Låt kristallerna lysa', topic: 'Division och likadelning', color: '#a893e5', skin: 'mage', skinName: 'Kristallmagikern' },
  { id: 'snow', name: 'Snöriket', subtitle: 'Ett gnistrande vinterland', topic: 'Bråk, tid och pengar', color: '#91d4e5', skin: 'frost', skinName: 'Frostväktaren' },
  { id: 'mushrooms', name: 'Svampöarna', subtitle: 'Mellan stora svampar', topic: 'Decimaltal och geometri', color: '#e997a9', skin: 'mushroom', skinName: 'Svampvandraren' },
  { id: 'sky', name: 'Himmelstornet', subtitle: 'Ditt äventyr når molnen', topic: 'Mönster och kluriga problem', color: '#d9bc72', skin: 'royal', skinName: 'Himlens mästare' },
];

export function createProgress(): Progress {
  return {
    version: 1,
    seed: Math.floor(Math.random() * 4294967296),
    region: 0,
    solved: Array.from({ length: REGIONS.length }, () => []),
    replays: REGIONS.map(() => null),
    skin: REGIONS[0].skin,
    sound: true,
  };
}

export function unlockedRegion(progress: Progress): number {
  let highest = 0;
  while (highest < REGIONS.length - 1) {
    const solved = progress.solved[highest];
    if (!Array.isArray(solved) || new Set(solved.filter(id => typeof id === 'string' && CHALLENGE_ID.test(id))).size !== CHALLENGES_PER_REGION) break;
    highest++;
  }
  return highest;
}

export function totalSolved(progress: Progress): number {
  const highest = unlockedRegion(progress);
  let total = 0;
  for (let region = 0; region <= highest; region++) {
    const solved = progress.solved[region];
    if (Array.isArray(solved)) {
      total += new Set(solved.filter(id => typeof id === 'string' && CHALLENGE_ID.test(id))).size;
    }
  }
  return total;
}

/** Validate structure, deduplicate rewards, and discard progress beyond the first locked gate. */
function normalizeProgress(value: unknown): Progress | null {
  if (typeof value !== 'object' || value === null) return null;
  const candidate = value as Record<string, unknown>;
  if (candidate.version !== 1 || typeof candidate.seed !== 'number' || !Number.isInteger(candidate.seed) ||
      candidate.seed < 0 || candidate.seed > 0xffffffff ||
      typeof candidate.region !== 'number' || !Number.isInteger(candidate.region) ||
      typeof candidate.skin !== 'string' || typeof candidate.sound !== 'boolean' ||
      !Array.isArray(candidate.solved) || candidate.solved.length !== REGIONS.length) return null;
  const solved: string[][] = [];
  for (const entries of candidate.solved) {
    if (!Array.isArray(entries) || !entries.every((id: unknown) => typeof id === 'string' && CHALLENGE_ID.test(id))) return null;
    solved.push([...new Set<string>(entries)]);
  }
  const progress: Progress = {
    version: 1,
    seed: candidate.seed,
    region: candidate.region,
    solved,
    replays: REGIONS.map(() => null),
    skin: candidate.skin,
    sound: candidate.sound,
  };
  const highest = unlockedRegion(progress);
  progress.region = Math.max(0, Math.min(highest, progress.region));
  for (let region = highest + 1; region < REGIONS.length; region++) progress.solved[region] = [];
  const skinRegion = REGIONS.findIndex(region => region.skin === progress.skin);
  if (skinRegion < 0 || skinRegion > highest) progress.skin = REGIONS[0].skin;
  if (Array.isArray(candidate.replays)) {
    for (let region = 0; region <= highest; region++) {
      const replay = candidate.replays[region];
      if (progress.solved[region].length !== CHALLENGES_PER_REGION ||
          typeof replay !== 'object' || replay === null ||
          !Number.isInteger(replay.seed) || replay.seed < 0 || replay.seed > 0xffffffff ||
          !Array.isArray(replay.solved) ||
          !replay.solved.every((id: unknown) => typeof id === 'string' && CHALLENGE_ID.test(id))) continue;
      progress.replays[region] = { seed: replay.seed, solved: [...new Set<string>(replay.solved)] };
    }
  }
  return progress;
}

export function loadProgress(): Progress {
  try {
    const saved = globalThis.localStorage.getItem(STORAGE_KEY);
    if (saved !== null) {
      const progress = normalizeProgress(JSON.parse(saved));
      if (progress) return progress;
    }
  } catch {
    // Private browsing, denied storage, and malformed saves all start a local fresh game.
  }
  return createProgress();
}

export function saveProgress(progress: Progress): boolean {
  try {
    const normalized = normalizeProgress(progress);
    if (!normalized) return false;
    globalThis.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    return true;
  } catch {
    return false;
  }
}

export function activeSolved(progress: Progress): string[] {
  return progress.replays[progress.region]?.solved ?? progress.solved[progress.region];
}

export function startReplay(progress: Progress): boolean {
  const region = progress.region;
  if (!Number.isInteger(region) || region < 0 || region > unlockedRegion(progress) ||
      progress.solved[region].length !== CHALLENGES_PER_REGION) return false;
  const previousSeed = progress.replays[region]?.seed ?? progress.seed;
  const previous = Array.from({ length: CHALLENGES_PER_REGION }, (_, index) => generateProblem(region, index, previousSeed).prompt);
  let seed = previousSeed;
  do {
    seed = (seed + 0x9e3779b9) >>> 0;
  } while (previous.some((prompt, index) => generateProblem(region, index, seed).prompt === prompt));
  progress.replays[region] = { seed, solved: [] };
  return true;
}

export function completeChallenge(progress: Progress, id: string): { firstSolve: boolean; levelUp: boolean; finished: boolean } {
  const region = progress.region;
  if (!CHALLENGE_ID.test(id) || !Number.isInteger(region) || region < 0 || region >= REGIONS.length || region > unlockedRegion(progress)) {
    return { firstSolve: false, levelUp: false, finished: false };
  }
  const solved = activeSolved(progress);
  if (!Array.isArray(solved) || solved.includes(id)) return { firstSolve: false, levelUp: false, finished: false };
  solved.push(id);
  const levelUp = !progress.replays[region] && new Set(solved.filter(value => CHALLENGE_ID.test(value))).size === CHALLENGES_PER_REGION;
  return { firstSolve: true, levelUp, finished: levelUp && region === REGIONS.length - 1 };
}
