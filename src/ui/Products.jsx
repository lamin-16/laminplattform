import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from './api.js';

const emptyVariant = () => ({ label: '', barcode: '', cost: '', price: '', stock: '', min_stock: '' });
const emptyForm = () => ({ name: '', brand: '', category: '', variants: [emptyVariant()] });

export default function Products({ ctx, active }) {
  const { t, money, notify, errText, low, refreshLow } = ctx;
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [adj, setAdj] = useState({});
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setRows(await api.inventory(search));
    } catch (e) {
      notify(errText(e), 'err');
    }
  }, [search, notify, errText]);

  useEffect(() => {
    if (!active) return undefined;
    const id = setTimeout(load, 150);
    return () => clearTimeout(id);
  }, [active, load]);

  const brands = useMemo(() => [...new Set(rows.map((r) => r.brand).filter(Boolean))], [rows]);
  const categories = useMemo(() => [...new Set(rows.map((r) => r.category).filter(Boolean))], [rows]);

  const setField = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const setVar = (i, k, v) =>
    setForm((f) => ({ ...f, variants: f.variants.map((x, j) => (j === i ? { ...x, [k]: v } : x)) }));
  const addVar = () => setForm((f) => ({ ...f, variants: [...f.variants, emptyVariant()] }));
  const delVar = (i) =>
    setForm((f) => ({ ...f, variants: f.variants.length > 1 ? f.variants.filter((_, j) => j !== i) : f.variants }));

  // Enter ينقل إلى الحقل التالي (مفيد مع قارئ الباركود)
  const onFormKey = (e) => {
    if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
    e.preventDefault();
    const els = Array.from(e.currentTarget.querySelectorAll('input'));
    const i = els.indexOf(e.target);
    if (i >= 0 && i < els.length - 1) els[i + 1].focus();
  };

  const save = async () => {
    const name = form.name.trim();
    if (!name) {
      notify(t('err.NAME_REQUIRED'), 'err');
      return;
    }
    const variants = form.variants.map((v) => ({
      label: v.label.trim(),
      barcode: v.barcode.trim(),
      cost: Number(v.cost) || 0,
      price: Number(v.price),
      stock: parseInt(v.stock, 10) || 0,
      min_stock: parseInt(v.min_stock, 10) || 0,
    }));
    if (variants.some((v) => !(v.price > 0))) {
      notify(t('err.PRICE_REQUIRED'), 'err');
      return;
    }
    if (variants.some((v) => v.cost < 0 || v.stock < 0 || v.min_stock < 0)) {
      notify(t('err.BAD_NUMBER'), 'err');
      return;
    }
    const codes = variants.map((v) => v.barcode).filter(Boolean);
    if (new Set(codes).size !== codes.length) {
      notify(t('err.DUPLICATE_BARCODE'), 'err');
      return;
    }
    setBusy(true);
    try {
      await api.addProduct({ name, brand: form.brand.trim(), category: form.category.trim(), variants });
      notify(t('saved'));
      setForm(emptyForm());
      await load();
      refreshLow();
    } catch (e) {
      notify(errText(e), 'err');
    } finally {
      setBusy(false);
    }
  };

  const applyAdj = async (r) => {
    const delta = parseInt(adj[r.variant_id], 10);
    if (!Number.isInteger(delta) || delta === 0) return;
    try {
      await api.adjustStock({ variant_id: r.variant_id, delta });
      setAdj((a) => ({ ...a, [r.variant_id]: '' }));
      notify(t('saved'));
      await load();
      refreshLow();
    } catch (e) {
      notify(errText(e), 'err');
    }
  };

  return (
    <div className="products">
      {low.length > 0 && (
        <div className="alert">
          <b>⚠ {t('low_title')} ({low.length})</b>
          <ul>
            {low.map((l, i) => (
              <li key={i}>
                {l.name} {l.label} — {t('stock')}: <b>{l.stock}</b> / {t('min_stock')}: {l.min_stock}
              </li>
            ))}
          </ul>
        </div>
      )}

      <details className="card">
        <summary>{t('add_product')}</summary>
        <div className="addform" onKeyDown={onFormKey}>
          <div className="grid3">
            <label className="field">
              <span>{t('name')}</span>
              <input value={form.name} onChange={(e) => setField('name', e.target.value)} />
            </label>
            <label className="field">
              <span>{t('brand')}</span>
              <input list="brands" value={form.brand} onChange={(e) => setField('brand', e.target.value)} />
            </label>
            <label className="field">
              <span>{t('category')}</span>
              <input list="categories" value={form.category} onChange={(e) => setField('category', e.target.value)} />
            </label>
          </div>
          <datalist id="brands">
            {brands.map((b) => (
              <option key={b} value={b} />
            ))}
          </datalist>
          <datalist id="categories">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>

          <h4>{t('variants_title')}</h4>
          {form.variants.map((v, i) => (
            <div className="vrow" key={i}>
              <input placeholder={t('variant_label')} value={v.label} onChange={(e) => setVar(i, 'label', e.target.value)} />
              <input placeholder={t('barcode')} value={v.barcode} onChange={(e) => setVar(i, 'barcode', e.target.value)} />
              <input type="number" min="0" placeholder={t('cost')} value={v.cost} onChange={(e) => setVar(i, 'cost', e.target.value)} />
              <input type="number" min="0" placeholder={t('price')} value={v.price} onChange={(e) => setVar(i, 'price', e.target.value)} />
              <input type="number" min="0" placeholder={t('stock')} value={v.stock} onChange={(e) => setVar(i, 'stock', e.target.value)} />
              <input type="number" min="0" placeholder={t('min_stock')} value={v.min_stock} onChange={(e) => setVar(i, 'min_stock', e.target.value)} />
              <button type="button" className="x" onClick={() => delVar(i)} title={t('remove')}>
                ✕
              </button>
            </div>
          ))}
          <div className="btns">
            <button type="button" className="ghost" onClick={addVar}>
              {t('add_variant')}
            </button>
            <button type="button" className="pay small" disabled={busy} onClick={save}>
              {t('save')}
            </button>
          </div>
        </div>
      </details>

      <div className="listhead">
        <h3>{t('inventory_title')}</h3>
        <input className="searchfield" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('search_ph')} />
      </div>
      <div className="tablewrap">
        <table className="grid">
          <thead>
            <tr>
              <th>{t('product')}</th>
              <th>{t('brand')}</th>
              <th>{t('category')}</th>
              <th>{t('barcode')}</th>
              <th>{t('cost')}</th>
              <th>{t('price')}</th>
              <th>{t('stock')}</th>
              <th>{t('min_stock')}</th>
              <th>{t('adjust')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan="9" className="empty">
                  {t('no_items')}
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.variant_id} className={r.stock <= r.min_stock ? 'lowrow' : ''}>
                <td>
                  <b>{r.name}</b> <span className="mute">{r.label}</span>
                </td>
                <td>{r.brand || '—'}</td>
                <td>{r.category || '—'}</td>
                <td className="mono">{r.barcode || '—'}</td>
                <td>{money(r.cost)}</td>
                <td>{money(r.price)}</td>
                <td>
                  <b>{r.stock}</b>
                </td>
                <td>{r.min_stock}</td>
                <td>
                  <div className="adj">
                    <input
                      type="number"
                      step="1"
                      placeholder={t('adjust_ph')}
                      value={adj[r.variant_id] || ''}
                      onChange={(e) => setAdj((a) => ({ ...a, [r.variant_id]: e.target.value }))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') applyAdj(r);
                      }}
                    />
                    <button type="button" onClick={() => applyAdj(r)}>
                      ✓
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
