/**
 * Where the desktop app is: one view at a time, with back and forward as in a macOS app. An entry is a
 * view id, or `$SYMBOL` for a stock's own page. Plain data, so it can be tested without a browser.
 */
export type DeskView = 'overview' | 'positions' | 'returns' | 'market' | 'risk' | 'broker';
export type DeskNav = { entries: string[]; index: number };

export const deskViews: ReadonlyArray<readonly [DeskView, string]> = [
  ['overview', '總覽'], ['positions', '持倉'], ['returns', '收益'], ['market', '市場'], ['risk', '風險'], ['broker', '跨券商'],
];

/** The view that shows a section of the page (the website scrolls to it instead). */
export const viewOfSection: Record<string, DeskView> = {
  overview: 'overview', allocation: 'overview', positions: 'positions', returns: 'returns', 'six-metrics': 'returns',
  'market-regime': 'market', exposure: 'risk', 'broker-hub': 'broker',
};

export const startNav: DeskNav = { entries: ['overview'], index: 0 };
export const currentEntry = (nav: DeskNav) => nav.entries[nav.index];
export const symbolOf = (entry: string) => entry.startsWith('$') ? entry.slice(1) : null;

const longest = 60;
/** Goes to an entry and drops what was ahead; the current one again changes nothing. */
export function visitEntry(nav: DeskNav, entry: string): DeskNav {
  if (currentEntry(nav) === entry) return nav;
  const entries = [...nav.entries.slice(0, nav.index + 1), entry].slice(-longest);
  return { entries, index: entries.length - 1 };
}
export function stepNav(nav: DeskNav, step: -1 | 1): DeskNav {
  const index = nav.index + step;
  return index < 0 || index >= nav.entries.length ? nav : { ...nav, index };
}

/** The rows selected after a click or an arrow key on a list: plain, Ctrl/⌘ (toggle) or Shift (range). */
export type ListPick = { selected: ReadonlySet<number>; anchor: number | null; head: number | null };
export function pickRow(current: ListPick, order: readonly number[], id: number, how: 'one' | 'toggle' | 'range'): ListPick {
  if (how === 'toggle') {
    const selected = new Set(current.selected);
    if (!selected.delete(id)) selected.add(id);
    return { selected, anchor: id, head: id };
  }
  const from = current.anchor === null ? -1 : order.indexOf(current.anchor);
  if (how === 'range' && from >= 0) {
    const to = order.indexOf(id);
    return { selected: new Set(order.slice(Math.min(from, to), Math.max(from, to) + 1)), anchor: current.anchor, head: id };
  }
  return { selected: new Set([id]), anchor: id, head: id };
}
