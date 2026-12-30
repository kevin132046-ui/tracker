import { petal } from '@/components/wafu/Emblem';

/**
 * What the 水墨 opening shows in its ink when there is no picture to put there, and who makes the marks:
 * bellflowers for 桔梗, whose cat has stepped in the ink; a snowy slope for 時雨, whose tail is a brush.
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

/** Five steps of a cat that has stepped in the ink, walking to where the seal goes. */
export function Paws() {
  return <div className="ink-paws" aria-hidden="true">{[1, 2, 3, 4, 5].map((n) => <svg key={n} className={`ink-paw ink-paw-${n}`} viewBox="0 0 100 100">
    <path d="M50 48C62 48 70 58 77 67C84 77 78 90 66 90C59 90 56 86.500 50 86.500C44 86.500 41 90 34 90C22 90 16 77 23 67C30 58 38 48 50 48Z" />
    <ellipse cx="17" cy="47" rx="9" ry="12.500" transform="rotate(-28 17 47)" /><ellipse cx="37" cy="25" rx="10" ry="14.500" transform="rotate(-8 37 25)" /><ellipse cx="63" cy="25" rx="10" ry="14.500" transform="rotate(8 63 25)" /><ellipse cx="83" cy="47" rx="9" ry="12.500" transform="rotate(28 83 47)" />
  </svg>)}</div>;
}

/** The snowy slope inside 時雨's stroke; the stroke crosses the drawing from the lower left to the upper right. */
export function SnowSlope() {
  const fir = (x: number, y: number, k: number) => <g key={x} transform={`translate(${x} ${y}) scale(${k})`}>
    <path fill="#174050" d="M0-150L30-92H16L42-44H22L56 8H-56L-22-44H-42L-16-92H-30Z" />
    <path fill="#eef8fa" d="M0-150L30-92C18-99 10-88 0-96C-10-88-18-99-30-92ZM16-92L42-44C28-52 16-38 0-47C-16-38-28-52-42-44L-26-73C-16-66-8-74 0-69C8-74 16-66 26-73ZM22-44L56 8C38-2 20 12 0 3C-20 12-38-2-56 8L-32-28C-20-20-10-28 0-22C10-28 20-20 32-28Z" />
  </g>;
  return <svg className="ink-art ink-slope" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="ink-sky" x1="0" y1="1" x2="1" y2="0"><stop offset=".1" stopColor="#3f7f90" /><stop offset=".5" stopColor="#7fb9c5" /><stop offset=".9" stopColor="#cfc6ee" /></linearGradient>
      <linearGradient id="ink-snow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f3fafb" /><stop offset="1" stopColor="#8fc0ca" /></linearGradient>
    </defs>
    <path fill="url(#ink-sky)" d="M0 0H1600V900H0Z" />
    <path fill="#62a0ae" d="M0 640C120 560 200 590 310 540C420 470 520 520 640 470C760 400 860 440 980 350C1120 250 1220 290 1330 180C1420 110 1510 120 1600 40V900H0Z" />
    <path fill="#e4f2f5" d="M310 540C360 508 408 500 452 506C424 512 404 528 380 524C356 534 336 532 310 540ZM980 350C1050 300 1104 288 1152 282C1120 296 1104 314 1074 314C1040 330 1010 336 980 350ZM1330 180C1376 144 1420 132 1462 122C1436 142 1420 154 1392 156C1370 168 1352 172 1330 180Z" />
    {[[300, 690, 0.9], [366, 672, 0.62], [640, 612, 0.8], [990, 520, 0.95], [1058, 494, 0.66], [120, 742, 0.7]].map(([x, y, k]) => fir(x, y, k))}
    <path fill="url(#ink-snow)" d="M0 760C150 690 260 700 400 664C560 622 680 622 800 588C960 542 1080 500 1200 452C1360 386 1480 300 1600 210V900H0Z" />
    {/* A hut with its window lit. */}
    <g transform="translate(806 596) rotate(-10)"><path fill="#1a3f4e" d="M-44 6V-34H44V6Z" /><path fill="#f7fcfd" d="M-60-28L-30-62H30L60-28C48-22 40-32 28-26C14-20 6-31-8-26C-22-21-30-31-42-25C-50-22-56-24-60-28Z" /><path fill="#ffc861" d="M-28-20H-10V-2H-28ZM10-20H28V-2H10Z" /></g>
    <g fill="#fff">{[[180, 640, 4], [260, 600, 3], [470, 560, 4], [560, 590, 3], [700, 500, 4], [860, 480, 3], [930, 430, 4.5], [1090, 390, 3.5], [1170, 340, 4], [1260, 330, 3], [1290, 250, 4], [1480, 200, 4], [1540, 160, 3]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}</g>
  </svg>;
}

/** The white stoat that draws 時雨's stroke with the dark tip of its tail: two poses of a run, shown in turn. */
export function Stoat() {
  const line = { stroke: '#0b181d', strokeWidth: 3.2, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  const head = <>
    <path {...line} fill="#f6fcfa" d="M190 44C182 30 188 18 200 19C211 20 215 32 210 44ZM212 41C209 26 218 17 228 21C238 25 236 38 227 47Z" />
    <path fill="#3a3340" d="M187 36C184 26 190 19 200 20.500C194 23 190 28 190 38ZM234 40C239 30 235 22 226 20.500C231 25 232 32 229 42Z" />
    <path {...line} fill="#f6fcfa" d="M180 60C182 42 197 34 213 35C231 36 241 48 250 59C254 66 250 72 242 73C229 80 213 84 200 82C187 80 179 71 180 60Z" />
    <circle cx="221" cy="55" r="4.400" fill="#1c2b36" /><circle cx="222.600" cy="53.400" r="1.500" fill="#fff" /><path fill="#1c2b36" d="M245 60C249 57.500 254 61 252 64.500C248.500 67 244.500 64.500 245 60Z" />
    <circle cx="213" cy="68" r="5" fill="#f6b3b6" opacity=".9" /><path stroke="#e0475a" strokeWidth="3.800" strokeLinecap="round" d="M190 53L202 47M192.500 60L204.500 54" />
  </>;
  const tail = (d: string, tip: string) => <><path {...line} fill="#e3f4ee" d={d} /><path fill="#2a2530" d={tip} /></>;
  return <div className="ink-stoat" aria-hidden="true"><svg viewBox="-60 0 320 130">
    <g className="stoat-a">
      {tail('M84 58C66 42 44 42 22 54C2 64-22 66-48 52C-38 82-8 94 20 86C44 80 62 80 84 78Z', 'M-4 64C-20 66-34 60-48 52C-40 76-20 90 2 89C-4 84-2 80-8 77C-3 74-9 70-4 64Z')}
      <path {...line} fill="#cfe6e4" d="M104 74C86 80 66 86 52 98C44 104 50 112 60 109C80 106 104 100 122 88ZM168 78C186 82 206 84 222 94C230 100 224 107 214 105C194 104 172 100 156 92Z" />
      <path {...line} fill="#f6fcfa" d="M78 66C82 48 104 44 130 45C156 46 176 46 196 48L204 78C186 84 172 90 148 90C126 90 108 92 92 90C80 88 76 76 78 66Z" />
      <path {...line} fill="#f6fcfa" d="M96 78C82 88 62 92 46 106C40 114 48 120 56 116C78 110 100 106 116 90ZM178 78C196 86 214 92 230 104C236 112 228 118 220 114C200 108 180 102 164 92Z" />
      {head}
    </g>
    <g className="stoat-b">
      {tail('M98 70C80 50 58 40 34 46C12 52-10 60-36 48C-28 76 0 88 26 80C50 74 72 78 92 88Z', 'M6 56C-8 58-22 55-36 48C-29 70-9 83 13 82C7 77 9 73 3 70C8 66 2 62 6 56Z')}
      <path {...line} fill="#cfe6e4" d="M108 84C116 94 128 100 140 106C148 112 142 119 132 117C114 114 100 106 92 94ZM186 76C178 90 164 98 150 102C142 106 144 114 154 114C172 112 190 102 200 86Z" />
      <path {...line} fill="#f6fcfa" d="M88 84C82 54 104 28 136 29C162 30 178 44 200 50L200 82C184 84 176 72 156 68C138 64 124 74 118 92C108 100 92 98 88 84Z" />
      <path {...line} fill="#f6fcfa" d="M96 82C104 98 116 106 128 112C136 118 130 125 120 122C102 118 88 108 82 94ZM194 78C190 92 178 102 166 108C158 114 162 121 172 120C190 116 204 104 208 86Z" />
      <g transform="translate(0 4)">{head}</g>
    </g>
  </svg></div>;
}
