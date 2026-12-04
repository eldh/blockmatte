import test, { afterEach, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { activeSolved, completeChallenge, createProgress, loadProgress, saveProgress, startReplay, totalSolved, unlockedRegion } from './progress';
import { CHALLENGES_PER_REGION, REGIONS, TOTAL_CHALLENGES } from './regions';
import { generateProblem } from './math';

const ids = Array.from({ length: 6 }, (_, index) => `crystal-${index}`);
const storageKey = 'blockmatte-save-v1';
let originalStorage: PropertyDescriptor | undefined;
let data: Map<string, string>;

beforeEach(() => {
  originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  data = new Map<string, string>();
  const storage: Storage = {
    get length() { return data.size; },
    clear() { data.clear(); },
    getItem(key) { return data.get(key) ?? null; },
    key(index) { return [...data.keys()][index] ?? null; },
    removeItem(key) { data.delete(key); },
    setItem(key, value) { data.set(key, String(value)); },
  };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
});

afterEach(() => {
  if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage);
  else Reflect.deleteProperty(globalThis, 'localStorage');
});

test('starts with one region, no rewards, and the explorer skin', () => {
  const progress = createProgress();
  assert.equal(progress.version, 1);
  assert.equal(progress.region, 0);
  assert.equal(progress.skin, 'explorer');
  assert.equal(progress.sound, true);
  assert.equal(progress.solved.length, REGIONS.length);
  assert.ok(progress.solved.every(region => region.length === 0));
  assert.equal(unlockedRegion(progress), 0);
  assert.equal(totalSolved(progress), 0);
  assert.ok(Number.isInteger(progress.seed) && progress.seed >= 0 && progress.seed <= 0xffffffff);
  progress.solved[0].push(ids[0]);
  assert.equal(progress.solved[1].length, 0, 'region arrays must not alias');
  assert.equal(createProgress().solved[0].length, 0, 'new games must not alias');
  assert.equal(CHALLENGES_PER_REGION, 6);
});

test('only the sixth unique crystal unlocks the next region and never travels automatically', () => {
  const progress = createProgress();
  for (const id of ids.slice(0, 5)) {
    assert.deepEqual(completeChallenge(progress, id), { firstSolve: true, levelUp: false, finished: false });
  }
  assert.equal(unlockedRegion(progress), 0);
  assert.equal(totalSolved(progress), 5);
  assert.deepEqual(completeChallenge(progress, ids[0]), { firstSolve: false, levelUp: false, finished: false });
  assert.equal(totalSolved(progress), 5);
  assert.deepEqual(completeChallenge(progress, ids[5]), { firstSolve: true, levelUp: true, finished: false });
  assert.equal(unlockedRegion(progress), 1);
  assert.equal(REGIONS[unlockedRegion(progress)].skin, 'forester');
  assert.equal(progress.region, 0);
  assert.equal(progress.skin, 'explorer', 'unlocking must not replace the chosen outfit');
  assert.deepEqual(completeChallenge(progress, ids[5]), { firstSolve: false, levelUp: false, finished: false });
  assert.equal(totalSolved(progress), 6);
});

test('all rewards are unique by region and only the final world finishes the game', () => {
  const progress = createProgress();
  for (let region = 0; region < REGIONS.length; region++) {
    assert.equal(unlockedRegion(progress), region);
    progress.region = region;
    for (let challenge = 0; challenge < 6; challenge++) {
      assert.deepEqual(completeChallenge(progress, ids[challenge]), {
        firstSolve: true,
        levelUp: challenge === 5,
        finished: region === REGIONS.length - 1 && challenge === 5,
      });
      assert.equal(progress.region, region);
      assert.equal(totalSolved(progress), region * 6 + challenge + 1);
      assert.deepEqual(completeChallenge(progress, ids[challenge]), { firstSolve: false, levelUp: false, finished: false });
    }
  }
  assert.equal(unlockedRegion(progress), REGIONS.length - 1);
  assert.equal(totalSolved(progress), TOTAL_CHALLENGES);
});

test('rejects invalid IDs and attempts to solve a locked or invalid region', () => {
  const progress = createProgress();
  for (const id of ['', 'crystal-6', 'crystal--1', 'crystal-00', 'crystal-1-extra', ' crystal-1 ', '0', '__proto__']) {
    assert.deepEqual(completeChallenge(progress, id), { firstSolve: false, levelUp: false, finished: false });
  }
  for (const region of [-1, 1, REGIONS.length - 1, REGIONS.length, 0.5, NaN]) {
    progress.region = region;
    assert.deepEqual(completeChallenge(progress, ids[0]), { firstSolve: false, levelUp: false, finished: false });
  }
  assert.equal(totalSolved(progress), 0);
  assert.ok(progress.solved.every(region => region.length === 0));
});

test('unlocking counts valid unique IDs and requires every earlier region', () => {
  const progress = createProgress();
  progress.solved[0] = Array(6).fill(ids[0]);
  progress.solved[1] = [...ids];
  assert.equal(unlockedRegion(progress), 0);
  assert.equal(totalSolved(progress), 1);
  progress.solved[0] = [...ids.slice(0, 5), 'invalid'];
  assert.equal(unlockedRegion(progress), 0);
  assert.equal(totalSolved(progress), 5);
  progress.solved[0] = [...ids, ids[0]];
  assert.equal(unlockedRegion(progress), 2);
  assert.equal(totalSolved(progress), 12);
});

test('persists and restores valid state without touching other storage keys', () => {
  const progress = createProgress();
  progress.seed = 123456;
  ids.forEach(id => completeChallenge(progress, id));
  progress.region = 1;
  progress.skin = 'forester';
  progress.sound = false;
  completeChallenge(progress, ids[2]);
  data.set('another-app', 'leave me alone');
  assert.equal(saveProgress(progress), true);
  assert.deepEqual(JSON.parse(data.get(storageKey)!), progress);
  const loaded = loadProgress();
  assert.deepEqual(loaded, progress);
  assert.notEqual(loaded.solved, progress.solved);
  assert.equal(data.get('another-app'), 'leave me alone');
});

test('missing or corrupt saves become safe new games', () => {
  const valid = createProgress();
  const corrupt: unknown[] = [null, [], {}, 42, 'text', { ...valid, version: 2 }, { ...valid, seed: -1 }, { ...valid, seed: 2 ** 32 }, { ...valid, seed: 1.5 }, { ...valid, region: '7' }, { ...valid, region: 1.5 }, { ...valid, sound: 'yes' }, { ...valid, skin: 1 }, { ...valid, solved: [] }, { ...valid, solved: [null, ...valid.solved.slice(1)] }, { ...valid, solved: [['crystal-6'], ...valid.solved.slice(1)] }, { ...valid, solved: [[1], ...valid.solved.slice(1)] }];
  assert.equal(totalSolved(loadProgress()), 0);
  for (const entry of corrupt) {
    data.set(storageKey, JSON.stringify(entry));
    const loaded = loadProgress();
    assert.equal(loaded.region, 0);
    assert.equal(loaded.skin, 'explorer');
    assert.equal(totalSolved(loaded), 0);
  }
  data.set(storageKey, '{broken JSON');
  assert.equal(totalSolved(loadProgress()), 0);
});

test('normalizes duplicate rewards, impossible future progress, region, and locked skins', () => {
  const progress = createProgress();
  progress.solved[0] = [...ids, ids[0]];
  progress.solved[1] = [ids[0], ids[0]];
  progress.solved[3] = [...ids];
  progress.region = 100;
  progress.skin = 'royal';
  data.set(storageKey, JSON.stringify(progress));
  const loaded = loadProgress();
  assert.equal(loaded.region, 1);
  assert.equal(loaded.skin, 'explorer');
  assert.equal(totalSolved(loaded), 7);
  assert.deepEqual(loaded.solved[0], ids);
  assert.deepEqual(loaded.solved[1], [ids[0]]);
  assert.deepEqual(loaded.solved[3], []);
  progress.region = -100;
  progress.skin = 'unknown';
  data.set(storageKey, JSON.stringify(progress));
  assert.equal(loadProgress().region, 0);
  assert.equal(loadProgress().skin, 'explorer');
});

test('accepts each earned skin, even when revisiting an earlier region', () => {
  const progress = createProgress();
  for (let region = 0; region < REGIONS.length; region++) {
    progress.region = 0;
    progress.skin = REGIONS[region].skin;
    assert.equal(saveProgress(progress), true);
    assert.equal(loadProgress().skin, REGIONS[region].skin);
    progress.region = region;
    ids.forEach(id => completeChallenge(progress, id));
  }
});

test('unavailable storage and quota failures do not crash or pretend to save', () => {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() { throw new Error('Storage access denied'); },
  });
  assert.equal(totalSolved(loadProgress()), 0);
  assert.equal(saveProgress(createProgress()), false);
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem() { return null; }, setItem() { throw new Error('Quota exceeded'); } },
  });
  assert.equal(saveProgress(createProgress()), false);
  Reflect.deleteProperty(globalThis, 'localStorage');
  assert.equal(totalSolved(loadProgress()), 0);
  assert.equal(saveProgress(createProgress()), false);
});

test('saving invalid state fails; normalization does not mutate live state', () => {
  const progress = createProgress();
  progress.solved[0] = ['invalid'];
  assert.equal(saveProgress(progress), false);
  assert.equal(data.has(storageKey), false);
  progress.solved[0] = [ids[0], ids[0]];
  progress.region = 7;
  assert.equal(saveProgress(progress), true);
  assert.deepEqual(progress.solved[0], [ids[0], ids[0]]);
  assert.equal(progress.region, 7);
  assert.equal(loadProgress().region, 0);
  assert.deepEqual(loadProgress().solved[0], [ids[0]]);
});

test('replays give six changed questions without losing unlocks or duplicating rewards', () => {
  const progress = createProgress();
  progress.seed = 123;
  for (let region = 0; region < REGIONS.length; region++) {
    progress.region = region;
    ids.forEach(id => completeChallenge(progress, id));
  }
  progress.skin = 'royal';
  for (let region = 0; region < REGIONS.length; region++) {
    progress.region = region;
    let previousSeed = progress.seed;
    for (let round = 0; round < 8; round++) {
      assert.equal(startReplay(progress), true);
      const replay = progress.replays[region]!;
      assert.deepEqual(activeSolved(progress), []);
      for (let challenge = 0; challenge < 6; challenge++) {
        assert.notEqual(generateProblem(region, challenge, replay.seed).prompt, generateProblem(region, challenge, previousSeed).prompt);
        assert.deepEqual(completeChallenge(progress, ids[challenge]), { firstSolve: true, levelUp: false, finished: false });
        assert.equal(completeChallenge(progress, ids[challenge]).firstSolve, false);
      }
      assert.deepEqual(activeSolved(progress), ids);
      assert.equal(unlockedRegion(progress), REGIONS.length - 1);
      assert.equal(totalSolved(progress), TOTAL_CHALLENGES);
      assert.equal(progress.skin, 'royal');
      previousSeed = replay.seed;
    }
  }
});

test('unfinished replays survive reload and travel independently of mastered crystals', () => {
  const progress = createProgress();
  assert.equal(startReplay(progress), false, 'finish an area before replaying it');
  ids.forEach(id => completeChallenge(progress, id));
  assert.equal(startReplay(progress), true);
  completeChallenge(progress, ids[2]);
  const prompt = generateProblem(0, 3, progress.replays[0]!.seed).prompt;
  progress.region = 1;
  completeChallenge(progress, ids[0]);
  assert.equal(saveProgress(progress), true);
  const restored = loadProgress();
  assert.deepEqual(activeSolved(restored), [ids[0]]);
  restored.region = 0;
  assert.deepEqual(activeSolved(restored), [ids[2]]);
  assert.equal(generateProblem(0, 3, restored.replays[0]!.seed).prompt, prompt);
  assert.equal(totalSolved(restored), 7);
  assert.equal(unlockedRegion(restored), 1);
});

test('legacy saves and malformed replay data retain earned progress', () => {
  const progress = createProgress();
  ids.forEach(id => completeChallenge(progress, id));
  progress.skin = 'forester';
  const { replays: _, ...legacy } = progress;
  data.set(storageKey, JSON.stringify(legacy));
  assert.deepEqual(loadProgress(), progress);
  for (const replay of [{ seed: -1, solved: [] }, { seed: 1, solved: ['invalid'] }, { seed: 1, solved: null }]) {
    data.set(storageKey, JSON.stringify({ ...progress, replays: [replay] }));
    const restored = loadProgress();
    assert.equal(totalSolved(restored), 6);
    assert.equal(restored.skin, 'forester');
    assert.equal(restored.replays[0], null);
  }
});

test('completed eight-world saves keep outfits and replays and open the new coast', () => {
  const legacy = {
    version: 1, seed: 91234, region: 7, skin: 'royal', sound: false,
    solved: Array.from({ length: 8 }, () => [...ids]),
    replays: Array.from({ length: 8 }, (_, region) => region === 7 ? { seed: 678, solved: [ids[0], ids[3]] } : null),
  };
  data.set(storageKey, JSON.stringify(legacy));
  const loaded = loadProgress();
  assert.equal(loaded.seed, legacy.seed);
  assert.equal(loaded.region, 7);
  assert.equal(loaded.skin, 'royal');
  assert.equal(loaded.sound, false);
  assert.deepEqual(loaded.solved.slice(0, 8), legacy.solved);
  assert.deepEqual(loaded.replays.slice(0, 8), legacy.replays);
  assert.equal(totalSolved(loaded), 48);
  assert.equal(unlockedRegion(loaded), 8);
  assert.ok(loaded.solved.slice(8).every(entries => entries.length === 0));
  assert.ok(loaded.replays.slice(8).every(replay => replay === null));
  loaded.region = 8;
  assert.equal(completeChallenge(loaded, ids[0]).firstSolve, true);
  assert.equal(saveProgress(loaded), true);
  const restored = loadProgress();
  assert.deepEqual(restored, loaded);
  assert.equal(totalSolved(restored), 49);
});

test('unfinished eight-world saves retain their current questions without unlocking the expansion', () => {
  const legacy = {
    version: 1, seed: 123, region: 1, skin: 'forester', sound: true,
    solved: Array.from({ length: 8 }, (_, region) => region === 0 ? [...ids] : region === 1 ? [ids[2]] : []),
  };
  const originalQuestion = generateProblem(1, 4, legacy.seed);
  data.set(storageKey, JSON.stringify(legacy));
  const loaded = loadProgress();
  assert.equal(loaded.region, 1);
  assert.equal(loaded.skin, 'forester');
  assert.equal(unlockedRegion(loaded), 1);
  assert.equal(totalSolved(loaded), 7);
  assert.deepEqual(loaded.solved.slice(0, 8), legacy.solved);
  assert.deepEqual(generateProblem(loaded.region, 4, loaded.seed), originalQuestion);
  loaded.region = 8;
  assert.equal(completeChallenge(loaded, ids[0]).firstSolve, false);
});
