import Emblem, { haloRing } from '@/components/wafu/Emblem';

/**
 * 時雨 · 一杯. A snowy night under a full moon, and an open-air bath that fills as the page loads: her flask bobs in it with
 * a towel on its head, a tray with a warm bottle drifts by, the old school's windows light up, the snow thickens, and her
 * halo comes out round the moon. 「一杯」 is one cup, and also full to the brim: when the last step is done the flask asks
 * 「一杯、どう？」, the bath runs over, one wave goes up over the whole window, and the page is there as it drains away.
 *
 * Every motion is a transform or opacity change on its own layer (wafu-opening-scenes.css).
 */
const snow = (seed: number, count: number, size: [number, number]) => {
  // A tile of flakes from a small fixed generator, so the server and the browser draw the same one.
  let s = seed; const next = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const dots = Array.from({ length: count }, () => `<circle cx='${(next() * 420).toFixed(0)}' cy='${(next() * 420).toFixed(0)}' r='${(size[0] + next() * (size[1] - size[0])).toFixed(1)}' opacity='${(0.45 + next() * 0.5).toFixed(2)}'/>`).join('');
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='420' height='420' fill='#f3fafc'>${dots}</svg>`)}")`;
};
const farSnow = snow(41, 26, [0.8, 1.7]);
const nearSnow = snow(977, 12, [2, 3.6]);

function Shore() {
  const windows = (y: number, xs: number[]) => xs.map((x) => <path key={`${x}-${y}`} d={`M${x} ${y}h15v20h-15Z`} />);
  return <svg className="cup-shore" viewBox="0 0 1440 420" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <path fill="#1d4a5f" d="M0 214C90 172 150 190 236 142C300 108 344 150 412 158C520 172 566 96 668 84C742 76 786 146 868 156C960 168 1040 166 1130 160C1220 154 1268 176 1330 172C1380 168 1412 160 1440 154V420H0Z" />
    <path fill="#d7e8ef" opacity=".5" d="M236 142C300 108 344 150 412 158C380 160 352 156 330 162C308 150 292 158 276 150C262 156 248 148 236 142ZM668 84C742 76 786 146 868 156C836 160 812 148 792 154C774 132 752 138 736 120C716 122 700 102 684 104C660 108 640 118 612 116C632 98 648 87 668 84Z" />
    <path fill="#123547" d="M0 262C120 236 214 250 330 238C470 224 560 258 700 246C858 232 962 262 1096 244C1230 228 1330 246 1440 226V420H0Z" />
    {/* The old school building, its windows lit. */}
    <g className="cup-school">
      <path fill="#0c2432" d="M128 282V196L170 168H214L236 140L258 168H354L388 196V282Z" />
      <path fill="#e3eff4" d="M116 200L166 162H212L236 130L260 162H358L400 200C388 206 380 196 370 202C356 208 346 196 332 202C318 206 306 198 294 202C278 207 268 196 252 200C240 204 230 198 218 202C204 207 194 197 180 201C166 206 156 198 144 203C134 207 124 204 116 200Z" />
      <path fill="#0c2432" d="M330 168V142H346V168Z" /><path fill="#e3eff4" d="M327 144C327 137 349 137 349 144V147H327Z" />
      <g className="cup-lights" fill="#f6c65c">{windows(212, [146, 170, 194, 274, 298, 322, 346])}{windows(246, [146, 170, 194, 274, 298, 322, 346])}<path d="M226 282V250C226 242 246 242 246 250V282Z" /></g>
    </g>
    {/* Firs. */}
    {[[470, 1], [520, .72], [1010, .8], [1066, 1.06], [1330, 1.2], [1392, .86], [60, .9]].map(([x, k]) => <g key={x} transform={`translate(${x} 284) scale(${k})`}><path fill="#0d2a39" d="M0-112L22-68H12L32-32H18L42 6H-42L-18-32H-32L-12-68H-22Z" /><path fill="#dcebf1" d="M0-112L22-68C14-72 8-64 0-70C-8-64-14-72-22-68ZM-12-68M32-32C22-38 12-28 0-34C-12-28-22-38-32-32L-20-54C-12-48-6-54 0-50C6-54 12-48 20-54Z" /></g>)}
    {/* The bank and the stones round the bath, under snow. */}
    <path fill="#e8f2f6" d="M0 288C130 266 236 284 372 276C516 268 604 286 748 278C902 270 990 288 1140 276C1262 266 1352 280 1440 270V330H0Z" />
    <path fill="#0a1f2b" d="M0 318H1440V420H0Z" />
    {Array.from({ length: 13 }, (_, i) => { const x = i * 124 - 40 + (i % 3) * 14; const w = 118 + (i % 4) * 12; const h = 40 + (i % 3) * 9; return <g key={i} transform={`translate(${x} ${330 - h})`}>
      <path fill={i % 2 ? '#24414f' : '#1b3543'} d={`M4 ${h + 14}C-6 ${h - 8} 6 10 ${w * 0.26} 4C${w * 0.5}-4 ${w * 0.82} 2 ${w * 0.94} 16C${w + 8} ${h - 10} ${w + 4} ${h + 8} ${w} ${h + 14}Z`} />
      <path fill="#f1f8fa" d={`M8 18C14 2 ${w * 0.4}-10 ${w * 0.62}-6C${w * 0.86}-4 ${w - 2} 8 ${w} 20C${w * 0.86} 26 ${w * 0.74} 14 ${w * 0.6} 19C${w * 0.46} 25 ${w * 0.34} 14 ${w * 0.2} 20C${w * 0.14} 24 10 26 8 18Z`} />
    </g>; })}
  </svg>;
}

/** A wooden tub that floats on the bath with a warm bottle and a cup in it. */
function Tray() {
  return <svg className="cup-tray" viewBox="0 0 200 170" aria-hidden="true">
    <g stroke="#123040" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
      <path fill="#f7fafb" d="M84 92V60C84 50 76 46 76 36V24C76 18 110 18 110 24V36C110 46 122 52 122 68V92Z" />
      <path fill="none" stroke="#79cfe0" d="M84 66H122" />
      <path fill="#f7fafb" d="M134 74H164L159 96H139Z" />
      <path fill="#d99a5e" d="M22 88H178L166 150C164 158 36 158 34 150Z" />
      <path fill="#f0bd84" d="M22 88C22 78 178 78 178 88S22 98 22 88Z" />
      <path fill="none" stroke="#8a5a34" strokeWidth="4" d="M62 100L66 152M100 102V154M138 100L134 152" />
      <path fill="none" stroke="#b9c4c9" strokeWidth="7" d="M28 116H172" />
    </g>
  </svg>;
}

/** A yuzu bobbing in the bath, as on the shortest days of winter. */
function Yuzu() {
  return <svg viewBox="0 0 64 56" aria-hidden="true">
    <ellipse className="ripple" cx="32" cy="35" rx="31" ry="8" />
    <path fill="#f6c65c" stroke="#7a4b18" strokeWidth="2.400" d="M32 8C46 8 53 18 53 28C53 42 44 50 32 50S11 42 11 28C11 18 18 8 32 8Z" />
    <path fill="none" stroke="#fbe3a4" strokeWidth="3" strokeLinecap="round" d="M19 24C20 18 24 15 28 14" />
    <path fill="#69bf95" stroke="#1f5a4a" strokeWidth="2" strokeLinejoin="round" d="M33 9C38 1 47 1 52 4C48 11 40 13 33 9Z" />
    <path className="under" d="M10 33C18 37 46 37 54 33C54 46 44 52 32 52S10 46 10 33Z" />
    <path fill="none" stroke="#e9fbfd" strokeWidth="2" strokeLinecap="round" d="M8 33.500C18 38 46 38 56 33.500" />
  </svg>;
}

export default function OneCup() {
  return <div className="op-theme op-shigure op-scene op-cup">
    <div className="cup-night">
      <div className="cup-sky" />
      <div className="cup-moon" aria-hidden="true">
        <i className="cup-glow" />
        <svg viewBox="-60 -60 120 120"><defs><radialGradient id="op-moon" cx=".42" cy=".38" r=".7"><stop offset="0" stopColor="#ffffff" /><stop offset=".6" stopColor="#e9f0fb" /><stop offset="1" stopColor="#bccbea" /></radialGradient></defs><circle r="58" fill="url(#op-moon)" /><g fill="#a9bbe0" opacity=".32"><ellipse cx="-20" cy="-14" rx="15" ry="11" /><ellipse cx="14" cy="10" rx="20" ry="14" /><circle cx="-14" cy="26" r="8" /><circle cx="28" cy="-22" r="6" /></g></svg>
        <svg className="cup-halo" viewBox="-1.05 -1.05 2.1 2.1"><defs><linearGradient id="op-ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#e3bdf4" /><stop offset=".5" stopColor="#b3bffa" /><stop offset="1" stopColor="#8fe0f3" /></linearGradient></defs><path d={haloRing} stroke="url(#op-ring)" /></svg>
        <i className="ink-icon" />
      </div>
      <i className="cup-snow cup-snow-far" style={{ backgroundImage: farSnow }} />
      <Shore />
    </div>
    <div className="cup-bath">
      <i className="cup-deep" /><i className="cup-wave cup-wave-back" />
      <i className="cup-shimmer" />
      <div className="cup-drift"><Tray /></div>
      <div className="cup-float">
        <div className="cup-flask">
          <Emblem theme="shigure" size={64} />
          <svg className="cup-towel" viewBox="0 0 64 64" aria-hidden="true"><path fill="#fff" stroke="#16324a" strokeWidth="1.600" strokeLinejoin="round" d="M15.500 5.500C15.500 3 17 2 19 2H45C48 2 49.500 3.500 49.500 6S48 10.500 45 10.500H19C17 10.500 15.500 8.500 15.500 5.500Z" /><path fill="none" stroke="#b7a2ee" strokeWidth="1.700" d="M41 2.500V10M38 2.500V10" /><path fill="none" stroke="#c9d8e2" strokeWidth="1.200" strokeLinecap="round" d="M18.500 6.300H33" /></svg>
          <svg className="cup-smile" viewBox="0 0 64 64" aria-hidden="true"><path d="M20.800 45.600c.9-2.100 4.400-2.100 5.300 0M33.400 45.600c.9-2.100 4.400-2.100 5.300 0M27.500 48.300c.4 1.500 1.900 1.500 2.300 0 .4 1.500 1.900 1.500 2.300 0" /></svg>
        </div>
      </div>
      <i className="cup-wave cup-wave-front" /><i className="cup-water" />
      {[1, 2, 3, 4].map((n) => <div key={n} className={`cup-yuzu cup-yuzu-${n}`}><Yuzu /></div>)}
    </div>
    <div className="cup-steam">{Array.from({ length: 5 }, (_, i) => <i key={i} />)}</div>
    <i className="cup-snow cup-snow-near" style={{ backgroundImage: nearSnow }} />
    <div className="ink-title" aria-hidden="true">時雨</div>
    <div className="cup-saying" aria-hidden="true">一杯、どう？</div>
  </div>;
}
