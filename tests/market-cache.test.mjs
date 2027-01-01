// Run with `pnpm test`. In-memory SQLite stands in for D1; tickers and dates are made up.
import assert from 'node:assert/strict';
import { afterEach, describe, test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { marketCacheTable } from '@/lib/server/database';
import { dividendHistory, dividendRequestBatch, historyKey, massiveKey, massivePayDates, maxMassiveLookups, nasdaqKey, nasdaqPayDates, tickerOfKey, yahooNextPayDate } from '@/lib/server/dividend-pay-sources';
import { MarketCache, skipLookup } from '@/lib/server/market-cache';

/** Just enough of D1 over node:sqlite: prepare, bind, all, run, and a batch that is one transaction. */
function fakeD1() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(marketCacheTable);
  const statement = (sql, args = []) => ({
    execute: () => sqlite.prepare(sql).run(...args),
    bind: (...values) => statement(sql, values),
    run: async () => sqlite.prepare(sql).run(...args),
    all: async () => ({ results: sqlite.prepare(sql).all(...args) }),
  });
  const db = {
    writes: 0,
    prepare: (sql) => statement(sql),
    async batch(list) {
      db.writes += 1;
      sqlite.exec('BEGIN');
      try { list.forEach((item) => item.execute()); sqlite.exec('COMMIT'); } catch (error) { sqlite.exec('ROLLBACK'); throw error; }
      return [];
    },
  };
  const keys = () => sqlite.prepare('SELECT key FROM market_cache ORDER BY key').all().map((row) => row.key);
  return { db, sqlite, keys };
}

/** A copy of the cache module with empty memory: what a new isolate starts with. */
const newIsolate = async (name) => (await import(`../lib/server/market-cache.ts?isolate=${name}`)).MarketCache;

const hour = 60 * 60_000;
const options = { freshMs: 6 * hour, retryMs: 15 * 60_000 };
const counter = (value) => {
  const fetcher = async () => { fetcher.calls += 1; return typeof value === 'function' ? value() : value; };
  fetcher.calls = 0;
  return fetcher;
};

describe('market cache', () => {
  test('a value fetched by one isolate is read from D1 by the next, without asking the source', async () => {
    const { db } = fakeD1();
    const first = await MarketCache.open(db, 'dividend:');
    const fetcher = counter({ rows: 3 });
    assert.deepEqual(await first.load('dividend:a:ONE', fetcher, options), { rows: 3 });
    assert.deepEqual(await first.load('dividend:a:ONE', fetcher, options), { rows: 3 });
    assert.equal(fetcher.calls, 1, 'the second read is from memory');
    await first.save();

    const Other = await newIsolate('reads-d1');
    const second = await Other.open(db, 'dividend:');
    assert.deepEqual(await second.load('dividend:a:ONE', fetcher, options), { rows: 3 });
    assert.equal(fetcher.calls, 1);
    assert.deepEqual(second.stats, { hit: 1, fetched: 0, failed: 0 });
    await second.save();
    assert.equal(db.writes, 1, 'nothing fetched, nothing written');
  });

  test('requests arriving together share one fetch', async () => {
    const { db } = fakeD1();
    const Cache = await newIsolate('together');
    const [a, b] = await Promise.all([Cache.open(db, 'dividend:'), Cache.open(db, 'dividend:')]);
    const fetcher = counter(() => new Promise((resolve) => setTimeout(() => resolve('value'), 10)));
    assert.deepEqual(await Promise.all([a.load('dividend:a:TWO', fetcher, options), b.load('dividend:a:TWO', fetcher, options)]), ['value', 'value']);
    assert.equal(fetcher.calls, 1);
  });

  test('a stale value is fetched again; when the source fails the last value stands until the retry time', async () => {
    const { db } = fakeD1();
    let now = Date.parse('2026-03-02T12:00:00Z');
    const clock = () => now;
    const Cache = await newIsolate('stale');
    const first = await Cache.open(db, 'dividend:', clock);
    await first.load('dividend:a:SIX', counter('old'), options);
    await first.save();

    now += 7 * hour;
    const failing = counter(() => { throw new Error('source is down'); });
    const second = await (await newIsolate('stale-2')).open(db, 'dividend:', clock);
    assert.equal(await second.load('dividend:a:SIX', failing, options), 'old');
    assert.equal(failing.calls, 1);
    await second.save();

    // Another isolate five minutes later does not wait on the failing source again.
    now += 5 * 60_000;
    const third = await (await newIsolate('stale-3')).open(db, 'dividend:', clock);
    assert.equal(await third.load('dividend:a:SIX', failing, options), 'old');
    assert.equal(failing.calls, 1);

    now += 15 * 60_000;
    const fourth = await (await newIsolate('stale-4')).open(db, 'dividend:', clock);
    assert.equal(await fourth.load('dividend:a:SIX', counter('new'), options), 'new');
  });

  test('nothing stored and the source fails: the fallback stands for the retry time, or the error is thrown', async () => {
    const { db, keys } = fakeD1();
    const Cache = await newIsolate('fallback');
    const cache = await Cache.open(db, 'dividend:');
    const failing = counter(() => { throw new Error('source is down'); });
    assert.deepEqual(await cache.load('dividend:a:FOUR', failing, { ...options, fallback: [] }), []);
    assert.deepEqual(await cache.load('dividend:a:FOUR', failing, { ...options, fallback: [] }), []);
    assert.equal(failing.calls, 1);
    await assert.rejects(cache.load('dividend:b:FOUR', failing, options), /source is down/);
    await cache.save();
    assert.deepEqual(keys(), ['dividend:a:FOUR']);
  });

  test('a value that already holds what is looked for is kept past its freshness, up to the limit', async () => {
    const { db } = fakeD1();
    let now = Date.parse('2026-03-02T12:00:00Z');
    const Cache = await newIsolate('keep');
    const cache = await Cache.open(db, 'dividend:', () => now);
    const fetcher = counter(['2026-02-20']);
    const covering = { ...options, keep: (value) => value.includes('2026-02-20'), keepMs: 14 * 24 * hour };
    await cache.load('dividend:a:FIVE', fetcher, covering);
    now += 3 * 24 * hour;
    await cache.load('dividend:a:FIVE', fetcher, covering);
    assert.equal(fetcher.calls, 1, 'still covers the date: not asked again');
    await cache.load('dividend:a:FIVE', fetcher, { ...covering, keep: (value) => value.includes('2026-05-20') });
    assert.equal(fetcher.calls, 2, 'a newer date it does not hold: asked again');
    now += 15 * 24 * hour;
    await cache.load('dividend:a:FIVE', fetcher, covering);
    assert.equal(fetcher.calls, 3, 'past the limit: asked again');
  });

  test('a stored value that cannot answer the request is fetched again; a skipped lookup stores nothing', async () => {
    const { db, keys } = fakeD1();
    const Cache = await newIsolate('usable');
    const cache = await Cache.open(db, 'dividend:');
    await cache.load('dividend:a:SEVEN', counter({ from: '2026-01-01' }), options);
    const wider = counter({ from: '2025-01-01' });
    assert.deepEqual(await cache.load('dividend:a:SEVEN', wider, { ...options, usable: (value) => value.from <= '2025-01-01' }), { from: '2025-01-01' });
    assert.equal(wider.calls, 1);
    assert.deepEqual(await cache.load('dividend:a:EIGHT', async () => skipLookup, { ...options, fallback: [] }), []);
    await cache.save();
    assert.deepEqual(keys(), ['dividend:a:SEVEN']);
  });

  test('saving drops rows for tickers no longer wanted, and leaves other data alone', async () => {
    const { db, sqlite, keys } = fakeD1();
    sqlite.exec("INSERT INTO market_cache VALUES ('other:thing', '1', 0, 0), ('dividend:history:GONE', '{}', 0, 0), ('dividend:nasdaq:GONE', '[]', 0, 0), ('dividend:history:HELD', '{}', 0, 0)");
    const cache = await (await newIsolate('prune')).open(db, 'dividend:');
    await cache.load('dividend:history:NEW', counter({}), options);
    await cache.save((key) => ['HELD', 'NEW'].includes(tickerOfKey(key)));
    assert.deepEqual(keys(), ['dividend:history:HELD', 'dividend:history:NEW', 'other:thing']);
  });
});

describe('dividend sources through the cache', () => {
  const realFetch = globalThis.fetch;
  afterEach(() => { globalThis.fetch = realFetch; });
  const json = (body) => new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } });

  test('a cold portfolio continues across isolates without repeating chart requests or exceeding 40 external calls', async () => {
    const { db, keys } = fakeD1();
    const tickers = Array.from({ length: 32 }, (_, i) => `BATCH${i}`);
    let requests = 0;
    globalThis.fetch = async (url, init) => {
      requests += 1;
      assert.equal(init.redirect, 'error');
      // Force both attempts for every ticker; a missing chart is not an empty dividend history.
      if (String(url).includes('query1.')) return json({ chart: { result: null } });
      return json({ chart: { result: [{ events: { dividends: { a: { amount: 1, date: 1770811200 } } } }] } });
    };
    let cursor = 0;
    for (let pass = 0; pass < 3; pass++) {
      const cache = await (await newIsolate(`batch-${pass}`)).open(db, 'dividend:');
      const batch = dividendRequestBatch(cursor);
      const before = requests;
      const items = await Promise.allSettled(tickers.map((ticker, i) =>
        dividendHistory(ticker, '2026-01-01', '2026-06-01', cache, () => batch.reserveHistory(i))));
      assert.ok(requests - before + batch.payLookups + maxMassiveLookups <= 40);
      await cache.save();
      if (pass < 2) {
        assert.ok(batch.nextCursor > cursor);
        assert.equal(keys().length, batch.nextCursor);
        cursor = batch.nextCursor;
      } else {
        assert.equal(batch.nextCursor, null);
        assert.ok(items.every((item) => item.status === 'fulfilled' && item.value[0].amount === 1));
      }
    }
    assert.equal(requests, tickers.length * 2);

    const warm = await (await newIsolate('batch-warm')).open(db, 'dividend:');
    const batch = dividendRequestBatch(0);
    await Promise.all(tickers.map((ticker, i) => dividendHistory(ticker, '2026-01-01', '2026-06-01', warm, () => batch.reserveHistory(i))));
    assert.equal(batch.nextCursor, null);
    assert.equal(requests, tickers.length * 2);
    assert.equal(batch.payLookups, 24);
  });

  test('an unavailable ticker stays missing on continuation and is never cached as a zero payout', async () => {
    const { db, keys } = fakeD1();
    let requests = 0;
    globalThis.fetch = async () => { requests += 1; return json({ chart: { result: null } }); };
    for (const cursor of [0, 14]) {
      const cache = await (await newIsolate(`missing-${cursor}`)).open(db, 'dividend:');
      const batch = dividendRequestBatch(cursor);
      await assert.rejects(dividendHistory('NOCHART', '2026-01-01', '2026-06-01', cache, () => batch.reserveHistory(0)));
      await cache.save();
      assert.equal(requests, 2);
      assert.deepEqual(keys(), []);
    }
  });

  test('the dividend history is stored from 1 January of the opening year, not from the opening day', async () => {
    const { db, sqlite } = fakeD1();
    const urls = [];
    globalThis.fetch = async (url) => {
      urls.push(String(url));
      return json({ chart: { result: [{ events: { dividends: { a: { amount: 0.5, date: Date.parse('2026-02-11T14:30:00Z') / 1000 } } } }] } });
    };
    const cache = await MarketCache.open(db, 'dividend:');
    assert.deepEqual(await dividendHistory('ZZTA', '2026-03-17', '2026-06-01', cache), [{ date: '2026-02-11', amount: 0.5 }]);
    // A later lot of the same ticker is inside the stored range: no second request.
    assert.equal((await dividendHistory('ZZTA', '2026-05-04', '2026-06-01', cache)).length, 1);
    assert.equal(urls.length, 1);
    assert.match(urls[0], new RegExp(`period1=${Date.parse('2026-01-01T00:00:00Z') / 1000}&`));
    await cache.save();
    const stored = sqlite.prepare('SELECT value FROM market_cache WHERE key = ?').get(historyKey('ZZTA')).value;
    assert.equal(JSON.parse(stored).from, '2026-01-01');
    assert.ok(!stored.includes('2026-03-17'));
    // An earlier year is outside it: asked again.
    await dividendHistory('ZZTA', '2025-11-03', '2026-06-01', cache);
    assert.equal(urls.length, 2);
  });

  test('Nasdaq pay dates are kept while they cover the latest dividend, and asked again when a newer one appears', async () => {
    const { db } = fakeD1();
    let now = Date.parse('2026-03-02T12:00:00Z');
    let requests = 0;
    globalThis.fetch = async (_url, init) => {
      requests += 1;
      // The request says who it is, not that it comes from a browser on nasdaq.com.
      const headers = new Headers(init?.headers);
      assert.equal(headers.get('user-agent'), 'OptionFlow/1.0');
      assert.equal(headers.get('origin') ?? headers.get('referer'), null);
      return json({ data: { dividends: { rows: [{ exOrEffDate: '02/11/2026', paymentDate: '03/05/2026', type: 'Cash' }] } } });
    };
    const budget = { remaining: 5 };
    const cache = await (await newIsolate('nasdaq')).open(db, 'dividend:', () => now);
    assert.deepEqual(await nasdaqPayDates('ZZTB', '2026-02-11', budget, cache), [{ exDate: '2026-02-11', payDate: '2026-03-05' }]);
    await cache.save();

    now += 2 * 24 * hour;
    const later = await (await newIsolate('nasdaq-2')).open(db, 'dividend:', () => now);
    await nasdaqPayDates('ZZTB', '2026-02-11', budget, later);
    assert.equal(requests, 1, 'two days on, the stored dates still cover the latest dividend');
    await nasdaqPayDates('ZZTB', '2026-05-13', budget, later);
    assert.equal(requests, 2, 'a newer dividend is not covered');
    assert.equal(budget.remaining, 3);

    // Out of budget: the stored dates are returned and nothing is asked.
    const spent = await (await newIsolate('nasdaq-3')).open(db, 'dividend:', () => now + 30 * 24 * hour);
    assert.equal((await nasdaqPayDates('ZZTB', '2026-08-12', { remaining: 0 }, spent)).length, 1);
    assert.equal(requests, 2);
    assert.equal(tickerOfKey(nasdaqKey('ZZTB')), 'ZZTB');
  });

  test('Massive pay dates: key in the header only, class shares with a dot, kept like Nasdaq\'s', async () => {
    const { db } = fakeD1();
    let now = Date.parse('2026-03-02T12:00:00Z');
    const seen = [];
    globalThis.fetch = async (url, init) => {
      seen.push({ url: String(url), auth: new Headers(init?.headers).get('authorization') });
      return json({ results: [{ ex_dividend_date: '2026-02-11', pay_date: '2026-03-03' }, { ex_dividend_date: '2025-11-12', pay_date: '' }, { ex_dividend_date: 'soon', pay_date: '2026-01-01' }], status: 'OK' });
    };
    const budget = { remaining: 4 };
    const cache = await (await newIsolate('massive')).open(db, 'dividend:', () => now);
    assert.deepEqual(await massivePayDates('ZZ-B', '2026-02-11', 'test-key', budget, cache), [{ exDate: '2026-02-11', payDate: '2026-03-03' }]);
    assert.equal(seen.length, 1);
    assert.match(seen[0].url, /^https:\/\/api\.massive\.com\/stocks\/v1\/dividends\?/);
    assert.equal(new URL(seen[0].url).searchParams.get('ticker'), 'ZZ.B');
    assert.ok(!seen[0].url.includes('test-key'), 'the key never goes in the URL');
    assert.equal(seen[0].auth, 'Bearer test-key');
    await cache.save();

    now += 2 * 24 * hour;
    const later = await (await newIsolate('massive-2')).open(db, 'dividend:', () => now);
    await massivePayDates('ZZ-B', '2026-02-11', 'test-key', budget, later);
    assert.equal(seen.length, 1, 'stored dates that cover the latest dividend are not asked again');
    await massivePayDates('ZZ-B', '2026-05-13', 'test-key', budget, later);
    assert.equal(seen.length, 2, 'a newer dividend is asked about');
    assert.equal(budget.remaining, 2);
    // Out of its budget: nothing is asked.
    const spent = await (await newIsolate('massive-3')).open(db, 'dividend:', () => now + 30 * 24 * hour);
    await massivePayDates('ZZ-B', '2026-08-12', 'test-key', { remaining: 0 }, spent);
    assert.equal(seen.length, 2);
    assert.equal(tickerOfKey(massiveKey('ZZ-B')), 'ZZ-B');
  });

  test('a Yahoo lookup that runs out of request budget stores nothing; a failed one is held back for a while', async () => {
    const { db, keys } = fakeD1();
    let requests = 0;
    globalThis.fetch = async () => { requests += 1; throw new Error('Yahoo is down'); };
    const cache = await (await newIsolate('yahoo-budget')).open(db, 'dividend:');
    // One request left is not enough for Yahoo's session (two requests): given up without asking.
    assert.deepEqual(await yahooNextPayDate('ZZTC', '2026-02-11', { remaining: 1 }, cache), []);
    assert.deepEqual(await yahooNextPayDate('ZZTD', '2026-02-11', { remaining: 0 }, cache), []);
    assert.equal(requests, 0);
    // With budget to spare the source is asked, fails, and is not asked again until the retry time.
    assert.deepEqual(await yahooNextPayDate('ZZTE', '2026-02-11', { remaining: 10 }, cache), []);
    assert.ok(requests > 0);
    await cache.save();
    assert.deepEqual(keys(), ['dividend:yahoo:ZZTE']);
  });
});
