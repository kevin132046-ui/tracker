'use client';

import { rememberClip, themeAssets, visitPick } from '@/lib/wafu/asset-slots';
import { useEffect, useRef, useState } from 'react';
import type { IntroLanguage } from '@/lib/wafu/intro';
import { introLanguage, markIntroSeen } from '@/lib/wafu/intro';
import { useWafuAssets } from '@/lib/wafu/assets';
import { setMediaPrefs, useMediaPrefs } from '@/lib/wafu/media';
import { audioReady, playSfx, unlockAudio } from '@/lib/wafu/sfx';
import type { WafuTheme } from '@/lib/wafu/theme';

const stepCount = 5;
/** For screen readers; nothing is written on the picture. */
const spoken: Record<IntroLanguage, string> = { zh: '載入中 · 點擊畫面略過', ja: '読み込み中 · 画面をタップでスキップ', en: 'Loading · Tap anywhere to skip' };
const soundLabels: Record<IntroLanguage, { on: string; off: string }> = {
  zh: { on: '音效開啟', off: '開啟音效' }, ja: { on: 'サウンド オン', off: 'サウンド' }, en: { on: 'Sound on', off: 'Sound' },
};
// Longest the last step waits for the trades before the doors open anyway.
const readyWaitMs = 3000;
/** The least time each finished step stays before the next (ms); the last of them also waits for the trades. */
const stepWaits = [320, 300, 300, 280];
const lastStepMs = 240;
/** How long the stages after the steps last (ms): the figure comes together, its last touch, the way out. */
const pace: Record<WafuTheme, { form: number; stamp: number; opening: number }> = {
  kikyo: { form: 900, stamp: 200, opening: 1050 }, shigure: { form: 900, stamp: 620, opening: 1050 },
};

/** How far an uploaded film plays with the whole screen to itself before the way out starts (seconds of the film), the longest
 *  that is waited for (ms), and the shorter stages before it. */
const clipHold = 1.2;
const clipHoldMaxMs = 2600;
const clipPace = { form: 760, stamp: 480 };

/** The address once its picture has really loaded, so a missing file never leaves a hole in the opening. */
function useLoaded(url: string | null) {
  const [loaded, setLoaded] = useState<string | null>(null);
  useEffect(() => {
    if (!url) return;
    const image = new Image();
    image.onload = () => setLoaded(url);
    image.src = url;
    return () => { image.onload = null; };
  }, [url]);
  return url && loaded === url ? url : null;
}

/** Lets go of a film, so nothing of it stays in memory once the opening is over. */
function unload(video: HTMLVideoElement) {
  video.onloadeddata = null;
  video.onerror = null;
  if (!video.hasAttribute('src')) return;
  video.pause();
  video.removeAttribute('src');
  video.load();
}

/**
 * Controller of the 和風 opening. The opening itself is static markup that ships with the page
 * (StaticOpening, in the layout) and animates on the compositor from the first frame; this only
 * moves it through its stages by setting attributes on <html> (data-op, data-op-step), plays the
 * sounds, and handles skip and replay. Renders nothing.
 */
export default function Opening({ theme, reduced, ready, onDone, onReveal }: {
  theme: WafuTheme;
  reduced: boolean;
  /** The page's data has loaded. */
  ready: boolean;
  onDone: () => void;
  onReveal?: () => void;
}) {
  const { assets, status } = useWafuAssets();
  const prefs = useMediaPrefs();
  // The character inside the ink: the same backdrop picture the page will show (one pick per visit).
  const photo = prefs.photo ? visitPick(assets, 'bg', theme)?.url ?? null : null;
  const silhouette = useLoaded(visitPick(assets, 'sil', theme)?.url ?? null);
  const icon = useLoaded(visitPick(assets, 'icon', theme)?.url ?? null);
  const callbacks = useRef({ onDone, onReveal });
  const readyRef = useRef(ready);
  const readyWaiters = useRef<Array<() => void>>([]);
  const soundRef = useRef(false);
  useEffect(() => { callbacks.current = { onDone, onReveal }; });
  useEffect(() => {
    readyRef.current = ready;
    if (ready) readyWaiters.current.splice(0).forEach((resolve) => resolve());
  }, [ready]);

  // The backdrop picture, painted in ink inside the blots (桔梗) or the brush stroke (時雨).
  // The boot script may already have painted last visit's choice for this one; it stays until the
  // uploads are known, then follows them (or goes when there is no picture or 顯示背景圖 is off).
  useEffect(() => {
    const root = document.documentElement;
    if (photo) { root.style.setProperty('--op-photo', `url("${photo}")`); root.dataset.opPhoto = '1'; }
    else if (status === 'ready' || status === 'error' || !prefs.photo) { root.style.removeProperty('--op-photo'); delete root.dataset.opPhoto; }
  }, [photo, status, prefs.photo]);
  useEffect(() => () => { const root = document.documentElement; root.style.removeProperty('--op-photo'); delete root.dataset.opPhoto; }, []);

  // The uploaded film, in the picture's place. Its first image lies still while the ink is drawn (nothing is decoded while
  // the page is still starting) and it plays when the ink opens over the screen. The boot script may already be loading it.
  const clip = prefs.photo ? themeAssets(assets, 'clip', theme)[0]?.url ?? null : null;
  useEffect(() => {
    const root = document.documentElement;
    const video = document.querySelector<HTMLVideoElement>(`.op-${theme} .ink-clip`);
    if (!video) return;
    if (clip) {
      rememberClip(theme, clip);
      if (video.getAttribute('src') === clip) return;
      root.dataset.opClip = 'wait';
      video.muted = true;
      video.preload = 'auto';
      video.onloadeddata = () => { root.dataset.opClip = '1'; };
      video.onerror = () => { delete root.dataset.opClip; };
      video.src = clip;
    } else if (status === 'ready' || !prefs.photo) {
      if (status === 'ready' && prefs.photo) rememberClip(theme, null);
      delete root.dataset.opClip;
      unload(video);
    }
  }, [clip, status, prefs.photo, theme]);
  useEffect(() => () => {
    delete document.documentElement.dataset.opClip;
    document.querySelectorAll<HTMLVideoElement>('.op .ink-clip').forEach(unload);
  }, []);

  // The uploaded silhouette, in the ink when there is no picture.
  useEffect(() => {
    const root = document.documentElement;
    if (silhouette) { root.style.setProperty('--op-sil', `url("${silhouette}")`); root.dataset.opSil = '1'; }
    return () => { root.style.removeProperty('--op-sil'); delete root.dataset.opSil; };
  }, [silhouette]);

  // The uploaded emblem: under 桔梗's name, or in place of the crest inside 時雨's ensō.
  useEffect(() => {
    const root = document.documentElement;
    if (icon) { root.style.setProperty('--op-icon', `url("${icon}")`); root.dataset.opIcon = '1'; }
    return () => { root.style.removeProperty('--op-icon'); delete root.dataset.opIcon; };
  }, [icon]);

  // The sound button reflects the preference (sound needs a gesture to start).
  useEffect(() => {
    const button = document.getElementById('op-sound');
    const label = document.getElementById('op-sound-label');
    const language = introLanguage();
    const on = prefs.sfx && audioReady();
    soundRef.current = on;
    button?.setAttribute('aria-pressed', String(on));
    if (label) label.textContent = on ? soundLabels[language].on : soundLabels[language].off;
  }, [prefs.sfx]);

  useEffect(() => {
    const root = document.documentElement;
    const el = document.getElementById('wafu-opening');
    if (!el) { callbacks.current.onDone(); return; }
    const language = introLanguage();
    const sound = document.getElementById('op-sound');
    let alive = true;
    let done = false;
    const timers: number[] = [];
    const wait = (ms: number) => new Promise<void>((resolve) => { timers.push(window.setTimeout(resolve, ms)); });

    // On a fresh load the boot script already shows the opening; from the settings it is replayed:
    // shown again with its CSS animations restarted.
    const w = window as Window & { __wafuIntroT?: number };
    if (w.__wafuIntroT) { window.clearTimeout(w.__wafuIntroT); w.__wafuIntroT = undefined; }
    if (!root.dataset.wafuIntro) {
      root.dataset.wafuIntro = '1';
      el.style.display = 'none';
      void el.offsetWidth;
      el.style.display = '';
    }
    markIntroSeen();
    root.dataset.op = 'loading';
    root.dataset.opStep = '';
    el.setAttribute('aria-label', spoken[language]);

    const setStep = (n: number) => {
      root.dataset.opStep = Array.from({ length: n }, (_, i) => i + 1).join(' ');
      playSfx('tick', theme);
      if (n === 1) playSfx('ink', theme);
    };

    const cleanup = () => {
      delete root.dataset.op;
      delete root.dataset.opStep;
      delete root.dataset.opFade;
      delete root.dataset.opHold;
      delete root.dataset.wafuIntro;
    };
    const finish = (gesture = false) => {
      if (done) return;
      done = true;
      alive = false;
      timers.forEach(clearTimeout);
      if (gesture && unlockAudio()) playSfx(theme === 'kikyo' ? 'slide' : 'swish', theme);
      cleanup();
      callbacks.current.onDone();
    };
    const stage = (name: 'form' | 'stamp' | 'opening' | 'fading') => {
      root.dataset.op = name;
      if (name === 'form') playSfx('halo', theme);
      else if (name === 'stamp') { if (theme === 'shigure') playSfx('pop', theme); else if (root.dataset.opIcon) playSfx('stamp', theme); }
      else if (name === 'opening') playSfx(theme === 'kikyo' ? 'slide' : 'swish', theme);
    };

    const onClick = (event: MouseEvent) => {
      if (sound && sound.contains(event.target as Node)) return;
      finish(true);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' && event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      finish(true);
    };
    const onSound = (event: MouseEvent) => {
      event.stopPropagation();
      if (soundRef.current) { setMediaPrefs({ sfx: false }); return; }
      setMediaPrefs({ sfx: true });
      if (unlockAudio()) { soundRef.current = true; sound?.setAttribute('aria-pressed', 'true'); playSfx('tick', theme); }
    };
    el.addEventListener('click', onClick);
    sound?.addEventListener('click', onSound);
    window.addEventListener('keydown', onKey);

    void (async () => {
      const untilReady = () => readyRef.current ? Promise.resolve() : new Promise<void>((resolve) => { readyWaiters.current.push(resolve); });
      const fonts = document.fonts?.ready ?? Promise.resolve();
      const durations = reduced ? [120, 120, 120, 120] : stepWaits;
      for (let i = 0; i < durations.length; i++) {
        await wait(durations[i]);
        if (i === 0) await Promise.race([fonts, wait(1500)]);
        if (i === durations.length - 1) await Promise.race([untilReady(), wait(readyWaitMs)]);
        if (!alive) return;
        setStep(i + 1);
      }
      await wait(reduced ? 150 : lastStepMs);
      if (!alive) return;
      setStep(stepCount);
      if (reduced) {
        // The finished picture, and then the page through it: nothing moves on the way out.
        stage('stamp');
        await wait(420);
        if (!alive) return;
        root.dataset.opFade = '1';
        callbacks.current.onReveal?.();
        await wait(340);
        if (alive) finish();
        return;
      }
      const film = root.dataset.opClip === '1' ? document.querySelector<HTMLVideoElement>(`.op-${theme} .ink-clip`) : null;
      const { form, stamp, opening } = { ...pace[theme], ...(film ? clipPace : null) };
      stage('form');
      await wait(form);
      if (!alive) return;
      stage('stamp');
      // 桔梗 has nothing to press on unless an emblem was uploaded.
      await wait(root.dataset.opIcon ? Math.max(stamp, 540) : stamp);
      if (!alive) return;
      if (film) {
        // The ink opens, the film plays with nothing in front of it, then the way out as always.
        root.dataset.opHold = '1';
        stage('opening');
        if (film.currentTime > .05) film.currentTime = 0;
        film.play().catch(() => undefined);
        const latest = performance.now() + clipHoldMaxMs;
        while (alive && !film.ended && film.currentTime < clipHold && performance.now() < latest) await wait(40);
        if (!alive) return;
        delete root.dataset.opHold;
      } else stage('opening');
      callbacks.current.onReveal?.();
      await wait(opening);
      if (!alive) return;
      stage('fading');
      await wait(280);
      if (alive) finish();
    })();

    return () => {
      alive = false;
      timers.forEach(clearTimeout);
      el.removeEventListener('click', onClick);
      sound?.removeEventListener('click', onSound);
      window.removeEventListener('keydown', onKey);
      if (!done) cleanup();
    };
  }, [theme, reduced]);

  return null;
}
