/**
 * 一套字級: the desktop app reads in five sizes, S to XXL (--t-s … --t-xxl in app/desktop.css), while the styles keep
 * the px they were designed with. When the site is built (vite.config.ts), every font size becomes its step of the
 * scale with that px as the fallback: `font-size: 11px` → `font-size: var(--t-s, 11px)`. The website defines no steps,
 * so there nothing changes, to the pixel.
 *
 * Left as they are: tiny marks inside a seal or a scaled drawing (under 8px), display figures (over 34px), and sizes
 * in em. A fluid size, clamp(a, …, b), counts as the mean of its ends.
 */
export function typeStep(px: number) {
  if (px < 8 || px > 34) return null;
  return px <= 12 ? 's' : px <= 15 ? 'm' : px <= 18 ? 'l' : px < 24 ? 'xl' : 'xxl';
}

const withStep = (size: string, px: number) => {
  const step = typeStep(px);
  return step ? `var(--t-${step}, ${size})` : size;
};

export function scaleType(css: string) {
  return css.replace(/\/\*[\s\S]*?\*\/|(?<![\w-])(font(?:-size)?\s*:\s*)([^;{}]+)/g, (whole, name: string | undefined, value: string) => {
    if (!name) return whole;
    // The size is the first px of the declaration; one after a slash is the line height.
    return name + value.replace(/(?<=^|\s)(?:clamp\(\s*([\d.]+)px[^()]*,\s*([\d.]+)px\s*\)|([\d.]+)px)/, (size, from?: string, to?: string, px?: string) => withStep(size, px ? Number(px) : (Number(from) + Number(to)) / 2));
  });
}
