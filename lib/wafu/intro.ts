/**
 * The 和風 opening (shoji doors or noren, ink in water, the character's halo). It only plays in a
 * 和風 theme, on a full page load, and the boot script in theme.ts decides whether it does, so the
 * page is veiled before its first paint instead of flashing the dashboard.
 */
export type WafuIntroPreference = 'always' | 'session' | 'off';

export const wafuIntroKey = 'optionflow-wafu-intro';
/** sessionStorage: the opening already played in this tab (for 'session'). */
export const wafuIntroSeenKey = 'optionflow-wafu-intro-seen';
/** When on (default), a slow first second switches the opening to the lite version without the ink. */
export const wafuIntroLiteAutoKey = 'optionflow-wafu-intro-lite-auto';
/** Set once a slow device was detected; later openings start lite. */
export const wafuIntroLiteKey = 'optionflow-wafu-intro-lite';
export const defaultWafuIntro: WafuIntroPreference = 'always';

/**
 * 開場款式: each theme has an ink opening (桔梗 · 墨染, 時雨 · 一筆) and an illustrated one (桔梗 · 一手, 時雨 · 一杯).
 * 'turns' (the default) plays the two in turn, starting with the illustrated one. The style of the opening being played
 * is on <html data-op-style>, set by the boot script before the first paint (or by the preview in the settings).
 */
export type IntroStyle = 'ink' | 'scene';
export type IntroStylePreference = 'turns' | IntroStyle;
export const wafuIntroStyleKey = 'optionflow-wafu-intro-style';
/** The style played last on this device, for 'turns'. */
export const wafuIntroLastKey = 'optionflow-wafu-intro-last';

const isIntroPreference = (value: unknown): value is WafuIntroPreference => value === 'always' || value === 'session' || value === 'off';

const read = (key: string) => {
  try { return window.localStorage.getItem(key); } catch { return null; }
};
const write = (key: string, value: string | null) => {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch { /* storage unavailable */ }
};

export function loadWafuIntro(): WafuIntroPreference {
  const saved = read(wafuIntroKey);
  return isIntroPreference(saved) ? saved : defaultWafuIntro;
}
export const saveWafuIntro = (preference: WafuIntroPreference) => write(wafuIntroKey, preference);

const isIntroStyle = (value: unknown): value is IntroStyle => value === 'ink' || value === 'scene';
export function loadIntroStyle(): IntroStylePreference {
  const saved = read(wafuIntroStyleKey);
  return isIntroStyle(saved) ? saved : 'turns';
}
export const saveIntroStyle = (preference: IntroStylePreference) => write(wafuIntroStyleKey, preference === 'turns' ? null : preference);
/** The style a preference plays next (kept in step with introStyleBootSnippet). */
export const nextIntroStyle = (preference: IntroStylePreference): IntroStyle => preference !== 'turns' ? preference : read(wafuIntroLastKey) === 'scene' ? 'ink' : 'scene';
export const markIntroStyle = (style: IntroStyle) => write(wafuIntroLastKey, style);
/** For the boot script, where `r` is <html>. */
export const introStyleBootSnippet = `var os=localStorage.getItem('${wafuIntroStyleKey}');if(os!=='ink'&&os!=='scene')os=localStorage.getItem('${wafuIntroLastKey}')==='scene'?'ink':'scene';r.dataset.opStyle=os;`;
/** The style of the opening on screen. */
export const currentIntroStyle = (): IntroStyle => document.documentElement.dataset.opStyle === 'scene' ? 'scene' : 'ink';

export const loadIntroLiteAuto = () => read(wafuIntroLiteAutoKey) !== '0';
export const saveIntroLiteAuto = (on: boolean) => write(wafuIntroLiteAutoKey, on ? '1' : '0');
export const introLiteDetected = () => read(wafuIntroLiteKey) === '1';
export const setIntroLiteDetected = (detected: boolean) => write(wafuIntroLiteKey, detected ? '1' : null);

/** The boot script left the page veiled for the opening. */
export const introPending = () => document.documentElement.dataset.wafuIntro === '1';
/** Lifts the veil (the opening covers the page itself from here on). */
export const liftIntroVeil = () => { delete document.documentElement.dataset.wafuIntro; };

export function markIntroSeen() {
  try { window.sessionStorage.setItem(wafuIntroSeenKey, '1'); } catch { /* storage unavailable */ }
}

/** Interface language saved by the language menu, for the opening's own captions. */
export type IntroLanguage = 'zh' | 'ja' | 'en';
export function introLanguage(): IntroLanguage {
  const saved = read('optionflow-interface-language');
  return saved === 'ja-JP' ? 'ja' : saved === 'en' ? 'en' : 'zh';
}
