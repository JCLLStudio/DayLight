const { app, BrowserWindow, ipcMain, protocol, screen } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');

let dashboard;
let timerWindow;
let timerConfig = {};
const preload = path.join(__dirname, 'preload.cjs');
const appRoot = path.resolve(__dirname, '..');
protocol.registerSchemesAsPrivileged([{ scheme: 'daylight', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

const mime = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.svg':'image/svg+xml', '.png':'image/png', '.jpg':'image/jpeg', '.webp':'image/webp', '.json':'application/json' };
async function registerAppProtocol() {
  await protocol.handle('daylight', async request => {
    const pathname = decodeURIComponent(new URL(request.url).pathname);
    const filePath = path.resolve(appRoot, `.${pathname}`);
    if (filePath !== appRoot && !filePath.startsWith(appRoot + path.sep)) return new Response('Not found', { status: 404 });
    try { return new Response(await fs.readFile(filePath), { headers: { 'content-type': mime[path.extname(filePath).toLowerCase()] || 'application/octet-stream' } }); }
    catch { return new Response('Not found', { status: 404 }); }
  });
}

function createDashboard() {
  dashboard = new BrowserWindow({
    width: 1380,
    height: 900,
    minWidth: 800,
    minHeight: 620,
    title: 'Daylight',
    backgroundColor: '#f6f5f0',
    webPreferences: { preload, contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  dashboard.loadURL('daylight://app/index.html');
}

function openTimer(_event, config = {}) {
  timerConfig = {
    task: String(config.task || '').slice(0, 180),
    focusMinutes: Math.min(90, Math.max(1, Number(config.focusMinutes) || 25)),
    breakMinutes: Math.min(30, Math.max(1, Number(config.breakMinutes) || 5)),
    sound: config.sound !== false,
    theme: ['sage', 'ocean', 'sunset', 'midnight'].includes(config.theme) ? config.theme : 'sage'
  };
  if (timerWindow && !timerWindow.isDestroyed()) {
    timerWindow.show();
    timerWindow.focus();
    timerWindow.webContents.send('timer:config', timerConfig);
    return true;
  }
  const display = screen.getPrimaryDisplay().workArea;
  timerWindow = new BrowserWindow({
    width: 285,
    height: 390,
    x: Math.max(display.x, display.x + display.width - 315),
    y: Math.max(display.y, display.y + 55),
    minWidth: 250,
    minHeight: 320,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    alwaysOnTop: true,
    resizable: true,
    skipTaskbar: false,
    hasShadow: true,
    webPreferences: { preload, contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  timerWindow.setAlwaysOnTop(true, 'floating', 1);
  timerWindow.loadURL('daylight://app/html/timer.html');
  timerWindow.once('ready-to-show', () => timerWindow?.webContents.send('timer:config', timerConfig));
  timerWindow.on('closed', () => { timerWindow = null; });
  return true;
}

ipcMain.handle('timer:open', openTimer);
ipcMain.handle('timer:get-config', () => timerConfig);
ipcMain.handle('timer:set-top', (_event, enabled) => {
  if (!timerWindow || timerWindow.isDestroyed()) return false;
  timerWindow.setAlwaysOnTop(Boolean(enabled), 'floating', 1);
  return timerWindow.isAlwaysOnTop();
});
ipcMain.handle('timer:set-opacity', (_event, value) => {
  if (!timerWindow || timerWindow.isDestroyed()) return false;
  const opacity = Math.min(1, Math.max(0.3, Number(value) || 1));
  timerWindow.setOpacity(opacity);
  return opacity;
});
ipcMain.handle('timer:close', () => {
  if (timerWindow && !timerWindow.isDestroyed()) timerWindow.close();
  return true;
});
app.whenReady().then(() => {
  registerAppProtocol();
  createDashboard();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createDashboard(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
