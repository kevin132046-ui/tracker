// The page's only link to the app: window buttons, window tiling and a few folder/zoom commands.
// The page switches to its desktop layout when window.optionflowDesktop is there (lib/desktop.ts).
// eslint-disable-next-line @typescript-eslint/no-require-imports -- a sandboxed preload must be CommonJS
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('optionflowDesktop', {
  platform: process.platform,
  run: (command) => { ipcRenderer.send('desktop:run', String(command)); },
});
