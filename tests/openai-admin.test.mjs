import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { AdminRateLimit } from '@/lib/server/openai-admin';
import { quotaReport, usageForDay, usageScope } from '@/lib/server/openai-quota';
import { readCostReport, readCosts, reserveDigestSearch } from '@/lib/server/openai-spend-store';

const now = Date.parse('2027-01-01T01:00:00Z');
const today = Date.parse('2027-01-01T00:00:00Z') / 1000;
const yesterday = today - 86_400;
const account = [{ models: ['gpt-5.4'], limit: 250_000 }];
const bucket = (start_time, ...results) => ({ start_time, results });
const cost = (value) => ({ line_item: 'web search tool calls', amount: { currency: 'usd', value } });
const tokens = (input_tokens) => ({ model: 'gpt-5.4', input_tokens, output_tokens: 12 });

test('two management reads cover the digest and settings across a month boundary', async (t) => {
  const scope = await usageScope('two-days');
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    const { pathname, searchParams } = new URL(url);
    requests.push([pathname, searchParams.get('start_time'), searchParams.get('group_by')]);
    return Response.json({ data: pathname.endsWith('/costs')
      ? [bucket(yesterday, cost(0.03)), bucket(today, cost(0.02))]
      : [bucket(yesterday, tokens(1000)), bucket(today, tokens(10))] });
  });
  assert.deepEqual((await readCostReport(scope, now, null)).yesterday, [{ lineItem: 'web search tool calls', cost: 0.03 }]);
  assert.equal((await usageForDay(scope, now, '2026-12-31'))['gpt-5.4'], 1012);
  assert.deepEqual(await readCosts(scope, now, null), [{ day: '2027-01-01', search: 0.02, other: 0 }]);
  assert.equal((await quotaReport('gpt-5.4', 'low', scope, now, account)).selected.used, 22);
  assert.deepEqual(requests, [
    ['/v1/organization/costs', String(yesterday), 'line_item'],
    ['/v1/organization/usage/completions', String(yesterday), 'model'],
  ]);
});

test('429 respects Retry-After per key and endpoint without exposing the upstream message', async (t) => {
  const scope = await usageScope('limited');
  const other = await usageScope('other');
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls++;
    if (calls === 1) return Response.json({ error: { message: 'SECRET' } }, { status: 429, headers: { 'retry-after': '120' } });
    return Response.json({ data: [bucket(today)] });
  });
  await assert.rejects(readCosts(scope, now, null), (e) => e instanceof AdminRateLimit && /429.*01:02:00/.test(e.message) && !/SECRET/.test(e.message));
  await readCosts(other, now, null);
  await usageForDay(scope, now);
  await assert.rejects(readCosts(scope, now + 119_000, null), AdminRateLimit);
  assert.equal(calls, 3);
  await readCosts(scope, now + 120_000, null);
  assert.equal(calls, 4);
});

test('billing exhaustion is not retried as a temporary rate limit and usage stays unavailable', async (t) => {
  const scope = await usageScope('exhausted');
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ error: { code: 'insufficient_quota' } },
    { status: 429, headers: { 'Retry-After': new Date(now + 180_000).toUTCString() } }));
  await assert.rejects(readCosts(scope, now, null), (e) => !(e instanceof AdminRateLimit) && /餘額/.test(e.message));
  const report = await quotaReport('gpt-5.4', 'low', scope, now, account);
  assert.equal(report.usageAvailable, false);
  assert.match(report.usageError, /429.*餘額/);
  await assert.rejects(usageForDay(scope, now + 170_000), /餘額/);
  assert.equal(fetch.mock.callCount(), 2);
});

test('missing days, malformed charges and partial pages do not masquerade as free usage', async (t) => {
  const responses = [{ data: [bucket(yesterday)] }, { data: [bucket(today, cost('invalid'))] }, { data: [bucket(today)], has_more: true }];
  t.mock.method(globalThis, 'fetch', async () => Response.json(responses.shift()));
  await assert.rejects(usageForDay(await usageScope('missing'), now), /尚未提供/);
  await assert.rejects(readCosts(await usageScope('invalid'), now, null), /金額/);
  await assert.rejects(readCosts(await usageScope('partial'), now, null), /不完整/);
});

test('a limited Costs API cannot cause paid duplicate digest attempts on refresh', async () => {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('CREATE TABLE app_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)');
  const db = { prepare: (sql) => ({ bind: (...args) => ({ run: async () => ({ meta: sqlite.prepare(sql).run(...args) }) }) }) };
  assert.equal(await reserveDigestSearch(db, now, true), true);
  assert.equal(await reserveDigestSearch(db, now, false), false);
  assert.equal(await reserveDigestSearch(db, now + 86_400_000, false), true);
  assert.equal(await reserveDigestSearch(db, now + 86_400_000, false), false);
  sqlite.close();
});
