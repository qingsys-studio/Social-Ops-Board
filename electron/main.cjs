const { app, BrowserWindow, Menu } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const APP_TITLE = 'QingSys 社媒运营看板';
const APP_ID = 'com.qingsys.social-ops-board';

function resolveIconPath() {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'icon.ico');
  }
  return path.join(__dirname, '..', 'build', 'icon.ico');
}

let mainWindow = null;
let serverHandle = null;
let allowedOrigin = '';
let quitting = false;

function resolveDataDir() {
  if (!app.isPackaged) {
    return path.join(__dirname, '..', 'data');
  }
  if (process.env.PORTABLE_EXECUTABLE_DIR) {
    return path.join(process.env.PORTABLE_EXECUTABLE_DIR, 'data');
  }
  return path.join(app.getPath('userData'), 'data');
}

function isAllowedAppUrl(url) {
  if (!allowedOrigin) return false;
  try {
    const parsed = new URL(url);
    return parsed.origin === allowedOrigin;
  } catch {
    return false;
  }
}

function focusMainWindow() {
  if (!mainWindow) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

async function closeServer() {
  if (!serverHandle) return;
  const handle = serverHandle;
  serverHandle = null;
  try {
    await handle.close();
  } catch (err) {
    console.error('关闭内置服务失败', err);
  }
}

async function createWindow() {
  const dataDir = resolveDataDir();
  const serverModuleUrl = pathToFileURL(path.join(__dirname, '..', 'server.js')).href;
  const { startServer } = await import(serverModuleUrl);
  serverHandle = await startServer({
    dataDir,
    port: 3888,
    allowPortFallback: true,
  });
  allowedOrigin = `http://127.0.0.1:${serverHandle.port}`;

  Menu.setApplicationMenu(null);

  mainWindow = new BrowserWindow({
    width: 1360,
    height: 880,
    minWidth: 1024,
    minHeight: 700,
    title: APP_TITLE,
    icon: resolveIconPath(),
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!isAllowedAppUrl(url)) event.preventDefault();
  });
  mainWindow.webContents.on('will-redirect', (event, url) => {
    if (!isAllowedAppUrl(url)) event.preventDefault();
  });
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    const key = String(input.key || '').toLowerCase();
    if (key === 'f12' || (input.control && input.shift && key === 'i')) {
      mainWindow.webContents.toggleDevTools();
    }
  });
  mainWindow.webContents.on('page-title-updated', (event) => {
    event.preventDefault();
    mainWindow.setTitle(APP_TITLE);
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });
  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  await mainWindow.loadURL(`${allowedOrigin}/`);
}

app.setAppUserModelId(APP_ID);

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    focusMainWindow();
  });

  app.whenReady().then(() => createWindow().catch((err) => {
    console.error(err);
    app.quit();
  }));

  app.on('window-all-closed', async () => {
    if (quitting) return;
    quitting = true;
    await closeServer();
    app.quit();
  });

  app.on('before-quit', async (event) => {
    if (!serverHandle) return;
    event.preventDefault();
    await closeServer();
    app.exit(0);
  });
}
