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
const ps = async (...args) => { const { stdout, stderr } = await sh('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(import.meta.dirname, 'act.ps1'), ...args.map(String)]); if (stderr) console.log('PS', stderr.slice(0, 400)); return stdout.trim(); };
const print = (name, buffer) => { const text = buffer.toString('base64'); for (let i = 0; i * 6000 < text.length; i += 1) console.log(`IMG|${name}|${i}|${text.slice(i * 6000, (i + 1) * 6000)}|`); };
await import('../desktop/main.mjs');

let win;
const js = (code) => win.webContents.executeJavaScript(code);
const say = async (name) => {
  const rim = BaseWindow.getAllWindows().find((other) => other !== win && !(other instanceof BrowserWindow));
  console.log('STATE', name, JSON.stringify({ bounds: win.getBounds(), page: win.getContentBounds(), max: win.isMaximized(), min: win.isMinimized(), full: win.isFullScreen(), snapped: win.isSnapped?.(), round: await js("document.documentElement.hasAttribute('data-desk-round')"), rim: rim && { visible: rim.isVisible(), ...rim.getBounds() }, scale: screen.getDisplayMatching(win.getBounds()).scaleFactor }));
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
  while (!(win = BrowserWindow.getAllWindows().find((other) => other !== back))) await wait(100);
  await new Promise((resolve) => { if (win.webContents.isLoading()) win.webContents.once('did-finish-load', resolve); else resolve(); });
  win.setBounds({ x: Math.round(area.width * 0.12), y: 60, width: Math.min(1300, Math.round(area.width * 0.76)), height: Math.min(840, area.height - 200) });
  win.moveTop(); win.focus();
  await wait(13_000);
  await shot('start');
  await tone('washi'); await wait(700); await shot('light');
  const page = () => { const box = win.getContentBounds(); return pc ? screen.dipToScreenRect(win, box) : box; };
  if (pc) {
    let box = page();
    const mid = path.join(out, 'mid.png');
    await ps('drag', box.x + box.width - 3, box.y + box.height - 3, -160, -90, mid); show('resizing', mid, false); await wait(700); await shot('resized');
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
  if (pc) for (const [step, name] of [[1, '125'], [2, '150']]) { console.log('DPI', await ps('dpi', step)); await wait(2500); win.setBounds({ x: 100, y: 40, width: 900, height: 600 }); await wait(1200); await shot(`dpi${name}`); }
  back.destroy();
  win.close();
  setTimeout(() => { console.log('STILL RUNNING'); app.exit(3); }, 10_000);
}
app.on('quit', () => console.log('QUIT'));
app.whenReady().then(lab).catch((error) => { console.log('LAB ERROR', error?.stack ?? error); app.exit(1); });
