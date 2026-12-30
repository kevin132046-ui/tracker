// A round rectangle as plain ones, row by row at the corners: the form a window's setShape() takes.

/** What each pixel row of a round corner leaves out, from the top, so that only whole pixels stay in. */
const insets = (radius) => Array.from({ length: radius }, (_, row) => Math.ceil(radius - Math.sqrt(radius ** 2 - (radius - row) ** 2)));

/** The rows at the top and at the bottom of `box`, each with what it leaves out at either end. */
const cornerRows = ({ y, height }, radius) => insets(radius).flatMap((inset, row) => [{ top: y + row, inset }, { top: y + height - 1 - row, inset }]);

export function insideRound(box, radius) {
  const { x, y, width, height } = box;
  return [
    { x, y: y + radius, width, height: height - 2 * radius },
    ...cornerRows(box, radius).map(({ top, inset }) => ({ x: x + inset, y: top, width: width - 2 * inset, height: 1 })),
  ];
}

/** Everything else of an area that starts at 0, 0 and has `box` in it. */
export function aroundRound(box, radius, area) {
  const { x, y, width, height } = box;
  return [
    { x: 0, y: 0, width: area.width, height: y },
    { x: 0, y: y + height, width: area.width, height: area.height - y - height },
    { x: 0, y, width: x, height },
    { x: x + width, y, width: area.width - x - width, height },
    ...cornerRows(box, radius).flatMap(({ top, inset }) => [{ x, y: top, width: inset, height: 1 }, { x: x + width - inset, y: top, width: inset, height: 1 }]),
  ];
}
