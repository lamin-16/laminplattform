const demo = [];
const mock = {
  listProducts: async () => demo,
  addProduct: async (p) => {
    p.variants.forEach((v) =>
      demo.push({ variant_id: demo.length + 1, name: p.name, label: v.label, barcode: v.barcode, price: v.price, stock: v.stock })
    );
  },
};

export const api = window.api || mock;
