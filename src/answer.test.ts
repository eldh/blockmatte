import test from 'node:test';
import assert from 'node:assert/strict';
import { editAnswer } from './answer';
import { checkAnswer } from './math';

test('keypad can enter and correct a Swedish decimal answer', () => {
  let value = '';
  for (const key of ['2', 'decimal', '7', 'backspace', '5']) value = editAnswer(value, key);
  assert.equal(value, '2,5');
  assert.equal(checkAnswer(value, 2.5), true);
  assert.equal(editAnswer(value, 'decimal'), '2,5');
  assert.equal(editAnswer('2.5', 'decimal'), '2.5');
  assert.equal(editAnswer(value, 'clear'), '');
  assert.equal(editAnswer('', 'backspace'), '');
  assert.equal(editAnswer('', 'decimal'), '0,');
});

test('keypad respects the answer length limit without trapping deletion', () => {
  const full = '1'.repeat(24);
  assert.equal(editAnswer(full, '2'), full);
  assert.equal(editAnswer(full, 'decimal'), full);
  assert.equal(editAnswer(full, 'backspace'), '1'.repeat(23));
  assert.equal(editAnswer(full, 'clear'), '');
});
