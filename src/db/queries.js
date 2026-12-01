function tokenWhere(text, cols) {
  const tokens = String(text || '').trim().split(/\s+/).filter(Boolean).slice(0, 5);
  if (tokens.length === 0) return { sql: '1 = 1', args: [] };
  const one = '(' + cols.map((c) => `${c} LIKE ?`).join(' OR ') + ')';
  return {
    sql: tokens.map(() => one).join(' AND '),
    args: tokens.flatMap((tk) => cols.map(() => `%${tk}%`)),
  };
}

// بحث سريع لشاشة البيع (بدون سعر التكلفة)
function searchProducts(db, text, limit = 20) {
  if (!String(text || '').trim()) return [];
  const w = tokenWhere(text, ['p.name', 'v.label', 'v.barcode', 'b.name']);
  return db.prepare(`
    SELECT v.id AS variant_id, p.name, v.label, v.barcode, v.price, v.stock, b.name AS brand
    FROM variants v
    JOIN products p ON p.id = v.product_id
    LEFT JOIN brands b ON b.id = p.brand_id
    WHERE p.active = 1 AND ${w.sql}
    ORDER BY p.name, v.label
    LIMIT ?
  `).all(...w.args, limit);
}

// قائمة المخزون الكاملة (مع التكلفة)
function inventory(db, text) {
  const w = tokenWhere(text, ['p.name', 'v.label', 'v.barcode', 'b.name', 'c.name']);
  return db.prepare(`
    SELECT v.id AS variant_id, p.name, v.label, v.barcode, v.cost, v.price, v.stock, v.min_stock,
           c.name AS category, b.name AS brand
    FROM variants v
    JOIN products p ON p.id = v.product_id
    LEFT JOIN categories c ON c.id = p.category_id
    LEFT JOIN brands b ON b.id = p.brand_id
    WHERE p.active = 1 AND ${w.sql}
    ORDER BY p.name, v.label
  `).all(...w.args);
}

// مبيعات يوم معيّن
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

module.exports = { searchProducts, inventory, salesOn };
