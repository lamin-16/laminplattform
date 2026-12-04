// ---------- أدوات مساعدة ----------
function tokenWhere(text, cols) {
  const tokens = String(text || '').trim().split(/\s+/).filter(Boolean).slice(0, 5);
  if (tokens.length === 0) return { sql: '1 = 1', args: [] };
  const one = '(' + cols.map((c) => `${c} LIKE ?`).join(' OR ') + ')';
  return {
    sql: tokens.map(() => one).join(' AND '),
    args: tokens.flatMap((tk) => cols.map(() => `%${tk}%`)),
  };
}

function getOrCreate(db, table, name) {
  const n = String(name || '').trim();
  if (!n) return null;
  const row = db.prepare(`SELECT id FROM ${table} WHERE name = ?`).get(n);
  if (row) return row.id;
  return Number(db.prepare(`INSERT INTO ${table} (name) VALUES (?)`).run(n).lastInsertRowid);
}

function cleanVariant(v) {
  const price = Number(v.price);
  const cost = Number(v.cost || 0);
  const minStock = Number(v.min_stock || 0);
  if (!(price > 0)) throw new Error('PRICE_REQUIRED');
  if (!(cost >= 0) || !Number.isInteger(minStock) || minStock < 0) throw new Error('BAD_NUMBER');
  return {
    label: String(v.label || '').trim(),
    barcode: String(v.barcode || '').trim() || null,
    cost,
    price,
    min_stock: minStock,
  };
}

// ---------- ترحيل إضافي: عمود active للنسخ ----------
function migrateExtra(db) {
  const cols = db.prepare('PRAGMA table_info(variants)').all().map((c) => c.name);
  if (!cols.includes('active')) {
    db.exec('ALTER TABLE variants ADD COLUMN active INTEGER NOT NULL DEFAULT 1');
  }
}

// ---------- البحث والمخزون ----------
// بحث سريع لشاشة البيع (بدون سعر التكلفة)
function searchProducts(db, text, limit = 20) {
  if (!String(text || '').trim()) return [];
  const w = tokenWhere(text, ['p.name', 'v.label', 'v.barcode', 'b.name']);
  return db.prepare(`
    SELECT v.id AS variant_id, p.name, v.label, v.barcode, v.price, v.stock, b.name AS brand
    FROM variants v
    JOIN products p ON p.id = v.product_id
    LEFT JOIN brands b ON b.id = p.brand_id
    WHERE p.active = 1 AND v.active = 1 AND ${w.sql}
    ORDER BY p.name, v.label
    LIMIT ?
  `).all(...w.args, limit);
}

// قائمة المخزون الكاملة (مع التكلفة)
function inventory(db, text) {
  const w = tokenWhere(text, ['p.name', 'v.label', 'v.barcode', 'b.name', 'c.name']);
  return db.prepare(`
    SELECT v.id AS variant_id, p.id AS product_id, p.name, v.label, v.barcode, v.cost, v.price,
           v.stock, v.min_stock, c.name AS category, b.name AS brand
    FROM variants v
    JOIN products p ON p.id = v.product_id
    LEFT JOIN categories c ON c.id = p.category_id
    LEFT JOIN brands b ON b.id = p.brand_id
    WHERE p.active = 1 AND v.active = 1 AND ${w.sql}
    ORDER BY p.name, v.label
  `).all(...w.args);
}

function lowStock(db) {
  return db.prepare(`
    SELECT p.name, v.label, v.stock, v.min_stock
    FROM variants v JOIN products p ON p.id = v.product_id
    WHERE p.active = 1 AND v.active = 1 AND v.stock <= v.min_stock
    ORDER BY v.stock
  `).all();
}

// ---------- تعديل المنتجات ----------
// يعدّل بيانات المنتج (الاسم/العلامة/الفئة) ونسخة واحدة (التسمية/الباركود/التكلفة/السعر/الحد الأدنى)
function updateItem(db, d) {
  const name = String(d.name || '').trim();
  if (!name) throw new Error('NAME_REQUIRED');
  const c = cleanVariant(d);
  const tx = db.transaction(() => {
    const p = db.prepare('SELECT id FROM products WHERE id = ? AND active = 1').get(d.product_id);
    if (!p) throw new Error('PRODUCT_NOT_FOUND');
    db.prepare('UPDATE products SET name = ?, category_id = ?, brand_id = ? WHERE id = ?').run(
      name, getOrCreate(db, 'categories', d.category), getOrCreate(db, 'brands', d.brand), d.product_id
    );
    const r = db.prepare(
      'UPDATE variants SET label = ?, barcode = ?, cost = ?, price = ?, min_stock = ? WHERE id = ? AND product_id = ? AND active = 1'
    ).run(c.label, c.barcode, c.cost, c.price, c.min_stock, d.variant_id, d.product_id);
    if (r.changes === 0) throw new Error('VARIANT_NOT_FOUND');
  });
  tx();
}

// إضافة نسخة جديدة (لون/حجم) لمنتج موجود
function addVariant(db, d) {
  const c = cleanVariant(d);
  const stock = Number(d.stock || 0);
  if (!Number.isInteger(stock) || stock < 0) throw new Error('BAD_NUMBER');
  const p = db.prepare('SELECT id FROM products WHERE id = ? AND active = 1').get(d.product_id);
  if (!p) throw new Error('PRODUCT_NOT_FOUND');
  return Number(
    db.prepare(
      'INSERT INTO variants (product_id, label, barcode, cost, price, stock, min_stock) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(d.product_id, c.label, c.barcode, c.cost, c.price, stock, c.min_stock).lastInsertRowid
  );
}

// حذف نسخة من القوائم (المبيعات السابقة تبقى محفوظة) ويتحرر الباركود لإعادة استعماله
function archiveVariant(db, variantId) {
  const tx = db.transaction(() => {
    const v = db.prepare('SELECT product_id FROM variants WHERE id = ? AND active = 1').get(variantId);
    if (!v) throw new Error('VARIANT_NOT_FOUND');
    db.prepare('UPDATE variants SET active = 0, barcode = NULL WHERE id = ?').run(variantId);
    const left = db.prepare('SELECT COUNT(*) AS n FROM variants WHERE product_id = ? AND active = 1').get(v.product_id);
    if (left.n === 0) db.prepare('UPDATE products SET active = 0 WHERE id = ?').run(v.product_id);
  });
  tx();
}

// ---------- المبيعات ----------
function salesOn(db, date) {
  return db.prepare(`
    SELECT s.id, s.created_at, s.total, s.method, s.status,
      (SELECT group_concat(p.name || CASE WHEN v.label <> '' THEN ' ' || v.label ELSE '' END || ' x' || i.qty, ', ')
         FROM sale_items i
         JOIN variants v ON v.id = i.variant_id
         JOIN products p ON p.id = v.product_id
        WHERE i.sale_id = s.id) AS items
    FROM sales s
    WHERE date(s.created_at) = ?
    ORDER BY s.id DESC
  `).all(date);
}

// ---------- بيانات المحل ----------
const SETTING_KEYS = ['store_name', 'store_phone', 'store_address', 'receipt_footer'];

function getSettings(db) {
  const out = {};
  SETTING_KEYS.forEach((k) => { out[k] = ''; });
  for (const r of db.prepare('SELECT key, value FROM settings').all()) {
    if (SETTING_KEYS.includes(r.key)) out[r.key] = r.value || '';
  }
  return out;
}

function saveSettings(db, s) {
  const tx = db.transaction(() => {
    const up = db.prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    );
    for (const k of SETTING_KEYS) {
      if (s && k in s) up.run(k, String(s[k] == null ? '' : s[k]).trim().slice(0, 200));
    }
  });
  tx();
  return getSettings(db);
}

module.exports = {
  migrateExtra, searchProducts, inventory, lowStock,
  updateItem, addVariant, archiveVariant,
  salesOn, getSettings, saveSettings,
};
