const { contextBridge, ipcRenderer } = require('electron');

async function call(channel, arg) {
  const res = await ipcRenderer.invoke(channel, arg);
  if (!res.ok) throw new Error(res.error);
  return res.data;
}

contextBridge.exposeInMainWorld('api', {
  listProducts: (q) => call('products:list', q),
  findByBarcode: (code) => call('products:byBarcode', code),
  addProduct: (p) => call('products:add', p),
  lowStock: () => call('stock:low'),
  checkout: (cart) => call('sales:checkout', cart),
  refund: (id) => call('sales:refund', id),
  dailyReport: (date) => call('reports:daily', date),
});
