const assert = require('node:assert');
const { open, addProduct, findByBarcode, checkout, refundSale, dailyReport } = require('../src/db');

const db = open(':memory:');
addProduct(db, {
  name: 'Rouge à lèvres Velvet',
  category: 'Makeup',
  brand: 'Maybelline',
  variants: [{ label: 'Rouge 01', barcode: '6111000000011', cost: 400, price: 650, stock: 10, min_stock: 3 }],
});
const v = findByBarcode(db, '6111000000011');
const stockOf = () => db.prepare('SELECT stock FROM variants WHERE id = ?').get(v.variant_id).stock;
const n = new Date(); const today = [n.getFullYear(), String(n.getMonth() + 1).padStart(2, '0'), String(n.getDate()).padStart(2, '0')].join('-');

const r = checkout(db, {
  items: [{ variant_id: v.variant_id, qty: 2, discount: 50 }],
  discount: 50, method: 'cash', paid: 1500,
});
assert.deepStrictEqual([r.subtotal, r.total, r.change], [1250, 1200, 300]);
assert.strictEqual(stockOf(), 8);
assert.deepStrictEqual(dailyReport(db, today), { sales: 1, revenue: 1200, profit: 400 });

assert.throws(() => checkout(db, { items: [] }), /EMPTY_CART/);
assert.throws(() => checkout(db, { items: [{ variant_id: v.variant_id, qty: 1 }], paid: 100 }), /INSUFFICIENT_PAYMENT/);
assert.throws(() => checkout(db, {
  items: [{ variant_id: v.variant_id, qty: 5 }, { variant_id: v.variant_id, qty: 5 }], paid: 99999,
}), /INSUFFICIENT_STOCK/);
assert.strictEqual(stockOf(), 8);
assert.strictEqual(dailyReport(db, today).sales, 1);

refundSale(db, r.sale_id);
assert.strictEqual(stockOf(), 10);
assert.throws(() => refundSale(db, r.sale_id), /ALREADY_REFUNDED/);
assert.strictEqual(dailyReport(db, today).sales, 0);

console.log('✅ اختبارات البيع نجحت');
