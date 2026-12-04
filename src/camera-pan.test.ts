import test from 'node:test';
import assert from 'node:assert/strict';
import { rubberPan, setPanBounds, type PanBounds } from './camera-pan';

const bounds = (): PanBounds => ({ min: 0, max: 0, hardMin: 0, hardMax: 0 });

test('drag resistance grows near the edge without ever hiding the character', () => {
  const b = bounds();
  setPanBounds(b, -10, 10, -100, 100, 2);
  assert.equal(rubberPan(3, b), 3);
  const positions = [8, 10, 12, 14].map(value => rubberPan(value, b));
  assert.ok(positions[1] - positions[0] > positions[2] - positions[1]);
  assert.ok(positions[2] - positions[1] > positions[3] - positions[2]);
  for (const distance of [1, 100, 1e12]) {
    assert.ok(rubberPan(-8 - distance, b) >= -10);
    assert.ok(rubberPan(8 + distance, b) <= 10);
    assert.equal(rubberPan(-distance, b), -rubberPan(distance, b));
  }
});

test('terrain edges spring back but cannot override character visibility', () => {
  const b = bounds();
  setPanBounds(b, 5, 15, -20, 7, 2);
  assert.equal(b.min, 7);
  assert.equal(b.max, 7);
  assert.ok(rubberPan(-1000, b) >= 5);
  assert.ok(rubberPan(1000, b) <= 9);
  // The character is at a terrain boundary after a viewport change.
  setPanBounds(b, 20, 30, -10, 10, 2);
  assert.ok(b.min >= 20 && b.max <= 30);
  assert.ok(rubberPan(-1000, b) >= 20);
  assert.ok(rubberPan(1000, b) <= 30);
});

test('a narrow or collapsed viewing range has no inverted bounds or unstable overscroll', () => {
  for (const [min, max] of [[4, 5], [4, 4], [5, 4]]) {
    const b = bounds();
    setPanBounds(b, min, max, -100, 100, 20);
    assert.ok(b.hardMin <= b.min && b.min <= b.max && b.max <= b.hardMax);
    for (const value of [-1e9, 0, 1e9]) {
      const camera = rubberPan(value, b);
      assert.ok(Number.isFinite(camera) && camera >= b.hardMin && camera <= b.hardMax);
    }
  }
});
