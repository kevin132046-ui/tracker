/**
 * 色調: an optional palette over the 和風 themes (app/wafu-tone.css), set as <html data-tone>.
 * - off: the themes as they are (default).
 * - auto: 燈籠 (warm dark) in the evening and night, 和紙 (warm paper, light) in the daytime.
 * - lantern / washi: always that tone. 桔梗 and 時雨 keep their own accents inside each.
 * - nasa: 1970s spacecraft hardware in daylight: a pale hull, panels with seams and rivets, small
 *   stencilled labels, one four-colour stripe, and one red kept for the main action. Not part of auto.
 * - concrete (清水): fair-faced concrete in daylight: slabs with formwork seams and tie holes, one sun and
 *   its hard shadows, the picture in an opening over still water. Not part of auto.
 */
export type Tone = 'lantern' | 'washi' | 'nasa' | 'concrete';
export type ToneSetting = 'off' | 'auto' | Tone;

export const toneKey = 'optionflow-wafu-tone';
/** Daytime (和紙) runs from 06:00 to 17:59 local time under 'auto'. */
export const dayStartHour = 6;
export const dayEndHour = 18;

export const toneChoices: ReadonlyArray<readonly [ToneSetting, string]> = [
  ['off', '現行'],
  ['auto', '暖色自動（夜燈籠・日和紙）'],
  ['lantern', '燈籠'],
  ['washi', '和紙'],
  ['nasa', 'NASA'],
  ['concrete', '清水'],
];

const isToneSetting = (value: unknown): value is ToneSetting => toneChoices.some(([setting]) => setting === value);

/** A tone's own Latin face (OFL), loaded only while that tone is on: NASA's wide grotesque, 清水's thin geometric figures. */
export const toneFonts: Partial<Record<Tone, string>> = {
  nasa: 'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100..125,500..800&display=swap',
  concrete: 'https://fonts.googleapis.com/css2?family=Jost:wght@300..600&display=swap',
};

export function loadToneSetting(): ToneSetting {
  try {
    const saved = window.localStorage.getItem(toneKey);
    return isToneSetting(saved) ? saved : 'off';
  } catch {
    return 'off';
  }
}

export function saveToneSetting(setting: ToneSetting) {
  try { window.localStorage.setItem(toneKey, setting); } catch { /* storage unavailable */ }
}

export function resolveTone(setting: ToneSetting, now = new Date()): Tone | null {
  if (setting === 'off') return null;
  if (setting !== 'auto') return setting;
  const hour = now.getHours();
  return hour >= dayStartHour && hour < dayEndHour ? 'washi' : 'lantern';
}

export function applyTone(tone: Tone | null) {
  const root = document.documentElement;
  if (tone) root.dataset.tone = tone;
  else delete root.dataset.tone;
  const href = tone ? toneFonts[tone] : undefined;
  if (href && !document.getElementById(`tone-fonts-${tone}`)) {
    const link = document.createElement('link');
    link.id = `tone-fonts-${tone}`;
    link.rel = 'stylesheet';
    link.href = href;
    document.head.appendChild(link);
  }
}

/** Part of the boot script: sets data-tone before the first paint so the page never flashes the other palette. */
export const toneBootSnippet = `var tn=localStorage.getItem('${toneKey}');if(tn==='auto'){var hh=new Date().getHours();tn=hh>=${dayStartHour}&&hh<${dayEndHour}?'washi':'lantern';}if(tn==='lantern'||tn==='washi'||tn==='nasa'||tn==='concrete')r.dataset.tone=tn;var th=${JSON.stringify(toneFonts)}[tn];if(th){var tf=document.createElement('link');tf.id='tone-fonts-'+tn;tf.rel='stylesheet';tf.href=th;document.head.appendChild(tf);}`;
