const Database = require('better-sqlite3');

function migrate(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL UNIQUE
    );
    CREATE TABLE IF NOT EXISTS brands (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL UNIQUE
    );
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      category_id INTEGER REFERENCES categories(id),
      brand_id INTEGER REFERENCES brands(id),
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS variants (
      id INTEGER PRIMARY KEY,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      label TEXT NOT NULL DEFAULT '',
      barcode TEXT UNIQUE,
      cost REAL NOT NULL DEFAULT 0,
      price REAL NOT NULL DEFAULT 0,
      stock INTEGER NOT NULL DEFAULT 0,
      min_stock INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS batches (
      id INTEGER PRIMARY KEY,
      variant_id INTEGER NOT NULL REFERENCES variants(id) ON DELETE CASCADE,
      lot TEXT,
      expiry TEXT,
      qty INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );
  `);
  require('./sales').migrateSales(db);
  require('./queries').migrateExtra(db);
  db.pragma('user_version = 3');
}

function open(file) {
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  migrate(db);
  return db;
}

function getOrCreate(db, table, name) {
  if (!name) return null;
  const row = db.prepare(`SELECT id FROM ${table} WHERE name = ?`).get(name);
  if (row) return row.id;
  return Number(db.prepare(`INSERT INTO ${table} (name) VALUES (?)`).run(name).lastInsertRowid);
}

function addProduct(db, p) {
  const tx = db.transaction(() => {
    const categoryId = getOrCreate(db, 'categories', p.category);
    const brandId = getOrCreate(db, 'brands', p.brand);
    const pid = Number(
      db.prepare('INSERT INTO products (name, category_id, brand_id) VALUES (?, ?, ?)')
        .run(p.name, categoryId, brandId).lastInsertRowid
    );
    const ins = db.prepare(
      'INSERT INTO variants (product_id, label, barcode, cost, price, stock, min_stock) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    for (const v of p.variants || []) {
      ins.run(pid, v.label || '', v.barcode || null, v.cost || 0, v.price || 0, v.stock || 0, v.min_stock || 0);
    }
    return pid;
  });
  return tx();
}

function findByBarcode(db, code) {
  return db.prepare(`
    SELECT v.id AS variant_id, p.name, v.label, v.barcode, v.price, v.stock
    FROM variants v JOIN products p ON p.id = v.product_id
    WHERE v.barcode = ? AND p.active = 1
  `).get(String(code).trim()) || null;
}

function listProducts(db, search = '') {
  const q = `%${search.trim()}%`;
  return db.prepare(`
    SELECT v.id AS variant_id, p.name, v.label, v.barcode, v.price, v.stock,
           c.name AS category, b.name AS brand
    FROM variants v
    JOIN products p ON p.id = v.product_id
    LEFT JOIN categories c ON c.id = p.category_id
    LEFT JOIN brands b ON b.id = p.brand_id
    WHERE p.active = 1 AND (p.name LIKE ? OR v.barcode LIKE ? OR b.name LIKE ?)
    ORDER BY p.name, v.label
  `).all(q, q, q);
}

function adjustStock(db, variantId, delta) {
  const row = db.prepare('SELECT stock FROM variants WHERE id = ?').get(variantId);
  if (!row) throw new Error('VARIANT_NOT_FOUND');
  if (row.stock + delta < 0) throw new Error('INSUFFICIENT_STOCK');
  db.prepare('UPDATE variants SET stock = stock + ? WHERE id = ?').run(delta, variantId);
  return row.stock + delta;
}

function lowStock(db) {
  return db.prepare(`
    SELECT p.name, v.label, v.stock, v.min_stock
    FROM variants v JOIN products p ON p.id = v.product_id
    WHERE p.active = 1 AND v.stock <= v.min_stock
    ORDER BY v.stock
  `).all();
}

module.exports = {
  ...require('./sales'), open, addProduct, findByBarcode, listProducts, adjustStock, lowStock };
