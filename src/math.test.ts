import test from 'node:test';
import assert from 'node:assert/strict';
import { checkAnswer, generateProblem } from './math';
import { CHALLENGES_PER_REGION, REGIONS, TOTAL_CHALLENGES } from './regions';

type Solver = (story: number[]) => number;
const sum = (values: number[]): number => values.reduce((total, value) => total + value, 0);
const product = (values: number[]): number => values.reduce((total, value) => total * value, 1);
const difference = (values: number[]): number => values[0] - values[1];
const quotient = (values: number[]): number => values[0] / values[1];

// Independently solve the visible question, rather than trusting its explanation or generator state.
const solvers: Solver[][] = [
  [sum, difference, difference, n => n[0] * 2, difference, n => n[2] + n[2] - n[1]],
  [sum, difference, difference, n => n[0] + n[1] - n[2], difference, sum],
  [sum, difference, product, product, difference, n => (n[1] - 2 * n[0]) / 4],
  [product, n => n[0] * 2, product, product, quotient, n => (n[2] - n[1]) / n[0]],
  [quotient, quotient, quotient, product, n => n[0] / 2, n => n[0] / n[1] * 2],
  [n => n[0] / 2, n => n[0] / 4, n => n[0] * 3 / 4, n => n[2] * 60 + n[3] - n[0] * 60 - n[1], n => 100 - n[0], n => n[0] / 4],
  [sum, n => n[0] * 100, n => 2 * sum(n), product, n => n[1] - n[0], n => n[0] / 2 - n[1]],
  [n => n[0] * n[1] - n[2], n => n[3] + n[3] - n[2] + n[4], n => n[1] / n[0] * n[2], n => n[0] / 3, n => n[0] * n[1] - n[2] - n[3], n => (n[0] - n[1]) / 2],
  [n => n[0] * 3 / 8, n => n[0] + n[1] / 1000, n => Math.floor(n[0] * 1000 / n[1]), n => n[0] * 4, n => n[0] * 3 / 4 / 10, n => (n[0] - n[0] / 3) * 3 / 4 / n[1]],
  [n => n[0] * n[1] / 100, n => n[0] - n[0] * n[1] / 100, n => n[0] * n[1] / 100, n => n[1] / n[0], n => n[1] / n[0] * 100, n => (n[0] - n[0] * n[1] / 100) * (100 - n[2]) / 100 / n[3]],
  [product, n => n[0] * n[1] / 2, product, product, n => n[0] / (n[1] * n[2]), n => (n[0] * n[1] - n[2] * n[3]) * n[4]],
  [n => n[0] * n[2] + n[1], n => (n[1] - n[0]) / 3, n => n[0] + n[1] * n[2], n => n[2] + 2 * (n[1] - n[0]), n => n[0] * 2 ** n[1], n => n[0] / (n[2] - n[1])],
  [product, quotient, quotient, n => n[0] * n[1] / 60, sum, n => n[0] / n[1] * 60 + n[2] + n[0] / n[3] * 60],
  [product, n => n[0] * (n[1] - 1), n => n[0] * (n[0] - 1) / 2, n => Math.ceil(n[0] / n[1]), n => (n[3] - n[0] * n[1]) / (n[2] - n[1]), n => (n[2] - n[3] - n[1]) / n[0]],
];
const seeds = [0, 1, 2, 42, 0xffffffff, -1, 123456789, ...Array.from({ length: 100 }, (_, i) => i * 65537)];

test('all catalog text problems can be solved from their stories alone over diverse seeds', () => {
  assert.equal(TOTAL_CHALLENGES, 84);
  assert.equal(solvers.length, REGIONS.length);
  for (let region = 0; region < REGIONS.length; region++) {
    assert.equal(solvers[region].length, CHALLENGES_PER_REGION);
    for (let challenge = 0; challenge < CHALLENGES_PER_REGION; challenge++) {
      for (const seed of seeds) {
        const problem = generateProblem(region, challenge, seed);
        const numbers = (text: string): number[] => [...text.matchAll(/\d+(?:[.,]\d+)?/g)].map(match => Number(match[0].replace(',', '.')));
        const expected = solvers[region][challenge](numbers(problem.prompt));
        assert.ok(Math.abs(problem.answer - expected) < 1e-10, `${region}/${challenge}/${seed}: ${problem.prompt}: expected ${expected}, got ${problem.answer}`);
        assert.ok(Number.isFinite(problem.answer));
        assert.ok(problem.answer >= 0);
        assert.doesNotMatch(`${problem.title} ${problem.prompt}`, /[=+×÷*/−]/, 'the question must not give away a mathematical expression');
        for (const field of ['title', 'prompt', 'hint', 'explanation', 'topic'] as const) assert.ok(problem[field].trim().length > 0);
        assert.ok(checkAnswer(String(problem.answer).replace('.', ','), problem.answer));
        if (region === 0) assert.ok(problem.answer <= 20);
        if (region === 1) assert.ok(problem.answer <= 20);
        if (region === 2) assert.ok(problem.answer <= 100);
        if (region < 8 && region !== 6) assert.ok(Number.isInteger(problem.answer));
        if (region >= 8) assert.match(String(problem.answer), /^\d+(?:\.\d{1,2})?$/, 'new answers have at most two decimal places, not rounding artifacts');
        if (region === 4 && challenge !== 3) {
          const operands = numbers(problem.prompt);
          const divisor = challenge === 4 ? 2 : operands[1];
          assert.equal(operands[0] % divisor, 0, 'division must be exact');
        }
      }
    }
  }
});

test('generation is deterministic, order independent, and varies with the seed', () => {
  for (let region = 0; region < REGIONS.length; region++) {
    for (let challenge = 0; challenge < CHALLENGES_PER_REGION; challenge++) {
      const first = generateProblem(region, challenge, 123);
      generateProblem((region + 1) % REGIONS.length, (challenge + 1) % CHALLENGES_PER_REGION, 456);
      assert.deepEqual(generateProblem(region, challenge, 123), first);
      const variants = new Set(seeds.slice(0, 20).map(seed => generateProblem(region, challenge, seed).prompt));
      assert.ok(variants.size > 1, `No seed variation in ${region}/${challenge}`);
    }
  }
});

test('accepts complete decimal answers with Swedish comma or dot and surrounding whitespace', () => {
  for (const input of ['2,5', '2.5', ' 2,5 ', '\n2.50\t', '+2,5', '02.500']) assert.equal(checkAnswer(input, 2.5), true, input);
  for (const input of ['0', '00', ' 0 ', '-0', '0,0']) assert.equal(checkAnswer(input, 0), true, input);
  assert.equal(checkAnswer(',5', 0.5), true);
  assert.equal(checkAnswer('-1,5', -1.5), true);
  assert.equal(checkAnswer('7,00', 7), true);
  assert.equal(checkAnswer('4', 5), false);
});

test('rejects empty answers, non-finite numbers, partial garbage, and ambiguous input', () => {
  for (const input of ['', ' ', '\n\t', 'Infinity', '-Infinity', 'NaN', '2,5kr', '2.5x', '2 5', '2,5,0', '2.5.0', '0x10', '1e2', '1/2', '5.', '5,', '--5', '+', '−5']) {
    assert.equal(checkAnswer(input, 0), false, input);
    assert.equal(checkAnswer(input, 2.5), false, input);
  }
  assert.equal(checkAnswer('9'.repeat(400), Infinity), false);
  assert.equal(checkAnswer('0', NaN), false);
  assert.equal(checkAnswer('100', 100.0001), false);
});

test('rejects unknown curriculum locations and non-finite seeds', () => {
  for (const region of [-1, REGIONS.length, REGIONS.length + 1, 0.5, NaN, Infinity]) assert.throws(() => generateProblem(region, 0, 1), RangeError);
  for (const challenge of [-1, CHALLENGES_PER_REGION, 0.5, Infinity, NaN]) assert.throws(() => generateProblem(0, challenge, 1), RangeError);
  for (const seed of [Infinity, -Infinity, NaN]) assert.throws(() => generateProblem(0, 0, seed), RangeError);
});

test('new worlds distinguish full containers, sufficient packages, and sequential percentages', () => {
  let partialBottle = false;
  let fractionalArea = false;
  let crossingHour = false;
  for (const seed of seeds) {
    const values = (region: number, challenge: number): number[] =>
      [...generateProblem(region, challenge, seed).prompt.matchAll(/\d+(?:,\d+)?/g)].map(match => Number(match[0].replace(',', '.')));
    const bottle = values(8, 2);
    const fullBottles = generateProblem(8, 2, seed).answer;
    assert.ok(fullBottles * bottle[1] <= bottle[0] * 1000);
    assert.ok((fullBottles + 1) * bottle[1] > bottle[0] * 1000);
    partialBottle ||= bottle[0] * 1000 % bottle[1] !== 0;
    const lanterns = values(13, 3);
    const packages = generateProblem(13, 3, seed).answer;
    assert.ok(packages * lanterns[1] >= lanterns[0]);
    assert.ok((packages - 1) * lanterns[1] < lanterns[0]);
    const fruit = values(9, 5);
    assert.notEqual(generateProblem(9, 5, seed).answer, fruit[0] * (100 - fruit[1] - fruit[2]) / 100 / fruit[3]);
    fractionalArea ||= !Number.isInteger(generateProblem(10, 1, seed).answer);
    crossingHour ||= generateProblem(12, 4, seed).answer > 60;
  }
  assert.ok(partialBottle, 'exercise leftover water');
  assert.ok(fractionalArea, 'exercise half-square-meter answers');
  assert.ok(crossingHour, 'exercise returns in the next hour');
});
