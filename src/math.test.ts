import test from 'node:test';
import assert from 'node:assert/strict';
import { checkAnswer, generateProblem } from './math';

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
];
const seeds = [0, 1, 2, 42, 0xffffffff, -1, 123456789, ...Array.from({ length: 100 }, (_, i) => i * 65537)];

test('all 48 text problems can be solved from their stories alone over diverse seeds', () => {
  for (let region = 0; region < 8; region++) {
    for (let challenge = 0; challenge < 6; challenge++) {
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
        if (region !== 6) assert.ok(Number.isInteger(problem.answer));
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
  for (let region = 0; region < 8; region++) {
    for (let challenge = 0; challenge < 6; challenge++) {
      const first = generateProblem(region, challenge, 123);
      generateProblem((region + 1) % 8, (challenge + 1) % 6, 456);
      assert.deepEqual(generateProblem(region, challenge, 123), first);
      const variants = new Set(seeds.slice(0, 20).map(seed => JSON.stringify(generateProblem(region, challenge, seed))));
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
  for (const region of [-1, 8, 0.5, NaN]) assert.throws(() => generateProblem(region, 0, 1), RangeError);
  for (const challenge of [-1, 6, 0.5, Infinity]) assert.throws(() => generateProblem(0, challenge, 1), RangeError);
  assert.throws(() => generateProblem(0, 0, Infinity), RangeError);
});
