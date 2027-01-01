import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { env } from 'cloudflare:workers';
import { backupFileRule } from '@/lib/backup';
import { listAutomaticBackups, restoreAutomaticBackup, runAutomaticBackup } from '@/lib/server/automatic-backup';

function mockD1(sqlite) {
  const prepare = (sql, args = []) => ({
    bind: (...values) => prepare(sql, values),
    run: () => sqlite.prepare(sql).run(...args),
    first: () => sqlite.prepare(sql).get(...args),
    execute: () => ({ results: sqlite.prepare(sql).all(...args) }),
  });
  return {
    prepare,
    async batch(statements) {
      sqlite.exec('BEGIN');
      try {
        const results = statements.map((statement) => statement.execute());
        sqlite.exec('COMMIT');
        return results;
      } catch (error) { sqlite.exec('ROLLBACK'); throw error; }
    },
  };
}

function mockBucket() {
  const files = new Map();
  return {
    files,
    async put(key, bytes, options) {
      assert.equal(options.onlyIf.get('If-None-Match'), '*');
      if (files.has(key)) return null;
      const object = { key, bytes, size: bytes.length, checksums: { sha256: options.sha256 }, customMetadata: options.customMetadata,
        arrayBuffer() { return this.bytes.buffer; } };
      files.set(key, object);
      return object;
    },
    async get(key) { return files.get(key); },
    async delete(keys) { keys.forEach((key) => files.delete(key)); },
    async list({ prefix, cursor = 0 }) {
      const items = [...files.values()].filter((item) => item.key.startsWith(prefix));
      return { objects: items.slice(cursor, cursor + 3), truncated: cursor + 3 < items.length, cursor: cursor + 3 };
    },
  };
}

test('private daily snapshots retain seven dates, reject corrupt or stale restores, and keep a recovery point', async (t) => {
  const sqlite = new DatabaseSync(':memory:');
  const bucket = mockBucket();
  env.DB = mockD1(sqlite);
  env.DB_SNAPSHOTS = bucket;
  t.after(() => { delete env.DB; delete env.DB_SNAPSHOTS; sqlite.close(); });
  // Isolated setup also works when other suites have warmed up the main database module.
  await (await import('../lib/server/database.ts?isolate=backup')).ensureDatabase();
  sqlite.exec("DELETE FROM trades; INSERT INTO trades(type,open_date,event,ticker,created_at,updated_at) VALUES ('SDI','2024-03-01','STOCK','EXAMPLE','test','test')");
  const ticker = () => sqlite.prepare('SELECT ticker FROM trades').get().ticker;
  for (let day = 1; day <= 9; day++) await runAutomaticBackup(Date.UTC(2026, 0, day));
  await runAutomaticBackup(Date.UTC(2026, 0, 9, 1)); // second trigger on the same day
  const list = await listAutomaticBackups();
  assert.equal(list.length, 7);
  assert.equal(list[6].createdAt, '2026-01-03T00:00:00.000Z');
  assert.equal(list[0].createdAt, '2026-01-09T00:00:00.000Z');
  assert.ok([...bucket.files.keys()].every((key) => !backupFileRule(key)));
  sqlite.exec("UPDATE trades SET ticker='CHANGED'");
  const restore = () => restoreAutomaticBackup('daily', list[0].createdAt);
  await assert.rejects(restoreAutomaticBackup('daily', '2026-01-09T00:00:01.000Z'));
  const item = [...bucket.files.values()].find((entry) => entry.customMetadata.createdAt === list[0].createdAt);
  const { bytes, checksums } = item;
  item.bytes = new Uint8Array([1, 2, 3]);
  await assert.rejects(restore(), /checksum/);
  const data = JSON.parse(new TextDecoder().decode(bytes));
  delete data.tables.trades[0].ticker;
  item.bytes = new TextEncoder().encode(JSON.stringify(data));
  item.checksums = { sha256: await crypto.subtle.digest('SHA-256', item.bytes) };
  await assert.rejects(restore());
  assert.equal(ticker(), 'CHANGED');
  assert.equal(bucket.files.size, 7);
  Object.assign(item, { bytes, checksums });

  const put = bucket.put;
  bucket.put = async () => { throw new Error('R2 unavailable'); };
  await assert.rejects(restore(), /R2 unavailable/);
  assert.equal(ticker(), 'CHANGED');
  bucket.put = put;
  await restore();
  assert.equal(ticker(), 'EXAMPLE');
  const recovery = (await listAutomaticBackups()).find((entry) => entry.kind === 'recovery');
  assert.ok(recovery);
  await restoreAutomaticBackup('recovery', recovery.createdAt);
  assert.equal(ticker(), 'CHANGED');
  assert.equal(bucket.files.size, 8);
});
