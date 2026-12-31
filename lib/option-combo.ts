/**
 * Option strategies of several legs (跨式、勒式、價差、鐵兀鷹): which legs each has, what the whole pays at
 * expiry, and the trades that record it.
 *
 * Every leg is stored as a trade of its own, since each is closed, assigned or expires by itself. A tag at the
 * start of the notes (「【跨式 180】」) shows that they were opened together.
 *
 * Pure: no React, no network.
 */
import { OPTION_CONTRACT_SIZE, parseStrike, type OptionRight } from '@/lib/options';

export type ComboId = 'straddle' | 'strangle' | 'put-spread' | 'call-spread' | 'iron-condor';
/** −1 the seller's side (賣方, premium received), +1 the buyer's. */
export type ComboSide = 1 | -1;

export type ComboStrategy = {
  id: ComboId;
  label: string;
  hint: string;
  /** The seller's version; the buyer's is the same with every direction reversed. */
  legs: ReadonlyArray<{ right: OptionRight; direction: ComboSide }>;
  /** Both legs share one strike. */
  sameStrike?: boolean;
  /** How the strikes normally run from the first leg to the last. */
  order: 'same' | 'rising' | 'falling';
};

export const comboStrategies: ReadonlyArray<ComboStrategy> = [
  { id: 'straddle', label: '跨式', hint: '同一個履約價的 PUT 與 CALL', legs: [{ right: 'put', direction: -1 }, { right: 'call', direction: -1 }], sameStrike: true, order: 'same' },
  { id: 'strangle', label: '勒式', hint: '較低的 PUT 與較高的 CALL', legs: [{ right: 'put', direction: -1 }, { right: 'call', direction: -1 }], order: 'rising' },
  { id: 'put-spread', label: 'PUT 價差', hint: '兩個不同履約價的 PUT，一賣一買', legs: [{ right: 'put', direction: -1 }, { right: 'put', direction: 1 }], order: 'falling' },
  { id: 'call-spread', label: 'CALL 價差', hint: '兩個不同履約價的 CALL，一賣一買', legs: [{ right: 'call', direction: -1 }, { right: 'call', direction: 1 }], order: 'rising' },
  { id: 'iron-condor', label: '鐵兀鷹', hint: 'PUT 價差加 CALL 價差，共四腿', legs: [{ right: 'put', direction: 1 }, { right: 'put', direction: -1 }, { right: 'call', direction: -1 }, { right: 'call', direction: 1 }], order: 'rising' },
];
export const comboStrategy = (id: ComboId) => comboStrategies.find((strategy) => strategy.id === id)!;

/** What has been typed for one leg; blank means not filled in yet, which is not the same as 0. */
export type ComboLegDraft = { strike: string; entry: string; current: string };
export type ComboDraft = {
  id: ComboId;
  legs: ComboLegDraft[];
  /** Collateral of the whole position; blank follows `comboCollateral`. */
  collateral: string;
  /** The leg the strike shortcuts fill in. */
  active: number;
};
export type ComboLeg = { right: OptionRight; direction: ComboSide; strike: number | null; entry: number | null; current: number | null };

const blankLeg: ComboLegDraft = { strike: '', entry: '', current: '' };

/** A new draft; what was already typed moves to the legs of the same kind and side, then to those of the same kind. */
export function startCombo(id: ComboId, typed: ReadonlyArray<ComboLegDraft & { right: OptionRight; direction: ComboSide }> = []): ComboDraft {
  const strategy = comboStrategy(id);
  const left = [...typed];
  const legs: Array<ComboLegDraft | null> = strategy.legs.map(() => null);
  for (const sameSide of [true, false]) strategy.legs.forEach((leg, index) => {
    const at = legs[index] ? -1 : left.findIndex((item) => item.right === leg.right && (!sameSide || item.direction === leg.direction));
    if (at < 0) return;
    const [{ strike, entry, current }] = left.splice(at, 1);
    legs[index] = { strike, entry, current };
  });
  return fillCombo(strategy, legs.map((leg) => leg ?? { ...blankLeg }));
}
function fillCombo(strategy: ComboStrategy, legs: ComboLegDraft[]): ComboDraft {
  if (strategy.sameStrike) {
    const strike = legs.find((leg) => leg.strike)?.strike ?? '';
    for (const leg of legs) leg.strike = strike;
  }
  return { id: strategy.id, legs, collateral: '', active: Math.max(0, legs.findIndex((leg) => !leg.strike)) };
}

/** The draft with one field of one leg changed; a straddle keeps one strike for both legs. */
export function editComboLeg(draft: ComboDraft, index: number, change: Partial<ComboLegDraft>): ComboDraft {
  const shared = comboStrategy(draft.id).sameStrike && change.strike !== undefined ? { strike: change.strike } : null;
  return { ...draft, legs: draft.legs.map((leg, at) => at === index ? { ...leg, ...change } : shared ? { ...leg, ...shared } : leg) };
}

/** A strike shortcut: fills the active leg, then moves on to the next one that has no strike. */
export function pickComboStrike(draft: ComboDraft, strike: number): ComboDraft {
  const next = editComboLeg(draft, draft.active, { strike: String(strike) });
  const empty = next.legs.findIndex((leg) => !leg.strike);
  return { ...next, active: empty < 0 ? draft.active : empty };
}

const typedAmount = (text: string): number | null => {
  const value = text.trim() === '' ? Number.NaN : Number(text);
  return Number.isFinite(value) && value >= 0 ? value : null;
};

export function comboLegs(draft: ComboDraft, side: ComboSide): ComboLeg[] {
  return comboStrategy(draft.id).legs.map((shape, index) => {
    const typed = draft.legs[index] ?? blankLeg;
    return {
      right: shape.right,
      direction: side < 0 ? shape.direction : shape.direction < 0 ? 1 : -1,
      strike: parseStrike(typed.strike), entry: typedAmount(typed.entry), current: typedAmount(typed.current),
    };
  });
}
const priced = (legs: ReadonlyArray<ComboLeg>): legs is ReadonlyArray<ComboLeg & { strike: number; entry: number }> => legs.every((leg) => leg.strike !== null && leg.entry !== null);

/** Premium per share of one set: received (+) or paid (−); null until every leg has its price. */
export function comboNet(legs: ReadonlyArray<ComboLeg>, at: 'entry' | 'current' = 'entry'): number | null {
  let net = 0;
  for (const leg of legs) {
    const price = at === 'current' ? leg.current ?? leg.entry : leg.entry;
    if (price === null) return null;
    net -= leg.direction * price;
  }
  return Math.round(net * 1e6) / 1e6;
}

const intrinsic = (leg: { right: OptionRight; strike: number }, spot: number) => Math.max(0, leg.right === 'call' ? spot - leg.strike : leg.strike - spot);
/** Where the payoff at expiry changes direction: a worthless stock and every strike. */
const corners = (legs: ReadonlyArray<{ strike: number }>) => [0, ...[...new Set(legs.map((leg) => leg.strike))].sort((a, b) => a - b)];

export type ComboOutcome = {
  /** Premium of the whole position after fees: received (+) or paid (−). */
  net: number;
  /** At expiry; null has no limit. */
  maxProfit: number | null;
  /** At expiry, as a positive amount; null has no limit. */
  maxLoss: number | null;
  breakevens: number[];
};

/** Profit and loss at expiry of the whole position; null until every leg has a strike and a price. */
export function comboOutcome(legs: ReadonlyArray<ComboLeg>, quantity: number, fees: number): ComboOutcome | null {
  if (!priced(legs) || !(quantity > 0)) return null;
  const size = OPTION_CONTRACT_SIZE * quantity;
  const net = legs.reduce((sum, leg) => sum - leg.direction * leg.entry * size, 0) - fees;
  const worth = (spot: number) => legs.reduce((sum, leg) => sum + leg.direction * intrinsic(leg, spot) * size, net);
  // Above the highest strike only the calls still move.
  const slope = legs.reduce((sum, leg) => sum + (leg.right === 'call' ? leg.direction * size : 0), 0);
  const points = corners(legs);
  const values = points.map(worth);
  const zero = (value: number) => Math.abs(value) < 1e-6;
  const breakevens: number[] = [];
  for (let index = 1; index < points.length; index += 1) {
    const [before, after] = [values[index - 1], values[index]];
    if (zero(after)) { if (!zero(before)) breakevens.push(points[index]); }
    else if (!zero(before) && before * after < 0) breakevens.push(points[index - 1] + (points[index] - points[index - 1]) * before / (before - after));
  }
  const last = values[values.length - 1];
  if (!zero(last) && last * slope < 0) breakevens.push(points[points.length - 1] - last / slope);
  return {
    net,
    maxProfit: slope > 0 ? null : Math.max(...values),
    maxLoss: slope < 0 ? null : Math.max(0, -Math.min(...values)),
    breakevens,
  };
}

/**
 * Collateral of the whole position: the most its options can owe at expiry between a worthless stock and the
 * highest strike. That is the PUT strike × 100 for a sold straddle or strangle (as for a single sold PUT) and the
 * distance between the strikes for a credit spread; 0 when the bought legs cover the sold ones.
 */
export function comboCollateral(legs: ReadonlyArray<ComboLeg>, quantity: number): number | null {
  if (!legs.every((leg): leg is ComboLeg & { strike: number } => leg.strike !== null) || !(quantity > 0)) return null;
  const owed = Math.max(...corners(legs).map((spot) => legs.reduce((sum, leg) => sum - leg.direction * intrinsic(leg, spot), 0)));
  return Math.round(Math.max(0, owed) * OPTION_CONTRACT_SIZE * quantity * 100) / 100;
}

/** An amount divided to the cent; the shares always add up to it. */
export function splitCents(total: number, parts: number): number[] {
  const cents = Math.round(total * 100);
  const each = Math.floor(cents / parts);
  return Array.from({ length: parts }, (_, index) => (each + (index < cents - each * parts ? 1 : 0)) / 100);
}

/** What stops the draft from being saved, or null. */
export function comboProblem(draft: ComboDraft, side: ComboSide, closed: boolean): string | null {
  const legs = comboLegs(draft, side);
  if (legs.some((leg) => leg.strike === null)) return '請填寫每一腿的履約價';
  if (legs.some((leg) => leg.entry === null)) return '請填寫每一腿的成交價';
  if (closed && legs.some((leg) => leg.current === null)) return '請填寫每一腿的平倉價（到期歸零填 0）';
  if (comboStrategy(draft.id).order !== 'same' && legs.some((leg, index) => legs.findIndex((other) => other.right === leg.right && other.strike === leg.strike) !== index)) return '同一種選擇權的兩腿要用不同的履約價';
  return null;
}

/** A gentle check, never a refusal: the strikes run the other way round than this strategy's usually do. */
export function comboStrikesReversed(draft: ComboDraft): boolean {
  const { order } = comboStrategy(draft.id);
  if (order === 'same') return false;
  const strikes = draft.legs.map((leg) => parseStrike(leg.strike));
  return strikes.some((strike, index) => {
    const before = index ? strikes[index - 1] : null;
    return strike !== null && before !== null && (order === 'rising' ? strike < before : strike > before);
  });
}

const strikeText = (text: string) => { const strike = parseStrike(text); return strike === null ? text.trim() : String(strike); };
/** 「賣出跨式」, 「買進 PUT 價差」: the strategy and which side of it. */
export function comboTitle(id: ComboId, side: ComboSide): string {
  const { label } = comboStrategy(id);
  return `${side < 0 ? '賣出' : '買進'}${/^[A-Z]/.test(label) ? ' ' : ''}${label}`;
}

/** 「跨式 180」, 「勒式 175／185」: the strategy with its strikes, once it has them all. */
export function comboName(draft: ComboDraft): string {
  const strategy = comboStrategy(draft.id);
  const strikes = strategy.sameStrike ? draft.legs.slice(0, 1) : draft.legs;
  if (strikes.some((leg) => !leg.strike.trim())) return strategy.label;
  return `${strategy.label} ${strikes.map((leg) => strikeText(leg.strike)).join('／')}`;
}

const tag = new RegExp(`^【(${comboStrategies.map((strategy) => strategy.label).join('|')}) [^】]{1,60}】`);
/** The strategy a stored trade belongs to (「跨式」), read from the tag in its notes. */
export const comboLabelOf = (notes: string | null | undefined): string | null => tag.exec(notes ?? '')?.[1] ?? null;

export type ComboLegTrade = {
  type: 'Sell' | 'Buy'; event: 'PUT' | 'CALL'; strike: string; quantity: number;
  entryPrice: number; currentPrice: number; fees: number; collateral: number; notes: string;
};

/**
 * One trade per leg. Fees are divided evenly. Collateral goes to the sold legs only, evenly, so the position as a
 * whole ties up exactly that much; sold legs that need none (the bought ones cover them) count their own premium,
 * because a sold option without collateral would otherwise count its full strike value.
 */
export function comboTrades(draft: ComboDraft, side: ComboSide, options: { quantity: number; fees: number; notes: string }): ComboLegTrade[] | null {
  const legs: ReadonlyArray<ComboLeg> = comboLegs(draft, side);
  if (!priced(legs)) return null;
  const { quantity } = options;
  const fees = splitCents(options.fees, legs.length);
  const collateral = typedAmount(draft.collateral) ?? comboCollateral(legs, quantity) ?? 0;
  const shares = splitCents(collateral, legs.filter((leg) => leg.direction < 0).length || 1);
  const notes = [`【${comboName(draft)}】`, options.notes.trim()].filter(Boolean).join(' ').slice(0, 1000);
  return legs.map((leg, index) => ({
    type: leg.direction < 0 ? 'Sell' : 'Buy',
    event: leg.right === 'put' ? 'PUT' : 'CALL',
    strike: String(leg.strike),
    quantity,
    entryPrice: leg.entry,
    currentPrice: leg.current ?? leg.entry,
    fees: fees[index],
    collateral: leg.direction > 0 ? 0 : collateral > 0 ? shares.shift()! : Math.max(0.01, Math.round(leg.entry * OPTION_CONTRACT_SIZE * quantity * 100) / 100),
    notes,
  }));
}
