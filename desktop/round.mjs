// Round corners on Windows 10, which leaves every window square (Windows 11 and macOS round them by themselves).
// The window stays an ordinary one, so dragging, snapping and the maximise animation keep working: only its shape
// leaves out the corners. Five narrow windows along its edge, which the mouse passes through, draw the smooth line
// and the shadow. Square again while maximised or full screen.
import { BaseWindow, ImageView, ipcMain, nativeImage, screen } from 'electron';
import os from 'node:os';
import { edgeParts, paintPart, stretch, windowShape } from './corners.mjs';

export const squareWindows = process.platform === 'win32' && Number(os.release().split('.')[2]) < 22000;

export function roundCorners(window) {
  let strips = [];
  let color = [52, 55, 63];
  let painted = '';
  let told = null;
  let showing = null;
  let grabbed = null;
  let pixels = screen.dipToScreenRect(window, window.getBounds()); // the page's size

  const isRound = () => !window.isMaximized() && !window.isFullScreen();
  const scaleNow = () => screen.getDisplayMatching(window.getBounds()).scaleFactor;

  const makeStrip = () => {
    const strip = new BaseWindow({
      parent: window, show: false, frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: false,
      focusable: false, skipTaskbar: true, resizable: false, minimizable: false, maximizable: false, fullscreenable: false,
    });
    strip.setIgnoreMouseEvents(true);
    const view = new ImageView();
    strip.contentView.addChildView(view);
    return { strip, view };
  };
  const place = () => {
    const { x, y, width, height } = window.getBounds();
    edgeParts({ width, height }).forEach((part, index) => strips[index]?.strip.setBounds({ ...part, x: x + part.x, y: y + part.y }));
  };
  // Drawn longer than needed, so that a window which grows only shows more of the same picture.
  const paint = () => {
    const { width, height } = window.getBounds(), scale = scaleNow();
    const long = Math.ceil(Math.max(width, height) / 1000) * 1000, wanted = [scale, long, ...color].join();
    if (wanted === painted) return;
    painted = wanted;
    edgeParts({ width: long, height: long }).forEach((part, index) => {
      const { data, ...size } = paintPart(part, { width: long, height: long }, scale, color);
      strips[index].view.setImage(nativeImage.createFromBitmap(data, { ...size, scaleFactor: scale }));
      strips[index].view.setBounds({ x: 0, y: 0, width: part.width, height: part.height });
    });
  };
  const hide = () => {
    clearTimeout(showing);
    showing = null;
    strips.forEach(({ strip }) => strip.hide());
  };
  const show = () => {
    showing = null;
    if (!strips.length) strips = edgeParts({ width: 0, height: 0 }).map(makeStrip);
    paint();
    place();
    strips.forEach(({ strip }) => strip.showInactive());
  };

  const draw = () => {
    const round = isRound();
    if (round !== told) window.webContents.send('desktop:round', round);
    told = round;
    // The frame Windows keeps around a window is seen once the window has a shape, so that is cut off as well.
    window.setShape(round ? windowShape(pixels, scaleNow()) : []);
    if (!round || !window.isVisible() || window.isMinimized()) hide();
    else if (strips.length && strips[0].strip.isVisible()) { paint(); place(); }
    // Once Windows has played its own animation of the window.
    else showing ??= setTimeout(show, 250);
  };

  // WM_SIZE has the page's exact size, which getBounds() rounds to whole points, and comes before anything is drawn
  // at that size ('resize' comes earlier still): what is drawn while the shape cuts it off would stay white.
  window.hookWindowMessage(5, (state, size) => {
    const [width, height] = [size.readUInt16LE(0), size.readUInt16LE(2)];
    if (!width || !height) return; // minimised
    pixels = { width, height };
    draw();
  });
  for (const event of ['moved', 'show', 'restore', 'maximize', 'unmaximize', 'enter-full-screen', 'leave-full-screen']) window.on(event, draw);
  window.on('move', place);
  for (const event of ['hide', 'minimize']) window.on(event, hide);
  screen.on('display-metrics-changed', draw);
  window.on('closed', () => {
    clearTimeout(showing);
    screen.off('display-metrics-changed', draw);
    strips.forEach(({ strip }) => { if (!strip.isDestroyed()) strip.destroy(); });
  });

  // The page draws the inner side of the line, says which colour it has in its theme, and has the edges to grab
  // instead of the frame that was cut off (preload.cjs).
  window.webContents.on('did-finish-load', () => { told = null; draw(); });
  ipcMain.on('desktop:edge', (event, wanted) => {
    if (event.sender !== window.webContents || !/^#[0-9a-f]{6}$/.test(wanted)) return;
    color = [1, 3, 5].map((at) => parseInt(wanted.slice(at, at + 2), 16));
    if (strips.length) paint();
  });
  ipcMain.on('desktop:pull', (event, edge) => {
    if (event.sender !== window.webContents) return;
    const at = screen.getCursorScreenPoint();
    if (typeof edge === 'string') grabbed = { edge, at, bounds: window.getBounds() };
    else if (edge === false) grabbed = null;
    else if (grabbed && isRound()) window.setBounds(stretch(grabbed.bounds, grabbed.edge, at.x - grabbed.at.x, at.y - grabbed.at.y, window.getMinimumSize()));
  });
}
