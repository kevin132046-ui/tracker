import { createElement, lazy, useState } from 'react';
import type { ComponentType } from 'react';

/**
 * lazy(), except that a part whose code has already arrived (load() was called ahead) shows at once.
 * React's own lazy() always shows the placeholder first and then holds it for 0.3 s.
 */
export function readyLazy<Props extends object>(from: () => Promise<{ default: ComponentType<Props> }>) {
  let ready: ComponentType<Props> | null = null;
  const load = () => from().then((module) => { ready = module.default; return module; });
  const Waiting = lazy(load);
  // Chosen once per mount, so that the part is not taken down when its code arrives.
  const Part = (props: Props) => {
    const [Shown] = useState<ComponentType<Props>>(() => ready ?? (Waiting as unknown as ComponentType<Props>));
    return createElement(Shown, props);
  };
  return Object.assign(Part, { load });
}
