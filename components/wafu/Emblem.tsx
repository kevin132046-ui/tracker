import { useId } from 'react';

/**
 * Each theme's emblem, flat and in few colours (app/icons.css). 桔梗 is the bellflower of the app's own icon. 時雨 is
 * drawn after her own things: the ice-blue flask she carries, its cap flipped open and a snowy ridge on the front, with
 * her two red hairpins; `halo` adds hers above it. The emblem stands for the theme wherever one is named: the settings
 * title and cards, the assistant, the home bar, and the end of 時雨's opening.
 */
const polar = (deg: number, r: number) => `${(32 + r * Math.sin((deg * Math.PI) / 180)).toFixed(2)} ${(33.5 - r * Math.cos((deg * Math.PI) / 180)).toFixed(2)}`;
/** One petal of the bellflower, pointing up at `a` degrees: joined at the heart, full at the shoulder, then a long tip. */
export const petal = (a: number) => `M${polar(a - 28, 7.500)}L${polar(a - 32.500, 16)}C${polar(a - 33, 21.500)} ${polar(a - 14, 24.500)} ${polar(a, 32)}C${polar(a + 14, 24.500)} ${polar(a + 33, 21.500)} ${polar(a + 32.500, 16)}L${polar(a + 28, 7.500)}Q${polar(a, 6)} ${polar(a - 28, 7.500)}Z`;
const five = [0, 72, 144, 216, 288];

function Bellflower() {
  return <>
    {five.map((a) => <path key={a} className="em-a" d={petal(a)} />)}
    <path className="em-vein" d={five.map((a) => `M${polar(a, 12)}L${polar(a, 22)}`).join('')} />
    <circle className="em-b" cx="32" cy="33.500" r="4.600" />
  </>;
}

const vessel = <>
  <path fill="none" d="M19 9.500 13 7" />
  <rect className="em-steel" x="5" y="1.500" width="8.500" height="8" rx="2" transform="rotate(-14 9 5.500)" />
  <rect className="em-steel-lit" x="38" y="9" width="10" height="14" rx="3.500" />
  <rect className="em-steel" x="17" y="8.500" width="15" height="14" rx="2" />
  <rect className="em-strap" x="30.500" y="6" width="8.500" height="17" rx="2" />
  <path className="em-glass" d="M16.500 20.500h31c1.700 0 2.700 1 2.800 2.600L52 51c.4 6-3.200 9.500-8.500 9.500h-23c-5.300 0-8.900-3.500-8.500-9.500l1.700-27.900c.1-1.600 1.100-2.600 2.800-2.600Z" />
</>;

function Flask() {
  return <>
    <g className="em-edge">{vessel}</g>
    <g className="em-body">{vessel}</g>
    <path className="em-snow" d="M13.500 44.500C14.500 34.500 18.500 26.500 23.500 25.500c4.500-.9 6 3.500 8.500 6.700 2 2.600 3.700 2.200 5.300 5.600 1.500 3.200 3.500 3.500 5 6.400 1.500 2.900 3.700 4 7.800 6 .4 5.500-2.500 8.500-6.600 8.500h-23c-4.400 0-7.400-3.200-7-9Z" />
    <path className="em-pins" d="m40.700 27 5.700-1.200M41.200 30.700l5.700-1.200" />
    <g className="em-face"><circle cx="23.500" cy="45" r="2.100" /><circle cx="36" cy="45" r="2.100" /><path d="M27.500 47.500c.4 1.500 1.900 1.500 2.300 0 .4 1.500 1.900 1.500 2.300 0" /></g>
    <circle className="em-cheek" cx="20" cy="49.300" r="2.100" /><circle className="em-cheek" cx="39.500" cy="49.300" r="2.100" />
  </>;
}

/** Her halo: a stepped ring with six hollow teeth round a hexagon with a spoke at each corner. In a unit box centred on 0,0. */
export const haloRing = 'M-.165-.986.165-.986.173-.72.415-.719.537-.509.772-.636.937-.35.71-.21.83 0 .71.21.937.35.772.636.537.509.415.719.173.72.165.986-.165.986-.173.72-.415.719-.537.509-.772.636-.937.35-.71.21-.83 0-.71-.21-.937-.35-.772-.636-.537-.509-.415-.719-.173-.72Z';
export const haloHeart = 'M0-.36.312-.18V.18L0 .36-.312.18V-.18ZM0-.36V-.6M.312-.18.52-.3M.312.18.52.3M0 .36V.6M-.312.18-.52.3M-.312-.18-.52-.3';

export default function Emblem({ theme, size = 26, halo = false, className = '' }: { theme: 'kikyo' | 'shigure'; size?: number; halo?: boolean; className?: string }) {
  const id = useId();
  return <svg className={`emblem emblem-${theme} ${className}`} viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" focusable="false">
    {theme === 'kikyo' ? <Bellflower /> : halo ? <>
      <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#dcb2ee" /><stop offset=".5" stopColor="#aab6f3" /><stop offset="1" stopColor="#7fd6ec" /></linearGradient></defs>
      <path className="em-halo" stroke={`url(#${id})`} transform="translate(47 15) rotate(24) scale(17 12.500)" d={haloRing + haloHeart} />
      <g transform="translate(-3.500 11) scale(.82) rotate(-7 32 36)"><Flask /></g>
    </> : <Flask />}
  </svg>;
}
