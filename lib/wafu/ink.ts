/**
 * The paper of the 水墨 openings. Everything else in them that looks painted (the blots, the brush stroke, the ensō)
 * is a bitmap in app/ink, drawn once by app/ink/make-ink.py: scaling a bitmap costs nothing, while a live SVG filter is
 * worked out again at every new size.
 */
const svgUrl = (svg: string) => `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;

/** Paper fibres for 桔梗's washi (a faint, static texture, drawn once as a 220 px tile). */
export const paperFibre = svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' seed='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .42  0 0 0 0 .35  0 0 0 0 .25  0 0 0 .55 0'/></filter><rect width='220' height='220' filter='url(#n)'/></svg>`);
