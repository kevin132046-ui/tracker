'use client';

import type { MouseEvent as ReactMouseEvent, ReactNode } from 'react';
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import type { ListPick } from '@/lib/desk-nav';
import { pickRow } from '@/lib/desk-nav';

/** The width these columns turned out to need, so that a list opened again folds before it is laid out. */
const needed = new Map<string, number>();

/**
 * 交易明細 as a macOS list: click to select (Shift for a range, Ctrl/⌘ to add), arrow keys to move,
 * Enter or a double click to edit, Space for a quick look, Delete to remove, right click for more.
 * The selection is painted straight onto the rows (tr[data-trade-id]), so moving through a long list
 * does not re-render the whole page.
 */
export default function DeskTradeList({ order, columns, onEdit, onLook, onDelete, onCopy, onMenu, onCount, children }: {
  order: number[];
  /** The columns on show, as one string: the width they need is measured again when it changes. */
  columns: string;
  onEdit: (id: number) => void;
  onLook: (id: number) => void;
  onDelete: (ids: number[]) => void;
  onCopy: (ids: number[]) => void;
  onMenu: (ids: number[], x: number, y: number) => void;
  onCount: (count: number) => void;
  children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const pick = useRef<ListPick>({ selected: new Set(), anchor: null, head: null });

  const paint = useCallback(() => {
    root.current?.querySelectorAll<HTMLElement>('tr[data-trade-id]').forEach((row) => {
      const on = pick.current.selected.has(Number(row.dataset.tradeId));
      if ((row.getAttribute('aria-selected') === 'true') !== on) row.setAttribute('aria-selected', String(on));
    });
  }, []);
  // Rows that left the list (a filter, a deletion) leave the selection too.
  useLayoutEffect(() => {
    const present = new Set(order);
    const kept = [...pick.current.selected].filter((id) => present.has(id));
    if (kept.length !== pick.current.selected.size) {
      const { anchor, head } = pick.current;
      pick.current = { selected: new Set(kept), anchor: anchor !== null && present.has(anchor) ? anchor : null, head: head !== null && present.has(head) ? head : null };
      onCount(kept.length);
    }
    paint();
  });
  // Long lists add their rows a chunk at a time while scrolling.
  useEffect(() => {
    const body = root.current?.querySelector('tbody');
    if (!body) return;
    const observer = new MutationObserver(paint);
    observer.observe(body, { childList: true });
    return () => observer.disconnect();
  }, [paint]);
  useEffect(() => () => onCount(0), [onCount]);
  // Columns that do not fit fold onto lines (data-fold, app/desktop.css) instead of scrolling sideways.
  useLayoutEffect(() => {
    const list = root.current;
    const table = list?.querySelector('table');
    if (!list || !table) return;
    const fit = () => {
      const room = list.clientWidth;
      if (!room) return;
      const folded = list.dataset.fold !== undefined;
      if (room < (needed.get(columns) ?? 0)) { if (!folded) list.dataset.fold = ''; return; }
      if (folded) delete list.dataset.fold;
      if (table.offsetWidth > room) {
        needed.set(columns, table.offsetWidth);
        list.dataset.fold = '';
      }
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(list);
    watch.observe(table);
    return () => { watch.disconnect(); delete list.dataset.fold; };
  }, [columns]);

  const select = (next: ListPick) => { pick.current = next; paint(); onCount(next.selected.size); };
  const chosen = () => order.filter((id) => pick.current.selected.has(id));
  const rowId = (target: EventTarget) => {
    const row = (target as Element).closest<HTMLElement>('tr[data-trade-id]');
    return row ? Number(row.dataset.tradeId) : null;
  };
  // Buttons and fields inside a row keep working; the symbol is a button on the website, here it is part of the row.
  const control = (target: EventTarget) => (target as Element).closest('button:not(.symbol-cell-button), input, select, textarea, a');

  const onClickCapture = (event: ReactMouseEvent) => {
    const id = rowId(event.target);
    if (id === null || control(event.target)) return;
    event.preventDefault();
    event.stopPropagation();
    root.current?.focus({ preventScroll: true });
    if (event.detail > 1) return;
    select(pickRow(pick.current, order, id, event.shiftKey ? 'range' : event.ctrlKey || event.metaKey ? 'toggle' : 'one'));
  };

  return <div
    className="table-wrap desk-list"
    ref={root}
    tabIndex={0}
    role="group"
    aria-label="交易明細"
    onClickCapture={onClickCapture}
    onDoubleClick={(event) => { const id = rowId(event.target); if (id !== null && !control(event.target)) onEdit(id); }}
    onContextMenu={(event) => {
      const id = rowId(event.target);
      if (id === null || (event.target as Element).closest('input')) return;
      event.preventDefault();
      root.current?.focus({ preventScroll: true });
      if (!pick.current.selected.has(id)) select(pickRow(pick.current, order, id, 'one'));
      onMenu(chosen(), event.clientX, event.clientY);
    }}
    onKeyDown={(event) => {
      if (event.target !== event.currentTarget) return;
      const ids = chosen();
      const command = event.ctrlKey || event.metaKey;
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const at = pick.current.head === null ? -1 : order.indexOf(pick.current.head);
        const next = order[at < 0 ? 0 : Math.max(0, Math.min(order.length - 1, at + (event.key === 'ArrowDown' ? 1 : -1)))];
        if (next === undefined) return;
        select(pickRow(pick.current, order, next, event.shiftKey ? 'range' : 'one'));
        root.current?.querySelector(`tr[data-trade-id="${next}"]`)?.scrollIntoView({ block: 'nearest' });
      } else if (command && event.key.toLowerCase() === 'a') {
        event.preventDefault();
        select({ selected: new Set(order), anchor: order[0] ?? null, head: order.at(-1) ?? null });
      } else if (command && event.key.toLowerCase() === 'c' && ids.length) {
        event.preventDefault();
        onCopy(ids);
      } else if (!command && ids.length) {
        const head = pick.current.head !== null && pick.current.selected.has(pick.current.head) ? pick.current.head : ids[0];
        if (event.key === 'Enter') { event.preventDefault(); onEdit(head); }
        else if (event.key === ' ') { event.preventDefault(); onLook(head); }
        else if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); onDelete(ids); }
      }
    }}
  >{children}</div>;
}
