import type { UsageScope } from '@/lib/server/openai-quota';

type Endpoint = 'costs' | 'usage/completions';
type Result = {
  model?: string | null; input_tokens?: number; output_tokens?: number;
  line_item?: string | null; amount?: { value?: number | string; currency?: string } | null;
};
type Bucket = { start_time: number; results: Result[] };
type Page = { data: Bucket[]; has_more?: boolean; next_page?: string | null };
type Snapshot = { start: number; at: number; buckets: Bucket[] };
type Cooldown = { until: number; error: AdminError };

// Only completed reads and safe diagnostics. Never retain the key or share a Worker's in-flight I/O.
const cache = new Map<string, Snapshot | Cooldown>();
export class AdminError extends Error {}
export class AdminRateLimit extends AdminError {}

// Keep only the fields required for accounting. An incomplete row cannot establish zero spend.
function accountingRow(row: Result, costs: boolean): Result {
  if (costs) {
    const raw = row.amount?.value;
    const value = Number(raw);
    if (raw == null || !String(raw).trim() || !Number.isFinite(value) || (row.amount?.currency ?? 'usd').toLowerCase() !== 'usd') {
      throw new AdminError('OpenAI 費用資料缺少有效的美元金額。');
    }
    if (value > 0 && !row.line_item?.trim()) throw new AdminError('OpenAI 費用明細不完整。');
    return { line_item: row.line_item, amount: { value } };
  }
  const { model, input_tokens, output_tokens } = row;
  if (!model?.trim() || !Number.isSafeInteger(input_tokens) || !Number.isSafeInteger(output_tokens) || input_tokens! < 0 || output_tokens! < 0) {
    throw new AdminError('OpenAI 用量資料不完整。');
  }
  return { model, input_tokens, output_tokens };
}

async function cooldown(response: Response, label: string, now: number): Promise<Cooldown> {
  const retry = response.headers.get('retry-after')?.trim() ?? '';
  const wait = /^\d+(\.\d+)?$/.test(retry) ? Number(retry) * 1000 : Date.parse(retry) - now;
  const until = now + (Number.isFinite(wait) && wait > 0 ? Math.min(wait, 86_400_000) : 60_000);
  const body = await response.json().catch(() => null) as { error?: { code?: string; type?: string } } | null;
  const billing = [body?.error?.code, body?.error?.type].some((code) =>
    code === 'insufficient_quota' || code === 'billing_hard_limit_reached' || /_(spend|usage)_limit_exceeded$/.test(code ?? ''));
  const error = billing
    ? new AdminError(`OpenAI ${label}查詢受限（429），請確認帳戶餘額及用量上限。`)
    : new AdminRateLimit(`OpenAI ${label}查詢暫時受限（429），${new Date(until).toISOString().slice(0, 19).replace('T', ' ')} UTC 後可再試。`);
  return { until, error };
}

/** One range per endpoint covers the account summary, today's safeguards and yesterday's digest. */
export async function readAdminDays(scope: UsageScope, path: Endpoint, now: number, since = Infinity) {
  if (!scope) throw new AdminError('尚未設定 OpenAI 管理金鑰（OPENAI_ADMIN_KEY）。');
  const today = Math.floor(now / 86_400_000) * 86_400;
  const start = Math.min(since, today - 86_400);
  const costs = path === 'costs';
  const label = costs ? '費用' : '用量';
  const key = `${scope.id}/${path}`;
  const cached = cache.get(key);
  if (cached && 'until' in cached) {
    if (now < cached.until) throw cached.error;
  } else if (cached && cached.start <= start && cached.at >= today * 1000 && now - cached.at < (costs ? 300_000 : 60_000)) {
    return cached.buckets;
  }
  if (cache.size >= 100) cache.delete(cache.keys().next().value!);
  const url = new URL(`https://api.openai.com/v1/organization/${path}`);
  url.searchParams.set('start_time', String(start));
  url.searchParams.set('bucket_width', '1d');
  url.searchParams.set('group_by', costs ? 'line_item' : 'model');
  url.searchParams.set('limit', costs ? '31' : '2');
  const buckets: Bucket[] = [];
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);
  try {
    for (let page = 0; page < 6; page++) {
      const response = await fetch(url.toString(), { headers: { Authorization: `Bearer ${scope.adminKey}` }, cache: 'no-store', signal: controller.signal });
      if (response.status === 429) {
        const blocked = await cooldown(response, label, now);
        cache.set(key, blocked);
        throw blocked.error;
      }
      if (response.status === 401 || response.status === 403) throw new AdminError('OpenAI 管理金鑰無效或權限不足。');
      if (!response.ok) throw new AdminError(`OpenAI ${label}暫時讀不到（${response.status}）。`);
      const payload = await response.json() as Page;
      if (!Array.isArray(payload.data) || payload.data.some((row) => !Number.isFinite(row.start_time) || !Array.isArray(row.results))) break;
      for (const { start_time, results } of payload.data) {
        buckets.push({ start_time, results: results.map((row) => accountingRow(row, costs)) });
      }
      if (!payload.has_more) {
        cache.set(key, { at: now, start, buckets });
        return buckets;
      }
      if (!payload.next_page) break;
      url.searchParams.set('page', payload.next_page);
    }
    throw new AdminError(`OpenAI ${label}資料不完整。`);
  } catch (error) {
    if (error instanceof AdminError) throw error;
    throw new AdminError(`暫時無法讀取 OpenAI ${label}。`);
  } finally {
    clearTimeout(timeout);
  }
}
