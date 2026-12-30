import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aroundRound, insideRound } from '../corners.mjs';

const paint = (rects, width, height) => {
  const cells = Array.from({ length: height }, () => new Array(width).fill(0));
  for (const rect of rects) for (let y = rect.y; y < rect.y + rect.height; y += 1) for (let x = rect.x; x < rect.x + rect.width; x += 1) cells[y][x] += 1;
  return cells;
};

test('the inside and the rest cover an area once, without gaps', () => {
  const box = { x: 7, y: 5, width: 40, height: 31 };
  const cells = paint([...insideRound(box, 10), ...aroundRound(box, 10, { width: 54, height: 44 })], 54, 44);
  assert.ok(cells.every((row) => row.every((count) => count === 1)));
});

test('the inside holds only whole pixels of the round rectangle, the same at all four corners', () => {
  const size = 40, radius = 10;
  const cells = paint(insideRound({ x: 0, y: 0, width: size, height: size }, radius), size, size);
  const within = (x, y) => {
    const dx = Math.max(radius - x, x - (size - radius), 0), dy = Math.max(radius - y, y - (size - radius), 0);
    return dx * dx + dy * dy <= radius * radius + 1e-9;
  };
  for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) {
    const whole = [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]].every(([px, py]) => within(px, py));
    assert.equal(cells[y][x], whole ? 1 : 0, `${x},${y}`);
    assert.equal(cells[y][x], cells[size - 1 - y][size - 1 - x]);
  }
});
