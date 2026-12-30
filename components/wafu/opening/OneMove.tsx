import type { CSSProperties } from 'react';
import { petal } from '@/components/wafu/Emblem';

/**
 * 桔梗 · 一手. The window is a board seen from above at night, and she is the strategist: every finished step sets a
 * numbered stone, and one cord (her cat's cradle) is stretched from stone to stone, until five moves have drawn a
 * five-pointed star that opens into the bellflower. The deciding move then falls on the centre point: its lines run
 * out to all four sides, a cat's eye opens, and its pupil widens over the whole window until the page is there.
 * Her two tails sway at the edge of the board while she thinks, and meet as a heart when she has the answer.
 *
 * Every motion is a transform or opacity change on its own small layer (wafu-opening-scenes.css).
 */
type Vars = CSSProperties & Record<`--${string}`, string | number>;
/** The moves in the order they are played, in board squares from the centre point: each jump draws one line of the star. */
const moves = [{ x: 0, y: -3, n: '一' }, { x: 2, y: 3, n: '二' }, { x: -3, y: -1, n: '三' }, { x: 3, y: -1, n: '四' }, { x: -2, y: 3, n: '五' }];
const cords = moves.map((from, i) => {
  const to = moves[(i + 1) % moves.length];
  return { from, length: Math.hypot(to.x - from.x, to.y - from.y), angle: (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI };
});
/** Half the board, its inner edge hollowed like one side of a cat's pupil: as the halves part, a slit opens and grows round. */
const edge = Array.from({ length: 33 }, (_, i) => { const v = i / 16 - 1; return { y: (i / 32) * 100, k: v * v }; });
const lid = (side: 'left' | 'right') => {
  // The half reaches `depth` (24% of its own width) past the middle at the top and bottom and none at the centre.
  const x = (k: number) => (side === 'left' ? 76 + 24 * k : 24 - 24 * k);
  const curve = edge.map(({ y, k }) => `${x(k).toFixed(2)}% ${y.toFixed(2)}%`);
  return `polygon(${side === 'left' ? ['0% 0%', ...curve, '0% 100%'].join(',') : ['100% 0%', ...curve, '100% 100%'].join(',')})`;
};
const rim = (side: 'left' | 'right') => edge.map(({ y, k }, i) => `${i ? 'L' : 'M'}${(side === 'left' ? 76 + 24 * k : 24 - 24 * k).toFixed(2)} ${y.toFixed(2)}`).join('');

/** Her two tails from one root, each half of a heart: apart while she thinks, side by side when she has the answer. */
const tails = { l: 'M118 306C118 246 62 214 58 150C56 106 101 90 117 130', r: 'M118 306C118 246 174 214 178 150C180 106 135 90 119 130' };

/** She sits at the edge of the board with her back to us: black bob and cat's ears, the blue haori with her crest, two tails. */
function Cat() {
  return <div className="mv-cat" aria-hidden="true">
    {(['l', 'r'] as const).map((side) => <div key={side} className={`mv-tail mv-tail-${side}`}><svg viewBox="0 0 320 300"><path className="edge" d={tails[side]} /><path d={tails[side]} /></svg></div>)}
    <svg className="mv-cat-body" viewBox="0 0 320 300">
      <defs><linearGradient id="op-haori" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#9dbcf6" /><stop offset="1" stopColor="#5873d2" /></linearGradient></defs>
      <path d="M118 304C112 292 112 268 126 240C138 214 162 202 196 202C230 202 254 214 266 240C280 268 280 292 274 304Z" fill="url(#op-haori)" stroke="#141a3d" strokeWidth="5" />
      <path d="M134 304C132 284 134 268 140 252M258 304C260 284 258 268 252 252" fill="none" stroke="#3f57b4" strokeWidth="4" strokeLinecap="round" />
      <path d="M158 206C170 222 222 222 234 206L240 213C226 235 166 235 152 213Z" fill="#f2eee4" stroke="#141a3d" strokeWidth="4" strokeLinejoin="round" />
      <g transform="translate(179.500 246) scale(.52)" fill="#f7f5ef">{[0, 72, 144, 216, 288].map((a) => <path key={a} d={petal(a)} />)}</g>
    </svg>
    <div className="mv-cat-ear"><svg viewBox="0 0 320 300"><path d="M147 134C138 108 135 80 141 60C160 67 180 84 189 104Z" /></svg></div>
    <div className="mv-cat-head"><svg viewBox="0 0 320 300">
      <defs><linearGradient id="op-hair" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2b3468" /><stop offset=".55" stopColor="#171b38" /><stop offset="1" stopColor="#10132a" /></linearGradient><linearGradient id="op-shine"><stop offset="0" stopColor="#8ea6f2" stopOpacity="0" /><stop offset=".3" stopColor="#8ea6f2" /><stop offset=".62" stopColor="#8ea6f2" /><stop offset="1" stopColor="#8ea6f2" stopOpacity="0" /></linearGradient></defs>
      <path d="M245 134C254 108 257 80 251 60C232 67 212 84 203 104Z" />
      <path fill="url(#op-hair)" d="M196 90C234 90 258 114 260 154C261 176 264 194 268 206C256 212 248 210 242 206C240 212 234 216 226 218C222 214 219 212 216 210C210 216 202 219 192 219C186 217 182 214 179 210C174 215 166 218 158 217C153 214 151 210 150 206C143 211 134 211 124 206C128 194 131 176 132 154C134 114 158 90 196 90Z" />
      <path className="shine" d="M148 152C164 129 228 129 244 152C227 140 165 140 148 152ZM166 153C180 146 212 146 226 153C211 151 181 151 166 153Z" />
      <path className="strand" d="M196 96V122M179 210C176 196 175 184 176 172M216 210C218 196 219 184 218 172M150 206C150 194 151 184 153 174M242 206C242 194 241 184 239 174" />
    </svg></div>
  </div>;
}

export default function OneMove() {
  return <div className="op-theme op-kikyo op-scene op-move">
    {/* The rims lie under both halves, so each shows only where the halves have parted. */}
    {(['left', 'right'] as const).map((side) => <svg key={side} className={`mv-half mv-half-${side} mv-rim`} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d={rim(side)} /></svg>)}
    {(['left', 'right'] as const).map((side) => <div key={side} className={`mv-half mv-half-${side}`}><div className="mv-ground" style={{ clipPath: lid(side) }}><i className="mv-night" /><i className="mv-grid" /></div></div>)}
    <div className="mv-board">
      <i className="mv-lines mv-lines-h" /><i className="mv-lines mv-lines-v" /><i className="mv-dusk" />
      <i className="mv-beam mv-beam-h" /><i className="mv-beam mv-beam-v" />
      {cords.map(({ from, length, angle }, i) => <i key={i} className={`mv-cord mv-cord-${i + 1}`} style={{ '--x': from.x, '--y': from.y, '--l': length.toFixed(3), '--a': `${angle.toFixed(2)}deg` } as Vars} />)}
      {/* The app icon's own bellflower, a petal at a time. */}
      {[0, 72, 144, 216, 288].map((a, i) => <svg key={a} className={`mv-petal mv-petal-${i + 1}`} viewBox="0 0 64 64" style={{ '--r': `${a}deg` } as Vars} aria-hidden="true">
        {i === 0 && <defs><linearGradient id="op-petal" gradientUnits="userSpaceOnUse" x1="32" y1="33" x2="32" y2="1"><stop offset="0" stopColor="#4d43b8" /><stop offset=".6" stopColor="#8478ea" /><stop offset="1" stopColor="#c5b9ff" /></linearGradient></defs>}
        <path d={petal(0)} /><path className="vein" d="M32 24V8M31 24C30.500 19.500 29 16.500 26.500 14M33 24C33.500 19.500 35 16.500 37.500 14" />
      </svg>)}
      {moves.map(({ x, y, n }, i) => <div key={n} className={`mv-stone mv-stone-${i + 1}`} style={{ '--x': x, '--y': y } as Vars}><b>{n}</b></div>)}
      {/* The deciding stone: a cat's-eye gem, whose slit of light is where the page will show. */}
      <div className="mv-eye">
        <svg viewBox="-100 -60 200 120" aria-hidden="true">
          <defs><radialGradient id="op-iris" cx=".5" cy=".42" r=".6"><stop offset="0" stopColor="#c9d8ff" /><stop offset=".38" stopColor="#8ba0f2" /><stop offset=".74" stopColor="#4a5cc6" /><stop offset="1" stopColor="#232d74" /></radialGradient></defs>
          <path className="mv-eye-lids" d="M-92 4C-62-34-30-52 2-52C36-52 66-36 96-8C70 32 36 52 0 52C-36 52-66 36-92 4Z" />
          <circle r="42" fill="url(#op-iris)" stroke="#dfe7ff" strokeWidth="2.200" />
          <path className="mv-eye-slit" d="M0-38C5.500-18 5.500 18 0 38C-5.500 18-5.500-18 0-38Z" />
          <ellipse className="mv-eye-glint" cx="-16" cy="-19" rx="7" ry="5" transform="rotate(-32 -16 -19)" />
        </svg>
      </div>
      <i className="ink-icon" />
      <i className="mv-slit" />
    </div>
    <Cat />
    <div className="ink-title" aria-hidden="true">桔梗</div>
    <div className="mv-saying" aria-hidden="true">神機妙算の一手</div>
    <ol className="mv-record" aria-hidden="true">{moves.map(({ n }, i) => <li key={n} className={`mv-line mv-line-${i + 1}`}><b>{n}</b><span data-op-line={i} /></li>)}</ol>
  </div>;
}
