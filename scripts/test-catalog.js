const assert = require('node:assert');
const { open, addProduct, findByBarcode, checkout } = require('../src/db');
const q = require('../src/db/queries');

const db = open(':memory:');
addProduct(db, {
  name: 'Rouge à lèvres Velvet', category: 'Makeup', brand: 'Maybelline',
  variants: [
    { label: 'Rouge 01', barcode: '6111000000011', cost: 400, price: 650, stock: 10, min_stock: 3 },
    { label: 'Rose 02', barcode: '6111000000028', cost: 400, price: 650, stock: 2, min_stock: 3 },
  ],
});
const inv = q.inventory(db, '');
assert.strictEqual(inv.length, 2);
assert.ok(inv[0].product_id > 0);
const rouge = inv.find((r) => r.label === 'Rouge 01');

// تعديل منتج ونسخة
q.updateItem(db, {
  product_id: rouge.product_id, variant_id: rouge.variant_id,
  name: 'Rouge Velvet Pro', brand: 'Lamin', category: 'Lips',
  label: 'Rouge 01 mat', barcode: '6111000000011', cost: 420, price: 700, min_stock: 4,
});
const after = q.inventory(db, 'velvet pro').find((r) => r.variant_id === rouge.variant_id);
assert.deepStrictEqual(
  [after.name, after.brand, after.category, after.label, after.cost, after.price, after.min_stock],
  ['Rouge Velvet Pro', 'Lamin', 'Lips', 'Rouge 01 mat', 420, 700, 4]
);
assert.throws(() => q.updateItem(db, { ...rouge, name: '', price: 5 }), /NAME_REQUIRED/);
assert.throws(() => q.updateItem(db, { ...rouge, price: 0 }), /PRICE_REQUIRED/);
assert.throws(() => q.updateItem(db, { ...rouge, price: 5, min_stock: -1 }), /BAD_NUMBER/);
assert.throws(() => q.updateItem(db, { ...rouge, price: 5, barcode: '6111000000028' }), /UNIQUE/);
assert.throws(() => q.updateItem(db, { ...rouge, product_id: 9999, price: 5 }), /PRODUCT_NOT_FOUND/);
assert.strictEqual(findByBarcode(db, '6111000000011').price, 700);

// إضافة نسخة جديدة لنفس المنتج
const nid = q.addVariant(db, { product_id: rouge.product_id, label: 'Nude 03', barcode: '6111000000036', cost: 420, price: 700, stock: 6, min_stock: 2 });
assert.ok(nid > 0);
assert.strictEqual(q.inventory(db, '').length, 3);
assert.throws(() => q.addVariant(db, { product_id: rouge.product_id, label: 'x', barcode: '6111000000036', price: 1 }), /UNIQUE/);
assert.throws(() => q.addVariant(db, { product_id: 9999, price: 1 }), /PRODUCT_NOT_FOUND/);

// تنبيه المخزون المنخفض (Rose 02: 2 <= 3)
assert.strictEqual(q.lowStock(db).length, 1);

// بيع ثم حذف نسخة: المبيعات السابقة تبقى، والباركود يتحرر
const r = checkout(db, { items: [{ variant_id: nid, qty: 1 }], paid: 700 });
q.archiveVariant(db, nid);
assert.strictEqual(q.inventory(db, '').length, 2);
assert.strictEqual(findByBarcode(db, '6111000000036'), null);
assert.strictEqual(q.searchProducts(db, 'nude').length, 0);
const n = new Date(); const p2 = (x) => String(x).padStart(2, '0');
const today = `${n.getFullYear()}-${p2(n.getMonth() + 1)}-${p2(n.getDate())}`;
assert.ok(q.salesOn(db, today)[0].items.includes('Nude 03'));
assert.ok(r.sale_id > 0);
q.addVariant(db, { product_id: rouge.product_id, label: 'Nude 04', barcode: '6111000000036', price: 700, stock: 1 });
assert.throws(() => q.archiveVariant(db, nid), /VARIANT_NOT_FOUND/);

// حذف آخر نسخة يؤرشف المنتج كله وتختفي تنبيهاته
const rose = q.inventory(db, 'rose')[0];
q.archiveVariant(db, rose.variant_id);
assert.strictEqual(q.lowStock(db).length, 0);

// بيانات المحل
assert.deepStrictEqual(q.getSettings(db), { store_name: '', store_phone: '', store_address: '', receipt_footer: '' });
const s = q.saveSettings(db, { store_name: '  Parfumerie Lamin ', store_phone: '0550 00 00 00', hacker: 'x' });
assert.strictEqual(s.store_name, 'Parfumerie Lamin');
assert.ok(!('hacker' in s));
assert.strictEqual(q.saveSettings(db, { store_name: 'Nouveau' }).store_phone, '0550 00 00 00');
assert.strictEqual(q.saveSettings(db, { store_name: 'x'.repeat(500) }).store_name.length, 200);

console.log('✅ اختبارات الكتالوج والإعدادات نجحت');
