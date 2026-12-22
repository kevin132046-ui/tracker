// Run with `pnpm test`. Made-up ex-dates and pay dates.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { resolvePayDate } from '@/lib/dividend-pay-dates';

describe('which pay date wins', () => {
  const nasdaq = [{ exDate: '2026-02-11', payDate: '2026-03-05' }];
  const massive = [{ exDate: '2026-02-11', payDate: '2026-03-04' }, { exDate: '2025-11-12', payDate: '2025-12-01' }];
  const yahoo = [{ exDate: '2026-02-11', payDate: '2026-03-06' }];

  test('manual, then Massive, then Nasdaq, then Yahoo', () => {
    assert.deepEqual(resolvePayDate('2026-02-11', 'USD', { manual: '2026-03-09', nasdaq, massive, yahoo }), { payDate: '2026-03-09', paySource: 'manual' });
    assert.deepEqual(resolvePayDate('2026-02-11', 'USD', { nasdaq, massive, yahoo }), { payDate: '2026-03-04', paySource: 'massive' });
    // Massive has no answer (no key, or not this time): Nasdaq's date stands in.
    assert.deepEqual(resolvePayDate('2026-02-11', 'USD', { nasdaq, massive: [], yahoo }), { payDate: '2026-03-05', paySource: 'nasdaq' });
    assert.deepEqual(resolvePayDate('2026-02-11', 'USD', { nasdaq: [], massive: [], yahoo }), { payDate: '2026-03-06', paySource: 'yahoo' });
  });

  test('the estimate learns the usual gap from Massive too', () => {
    // No source has 2026-05-13; Massive's history says pay dates come about 19–21 days after the ex-date.
    const { payDate, paySource } = resolvePayDate('2026-05-13', 'USD', { nasdaq: [], massive, yahoo: [] });
    assert.equal(paySource, 'estimate');
    assert.ok(payDate >= '2026-05-31' && payDate <= '2026-06-03', payDate);
  });
});
