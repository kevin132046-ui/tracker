/**
 * Data-source checks for 每日彙總: one small request to each source a panel reads on its own (the
 * dividend panel's Yahoo, Nasdaq and Massive, FactSet's Earnings Insight, SEC EDGAR), through the same code the
 * panels use and without the market cache, so a source that stopped answering shows up in the digest's
 * missing list and, after two sessions, in the bell (lib/daily-digest sourceOutages). The requests use
 * fixed public symbols, never the holdings.
 */
import { GET as earningsInsightGet } from '@/app/api/earnings-insight/route';
import { GET as filingsGet } from '@/app/api/filings/route';
import type { SourceChecks } from '@/lib/daily-digest';
import { addDaysToKey } from '@/lib/market-calendar';
import { fetchHistory, fetchMassivePayDates, fetchNasdaqPayDates, massiveApiKey } from '@/lib/server/dividend-pay-sources';

const local = 'https://digest.local';
/**
 * A Nasdaq-listed stock that pays every quarter: Yahoo's events and Nasdaq's table always have rows for
 * it. (Nasdaq's dividend table only covers Nasdaq listings: an NYSE stock such as KO comes back empty.)
 */
const dividendSymbol = 'AAPL';
const secSymbol = 'AAPL';
/** An NYSE stock that pays every quarter: only Massive has its past pay dates (Nasdaq's table has no NYSE listings). */
const nyseDividendSymbol = 'KO';
const checkMs = 10_000;

/** A check's result, or `fallback` when it throws or takes longer than ten seconds. */
function within<T>(check: Promise<T>, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<T>((resolve) => { timer = setTimeout(() => resolve(fallback), checkMs); });
  return Promise.race([check.catch(() => fallback), late]).finally(() => clearTimeout(timer));
}

async function factsetCheck(): Promise<SourceChecks['factset']> {
  const response = await earningsInsightGet(new Request(`${local}/api/earnings-insight`));
  if (!response.ok) return { ok: false, date: null };
  const latest = await response.json() as { date?: unknown };
  return { ok: true, date: typeof latest.date === 'string' ? latest.date : null };
}

/** null when the server has no SEC_CONTACT (SEC is off there, as in the desktop app). */
async function secCheck(): Promise<boolean | null> {
  const response = await filingsGet(new Request(`${local}/api/filings?symbols=${secSymbol}`));
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { code?: string } | null;
    return body?.code === 'sec-not-configured' ? null : false;
  }
  const body = await response.json() as { filings?: Record<string, unknown>; failed?: string[] };
  return Boolean(body.filings?.[secSymbol]) && !(body.failed ?? []).includes(secSymbol);
}

/** Runs the checks side by side (at most five connections) for the digest of `day`. Massive only with its key. */
export async function checkSources(day: string): Promise<SourceChecks> {
  const massiveKey = massiveApiKey();
  const [yahooDividends, nasdaqDividends, massiveDividends, factset, sec] = await Promise.all([
    within(fetchHistory(dividendSymbol, addDaysToKey(day, -400), day).then((history) => history.events.length > 0), false),
    within(fetchNasdaqPayDates(dividendSymbol).then((rows) => rows.length > 0), false),
    massiveKey ? within(fetchMassivePayDates(nyseDividendSymbol, massiveKey).then((rows) => rows.length > 0), false) : Promise.resolve(null),
    within(factsetCheck(), { ok: false, date: null }),
    within(secCheck(), false),
  ]);
  return { yahooDividends, nasdaqDividends, massiveDividends, factset, sec };
}
