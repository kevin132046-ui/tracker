import { test } from 'node:test';
import assert from 'node:assert/strict';

const intro = await import('@/lib/wafu/intro');

const store = (entries) => {
  const map = new Map(Object.entries(entries));
  return { getItem: (key) => map.get(key) ?? null, setItem: (key, value) => void map.set(key, String(value)), removeItem: (key) => void map.delete(key) };
};
const boot = (storage) => {
  const root = { dataset: {} };
  new Function('r', 'localStorage', intro.introStyleBootSnippet)(root, storage);
  return root.dataset.opStyle;
};

test('開場款式: the boot script and the settings preview agree on what plays next', () => {
  for (const saved of [undefined, 'ink', 'scene', 'turns', 'something else']) {
    for (const last of [undefined, 'ink', 'scene', 'something else']) {
      const storage = store({ ...(saved && { [intro.wafuIntroStyleKey]: saved }), ...(last && { [intro.wafuIntroLastKey]: last }) });
      globalThis.window = { localStorage: storage };
      const next = intro.nextIntroStyle(intro.loadIntroStyle());
      assert.equal(boot(storage), next, `${saved} / ${last}`);
      if (saved === 'ink' || saved === 'scene') assert.equal(next, saved);
    }
  }
  delete globalThis.window;
});

test('輪流 starts with the illustrated opening and then takes turns', () => {
  const storage = store({});
  globalThis.window = { localStorage: storage };
  const played = Array.from({ length: 4 }, () => { const style = boot(storage); intro.markIntroStyle(style); return style; });
  assert.deepEqual(played, ['scene', 'ink', 'scene', 'ink']);
  intro.saveIntroStyle('ink');
  assert.equal(boot(storage), 'ink');
  assert.equal(boot(storage), 'ink');
  intro.saveIntroStyle('turns');
  assert.equal(intro.loadIntroStyle(), 'turns');
  assert.equal(storage.getItem(intro.wafuIntroStyleKey), null);
  delete globalThis.window;
});
