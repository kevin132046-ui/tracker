import fs from 'node:fs';

// Keep this sentinel in sync with lib/filings.ts. It is not a credential.
const saved = 'optionflow:encrypted';
const headers = new Map([
  ['x-openai-key', 'openai'], ['x-anthropic-key', 'anthropic'], ['x-openai-admin-key', 'openaiAdmin'],
]);

function validated(input, previous) {
  const keys = {};
  for (const name of headers.values()) {
    const value = input?.[name] === saved ? previous?.[name] : input?.[name];
    if (typeof value !== 'string' || (value && !/^[!-~]{20,300}$/.test(value)) || value === saved) throw new Error('Invalid key');
    keys[name] = value;
  }
  return keys;
}

/** Main process only. Never overwrite a locked or unreadable vault with a fresh one. */
export function createKeyVault(storage, file, platform = process.platform) {
  let keys;
  try {
    if (!storage.isEncryptionAvailable() || (platform === 'linux' &&
      ['basic_text', 'unknown'].includes(storage.getSelectedStorageBackend()))) return locked;
    let encrypted;
    try { encrypted = fs.readFileSync(file); } catch (error) {
      if (error.code !== 'ENOENT') return locked;
    }
    keys = encrypted ? validated(JSON.parse(storage.decryptString(encrypted))) : { openai: '', anthropic: '', openaiAdmin: '' };
  } catch { return locked; }

  const status = () => Object.fromEntries(Object.entries(keys).map(([name, value]) => [name, value ? saved : '']));
  function save(input) {
    try {
      const next = validated(input, keys);
      if (Object.values(next).some(Boolean)) {
        const plain = JSON.stringify(next);
        const encrypted = storage.encryptString(plain);
        if (storage.decryptString(encrypted) !== plain) return false;
        const temp = file + '.' + process.pid + '.tmp';
        try {
          fs.writeFileSync(temp, encrypted, { mode: 0o600, flag: 'wx', flush: true });
          fs.renameSync(temp, file);
        } finally {
          fs.rmSync(temp, { force: true });
        }
      } else {
        fs.rmSync(file, { force: true });
      }
      keys = next;
      return status();
    } catch { return false; }
  }
  return { status, save, applyHeaders: (target, route) => applyHeaders(target, route, keys) };
}

// Strip these headers on redirects and all requests outside the local AI endpoints.
function applyHeaders(target, route, keys = {}) {
  for (const header of Object.keys(target)) {
    const name = headers.get(header.toLowerCase());
    if (!name) continue;
    const allowed = route === '/api/ai' || route === '/api/ai/models' || (route === '/api/openai-spend' && name === 'openaiAdmin');
    if (!allowed || (target[header] === saved && !keys[name])) delete target[header];
    else if (target[header] === saved) target[header] = keys[name];
  }
}

const locked = {
  status: () => null,
  save: () => false,
  applyHeaders,
};
