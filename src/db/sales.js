const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

function migrateSales(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS sales (
      id INTEGER PRIMARY KEY,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      subtotal REAL NOT NULL,
      discount REAL NOT NULL DEFAULT 0,
      total REAL NOT NULL,
      paid REAL NOT NULL,
      change_due REAL NOT NULL DEFAULT 0,
      method TEXT NOT NULL DEFAULT 'cash',
      status TEXT NOT NULL DEFAULT 'done'
    );
    CREATE TABLE IF NOT EXISTS sale_items (
      id INTEGER PRIMARY KEY,
      sale_id INTEGER NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
      variant_id INTEGER NOT NULL REFERENCES variants(id),
      qty INTEGER NOT NULL,
      unit_price REAL NOT NULL,
      unit_cost REAL NOT NULL,
      discount REAL NOT NULL DEFAULT 0
    );
  `);
}

function checkout(db, cart) {
  const items = (cart && cart.items) || [];
  if (items.length === 0) throw new Error('EMPTY_CART');
  const method = cart.method || 'cash';
  if (!['cash', 'card'].includes(method)) throw new Error('BAD_METHOD');

  const tx = db.transaction(() => {
    const getV = db.prepare('SELECT price, cost, stock FROM variants WHERE id = ?');
    const upd = db.prepare('UPDATE variants SET stock = stock - ? WHERE id = ?');
    const lines = [];
    let subtotal = 0;

    for (const it of items) {
      const qty = Number(it.qty);
      if (!Number.isInteger(qty) || qty <= 0) throw new Error('BAD_QTY');
      const v = getV.get(it.variant_id);
      if (!v) throw new Error('VARIANT_NOT_FOUND');
      if (v.stock < qty) throw new Error('INSUFFICIENT_STOCK');
      const disc = round2(it.discount || 0);
      const line = round2(v.price * qty - disc);
      if (disc < 0 || line < 0) throw new Error('BAD_DISCOUNT');
      upd.run(qty, it.variant_id);
      subtotal = round2(subtotal + line);
      lines.push({ variant_id: it.variant_id, qty, price: v.price, cost: v.cost, disc });
    }

    const discount = round2(cart.discount || 0);
    const total = round2(subtotal - discount);
    if (discount < 0 || total < 0) throw new Error('BAD_DISCOUNT');
    const paid = method === 'cash' ? round2(cart.paid ?? total) : total;
    if (paid < total) throw new Error('INSUFFICIENT_PAYMENT');
    const change = round2(paid - total);

    const saleId = Number(
      db.prepare(
        'INSERT INTO sales (subtotal, discount, total, paid, change_due, method) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(subtotal, discount, total, paid, change, method).lastInsertRowid
    );
    const insItem = db.prepare(
      'INSERT INTO sale_items (sale_id, variant_id, qty, unit_price, unit_cost, discount) VALUES (?, ?, ?, ?, ?, ?)'
    );
    for (const l of lines) insItem.run(saleId, l.variant_id, l.qty, l.price, l.cost, l.disc);

    return { sale_id: saleId, subtotal, discount, total, paid, change };
  });
  return tx();
}

function refundSale(db, saleId) {
  const tx = db.transaction(() => {
    const sale = db.prepare('SELECT status FROM sales WHERE id = ?').get(saleId);
    if (!sale) throw new Error('SALE_NOT_FOUND');
    if (sale.status === 'refunded') throw new Error('ALREADY_REFUNDED');
    const items = db.prepare('SELECT variant_id, qty FROM sale_items WHERE sale_id = ?').all(saleId);
    const upd = db.prepare('UPDATE variants SET stock = stock + ? WHERE id = ?');
    for (const i of items) upd.run(i.qty, i.variant_id);
    db.prepare("UPDATE sales SET status = 'refunded' WHERE id = ?").run(saleId);
  });
  tx();
}

function dailyReport(db, date) {
  const s = db.prepare(
    "SELECT COUNT(*) AS n, COALESCE(SUM(total), 0) AS revenue, COALESCE(SUM(discount), 0) AS disc FROM sales WHERE status = 'done' AND date(created_at) = ?"
  ).get(date);
  const p = db.prepare(`
    SELECT COALESCE(SUM((i.unit_price - i.unit_cost) * i.qty - i.discount), 0) AS gross
    FROM sale_items i JOIN sales s ON s.id = i.sale_id
    WHERE s.status = 'done' AND date(s.created_at) = ?
  `).get(date);
  return { sales: s.n, revenue: round2(s.revenue), profit: round2(p.gross - s.disc) };
}

module.exports = { migrateSales, checkout, refundSale, dailyReport };
