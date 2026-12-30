// Temporary: ways to draw a round window on Windows 10, one per launch, to compare.
import { app, BaseWindow, BrowserWindow, ImageView, View, nativeImage, screen } from 'electron';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { aroundRound, insideRound } from '../desktop/corners.mjs';

const kind = process.argv.at(-1);
const sh = promisify(execFile), wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const out = path.join(os.tmpdir(), `lab-${kind}`);
fs.mkdirSync(out, { recursive: true });
app.setPath('userData', path.join(out, `data-${Date.now()}`));
const ps = async (...args) => { const { stdout, stderr } = await sh('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(import.meta.dirname, 'act.ps1'), ...args.map(String)]); if (stderr) console.log('PS', stderr.slice(0, 400)); return stdout.trim(); };
const print = (name, buffer) => { const text = buffer.toString('base64'); for (let i = 0; i * 6000 < text.length; i += 1) console.log(`IMG|${name}|${i}|${text.slice(i * 6000, (i + 1) * 6000)}|`); };
app.on('child-process-gone', (event, details) => console.log('GONE', kind, JSON.stringify(details)));

const radius = 10, reach = 24, drop = 4, frame = 8, edge = [209, 196, 177];
const page = (color) => `data:text/html,${encodeURIComponent(`<style>body{margin:0;font:14px sans-serif;background:linear-gradient(180deg,#faf4e8,#c9d8f0);height:100vh}header{height:40px;background:#f3ebdb;border-bottom:1px solid #dcd0ba}:root::after{content:'';position:fixed;inset:0;pointer-events:none;border:1px solid ${color};border-radius:10px;box-shadow:0 0 0 10px ${color}}</style><header></header>`)}`;
const overlay = (parent, bounds) => {
  const rim = new BaseWindow({ parent, show: false, frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: false, focusable: false, skipTaskbar: true, resizable: false, minimizable: false, maximizable: false, fullscreenable: false, title: 'rim', ...bounds });
  rim.setIgnoreMouseEvents(true);
  return rim;
};
/** The part x, y, w, h of what lies around a window of this size at 0, 0: edge line and shadow. */
function around(size, part, scale) {
  const width = Math.round(part.width * scale), height = Math.round(part.height * scale), data = Buffer.alloc(width * height * 4);
  const far = (x, y) => { const qx = Math.abs(x - size.width / 2) - size.width / 2 + radius, qy = Math.abs(y - size.height / 2) - size.height / 2 + radius; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - radius; };
  const part1 = (value) => Math.max(0, Math.min(1, value));
  for (let row = 0; row < height; row += 1) for (let column = 0; column < width; column += 1) {
    const x = part.x + (column + 0.5) / scale, y = part.y + (row + 0.5) / scale, away = far(x, y) * scale;
    const body = part1(0.5 - away), line = Math.min(body, part1(away + 1.5));
    const shade = (1 - body) * 0.32 * part1(1 - Math.max(0, far(x, y - drop)) / (reach - drop)) ** 2, at = (row * width + column) * 4;
    data[at] = edge[2] * line; data[at + 1] = edge[1] * line; data[at + 2] = edge[0] * line; data[at + 3] = 255 * (line + shade);
  }
  return nativeImage.createFromBitmap(data, { width, height, scaleFactor: scale });
}
const parts = ({ width, height }) => [
  { x: -reach, y: -reach, width: width + 2 * reach, height: reach + radius }, { x: -reach, y: height - radius, width: width + 2 * reach, height: reach + radius },
  { x: -reach, y: radius, width: reach + 1, height: height - 2 * radius }, { x: width - 1, y: radius, width: reach + 1, height: height - 2 * radius }];
const picture = (rim, image, bounds) => { const view = new ImageView(); view.setImage(image); view.setBounds(bounds); rim.contentView.addChildView(view); };
const shape = (win) => { const { width, height } = win.getBounds(); win.setShape([{ x: 0, y: radius, width: width + 2 * frame, height: height - 2 * radius }, { x: 0, y: height, width: width + 2 * frame, height: frame }, ...insideRound({ x: frame, y: 0, width, height }, radius).slice(1)]); };

const kinds = {
  // nothing: how Windows itself draws it
  plain: () => {},
  // only the window's own shape
  shape: (win) => { shape(win); },
  shapelate: (win) => { setTimeout(() => shape(win), 700); },
  // one window over everything, transparent in the middle
  overlay: (win) => {
    shape(win);
    const box = win.getBounds(), scale = screen.getDisplayMatching(box).scaleFactor, rim = overlay(win, { x: box.x - reach, y: box.y - reach, width: box.width + 2 * reach, height: box.height + 2 * reach });
    for (const part of parts(box)) picture(rim, around(box, part, scale), { ...part, x: part.x + reach, y: part.y + reach });
    setTimeout(() => rim.showInactive(), 250);
  },
  // four narrow windows, one along each side
  strips: (win) => {
    shape(win);
    const box = win.getBounds(), scale = screen.getDisplayMatching(box).scaleFactor;
    for (const part of parts(box)) { const rim = overlay(win, { ...part, x: box.x + part.x, y: box.y + part.y }); picture(rim, around(box, part, scale), { x: 0, y: 0, width: part.width, height: part.height }); setTimeout(() => rim.showInactive(), 250); }
  },
  // as pushed: views and a hole in the shape
  hole: (win) => {
    shape(win);
    const box = win.getBounds(), area = { width: box.width + 2 * reach, height: box.height + 2 * reach }, rim = overlay(win, { x: box.x - reach, y: box.y - reach, ...area });
    const view = new View(); view.setBackgroundColor('#d1c4b1'); view.setBounds({ x: reach, y: reach, width: box.width, height: box.height }); view.setBorderRadius(radius); rim.contentView.addChildView(view);
    rim.setShape(aroundRound({ x: reach + 1, y: reach + 1, width: box.width - 2, height: box.height - 2 }, radius - 1, area));
    setTimeout(() => rim.showInactive(), 250);
  },
};
const shot = async (name, win) => {
  const file = path.join(out, `${name}.png`), title = `${kind}-${name}`;
  await ps('shot', file);
  const full = nativeImage.createFromPath(file), size = full.getSize(), box = screen.dipToScreenRect(win, win.getBounds());
  print(`${title}.jpg`, full.resize({ width: 960, quality: 'best' }).toJPEG(75));
  [[box.x, box.y], [box.x + box.width, box.y], [box.x, box.y + box.height], [box.x + box.width, box.y + box.height]].forEach(([x, y], i) => print(`${title}-c${i}.png`, full.crop({ x: Math.max(0, x - 22), y: Math.max(0, y - 22), width: 44, height: 44 }).toPNG()));
  return size;
};
app.whenReady().then(async () => {
  const area = screen.getPrimaryDisplay().bounds;
  const back = new BrowserWindow({ ...area, frame: false, focusable: false, skipTaskbar: true });
  await back.loadURL('data:text/html,<body style="margin:0;height:100vh;background:linear-gradient(90deg,white 0 50%25,%231c222e 50%25)">');
  const win = new BrowserWindow({ x: 460, y: 140, width: 1000, height: 640, titleBarStyle: 'hidden', backgroundColor: '#0c0d11', title: 'main', show: false });
  win.on('page-title-updated', (event) => event.preventDefault());
  win.once('ready-to-show', () => { win.show(); kinds[kind](win); });
  await win.loadURL(page(`rgb(${edge})`));
  await wait(2200);
  await shot('first', win);
  console.log('GPU', kind, JSON.stringify(app.getGPUFeatureStatus()));
  console.log('WINDOW', kind, await ps('window', 'main')); if (BaseWindow.getAllWindows().length > 2) console.log('WINDOW', kind, await ps('window', 'rim'));
  if (kind === 'overlay' || kind === 'strips') {
    const box = win.getBounds();
    // edges, inside and outside of what one sees
    for (const [name, x, y, dx, dy] of [['right, 2 inside', box.x + box.width - 2, box.y + 300, 40, 0], ['right, 4 outside', box.x + box.width + 4, box.y + 300, 40, 0], ['corner, 5 inside', box.x + box.width - 5, box.y + box.height - 5, 40, 30], ['corner, 3 outside', box.x + box.width + 3, box.y + box.height + 3, 40, 30], ['top, 2 inside', box.x + 400, box.y + 2, 0, -30]]) {
      await ps('drag', x, y, dx, dy); await wait(300);
      console.log('GRAB', kind, name, JSON.stringify(win.getBounds())); win.setBounds(box); await wait(200);
    }
  }
  if (kind === 'plain') console.log('METRICS', (await ps('metrics')).replace(/\s*\n\s*/g, ' | '));
  app.exit(0);
}).catch((error) => { console.log('LAB ERROR', error?.stack ?? error); app.exit(1); });
