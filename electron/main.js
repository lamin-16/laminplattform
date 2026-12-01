const { app, BrowserWindow, ipcMain, Menu, dialog } = require('electron');
const fs = require('fs');
const path = require('path');
const db = require('../src/db');
const queries = require('../src/db/queries');

let conn = null;
let win = null;

function handle(channel, fn) {
  ipcMain.handle(channel, (_e, arg) => {
    try {
      return { ok: true, data: fn(arg) };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });
}

// نسخة احتياطية يومية عند فتح البرنامج (آخر 14 نسخة)
function dailyBackup() {
  try {
    const dir = path.join(app.getPath('userData'), 'backups');
    fs.mkdirSync(dir, { recursive: true });
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const name = `laminplattform-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.db`;
    const target = path.join(dir, name);
    if (!fs.existsSync(target)) conn.backup(target).catch(() => {});
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.db')).sort();
    files.slice(0, Math.max(0, files.length - 14)).forEach((f) => {
      try {
        fs.unlinkSync(path.join(dir, f));
      } catch (_) {
        /* ignore */
      }
    });
  } catch (_) {
    /* النسخ الاحتياطي لا يجب أن يمنع تشغيل البرنامج */
  }
}

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1000,
    minHeight: 650,
    title: 'LaminPlattform',
    backgroundColor: '#0f172a',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  Menu.setApplicationMenu(null);
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  // Ctrl+Shift+I لفتح أدوات المطوّر عند الحاجة لتشخيص مشكلة
  win.webContents.on('before-input-event', (_e, input) => {
    if (input.type === 'keyDown' && input.control && input.shift && String(input.key).toLowerCase() === 'i') {
      win.webContents.toggleDevTools();
    }
  });
  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  win.on('closed', () => {
    win = null;
  });
}

function start() {
  try {
    conn = db.open(path.join(app.getPath('userData'), 'laminplattform.db'));
  } catch (err) {
    dialog.showErrorBox('LaminPlattform', 'Database error: ' + err.message);
    app.quit();
    return;
  }

  handle('products:list', (q) => db.listProducts(conn, q || ''));
  handle('products:search', (q) => queries.searchProducts(conn, q));
  handle('products:byBarcode', (code) => db.findByBarcode(conn, code));
  handle('products:inventory', (q) => queries.inventory(conn, q));
  handle('products:add', (p) => db.addProduct(conn, p));
  handle('stock:adjust', (a) => db.adjustStock(conn, Number(a.variant_id), Number(a.delta)));
  handle('stock:low', () => db.lowStock(conn));
  handle('sales:checkout', (cart) => db.checkout(conn, cart));
  handle('sales:refund', (id) => db.refundSale(conn, Number(id)));
  handle('sales:on', (date) => queries.salesOn(conn, String(date)));
  handle('reports:daily', (date) => db.dailyReport(conn, String(date)));

  dailyBackup();
  createWindow();
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });
  app.whenReady().then(start);
  app.on('window-all-closed', () => {
    if (conn) conn.close();
    app.quit();
  });
}
