'use client';

import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import Icon from '@/components/Icon';
import { useDesktop } from '@/lib/desktop';

export type ResearchTab = 'technical' | 'fundamentals' | 'dcf' | 'lots';
/** A holding in the chip row: stocks show their P&L %; cash and option-only positions cannot be opened. */
export type ResearchChip = { symbol: string; kind: 'stock' | 'option' | 'cash'; roc: number };
const tabs: ReadonlyArray<readonly [ResearchTab, string]> = [['technical', '技術面'], ['fundamentals', '基本面'], ['dcf', 'DCF 估值'], ['lots', '購買紀錄']];

/**
 * 個股研究 / 銘柄リサーチ (from the prototype): one stock's technical view, fundamentals, DCF valuation and
 * purchase lots in a drawer from the right (full screen on phones), over the page. The content is
 * the site's own panels with live data; the drawer only frames and switches them.
 */
export default function ResearchDrawer({ symbol, company, summary, tab, onTab, onClose, chips = [], onSymbol, children }: {
  symbol: string;
  company: string;
  /** One line under the title: holding, average cost, unrealised P&L (already formatted). */
  summary: Array<{ text: string; tone?: 'positive' | 'negative' }>;
  tab: ResearchTab;
  onTab: (tab: ResearchTab) => void;
  onClose: () => void;
  /** Every holding as a chip row (from the prototype); picking a stock keeps the open tab. */
  chips?: ResearchChip[];
  onSymbol?: (symbol: string) => void;
  children: ReactNode;
}) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  // In the desktop app this is a page of the window, not a drawer over one.
  const desktop = useDesktop();
  useEffect(() => { if (!desktop) closeRef.current?.focus({ preventScroll: true }); }, [desktop]);
  useEffect(() => { bodyRef.current?.scrollTo({ top: 0 }); }, [tab, symbol]);
  useEffect(() => {
    if (desktop) return;
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape' && !event.defaultPrevented) onClose(); };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [desktop, onClose]);
  // The page behind stays put while the drawer scrolls.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.researchOpen = '1';
    return () => { delete root.dataset.researchOpen; };
  }, []);

  return <div className="wafu-research-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <aside className="wafu-research" role={desktop ? 'region' : 'dialog'} aria-modal={desktop ? undefined : true} aria-labelledby="wafu-research-title">
      <header className="wafu-research-head">
        <div>
          <h2 id="wafu-research-title"><span className="wafu-research-kicker">個股研究</span><span className="wafu-research-symbol">{symbol}</span></h2>
          <p className="wafu-research-sub"><span>{company}</span>{summary.map((part) => <span key={part.text} className={part.tone ?? ''}>{part.text}</span>)}</p>
        </div>
        <button type="button" ref={closeRef} className="wafu-research-close" onClick={onClose} aria-label="關閉個股研究"><Icon name="close" /></button>
      </header>
      {onSymbol && chips.length > 1 && <nav className="wafu-research-switch" aria-label="切換個股">
        {chips.map((chip) => {
          const on = chip.symbol === symbol;
          const off = chip.kind !== 'stock' && !on;
          const note = chip.kind === 'cash' ? '現金' : chip.kind === 'option' ? '選擇權' : `${chip.roc >= 0 ? '+' : '−'}${Math.abs(chip.roc * 100).toFixed(1)}%`;
          return <button key={chip.symbol} type="button" className={`${on ? 'on' : ''}${off ? ' is-off' : ''}`} disabled={off} aria-current={on ? 'true' : undefined}
            title={off ? (chip.kind === 'cash' ? '現金部位沒有個股研究' : '只持有選擇權，沒有股票部位') : undefined}
            onClick={() => { if (!on) onSymbol(chip.symbol); }}>
            <b>{chip.symbol}</b><small className={chip.kind === 'stock' ? (chip.roc >= 0 ? 'positive' : 'negative') : ''}>{note}</small>
          </button>;
        })}
      </nav>}
      <div className="wafu-research-tabs" role="tablist" aria-label="個股研究分頁">
        {tabs.map(([id, label]) => <button key={id} type="button" role="tab" id={`research-tab-${id}`} aria-selected={tab === id} aria-controls="research-panel" className={tab === id ? 'on' : ''} onClick={() => onTab(id)}>{label}</button>)}
      </div>
      <div className="wafu-research-body" id="research-panel" role="tabpanel" aria-labelledby={`research-tab-${tab}`} ref={bodyRef}>{children}</div>
    </aside>
  </div>;
}
