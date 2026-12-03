/**
 * 市場定調: the VIX term structure read with five rules for setting risk and position size (never a
 * buy or sell trigger on its own). The ratio is VIX ÷ VIX3M.
 *
 * ① 平靜: VIX < 16 and ratio < 0.90.
 * ② 正常偏緊張: VIX 16–22 and ratio 0.90–1.00; also every other ratio-below-1 mix that isn't ①
 *    (flagged 偏高 when VIX is above 22).
 * ③ 近端恐慌開始: the ratio just crossed 1.0 (above 1.0 today, at or below 1.0 on one of the five
 *    trading days before) and VIX broke 25 quickly (25 or more today, below 20 five trading days ago).
 * ④ 持續倒掛: the ratio above 1.0 for 15 trading days in a row (about three weeks).
 * ⑤ 恐慌消退: the ratio back below 1.0 after reaching 1.10 within the last 30 trading days.
 * 0 倒掛觀察: the ratio at or above 1.0 without ③ or ④.
 *
 * Everything here is pure: the route fetches the index charts (Cboe's indices through Yahoo Finance)
 * and Cboe's VX settlement files, and these turn them into numbers.
 */

export type IndexSymbol = 'VIX9D' | 'VIX' | 'VIX3M' | 'VIX6M' | 'VIX1Y';
export const indexSymbols: readonly IndexSymbol[] = ['VIX9D', 'VIX', 'VIX3M', 'VIX6M', 'VIX1Y'];

export type DailyClose = { date: string; close: number };
export type IndexQuote = { symbol: IndexSymbol; price: number; prevClose: number | null; time: string | null };
export type RatioPoint = { date: string; vix: number; vix3m: number; ratio: number };
export type FuturesPoint = { symbol: string; expiry: string; price: number };
export type FuturesCurve = { date: string; points: FuturesPoint[] };

/** What /api/market-regime returns. */
export type MarketRegimePayload = {
  /** Date of the latest reading (US Eastern), and whether it is an intraday (delayed) value. */
  asOf: string | null;
  intraday: boolean;
  quotes: IndexQuote[];
  /** About a year of daily VIX and VIX3M closes, the latest reading last. */
  ratioHistory: RatioPoint[];
  futures: FuturesCurve | null;
  futuresPrev: FuturesCurve | null;
  updatedAt: string;
  errors: string[];
  /** 'fred': Yahoo couldn't be read for VIX or VIX3M, so FRED's daily closes stand in (closes only, a day behind). */
  fallback?: 'fred' | null;
};

export type RegimeId = 0 | 1 | 2 | 3 | 4 | 5;

export type RegimeReading = {
  id: RegimeId;
  vix: number;
  ratio: number;
  /** Trading days in a row, ending at the latest reading, with the ratio above 1.0. */
  streak: number;
  /** Highest ratio over the last 30 trading days, the latest included. */
  max30: number;
  /** VIX five trading days before the latest reading, when the history reaches that far. */
  vix5ago: number | null;
  /** The ratio was at or below 1.0 on one of the five trading days before the latest. */
  crossed: boolean;
  /** ② with VIX above 22. */
  elevated: boolean;
  /** Fewer than 30 trading days of history: ④ and ⑤ can't be judged fully. */
  shortHistory: boolean;
  conditions: {
    vixCalm: boolean; ratioCalm: boolean;
    vixNormal: boolean; ratioNormal: boolean;
    crossed: boolean; vixSpike: boolean;
    longInversion: boolean;
    hadPanic: boolean; backBelow: boolean;
  };
};

const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const round = (value: number, digits = 4) => Number(value.toFixed(digits));

type YahooIndexChart = {
  chart?: { result?: Array<{
    meta?: { regularMarketPrice?: unknown; regularMarketTime?: unknown };
    timestamp?: unknown;
    indicators?: { quote?: Array<{ close?: unknown }> };
  }> };
};

/** Where the regular session starts and the VIX calculation's official close (New York time). */
const sessionOpen = '09:30';
const sessionClose = '16:15';

/**
 * One of Yahoo Finance's daily charts for a Cboe index (`/v8/finance/chart/^VIX?interval=1d`): the
 * latest reading and the daily closes, dated in New York. Yahoo lists ^VIX on Chicago time with its
 * day starting in the overnight (GTH) session, so the readings are pinned to official values:
 * - before the 09:30 open the reading stays on the last official close (today's GTH bar is left out);
 * - after the 16:15 close it is the day's official close (the day's bar), not a later GTH value.
 * The previous close is the last daily close before the reading's day.
 */
export function parseYahooIndexChart(symbol: IndexSymbol, payload: unknown): { quote: IndexQuote | null; closes: DailyClose[] } {
  const result = (payload as YahooIndexChart | null)?.chart?.result?.[0];
  const stamps = Array.isArray(result?.timestamp) ? result.timestamp as unknown[] : [];
  const values = result?.indicators?.quote?.[0]?.close;
  const list = Array.isArray(values) ? values as unknown[] : [];
  const byDate = new Map<string, number>();
  stamps.forEach((stamp, index) => {
    const close = list[index];
    if (finite(stamp) && finite(close) && close > 0) byDate.set(easternDateTime(stamp).slice(0, 10), round(close, 2));
  });
  let closes = [...byDate].map(([date, close]) => ({ date, close })).sort((a, b) => a.date.localeCompare(b.date));
  const price = result?.meta?.regularMarketPrice;
  const at = result?.meta?.regularMarketTime;
  if (!finite(price) || price <= 0) return { quote: null, closes };
  const time = finite(at) && at > 0 ? easternDateTime(at) : null;
  if (!time) return { quote: { symbol, price: round(price, 2), prevClose: closes.at(-2)?.close ?? null, time: null }, closes };
  const day = time.slice(0, 10);
  const clock = time.slice(11, 16);
  const before = closes.filter((row) => row.date < day);
  if (clock < sessionOpen && before.length) {
    closes = before;
    const last = before.at(-1)!;
    return { quote: { symbol, price: last.close, prevClose: before.at(-2)?.close ?? null, time: `${last.date}T${sessionClose}:00` }, closes };
  }
  const sameDay = closes.find((row) => row.date === day);
  const official = clock >= sessionClose && sameDay ? sameDay.close : round(price, 2);
  return { quote: { symbol, price: official, prevClose: before.at(-1)?.close ?? null, time }, closes };
}

/**
 * FRED's CSV of Cboe's daily closes (`fredgraph.csv?id=VIXCLS,VXVCLS`): VIXCLS is VIX, VXVCLS is VIX3M.
 * Days without a value (blank or ".") are skipped; FRED lists some days for one series only.
 */
export function parseFredCsv(text: string, limit = 260): { VIX: DailyClose[]; VIX3M: DailyClose[] } {
  const [header = '', ...rows] = text.trim().split(/\r?\n/);
  const columns = header.split(',').map((cell) => cell.trim());
  const at = { VIX: columns.indexOf('VIXCLS'), VIX3M: columns.indexOf('VXVCLS') };
  const series = { VIX: [] as DailyClose[], VIX3M: [] as DailyClose[] };
  for (const row of rows) {
    const cells = row.split(',').map((cell) => cell.trim());
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cells[0] ?? '')) continue;
    for (const symbol of ['VIX', 'VIX3M'] as const) {
      const value = at[symbol] > 0 ? Number(cells[at[symbol]]) : NaN;
      if (cells[at[symbol]] && Number.isFinite(value) && value > 0) series[symbol].push({ date: cells[0], close: round(value, 2) });
    }
  }
  const tail = (list: DailyClose[]) => list.sort((a, b) => a.date.localeCompare(b.date)).slice(-limit);
  return { VIX: tail(series.VIX), VIX3M: tail(series.VIX3M) };
}

/** An index read from FRED's closes alone: the last close is the reading, timed at the 16:15 close (never intraday). */
export function closesReading(symbol: IndexSymbol, closes: readonly DailyClose[]): { quote: IndexQuote | null; closes: DailyClose[] } {
  const last = closes.at(-1);
  return { quote: last ? { symbol, price: last.close, prevClose: closes.at(-2)?.close ?? null, time: `${last.date}T${sessionClose}:00` } : null, closes: [...closes] };
}

const monthlySymbol = /^VX\/[FGHJKMNQUVXZ]\d$/;

/** VX monthly futures from Cboe's daily settlement CSV (weeklies such as VX44/X6 are skipped). */
export function parseSettlementCsv(text: string, limit = 9): FuturesPoint[] {
  const points: FuturesPoint[] = [];
  for (const line of text.split(/\r?\n/)) {
    const [product, symbol, expiry, price] = line.split(',').map((cell) => cell.trim());
    if (product !== 'VX' || !monthlySymbol.test(symbol ?? '') || !/^\d{4}-\d{2}-\d{2}$/.test(expiry ?? '')) continue;
    const value = Number(price);
    if (Number.isFinite(value) && value > 0) points.push({ symbol, expiry, price: value });
  }
  return points.sort((a, b) => a.expiry.localeCompare(b.expiry)).slice(0, limit);
}

/**
 * VIX and VIX3M closes joined by date into ratios, with the latest quotes as the final point when
 * they are newer than the last close (or replace it on the same date).
 */
export function mergeRatioHistory(vix: readonly DailyClose[], vix3m: readonly DailyClose[], latest?: { date: string; vix: number; vix3m: number } | null, limit = 260): RatioPoint[] {
  const longer = new Map(vix3m.map((row) => [row.date, row.close]));
  const points: RatioPoint[] = [];
  for (const row of vix) {
    const other = longer.get(row.date);
    if (other && other > 0) points.push({ date: row.date, vix: row.close, vix3m: other, ratio: round(row.close / other) });
  }
  points.sort((a, b) => a.date.localeCompare(b.date));
  if (latest && latest.vix > 0 && latest.vix3m > 0) {
    const point = { date: latest.date, vix: latest.vix, vix3m: latest.vix3m, ratio: round(latest.vix / latest.vix3m) };
    const last = points.at(-1);
    if (!last || last.date < point.date) points.push(point);
    else if (last.date === point.date) points[points.length - 1] = point;
  }
  return points.slice(-limit);
}

/** The reading for the latest point of a ratio history (oldest first). Null without any point. */
export function classifyRegime(history: readonly RatioPoint[]): RegimeReading | null {
  const today = history.at(-1);
  if (!today) return null;
  const { vix, ratio } = today;
  let streak = 0;
  for (let index = history.length - 1; index >= 0 && history[index].ratio > 1; index -= 1) streak += 1;
  const window30 = history.slice(-30);
  const max30 = Math.max(...window30.map((point) => point.ratio));
  const before = history.slice(-6, -1);
  const vix5ago = history.length >= 6 ? history[history.length - 6].vix : null;
  const crossed = ratio > 1 && before.some((point) => point.ratio <= 1);
  const conditions = {
    vixCalm: vix < 16,
    ratioCalm: ratio < 0.9,
    vixNormal: vix >= 16 && vix <= 22,
    ratioNormal: ratio >= 0.9 && ratio < 1,
    crossed,
    vixSpike: vix >= 25 && vix5ago !== null && vix5ago < 20,
    longInversion: streak >= 15,
    hadPanic: max30 >= 1.1,
    backBelow: ratio < 1,
  };
  let id: RegimeId;
  if (ratio >= 1) id = conditions.longInversion ? 4 : conditions.crossed && conditions.vixSpike ? 3 : 0;
  else if (conditions.hadPanic) id = 5;
  else if (conditions.vixCalm && conditions.ratioCalm) id = 1;
  else id = 2;
  return { id, vix, ratio, streak, max30, vix5ago, crossed, elevated: id === 2 && vix > 22, shortHistory: history.length < 30, conditions };
}

/** Where a ratio sits on the four-zone gauge (0.80 … 1.20, each zone 0.10 wide), from 0 to 1. */
export function gaugePosition(ratio: number) {
  return round(Math.min(1, Math.max(0, (ratio - 0.8) / 0.4)));
}

/** The gauge zone of a ratio: 0 平靜, 1 偏緊, 2 倒掛, 3 恐慌. */
export function ratioZone(ratio: number): 0 | 1 | 2 | 3 {
  return ratio < 0.9 ? 0 : ratio < 1 ? 1 : ratio < 1.1 ? 2 : 3;
}

/** VIX9D ÷ VIX: above 1 means near-term (event) stress. */
export function eventRatio(quotes: readonly IndexQuote[]) {
  const nine = quotes.find((quote) => quote.symbol === 'VIX9D')?.price;
  const vix = quotes.find((quote) => quote.symbol === 'VIX')?.price;
  return nine && vix ? round(nine / vix) : null;
}

/** Second month ÷ front month − 1 of the VX futures curve; below 0 the front is inverted. */
export function frontSpread(curve: FuturesCurve | null) {
  const [first, second] = curve?.points ?? [];
  return first && second ? round(second.price / first.price - 1) : null;
}

/** Calendar date (YYYY-MM-DD) in New York for a moment. */
export function easternDate(now: Date) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

const easternClock = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });

/** New York wall-clock time (YYYY-MM-DDTHH:MM:SS) of a Unix time in seconds. */
export function easternDateTime(seconds: number) {
  const part = Object.fromEntries(easternClock.formatToParts(new Date(seconds * 1000)).map((item) => [item.type, item.value]));
  return `${part.year}-${part.month}-${part.day}T${part.hour}:${part.minute}:${part.second}`;
}

/** The weekday dates from `date` going back, newest first (Cboe publishes no settlements at weekends). */
export function weekdaysBack(date: string, count: number) {
  const days: string[] = [];
  const day = new Date(`${date}T12:00:00Z`);
  while (days.length < count) {
    if (day.getUTCDay() !== 0 && day.getUTCDay() !== 6) days.push(day.toISOString().slice(0, 10));
    day.setUTCDate(day.getUTCDate() - 1);
  }
  return days;
}

/** A quote's time (New York) is intraday until the 16:15 close of the VIX calculation. */
export function isIntraday(time: string | null) {
  return Boolean(time && time.slice(11, 16) < sessionClose);
}
