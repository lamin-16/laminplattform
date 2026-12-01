const { app, BrowserWindow, ipcMain, Menu } = require('electron');
const path = require('path');
const db = require('../src/db');

let conn;

function handle(channel, fn) {
  ipcMain.handle(channel, (_e, arg) => {
    try {
      return { ok: true, data: fn(arg) };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1000,
    minHeight: 650,
    title: 'LaminPlattform',
    backgroundColor: '#0f172a',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  Menu.setApplicationMenu(null);
  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
}

app.whenReady().then(() => {
  conn = db.open(path.join(app.getPath('userData'), 'laminplattform.db'));

  handle('products:list', (q) => db.listProducts(conn, q || ''));
  handle('products:byBarcode', (code) => db.findByBarcode(conn, code));
  handle('products:add', (p) => db.addProduct(conn, p));
  handle('stock:low', () => db.lowStock(conn));
  handle('sales:checkout', (cart) => db.checkout(conn, cart));
  handle('sales:refund', (id) => db.refundSale(conn, id));
  handle('reports:daily', (date) => db.dailyReport(conn, date));

  createWindow();
});

app.on('window-all-closed', () => {
  if (conn) conn.close();
  app.quit();
});
