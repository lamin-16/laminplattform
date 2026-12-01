import { useEffect, useState } from 'react';
import { api } from './api.js';

const th = { padding: 10, textAlign: 'right', borderBottom: '1px solid #334155' };

export default function App() {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      setRows(await api.listProducts(''));
    } catch (e) {
      setError(e.message);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const addDemo = async () => {
    try {
      const code = String(Date.now());
      await api.addProduct({
        name: 'Rouge à lèvres Velvet',
        category: 'Makeup',
        brand: 'Maybelline',
        variants: [{ label: 'Rouge 01', barcode: code, cost: 400, price: 650, stock: 10, min_stock: 3 }],
      });
      await load();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div style={{ padding: 24 }}>
      <h1 style={{ marginTop: 0 }}>LaminPlattform</h1>
      <button
        onClick={addDemo}
        style={{ padding: '10px 18px', fontSize: 16, borderRadius: 8, border: 0, background: '#e11d74', color: '#fff', cursor: 'pointer' }}
      >
        إضافة منتج تجريبي
      </button>
      {error && <p style={{ color: '#f87171' }}>{error}</p>}
      <table style={{ width: '100%', marginTop: 20, borderCollapse: 'collapse' }}>
        <thead>
          <tr>
            <th style={th}>المنتج</th>
            <th style={th}>النوع</th>
            <th style={th}>الباركود</th>
            <th style={th}>السعر</th>
            <th style={th}>المخزون</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.variant_id}>
              <td style={th}>{r.name}</td>
              <td style={th}>{r.label}</td>
              <td style={th}>{r.barcode}</td>
              <td style={th}>{r.price}</td>
              <td style={th}>{r.stock}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
