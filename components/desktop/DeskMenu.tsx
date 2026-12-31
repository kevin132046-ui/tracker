'use client';

import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react';
import { useEffect, useLayoutEffect, useRef } from 'react';
import Icon from '@/components/Icon';

export type DeskMenuItem =
  | { kind?: 'item'; label: string; keys?: string; run: () => void; disabled?: boolean; checked?: boolean }
  | { kind: 'line' }
  | { kind: 'title'; label: string }
  | { kind: 'custom'; id: string; render: (close: () => void) => ReactNode };
export type DeskMenuState = { x: number; y: number; alignRight?: boolean; items: DeskMenuItem[] };

/** A macOS-style menu at a point: arrow keys, Enter, Esc, and a click elsewhere closes it. */
export default function DeskMenu({ x, y, alignRight, items, onClose }: DeskMenuState & { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const back = useRef<Element | null>(null);

  useLayoutEffect(() => {
    const menu = ref.current;
    if (!menu) return;
    const { width, height } = menu.getBoundingClientRect();
    menu.style.left = `${Math.max(8, Math.min(alignRight ? x - width : x, window.innerWidth - width - 8))}px`;
    menu.style.top = `${Math.max(8, Math.min(y, window.innerHeight - height - 8))}px`;
  }, [alignRight, items, x, y]);
  useEffect(() => {
    back.current = document.activeElement;
    ref.current?.focus({ preventScroll: true });
    const outside = (event: PointerEvent) => { if (!ref.current?.contains(event.target as Node)) onClose(); };
    document.addEventListener('pointerdown', outside, true);
    window.addEventListener('blur', onClose);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      window.removeEventListener('blur', onClose);
      // Back to the list or button it came from, unless the command moved the focus itself.
      if (document.activeElement === document.body && back.current instanceof HTMLElement) back.current.focus({ preventScroll: true });
    };
  }, [onClose]);

  const onKeyDown = (event: ReactKeyboardEvent) => {
    event.stopPropagation();
    if (event.key === 'Escape' || event.key === 'Tab') { event.preventDefault(); onClose(); return; }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const buttons = [...(ref.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])];
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const next = event.key === 'ArrowDown' ? at + 1 : at < 0 ? buttons.length - 1 : at - 1;
    buttons[(next + buttons.length) % buttons.length]?.focus();
  };

  return <div className="desk-menu" role="menu" tabIndex={-1} ref={ref} onKeyDown={onKeyDown} onContextMenu={(event) => event.preventDefault()}>
    {items.map((item, index) => item.kind === 'line' ? <hr key={index} />
      : item.kind === 'title' ? <h4 key={index}>{item.label}</h4>
        : item.kind === 'custom' ? <div key={item.id}>{item.render(onClose)}</div>
          : <button key={index} type="button" role={item.checked === undefined ? 'menuitem' : 'menuitemradio'} aria-checked={item.checked} disabled={item.disabled} onClick={() => { onClose(); item.run(); }}>
            <i aria-hidden="true">{item.checked && <Icon name="check" />}</i><span>{item.label}</span>{item.keys && <kbd>{item.keys}</kbd>}
          </button>)}
  </div>;
}
