import { test } from 'node:test';
import assert from 'node:assert/strict';

// A browser-like window with localStorage, before the modules are loaded.
const store = new Map();
const storage = { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, String(value)) };
globalThis.window = { localStorage: storage };
const { assetKind, isWafuAssetSlot, maxAssetBytes, nextClipKey, rememberClip, sniffAsset } = await import('@/lib/wafu/asset-slots');
const { wafuBootScript } = await import('@/lib/wafu/theme');
const { backupFileRule, isBackupPref } = await import('@/lib/backup');

const bytes = (...parts) => Uint8Array.from(parts.flatMap((part) => typeof part === 'string' ? [...part].map((c) => c.charCodeAt(0)) : [part]));
const mp4 = bytes(0, 0, 0, 32, 'ftypisom');
const webm = bytes(0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0);

test('each theme has one place for a film, and only films go there', () => {
  assert.ok(isWafuAssetSlot('clip-shigure') && isWafuAssetSlot('clip-kikyo'));
  assert.ok(!isWafuAssetSlot('clip-shigure-2'));
  assert.equal(assetKind('clip-shigure'), 'clip');
  assert.equal(sniffAsset('clip', mp4), 'video/mp4');
  assert.equal(sniffAsset('clip', webm), 'video/webm');
  for (const other of [bytes(0xff, 0xd8, 0xff), bytes(0x89, 'PNG'), bytes('ID3'), bytes('<!doctype html>'), bytes('')]) assert.equal(sniffAsset('clip', other), null);
  assert.equal(sniffAsset('bg', mp4), null);
  // The same containers are still music in the music's place.
  assert.equal(sniffAsset('bgm', mp4), 'audio/mp4');
  assert.equal(sniffAsset('bgm', webm), 'audio/webm');
  assert.ok(maxAssetBytes.clip >= 10 * 1024 * 1024);
});

test('a backup holds the film, not the address this browser remembers', () => {
  assert.deepEqual(backupFileRule('wafu/clip-shigure/1729000000000-abcd1234'), { kind: 'clip' });
  assert.equal(isBackupPref(nextClipKey), false);
});

const boot = (saved) => {
  const data = new Map(Object.entries({ 'optionflow-wafu-theme': 'shigure', ...saved }));
  const dataset = {};
  const document = { documentElement: { dataset, style: { setProperty() {} } }, querySelectorAll: () => [], addEventListener() {} };
  const local = { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  const window = { matchMedia: () => ({ matches: false }) };
  new Function('window', 'document', 'localStorage', 'sessionStorage', 'setTimeout', wafuBootScript)(window, document, local, local, () => 0);
  return { dataset, address: window.__opClip };
};

test('the film seen last time starts loading with the page, from this site only', () => {
  const url = '/api/wafu-assets?slot=clip-shigure&v=1729000000000-abcd1234';
  rememberClip('shigure', url);
  assert.deepEqual(JSON.parse(store.get(nextClipKey)), { shigure: url });
  assert.deepEqual([boot({ [nextClipKey]: store.get(nextClipKey) })].map(({ dataset, address }) => [dataset.opClip, address]), [['wait', url]]);
  assert.equal(boot({ [nextClipKey]: JSON.stringify({ shigure: 'https://example.com/a.mp4' }) }).address, undefined);
  assert.equal(boot({ [nextClipKey]: JSON.stringify({ kikyo: url }) }).address, undefined);
  assert.equal(boot({ [nextClipKey]: store.get(nextClipKey), 'optionflow-wafu-media': '{"photo":false}' }).address, undefined);
  rememberClip('shigure', null);
  assert.deepEqual(JSON.parse(store.get(nextClipKey)), {});
});
