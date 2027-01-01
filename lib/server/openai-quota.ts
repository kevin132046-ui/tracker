import type { AccountFreeTierGroup, FreeTierList, ModelQuota, QuotaReport, UsageTier } from '@/lib/openai-free-tier';
import { accountFreeTierList, builtinFreeTier, freeTierArticleUrl, groupOfModel, limitFor, limitLabel, nextUtcMidnight, parseFreeTierText } from '@/lib/openai-free-tier';
import { AdminError, readAdminDays } from '@/lib/server/openai-admin';
import { htmlToText } from '@/lib/server/html';

/**
 * Keeps every ChatGPT request inside OpenAI's complimentary daily tokens: the allowance comes from
 * the list pasted from the organisation's data-sharing page when there is one, else OpenAI's help
 * article; today's usage from the organisation Usage API (admin key), plus this site's own recent
 * calls, which the Usage API reports with a delay.
 */
const listFreshMs = 10 * 60_000;
const usageLagMs = 15 * 60_000;
const timeoutMs = 8_000;
// Leave a margin so estimates that come out slightly low still stay inside the allowance.
const safetyMargin = 0.95;

let listCache: FreeTierList | null = null;
const recentCalls: Array<{ scope: string; model: string; tokens: number; at: number }> = [];

/**
 * Whose usage a request is checked against: an OpenAI admin key plus a fingerprint of it
 * (the key itself is never kept as a map key or logged). null = no admin key, usage unknown.
 */
export type UsageScope = { adminKey: string; id: string } | null;
export async function usageScope(adminKey: string | null | undefined): Promise<UsageScope> {
  if (!adminKey) return null;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(adminKey));
  return { adminKey, id: [...new Uint8Array(digest).slice(0, 12)].map((byte) => byte.toString(16).padStart(2, '0')).join('') };
}

const utcDay = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);

async function fetchWithTimeout(url: string, init: RequestInit) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, cache: 'no-store', signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

/** The current group list from the article, or the built-in copy when it cannot be read. */
export async function freeTierList(now = Date.now()): Promise<FreeTierList> {
  if (listCache && now - listCache.checkedAt < listFreshMs) return listCache;
  try {
    const response = await fetchWithTimeout(freeTierArticleUrl, { headers: { Accept: 'text/html', 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36' } });
    if (!response.ok) throw new Error(`Article returned ${response.status}.`);
    const groups = parseFreeTierText(htmlToText(await response.text()));
    if (groups.length < 1 || groups.reduce((sum, group) => sum + group.models.length, 0) < 5) throw new Error('Article format not recognised.');
    listCache = { groups, source: 'article', checkedAt: now, asOf: utcDay(now) };
  } catch (error) {
    console.warn('OpenAI free-tier article unavailable:', error instanceof Error ? error.message : error);
    listCache = { ...builtinFreeTier, checkedAt: now };
  }
  return listCache;
}

/** Keep yesterday's counters separate from today's token allowance. */
export async function usageForDay(scope: UsageScope, now: number, day = utcDay(now)) {
  const buckets = await readAdminDays(scope, 'usage/completions', now);
  const rows = buckets.filter((bucket) => utcDay(bucket.start_time * 1000) === day);
  if (!rows.length) throw new AdminError(`OpenAI 尚未提供 ${day}（UTC）的用量。`);
  const totals: Record<string, number> = Object.create(null);
  for (const bucket of rows) {
    for (const result of bucket.results) {
      const model = (result.model ?? 'unknown').toLowerCase();
      const tokens = (result.input_tokens ?? 0) + (result.output_tokens ?? 0);
      totals[model] = (totals[model] ?? 0) + tokens;
    }
  }
  return totals;
}

/** Records a call made from this site so it counts before the Usage API reports it. */
export function recordOpenAiUsage(scope: UsageScope, model: string, tokens: number, now = Date.now()) {
  if (!scope || !Number.isFinite(tokens) || tokens <= 0) return;
  recentCalls.push({ scope: scope.id, model: model.toLowerCase(), tokens, at: now });
  while (recentCalls.length && now - recentCalls[0].at > usageLagMs) recentCalls.shift();
}

export async function quotaReport(model: string, tier: UsageTier, scope: UsageScope, now = Date.now(), account: readonly AccountFreeTierGroup[] | null = null): Promise<QuotaReport> {
  // A pasted list is the organisation's own offer: it wins over the article, and its limits are the limits.
  const list = account?.length ? accountFreeTierList(account, now) : await freeTierList(now);
  let usedByModel: Record<string, number> = {};
  let usageError: string | null = null;
  try {
    usedByModel = { ...(await usageForDay(scope, now)) };
  } catch (error) {
    usageError = error instanceof AdminError ? error.message : '暫時無法讀取 OpenAI 今日用量。';
  }
  const today = utcDay(now);
  recentCalls.filter((call) => call.scope === scope?.id && utcDay(call.at) === today && now - call.at <= usageLagMs)
    .forEach((call) => { usedByModel[call.model] = (usedByModel[call.model] ?? 0) + call.tokens; });

  const groups = list.groups.map((group) => {
    const limit = Math.floor(limitFor(group, tier) * safetyMargin);
    const used = Object.entries(usedByModel).reduce((sum, [name, tokens]) => groupOfModel([group], name) ? sum + tokens : sum, 0);
    return { id: group.id, label: limitLabel(limitFor(group, tier)), limit, used, remaining: Math.max(0, limit - used), models: group.models };
  });
  const report: QuotaReport = { list, tier, usageAvailable: usageError === null, usageError, usedByModel, groups, selected: null };
  report.selected = selectQuota(report, model, now);
  return report;
}

/** Today's allowance for one model, from a report already made (the other role's model, say). */
export function selectQuota(report: Pick<QuotaReport, 'list' | 'groups'>, model: string, now = Date.now()): ModelQuota | null {
  if (!model) return null;
  const group = groupOfModel(report.list.groups, model);
  const row = group ? report.groups.find((candidate) => candidate.id === group.id) ?? null : null;
  return { model, group: row ? { id: row.id, label: row.label, limit: row.limit, models: row.models } : null, used: row?.used ?? 0, remaining: row?.remaining ?? 0, resetsAt: nextUtcMidnight(now) };
}

/** Whether a call estimated at `estimate` tokens stays inside the model's free allowance. */
export async function checkOpenAiQuota(model: string, tier: UsageTier, estimate: number, scope: UsageScope, account: readonly AccountFreeTierGroup[] | null = null) {
  const report = await quotaReport(model, tier, scope, Date.now(), account);
  const selected = report.selected!;
  if (!report.usageAvailable) return { ok: false as const, report, message: `${report.usageError}為避免超出免費額度，已停止這次 ChatGPT 請求。` };
  if (!selected.group) return { ok: false as const, report, message: `${model} 不在${report.list.source === 'account' ? '你帳號的' : ' OpenAI '}免費額度清單中，使用會直接計費，已擋下。請在「AI 設定」改選清單內的模型。` };
  if (estimate > selected.remaining) {
    return { ok: false as const, report, message: `預估這次約 ${estimate.toLocaleString('en-US')} tokens，超過 ${selected.group.label}今日免費剩餘 ${selected.remaining.toLocaleString('en-US')} tokens，已擋下。額度於 UTC 00:00（台灣時間早上 8 點）重置。` };
  }
  return { ok: true as const, report };
}
