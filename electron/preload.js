const { contextBridge, ipcRenderer } = require('electron');

async function call(channel, arg) {
  const res = await ipcRenderer.invoke(channel, arg);
  if (!res.ok) throw new Error(res.error);
  return res.data;
}

contextBridge.exposeInMainWorld('api', {
  listProducts: (q) => call('products:list', q),
  search: (q) => call('products:search', q),
  findByBarcode: (code) => call('products:byBarcode', code),
  inventory: (q) => call('products:inventory', q),
  addProduct: (p) => call('products:add', p),
  adjustStock: (a) => call('stock:adjust', a),
  lowStock: () => call('stock:low'),
  checkout: (cart) => call('sales:checkout', cart),
  refund: (id) => call('sales:refund', id),
  salesOn: (date) => call('sales:on', date),
  dailyReport: (date) => call('reports:daily', date),
});
