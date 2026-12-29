import type { PointerEvent as ReactPointerEvent } from 'react';

/** Desktop app: 設定 is a small window; dragging its title moves it (kept inside the page). */
export function dragSettings(event: ReactPointerEvent<HTMLElement>) {
  if (event.button || (event.target as Element).closest('button')) return;
  const panel = event.currentTarget.parentElement;
  if (!panel) return;
  const root = document.documentElement;
  const box = panel.getBoundingClientRect();
  const offset = (name: string) => Number.parseFloat(root.style.getPropertyValue(name)) || 0;
  const startX = offset('--desk-set-x'), startY = offset('--desk-set-y');
  const from = { x: event.clientX, y: event.clientY };
  const within = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
  const move = (now: PointerEvent) => {
    const dx = within(now.clientX - from.x, 100 - box.right, window.innerWidth - 100 - box.left);
    const dy = within(now.clientY - from.y, 52 - box.top, window.innerHeight - 60 - box.top);
    root.style.setProperty('--desk-set-x', `${startX + dx}px`);
    root.style.setProperty('--desk-set-y', `${startY + dy}px`);
  };
  const stop = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', stop); };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', stop);
}
