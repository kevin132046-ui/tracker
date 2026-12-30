import { test } from 'node:test';
import assert from 'node:assert/strict';

const { resolveTone, toneChoices, toneBootSnippet, toneFonts } = await import('@/lib/wafu/tone');

for (const [tone, name] of [['nasa', 'NASA'], ['concrete', '清水']]) {
  test(`${name} is a fixed tone: chosen as is, never picked by 暖色自動`, () => {
    assert.equal(resolveTone(tone), tone);
    for (const hour of [3, 9, 15, 21]) assert.notEqual(resolveTone('auto', new Date(2026, 9, 24, hour)), tone);
    assert.ok(toneChoices.some(([value, label]) => value === tone && label === name));
  });
}

test('the boot script sets the tone before the first paint and loads a font only for the tone that has one', () => {
  const run = (saved) => {
    const root = { dataset: {} };
    const appended = [];
    const storage = { getItem: (key) => (key === 'optionflow-wafu-tone' ? saved : null) };
    const doc = { createElement: () => ({}), head: { appendChild: (node) => appended.push(node) } };
    new Function('r', 'localStorage', 'document', toneBootSnippet)(root, storage, doc);
    return { tone: root.dataset.tone, fonts: appended.map((node) => node.href) };
  };
  assert.deepEqual(run('nasa'), { tone: 'nasa', fonts: [toneFonts.nasa] });
  assert.deepEqual(run('concrete'), { tone: 'concrete', fonts: [toneFonts.concrete] });
  assert.deepEqual(run('washi'), { tone: 'washi', fonts: [] });
  assert.deepEqual(run('something else'), { tone: undefined, fonts: [] });
  assert.deepEqual(run(null), { tone: undefined, fonts: [] });
});
