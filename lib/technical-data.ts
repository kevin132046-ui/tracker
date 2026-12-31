'use client';

import { useEffect, useReducer, useState } from 'react';
import type { TechnicalPoint } from '@/lib/technical-chart';

export type TechnicalRange = '1d' | '1w' | '1mo' | '3mo' | '6mo' | '1y' | 'custom';
export type TechnicalData = {
  symbol: string;
  range: TechnicalRange;
  from: string;
  to: string;
  interval: string;
  intervalLabel: string;
  points: TechnicalPoint[];
  latestPrice: number;
  previousClose: number;
  change: number;
  changePercent: number;
  currency: string;
  marketTime: number;
  updatedAt: string;
};
/** `from` and `to` count for a custom range only. */
export type TechnicalPeriod = { range: TechnicalRange; from: string; to: string };
export type TechnicalAsk = TechnicalPeriod & { symbol: string };

/**
 * Prices and indicators of the stocks looked at in this visit. A stock seen before opens with what is known
 * at once, however old, and is asked for again when that is more than two minutes old.
 */
const freshFor = 120_000;
const most = 80;
const known = new Map<string, { data: TechnicalData; at: number }>();
const asked = new Map<string, Promise<TechnicalData>>();
const keyOf = ({ symbol, range, from, to }: TechnicalAsk) => range === 'custom' ? `${symbol} ${from} ${to}` : `${symbol} ${range}`;

export const knownTechnical = (ask: TechnicalAsk): TechnicalData | null => known.get(keyOf(ask))?.data ?? null;
export const technicalIsFresh = (ask: TechnicalAsk, now = Date.now()) => now - (known.get(keyOf(ask))?.at ?? -Infinity) < freshFor;

/** Asks for a stock's data; whoever asks for the same while it is under way gets the same answer. */
export function loadTechnical(ask: TechnicalAsk): Promise<TechnicalData> {
  const key = keyOf(ask);
  const running = asked.get(key);
  if (running) return running;
  const custom = ask.range === 'custom' ? `&from=${ask.from}&to=${ask.to}` : '';
  const answer = fetch(`/api/technical?symbol=${encodeURIComponent(ask.symbol)}&range=${ask.range}${custom}`, { cache: 'no-store' })
    .then(async (response) => {
      const payload = await response.json() as TechnicalData & { error?: string };
      if (!response.ok) throw new Error(payload.error ?? '技術指標暫時無法取得');
      known.delete(key);
      known.set(key, { data: payload, at: Date.now() });
      if (known.size > most) known.delete(known.keys().next().value!);
      return payload;
    })
    .finally(() => { asked.delete(key); });
  asked.set(key, answer);
  return answer;
}

/** The period chosen last: the next stock opens with it too. */
let period: TechnicalPeriod | null = null;
export const technicalPeriod = (): TechnicalPeriod => period ?? { range: '6mo', from: '', to: '' };
export const keepTechnicalPeriod = (next: TechnicalPeriod) => { period = next; };

/** Fetches a stock ahead, when it looks like it is about to be opened. */
export function warmTechnical(symbol: string) {
  const ask = { symbol, ...technicalPeriod() };
  if (!technicalIsFresh(ask)) void loadTechnical(ask).catch(() => undefined);
}

/**
 * What to show for a stock and period. Until the answer is here `data` is the period shown before (or null for
 * a stock not looked at yet) and `loading` is true; what is known is shown at once and brought up to date quietly.
 */
export function useTechnical(ask: TechnicalAsk): { data: TechnicalData | null; loading: boolean; error: string } {
  const key = keyOf(ask);
  const data = knownTechnical(ask);
  const [before, setBefore] = useState(data);
  const [failed, setFailed] = useState<{ key: string; message: string } | null>(null);
  const [, arrived] = useReducer((count: number) => count + 1, 0);
  if (data && data !== before) setBefore(data);
  useEffect(() => {
    if (technicalIsFresh(ask)) return;
    let current = true;
    loadTechnical(ask).then(
      () => { if (current) { setFailed(null); arrived(); } },
      (error) => { if (current) setFailed({ key, message: error instanceof Error ? error.message : '技術指標暫時無法取得' }); },
    );
    return () => { current = false; };
    // `key` says everything `ask` does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const error = !data && failed?.key === key ? failed.message : '';
  return { data: data ?? (error || before?.symbol !== ask.symbol ? null : before), loading: !data && !error, error };
}
