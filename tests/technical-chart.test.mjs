// Run with `pnpm test`. Fictional prices only.
import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, test } from 'node:test';
import {
  aggregateCandles, candlePaths, candleWidth, chartBounds, histogramPaths, technicalBandPolygon, technicalIndex, technicalPoints, technicalX, technicalY, volumeBar, volumePaths,
} from '@/lib/technical-chart';
import { keepTechnicalPeriod, knownTechnical, loadTechnical, technicalIsFresh, technicalPeriod, warmTechnical } from '@/lib/technical-data';

const near = (actual, expected, digits = 3) => assert.ok(Math.abs(actual - expected) < 10 ** -digits, `${actual} ≠ ${expected}`);
const candle = (open, high, low, close, volume = null) => ({ date: '2026-01-02', timestamp: 0, open, high, low, close, volume });
const number = '(-?[\\d.]+)';
/** The rectangles of a path. */
const boxes = (path) => [...path.matchAll(new RegExp(`M${number} ${number}h${number}v${number}h${number}z`, 'g'))].map(([, x, y, width, height]) => ({ x: +x, y: +y, width: +width, height: +height }));
const wicks = (path) => [...path.matchAll(new RegExp(`M${number} ${number}V${number}`, 'g'))].map(([, x, top, bottom]) => ({ x: +x, top: +top, bottom: +bottom }));
const dashes = (path) => [...path.matchAll(new RegExp(`M${number} ${number}h${number}`, 'g'))].map(([, x, y, width]) => ({ x: +x, y: +y, width: +width }));

describe('the scale of a chart', () => {
  test('leaves a tenth free above and below, and ignores what is missing', () => {
    assert.deepEqual(chartBounds([100, null, 200, Number.NaN]), { min: 90, max: 210 });
  });
  test('reaches zero when asked to', () => {
    assert.deepEqual(chartBounds([10, 20], true, 0), { min: 0, max: 20 });
    assert.deepEqual(chartBounds([-10, -20], true, 0), { min: -20, max: 0 });
  });
  test('has room around a single value, and is never empty', () => {
    assert.deepEqual(chartBounds([50, 50]), { min: 49.5, max: 50.5 });
    assert.deepEqual(chartBounds([0]), { min: -1, max: 1 });
    assert.deepEqual(chartBounds([null, null]), { min: 0, max: 1 });
  });
  test('the highest value stands 7 from the top and the lowest 7 from the bottom', () => {
    assert.equal(technicalY(20, 10, 20), 7);
    assert.equal(technicalY(10, 10, 20), 93);
  });
  test('a point stands in the middle of its share of the width, and the pointer finds it anywhere in there', () => {
    assert.deepEqual([technicalX(0, 5), technicalX(4, 5), technicalX(0, 1)], [10, 90, 50]);
    assert.deepEqual([0, .19, .21, .5, .99, 1, -.1, 1.1].map((ratio) => technicalIndex(ratio, 5)), [0, 0, 1, 2, 4, 4, 0, 4]);
    for (let index = 0; index < 126; index++) assert.equal(technicalIndex(technicalX(index, 126) / 100, 126), index);
  });
});

describe('lines', () => {
  test('a gap is left out and the others keep their place', () => {
    assert.equal(technicalPoints([20, null, 10], 10, 20), '16.667,7 83.333,93');
  });
  test('the band runs along the upper line and back along the lower one', () => {
    assert.equal(technicalBandPolygon([20, 20, 20], [10, null, 10], 10, 20), '16.667,7 83.333,7 83.333,93 16.667,93');
    assert.equal(technicalBandPolygon([20, null], [10, 10], 10, 20), '', 'one point is no band');
  });
});

describe('candles', () => {
  test('up to 180 points are drawn as they are', () => {
    const points = Array.from({ length: 180 }, () => candle(1, 2, 0, 1));
    assert.equal(aggregateCandles(points), points);
  });
  test('more are put together: first open, last close, the extremes and all of the volume', () => {
    const points = Array.from({ length: 400 }, (_, index) => candle(index, index + 5, index - 5, index + 1, index % 2 ? 10 : null));
    const candles = aggregateCandles(points);
    assert.equal(candles.length, 134);
    assert.deepEqual([candles[0].open, candles[0].high, candles[0].low, candles[0].close, candles[0].volume], [0, 7, -5, 3, 10]);
    assert.deepEqual([candles.at(-1).open, candles.at(-1).close], [399, 400]);
    assert.equal(aggregateCandles(points.map((point) => ({ ...point, volume: null })))[0].volume, null);
  });
  test('one path per colour holds every candle: a wick from high to low, a body from open to close', () => {
    const candles = [candle(10, 20, 10, 15), candle(18, 20, 10, 12), candle(12, 20, 10, 20)];
    const { rising, falling } = candlePaths(candles, 10, 20);
    assert.deepEqual([wicks(rising.wicks).length, wicks(falling.wicks).length, boxes(rising.bodies).length, boxes(falling.bodies).length], [2, 1, 2, 1]);
    assert.deepEqual(wicks(falling.wicks)[0], { x: 50, top: 7, bottom: 93 });
    const [body] = boxes(falling.bodies);
    near(body.y, technicalY(18, 10, 20));
    near(body.y + body.height, technicalY(12, 10, 20));
    near(body.x + body.width / 2, 50);
    near(body.width, candleWidth(3));
  });
  test('the first and the last are whole, however many there are', () => {
    for (const count of [1, 2, 22, 126, 180]) {
      const candles = Array.from({ length: count }, () => candle(10, 20, 10, 20, 5));
      for (const list of [boxes(candlePaths(candles, 10, 20).rising.bodies), boxes(volumePaths(candles, 5).rising)]) {
        assert.equal(list.length, count);
        assert.ok(list[0].x >= 0 && list.at(-1).x + list.at(-1).width <= 100, `${count} candles`);
      }
    }
  });
  test('one that closes where it opened is a dash', () => {
    const { rising, falling } = candlePaths([candle(15, 20, 10, 15), candle(10, 20, 10, 20)], 10, 20);
    assert.equal(boxes(rising.bodies).length, 1);
    assert.deepEqual(dashes(rising.dashes).map((dash) => dash.y), [50]);
    assert.equal(falling.wicks + falling.bodies + falling.dashes, '');
  });
});

describe('bars', () => {
  const candles = [candle(1, 2, 0, 2, 50), candle(2, 2, 0, 1, 100), candle(1, 2, 0, 2, null), candle(1, 2, 0, 2, 0), candle(1, 2, 0, 2, 0.1)];
  test('volume stands on the bottom edge, the largest nearly fills the height, a tiny one can still be seen', () => {
    const { rising, falling } = volumePaths(candles, 100);
    assert.deepEqual(boxes(falling).map(({ y, height }) => [y, height]), [[4, 96]]);
    assert.deepEqual(boxes(rising).map(({ y, height }) => [y, height]), [[52, 48], [98.5, 1.5]]);
    for (const { y, height } of boxes(rising + falling)) near(y + height, 100);
  });
  test('the bar under the pointer is the same bar', () => {
    const { rising } = volumePaths(candles, 100);
    assert.ok(rising.startsWith(volumeBar(candles, 0, 100)));
    assert.equal(volumeBar(candles, 2, 100), '', 'no volume, no bar');
    assert.equal(volumeBar(candles, 9, 100), '');
  });
  test('MACD bars start from the zero line', () => {
    const { up, down } = histogramPaths([1, -1, null, 0.5], -2, 2);
    const zero = technicalY(0, -2, 2);
    assert.equal(boxes(up).length, 2);
    for (const { y, height } of boxes(up)) near(y + height, zero);
    assert.equal(boxes(down).length, 1);
    near(boxes(down)[0].y, zero);
  });
});

describe('prices of a stock, kept for the visit', () => {
  const real = globalThis.fetch;
  let calls = [];
  const answer = (body, ok = true) => { globalThis.fetch = async (url) => { calls.push(String(url)); return { ok, json: async () => body }; }; };
  beforeEach(() => { calls = []; });
  afterEach(() => { globalThis.fetch = real; });
  const ask = (symbol, range = '6mo', from = '', to = '') => ({ symbol, range, from, to });

  test('two who ask at the same time share one request, and the answer is there at once afterwards', async () => {
    answer({ symbol: 'AAA', points: [] });
    assert.equal(knownTechnical(ask('AAA')), null);
    assert.equal(technicalIsFresh(ask('AAA')), false);
    const [first, second] = await Promise.all([loadTechnical(ask('AAA')), loadTechnical(ask('AAA'))]);
    assert.equal(first, second);
    assert.deepEqual(calls, ['/api/technical?symbol=AAA&range=6mo']);
    assert.equal(knownTechnical(ask('AAA')), first);
    assert.equal(technicalIsFresh(ask('AAA')), true);
    assert.equal(technicalIsFresh(ask('AAA'), Date.now() + 121_000), false, 'asked for again after two minutes');
    assert.equal(knownTechnical(ask('AAA', '1y')), null, 'another period is another answer');
  });
  test('a custom range is known by its dates', async () => {
    answer({ symbol: 'BBB', points: [] });
    await loadTechnical(ask('BBB', 'custom', '2026-01-01', '2026-02-01'));
    assert.deepEqual(calls, ['/api/technical?symbol=BBB&range=custom&from=2026-01-01&to=2026-02-01']);
    assert.ok(knownTechnical(ask('BBB', 'custom', '2026-01-01', '2026-02-01')));
    assert.equal(knownTechnical(ask('BBB', 'custom', '2026-01-01', '2026-03-01')), null);
  });
  test('a failure is told to who asked and not kept', async () => {
    answer({ error: '查無此代號' }, false);
    await assert.rejects(loadTechnical(ask('CCC')), /查無此代號/);
    assert.equal(knownTechnical(ask('CCC')), null);
    answer({ symbol: 'CCC', points: [] });
    await loadTechnical(ask('CCC'));
    assert.ok(knownTechnical(ask('CCC')));
  });
  test('only the 80 looked at last are kept', async () => {
    answer({ points: [] });
    for (let index = 0; index < 81; index += 1) await loadTechnical(ask(`S${index}`));
    assert.equal(knownTechnical(ask('S0')), null);
    assert.ok(knownTechnical(ask('S1')));
    assert.ok(knownTechnical(ask('S80')));
  });
  test('fetching ahead uses the period chosen last, and asks for nothing that is still fresh', async () => {
    assert.equal(technicalPeriod().range, '6mo');
    keepTechnicalPeriod({ range: '1mo', from: '', to: '' });
    answer({ points: [] });
    warmTechnical('DDD');
    await new Promise((resolve) => { setTimeout(resolve, 5); });
    warmTechnical('DDD');
    assert.deepEqual(calls, ['/api/technical?symbol=DDD&range=1mo']);
  });
});
