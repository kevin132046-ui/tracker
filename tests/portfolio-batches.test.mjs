// Pure regression cases for the dashboard and broker import, using fictional rows.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { autoMapHeaders, mapImportRows, parseCsvTable, tradesToCsv } from '@/lib/trade-csv';
import { reconcileTrades } from '@/lib/trade-reconcile';
import { buildDailyBook } from '@/lib/performance';
import { largestExposureGroup } from '@/lib/exposure-prefs';

const trade = (id, overrides = {}) => ({
  id, type: 'Sell', event: 'CALL', ticker: 'AAA', strike: '100', market: 'US',
  openDate: '2026-01-05', expiryDate: '2026-02-20', closeDate: null,
  status: 'open', quoteMode: 'manual', quantity: 1, entryPrice: 2,
  currentPrice: 1, fees: 0, collateral: 0, notes: 'STO', ...overrides,
});
const item = (ref, closing, overrides) => ({ ref, closing, trade: trade(ref, overrides) });
const opts = { today: '2026-01-15', label: String };

test('FIFO across lots preserves partial fees, collateral and unrelated strikes', () => {
  const input = [
    item(4, 'yes', { openDate: '2026-01-07', quantity: 3, fees: 1.5, entryPrice: 0.75 }),
    item(3, 'no', { openDate: '2026-01-06', quantity: 2, fees: 2, collateral: 2000 }),
    item(2, 'no', { strike: '110' }), item(1, 'no', { quantity: 2, strike: '100.00' }),
  ];
  const original = structuredClone(input);
  const { changes, added } = reconcileTrades(input, opts);
  assert.deepEqual(changes.map((c) => [c.ref, c.reason, c.related]), [
    [1, 'paired', [4]], [3, 'paired', [4]], [4, 'folded', [1, 3]],
  ]);
  assert.equal(changes[1].trade.fees, 1.5);
  assert.equal(changes[1].trade.collateral, 1000);
  assert.deepEqual(added.map((c) => [c.reason, c.trade.quantity, c.trade.fees, c.trade.collateral]), [['remainder', 1, 1, 1000]]);
  assert.deepEqual(input, original);
});

test('a partial same-day price match cannot be reused for a manual correction', () => {
  const { changes } = reconcileTrades([
    item(-3, 'no', { closeDate: '2026-01-07', status: 'closed', quantity: 2 }),
    item(1, 'maybe', { openDate: '2026-01-07', type: 'Buy', entryPrice: 1.0000004 }),
    item(2, 'yes', { openDate: '2026-01-08', entryPrice: 3, quantity: 2 }),
  ], opts);
  assert.deepEqual(changes.map((c) => [c.ref, c.reason, c.related]), [
    [1, 'folded', [-3]], [2, 'orphan', []],
  ]);
});

test('a manual correction consumes a closed row exactly once', () => {
  const { changes } = reconcileTrades([
    item(-1, 'no', { closeDate: '2026-01-09', status: 'closed' }),
    item(1, 'yes', { openDate: '2026-01-07', entryPrice: 0.7 }),
    item(2, 'yes', { openDate: '2026-01-09', entryPrice: 1 }),
  ], opts);
  assert.deepEqual(changes.map((c) => c.reason), ['matched', 'folded', 'orphan']);
  assert.equal(changes[0].trade.currentPrice, 0.7);
});

test('same-day openings precede closings and an exhausted queue cannot trigger a later close', () => {
  const { changes } = reconcileTrades([
    item(1, 'yes'), item(2, 'no'), item(3, 'maybe', { type: 'Buy', openDate: '2026-01-06' }),
  ], opts);
  assert.deepEqual(changes.map((c) => c.ref), [2, 1]);
});

test('earliest eligible assignment wins even when the statement is reversed', () => {
  const assigned = { event: 'STOCK', type: 'SDI', entryPrice: 100, notes: 'ASSIGNED', quantity: 100 };
  const { changes } = reconcileTrades([
    item(1, 'no', { expiryDate: '2026-01-09' }),
    item(2, 'no', { ...assigned, openDate: '2026-01-09' }),
    item(3, 'no', { ...assigned, openDate: '2026-01-08' }),
  ], opts);
  assert.deepEqual(changes.map((c) => [c.reason, c.related, c.trade.closeDate]), [['assigned', [3], '2026-01-08']]);
});

test('CSV prefers fewer differences, then lowest id, and the loose pass cannot reuse a match', () => {
  const existing = [trade(8), trade(1, { fees: 2 }), trade(5), trade(4, { entryPrice: 4 })];
  const table = parseCsvTable(tradesToCsv([trade(11), trade(12), trade(13, { fees: 2 }), trade(14, { entryPrice: 3 })]));
  const rows = mapImportRows(table, autoMapHeaders(table.header), { existing, today: opts.today, updateExisting: true });
  assert.deepEqual(rows.map((r) => r.existing?.id), [5, 8, 1, 4]);
  assert.deepEqual(rows.map((r) => r.ops.map((op) => op.kind)), [[], [], [], ['update']]);
  assert.deepEqual(existing.map((t) => t.id), [8, 1, 5, 4]);
});

test('shares cover the oldest written calls first, through the close date, separately per ticker', () => {
  const book = buildDailyBook([
    trade(1, { type: 'SDI', event: 'STOCK', quantity: 150, entryPrice: 100, currentPrice: 100 }),
    trade(2, { strike: '120', openDate: '2026-01-06' }),
    trade(3, { closeDate: '2026-01-07', status: 'closed' }),
    trade(4, { ticker: 'BBB', strike: '40' }),
  ], { endDate: '2026-01-08', usdJpyRate: 150 });
  assert.deepEqual(book.days.map((d) => d.collateral), [0, 4000, 10000, 10000, 4000]);
});

test('tied sector weights pick the same group in either input order', () => {
  const rows = ['AAA', 'BBB'].map((ticker) => ({ ticker, symbol: ticker, value: 100, cash: false }));
  for (const holdings of [rows, [...rows].reverse()]) {
    assert.deepEqual(largestExposureGroup(holdings, null, { AAA: '金融', BBB: 'ETF' }), { group: 'ETF', share: 0.5, mode: 'sector' });
  }
});
