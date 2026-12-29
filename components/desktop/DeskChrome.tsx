'use client';

import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import DeskMenu from '@/components/desktop/DeskMenu';
import type { DeskMenuItem, DeskMenuState } from '@/components/desktop/DeskMenu';
import WindowLights from '@/components/desktop/WindowLights';
import SearchInput from '@/components/wafu/SearchInput';
import type { DeskView } from '@/lib/desk-nav';
import { currentEntry, deskViews, symbolOf } from '@/lib/desk-nav';
import { deskEntry, runDesktop, shortcut, stepDesk, useDeskNav } from '@/lib/desktop';
import { toggle as toggleMusic, useMusic } from '@/lib/wafu/music';

const icons = {
  sidebar: <><rect x="2" y="3" width="13" height="11" rx="2" /><path d="M6.5 3v11" /></>,
  back: <path d="m10.500 3.500-5 5 5 5" />,
  forward: <path d="m6.500 3.500 5 5-5 5" />,
  refresh: <><path d="M14 8.500a5.500 5.500 0 1 1-1.700-4" /><path d="M14 2v3.500h-3.500" /></>,
  add: <path d="M8.500 3v11M3 8.500h11" />,
  more: <><circle cx="8.500" cy="8.500" r="6" /><path d="M5.800 8.500h.01M8.500 8.500h.01M11.200 8.500h.01" strokeWidth="2" /></>,
  ai: <path d="M8.500 2.500 10 7l4.500 1.500L10 10l-1.500 4.500L7 10 2.500 8.500 7 7Z" />,
  search: <><circle cx="7.500" cy="7.500" r="4.500" /><path d="m11 11 3.500 3.500" /></>,
  settings: <><path d="M7.33 3.64 7.51 1.87 9.49 1.87 9.67 3.64 11.11 4.24 12.49 3.11 13.89 4.51 12.76 5.89 13.36 7.33 15.13 7.51 15.13 9.49 13.36 9.67 12.76 11.11 13.89 12.49 12.49 13.89 11.11 12.76 9.67 13.36 9.49 15.13 7.51 15.13 7.33 13.36 5.89 12.76 4.51 13.89 3.11 12.49 4.24 11.11 3.64 9.67 1.87 9.49 1.87 7.51 3.64 7.33 4.24 5.89 3.11 4.51 4.51 3.11 5.89 4.24Z" /><circle cx="8.500" cy="8.500" r="2.100" /></>,
  overview: <><rect x="2.500" y="2.500" width="5" height="5" rx="1" /><rect x="9.500" y="2.500" width="5" height="5" rx="1" /><rect x="2.500" y="9.500" width="5" height="5" rx="1" /><rect x="9.500" y="9.500" width="5" height="5" rx="1" /></>,
  positions: <path d="M6 4h9M6 8.500h9M6 13h9M2.500 4h.01M2.500 8.500h.01M2.500 13h.01" />,
  returns: <path d="M2.500 13 6.500 8l3 2.500 5-7M11 3.500h3.500V7" />,
  market: <path d="M2 9h3l2-5 3 9 2-4h3" />,
  risk: <path d="M8.500 2 14 4.500v4c0 3.200-2.300 5.300-5.500 6.500C5.300 13.800 3 11.700 3 8.500v-4Z" />,
  broker: <path d="M2.500 7 8.500 3l6 4ZM4 7.500V13M8.500 7.500V13M13 7.500V13M2.500 14.500h12" />,
};
const Icon = ({ name }: { name: keyof typeof icons }) => <svg className="desk-icon" viewBox="0 0 17 17" aria-hidden="true">{icons[name]}</svg>;

const sidebarKey = 'optionflow-desk-sidebar';
/** --desk-side in app/desktop.css. */
const sidebarWidth = 256;
const dialogs = '.modal-backdrop, .confirm-backdrop, .settings-backdrop, .wafu-assistant-backdrop, [class*="modalBackdrop"]';
const popover = ':is([aria-haspopup], [role="combobox"])[aria-expanded="true"]';
/** The window Esc is meant for; none while an open list, calendar or the notices take the key. */
function topWindow() {
  const top = [...document.querySelectorAll<HTMLElement>(dialogs)].sort((a, b) => Number(getComputedStyle(a).zIndex) - Number(getComputedStyle(b).zIndex)).at(-1) ?? null;
  return document.querySelector(`.desk-toolbar ${popover}`) || top?.querySelector(popover) ? null : top;
}
// 設定 and AI 助理 are side windows; the others block the page until they are answered.
const blocking = () => Boolean(document.querySelector('.modal-backdrop, .confirm-backdrop, [class*="modalBackdrop"], html[data-wafu-intro]'));
const editing = (target: EventTarget | null) => target instanceof Element && Boolean(target.closest('input, textarea, select, [contenteditable="true"]'));

/** A stock held (or held only through options): price and today's change, a fraction; null before the first quote. */
export type DeskStock = { symbol: string; option: boolean; company: string; price: string; change: number | null; chart: ReactNode };
export type DeskActions = {
  open: (entry: string) => void;
  add: () => void;
  importTrades: () => void;
  exportTrades: () => void;
  manualQuotes: () => void;
  reconcile: () => void;
  digest: (() => void) | null;
  columns: (() => void) | null;
  refresh: () => void;
  background: () => void;
  settings: () => void;
  assistant: (() => void) | null;
  undo: () => void;
  stockMenu: (symbol: string) => DeskMenuItem[];
};

/**
 * The desktop app's frame (the website never renders it): sidebar, toolbar with the window's title, the
 * 「⋯」 menu and the keyboard shortcuts, working like a macOS app. The blocks themselves are the site's own;
 * app/desktop.css shows the ones that belong to the current view.
 */
export default function DeskChrome({ actions, stocks, broker, subtitle, companyOf, query, onQuery, refreshing, assistantOpen, status, notices, menu, setMenu }: {
  actions: DeskActions;
  stocks: DeskStock[];
  broker: boolean;
  /** Under the title of 持倉: how many rows are listed and selected. */
  subtitle: string;
  companyOf: (symbol: string) => string;
  query: string;
  onQuery: (value: string) => void;
  refreshing: boolean;
  assistantOpen: boolean;
  status: ReactNode;
  notices: ReactNode;
  menu: DeskMenuState | null;
  setMenu: (menu: DeskMenuState | null) => void;
}) {
  const nav = useDeskNav();
  const entry = currentEntry(nav);
  const symbol = symbolOf(entry);
  const music = useMusic();
  const [sidebar, setSidebar] = useState(() => { try { return window.localStorage.getItem(sidebarKey) !== 'off'; } catch { return true; } });
  const closeMenu = useCallback(() => setMenu(null), [setMenu]);
  const views = deskViews.filter(([id]) => id !== 'broker' || broker);

  const toggleSidebar = useCallback(() => setSidebar((current) => {
    try { window.localStorage.setItem(sidebarKey, current ? 'off' : 'on'); } catch { /* this visit only */ }
    return !current;
  }), []);
  // The page is laid out once, at its new width, and then slides there with the sidebar.
  const shownSidebar = useRef(sidebar);
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (sidebar) delete root.dataset.deskSidebar; else root.dataset.deskSidebar = 'off';
    if (shownSidebar.current === sidebar) return;
    shownSidebar.current = sidebar;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.querySelectorAll('.page-frame, .desk-lead').forEach((part) => part.animate({ translate: [`${sidebar ? -sidebarWidth : sidebarWidth}px 0`, '0 0'] }, { duration: 220, easing: 'cubic-bezier(.2, .8, .2, 1)' }));
  }, [sidebar]);
  // The window's buttons and selections go grey while another window is in front.
  useEffect(() => {
    const root = document.documentElement;
    const mark = () => { if (document.hasFocus()) delete root.dataset.deskBlur; else root.dataset.deskBlur = '1'; };
    window.addEventListener('focus', mark);
    window.addEventListener('blur', mark);
    return () => { window.removeEventListener('focus', mark); window.removeEventListener('blur', mark); };
  }, []);

  const step = (direction: -1 | 1) => { const before = deskEntry(); const after = stepDesk(direction); if (after !== before) actions.open(after); };
  const focusSearch = () => { const field = document.querySelector<HTMLInputElement>('.desk-search input'); field?.focus(); field?.select(); };

  // Always the latest actions, with one listener for the life of the window.
  const escaping = useRef<HTMLElement | null>(null);
  const onKey = useRef<(event: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    onKey.current = (event) => {
      if (event.defaultPrevented) return;
      if (event.key === 'Escape') {
        // The topmost window closes, exactly as a click beside it does (a busy one stays), unless it closed itself.
        const top = escaping.current;
        if (top) { if (top.isConnected) top.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); }
        else if (editing(event.target) && (event.target as Element).closest('.desk-search')) { onQuery(''); (event.target as HTMLElement).blur(); }
        return;
      }
      if (!(event.ctrlKey || event.metaKey) || blocking()) return;
      const key = event.key.toLowerCase();
      if (event.altKey) { if (event.code === 'KeyS') { event.preventDefault(); toggleSidebar(); } return; }
      if (event.shiftKey) return;
      const view = views[Number(key) - 1];
      const run = view ? () => actions.open(view[0]) : ({
        n: actions.add, o: actions.importTrades, e: actions.exportTrades, r: actions.refresh, f: focusSearch, ',': actions.settings,
        '[': () => step(-1), ']': () => step(1), ...(editing(event.target) ? {} : { z: actions.undo }),
      } as Record<string, () => void>)[key];
      if (!run) return;
      event.preventDefault();
      run();
    };
  });
  useEffect(() => {
    // Decided before anything else hears the key: a dialog that closes itself must not take the one below along.
    const aim = (event: KeyboardEvent) => { if (event.key === 'Escape') escaping.current = topWindow(); };
    const listen = (event: KeyboardEvent) => onKey.current(event);
    window.addEventListener('keydown', aim, true);
    window.addEventListener('keydown', listen);
    return () => { window.removeEventListener('keydown', aim, true); window.removeEventListener('keydown', listen); };
  }, []);

  const language = (id: string) => window.dispatchEvent(new CustomEvent('optionflow-language', { detail: id }));
  const openMore = (button: HTMLElement) => {
    const box = button.getBoundingClientRect();
    const spoken = document.documentElement.lang;
    setMenu({ x: box.right, y: box.bottom + 6, alignRight: true, items: [
      { kind: 'title', label: '檔案' },
      { label: '新增交易…', keys: shortcut('N'), run: actions.add },
      { label: '匯入…', keys: shortcut('O'), run: actions.importTrades },
      { label: '匯出 CSV', keys: shortcut('E'), run: actions.exportTrades },
      { label: '手動報價…', run: actions.manualQuotes },
      { label: '整理選擇權紀錄…', run: actions.reconcile },
      ...(actions.digest ? [{ label: '每日彙總…', run: actions.digest }] : []),
      { kind: 'line' },
      { kind: 'title', label: '顯示方式' },
      ...(actions.columns ? [{ label: '挑選表格欄位…', run: actions.columns }] : []),
      { label: sidebar ? '隱藏側邊欄' : '顯示側邊欄', keys: shortcut('Alt+S'), run: toggleSidebar },
      { label: '更新報價', keys: shortcut('R'), run: actions.refresh, disabled: refreshing },
      { label: '放大', keys: shortcut('+'), run: () => runDesktop('zoom-in') },
      { label: '縮小', keys: shortcut('-'), run: () => runDesktop('zoom-out') },
      { label: '實際大小', keys: shortcut('0'), run: () => runDesktop('zoom-reset') },
      { label: '換背景圖片…', run: actions.background },
      ...(music.tracks.length ? [{ label: music.playing ? '暫停音樂' : '播放音樂', run: toggleMusic }] : []),
      { kind: 'line' },
      { label: '中文', checked: spoken.startsWith('zh'), run: () => language('zh-TW') },
      { label: '日本語', checked: spoken.startsWith('ja'), run: () => language('ja-JP') },
      { label: 'English', checked: spoken.startsWith('en'), run: () => language('en') },
      { kind: 'line' },
      { label: '開啟資料資料夾', run: () => runDesktop('open-data') },
      { label: '開啟記錄檔資料夾', run: () => runDesktop('open-logs') },
      { label: '關於 OptionFlow', run: () => runDesktop('about') },
      { kind: 'line' },
      { label: '設定…', keys: shortcut(','), run: actions.settings },
    ] });
  };

  const onSidebarKey = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button')];
    const next = buttons[buttons.indexOf(event.target as HTMLButtonElement) + (event.key === 'ArrowDown' ? 1 : -1)];
    event.preventDefault();
    next?.focus();
    next?.click();
  };
  const title = symbol ?? deskViews.find(([id]) => id === entry as DeskView)?.[1] ?? '';

  return <>
    <aside className="desk-sidebar">
      <div className="desk-sidebar-bar"><b>OptionFlow</b><button type="button" className="desk-tool" title="隱藏側邊欄" aria-label="隱藏側邊欄" onClick={toggleSidebar}><Icon name="sidebar" /></button></div>
      <nav aria-label="側邊欄" onKeyDown={onSidebarKey}>
        <h3>投資組合</h3>
        {views.map(([id, label]) => <button key={id} type="button" aria-current={entry === id ? 'page' : undefined} onClick={() => actions.open(id)}><Icon name={id} /><span>{label}</span></button>)}
        {stocks.length > 0 && <h3>個股</h3>}
        {stocks.map((stock) => <button key={stock.symbol} type="button" className="desk-stock" aria-current={symbol === stock.symbol ? 'page' : undefined} onClick={() => actions.open(`$${stock.symbol}`)} onContextMenu={(event) => { event.preventDefault(); setMenu({ x: event.clientX, y: event.clientY, items: actions.stockMenu(stock.symbol) }); }}>
          <span><b>{stock.symbol}</b><small>{stock.option ? '選擇權' : stock.company}</small></span>
          <i className="desk-spark">{stock.chart}</i>
          <span className="desk-price"><b>{stock.price || '—'}</b><small className={stock.change === null ? '' : stock.change >= 0 ? 'positive' : 'negative'}>{stock.change === null ? '—' : `${stock.change >= 0 ? '+' : '−'}${Math.abs(stock.change * 100).toFixed(2)}%`}</small></span>
        </button>)}
      </nav>
      <div className="desk-foot">
        <button type="button" className="desk-tool" title="設定" aria-label="設定" aria-haspopup="dialog" onClick={actions.settings}><Icon name="settings" /></button>
        <div className="desk-status">{status}</div>
      </div>
    </aside>
    <header className="desk-toolbar" onDoubleClick={(event) => { if (event.target === event.currentTarget) runDesktop('maximize'); }}>
      <div className="desk-lead">
        {!sidebar && <button type="button" className="desk-tool" title="顯示側邊欄" aria-label="顯示側邊欄" onClick={toggleSidebar}><Icon name="sidebar" /></button>}
        <button type="button" className="desk-tool" title="上一頁" aria-label="上一頁" disabled={nav.index === 0} onClick={() => step(-1)}><Icon name="back" /></button>
        <button type="button" className="desk-tool" title="下一頁" aria-label="下一頁" disabled={nav.index >= nav.entries.length - 1} onClick={() => step(1)}><Icon name="forward" /></button>
        <div className="desk-title"><b>{title}</b>{(symbol ? companyOf(symbol) : entry === 'positions' ? subtitle : '') && <span>{symbol ? companyOf(symbol) : subtitle}</span>}</div>
      </div>
      <button type="button" className={`desk-tool ${refreshing ? 'is-busy' : ''}`} title="更新報價" aria-label="更新報價" disabled={refreshing} onClick={actions.refresh}><Icon name="refresh" /></button>
      <button type="button" className="desk-tool" title="新增交易" aria-label="新增交易" onClick={actions.add}><Icon name="add" /></button>
      {notices}
      {actions.assistant && <button type="button" className={`desk-tool ${assistantOpen ? 'is-on' : ''}`} title="AI 助理" aria-label="AI 助理" aria-pressed={assistantOpen} onClick={actions.assistant}><Icon name="ai" /></button>}
      <label className="desk-search"><Icon name="search" /><SearchInput value={query} onChange={onQuery} placeholder="搜尋" label="搜尋交易" /></label>
      <button type="button" className="desk-tool" title="選單" aria-label="選單" aria-haspopup="menu" onClick={(event) => openMore(event.currentTarget)}><Icon name="more" /></button>
    </header>
    <WindowLights openMenu={setMenu} />
    {menu && <DeskMenu {...menu} onClose={closeMenu} />}
  </>;
}
