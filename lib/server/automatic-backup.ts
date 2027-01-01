import { env } from 'cloudflare:workers';
import {
  backupTableNames, backupTables, backupVersion, chunkRows, validBackupTables,
  type BackupRow, type BackupTables, type DatabaseBackup,
} from '@/lib/backup';
import { brokerHubStateTable, cashFlowsSetup, dailyDigestTable, ensureDatabase } from '@/lib/server/database';
import { tradesChangedStatement } from '@/lib/server/trades-changed';
import { forgetFreeTierCache } from '@/lib/server/openai-free-tier-store';
import { forgetModelRolesCache } from '@/lib/server/ai-model-roles-store';

const prefix = 'private/optionflow/database/';
const format = 'optionflow-database';
const sizeLimit = 16 * 1024 * 1024;
type Kind = DatabaseBackup['kind'];

async function readyDatabase() {
  const db = await ensureDatabase();
  await db.batch([...cashFlowsSetup, brokerHubStateTable, dailyDigestTable].map((sql) => db.prepare(sql)));
  return db;
}

/** ZIPs and scheduled backups use the same six tables and one consistent D1 read. */
export async function readBackupTables(): Promise<BackupTables> {
  const db = await readyDatabase();
  const results = await db.batch(backupTableNames.map((name) => db.prepare(`SELECT ${backupTables[name].join(', ')} FROM ${name}`)));
  return Object.fromEntries(backupTableNames.map((name, index) => [name, results[index].results as BackupRow[]])) as BackupTables;
}

export async function replaceBackupTables(tables: BackupTables) {
  const db = await readyDatabase();
  // One D1 transaction: any rejected row rolls back all six tables.
  const statements = backupTableNames.flatMap((name) => {
    const columns = backupTables[name];
    const picks = columns.map((column) => `json_extract(value, '$.${column}')`).join(', ');
    return [
      db.prepare(`DELETE FROM ${name}`),
      ...chunkRows(tables[name]).map((rows) => db.prepare(`INSERT INTO ${name} (${columns.join(', ')}) SELECT ${picks} FROM json_each(?)`).bind(JSON.stringify(rows))),
    ];
  });
  statements.push(db.prepare(`INSERT INTO app_meta (key, value) VALUES ('seed_trades_v1', 'complete')
    ON CONFLICT(key) DO UPDATE SET value = excluded.value`));
  statements.push(tradesChangedStatement(db, 'restore', tables.trades.length));
  await db.batch(statements);
  forgetFreeTierCache();
  forgetModelRolesCache();
}

function bucket() {
  if (!env.DB_SNAPSHOTS) throw new Error('Database snapshot storage is not configured.');
  return env.DB_SNAPSHOTS;
}

function snapshotKey(kind: Kind, createdAt: string) {
  if ((kind !== 'daily' && kind !== 'recovery') || typeof createdAt !== 'string'
    || !Number.isFinite(Date.parse(createdAt)) || new Date(createdAt).toISOString() !== createdAt) throw new Error('Invalid snapshot.');
  // One immutable object per Taipei calendar day. A restore gets a separate, unique recovery point.
  const day = new Date(Date.parse(createdAt) + 8 * 3600_000).toISOString().slice(0, 10);
  return `${prefix}${kind}/${kind === 'daily' ? day : createdAt}.json`;
}

export async function listAutomaticBackups(): Promise<DatabaseBackup[]> {
  const snapshots: DatabaseBackup[] = [];
  let cursor: string | undefined;
  do {
    const page = await bucket().list({ prefix, cursor, include: ['customMetadata'] } as R2ListOptions);
    for (const object of page.objects) {
      const { kind, createdAt, trades, cashFlows } = object.customMetadata ?? {};
      if ((kind !== 'daily' && kind !== 'recovery') || !createdAt || !Number.isFinite(Date.parse(createdAt))
        || new Date(createdAt).toISOString() !== createdAt || object.key !== snapshotKey(kind, createdAt)) continue;
      snapshots.push({ kind, createdAt, trades: Number(trades), cashFlows: Number(cashFlows) });
    }
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return snapshots.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

async function prune(kind: Kind, keep: number) {
  const older = (await listAutomaticBackups()).filter((backup) => backup.kind === kind).slice(keep);
  if (older.length) await bucket().delete(older.map((item) => snapshotKey(kind, item.createdAt)));
}

async function saveSnapshot(kind: Kind, createdAt: string) {
  const key = snapshotKey(kind, createdAt);
  const tables = validBackupTables(await readBackupTables(), true);
  for (const name of backupTableNames) chunkRows(tables[name]); // Verify every row fits the restore path.
  const bytes = new TextEncoder().encode(JSON.stringify({ format, version: backupVersion, kind, createdAt, tables }));
  if (bytes.length > sizeLimit) throw new Error('Snapshot size limit exceeded.');
  const saved = await bucket().put(key, bytes, {
    onlyIf: new Headers({ 'If-None-Match': '*' }),
    sha256: await crypto.subtle.digest('SHA-256', bytes),
    customMetadata: { kind, createdAt, trades: String(tables.trades.length), cashFlows: String(tables.cash_flows.length) },
  });
  if (!saved && kind === 'recovery') throw new Error('Recovery point could not be created.');
}

export async function runAutomaticBackup(scheduledTime: number) {
  await saveSnapshot('daily', new Date(scheduledTime).toISOString());
  await prune('daily', 7);
}

export async function restoreAutomaticBackup(kind: Kind, createdAt: string) {
  const object = await bucket().get(snapshotKey(kind, createdAt));
  if (!object || object.size > sizeLimit || object.customMetadata?.createdAt !== createdAt || object.customMetadata.kind !== kind) {
    throw new Error('Snapshot is no longer available.');
  }
  const bytes = await object.arrayBuffer();
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const stored = object.checksums.sha256;
  if (!stored || stored.byteLength !== hash.length || !new Uint8Array(stored).every((b, i) => b === hash[i])) throw new Error('Snapshot checksum mismatch.');
  const data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  if (data?.format !== format || data.version !== backupVersion || data.kind !== kind || data.createdAt !== createdAt) throw new Error('Snapshot identity mismatch.');
  const tables = validBackupTables(data.tables, true);
  if (String(tables.trades.length) !== object.customMetadata.trades || String(tables.cash_flows.length) !== object.customMetadata.cashFlows) throw new Error('Snapshot counts differ.');
  await saveSnapshot('recovery', new Date().toISOString());
  await replaceBackupTables(tables);
  // A cleanup failure cannot turn a committed restore into a failed restore.
  try { await prune('recovery', 1); } catch { console.warn('Could not prune previous recovery points.'); }
}
