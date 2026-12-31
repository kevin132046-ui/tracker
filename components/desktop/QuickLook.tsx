'use client';

import type { ReactNode } from 'react';
import { useEffect, useRef } from 'react';
import Icon from '@/components/Icon';

export type QuickLookData = { id: number; symbol: string; title: string; figure: string; tone: 'positive' | 'negative' | ''; sub: string; chart?: ReactNode; facts: Array<[string, string]>; notes: string };

/** Space on a selected trade: its figures at a glance; Space or Esc puts it away again. */
export default function QuickLook({ data, onClose, onEdit }: { data: QuickLookData; onClose: () => void; onEdit: () => void }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const back = document.activeElement;
    ref.current?.focus();
    return () => { if (back instanceof HTMLElement) back.focus({ preventScroll: true }); };
  }, []);
  return <div className="modal-backdrop desk-look-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="desk-look" role="dialog" aria-modal="true" aria-label={data.symbol} tabIndex={-1} ref={ref} onKeyDown={(event) => { if (event.key === ' ' && event.target === event.currentTarget) { event.preventDefault(); onClose(); } }}>
      <header><div><b>{data.symbol}</b><span>{data.title}</span></div><button type="button" className="secondary-button" onClick={onEdit}>編輯</button><button type="button" className="close-button" onClick={onClose} aria-label="關閉"><Icon name="close" /></button></header>
      <strong className={`desk-look-figure ${data.tone}`}>{data.figure}</strong>
      <p>{data.sub}</p>
      {data.chart && <div className="desk-look-chart">{data.chart}</div>}
      <dl>{data.facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      {data.notes && <p className="desk-look-notes">{data.notes}</p>}
    </section>
  </div>;
}
