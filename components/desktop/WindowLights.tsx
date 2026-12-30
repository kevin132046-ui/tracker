'use client';

import { useRef } from 'react';
import { runDesktop } from '@/lib/desktop';
import type { DeskMenuState } from '@/components/desktop/DeskMenu';

const tiles = [['left', '靠左半邊'], ['right', '靠右半邊'], ['top', '靠上半邊'], ['bottom', '靠下半邊'], ['top-left', '左上角'], ['top-right', '右上角'], ['bottom-left', '左下角'], ['bottom-right', '右下角']] as const;

/**
 * The window buttons: round and coloured as on a Mac, at the right in the Windows order (minimise,
 * maximise, close). Resting on the green one, or right-clicking it, opens the tiling menu.
 */
export default function WindowLights({ openMenu }: { openMenu: (menu: DeskMenuState) => void }) {
  const rest = useRef<number | undefined>(undefined);
  const green = useRef<HTMLButtonElement>(null);
  const stop = () => window.clearTimeout(rest.current);
  const openTiles = () => {
    stop();
    const box = green.current?.getBoundingClientRect();
    if (!box) return;
    openMenu({ x: box.right + 12, y: box.bottom + 10, alignRight: true, items: [
      { kind: 'title', label: '移動與調整大小' },
      { kind: 'custom', id: 'tiles', render: (close) => <div className="desk-tiles">{tiles.map(([zone, label]) => <button key={zone} type="button" role="menuitem" className={`is-${zone}`} aria-label={label} title={label} onClick={() => { close(); runDesktop(`tile:${zone}`); }}><i /></button>)}</div> },
      { kind: 'line' },
      { label: '最大化／還原', run: () => runDesktop('maximize') },
      { label: '回到先前大小', run: () => runDesktop('restore') },
      { label: '全螢幕', run: () => runDesktop('fullscreen') },
    ] });
  };
  return <div className="desk-lights">
    <button type="button" className="is-min" aria-label="縮到最小" onClick={() => runDesktop('minimize')}><svg viewBox="0 0 8 8" aria-hidden="true"><path d="M1 4h6" /></svg></button>
    <button type="button" className="is-max" ref={green} aria-label="最大化與排列" aria-haspopup="menu" onPointerEnter={() => { stop(); rest.current = window.setTimeout(openTiles, 600); }} onPointerLeave={stop} onClick={() => { stop(); runDesktop('maximize'); }} onContextMenu={(event) => { event.preventDefault(); openTiles(); }}><svg viewBox="0 0 8 8" aria-hidden="true"><path d="M4 1v6M1 4h6" /></svg></button>
    <button type="button" className="is-close" aria-label="關閉視窗" onClick={() => runDesktop('close')}><svg viewBox="0 0 8 8" aria-hidden="true"><path d="m1.5 1.5 5 5m0-5-5 5" /></svg></button>
  </div>;
}
