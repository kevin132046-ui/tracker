import { ensureDatabase, tradeSelect, type TradeRow } from '@/lib/server/database';
import { NextResponse } from 'next/server';
import type { CreditOn, KnownPayDate, PaySource } from '@/lib/dividend-pay-dates';
import { entitledOnExDate, resolvePayDate } from '@/lib/dividend-pay-dates';
import { addDaysToKey, parseDateKey, zonedDate, zonedDateKey } from '@/lib/market-calendar';
import { dividendHistory, dividendRequestBatch, massiveApiKey, massivePayDates, maxMassiveLookups, nasdaqPayDates, tickerOfKey, yahooNextPayDate } from '@/lib/server/dividend-pay-sources';
import { MarketCache } from '@/lib/server/market-cache';
import type { RequestBudget } from '@/lib/server/yahoo-summary';
import { guarded } from '@/lib/server/data-gate';

export const dynamic = 'force-dynamic';

type DividendSettings = {
  enabled: boolean;
  usTaxRate: number;
  jpTaxRate: number;
  // Cash is credited on the pay date by default; 'ex' keeps the earlier ex-dividend behaviour.
  creditOn: CreditOn;
};

type DividendEvent = {
  eventKey: string;
  ticker: string;
  currency: 'USD' | 'JPY';
  date: string;
  amountPerShare: number;
  quantity: number;
  gross: number;
  tax: number;
  calculatedNet: number;
  adjustment: number;
  net: number;
  payDate: string;
  paySource: PaySource;
  /** Whether the cash is in the balance: paid already, or credited on the ex-date by setting. */
  credited: boolean;
};

type DividendAdjustment = { excluded?: boolean; net?: number };
type DividendAdjustments = Record<string, DividendAdjustment>;

const settingsKey = 'dividend_cash_settings_v1';
const adjustmentsKey = 'dividend_cash_adjustments_v1';
const existingUsdCashRemovalKey = 'dividend_cash_remove_existing_usd_v1';
// Pay dates typed in by hand, by event key. Kept apart from the adjustments so resetting them leaves these alone.
const payDatesKey = 'dividend_pay_dates_v1';
// Pay-date lookups only matter while a dividend may still be unpaid.
const payLookupDays = 120;
const defaultSettings: DividendSettings = { enabled: true, usTaxRate: 30, jpTaxRate: 15.315, creditOn: 'pay' };
const responseHeaders = { 'Cache-Control': 'private, max-age=300', 'X-Content-Type-Options': 'nosniff' };

const clampTaxRate = (value: unknown, fallback: number) => {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? Math.min(100, Math.max(0, numeric)) : fallback;
};

async function readSettings() {
  const db = await ensureDatabase();
  const row = await db.prepare('SELECT value FROM app_meta WHERE key = ?').bind(settingsKey).first<{ value: string }>();
  if (!row?.value) return defaultSettings;
  try {
    const stored = JSON.parse(row.value) as Partial<DividendSettings>;
    return {
      enabled: stored.enabled !== false,
      usTaxRate: clampTaxRate(stored.usTaxRate, defaultSettings.usTaxRate),
      jpTaxRate: clampTaxRate(stored.jpTaxRate, defaultSettings.jpTaxRate),
      creditOn: stored.creditOn === 'ex' ? 'ex' : 'pay',
    } satisfies DividendSettings;
  } catch {
    return defaultSettings;
  }
}

async function writeSettings(settings: DividendSettings) {
  const db = await ensureDatabase();
  await db.prepare(`INSERT INTO app_meta (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value`).bind(settingsKey, JSON.stringify(settings)).run();
}

async function readAdjustments() {
  const db = await ensureDatabase();
  const row = await db.prepare('SELECT value FROM app_meta WHERE key = ?').bind(adjustmentsKey).first<{ value: string }>();
  if (!row?.value) return {} satisfies DividendAdjustments;
  try {
    const stored = JSON.parse(row.value) as DividendAdjustments;
    return stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : {};
  } catch {
    return {} satisfies DividendAdjustments;
  }
}

async function writeAdjustments(adjustments: DividendAdjustments) {
  const db = await ensureDatabase();
  await db.prepare(`INSERT INTO app_meta (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value`).bind(adjustmentsKey, JSON.stringify(adjustments)).run();
}

async function readPayDates() {
  const db = await ensureDatabase();
  const row = await db.prepare('SELECT value FROM app_meta WHERE key = ?').bind(payDatesKey).first<{ value: string }>();
  try {
    const stored = row?.value ? JSON.parse(row.value) as Record<string, unknown> : {};
    return Object.fromEntries(Object.entries(stored).filter((entry): entry is [string, string] => typeof entry[1] === 'string' && Boolean(parseDateKey(entry[1]))));
  } catch {
    return {} as Record<string, string>;
  }
}

async function writePayDates(payDates: Record<string, string>) {
  const db = await ensureDatabase();
  await db.prepare(`INSERT INTO app_meta (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value`).bind(payDatesKey, JSON.stringify(payDates)).run();
}

async function removeExistingUsdCashOnce(events: DividendEvent[], adjustments: DividendAdjustments, failedTickers: string[]) {
  const visibleUsdEvents = events.filter((event) => event.currency === 'USD' && event.net > 0);
  const usDataComplete = failedTickers.every((ticker) => ticker.endsWith('.T'));
  if (!visibleUsdEvents.length || !usDataComplete) return adjustments;

  const db = await ensureDatabase();
  const completed = await db.prepare('SELECT value FROM app_meta WHERE key = ?')
    .bind(existingUsdCashRemovalKey)
    .first<{ value: string }>();
  if (completed?.value) return adjustments;

  const nextAdjustments = { ...adjustments };
  visibleUsdEvents.forEach((event) => {
    nextAdjustments[event.eventKey] = { excluded: true };
  });
  const upsert = `INSERT INTO app_meta (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value`;
  await db.batch([
    db.prepare(upsert).bind(adjustmentsKey, JSON.stringify(nextAdjustments)),
    db.prepare(upsert).bind(existingUsdCashRemovalKey, JSON.stringify({
      completedAt: new Date().toISOString(),
      removedEventCount: visibleUsdEvents.length,
    })),
  ]);
  return nextAdjustments;
}

const dividendEventKey = (ticker: string, date: string, amountPerShare: number) => `${ticker}|${date}|${amountPerShare.toFixed(8)}`;
const emptyCash = () => ({ gross: 0, tax: 0, adjustment: 0, net: 0, count: 0 });

/** How long each part of the request took, and how the market cache answered: durations and counts only. */
function serverTiming(marks: Array<[string, number]>, stats: MarketCache['stats']) {
  return [...marks.map(([name, ms]) => `${name};dur=${Math.max(0, Math.round(ms))}`), `cache;desc="hit ${stats.hit}, fetched ${stats.fetched}, failed ${stats.failed}"`].join(', ');
}

async function handleGET(request: Request) {
  try {
    const started = Date.now();
    // Independent reads go out together: each is a round trip to D1.
    const [settings, storedAdjustments] = await Promise.all([readSettings(), readAdjustments()]);
    let adjustments = storedAdjustments;
    if (new URL(request.url).searchParams.get('settings') === '1' || !settings.enabled) {
      return NextResponse.json({ settings, cash: { USD: emptyCash(), JPY: emptyCash() }, pending: { USD: emptyCash(), JPY: emptyCash() }, events: [], adjustmentCount: Object.keys(adjustments).length, failedTickers: [], updatedAt: new Date().toISOString() }, { headers: responseHeaders });
    }

    const db = await ensureDatabase();
    // The trades and what earlier requests (this isolate's or another's) already fetched, together.
    const [result, cache] = await Promise.all([
      db.prepare(`${tradeSelect}
      WHERE (type = 'SDI' OR event = 'STOCK') AND ticker IS NOT NULL
      ORDER BY ticker, open_date, id`).all<TradeRow>(),
      MarketCache.open(db, 'dividend:'),
    ]);
    const readAt = Date.now();
    const stockTrades = result.results.filter((trade) => trade.ticker && trade.quantity > 0);
    const grouped = new Map<string, TradeRow[]>();
    stockTrades.forEach((trade) => {
      const ticker = String(trade.ticker).toUpperCase();
      grouped.set(ticker, [...(grouped.get(ticker) ?? []), trade]);
    });
    const endDate = new Date().toISOString().slice(0, 10);
    const cursor = Number(new URL(request.url).searchParams.get('cursor'));
    const batch = dividendRequestBatch(Number.isSafeInteger(cursor) && cursor > 0 && cursor < grouped.size ? cursor : 0);
    const settled = await Promise.allSettled([...grouped.entries()].map(async ([ticker, lots], index) => {
      const startDate = lots.reduce((earliest, lot) => lot.openDate < earliest ? lot.openDate : earliest, lots[0].openDate);
      return { ticker, lots, dividends: await dividendHistory(ticker, startDate, endDate, cache, () => batch.reserveHistory(index)) };
    }));
    const historyAt = Date.now();
    // A continuation re-reads the whole portfolio from D1. Never publish intermediate
    // cash totals, run the one-time adjustment or spend Massive calls on an unfinished pass.
    if (batch.nextCursor !== null) {
      await cache.save();
      return NextResponse.json({ incomplete: true, nextCursor: batch.nextCursor }, {
        status: 202, headers: { ...responseHeaders, 'Cache-Control': 'private, no-store' },
      });
    }

    // Pay dates for tickers with a dividend recent enough to be unpaid; older ones are paid by now.
    const recentFrom = addDaysToKey(endDate, -payLookupDays);
    const budget: RequestBudget = { remaining: batch.payLookups };
    // Massive (every US listing, over a documented API) is asked first, with its own, smaller budget: its
    // free plan allows five calls a minute. A ticker it doesn't answer this time goes on to Nasdaq (whose
    // stored dates still count) and Yahoo. Without the MASSIVE_API_KEY secret it is skipped.
    const massiveKey = massiveApiKey();
    const massiveBudget: RequestBudget = { remaining: maxMassiveLookups };
    const paySources = new Map<string, { nasdaq: KnownPayDate[]; massive: KnownPayDate[]; yahoo: KnownPayDate[] }>();
    // The tickers are looked up together rather than one after another: a slow source can take its full
    // timeout (5 s) per ticker, which added up to tens of seconds. Each lookup takes from the budget
    // before its request goes out, so the budget still caps the total.
    const [manualPayDates] = await Promise.all([
      readPayDates(),
      ...settled.map(async (item) => {
        if (item.status !== 'fulfilled' || !item.value.dividends.some((dividend) => dividend.date >= recentFrom)) return;
        const { ticker } = item.value;
        const latest = item.value.dividends.at(-1)!.date;
        const covers = (dates: KnownPayDate[]) => dates.some((entry) => Math.abs(Date.parse(entry.exDate) - Date.parse(latest)) <= 3 * 86_400_000);
        const massive = ticker.endsWith('.T') || !massiveKey ? [] : await massivePayDates(ticker, latest, massiveKey, massiveBudget, cache);
        const nasdaq = ticker.endsWith('.T') || covers(massive) ? [] : await nasdaqPayDates(ticker, latest, budget, cache);
        const yahoo = covers(massive) || covers(nasdaq) ? [] : await yahooNextPayDate(ticker, latest, budget, cache);
        paySources.set(ticker, { nasdaq, massive, yahoo });
      }),
    ]);
    const payDatesAt = Date.now();
    // What was fetched goes to D1 for the next isolate; rows for tickers no longer in the trades are dropped.
    await cache.save((key) => grouped.has(tickerOfKey(key)));
    const savedAt = Date.now();

    const calculatedEvents: DividendEvent[] = [];
    const failedTickers: string[] = [];
    settled.forEach((item, index) => {
      if (item.status === 'rejected') {
        failedTickers.push([...grouped.keys()][index]);
        return;
      }
      const { ticker, lots, dividends } = item.value;
      const currency: 'USD' | 'JPY' = ticker.endsWith('.T') ? 'JPY' : 'USD';
      const rate = (currency === 'JPY' ? settings.jpTaxRate : settings.usTaxRate) / 100;
      dividends.forEach((dividend) => {
        const quantity = lots.reduce((sum, lot) => entitledOnExDate(lot.openDate, lot.closeDate, dividend.date) ? sum + Math.max(0, Number(lot.quantity)) : sum, 0);
        if (!(quantity > 0)) return;
        const gross = dividend.amount * quantity;
        const tax = gross * rate;
        const calculatedNet = gross - tax;
        const eventKey = dividendEventKey(ticker, dividend.date, dividend.amount);
        const adjustment = adjustments[eventKey];
        if (adjustment?.excluded) return;
        const adjustedNet = typeof adjustment?.net === 'number' && Number.isFinite(adjustment.net)
          ? Math.min(calculatedNet, Math.max(0, adjustment.net))
          : calculatedNet;
        const sources = paySources.get(ticker);
        const { payDate, paySource } = resolvePayDate(dividend.date, currency, { manual: manualPayDates[eventKey], nasdaq: sources?.nasdaq, massive: sources?.massive, yahoo: sources?.yahoo });
        const today = zonedDateKey(zonedDate(Date.now(), currency === 'JPY' ? 'Asia/Tokyo' : 'America/New_York'));
        const credited = settings.creditOn === 'ex' || payDate <= today;
        calculatedEvents.push({ eventKey, ticker, currency, date: dividend.date, amountPerShare: dividend.amount, quantity, gross, tax, calculatedNet, adjustment: calculatedNet - adjustedNet, net: adjustedNet, payDate, paySource, credited });
      });
    });

    const incomplete = failedTickers.length > 0;
    if (!incomplete) adjustments = await removeExistingUsdCashOnce(calculatedEvents, adjustments, failedTickers);
    const events = calculatedEvents.filter((event) => !adjustments[event.eventKey]?.excluded && event.net > 0);
    const total = (list: DividendEvent[], currency: 'USD' | 'JPY') => list.filter((event) => event.currency === currency).reduce((sum, event) => ({ gross: sum.gross + event.gross, tax: sum.tax + event.tax, adjustment: sum.adjustment + event.adjustment, net: sum.net + event.net, count: sum.count + 1 }), emptyCash());
    const credited = events.filter((event) => event.credited);
    const waiting = events.filter((event) => !event.credited);
    const cash = { USD: total(credited, 'USD'), JPY: total(credited, 'JPY') };
    const pending = { USD: total(waiting, 'USD'), JPY: total(waiting, 'JPY') };
    return NextResponse.json({ settings, cash, pending, events, adjustmentCount: Object.keys(adjustments).length, incomplete, failedTickers, updatedAt: new Date().toISOString(), source: settings.creditOn === 'ex' ? 'Yahoo Finance dividend events; credited on the ex-dividend date' : 'Yahoo Finance dividend events; credited on the pay date (Massive / Nasdaq / Yahoo / manual / estimated)' }, {
      headers: { ...responseHeaders, 'Cache-Control': incomplete ? 'private, no-store' : responseHeaders['Cache-Control'], 'Server-Timing': serverTiming([['db', readAt - started], ['history', historyAt - readAt], ['paydates', payDatesAt - historyAt], ['save', savedAt - payDatesAt], ['total', Date.now() - started]], cache.stats) },
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : '股息現金目前無法計算' }, { status: 502, headers: responseHeaders });
  }
}

async function handlePATCH(request: Request) {
  try {
    const body = await request.json() as Partial<DividendSettings> & { action?: 'adjust' | 'clear' | 'exclude' | 'reset-adjustments' | 'pay-date'; eventKey?: string; net?: number; payDate?: string };
    if (body.action === 'pay-date') {
      const eventKey = String(body.eventKey ?? '').trim();
      if (!eventKey || eventKey.length > 120 || !/^.+\|\d{4}-\d{2}-\d{2}\|\d+(?:\.\d+)?$/.test(eventKey)) throw new Error('股息來源識別碼無效');
      const payDate = String(body.payDate ?? '').trim();
      const exDate = eventKey.split('|')[1];
      if (payDate && (!parseDateKey(payDate) || payDate < exDate)) throw new Error('發放日必須是有效日期，且不早於除息日');
      const payDates = await readPayDates();
      if (payDate) payDates[eventKey] = payDate;
      else delete payDates[eventKey];
      await writePayDates(payDates);
      return NextResponse.json({ adjusted: true }, { headers: { ...responseHeaders, 'Cache-Control': 'no-store' } });
    }
    if (body.action) {
      if (!['adjust', 'clear', 'exclude', 'reset-adjustments'].includes(body.action)) throw new Error('不支援的股息調整動作');
      const adjustments = await readAdjustments();
      if (body.action === 'reset-adjustments') {
        await writeAdjustments({});
        return NextResponse.json({ adjusted: true, adjustmentCount: 0 }, { headers: { ...responseHeaders, 'Cache-Control': 'no-store' } });
      }
      const eventKey = String(body.eventKey ?? '').trim();
      if (!eventKey || eventKey.length > 120 || !/^.+\|\d{4}-\d{2}-\d{2}\|\d+(?:\.\d+)?$/.test(eventKey)) throw new Error('股息來源識別碼無效');
      if (body.action === 'clear') delete adjustments[eventKey];
      else if (body.action === 'exclude') adjustments[eventKey] = { excluded: true };
      else {
        const net = Number(body.net);
        if (!Number.isFinite(net) || net < 0) throw new Error('請輸入有效的股息入帳金額');
        adjustments[eventKey] = { net };
      }
      await writeAdjustments(adjustments);
      return NextResponse.json({ adjusted: true, adjustmentCount: Object.keys(adjustments).length }, { headers: { ...responseHeaders, 'Cache-Control': 'no-store' } });
    }
    const current = await readSettings();
    const settings: DividendSettings = {
      enabled: typeof body.enabled === 'boolean' ? body.enabled : current.enabled,
      usTaxRate: clampTaxRate(body.usTaxRate, current.usTaxRate),
      jpTaxRate: clampTaxRate(body.jpTaxRate, current.jpTaxRate),
      creditOn: body.creditOn === 'ex' || body.creditOn === 'pay' ? body.creditOn : current.creditOn,
    };
    await writeSettings(settings);
    return NextResponse.json({ settings }, { headers: { ...responseHeaders, 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : '股息設定無法保存' }, { status: 400, headers: { ...responseHeaders, 'Cache-Control': 'no-store' } });
  }
}

// Owner data: only behind Cloudflare Access once it is configured (lib/server/data-gate).
export const GET = guarded(handleGET);
export const PATCH = guarded(handlePATCH);
