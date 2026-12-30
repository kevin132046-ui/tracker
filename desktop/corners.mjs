// The numbers behind the round window on Windows 10 (round.mjs): what its corners leave out, the pictures of its
// edge and shadow, and where an edge goes when it is pulled.

const radius = 10; // the same in app/desktop.css
const reach = 24; // how far the shadow goes on every side
const drop = 4; // the shadow lies a little lower than the window
const bend = 16; // what a corner takes of each side, shadow included; like reach a whole number of pixels at 125 %

/** The pixels of the invisible frame at the left, right and bottom of a window, where one would grab it (SM_CXSIZEFRAME + SM_CXPADDEDBORDER). */
export const frameWidth = (scale) => 3 + Math.round(scale) + Math.round(4 * scale);

/**
 * What a window's setShape() needs to leave out its corners and its frame: rectangles, one per row at the corners,
 * for a page of this size in pixels. They count from the window's own corner, in whole points, which seldom meet the
 * pixels at 125 %: then up to a pixel of the page is lost at the sides, under the line, but none of the frame seen.
 */
export function windowShape({ width, height }, scale, frame = frameWidth(scale)) {
  const left = Math.ceil(frame / scale), right = Math.floor((frame + width) / scale), bottom = Math.floor(height / scale);
  const away = (down) => radius - Math.sqrt(radius ** 2 - (radius - down) ** 2);
  return [
    { x: left, y: radius, width: right - left, height: bottom - 2 * radius },
    ...Array.from({ length: radius }, (_, row) => {
      // Only whole pixels, as those the arc cuts through belong to the smooth line; where a row is more than a pixel, the nearest.
      const inset = scale === 1 ? Math.ceil(away(row)) : Math.round(away(row + 0.5));
      return [row, bottom - 1 - row].map((y) => ({ x: left + inset, y, width: right - left - 2 * inset, height: 1 }));
    }).flat(),
  ];
}

/**
 * The edge with its shadow in five parts, for a window of this size at 0, 0. Each has at most one corner, at the
 * end where it starts, so when the window changes its size a part moves or gets longer but never has to be redrawn.
 */
export const edgeParts = ({ width, height }) => [
  { x: -reach, y: -reach, width: reach + width - bend, height: reach + bend }, // top left corner, top
  { x: width - bend, y: -reach, width: bend + reach, height: reach + height - bend }, // top right corner, right
  { x: -reach, y: height - bend, width: reach + width - bend, height: bend + reach }, // bottom left corner, bottom
  { x: -reach, y: bend, width: reach + bend, height: height - 2 * bend }, // left
  { x: width - bend, y: height - bend, width: bend + reach, height: bend + reach }, // bottom right corner
];

const clamp = (value) => Math.max(0, Math.min(1, value));

/** The picture of one of those parts as bitmap data (blue, green, red, alpha), the edge in the colour given as [red, green, blue]. */
export function paintPart(part, { width, height }, scale, [red, green, blue]) {
  const columns = Math.round(part.width * scale), rows = Math.round(part.height * scale), stride = columns * 4;
  // How far a point lies outside the round rectangle; negative inside.
  const outside = (x, y) => {
    const across = Math.abs(x - width / 2) - width / 2 + radius, down = Math.abs(y - height / 2) - height / 2 + radius;
    return Math.hypot(Math.max(across, 0), Math.max(down, 0)) + Math.min(Math.max(across, down), 0) - radius;
  };
  const thick = Math.ceil(scale);
  const data = Buffer.alloc(stride * rows);
  // Past the corner a side looks the same all along: the last pixels worked out are repeated.
  const varied = Math.round((reach + bend) * scale);
  for (let row = 0; row < Math.min(rows, varied); row += 1) {
    const start = row * stride;
    for (let column = 0; column < Math.min(columns, varied); column += 1) {
      const x = part.x + (column + 0.5) / scale, y = part.y + (row + 0.5) / scale;
      const away = outside(x, y) * scale, window = clamp(0.5 - away), line = Math.min(window, clamp(away + thick + 0.5));
      const shadow = (1 - window) * 0.32 * clamp(1 - Math.max(0, outside(x, y - drop)) / (reach - drop)) ** 2;
      data.set([blue * line, green * line, red * line, 255 * (line + shadow)].map(Math.round), start + column * 4);
    }
    if (columns > varied) data.fill(data.subarray(start + varied * 4 - 4, start + varied * 4), start + varied * 4, start + stride);
  }
  for (let row = varied; row < rows; row += 1) data.copyWithin(row * stride, (varied - 1) * stride, varied * stride);
  return { data, width: columns, height: rows };
}

/** Where a window is after its edge ('left', 'right', 'bottom', 'bottom left' or 'bottom right') was pulled this far. */
export function stretch({ x, y, width, height }, edge, across, down, [minWidth, minHeight]) {
  const wide = Math.max(minWidth, width + (edge.includes('left') ? -across : edge.includes('right') ? across : 0));
  const tall = Math.max(minHeight, height + (edge.includes('bottom') ? down : 0));
  return { x: edge.includes('left') ? x + width - wide : x, y, width: wide, height: tall };
}
