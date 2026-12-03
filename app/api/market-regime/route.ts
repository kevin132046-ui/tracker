import { NextResponse } from 'next/server';
import type { FuturesCurve, IndexQuote, IndexSymbol, MarketRegimePayload } from '@/lib/market-regime';
import { closesReading, easternDate, indexSymbols, isIntraday, mergeRatioHistory, parseFredCsv, parseSettlementCsv, parseYahooIndexChart, weekdaysBack } from '@/lib/market-regime';

export const dynamic = 'force-dynamic';

/*
 * 市場定調: Cboe's indices VIX9D … VIX1Y from Yahoo Finance's daily charts (the latest reading, and a
 * year of daily VIX and VIX3M closes for the ratio's history), and Cboe's VX futures daily settlements
 * (the latest day and the one before). Cboe's own quote and history files (cdn-api.cboe.com) were
 * found closed to other sites on 2026-12-03, so they aren't used. When Yahoo can't be read for VIX or
 * VIX3M, FRED's copy of Cboe's daily closes (VIXCLS, VXVCLS) stands in for them: closes only, usually
 * a day behind, flagged as `fallback: 'fred'`. Cached in memory per isolate like the benchmarks route;
 * a failed source leaves its part empty and is listed in errors.
 */
const yahooHosts = ['query1.finance.yahoo.com', 'query2.finance.yahoo.com'];
const historySymbols: ReadonlySet<IndexSymbol> = new Set(['VIX', 'VIX3M']);
const settlementUrl = (date: string) => `https://www.cboe.com/us/futures/market_statistics/settlement/csv?dt=${date}`;
/** FRED's graph CSV, each series starting about 13 months back (`cosd` takes one date per series). */
const fredUrl = (start: string) => `https://fred.stlouisfed.org/graph/fredgraph.csv?id=VIXCLS,VXVCLS&cosd=${start},${start}`;
const requestHeaders = { 'User-Agent': 'Mozilla/5.0 OptionFlow/1.0' };
const timeoutMs = 6_000;
const quoteFreshMs = 60_000;
const fredFreshMs = 60 * 60_000;
const settledFreshMs = 12 * 60 * 60_000;
const pendingFreshMs = 15 * 60_000;

type Entry = { value: unknown; fetchedAt: number; freshMs: number };
const cache = new Map<string, Entry>();
const inflight = new Map<string, Promise<unknown>>();

/** One cached request: fresh values are reused, concurrent callers share a fetch, a failure falls back to the last value. */
function cached<T>(key: string, load: () => Promise<T>, freshFor: (value: T) => number, force = false): Promise<T> {
  const hit = cache.get(key);
  if (!force && hit && Date.now() - hit.fetchedAt < hit.freshMs) return Promise.resolve(hit.value as T);
  const pending = inflight.get(key);
  if (pending) return pending as Promise<T>;
  const request = load().then((value) => {
    cache.set(key, { value, fetchedAt: Date.now(), freshMs: freshFor(value) });
    return value;
  }, (error: unknown) => {
    if (hit) return hit.value as T;
    throw error instanceof Error ? error : new Error(`${key} is unavailable.`);
  }).finally(() => inflight.delete(key));
  inflight.set(key, request);
  return request;
}

async function fetchText(url: string, accept: string) {
  const response = await fetch(url, { headers: { ...requestHeaders, Accept: accept }, cache: 'no-store', signal: AbortSignal.timeout(timeoutMs) });
  if (!response.ok) throw new Error(`${url} returned ${response.status}.`);
  return response.text();
}

/** One index's daily chart: a year of closes for VIX and VIX3M (the ratio's history), a few days for the others. */
async function fetchChart(symbol: IndexSymbol) {
  const range = historySymbols.has(symbol) ? '1y' : '5d';
  let failure: unknown = null;
  for (const host of yahooHosts) {
    try {
      const parsed = parseYahooIndexChart(symbol, JSON.parse(await fetchText(`https://${host}/v8/finance/chart/%5E${symbol}?interval=1d&range=${range}`, 'application/json')));
      if (parsed.quote) return parsed;
      failure = new Error(`${symbol} chart has no price.`);
    } catch (error) {
      failure = error;
    }
  }
  throw failure instanceof Error ? failure : new Error(`${symbol} chart is unavailable.`);
}

const chart = (symbol: IndexSymbol, force: boolean) => cached(`chart:${symbol}`, () => fetchChart(symbol), () => quoteFreshMs, force);

/** VIX and VIX3M daily closes from FRED, only fetched when Yahoo fails. */
const fredCloses = (today: string) => cached('fred', async () => {
  const start = new Date(`${today}T12:00:00Z`);
  start.setUTCDate(start.getUTCDate() - 400);
  const series = parseFredCsv(await fetchText(fredUrl(start.toISOString().slice(0, 10)), 'text/csv'));
  if (!series.VIX.length || !series.VIX3M.length) throw new Error('FRED has no VIX or VIX3M closes.');
  return series;
}, () => fredFreshMs);

/** One day's VX settlements; a day without them (not published yet, weekend, holiday) is rechecked later. */
const settlement = (date: string) => cached(`vx:${date}`, async () => parseSettlementCsv(await fetchText(settlementUrl(date), 'text/csv')), (points) => points.length ? settledFreshMs : pendingFreshMs);

/** The two latest days with VX settlements, newest first, looking back through up to eight weekdays. */
async function futuresCurves(today: string): Promise<FuturesCurve[]> {
  const days = weekdaysBack(today, 8);
  const curves: FuturesCurve[] = [];
  for (const batch of [days.slice(0, 4), days.slice(4)]) {
    const settled = await Promise.allSettled(batch.map(settlement));
    settled.forEach((result, index) => {
      if (result.status === 'fulfilled' && result.value.length) curves.push({ date: batch[index], points: result.value });
    });
    if (curves.length >= 2) break;
  }
  return curves.slice(0, 2);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const force = url.searchParams.has('refresh');
  const today = easternDate(new Date());
  const [chartResults, curves] = await Promise.all([
    Promise.allSettled(indexSymbols.map((symbol) => chart(symbol, force))),
    futuresCurves(today).catch(() => null),
  ]);
  const charts = new Map(indexSymbols.flatMap((symbol, index) => {
    const result = chartResults[index];
    return result.status === 'fulfilled' ? [[symbol, result.value] as const] : [];
  }));
  // Yahoo couldn't give VIX or VIX3M with its closes: FRED's closes take their place. `?source=fred`
  // takes that path on purpose, to check by hand that the stand-in still reads.
  const forceFred = url.searchParams.get('source') === 'fred';
  const short = (['VIX', 'VIX3M'] as const).filter((symbol) => forceFred || !charts.get(symbol)?.closes.length);
  const fred = short.length ? await fredCloses(today).catch(() => null) : null;
  if (fred) for (const symbol of short) charts.set(symbol, closesReading(symbol, fred[symbol]));
  const quotes: IndexQuote[] = indexSymbols.flatMap((symbol) => charts.get(symbol)?.quote ?? []);
  const vixHistory = charts.get('VIX')?.closes ?? [];
  const vix3mHistory = charts.get('VIX3M')?.closes ?? [];
  const errors = [
    ...indexSymbols.filter((symbol) => !charts.has(symbol)),
    ...(vixHistory.length && vix3mHistory.length ? [] : ['history']),
    ...(curves?.length ? [] : ['futures']),
  ];
  const vix = quotes.find((item) => item.symbol === 'VIX');
  const vix3m = quotes.find((item) => item.symbol === 'VIX3M');
  const latestDate = vix?.time?.slice(0, 10);
  const latest = vix && vix3m && latestDate && latestDate === vix3m.time?.slice(0, 10) ? { date: latestDate, vix: vix.price, vix3m: vix3m.price } : null;
  const ratioHistory = mergeRatioHistory(vixHistory, vix3mHistory, latest);
  const asOf = ratioHistory.at(-1)?.date ?? null;
  if (errors.length) console.warn(`Market regime data unavailable: ${errors.join(', ')}`);
  const payload: MarketRegimePayload = {
    asOf,
    intraday: Boolean(latest && latest.date === asOf && isIntraday(vix?.time ?? null)),
    quotes,
    ratioHistory,
    futures: curves?.[0] ?? null,
    futuresPrev: curves?.[1] ?? null,
    updatedAt: new Date().toISOString(),
    errors,
    fallback: fred ? 'fred' : null,
  };
  return NextResponse.json(payload, { headers: { 'Cache-Control': 'public, max-age=60, stale-while-revalidate=600' } });
}
