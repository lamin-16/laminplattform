const { app, BrowserWindow, ipcMain, Menu, dialog, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const db = require('../src/db');
const queries = require('../src/db/queries');
const backup = require('./backup');

let conn = null;
let win = null;
let dbPath = '';
let backupsDir = '';

const MSG = {
  ar: {
    title: 'استرجاع نسخة احتياطية',
    text: 'سيتم استبدال كل بيانات البرنامج الحالية بمحتوى النسخة المختارة.\nتُحفظ نسخة أمان من بياناتك الحالية تلقائياً قبل الاسترجاع.\nهل تريد المتابعة؟',
    yes: 'استرجاع',
    no: 'إلغاء',
    saveTitle: 'حفظ نسخة احتياطية',
    openTitle: 'اختر ملف النسخة الاحتياطية',
  },
  fr: {
    title: 'Restaurer une sauvegarde',
    text: 'Toutes les données actuelles seront remplacées par celles de la sauvegarde choisie.\nUne copie de sécurité de vos données actuelles est faite automatiquement avant la restauration.\nVoulez-vous continuer ?',
    yes: 'Restaurer',
    no: 'Annuler',
    saveTitle: 'Enregistrer une sauvegarde',
    openTitle: 'Choisir le fichier de sauvegarde',
  },
};
const msg = (lang) => MSG[lang === 'fr' ? 'fr' : 'ar'];

function handle(channel, fn) {
  ipcMain.handle(channel, async (_e, arg) => {
    try {
      return { ok: true, data: await fn(arg) };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });
}

// نسخة احتياطية يومية (عند الفتح ثم كل 6 ساعات إن بقي البرنامج مفتوحاً)
function dailyBackup() {
  try {
    fs.mkdirSync(backupsDir, { recursive: true });
    const target = path.join(backupsDir, `laminplattform-${backup.dayStamp()}.db`);
    if (!fs.existsSync(target)) conn.backup(target).catch(() => {});
    backup.pruneBackups(backupsDir);
  } catch (_) {
    /* النسخ الاحتياطي لا يجب أن يمنع تشغيل البرنامج */
  }
}

async function restoreFrom(src) {
  if (path.resolve(src) === path.resolve(dbPath)) throw new Error('SAME_FILE');
  if (!backup.isValidBackup(src, Database)) throw new Error('INVALID_BACKUP');
  fs.mkdirSync(backupsDir, { recursive: true });
  await conn.backup(path.join(backupsDir, `before-restore-${backup.fullStamp()}.db`));
  conn.close();
  conn = null;
  backup.removeSidecars(dbPath);
  fs.copyFileSync(src, dbPath);
  app.relaunch();
  app.exit(0);
}

function createWindow() {
  win = new BrowserWindow({
    width: 1366,
    height: 820,
    minWidth: 900,
    minHeight: 600,
    title: 'LaminPlattform',
    backgroundColor: '#F8FAFC',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  Menu.setApplicationMenu(null);
  win.once('ready-to-show', () => {
    win.maximize();
    win.show();
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  // Ctrl+Shift+I لفتح أدوات المطوّر عند الحاجة للدعم الفني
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
  dbPath = path.join(app.getPath('userData'), 'laminplattform.db');
  backupsDir = path.join(app.getPath('userData'), 'backups');
  try {
    conn = db.open(dbPath);
  } catch (err) {
    dialog.showErrorBox('LaminPlattform', 'Database error: ' + err.message);
    app.quit();
    return;
  }

  // المنتجات والمخزون
  handle('products:search', (q) => queries.searchProducts(conn, q));
  handle('products:byBarcode', (code) => db.findByBarcode(conn, code));
  handle('products:inventory', (q) => queries.inventory(conn, q));
  handle('products:add', (p) => db.addProduct(conn, p));
  handle('products:update', (d) => queries.updateItem(conn, d));
  handle('products:addVariant', (d) => queries.addVariant(conn, d));
  handle('products:archive', (id) => queries.archiveVariant(conn, Number(id)));
  handle('stock:adjust', (a) => db.adjustStock(conn, Number(a.variant_id), Number(a.delta)));
  handle('stock:low', () => queries.lowStock(conn));
  // المبيعات والتقارير
  handle('sales:checkout', (cart) => db.checkout(conn, cart));
  handle('sales:refund', (id) => db.refundSale(conn, Number(id)));
  handle('sales:on', (date) => queries.salesOn(conn, String(date)));
  handle('reports:daily', (date) => db.dailyReport(conn, String(date)));
  // الإعدادات
  handle('settings:get', () => queries.getSettings(conn));
  handle('settings:save', (s) => queries.saveSettings(conn, s));
  // معلومات البرنامج والنسخ الاحتياطي
  handle('app:info', () => ({
    version: app.getVersion(),
    dataDir: app.getPath('userData'),
    dbPath,
    backupsDir,
    backups: backup.listBackups(backupsDir).slice(0, 20),
  }));
  handle('backup:create', async (o) => {
    const m = msg(o && o.lang);
    const r = await dialog.showSaveDialog(win, {
      title: m.saveTitle,
      defaultPath: path.join(app.getPath('documents'), `laminplattform-backup-${backup.fullStamp()}.db`),
      filters: [{ name: 'LaminPlattform', extensions: ['db'] }],
    });
    if (r.canceled || !r.filePath) return { canceled: true };
    await conn.backup(r.filePath);
    return { canceled: false, path: r.filePath };
  });
  handle('backup:restore', async (o) => {
    const m = msg(o && o.lang);
    const pick = await dialog.showOpenDialog(win, {
      title: m.openTitle,
      defaultPath: backupsDir,
      properties: ['openFile'],
      filters: [{ name: 'LaminPlattform', extensions: ['db'] }],
    });
    if (pick.canceled || !pick.filePaths || !pick.filePaths[0]) return { canceled: true };
    const ask = await dialog.showMessageBox(win, {
      type: 'warning',
      title: m.title,
      message: m.title,
      detail: m.text,
      buttons: [m.yes, m.no],
      defaultId: 1,
      cancelId: 1,
      noLink: true,
    });
    if (ask.response !== 0) return { canceled: true };
    await restoreFrom(pick.filePaths[0]);
    return { canceled: false };
  });
  handle('app:openFolder', async (which) => {
    const dir = which === 'backups' ? backupsDir : app.getPath('userData');
    fs.mkdirSync(dir, { recursive: true });
    const err = await shell.openPath(dir);
    if (err) throw new Error(err);
    return true;
  });

  dailyBackup();
  setInterval(dailyBackup, 6 * 60 * 60 * 1000);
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
    if (conn) {
      try {
        conn.pragma('wal_checkpoint(TRUNCATE)');
      } catch (_) {
        /* ignore */
      }
      conn.close();
    }
    app.quit();
  });
}
