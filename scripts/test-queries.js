const assert = require('node:assert');
const { open, addProduct, findByBarcode, checkout, refundSale } = require('../src/db');
const { searchProducts, inventory, salesOn } = require('../src/db/queries');

const db = open(':memory:');
addProduct(db, {
  name: 'Rouge à lèvres Velvet', category: 'Makeup', brand: 'Maybelline',
  variants: [
    { label: 'Rouge 01', barcode: '6111000000011', cost: 400, price: 650, stock: 10, min_stock: 3 },
    { label: 'Rose 02', barcode: '6111000000028', cost: 400, price: 650, stock: 2, min_stock: 3 },
  ],
});
addProduct(db, {
  name: 'Eau de parfum Nuit', category: 'Perfume', brand: 'Lamin',
  variants: [{ label: '50 ml', barcode: '6111000000035', cost: 2000, price: 3200, stock: 5, min_stock: 2 }],
});

assert.strictEqual(searchProducts(db, '').length, 0);
assert.strictEqual(searchProducts(db, 'rouge 01').length, 1);
assert.strictEqual(searchProducts(db, 'maybelline').length, 2);
assert.strictEqual(searchProducts(db, '6111000000028')[0].label, 'Rose 02');
assert.strictEqual(searchProducts(db, 'parfum 50')[0].price, 3200);
assert.strictEqual(searchProducts(db, 'inexistant').length, 0);
assert.ok(!('cost' in searchProducts(db, 'rouge')[0]));

assert.strictEqual(inventory(db, '').length, 3);
assert.strictEqual(inventory(db, 'makeup').length, 2);
assert.strictEqual(inventory(db, 'perfume')[0].cost, 2000);

const id = findByBarcode(db, '6111000000011').variant_id;
const r = checkout(db, { items: [{ variant_id: id, qty: 2 }], paid: 2000 });
const n = new Date();
const today = [n.getFullYear(), String(n.getMonth() + 1).padStart(2, '0'), String(n.getDate()).padStart(2, '0')].join('-');
const list = salesOn(db, today);
assert.strictEqual(list.length, 1);
assert.strictEqual(list[0].status, 'done');
assert.ok(list[0].items.includes('Rouge 01 x2'));
refundSale(db, r.sale_id);
assert.strictEqual(salesOn(db, today)[0].status, 'refunded');
assert.strictEqual(salesOn(db, '2000-01-01').length, 0);

console.log('✅ اختبارات الاستعلامات نجحت');
