'use client';

import { useRef, useState } from 'react';
import Icon from '@/components/Icon';
import type { DatabaseBackup } from '@/lib/backup';
import { useDesktop } from '@/lib/desktop';
import { makeBackup, openBackup, restoreBackup, type BackupProgress, type OpenedBackup } from '@/lib/backup-client';
import { downloadBlob, localDateKey } from '@/lib/download';

type Stage =
  | { kind: 'idle'; message?: string; error?: string }
  | { kind: 'snapshots'; snapshots: DatabaseBackup[]; selected?: DatabaseBackup }
  | { kind: 'working'; progress: BackupProgress }
  | { kind: 'review'; backup: OpenedBackup; fileName: string; error?: string };

const megabytes = (bytes: number) => bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
const when = (iso: string) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '時間不明' : date.toLocaleString('zh-TW', { dateStyle: 'medium', timeStyle: 'short', hour12: false });
};
const backupName = () => `optionflow-backup-${localDateKey()}.zip`;

/** 設定 → 資料 → 完整備份: one ZIP with every table, the uploaded art and music, and this browser's settings. */
export default function BackupCard() {
  const desktop = useDesktop();
  const [stage, setStage] = useState<Stage>({ kind: 'idle' });
  const [saveFirst, setSaveFirst] = useState(true);
  const fileInput = useRef<HTMLInputElement>(null);
  const busy = stage.kind === 'working';

  const showSnapshots = async () => {
    setStage({ kind: 'working', progress: { label: '讀取自動備份清單…', ratio: 0 } });
    try {
      const response = await fetch('/api/backup?automatic=1', { cache: 'no-store' });
      const result = await response.json() as { snapshots?: DatabaseBackup[]; error?: string };
      if (!response.ok || !Array.isArray(result.snapshots)) throw new Error(result.error || '無法讀取自動備份。');
      setStage({ kind: 'snapshots', snapshots: result.snapshots });
    } catch (error) {
      setStage({ kind: 'idle', error: error instanceof Error ? error.message : '無法讀取自動備份。' });
    }
  };

  const restoreSnapshot = async ({ kind, createdAt }: DatabaseBackup) => {
    setStage({ kind: 'working', progress: { label: '保存目前資料並還原資料庫…', ratio: 0.5 } });
    try {
      const response = await fetch('/api/backup?automatic=1', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, createdAt, confirm: 'restore-database' }),
      });
      const result = await response.json() as { restored?: boolean; error?: string };
      if (!response.ok || !result.restored) throw new Error(result.error || '無法確認還原結果，請重新整理。');
      window.location.reload();
    } catch (error) {
      setStage({ kind: 'idle', error: error instanceof Error ? error.message : '無法確認還原結果，請重新整理。' });
    }
  };

  const exportBackup = async () => {
    setStage({ kind: 'working', progress: { label: '準備備份…', ratio: 0 } });
    try {
      const { blob, manifest } = await makeBackup((progress) => setStage({ kind: 'working', progress }));
      downloadBlob(backupName(), blob);
      setStage({ kind: 'idle', message: `已下載備份：交易 ${manifest.counts.trades} 筆、存提款 ${manifest.counts.cash_flows} 筆、素材 ${manifest.files.length} 個（${megabytes(blob.size)}）。` });
    } catch (error) {
      setStage({ kind: 'idle', error: error instanceof Error ? error.message : '備份失敗，請稍後再試。' });
    }
  };

  const chooseFile = async (file: File | undefined) => {
    if (fileInput.current) fileInput.current.value = '';
    if (!file) return;
    setStage({ kind: 'working', progress: { label: '讀取備份檔…', ratio: 0 } });
    try {
      setStage({ kind: 'review', backup: await openBackup(file), fileName: file.name });
    } catch (error) {
      setStage({ kind: 'idle', error: error instanceof Error ? error.message : '備份檔無法讀取。' });
    }
  };

  const restore = async (backup: OpenedBackup, fileName: string) => {
    try {
      if (saveFirst) {
        setStage({ kind: 'working', progress: { label: '先備份目前的資料…', ratio: 0 } });
        const { blob } = await makeBackup((progress) => setStage({ kind: 'working', progress: { label: `先備份目前的資料：${progress.label}`, ratio: progress.ratio * 0.3 } }));
        downloadBlob(`optionflow-backup-${localDateKey()}-before-restore.zip`, blob);
      }
      await restoreBackup(backup, (progress) => setStage({ kind: 'working', progress: { label: progress.label, ratio: (saveFirst ? 0.3 : 0) + progress.ratio * (saveFirst ? 0.7 : 1) } }));
      setStage({ kind: 'working', progress: { label: '已還原，重新載入頁面…', ratio: 1 } });
      window.setTimeout(() => window.location.reload(), 700);
    } catch (error) {
      setStage({ kind: 'review', backup, fileName, error: error instanceof Error ? error.message : '還原失敗，請稍後再試。' });
    }
  };

  const review = stage.kind === 'review' ? stage : null;
  const counts = review?.backup.manifest.counts;
  const fileBytes = review?.backup.files.reduce((sum, file) => sum + file.size, 0) ?? 0;

  return <section className="settings-feature-card is-enabled">
    <div className="settings-feature-heading"><span className="settings-feature-icon" aria-hidden="true"><Icon name="archive" /></span><div><p>Full backup</p><h3>完整備份與還原</h3></div></div>
    <p>把交易、存提款、DCF 情境、跨券商與股息設定、背景圖、和風素材與音樂，以及這個瀏覽器的顯示設定，存成一個 ZIP。可在網站版與桌面版之間搬移。API 金鑰與 AI 對話不會放進備份。</p>
    <div className="settings-data-actions">
      <button type="button" className="primary-button" disabled={busy} onClick={() => void exportBackup()}>匯出完整備份</button>
      <button type="button" className="secondary-button" disabled={busy} onClick={() => fileInput.current?.click()}>從備份還原…</button>
      {!desktop && <button type="button" className="secondary-button" disabled={busy} onClick={() => void showSnapshots()}>查看自動備份</button>}
      <input ref={fileInput} id="backup-restore-file" type="file" accept=".zip,application/zip" hidden onChange={(event) => void chooseFile(event.target.files?.[0])} />
    </div>

    {stage.kind === 'working' && <div className="settings-backup-progress" role="status" aria-live="polite">
      <span>{stage.progress.label}</span>
      <i style={{ width: `${Math.round(stage.progress.ratio * 100)}%` }} />
    </div>}
    {stage.kind === 'idle' && stage.message && <p className="settings-backup-note" role="status">{stage.message}</p>}
    {stage.kind === 'idle' && stage.error && <p className="settings-backup-error" role="alert">{stage.error}</p>}

    {stage.kind === 'snapshots' && <div className="settings-danger settings-backup-review">
      <div>
        <b>資料庫自動備份</b>
        <span>保留最近 7 份每日備份及最近一次還原前的資料。素材、音樂與瀏覽器設定不會變動。</span>
        {stage.snapshots.length ? <label>選擇還原時間
          <select value={stage.selected ? stage.snapshots.indexOf(stage.selected) : ''} onChange={(event) => setStage({ ...stage, selected: stage.snapshots[event.target.selectedIndex - 1] })}>
            <option value="">請選擇備份</option>
            {stage.snapshots.map((item, index) => <option key={item.kind + item.createdAt} value={index}>{item.kind === 'daily' ? '每日' : '還原前'} · {when(item.createdAt)}</option>)}
          </select>
        </label> : <span>尚無自動備份。</span>}
        {stage.selected && <span role="alert">確認後會先保存目前資料，再將整個資料庫覆寫為 {when(stage.selected.createdAt)} 的內容，包含交易 {stage.selected.trades} 筆及存提款 {stage.selected.cashFlows} 筆。</span>}
      </div>
      <div className="settings-backup-buttons">
        {stage.selected && <button type="button" className="settings-danger-button" onClick={() => stage.selected && void restoreSnapshot(stage.selected)}>確認覆寫資料庫</button>}
        <button type="button" className="secondary-button" onClick={() => setStage({ kind: 'idle' })}>取消</button>
      </div>
    </div>}

    {review && counts && <div className="settings-danger settings-backup-review">
      <div>
        <b>還原「{review.fileName}」</b>
        <span>備份時間 {when(review.backup.manifest.createdAt)}。還原會取代目前所有的資料與素材，完成後重新載入頁面。</span>
        <dl className="settings-backup-summary">
          <div><dt>交易</dt><dd>{counts.trades} 筆</dd></div>
          <div><dt>存提款</dt><dd>{counts.cash_flows} 筆</dd></div>
          <div><dt>DCF 情境</dt><dd>{counts.dcf_scenarios} 個</dd></div>
          <div><dt>素材與音樂</dt><dd>{review.backup.files.length} 個 · {megabytes(fileBytes)}</dd></div>
          <div><dt>顯示設定</dt><dd>{Object.keys(review.backup.prefs).length} 項</dd></div>
        </dl>
        <label className="settings-backup-check" htmlFor="backup-save-first">
          <input id="backup-save-first" type="checkbox" checked={saveFirst} onChange={(event) => setSaveFirst(event.target.checked)} />
          還原前先下載目前資料的備份
        </label>
        {review.error && <span className="settings-backup-error" role="alert">{review.error}</span>}
      </div>
      <div className="settings-backup-buttons">
        <button type="button" className="settings-danger-button" onClick={() => void restore(review.backup, review.fileName)}>還原</button>
        <button type="button" className="secondary-button" onClick={() => setStage({ kind: 'idle' })}>取消</button>
      </div>
    </div>}
  </section>;
}
