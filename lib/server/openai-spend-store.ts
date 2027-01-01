import type { CostBucket, SavedBalance } from '@/lib/openai-spend';
import { costBuckets, costsStart } from '@/lib/openai-spend';
import { AdminError, readAdminDays } from '@/lib/server/openai-admin';
import type { UsageScope } from '@/lib/server/openai-quota';

/**
 * The prepaid balance entered in the settings (app_meta) and the organisation's daily costs from
 * OpenAI's Costs API (admin key). Costs change slowly and the API reports them with a delay, so one
 * read per admin key is kept for a few minutes.
 */
export const balanceKey = 'openai_balance_v1';

export function parseSavedBalance(raw: string | null | undefined): SavedBalance | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as { amount?: unknown; at?: unknown };
    const amount = Number(value.amount);
    return Number.isFinite(amount) && amount >= 0 && typeof value.at === 'string' && !Number.isNaN(Date.parse(value.at)) ? { amount, at: value.at } : null;
  } catch {
    return null;
  }
}

export async function readBalance(db: D1Database): Promise<SavedBalance | null> {
  const row = await db.prepare('SELECT value FROM app_meta WHERE key = ?').bind(balanceKey).first<{ value: string }>();
  return parseSavedBalance(row?.value);
}

export async function writeBalance(db: D1Database, value: SavedBalance | null) {
  if (value) {
    await db.prepare('INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind(balanceKey, JSON.stringify(value)).run();
  } else {
    await db.prepare('DELETE FROM app_meta WHERE key = ?').bind(balanceKey).run();
  }
}

/** Preserve yesterday's line items for the digest without another Costs request. */
export async function readCostReport(scope: UsageScope, now: number, balanceAt: string | null) {
  const start = costsStart(now, balanceAt);
  const buckets = await readAdminDays(scope, 'costs', now, start);
  const today = Math.floor(now / 86_400_000) * 86_400;
  const previous = buckets.filter((bucket) => bucket.start_time === today - 86_400);
  const yesterday = previous.length ? previous.flatMap((bucket) => bucket.results.map((row) => ({
    lineItem: row.line_item ?? '', cost: Number(row.amount?.value),
  }))) : null;
  const days = costBuckets([{ data: buckets.filter((bucket) => bucket.start_time >= start) }]);
  return { days, yesterday };
}

export async function readCosts(scope: UsageScope, now: number, balanceAt: string | null): Promise<CostBucket[]> {
  const { days } = await readCostReport(scope, now, balanceAt);
  if (!days.some((row) => row.day === new Date(now).toISOString().slice(0, 10))) throw new AdminError('OpenAI 尚未提供今日費用。');
  return days;
}

/** Rate-limited costs: allow at most one news run per UTC day, including already verified runs.
 * Record the attempt before paying, even if the response times out or the digest is regenerated. */
export async function reserveDigestSearch(db: D1Database, now: number, verified: boolean) {
  const result = await db.prepare(`INSERT INTO app_meta (key, value) VALUES ('digest_search_day_v1', ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value WHERE app_meta.value < excluded.value OR ? = 1`)
    .bind(new Date(now).toISOString().slice(0, 10), verified ? 1 : 0).run();
  return result.meta.changes > 0;
}
