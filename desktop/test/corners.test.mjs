import { test } from 'node:test';
import assert from 'node:assert/strict';
import { edgeParts, frameWidth, paintPart, stretch, windowShape } from '../corners.mjs';

/** How far a point lies outside the round window; negative inside. */
const outside = (x, y, width, height, radius) => {
  const across = Math.abs(x - width / 2) - width / 2 + radius, down = Math.abs(y - height / 2) - height / 2 + radius;
  return Math.hypot(Math.max(across, 0), Math.max(down, 0)) + Math.min(Math.max(across, down), 0) - radius;
};
const scales = [1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 3];

test('the shape keeps the page, without its corners and without the frame Windows adds', () => {
  for (const scale of scales) for (const more of [0, 1, 2, 3]) {
    const width = Math.round(300 * scale) + more, height = Math.round(200 * scale) + more, frame = frameWidth(scale);
    const line = scale > 2 ? Math.ceil(scale) + 1 : Math.ceil(scale); // above 200 % a pixel behind it may be missing
    const wide = width + 2 * frame, tall = height + frame, seen = new Uint8Array(wide * tall);
    // Electron turns points into pixels and rounds outwards.
    for (const rect of windowShape({ width, height }, scale)) {
      for (let y = Math.floor(rect.y * scale); y < Math.ceil((rect.y + rect.height) * scale); y += 1) {
        for (let x = Math.floor(rect.x * scale); x < Math.ceil((rect.x + rect.width) * scale); x += 1) seen[y * wide + x] = 1;
      }
    }
    for (let y = 0; y < tall; y += 1) for (let x = 0; x < wide; x += 1) {
      const [across, down] = [x - frame + 0.5, y + 0.5], away = outside(across, down, width, height, 10 * scale), where = `${scale} ${width}x${height} ${x},${y}`;
      const inPage = across > 0 && across < width && down < height;
      if (seen[y * wide + x]) assert.ok(inPage && away <= (scale === 1 ? 0 : 1.7), `${where} should be cut off`);
      else assert.ok(!inPage || away >= -line, `${where} is missing behind the line`);
    }
  }
});

test('the five parts surround a window without overlapping, and none of them moves its corner when it grows', () => {
  const size = { width: 90, height: 70 }, reach = 24, bend = 16, cells = new Map();
  for (const part of edgeParts(size)) for (let y = part.y; y < part.y + part.height; y += 1) for (let x = part.x; x < part.x + part.width; x += 1) cells.set(`${x},${y}`, (cells.get(`${x},${y}`) ?? 0) + 1);
  for (let y = -reach; y < size.height + reach; y += 1) for (let x = -reach; x < size.width + reach; x += 1) {
    const middle = x >= bend && y >= bend && x < size.width - bend && y < size.height - bend;
    assert.equal(cells.get(`${x},${y}`) ?? 0, middle ? 0 : 1, `${x},${y}`);
  }
  const [small, large] = [size, { width: 400, height: 300 }].map((window) => edgeParts(window).map((part) => paintPart(part, window, 1, [1, 2, 3])));
  small.forEach((picture, index) => {
    const same = large[index];
    for (let row = 0; row < picture.height; row += 1) {
      const line = (from) => from.data.subarray(row * from.width * 4, (row * from.width + picture.width) * 4);
      assert.deepEqual(line(picture), line(same), `part ${index}, row ${row}`);
    }
  });
});

test('the picture has a full line, nothing inside it and a shadow that ends', () => {
  const window = { width: 200, height: 200 }, [top] = edgeParts(window);
  for (const scale of scales) {
    const { data, width, height } = paintPart(top, window, scale, [10, 20, 30]);
    assert.equal(data.length, width * height * 4);
    const pixel = (x, y) => [...data.subarray((Math.floor(y * scale) * width + Math.floor(x * scale)) * 4, (Math.floor(y * scale) * width + Math.floor(x * scale)) * 4 + 4)];
    assert.deepEqual(pixel(100, 24), [30, 20, 10, 255], `line at ${scale}`);
    assert.deepEqual(pixel(100, 30), [0, 0, 0, 0], `page at ${scale}`);
    assert.ok(pixel(100, 22)[3] > 25 && pixel(100, 22)[0] === 0, `shadow at ${scale}`);
    assert.equal(pixel(100, 0)[3], 0, `the end of the shadow at ${scale}`);
  }
});

test('an edge follows the pointer and stops at the smallest size, the other edge stays', () => {
  const box = { x: 100, y: 50, width: 900, height: 700 }, least = [760, 560];
  assert.deepEqual(stretch(box, 'right', 40, 99, least), { x: 100, y: 50, width: 940, height: 700 });
  assert.deepEqual(stretch(box, 'left', 40, 99, least), { x: 140, y: 50, width: 860, height: 700 });
  assert.deepEqual(stretch(box, 'left', 500, 0, least), { x: 240, y: 50, width: 760, height: 700 });
  assert.deepEqual(stretch(box, 'bottom left', -10, -300, least), { x: 90, y: 50, width: 910, height: 560 });
  assert.deepEqual(stretch(box, 'bottom right', 10, 20, least), { x: 100, y: 50, width: 910, height: 720 });
});
