import { useSyncExternalStore } from 'react';
import { currentEntry, startNav, stepNav, symbolOf, viewOfSection, visitEntry } from '@/lib/desk-nav';

/** What desktop/preload.cjs gives the page; missing on the website. */
type DesktopBridge = { platform: string; run: (command: string) => void };
declare global { interface Window { optionflowDesktop?: DesktopBridge } }

export const isDesktop = () => typeof window !== 'undefined' && Boolean(window.optionflowDesktop);
export const runDesktop = (command: string) => window.optionflowDesktop?.run(command);

const never = () => () => {};
/** True in the desktop app; false on the website and in the server's HTML. */
export const useDesktop = () => useSyncExternalStore(never, isDesktop, () => false);

// Kept outside the page component, like ActiveSection. <html data-desk-view> decides which blocks show
// (app/desktop.css), so it is set before anything scrolls to a block in the new view.
let nav = startNav;
const listeners = new Set<() => void>();
function setNav(next: typeof nav) {
  if (next === nav) return;
  nav = next;
  const entry = currentEntry(nav);
  document.documentElement.dataset.deskView = symbolOf(entry) ? 'stock' : entry;
  document.querySelector('.page-frame')?.scrollTo({ top: 0 });
  listeners.forEach((listener) => listener());
}
export const visitDesk = (entry: string) => setNav(visitEntry(nav, entry));
export const deskEntry = () => currentEntry(nav);
/** Back or forward; returns the entry now shown. */
export function stepDesk(step: -1 | 1) { setNav(stepNav(nav, step)); return currentEntry(nav); }

const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export const useDeskNav = () => useSyncExternalStore(subscribe, () => nav, () => startNav);

/** Brings a block of the page into view: scrolls to it, after switching to its view in the desktop app. */
export function revealSection(id: string, behavior: ScrollBehavior = 'auto') {
  if (isDesktop() && viewOfSection[id]) visitDesk(viewOfSection[id]);
  window.requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior, block: 'start' }));
}

/** ⌘ on a Mac, Ctrl elsewhere, for the shortcuts printed in menus. */
export const shortcut = (key: string) => window.optionflowDesktop?.platform === 'darwin' ? `⌘${key}`.replace('⌘Alt+', '⌥⌘') : `Ctrl+${key}`;
