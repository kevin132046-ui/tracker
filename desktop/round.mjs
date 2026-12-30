// Round corners on Windows 10, which leaves every window square (Windows 11 and macOS round them by themselves).
// The window stays an ordinary one, so resizing, snapping to a side and the maximise animation keep working: only
// its shape leaves out the corners. A second window around it, which the mouse passes through, draws the smooth
// edge and the shadow. Square again while maximised, full screen or snapped.
import { BaseWindow, View, ipcMain } from 'electron';
import os from 'node:os';
import { aroundRound, insideRound } from './corners.mjs';

const radius = 10; // the same in app/desktop.css
const reach = 24; // of the shadow on every side
const drop = 4; // the shadow lies a little lower than the window
const steps = 12;

export const squareWindows = process.platform === 'win32' && Number(os.release().split('.')[2]) < 22000;

export function roundCorners(window) {
  const rim = new BaseWindow({
    parent: window, show: false, frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: false,
    focusable: false, skipTaskbar: true, resizable: false, minimizable: false, maximizable: false, fullscreenable: false,
  });
  rim.setIgnoreMouseEvents(true);
  const layer = (color) => {
    const view = new View();
    view.setBackgroundColor(color);
    rim.contentView.addChildView(view);
    return view;
  };
  // Layer upon layer, each smaller and darker, so that the shadow is soft.
  const shadow = Array.from({ length: steps }, (_, step) => layer(`rgba(0, 0, 0, ${((step + 1) * 0.0045).toFixed(4)})`));
  const edge = layer('#34373f');
  let resizing = false;
  let settling = null;
  let showing = null;
  // The page sits a little inside the window: Windows keeps room there to grab the edges.
  let inset = { left: 0, top: 0, right: 0, bottom: 0 };

  const isRound = () => !(window.isMaximized() || window.isFullScreen() || window.isSnapped());
  const pageBounds = () => {
    const { x, y, width, height } = window.getBounds();
    return { x: x + inset.left, y: y + inset.top, width: width - inset.left - inset.right, height: height - inset.top - inset.bottom };
  };
  const hide = () => {
    clearTimeout(showing);
    rim.hide();
  };
  const place = () => {
    const { x, y } = pageBounds();
    rim.setPosition(x - reach, y - reach);
  };
  const draw = () => {
    const round = isRound();
    window.webContents.send('desktop:round', round);
    const { x, y, width, height } = pageBounds();
    window.setShape(round ? insideRound({ x: inset.left, y: inset.top, width, height }, radius) : []);
    if (!round || resizing || !window.isVisible() || window.isMinimized()) {
      hide();
      return;
    }
    // One pixel over the window's own edge, so that no gap shows between the two at any display scale.
    const area = { width: width + 2 * reach, height: height + 2 * reach };
    rim.setBounds({ x: x - reach, y: y - reach, ...area });
    rim.setShape(aroundRound({ x: reach + 1, y: reach + 1, width: width - 2, height: height - 2 }, radius - 1, area));
    shadow.forEach((view, step) => {
      const away = Math.round((reach - drop) * (1 - step / steps));
      view.setBounds({ x: reach - away, y: reach - away + drop, width: width + 2 * away, height: height + 2 * away });
      view.setBorderRadius(radius + away);
    });
    edge.setBounds({ x: reach, y: reach, width, height });
    edge.setBorderRadius(radius);
    if (rim.isVisible()) return;
    // Once Windows has played its own animation of the window.
    clearTimeout(showing);
    showing = setTimeout(() => rim.showInactive(), 250);
  };
  // The page is laid out after 'resize' has been sent, so where it sits is measured a moment later.
  const settle = () => {
    if (window.isDestroyed() || !isRound()) return;
    const outer = window.getBounds(), page = window.getContentBounds();
    const now = { left: page.x - outer.x, top: page.y - outer.y, right: outer.x + outer.width - page.x - page.width, bottom: outer.y + outer.height - page.y - page.height };
    if (Object.keys(now).every((side) => now[side] === inset[side])) return;
    inset = now;
    draw();
  };
  const shape = () => {
    draw();
    clearImmediate(settling);
    settling = setImmediate(settle);
  };

  for (const event of ['resize', 'moved', 'show', 'restore', 'maximize', 'unmaximize', 'enter-full-screen', 'leave-full-screen']) window.on(event, shape);
  window.on('move', place);
  for (const event of ['hide', 'minimize']) window.on(event, hide);
  // While an edge is dragged the shadow would trail behind it.
  window.on('will-resize', () => { resizing = true; });
  window.on('resized', () => { resizing = false; shape(); });
  window.on('closed', () => {
    clearTimeout(showing);
    if (!rim.isDestroyed()) rim.destroy();
  });
  // The page draws the inner side of the edge and says which colour its theme gives it (preload.cjs).
  window.webContents.on('did-finish-load', shape);
  ipcMain.on('desktop:edge', (event, color) => {
    if (event.sender === window.webContents && /^#[0-9a-f]{6}$/.test(color)) edge.setBackgroundColor(color);
  });
}
