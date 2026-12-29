import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tileBounds } from '../tiles.mjs';

test('halves and quarters fill the work area without gaps, on an offset screen of odd size', () => {
  const area = { x: 1921, y: 25, width: 1367, height: 767 };
  const left = tileBounds('left', area), right = tileBounds('right', area);
  assert.equal(left.x, area.x);
  assert.equal(left.x + left.width, right.x);
  assert.equal(right.x + right.width, area.x + area.width);
  assert.equal(left.height, area.height);
  const above = tileBounds('top-right', area), below = tileBounds('bottom-right', area);
  assert.equal(above.y + above.height, below.y);
  assert.equal(below.y + below.height, area.y + area.height);
});

test('an unknown zone is refused', () => {
  assert.equal(tileBounds('toString', { x: 0, y: 0, width: 10, height: 10 }), null);
});
