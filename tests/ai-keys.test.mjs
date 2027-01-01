import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createKeyVault } from '../desktop/key-vault.mjs';
import { aiKeyHeaders, aiKeysKey, emptyAiKeys, encryptedKey, forgetLegacyAiKeys, hasLegacyAiKeys, loadAiKeys, loadLegacyAiKeys, saveAiKeys } from '../lib/filings.ts';

const fixture = { openai: 'test-openai-credential', anthropic: 'test-claude-credential', openaiAdmin: 'test-admin-credential' };

test('web keys stay in memory and legacy plaintext is neither loaded nor removed implicitly', async (t) => {
  const original = globalThis.window;
  t.after(() => {
    saveAiKeys(emptyAiKeys);
    if (original === undefined) delete globalThis.window;
    else globalThis.window = original;
  });
  const data = new Map([[aiKeysKey, JSON.stringify(fixture)]]);
  globalThis.window = { localStorage: {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: (key) => data.delete(key),
  } };
  assert.equal(hasLegacyAiKeys(), true);
  assert.deepEqual(loadAiKeys(), emptyAiKeys);
  assert.deepEqual(loadLegacyAiKeys(), fixture);
  const replacement = { ...emptyAiKeys, openai: 'replacement' };
  saveAiKeys(replacement);
  assert.deepEqual(loadAiKeys(), replacement);
  const fresh = await import('../lib/filings.ts?reload');
  assert.deepEqual(fresh.loadAiKeys(), emptyAiKeys);
  saveAiKeys(emptyAiKeys);
  assert.deepEqual(loadLegacyAiKeys(), fixture);
  globalThis.window.optionflowKeyVault = { status: () => null };
  assert.equal(forgetLegacyAiKeys(), true);
  assert.equal(hasLegacyAiKeys(), false);
  data.set(aiKeysKey, 'null');
  assert.deepEqual(loadLegacyAiKeys(), emptyAiKeys);
  globalThis.window.localStorage = null;
  assert.equal(hasLegacyAiKeys(), null);
  assert.equal(forgetLegacyAiKeys(), false);
});

// Stub the OS keychain. No desktop, network or real user profile is required.
const storage = {
  isEncryptionAvailable: () => true,
  getSelectedStorageBackend: () => 'gnome_libsecret',
  encryptString: (value) => Buffer.from(value).reverse(),
  decryptString: (bytes) => Buffer.from(bytes).reverse().toString(),
};
function tempFile(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'optionflow-keys-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return path.join(dir, 'keys.bin');
}

test('desktop exposes only markers and substitutes the matching keys on local AI requests', (t) => {
  const file = tempFile(t);
  const vault = createKeyVault(storage, file);
  const markers = { openai: encryptedKey, anthropic: encryptedKey, openaiAdmin: encryptedKey };
  assert.deepEqual(vault.save(fixture), markers);
  assert.equal(fs.readFileSync(file).includes(fixture.openai), false);
  const restarted = createKeyVault(storage, file);
  assert.deepEqual(restarted.status(), markers);
  assert.equal(restarted.save({ ...markers, openai: 'bad\nkey' }), false);
  assert.deepEqual(restarted.save({ ...markers, anthropic: 'updated-claude-credential' }), markers);
  const headers = aiKeyHeaders(restarted.status());
  restarted.applyHeaders(headers, '/api/ai');
  assert.deepEqual(headers, aiKeyHeaders({ ...fixture, anthropic: 'updated-claude-credential' }));
  restarted.applyHeaders(headers, null);
  assert.deepEqual(headers, {});
  const spend = aiKeyHeaders(markers);
  restarted.applyHeaders(spend, '/api/openai-spend');
  assert.deepEqual(spend, { 'X-OpenAI-Admin-Key': fixture.openaiAdmin });
  restarted.applyHeaders(spend, '/api/ai/other');
  assert.deepEqual(spend, {});
  assert.deepEqual(restarted.save(emptyAiKeys), emptyAiKeys);
  assert.equal(fs.existsSync(file), false);
});

test('desktop refuses weak storage and preserves an unreadable or unavailable vault', (t) => {
  const file = tempFile(t);
  fs.writeFileSync(file, 'unreadable');
  for (const backend of [storage, { ...storage, isEncryptionAvailable: () => false }, { ...storage, getSelectedStorageBackend: () => 'basic_text' }]) {
    const vault = createKeyVault(backend, file, 'linux');
    assert.equal(vault.status(), null);
    assert.equal(vault.save(fixture), false);
    assert.equal(vault.save(emptyAiKeys), false);
    assert.equal(fs.readFileSync(file, 'utf8'), 'unreadable');
    const headers = aiKeyHeaders(fixture);
    vault.applyHeaders(headers, '/api/ai/models');
    assert.deepEqual(headers, aiKeyHeaders(fixture));
  }
});
