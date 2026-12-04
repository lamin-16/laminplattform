const { contextBridge, ipcRenderer } = require('electron');

async function call(channel, arg) {
  const res = await ipcRenderer.invoke(channel, arg);
  if (!res.ok) throw new Error(res.error);
  return res.data;
}

contextBridge.exposeInMainWorld('api', {
  // المنتجات والمخزون
  search: (q) => call('products:search', q),
  findByBarcode: (code) => call('products:byBarcode', code),
  inventory: (q) => call('products:inventory', q),
  addProduct: (p) => call('products:add', p),
  updateItem: (d) => call('products:update', d),
  addVariant: (d) => call('products:addVariant', d),
  archiveVariant: (id) => call('products:archive', id),
  adjustStock: (a) => call('stock:adjust', a),
  lowStock: () => call('stock:low'),
  // المبيعات والتقارير
  checkout: (cart) => call('sales:checkout', cart),
  refund: (id) => call('sales:refund', id),
  salesOn: (date) => call('sales:on', date),
  dailyReport: (date) => call('reports:daily', date),
  // الإعدادات والنسخ الاحتياطي
  getSettings: () => call('settings:get'),
  saveSettings: (s) => call('settings:save', s),
  appInfo: () => call('app:info'),
  createBackup: (o) => call('backup:create', o),
  restoreBackup: (o) => call('backup:restore', o),
  openFolder: (which) => call('app:openFolder', which),
});
