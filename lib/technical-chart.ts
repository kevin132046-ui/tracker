/**
 * The drawings of a stock's technical page: 100 × 100 units, stretched to the size of the chart, with 7 left
 * free above and below. Candles, volume and MACD bars come as a few paths, one per colour: a chart of half a
 * year used to be some 600 shapes, which made opening a stock slow, and every move of the pointer over it too.
 */
export type TechnicalPoint = {
  date: string;
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  /** Shares traded in the period (null when the source has none). */
  volume?: number | null;
  rsi: number | null;
  macd: number | null;
  signal: number | null;
  histogram: number | null;
  ma20: number | null;
  ma50: number | null;
  ma200: number | null;
  bollUpper: number | null;
  bollMiddle: number | null;
  bollLower: number | null;
};
type Value = number | null;
const short = (value: number) => String(Math.round(value * 1000) / 1000);

export function chartBounds(values: ReadonlyArray<Value>, includeZero = false, paddingRatio = .1) {
  const valid = values.filter((value): value is number => typeof value === 'number' && Number.isFinite(value));
  if (!valid.length) return { min: 0, max: 1 };
  let min = Math.min(...valid, ...(includeZero ? [0] : []));
  let max = Math.max(...valid, ...(includeZero ? [0] : []));
  if (min === max) {
    const singleValuePadding = Math.abs(max) * .01 || 1;
    return { min: min - singleValuePadding, max: max + singleValuePadding };
  }
  const padding = (max - min || Math.abs(max) * .04 || 1) * paddingRatio;
  min -= padding;
  max += padding;
  return { min, max };
}

/** Where point `index` of `count` stands across the chart: in the middle of its share of the width, so the first and the last candle are whole. */
export const technicalX = (index: number, count: number) => (index + .5) / count * 100;
/** The point under a pointer that is `ratio` (0 to 1) of the way across. */
export const technicalIndex = (ratio: number, count: number) => Math.max(0, Math.min(count - 1, Math.floor(ratio * count)));
export const technicalY = (value: number, min: number, max: number) => 7 + ((max - value) / (max - min || 1)) * 86;

/** `points` of a polyline; gaps in the values are left out. */
export function technicalPoints(values: ReadonlyArray<Value>, min: number, max: number) {
  return values.flatMap((value, index) => typeof value === 'number' && Number.isFinite(value)
    ? [`${short(technicalX(index, values.length))},${short(technicalY(value, min, max))}`]
    : []).join(' ');
}

/** The band between two lines as one polygon. */
export function technicalBandPolygon(upper: ReadonlyArray<Value>, lower: ReadonlyArray<Value>, min: number, max: number) {
  const valid = upper.flatMap((value, index) => {
    const low = lower[index];
    return typeof value === 'number' && Number.isFinite(value) && typeof low === 'number' && Number.isFinite(low) ? [{ index, upper: value, lower: low }] : [];
  });
  if (valid.length < 2) return '';
  const at = (index: number, value: number) => `${short(technicalX(index, upper.length))},${short(technicalY(value, min, max))}`;
  return [
    ...valid.map((point) => at(point.index, point.upper)),
    ...valid.toReversed().map((point) => at(point.index, point.lower)),
  ].join(' ');
}

/** At most `maximum` candles: neighbours are put together when there are more points. */
export function aggregateCandles(points: TechnicalPoint[], maximum = 180) {
  if (points.length <= maximum) return points;
  const bucketSize = Math.ceil(points.length / maximum);
  const result: TechnicalPoint[] = [];
  for (let index = 0; index < points.length; index += bucketSize) {
    const bucket = points.slice(index, index + bucketSize);
    const first = bucket[0];
    const last = bucket.at(-1)!;
    result.push({
      ...last,
      open: first.open,
      high: Math.max(...bucket.map((point) => point.high)),
      low: Math.min(...bucket.map((point) => point.low)),
      close: last.close,
      volume: bucket.some((point) => typeof point.volume === 'number') ? bucket.reduce((sum, point) => sum + (point.volume ?? 0), 0) : null,
    });
  }
  return result;
}

const box = (x: number, y: number, width: number, height: number) => `M${short(x)} ${short(y)}h${short(width)}v${short(height)}h${short(-width)}z`;
export const candleWidth = (count: number) => Math.max(.28, Math.min(1.35, 62 / count));

export type CandlePaths = { wicks: string; bodies: string; /** Closed where it opened: a dash instead of a body. */ dashes: string };
export function candlePaths(candles: ReadonlyArray<Pick<TechnicalPoint, 'open' | 'high' | 'low' | 'close'>>, min: number, max: number) {
  const rising: CandlePaths = { wicks: '', bodies: '', dashes: '' };
  const falling: CandlePaths = { wicks: '', bodies: '', dashes: '' };
  const width = candleWidth(candles.length);
  candles.forEach((candle, index) => {
    const paths = candle.close >= candle.open ? rising : falling;
    const x = technicalX(index, candles.length);
    const [open, close] = [technicalY(candle.open, min, max), technicalY(candle.close, min, max)];
    paths.wicks += `M${short(x)} ${short(technicalY(candle.high, min, max))}V${short(technicalY(candle.low, min, max))}`;
    if (Math.abs(open - close) < .35) paths.dashes += `M${short(x - width / 2)} ${short(close)}h${short(width)}`;
    else paths.bodies += box(x - width / 2, Math.min(open, close), width, Math.abs(open - close));
  });
  return { rising, falling };
}

/** The volume bar of candle `index`, standing on the bottom edge; '' where the source has no volume. */
export function volumeBar(candles: ReadonlyArray<Pick<TechnicalPoint, 'volume'>>, index: number, largest: number) {
  const volume = candles[index]?.volume;
  if (typeof volume !== 'number' || volume <= 0 || largest <= 0) return '';
  const width = candleWidth(candles.length);
  const height = Math.max(1.5, volume / largest * 96);
  return box(technicalX(index, candles.length) - width / 2, 100 - height, width, height);
}
export function volumePaths(candles: ReadonlyArray<Pick<TechnicalPoint, 'open' | 'close' | 'volume'>>, largest: number) {
  const paths = { rising: '', falling: '' };
  candles.forEach((candle, index) => { paths[candle.close >= candle.open ? 'rising' : 'falling'] += volumeBar(candles, index, largest); });
  return paths;
}

/** Bars up and down from the zero line (MACD). */
export function histogramPaths(values: ReadonlyArray<Value>, min: number, max: number) {
  const paths = { up: '', down: '' };
  const zero = technicalY(0, min, max);
  values.forEach((value, index) => {
    if (value === null) return;
    const y = technicalY(value, min, max);
    paths[value >= 0 ? 'up' : 'down'] += box(technicalX(index, values.length) - Math.max(.2, 38 / values.length), Math.min(y, zero), Math.max(.4, 76 / values.length), Math.max(.45, Math.abs(zero - y)));
  });
  return paths;
}
