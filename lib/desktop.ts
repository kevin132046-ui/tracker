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

const blocks = (which = '*') => document.querySelectorAll<HTMLElement>(`.dashboard > ${which}`);
const outOfSight = (block: HTMLElement) => !block.offsetHeight;

// Kept outside the page component, like ActiveSection. <html data-desk-view> decides which blocks show
// (app/desktop.css), so it is set before anything scrolls to a block in the new view.
let nav = startNav;
const listeners = new Set<() => void>();
function setNav(next: typeof nav) {
  if (next === nav) return;
  nav = next;
  const entry = currentEntry(nav);
  document.documentElement.dataset.deskView = symbolOf(entry) ? 'stock' : entry;
  // The keyboard does not stay behind in the view that is left.
  const focused = document.activeElement;
  if (focused instanceof HTMLElement && focused.closest('.dashboard')) focused.blur();
  blocks('[inert]').forEach((block) => { block.inert = false; });
  // Just before the new view is drawn: asking for sizes here would lay the page out once now and once more for React's changes.
  window.requestAnimationFrame(() => {
    document.querySelector('.page-frame')?.scrollTo({ top: 0 });
    blocks().forEach((block) => { block.ariaHidden = outOfSight(block) ? 'true' : null; });
    keepNext();
  });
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

/** Drops the step that is waiting its turn; there is never more than one. */
let dropStep = () => {};
const keepLater = (delay: number) => { dropStep(); const id = window.setTimeout(keepNext, delay); dropStep = () => window.clearTimeout(id); };
/** Marks the blocks data-kept while nothing else is going on: one at a time, each drawn before the next. */
function keepNext() {
  dropStep();
  const id = window.requestIdleCallback(() => {
    if (document.documentElement.dataset.wafuIntro) return keepLater(500);
    const [block] = blocks(':not([data-kept])');
    if (!block) return;
    block.ariaHidden = outOfSight(block) ? 'true' : null;
    block.dataset.kept = '';
    const frame = window.requestAnimationFrame(keepNext);
    dropStep = () => window.cancelAnimationFrame(frame);
  });
  dropStep = () => window.cancelIdleCallback(id);
}
/** For a page that is about to change its width: only what is in sight follows, the rest afterwards. */
export const dropViews = () => blocks('[data-kept]').forEach((block) => { delete block.dataset.kept; });
/**
 * Keeps the views that are out of sight laid out (app/desktop.css), so that the first look at each is as quick as
 * the next ones; laid out again some time after the page has a new width.
 */
export function keepViews() {
  let width = 0;
  const watch = new ResizeObserver(([page]) => {
    if (page.contentRect.width === width) return;
    width = page.contentRect.width;
    dropViews();
    keepLater(400);
  });
  const page = document.querySelector('.dashboard');
  if (page) watch.observe(page);
  return () => { watch.disconnect(); dropStep(); };
}
/** The Tab key passes over the views that are out of sight. Asked for with the key: it restyles all there is in them. */
export const fenceViews = () => blocks().forEach((block) => { const out = outOfSight(block); if (block.inert !== out) block.inert = out; });

/** ⌘ on a Mac, Ctrl elsewhere, for the shortcuts printed in menus. */
export const shortcut = (key: string) => window.optionflowDesktop?.platform === 'darwin' ? `⌘${key}`.replace('⌘Alt+', '⌥⌘') : `Ctrl+${key}`;
