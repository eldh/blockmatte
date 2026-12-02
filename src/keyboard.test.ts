import test from 'node:test';
import assert from 'node:assert/strict';
import { enterAction } from './keyboard';

test('Enter continues a correct answer then advances from its celebration', () => {
  assert.equal(enterAction('problem', 'correct', false), 'continue');
  assert.equal(enterAction('celebration', 'correct', false), 'next');
  assert.equal(enterAction('celebration', 'none', false), 'next');
  assert.equal(enterAction('play', 'correct', false), null);
});

test('Enter never skips unanswered problems or overrides a focused menu button', () => {
  assert.equal(enterAction('problem', 'none', false), null);
  assert.equal(enterAction('problem', 'wrong', false), null);
  for (const screen of ['celebration', 'problem', 'map', 'wardrobe', 'help'] as const) {
    assert.equal(enterAction(screen, 'correct', true), null);
  }
});
