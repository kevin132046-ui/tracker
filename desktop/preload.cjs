// The page's only link to the app: window buttons, window tiling and a few folder/zoom commands.
// The page switches to its desktop layout when window.optionflowDesktop is there (lib/desktop.ts).
// eslint-disable-next-line @typescript-eslint/no-require-imports -- a sandboxed preload must be CommonJS
const { contextBridge, ipcRenderer, webFrame } = require('electron');

contextBridge.exposeInMainWorld('optionflowDesktop', {
  platform: process.platform,
  run: (command) => { ipcRenderer.send('desktop:run', String(command)); },
});

// The renderer sees which slots are populated, never the decrypted values.
if (process.isMainFrame) contextBridge.exposeInMainWorld('optionflowKeyVault', {
  status: () => ipcRenderer.sendSync('desktop:keys-status'),
  save: ({ openai, anthropic, openaiAdmin }) => ipcRenderer.invoke('desktop:keys-save', { openai, anthropic, openaiAdmin }),
});

// Windows 10 only (round.mjs): the page draws the inner side of the window's round edge (app/desktop.css) and
// says which colour it has in the current theme, so that the outer side gets the same.
let told = '';
const matchEdge = () => {
  const root = document.documentElement;
  if (!root.hasAttribute('data-desk-round')) return;
  root.style.setProperty('--desk-zoom', String(webFrame.getZoomFactor()));
  const [red, green, blue] = getComputedStyle(root, '::after').borderTopColor.match(/[\d.]+/g).map(Number);
  const color = `#${[red, green, blue].map((part) => Math.round(part * 255).toString(16).padStart(2, '0')).join('')}`;
  if (color !== told) ipcRenderer.send('desktop:edge', color);
  told = color;
};
// And it has the edges to grab, as the round window has no frame of its own: the top one alone is Electron's.
const addGrips = () => {
  const grips = document.createElement('div');
  grips.className = 'desk-grips';
  for (const edge of ['left', 'right', 'bottom', 'bottom left', 'bottom right']) grips.appendChild(document.createElement('i')).dataset.edge = edge;
  grips.addEventListener('mousedown', (event) => event.preventDefault());
  grips.addEventListener('pointerdown', ({ button, target, pointerId }) => {
    if (button !== 0) return;
    target.setPointerCapture(pointerId);
    ipcRenderer.send('desktop:pull', target.dataset.edge);
  });
  grips.addEventListener('pointermove', ({ target, pointerId }) => { if (target.hasPointerCapture(pointerId)) ipcRenderer.send('desktop:pull'); });
  grips.addEventListener('lostpointercapture', () => ipcRenderer.send('desktop:pull', false));
  document.documentElement.append(grips);
};
ipcRenderer.once('desktop:round', () => {
  new MutationObserver(matchEdge).observe(document.documentElement, { attributes: true, attributeFilter: ['data-wafu', 'data-tone', 'data-desk-round'] });
  window.addEventListener('resize', matchEdge);
  addGrips();
});
ipcRenderer.on('desktop:round', (event, round) => { document.documentElement.toggleAttribute('data-desk-round', round); });
