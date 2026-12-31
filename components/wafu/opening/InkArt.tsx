import { petal } from '@/components/wafu/Emblem';

/**
 * What 桔梗's opening shows in its ink when there is no picture to put there (bellflowers), and her cat, who has stepped in it.
 */

const paper = '#efe6d2';

/** One open bellflower, seen from the front, centred on 0,0 (radius about 28). */
function Bell({ at, size, turn = 0, flat = 1 }: { at: [number, number]; size: number; turn?: number; flat?: number }) {
  return <g transform={`translate(${at[0]} ${at[1]}) rotate(${turn}) scale(${size} ${size * flat}) translate(-32 -33.500)`}>
    {[0, 72, 144, 216, 288].map((a) => <g key={a}>
      <path d={petal(a)} fill="url(#ink-bell)" stroke={paper} strokeWidth=".7" strokeLinejoin="round" />
      <path transform={`rotate(${a} 32 33.500)`} fill="none" stroke="#3b3270" strokeWidth=".45" strokeLinecap="round" d="M32 27V9.500M32 24C29.800 20 28.200 17 27.400 13.500M32 24C34.200 20 35.800 17 36.600 13.500M32 27C28.500 24.500 26.400 21.500 25.300 18.500M32 27C35.500 24.500 37.600 21.500 38.700 18.500" />
    </g>)}
    <circle cx="32" cy="33.500" r="5.600" fill="#241d42" />
    <path fill={paper} transform="translate(32 33.500)" d={[0, 72, 144, 216, 288].map((a) => { const r = (d: number, k: number) => `${(k * Math.sin((d * Math.PI) / 180)).toFixed(2)} ${(-k * Math.cos((d * Math.PI) / 180)).toFixed(2)}`; return `M${r(a - 40, 0.9)}Q${r(a - 22, 3)} ${r(a, 4.4)}Q${r(a + 22, 3)} ${r(a + 40, 0.9)}Z`; }).join('')} />
  </g>;
}

/** A bellflower from the side, and a bud (the "balloon"); both stand on 0,0 and point up. */
const sideBack = 'M-60-84L-50-148C-32-130-12-120 0-114C12-120 32-130 50-148L60-84Z';
const sideFront = 'M0 0C-30-12-54-44-60-84C-66-102-84-114-100-122C-78-128-50-118-32-98C-22-86-10-66 0-58C10-66 22-86 32-98C50-118 78-128 100-122C84-114 66-102 60-84C54-44 30-12 0 0Z';
const bud = 'M0 0C-24-4-42-26-40-52C-38-72-16-82 0-96C16-82 38-72 40-52C42-26 24-4 0 0Z';
const leaf = 'M0 0C20-20 26-66 0-122C-26-66-20-20 0 0Z';

export function InkFlowers() {
  const green = { fill: '#54705f', stroke: paper, strokeWidth: 2.4, strokeLinejoin: 'round' as const };
  const stem = { fill: 'none', stroke: '#7d9583', strokeWidth: 7, strokeLinecap: 'round' as const };
  return <svg className="ink-art ink-flowers" viewBox="0 0 1200 1000" aria-hidden="true">
    <defs><radialGradient id="ink-bell" gradientUnits="userSpaceOnUse" cx="32" cy="33.500" r="29"><stop offset="0" stopColor="#4a3f95" /><stop offset=".5" stopColor="#7f74cd" /><stop offset="1" stopColor="#bdb4ee" /></radialGradient></defs>
    <path {...stem} d="M790 1040C740 880 640 760 560 620C530 566 500 500 470 420M700 868C600 850 430 860 300 800M640 750C720 700 790 640 812 560M773 637C850 574 900 480 912 372M330 812C230 760 150 700 118 628" />
    {[[676, 806, 48], [598, 690, -66], [500, 852, 8], [850, 556, 92], [220, 752, -8]].map(([x, y, a]) => <g key={`${x}-${y}`} transform={`translate(${x} ${y}) rotate(${a}) scale(1.150)`}><path {...green} d={leaf} /><path d="M0-6V-104" fill="none" stroke={paper} strokeWidth="1.600" opacity=".7" /></g>)}
    <g transform="translate(812 566) rotate(16) scale(1.450)" stroke={paper} strokeWidth="2.200" strokeLinejoin="round">
      <path fill="#5a4fae" d={sideBack} /><path fill="#9a90dd" d={sideFront} />
      <path fill="none" stroke="#3b3270" strokeWidth="1.500" strokeLinecap="round" d="M0-10V-52M-8-16C-24-36-38-62-46-92M8-16C24-36 38-62 46-92M-46-92L-78-114M46-92L78-114" /><path fill="#54705f" d="M-15-4C-10 8 10 8 15-4L8-16 0-8-8-16Z" />
    </g>
    {([[914, 380, 10, 1.25], [116, 636, -14, 1]] as const).map(([x, y, a, k]) => <g key={x} transform={`translate(${x} ${y}) rotate(${a}) scale(${k})`} stroke={paper} strokeWidth="2.200" strokeLinejoin="round"><path fill="#8a80d6" d={bud} /><path fill="none" stroke="#3b3270" strokeWidth="1.500" d="M0-4C-7-34-7-62 0-92M-14-6C-30-30-28-58-12-82M14-6C30-30 28-58 12-82" /><path fill="#54705f" d="M-14-4C-10 7 10 7 14-4L7-14 0-7-7-14Z" /></g>)}
    <Bell at={[470, 410]} size={8.6} turn={-8} />
    <Bell at={[262, 776]} size={5} turn={22} flat={0.9} />
  </svg>;
}

/** Five steps of a cat that has stepped in the ink. */
export function Paws() {
  return <div className="ink-paws" aria-hidden="true">{[1, 2, 3, 4, 5].map((n) => <svg key={n} className={`ink-paw ink-paw-${n}`} viewBox="0 0 100 100">
    <path d="M50 48C62 48 70 58 77 67C84 77 78 90 66 90C59 90 56 86.500 50 86.500C44 86.500 41 90 34 90C22 90 16 77 23 67C30 58 38 48 50 48Z" />
    <ellipse cx="17" cy="47" rx="9" ry="12.500" transform="rotate(-28 17 47)" /><ellipse cx="37" cy="25" rx="10" ry="14.500" transform="rotate(-8 37 25)" /><ellipse cx="63" cy="25" rx="10" ry="14.500" transform="rotate(8 63 25)" /><ellipse cx="83" cy="47" rx="9" ry="12.500" transform="rotate(28 83 47)" />
  </svg>)}</div>;
}
