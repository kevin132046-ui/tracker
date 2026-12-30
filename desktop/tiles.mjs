// Window tiling (the menu on the green button, as in macOS 15): fractions of the screen's work area.
const zones = {
  left: [0, 0, 0.5, 1], right: [0.5, 0, 0.5, 1], top: [0, 0, 1, 0.5], bottom: [0, 0.5, 1, 0.5],
  'top-left': [0, 0, 0.5, 0.5], 'top-right': [0.5, 0, 0.5, 0.5], 'bottom-left': [0, 0.5, 0.5, 0.5], 'bottom-right': [0.5, 0.5, 0.5, 0.5],
};
/** Between tiled windows and around them, as macOS 15 leaves it. */
export const margin = 8;

/** The bounds of a zone inside a work area; null for an unknown zone. */
export function tileBounds(zone, area) {
  if (!Object.hasOwn(zones, zone)) return null;
  const [x, y, width, height] = zones[zone];
  // Half the margin belongs to the zone, the other half to its neighbour or to the edge of the screen.
  const across = (part) => Math.round(area.x + margin / 2 + (area.width - margin) * part);
  const down = (part) => Math.round(area.y + margin / 2 + (area.height - margin) * part);
  const left = across(x) + margin / 2, top = down(y) + margin / 2;
  return { x: left, y: top, width: across(x + width) - margin / 2 - left, height: down(y + height) - margin / 2 - top };
}
