// للتطوير فقط (npm run dev): بيانات في الذاكرة تحاكي قاعدة البيانات. لا تدخل النسخة النهائية.
const pad = (n) => String(n).padStart(2, '0');
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const stamp = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

const variants = [];
const sales = [];
const settings = { store_name: '', store_phone: '', store_address: '', receipt_footer: '' };
let vid = 0;
let sid = 0;
let pid = 0;

const live = () => variants.filter((v) => !v.gone);
const pub = (v) => ({
  variant_id: v.variant_id, name: v.name, label: v.label, barcode: v.barcode,
  price: v.price, stock: v.stock, brand: v.brand,
});
const tokens = (q) => String(q || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
const matches = (v, q, cols) =>
  tokens(q).every((tk) => cols.some((c) => String(v[c] == null ? '' : v[c]).toLowerCase().includes(tk)));
const taken = (code, exceptId) => variants.some((v) => !v.gone && v.barcode === code && v.variant_id !== exceptId);
const dupError = () => new Error('UNIQUE constraint failed: variants.barcode');

function add(p) {
  const codes = (p.variants || []).map((v) => v.barcode).filter(Boolean);
  if (codes.some((c, i) => codes.indexOf(c) !== i || taken(c))) throw dupError();
  const product_id = ++pid;
  for (const v of p.variants || []) {
    variants.push({
      product_id, variant_id: ++vid, name: p.name, brand: p.brand || null, category: p.category || null,
      label: v.label || '', barcode: v.barcode || null, cost: v.cost || 0, price: v.price || 0,
      stock: v.stock || 0, min_stock: v.min_stock || 0,
    });
  }
}

export function seedDemo() {
  add({
    name: 'Rouge à lèvres Velvet', brand: 'Maybelline', category: 'Makeup',
    variants: [
      { label: 'Rouge 01', barcode: '6111000000011', cost: 400, price: 650, stock: 10, min_stock: 3 },
      { label: 'Rose 02', barcode: '6111000000028', cost: 400, price: 650, stock: 2, min_stock: 3 },
    ],
  });
  add({
    name: 'Crème hydratante', brand: 'Nivea', category: 'Skincare',
    variants: [{ label: '50 ml', barcode: '6111000000035', cost: 300, price: 480, stock: 15, min_stock: 5 }],
  });
  add({
    name: 'Eau de parfum Nuit', brand: 'Lamin', category: 'Perfume',
    variants: [{ label: '100 ml', barcode: '6111000000042', cost: 2000, price: 3200, stock: 6, min_stock: 2 }],
  });
}

export const mock = {
  search: async (q) =>
    (tokens(q).length ? live().filter((v) => matches(v, q, ['name', 'label', 'barcode', 'brand'])) : [])
      .slice(0, 20).map(pub),
  findByBarcode: async (code) => {
    const v = live().find((x) => x.barcode === String(code).trim());
    return v ? pub(v) : null;
  },
  inventory: async (q) =>
    live().filter((v) => matches(v, q, ['name', 'label', 'barcode', 'brand', 'category'])).map((v) => ({ ...v })),
  addProduct: async (p) => add(p),
  updateItem: async (d) => {
    const v = live().find((x) => x.variant_id === d.variant_id);
    if (!v) throw new Error('VARIANT_NOT_FOUND');
    if (!String(d.name || '').trim()) throw new Error('NAME_REQUIRED');
    if (!(Number(d.price) > 0)) throw new Error('PRICE_REQUIRED');
    const code = String(d.barcode || '').trim() || null;
    if (code && taken(code, v.variant_id)) throw dupError();
    variants.filter((x) => x.product_id === v.product_id).forEach((x) => {
      x.name = d.name.trim();
      x.brand = d.brand || null;
      x.category = d.category || null;
    });
    Object.assign(v, {
      label: d.label || '', barcode: code, cost: Number(d.cost) || 0,
      price: Number(d.price), min_stock: Number(d.min_stock) || 0,
    });
  },
  addVariant: async (d) => {
    const base = live().find((x) => x.product_id === d.product_id);
    if (!base) throw new Error('PRODUCT_NOT_FOUND');
    if (!(Number(d.price) > 0)) throw new Error('PRICE_REQUIRED');
    const code = String(d.barcode || '').trim() || null;
    if (code && taken(code)) throw dupError();
    variants.push({
      ...base, variant_id: ++vid, label: d.label || '', barcode: code, cost: Number(d.cost) || 0,
      price: Number(d.price), stock: Number(d.stock) || 0, min_stock: Number(d.min_stock) || 0,
    });
    return vid;
  },
  archiveVariant: async (id) => {
    const v = live().find((x) => x.variant_id === id);
    if (!v) throw new Error('VARIANT_NOT_FOUND');
    v.gone = true;
    v.barcode = null;
  },
  adjustStock: async ({ variant_id, delta }) => {
    const v = live().find((x) => x.variant_id === variant_id);
    if (!v) throw new Error('VARIANT_NOT_FOUND');
    if (v.stock + delta < 0) throw new Error('INSUFFICIENT_STOCK');
    v.stock += delta;
    return v.stock;
  },
  lowStock: async () =>
    live().filter((v) => v.stock <= v.min_stock)
      .map((v) => ({ name: v.name, label: v.label, stock: v.stock, min_stock: v.min_stock })),
  checkout: async (cart) => {
    const items = (cart && cart.items) || [];
    if (!items.length) throw new Error('EMPTY_CART');
    const method = cart.method || 'cash';
    if (!['cash', 'card'].includes(method)) throw new Error('BAD_METHOD');
    const left = new Map();
    const lines = [];
    let subtotal = 0;
    for (const it of items) {
      const qty = Number(it.qty);
      if (!Number.isInteger(qty) || qty <= 0) throw new Error('BAD_QTY');
      const v = live().find((x) => x.variant_id === it.variant_id);
      if (!v) throw new Error('VARIANT_NOT_FOUND');
      const have = left.has(v.variant_id) ? left.get(v.variant_id) : v.stock;
      if (have < qty) throw new Error('INSUFFICIENT_STOCK');
      left.set(v.variant_id, have - qty);
      const disc = r2(it.discount || 0);
      const line = r2(v.price * qty - disc);
      if (disc < 0 || line < 0) throw new Error('BAD_DISCOUNT');
      subtotal = r2(subtotal + line);
      lines.push({ v, qty, disc });
    }
    const discount = r2(cart.discount || 0);
    const total = r2(subtotal - discount);
    if (discount < 0 || total < 0) throw new Error('BAD_DISCOUNT');
    const paid = method === 'cash' ? r2(cart.paid == null ? total : cart.paid) : total;
    if (paid < total) throw new Error('INSUFFICIENT_PAYMENT');
    const change = r2(paid - total);
    left.forEach((s, id) => { variants.find((x) => x.variant_id === id).stock = s; });
    const id = ++sid;
    sales.push({
      id, created_at: stamp(), subtotal, discount, total, paid, change, method, status: 'done',
      lines: lines.map((l) => ({
        variant_id: l.v.variant_id, name: l.v.name, label: l.v.label, qty: l.qty,
        price: l.v.price, cost: l.v.cost, disc: l.disc,
      })),
    });
    return { sale_id: id, subtotal, discount, total, paid, change };
  },
  refund: async (id) => {
    const s = sales.find((x) => x.id === id);
    if (!s) throw new Error('SALE_NOT_FOUND');
    if (s.status === 'refunded') throw new Error('ALREADY_REFUNDED');
    s.lines.forEach((l) => { variants.find((x) => x.variant_id === l.variant_id).stock += l.qty; });
    s.status = 'refunded';
  },
  dailyReport: async (date) => {
    const day = sales.filter((s) => s.status === 'done' && s.created_at.slice(0, 10) === date);
    const gross = day.reduce(
      (a, s) => a + s.lines.reduce((b, l) => b + (l.price - l.cost) * l.qty - l.disc, 0) - s.discount, 0
    );
    return { sales: day.length, revenue: r2(day.reduce((a, s) => a + s.total, 0)), profit: r2(gross) };
  },
  salesOn: async (date) =>
    sales
      .filter((s) => s.created_at.slice(0, 10) === date)
      .sort((a, b) => b.id - a.id)
      .map((s) => ({
        id: s.id, created_at: s.created_at, total: s.total, method: s.method, status: s.status,
        items: s.lines.map((l) => `${l.name}${l.label ? ' ' + l.label : ''} x${l.qty}`).join(', '),
      })),
  getSettings: async () => ({ ...settings }),
  saveSettings: async (s) => {
    Object.assign(settings, s);
    return { ...settings };
  },
  appInfo: async () => ({ version: 'dev', dataDir: '(dev)', dbPath: '(dev)', backupsDir: '(dev)', backups: [] }),
  createBackup: async () => ({ canceled: true }),
  restoreBackup: async () => ({ canceled: true }),
  openFolder: async () => true,
};
