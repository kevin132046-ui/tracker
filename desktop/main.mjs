// OptionFlow desktop: one window onto the site, served from this computer (server.mjs).
import { app, BrowserWindow, Menu, dialog, ipcMain, safeStorage, screen, session, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { roundCorners, squareWindows } from './round.mjs';
import { defaultPort, keyHeader, seedDefaultBackground, startServer } from './server.mjs';
import { tileBounds } from './tiles.mjs';
import { createKeyVault } from './key-vault.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const mac = process.platform === 'darwin';
const require = createRequire(import.meta.url);
const smokeArg = process.argv.find((arg) => arg.startsWith('--smoke-test'));
const smokeTest = smokeArg !== undefined;
const smokeShot = smokeArg?.includes('=') ? smokeArg.slice(smokeArg.indexOf('=') + 1) : '';

app.setName('OptionFlow');
// The smoke test keeps its data apart from a real install on the same machine.
if (smokeTest) app.setPath('userData', path.join(app.getPath('temp'), `optionflow-smoke-${process.pid}`));

// Packaged: the site and the background sit in resources/; from the repo: ../dist and ./resources.
const siteDir = app.isPackaged ? path.join(process.resourcesPath, 'site') : path.resolve(here, '..', 'dist');
const backgroundJpeg = app.isPackaged ? path.join(process.resourcesPath, 'default-background.jpg') : path.join(here, 'resources', 'default-background.jpg');
const dataDir = path.join(app.getPath('userData'), 'data');
const logDir = path.join(app.getPath('userData'), 'logs');
const settingsFile = path.join(app.getPath('userData'), 'desktop.json');

/** The workerd binary lives inside app.asar's unpacked twin once packaged; spawn cannot read from the archive. */
function pointMiniflareAtWorkerd() {
  if (process.env.MINIFLARE_WORKERD_PATH) return;
  try {
    const binary = require('workerd').default ?? require('workerd');
    if (typeof binary === 'string') process.env.MINIFLARE_WORKERD_PATH = binary.replace(`app.asar${path.sep}`, `app.asar.unpacked${path.sep}`);
  } catch { /* Miniflare finds it itself */ }
}

function readSettings() {
  try { return JSON.parse(fs.readFileSync(settingsFile, 'utf8')); } catch { return {}; }
}
function writeSettings(patch) {
  try {
    fs.mkdirSync(path.dirname(settingsFile), { recursive: true });
    fs.writeFileSync(settingsFile, JSON.stringify({ ...readSettings(), ...patch }, null, 2));
  } catch { /* settings are a convenience */ }
}

let server = null;
let window = null;

const about = () => dialog.showMessageBox(window, { type: 'info', title: 'OptionFlow', message: `OptionFlow 桌面版 ${app.getVersion()}`, detail: `資料存在：\n${dataDir}\n\n程式碼以 MIT License 釋出。` });
const openProject = () => shell.openExternal('https://github.com/kevin132046-ui/tracker');

// On Windows and Linux the window has no menu bar; the page's 「⋯」 menu shows the commands. This menu keeps
// the system shortcuts working (editing, zoom, full screen, close) even if the page itself fails to load.
// On a Mac it is the menu bar at the top of the screen, with the words macOS uses.
function buildMenu() {
  const line = { type: 'separator' };
  // The page's own commands (DeskChrome.tsx): the same as pressing their keys, so a sheet still blocks them.
  const page = (label, key, ...more) => ({
    label,
    accelerator: ['Cmd', ...more, key].join('+'),
    click: () => window?.webContents.sendInputEvent({ type: 'keyDown', keyCode: key, modifiers: ['cmd', ...more] }),
  });
  const template = [
    ...(mac ? [{
      label: 'OptionFlow',
      submenu: [
        { label: '關於 OptionFlow', click: about }, line,
        page('設定…', ','), line,
        { label: '服務', role: 'services' }, line,
        { label: '隱藏 OptionFlow', role: 'hide' },
        { label: '隱藏其他', role: 'hideOthers' },
        { label: '全部顯示', role: 'unhide' }, line,
        { label: '結束 OptionFlow', role: 'quit' },
      ],
    }] : []),
    {
      label: '檔案',
      submenu: [
        ...(mac ? [page('新增交易…', 'N'), page('匯入…', 'O'), page('匯出 CSV', 'E'), line] : []),
        { label: '開啟資料資料夾', click: () => shell.openPath(dataDir) },
        { label: '開啟記錄檔資料夾', click: () => shell.openPath(logDir) }, line,
        { label: '關閉視窗', role: 'close' },
        ...(mac ? [] : [{ label: '結束', role: 'quit' }]),
      ],
    },
    {
      label: '編輯',
      submenu: [
        { label: '還原', role: 'undo' },
        { label: '重做', role: 'redo' }, line,
        { label: '剪下', role: 'cut' },
        { label: '拷貝', role: 'copy' },
        { label: '貼上', role: 'paste' },
        { label: '全選', role: 'selectAll' },
        ...(mac ? [line, page('搜尋', 'F')] : []),
      ],
    },
    {
      label: mac ? '顯示方式' : '檢視',
      submenu: [
        ...(mac ? [page('更新報價', 'R'), page('上一頁', '['), page('下一頁', ']'), page('顯示或隱藏側邊欄', 'S', 'alt'), line] : []),
        { label: '重新載入', role: 'reload', accelerator: 'CmdOrCtrl+Shift+R' },
        { label: '實際大小', role: 'resetZoom' },
        { label: '放大', role: 'zoomIn' },
        { label: '縮小', role: 'zoomOut' }, line,
        { label: '全螢幕', role: 'togglefullscreen' },
        { label: '開發者工具', role: 'toggleDevTools' },
      ],
    },
    // macOS adds its own tiling commands to this one.
    ...(mac ? [{ label: '視窗', role: 'window', submenu: [{ label: '縮到最小', role: 'minimize' }, { label: '縮放', role: 'zoom' }, line, { label: '將所有視窗移至最前', role: 'front' }] }] : []),
    {
      label: '說明',
      ...(mac ? { role: 'help' } : {}),
      submenu: [
        { label: 'GitHub 專案頁', click: openProject },
        ...(mac ? [] : [{ label: `關於 OptionFlow ${app.getVersion()}`, click: about }]),
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// ---------- The page's window buttons and 「⋯」 menu (preload.cjs) ----------
let untiled = null;

function tile(zone) {
  if (!window) return;
  const bounds = tileBounds(zone, screen.getDisplayMatching(window.getBounds()).workArea);
  if (!bounds) return;
  if (!untiled) untiled = window.getNormalBounds();
  if (window.isFullScreen()) window.setFullScreen(false);
  if (window.isMaximized()) window.unmaximize();
  window.setBounds(bounds);
}

function untile() {
  if (!window) return;
  if (window.isFullScreen()) window.setFullScreen(false);
  if (window.isMaximized()) window.unmaximize();
  if (untiled) window.setBounds(untiled);
  untiled = null;
}

const zoomBy = (step) => { if (window) window.webContents.zoomLevel = step ? Math.max(-3, Math.min(4, window.webContents.zoomLevel + step)) : 0; };
const commands = {
  minimize: () => window?.minimize(),
  maximize: () => { if (window?.isMaximized()) window.unmaximize(); else window?.maximize(); },
  close: () => window?.close(),
  restore: untile,
  fullscreen: () => window?.setFullScreen(!window.isFullScreen()),
  'zoom-in': () => zoomBy(0.5),
  'zoom-out': () => zoomBy(-0.5),
  'zoom-reset': () => zoomBy(0),
  'open-data': () => shell.openPath(dataDir),
  'open-logs': () => shell.openPath(logDir),
  project: openProject,
  about,
};

function listenToPage(origin, vault) {
  const trusted = (event) => window && event.sender === window.webContents &&
    event.senderFrame === window.webContents.mainFrame && event.senderFrame?.origin === origin;
  ipcMain.on('desktop:keys-status', (event) => {
    event.returnValue = trusted(event) ? vault.status() : null;
  });
  ipcMain.handle('desktop:keys-save', (event, keys) => {
    if (!trusted(event)) return false;
    const deleting = !keys?.openai && !keys?.anthropic && !keys?.openaiAdmin;
    if (dialog.showMessageBoxSync(window, {
      type: 'question', buttons: ['取消', deleting ? '刪除' : '儲存'], cancelId: 0, defaultId: 0,
      message: deleting ? '確定刪除本機加密保存的所有 AI 金鑰？' : '將目前的 AI 金鑰加密儲存到這台電腦？',
      detail: '這會取代原本儲存的整組金鑰，請先確認已備份。舊版的明文副本需另外刪除。',
    }) !== 1) return false;
    return vault.save(keys);
  });
  ipcMain.on('desktop:run', (event, command) => {
    // Only the app's own page, in its own window.
    if (!trusted(event)) return;
    if (typeof command !== 'string') return;
    if (command.startsWith('tile:')) tile(command.slice(5));
    else if (Object.hasOwn(commands, command)) void commands[command]();
  });
}

/** Right click on text: the usual editing menu. Everything else on the page has its own menu. */
function editMenuOnText(contents) {
  contents.on('context-menu', (event, params) => {
    if (!params.isEditable && !params.selectionText.trim()) return;
    const { editFlags } = params;
    Menu.buildFromTemplate(params.isEditable
      ? [{ label: '剪下', role: 'cut', enabled: editFlags.canCut }, { label: '拷貝', role: 'copy', enabled: editFlags.canCopy }, { label: '貼上', role: 'paste', enabled: editFlags.canPaste }, { type: 'separator' }, { label: '全選', role: 'selectAll' }]
      : [{ label: '拷貝', role: 'copy' }]).popup({ window });
  });
}

/** Only the local site opens inside the window; every other link goes to the system browser. */
function keepLinksOutside(contents, origin) {
  contents.on('will-attach-webview', (event) => event.preventDefault());
  const isLocal = (url) => { try { return new URL(url).origin === origin; } catch { return false; } };
  const openOutside = (url) => { if (/^https?:\/\//i.test(url)) void shell.openExternal(url); };
  contents.setWindowOpenHandler(({ url }) => {
    if (!isLocal(url)) openOutside(url);
    return { action: 'deny' };
  });
  // A link, and an address of the site that would send the window on to another one.
  for (const name of ['will-navigate', 'will-redirect']) {
    contents.on(name, (event) => {
      if (isLocal(event.url)) return;
      event.preventDefault();
      openOutside(event.url);
    });
  }
}

function lockDownSession(origin, key, vault) {
  // The local server answers only requests with this launch's key (server.mjs); only this window has it.
  session.defaultSession.webRequest.onBeforeSendHeaders((details, callback) => {
    const local = details.url.startsWith(`${origin}/`) && window && details.webContentsId === window.webContents.id;
    if (local) details.requestHeaders[keyHeader] = key;
    else for (const name of Object.keys(details.requestHeaders)) {
      if (name.toLowerCase() === keyHeader.toLowerCase()) delete details.requestHeaders[name];
    }
    const trusted = local && (details.initiatorOrigin ?? details.frame?.origin) === origin;
    vault.applyHeaders(details.requestHeaders, trusted ? new URL(details.url).pathname : null);
    callback({ requestHeaders: details.requestHeaders });
  });
  const allowed = new Set(['clipboard-sanitized-write', 'fullscreen']);
  session.defaultSession.setPermissionRequestHandler((contents, permission, callback, details) => {
    callback(allowed.has(permission) && (details.requestingUrl ?? '').startsWith(`${origin}/`));
  });
  session.defaultSession.setPermissionCheckHandler((contents, permission, requestingOrigin) => allowed.has(permission) && requestingOrigin === origin);
  // Backups and CSV exports: ask where to save, starting in Downloads.
  session.defaultSession.on('will-download', (event, item) => {
    item.setSaveDialogOptions({ defaultPath: path.join(app.getPath('downloads'), item.getFilename()) });
  });
}

function createWindow(url) {
  const saved = readSettings().bounds;
  window = new BrowserWindow({
    width: saved?.width ?? 1440,
    height: saved?.height ?? 900,
    x: saved?.x,
    y: saved?.y,
    minWidth: 760,
    minHeight: 560,
    title: 'OptionFlow',
    backgroundColor: '#0c0d11',
    // The page draws the title bar: toolbar, and round buttons at the right (components/desktop).
    titleBarStyle: 'hidden',
    autoHideMenuBar: true,
    show: false,
    icon: path.join(here, 'resources', 'icon.png'),
    webPreferences: { preload: path.join(here, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false },
  });
  if (mac) window.setWindowButtonVisibility(false);
  if (squareWindows) roundCorners(window);
  if (readSettings().maximized) window.maximize();
  keepLinksOutside(window.webContents, url);
  editMenuOnText(window.webContents);
  window.once('ready-to-show', () => window.show());
  window.on('close', () => {
    if (!window.isMaximized() && !window.isFullScreen()) writeSettings({ bounds: window.getBounds() });
    writeSettings({ maximized: window.isMaximized() });
  });
  window.on('closed', () => { window = null; });
  void window.loadURL(url);
  return window;
}

async function start() {
  fs.mkdirSync(logDir, { recursive: true });
  pointMiniflareAtWorkerd();
  const settings = readSettings();
  server = await startServer({ siteDir, dataDir, port: settings.port ?? defaultPort, logFile: path.join(logDir, 'server.log') });
  if (settings.port !== server.port) writeSettings({ port: server.port });
  if (!settings.backgroundSeeded) {
    try {
      await seedDefaultBackground(server, backgroundJpeg);
      writeSettings({ backgroundSeeded: true });
    } catch (error) {
      fs.appendFileSync(path.join(logDir, 'server.log'), `${new Date().toISOString()} default background: ${error}\n`);
    }
  }
  const vault = createKeyVault(safeStorage, path.join(app.getPath('userData'), 'ai-keys.bin'));
  lockDownSession(server.url, server.key, vault);
  listenToPage(server.url, vault);
  buildMenu();
  const win = createWindow(server.url);
  if (smokeTest) await runSmokeTest(win);
}

/**
 * --smoke-test[=shot.png]: open the page, check the data routes answer, optionally save a screenshot,
 * and quit with 0 (or 1 on any failure). Used by CI on every platform the release is built for.
 */
async function runSmokeTest(win) {
  // Stop workerd before exiting, so nothing is left running for CI to wait on.
  const fail = (message) => {
    console.error(`SMOKE FAIL ${message}`);
    const closing = server;
    server = null;
    Promise.resolve(closing?.dispose()).catch(() => undefined).finally(() => app.exit(1));
  };
  const timer = setTimeout(() => fail('timed out'), 90_000);
  try {
    await new Promise((resolve, reject) => {
      win.webContents.once('did-finish-load', resolve);
      win.webContents.once('did-fail-load', (event, code, description) => reject(new Error(`${code} ${description}`)));
    });
    const result = await win.webContents.executeJavaScript(`(async () => {
      const trades = await fetch('/api/trades').then((r) => r.json());
      const background = await fetch('/api/background').then((r) => r.json());
      const root = document.documentElement;
      const vault = window.optionflowKeyVault;
      if (typeof vault?.save !== 'function' || typeof vault?.status !== 'function') throw new Error('Missing key vault bridge');
      const stored = vault.status();
      if (stored !== null && Object.values(stored).some(Boolean)) throw new Error('Smoke profile contains keys');
      return { title: document.title, trades: Array.isArray(trades.trades) ? trades.trades.length : -1, background: background.exists === true, desktop: root.dataset.desktop === '1', round: root.hasAttribute('data-desk-round') };
    })()`);
    console.log(`SMOKE ${JSON.stringify(result)}`);
    if (!/OptionFlow/.test(result.title) || result.trades < 1 || !result.background || !result.desktop || result.round !== squareWindows) throw new Error(JSON.stringify(result));
    if (smokeShot) {
      await new Promise((resolve) => setTimeout(resolve, 12_000));
      const buttons = await win.webContents.executeJavaScript("document.querySelectorAll('.desk-lights button').length");
      if (buttons !== 3) throw new Error(`window buttons: ${buttons}`);
      fs.writeFileSync(smokeShot, (await win.webContents.capturePage()).toPNG());
    }
    clearTimeout(timer);
    console.log('SMOKE OK');
    await server?.dispose();
    server = null;
    app.exit(0);
  } catch (error) {
    clearTimeout(timer);
    fail(error instanceof Error ? error.message : String(error));
  }
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!window) return;
    if (window.isMinimized()) window.restore();
    window.focus();
  });
  app.whenReady().then(start).catch((error) => {
    dialog.showErrorBox('OptionFlow 無法啟動', `${error instanceof Error ? error.message : error}\n\n記錄檔：${logDir}`);
    app.exit(1);
  });
  app.on('window-all-closed', () => app.quit());
  // Stop the local server before the app goes, so workerd does not linger.
  app.on('will-quit', (event) => {
    if (!server) return;
    event.preventDefault();
    const closing = server;
    server = null;
    closing.dispose().catch(() => undefined).finally(() => app.quit());
  });
}
