'use client';

import { cloneElement, isValidElement, memo, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactElement, ReactNode } from 'react';

/** Rows drawn at a time. In the desktop app the first ones fill the window and the others follow right after. */
const CHUNK = 30;
const FIRST_ON_DESK = 16;

type RenderRow<Item> = (item: Item) => ReactElement<{ children?: ReactNode }>;

function Rows<Item>({ items, renderRow }: { items: Item[]; renderRow: RenderRow<Item> }) {
  return <>{items.map(renderRow)}</>;
}
const Chunk = memo(Rows) as typeof Rows;

/** About how wide a piece of a cell's text is, in Latin letters. */
function textWidth(node: ReactNode): number {
  if (typeof node === 'string' || typeof node === 'number') return [...String(node)].reduce((width, letter) => width + (letter > '\u2e80' ? 2 : 1), 0);
  if (Array.isArray(node)) return node.reduce<number>((width, part) => width + textWidth(part), 0);
  return isValidElement<{ children?: ReactNode }>(node) ? textWidth(node.props.children) : 0;
}
const listOf = (node: ReactNode) => (Array.isArray(node) ? node.flat() : [node]) as ReactNode[];
/** The lines of a cell stand under each other: the longest one counts. */
const cellWidth = (cell: ReactNode) => isValidElement<{ children?: ReactNode }>(cell) ? Math.max(0, ...listOf(cell.props.children).map(textWidth)) : 0;

/** Of the rows after the first `drawn`, the ones that would make a column wider when they are drawn. Kept with the list, for the next time it is opened. */
const measured = new WeakMap<object, { columns: number; rows: unknown[] }>();
function widerRows<Item>(items: Item[], columns: number, drawn: number, renderRow: RenderRow<Item>): Item[] {
  const before = measured.get(items);
  if (before?.columns === columns) return before.rows as Item[];
  const widest: Array<{ width: number; row: number }> = [];
  items.forEach((item, row) => listOf(renderRow(item).props.children).forEach((cell, column) => {
    const width = cellWidth(cell);
    if (width > (widest[column]?.width ?? -1)) widest[column] = { width, row };
  }));
  const rows = [...new Set(widest.map((column) => column.row))].filter((row) => row >= drawn).map((row) => items[row]);
  measured.set(items, { columns, rows });
  return rows;
}

/**
 * The rows of a long table, a chunk at a time: a switch to it answers at once with the first ones, and the next
 * chunk is drawn as the reader comes near the end. Starts over whenever `resetKey` (filter, view, search) changes.
 * In the desktop app the rows with the longest figures are in the table from the start, without any height, so
 * that no column moves when the later rows arrive.
 */
export default function ProgressiveRows<Item>({ items, renderRow, resetKey, columns, desk }: { items: Item[]; renderRow: RenderRow<Item>; resetKey: string; columns: number; desk: boolean }) {
  const first = desk ? FIRST_ON_DESK : CHUNK;
  const [shown, setShown] = useState(1);
  const [drawnFor, setDrawnFor] = useState(resetKey);
  if (drawnFor !== resetKey) { setDrawnFor(resetKey); setShown(1); }
  const chunks = useMemo(() => {
    const out = [items.slice(0, first)];
    for (let from = first; from < items.length; from += CHUNK) out.push(items.slice(from, from + CHUNK));
    return out;
  }, [items, first]);
  const measure = () => ({ items, columns, rows: desk ? widerRows(items, columns, first, renderRow) : [] });
  const [wider, setWider] = useState(measure);
  if (wider.items !== items || wider.columns !== columns) setWider(measure());
  const visible = Math.min(shown, chunks.length);
  const moreRef = useRef<HTMLTableRowElement>(null);
  useEffect(() => {
    const more = moreRef.current;
    if (!more || visible >= chunks.length) return undefined;
    const observer = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) setShown((count) => count + 1); }, { root: desk ? more.closest('.page-frame') : null, rootMargin: '900px 0px' });
    observer.observe(more);
    return () => observer.disconnect();
  }, [visible, chunks.length, desk]);
  const rest = items.length - first - (visible - 1) * CHUNK;
  return <>
    {chunks.slice(0, visible).map((chunk, index) => <Chunk key={index} items={chunk} renderRow={renderRow} />)}
    {rest > 0 && <tr ref={moreRef} className="trade-rows-more"><td colSpan={columns}>還有 {rest} 筆，往下捲動繼續顯示</td></tr>}
    {rest > 0 && wider.rows.map((item, index) => cloneElement(renderRow(item) as ReactElement<Record<string, unknown>>, { key: `wide-${index}`, className: 'trade-row-sizer', 'data-trade-id': undefined, 'aria-hidden': true }))}
  </>;
}

const FIRST_HOLDINGS = 10;
/** The rows of a short list: in the desktop app a switch to it draws the ones that fill the window, and the others as soon as those are on the screen. */
export function RowsInTwoSteps({ rows, desk }: { rows: ReactElement[]; desk: boolean }) {
  const [all, setAll] = useState(!desk);
  useEffect(() => {
    if (all) return undefined;
    let next = 0;
    const frame = window.requestAnimationFrame(() => { next = window.setTimeout(() => setAll(true)); });
    return () => { window.cancelAnimationFrame(frame); window.clearTimeout(next); };
  }, [all]);
  return <>{all ? rows : rows.slice(0, FIRST_HOLDINGS)}</>;
}
