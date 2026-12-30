// Temporary: the real app on a machine nobody sits at; prints what it looks like into the log.
import { app, BaseWindow, BrowserWindow, Menu, nativeImage, screen } from 'electron';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const sh = promisify(execFile), wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const out = path.join(os.tmpdir(), 'lab');
fs.mkdirSync(out, { recursive: true });
app.setPath('userData', path.join(out, `data-${Date.now()}`));
const pc = process.platform === 'win32';
const ps = async (...args) => { const { stdout, stderr } = await sh('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(import.meta.dirname, 'act.ps1'), ...args.map((arg) => (typeof arg === 'number' ? String(arg).replace('-', 'n') : arg))]); if (stderr) console.log('PS', stderr.slice(0, 400)); return stdout.trim(); };
const print = (name, buffer) => { const text = buffer.toString('base64'); for (let i = 0; i * 6000 < text.length; i += 1) console.log(`IMG|${name}|${i}|${text.slice(i * 6000, (i + 1) * 6000)}|`); };
const first = { x: 300, y: 80, width: 1300, height: 840 };
fs.mkdirSync(app.getPath('userData'), { recursive: true });
fs.writeFileSync(path.join(app.getPath('userData'), 'desktop.json'), JSON.stringify({ bounds: first }));
await import('../desktop/main.mjs');

let win;
const js = (code) => win.webContents.executeJavaScript(code);
const say = async (name) => {
  const strips = BaseWindow.getAllWindows().filter((other) => !BrowserWindow.getAllWindows().some((page) => page.id === other.id));
  console.log('STATE', name, JSON.stringify({ bounds: win.getBounds(), page: win.getContentBounds(), max: win.isMaximized(), min: win.isMinimized(), full: win.isFullScreen(), snapped: win.isSnapped?.(), round: await js("document.documentElement.hasAttribute('data-desk-round')"), strips: `${strips.filter((strip) => strip.isVisible()).length}/${strips.length}`, scale: screen.getDisplayMatching(win.getBounds()).scaleFactor }));
};
const show = (name, file, corners = true) => {
  const full = nativeImage.createFromPath(file), size = full.getSize();
  print(`${name}.jpg`, full.resize({ width: Math.min(1100, size.width), quality: 'best' }).toJPEG(78));
  if (!corners) return;
  const page = win.getContentBounds(), box = pc ? screen.dipToScreenRect(win, page) : page;
  const by = pc ? 1 : size.width / screen.getPrimaryDisplay().size.width;
  [[box.x, box.y], [box.x + box.width, box.y], [box.x, box.y + box.height], [box.x + box.width, box.y + box.height]].forEach(([x, y], i) => {
    const left = Math.max(0, Math.min(size.width - 44, Math.round(x * by) - 22)), top = Math.max(0, Math.min(size.height - 44, Math.round(y * by) - 22));
    print(`${name}-c${i}.png`, full.crop({ x: left, y: top, width: 44, height: 44 }).toPNG());
  });
};
const shot = async (name, corners) => {
  await say(name);
  const file = path.join(out, `${name}.png`);
  if (pc) await ps('shot', file); else await sh('screencapture', ['-x', file]);
  show(name, file, corners);
};
const tone = (value) => js(`document.documentElement.dataset.tone = '${value}'`);
const run = (command) => js(`window.optionflowDesktop.run('${command}')`);

async function lab() {
  console.log('MACHINE', process.platform, process.arch, os.release(), JSON.stringify(screen.getPrimaryDisplay().bounds));
  const area = screen.getPrimaryDisplay().bounds;
  const back = new BrowserWindow({ ...area, frame: false, focusable: false, skipTaskbar: true });
  await back.loadURL('data:text/html,<body style="margin:0;height:100vh;background:linear-gradient(90deg,white 0 50%25,%231c222e 50%25)">');
  const sheets = pc ? [['burst-left', first.x - 40, first.y - 40], ['burst-right', first.x + first.width - 280, first.y + first.height - 200]].map(([name, x, y]) => ({ name, file: path.join(out, `${name}.png`), done: ps('burst', x, y, 320, 240, path.join(out, `${name}.png`)) })) : [];
  while (!(win = BrowserWindow.getAllWindows().find((other) => other !== back))) await wait(20);
  win.once('show', () => { win.moveTop(); for (const { file } of sheets) fs.writeFileSync(`${file}.shown`, ''); });
  await new Promise((resolve) => { if (win.webContents.isLoading()) win.webContents.once('did-finish-load', resolve); else resolve(); });
  for (const { name, file, done } of sheets) { console.log('STATE', name, await done); print(`${name}.jpg`, nativeImage.createFromPath(file).toJPEG(80)); }
  win.focus();
  await wait(9000);
  await shot('start');
  await tone('washi'); await wait(700); await shot('light');
  const page = () => { const box = win.getContentBounds(); return pc ? screen.dipToScreenRect(win, box) : box; };
  if (pc) {
    let box = page();
    const mid = path.join(out, 'mid.png');
    const pull = async (name, across, down, dx, dy, picture) => { box = page(); const before = win.getBounds(); await ps('drag', box.x + (across < 0 ? box.width + across : across), box.y + (down < 0 ? box.height + down : down), dx, dy, picture ? mid : ''); await wait(350); if (picture) show(`pull ${name}`, mid, false); console.log('STATE pull', name, JSON.stringify(before), '->', JSON.stringify(win.getBounds())); };
    console.log('STATE full', await ps('full'));
    await pull('right', -2, 300, -90, 0, true); await pull('left', 2, 300, -60, 0, true); await pull('bottom', 500, -2, 0, -80); await pull('bottom right', -5, -5, 70, 60, true); await pull('bottom left', 5, -5, 50, -40); await pull('top', 500, 2, 0, 30); await pull('far too small', -2, 300, -900, 0);
    win.setBounds(first); await wait(500); await shot('resized');
    box = page(); await ps('drag', box.x + 420, box.y + 26, 90, 50, mid); show('moving', mid, false); await wait(500); await shot('moved');
    box = page(); await ps('dbl', box.x + 420, box.y + 26); await wait(900); await shot('maximised');
    box = page(); await ps('dbl', box.x + 420, box.y + 26); await wait(900); await shot('restored');
    await ps('snap', 0x25); await wait(1200); await shot('snapped');
    box = page(); await ps('drag', box.x + 420, box.y + 26, 260, 120); await wait(800); await shot('unsnapped');
  }
  win.minimize(); await wait(900); await say('minimised'); win.restore(); await wait(1200); await shot('back');
  await run('tile:left'); await wait(900); await shot('tiled');
  await run('restore'); await wait(900); await say('untiled');
  await run('fullscreen'); await wait(2500); await shot('fullscreen', false); await run('fullscreen'); await wait(2500); await shot('window again', false);
  if (process.platform === 'darwin') {
    const flat = (items) => items.map((item) => (item.type === 'separator' ? '-' : `${item.label}${item.accelerator ? ` [${item.accelerator}]` : ''}${item.submenu ? ` > ${flat(item.submenu.items)}` : ''}`)).join(', ');
    console.log('MENU', flat(Menu.getApplicationMenu().items));
    const press = (menu, label) => Menu.getApplicationMenu().items[menu].submenu.items.find((item) => item.label === label).click();
    press(0, '設定…'); await wait(1200); console.log('SETTINGS', await js("Boolean(document.querySelector('.settings-panel'))")); await shot('settings', false);
    press(3, '顯示或隱藏側邊欄'); await wait(700); console.log('SIDEBAR', await js('document.documentElement.dataset.deskSidebar')); press(3, '顯示或隱藏側邊欄');
    await js("document.querySelector('.settings-close').click()"); await wait(600); press(1, '新增交易…'); await wait(900); console.log('ADD', await js("Boolean(document.querySelector('.modal-backdrop'))")); await shot('add', false);
  }
  if (pc) for (const [step, name] of [[1, '125'], [2, '150']]) { console.log('DPI', await ps('dpi', step)); await wait(2500); await shot(`dpi${name}`); win.setBounds({ x: 101, y: 41, width: 903, height: 601 }); await wait(1000); await shot(`dpi${name}b`); await ps('drag', page().x + 320, page().y + 30, 33, 21); await wait(700); await shot(`dpi${name}c`); }
  back.destroy();
  win.close();
  setTimeout(() => { console.log('STILL RUNNING'); app.exit(3); }, 10_000);
}
app.on('quit', () => console.log('QUIT'));
app.whenReady().then(lab).catch((error) => { console.log('LAB ERROR', error?.stack ?? error); app.exit(1); });
