import type { ReactNode } from 'react';

/**
 * The interface's icons, drawn as one family: a 20 px grid, a 1.5 px line in the colour of the text beside it,
 * and at most one part filled with the tone's accent (一筆墨、一點色; --ic-dot in app/icons.css). Straight edges lie
 * on whole pixels at 20 px, so they stay sharp on an ordinary screen.
 */
const icons = {
  // ---- Views ----
  overview: <><rect className="ic-dot" x="2" y="2" width="7" height="9" rx="1.5" /><rect x="11.750" y="2.750" width="5.500" height="3.500" rx=".75" /><rect x="2.750" y="13.750" width="5.500" height="3.500" rx=".75" /><rect x="11.750" y="9.750" width="5.500" height="7.500" rx=".75" /></>,
  positions: <><path className="ic-dot" d="M10 1.800 18.200 6 10 10.200 1.800 6Z" /><path d="m2.750 10 7.250 3.700L17.250 10M2.750 13.900 10 17.600l7.250-3.700" /></>,
  returns: <><path d="M2.750 12.750 6.750 8.500l3.500 3 4.900-6" /><circle className="ic-dot" cx="15.700" cy="4.900" r="2.700" /><path d="M2.750 16.750h14.500" /></>,
  market: <><path d="M5.750 2.500v3M5.750 14v3.500" /><rect x="3.250" y="5.750" width="5" height="8" rx=".75" /><path d="M14.250 2.500v2M14.250 11.500v6" /><rect className="ic-dot" x="11" y="4.500" width="6.500" height="8" rx="1.250" /></>,
  risk: <><path className="ic-dot" d="M10 3.600v12.900c3.300-1.400 5-3.800 5-7V5.400Z" /><path d="m10 2.250 6.250 2.350v4.900c0 3.900-2.200 6.700-6.250 8.250-4.050-1.550-6.250-4.350-6.250-8.250V4.600Z" /></>,
  research: <><rect className="ic-dot" x="7" y="5.250" width="3.500" height="7" rx="1" /><circle cx="8.750" cy="8.750" r="6" /><path d="m13.250 13.250 4 4" /></>,
  broker: <><path className="ic-dot" d="M10 5.900a5.250 5.250 0 0 1 0 8.200 5.250 5.250 0 0 1 0-8.200Z" /><circle cx="7.250" cy="10" r="5" /><circle cx="12.750" cy="10" r="5" /></>,

  // ---- Toolbar ----
  sidebar: <><rect x="2.750" y="3.750" width="14.500" height="12.500" rx="2.250" /><rect className="ic-dot" x="5" y="6" width="3" height="8" rx=".75" /></>,
  back: <path d="M12.250 4.250 6.500 10l5.750 5.750" />,
  forward: <path d="M7.750 4.250 13.500 10l-5.750 5.750" />,
  refresh: <><path d="M16.250 10a6.250 6.250 0 1 1-1.850-4.440" /><path d="M14.750 2.250v3.500h-3.500" /></>,
  add: <path d="M10 3.750v12.500M3.750 10h12.500" />,
  close: <path d="m5 5 10 10M15 5 5 15" />,
  check: <path d="m4 10.750 4 4 8-9.250" />,
  down: <path d="M4.500 7.500 10 13l5.500-5.500" />,
  external: <><path d="M8.250 4.250h-2.500a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-2.500" /><path className="ic-line" d="M11.750 3.250h5v5M16.500 3.500 9.500 10.500" /></>,
  bell: <><path d="M5 14V9a5 5 0 0 1 10 0v5l1.250 1.250H3.750Z" /><path className="ic-dot" d="M7.900 16.750h4.200a2.100 2.100 0 0 1-4.200 0Z" /></>,
  ai: <><path d="M8.250 3.250c.75 3.900 1.850 5 5.750 5.750-3.900.75-5 1.850-5.750 5.750-.75-3.900-1.850-5-5.750-5.750 3.900-.75 5-1.850 5.750-5.750Z" /><path className="ic-dot" d="M15.500 11.750c.35 1.850.9 2.400 2.750 2.750-1.850.35-2.400.9-2.750 2.750-.35-1.850-.9-2.400-2.750-2.750 1.850-.35 2.400-.9 2.750-2.750Z" /></>,
  search: <><circle cx="8.750" cy="8.750" r="5.250" /><path d="m12.750 12.750 4 4" /></>,
  more: <><circle className="ic-ink" cx="4.500" cy="10" r="1.400" /><circle className="ic-ink" cx="10" cy="10" r="1.400" /><circle className="ic-ink" cx="15.500" cy="10" r="1.400" /></>,
  settings: <><path d="M8.56 4.43L8.72 2.36L11.28 2.36L11.44 4.43L12.92 5.05L14.50 3.69L16.31 5.50L14.95 7.08L15.57 8.56L17.64 8.72L17.64 11.28L15.57 11.44L14.95 12.92L16.31 14.50L14.50 16.31L12.92 14.95L11.44 15.57L11.28 17.64L8.72 17.64L8.56 15.57L7.08 14.95L5.50 16.31L3.69 14.50L5.05 12.92L4.43 11.44L2.36 11.28L2.36 8.72L4.43 8.56L5.05 7.08L3.69 5.50L5.50 3.69L7.08 5.05Z" /><circle className="ic-dot" cx="10" cy="10" r="2.500" /></>,

  // ---- Settings cards ----
  text: <><path d="M1.750 15.750 6 4.250l4.250 11.500M3.200 12h5.600" /><path className="ic-line" d="m12.250 15.750 2.875-7 2.875 7M13.250 13.500h3.750" /></>,
  lantern: <><ellipse className="ic-dot" cx="10" cy="9.750" rx="2.500" ry="5" /><ellipse cx="10" cy="9.750" rx="6" ry="5" /><path d="M7.750 2.750h4.500M7.750 16.750h4.500M10 1.500v1.250M10 16.750v1.750" /></>,
  swatches: <><path className="ic-dot" d="M2 3.500A1.500 1.500 0 0 1 3.500 2h4A1.500 1.500 0 0 1 9 3.500V8H2Z" /><path d="M8.250 8v6.500a2.750 2.750 0 0 1-5.500 0V8" /><path d="m8.250 6.500 3.200-3.200a1.250 1.250 0 0 1 1.770 0l2.480 2.480a1.250 1.250 0 0 1 0 1.770L7.500 15.800" /><path d="M13 10.750h3.250a1 1 0 0 1 1 1v4.500a1 1 0 0 1-1 1H5.500" /></>,
  dock: <><rect x="4.750" y="1.750" width="10.500" height="16.500" rx="2.250" /><rect className="ic-dot" x="7" y="12" width="6" height="4" rx="1" /></>,
  chat: <><path d="M4.500 3.250h11a2 2 0 0 1 2 2v6.500a2 2 0 0 1-2 2H9.750L6 17v-3.250H4.500a2 2 0 0 1-2-2v-6.500a2 2 0 0 1 2-2Z" /><path className="ic-dot" d="M10 5.250c.42 2.250 1 2.830 3.250 3.250-2.250.42-2.830 1-3.250 3.250-.42-2.250-1-2.830-3.250-3.250C9 8.080 9.580 7.500 10 5.250Z" /></>,
  news: <><rect x="2.750" y="3.750" width="14.500" height="12.500" rx="1.750" /><rect className="ic-dot" x="5" y="6" width="5" height="4.500" rx=".75" /><path d="M12.250 6.750h2.500M12.250 9.750h2.500M5.250 13.250h9.500" /></>,
  gains: <><rect className="ic-dot" x="3.500" y="2.500" width="5.500" height="7" rx="1" /><path d="M2.250 10.250h15.500" /><path d="M11.750 10.250v5.250a1 1 0 0 0 1 1h2.500a1 1 0 0 0 1-1v-5.250" /></>,
  coins: <><ellipse className="ic-dot" cx="10" cy="5.500" rx="7" ry="3.250" /><path d="M3.750 6.750v3.500c0 1.500 2.800 2.750 6.250 2.750s6.250-1.250 6.250-2.750v-3.500M3.750 11v3.500c0 1.500 2.800 2.750 6.250 2.750s6.250-1.250 6.250-2.750V11" /></>,
  calendar: <><rect x="2.750" y="3.750" width="14.500" height="13.500" rx="2" /><path d="M6.250 1.750v3.500M13.750 1.750v3.500M2.750 8.250h14.500" /><rect className="ic-dot" x="11" y="10.500" width="4" height="4" rx=".75" /></>,
  report: <><path d="M11.750 2.250h-6a1.500 1.500 0 0 0-1.500 1.500v12.500a1.500 1.500 0 0 0 1.500 1.500h8.500a1.500 1.500 0 0 0 1.500-1.500v-10Z" /><path d="M11.750 2.250v4h4M7.250 14.750v-1.500M10 14.750v-3" /><rect className="ic-dot" x="12" y="9" width="2" height="6.500" rx=".5" /></>,
  transfer: <><path d="M2.750 12.500v2.750a2 2 0 0 0 2 2h10.500a2 2 0 0 0 2-2V12.500M6.750 2.750v8M4 8l2.750 2.750L9.500 8" /><path className="ic-line" d="M13.250 11V3M10.500 5.500l2.750-2.750L16 5.500" /></>,
  book: <><path d="M10 5.250C8.250 4 5.750 3.500 2.750 3.750v11.500c3-.25 5.500.25 7.250 1.500 1.750-1.250 4.250-1.750 7.250-1.500V3.750c-3-.25-5.500.25-7.250 1.500Zm0 0v11.500" /><path className="ic-dot" d="M12.500 3.500h3v6.250L14 8.500l-1.500 1.250Z" /></>,
  chip: <><rect x="4.750" y="4.750" width="10.500" height="10.500" rx="2" /><path d="M8 1.750v3M12 1.750v3M8 15.250v3M12 15.250v3M1.750 8h3M1.750 12h3M15.250 8h3M15.250 12h3" /><rect className="ic-dot" x="7.500" y="7.500" width="5" height="5" rx="1" /></>,
  archive: <><rect x="2.250" y="3.250" width="15.500" height="4" rx="1" /><path d="M3.750 7.250v8a1.500 1.500 0 0 0 1.500 1.500h9.500a1.500 1.500 0 0 0 1.500-1.500v-8" /><rect className="ic-dot" x="7" y="9.500" width="6" height="3" rx="1.500" /></>,
  fan: <><path className="ic-dot" d="M8.47 11.92L6.59 5.59A12 12 0 0 1 13.41 5.59L11.53 11.92A5.4 5.4 0 0 0 8.47 11.92Z" /><path d="M5.92 13.56L0.94 9.23A12 12 0 0 1 19.06 9.23L14.08 13.56A5.4 5.4 0 0 0 5.92 13.56Z" /><path d="M5.92 13.56L10 17.1L14.08 13.56M10 17.100v-5.400" /></>,
  picture: <><rect x="2.750" y="3.750" width="14.500" height="12.500" rx="2" /><circle className="ic-dot" cx="13" cy="7.750" r="2" /><path d="m3 14.500 4-4.250 3.250 3.250 2-2 4.750 4.250" /></>,

  // ---- Player ----
  play: <path className="ic-ink" d="M6 4.300v11.400a1 1 0 0 0 1.540.840l8.800-5.700a1 1 0 0 0 0-1.680l-8.800-5.700A1 1 0 0 0 6 4.300Z" />,
  pause: <><rect className="ic-ink" x="5" y="4" width="3.500" height="12" rx="1" /><rect className="ic-ink" x="11.500" y="4" width="3.500" height="12" rx="1" /></>,
  next: <><path className="ic-ink" d="M4 4.800v10.400a.8.8 0 0 0 1.260.650l7.300-5.200a.8.8 0 0 0 0-1.300l-7.300-5.200A.8.8 0 0 0 4 4.800Z" /><path d="M15.250 4.750v10.500" /></>,
  previous: <><path className="ic-ink" d="M16 4.800v10.400a.8.8 0 0 1-1.260.650l-7.300-5.200a.8.8 0 0 1 0-1.300l7.300-5.200A.8.8 0 0 1 16 4.800Z" /><path d="M4.750 4.750v10.500" /></>,
  shuffle: <path d="M2.750 5.750h2c4.750 0 5.250 8.500 10 8.500h2.500M2.750 14.250h2c1.700 0 2.850-1.050 3.750-2.400M11 8.150c.9-1.350 2.050-2.400 3.750-2.400h2.500M15 3.250l2.500 2.500-2.500 2.500M15 11.750l2.500 2.500-2.500 2.500" />,
  music: <><path d="M7.750 14.500V5l9-2v9.750" /><circle className="ic-dot" cx="5.250" cy="14.500" r="3" /><circle cx="14.500" cy="12.750" r="2.250" /></>,

  // ---- Trades ----
  sell: <><path d="M10 2.250v9.500M5.750 7.750 10 12l4.250-4.250" /><rect className="ic-dot" x="3" y="15" width="14" height="3" rx="1.500" /></>,
  buy: <><path d="M10 12.250V2.750M5.750 6.750 10 2.500l4.250 4.250" /><rect className="ic-dot" x="3" y="15" width="14" height="3" rx="1.500" /></>,
  assign: <><circle className="ic-dot" cx="4.500" cy="4.500" r="2.500" /><path d="M4.500 7v3.500a3 3 0 0 0 3 3h8.750M12.750 9.750l3.750 3.750-3.750 3.750" /></>,
  cash: <><rect x="2.250" y="4.750" width="15.500" height="10.500" rx="1.750" /><circle className="ic-dot" cx="10" cy="10" r="2.750" /><path d="M5 10h.01M15 10h.01" /></>,
  edit: <><path d="m12.250 4.250 3.500 3.500L7 16.500l-4 .5.500-4Z" /><path d="m10.250 6.250 3.500 3.500" /></>,
  bin: <><path d="M3.250 5.250h13.500M7.750 5.250v-1.500a1 1 0 0 1 1-1h2.500a1 1 0 0 1 1 1v1.500" /><path d="m4.750 5.250.85 10.600a1.500 1.500 0 0 0 1.500 1.400h5.800a1.500 1.500 0 0 0 1.500-1.400l.85-10.600" /><path className="ic-line" d="M8.250 9v4.500M11.750 9v4.500" /></>,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof icons;

/** `inline`: beside a word (`after`: behind it) and as tall as the word; alone it is 20 px, or what app/icons.css says for its place. */
export default function Icon({ name, inline }: { name: IconName; inline?: boolean | 'after' }) {
  return <svg className={!inline ? 'ic' : inline === 'after' ? 'ic ic-in ic-after' : 'ic ic-in'} viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false">{icons[name]}</svg>;
}
