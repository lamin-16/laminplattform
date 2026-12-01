const assert = require('node:assert');
const { open, addProduct, findByBarcode, listProducts, adjustStock, lowStock } = require('../src/db');

const db = open(':memory:');

addProduct(db, {
  name: 'Rouge à lèvres Velvet',
  category: 'Makeup',
  brand: 'Maybelline',
  variants: [
    { label: 'Rouge 01', barcode: '6111000000011', cost: 400, price: 650, stock: 10, min_stock: 3 },
    { label: 'Rose 02', barcode: '6111000000028', cost: 400, price: 650, stock: 2, min_stock: 3 },
  ],
});

assert.strictEqual(listProducts(db).length, 2);
assert.strictEqual(findByBarcode(db, '6111000000011').label, 'Rouge 01');
assert.strictEqual(findByBarcode(db, '000'), null);

assert.throws(() => addProduct(db, { name: 'X', variants: [{ barcode: '6111000000011' }] }));
assert.strictEqual(listProducts(db).length, 2);

const id = findByBarcode(db, '6111000000011').variant_id;
assert.strictEqual(adjustStock(db, id, -4), 6);
assert.throws(() => adjustStock(db, id, -100), /INSUFFICIENT_STOCK/);

assert.strictEqual(lowStock(db).length, 1);
assert.strictEqual(lowStock(db)[0].label, 'Rose 02');

console.log('✅ كل الاختبارات نجحت');
