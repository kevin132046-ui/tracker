import type { PointerEvent as ReactPointerEvent } from 'react';

/** Where 設定 was left, in the window's pixels; it opens there again until the app is closed. */
const place = { x: 0, y: 0 };
// 文字大小 enlarges the panel (--z), and with it the distance it is moved by.
const put = (panel: HTMLElement) => { panel.style.translate = `calc(${place.x}px / var(--z)) calc(${place.y}px / var(--z))`; };

/** Desktop app, ref of the 設定 window: opens where it was left. */
export const placeSettings = (panel: HTMLElement | null) => { if (panel) put(panel); };

/** Desktop app: 設定 is a small window; dragging its title moves it (kept inside the page). */
export function dragSettings(event: ReactPointerEvent<HTMLElement>) {
  if (event.button || (event.target as Element).closest('button')) return;
  const panel = event.currentTarget.parentElement;
  if (!panel) return;
  const box = panel.getBoundingClientRect();
  const start = { ...place };
  const from = { x: event.clientX, y: event.clientY };
  const within = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
  // Its own layer while it moves, so nothing is laid out or painted again.
  panel.style.willChange = 'translate';
  const move = (now: PointerEvent) => {
    place.x = start.x + within(now.clientX - from.x, 100 - box.right, window.innerWidth - 100 - box.left);
    place.y = start.y + within(now.clientY - from.y, 52 - box.top, window.innerHeight - 60 - box.top);
    put(panel);
  };
  const stop = () => {
    panel.style.willChange = '';
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', stop);
    window.removeEventListener('pointercancel', stop);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', stop);
  window.addEventListener('pointercancel', stop);
}
