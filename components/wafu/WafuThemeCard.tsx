'use client';

import { useState } from 'react';
import Icon from '@/components/Icon';
import Emblem from '@/components/wafu/Emblem';
import IntroThumb from '@/components/wafu/IntroThumb';
import type { IntroStyle, IntroStylePreference, WafuIntroPreference } from '@/lib/wafu/intro';
import { introLiteDetected, setIntroLiteDetected } from '@/lib/wafu/intro';
import type { PerfPreference } from '@/lib/wafu/perf';
import { resetSlowDevice, savePerfPreference, usePerfLite, usePerfPreference } from '@/lib/wafu/perf';
import type { WafuPreference, WafuTheme } from '@/lib/wafu/theme';

const options: ReadonlyArray<{ id: WafuPreference; label: string; note: string }> = [
  { id: 'kikyo', label: '桔梗', note: '夜的書齋 · 紺與金' },
  { id: 'shigure', label: '時雨', note: '雪夜湯宿 · 青與琥珀' },
  { id: 'random', label: '隨機', note: '每次開啟時選一個' },
];
const perfOptions: ReadonlyArray<{ id: PerfPreference; label: string }> = [
  { id: 'auto', label: '自動' },
  { id: 'on', label: '開啟' },
  { id: 'off', label: '關閉' },
];
const introOptions: ReadonlyArray<{ id: WafuIntroPreference; label: string }> = [
  { id: 'always', label: '每次開啟' },
  { id: 'session', label: '每個分頁一次' },
  { id: 'off', label: '關閉' },
];

/** 開場款式: the ink opening, the illustrated one, or the two in turn; each theme has its own of both. */
const introStyles: ReadonlyArray<{ id: IntroStylePreference; label: string; names: Record<WafuTheme, string> | null }> = [
  { id: 'turns', label: '輪流', names: null },
  { id: 'ink', label: '水墨', names: { kikyo: '墨染', shigure: '一筆' } },
  { id: 'scene', label: '插畫', names: { kikyo: '一手', shigure: '一杯' } },
];

/** Settings card for the interface theme (桔梗, 時雨 or random) and its opening. */
export default function WafuThemeCard({ preference, onChange, intro, onIntroChange, introStyle, onIntroStyleChange, liteAuto, onLiteAutoChange, onPreviewIntro }: {
  preference: WafuPreference;
  onChange: (preference: WafuPreference) => void;
  intro: WafuIntroPreference;
  onIntroChange: (preference: WafuIntroPreference) => void;
  introStyle: IntroStylePreference;
  onIntroStyleChange: (preference: IntroStylePreference) => void;
  liteAuto: boolean;
  onLiteAutoChange: (on: boolean) => void;
  onPreviewIntro: () => void;
}) {
  const current = options.find((option) => option.id === preference) ?? options[0];
  // The card only renders inside the open settings panel, so storage is safe to read here.
  const [liteDetected, setLiteDetected] = useState(introLiteDetected);
  const perf = usePerfPreference();
  const shown: WafuTheme[] = preference === 'random' ? ['kikyo', 'shigure'] : [preference];
  const thumbs = (id: IntroStylePreference): Array<[WafuTheme, IntroStyle]> => id === 'turns' ? [[shown[0], 'scene'], [shown[shown.length - 1], 'ink']] : shown.map((theme) => [theme, id]);
  const perfLite = usePerfLite();
  return <section className="settings-feature-card wafu-settings-card is-enabled">
    <div className="settings-feature-heading"><span className="settings-feature-icon" aria-hidden="true"><Icon name="fan" /></span><div><p>Interface theme</p><h3>和風介面</h3></div><span className="settings-feature-status">{current.label}</span></div>
    <p>桔梗與時雨兩個主題：明朝字體、角色光環與和紙質感。兩者只差外觀，資料與功能完全相同；選擇保存在這個瀏覽器。</p>
    <div className="wafu-theme-options" role="radiogroup" aria-label="介面主題">
      {options.map((option) => <button key={option.id} type="button" role="radio" aria-checked={preference === option.id} className={`wafu-theme-option ${preference === option.id ? 'active' : ''}`} onClick={() => onChange(option.id)}>
        <span className="wafu-swatch" aria-hidden="true">{option.id !== 'shigure' && <Emblem theme="kikyo" size={option.id === 'random' ? 22 : 30} />}{option.id !== 'kikyo' && <Emblem theme="shigure" size={option.id === 'random' ? 22 : 30} />}</span>
        <span><b>{option.label}</b><small>{option.note}</small></span>
      </button>)}
    </div>
    <div className="wafu-intro-settings">
      <div className="wafu-intro-row">
        <span id="wafu-intro-label">開場動畫</span>
        <div className="wafu-intro-choices" role="radiogroup" aria-labelledby="wafu-intro-label">
          {introOptions.map((option) => <button key={option.id} type="button" role="radio" aria-checked={intro === option.id} className={intro === option.id ? 'active' : ''} onClick={() => onIntroChange(option.id)}>{option.label}</button>)}
        </div>
        <button type="button" className="wafu-intro-preview" onClick={onPreviewIntro}>預覽開場</button>
      </div>
      <div className="wafu-intro-styles" role="radiogroup" aria-label="開場款式">
        {introStyles.map((style) => <button key={style.id} type="button" role="radio" aria-checked={introStyle === style.id} className={`wafu-theme-option wafu-intro-style ${introStyle === style.id ? 'active' : ''}`} onClick={() => onIntroStyleChange(style.id)}>
          <span className="intro-thumbs" aria-hidden="true">{thumbs(style.id).map(([theme, kind]) => <IntroThumb key={`${theme}-${kind}`} theme={theme} style={kind} />)}</span>
          <span><b>{style.label}</b><small>{style.names ? shown.map((theme) => style.names![theme]).join('・') : '兩種輪著播'}</small></span>
        </button>)}
      </div>
      <label className="wafu-intro-lite"><input type="checkbox" checked={liteAuto} onChange={(event) => onLiteAutoChange(event.target.checked)} /><span>裝置較慢時自動改用輕量開場（雨、雪等裝飾停下）</span></label>
      {liteAuto && liteDetected && <p className="wafu-intro-note">這台裝置已改用輕量開場。<button type="button" onClick={() => { setIntroLiteDetected(false); setLiteDetected(false); resetSlowDevice(); }}>重新偵測</button></p>}
      <div className="wafu-intro-row">
        <span id="wafu-perf-label">效能模式</span>
        <div className="wafu-intro-choices" role="radiogroup" aria-labelledby="wafu-perf-label">
          {perfOptions.map((option) => <button key={option.id} type="button" role="radio" aria-checked={perf === option.id} className={perf === option.id ? 'active' : ''} onClick={() => savePerfPreference(option.id)}>{option.label}</button>)}
        </div>
      </div>
      <p className="wafu-intro-note">{perfLite ? '效能模式開啟中：' : '效能模式關閉中：'}開啟時停用光束、雪、背景視差與光環漂浮，頂列不做模糊；數字、圖表與所有按鈕不變。「自動」會在裝置較慢時開啟。</p>
    </div>
  </section>;
}
