// Window tiling (the menu on the green button, as in macOS 15): fractions of the screen's work area.
const zones = {
  left: [0, 0, 0.5, 1], right: [0.5, 0, 0.5, 1], top: [0, 0, 1, 0.5], bottom: [0, 0.5, 1, 0.5],
  'top-left': [0, 0, 0.5, 0.5], 'top-right': [0.5, 0, 0.5, 0.5], 'bottom-left': [0, 0.5, 0.5, 0.5], 'bottom-right': [0.5, 0.5, 0.5, 0.5],
};

/** The bounds of a zone inside a work area; null for an unknown zone. Neighbours share an edge exactly. */
export function tileBounds(zone, area) {
  if (!Object.hasOwn(zones, zone)) return null;
  const [x, y, width, height] = zones[zone];
  const left = Math.round(area.x + area.width * x);
  const top = Math.round(area.y + area.height * y);
  return { x: left, y: top, width: Math.round(area.x + area.width * (x + width)) - left, height: Math.round(area.y + area.height * (y + height)) - top };
}
