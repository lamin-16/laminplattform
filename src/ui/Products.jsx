import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from './api.js';

const emptyVariant = () => ({ label: '', barcode: '', cost: '', price: '', stock: '', min_stock: '' });
const emptyForm = () => ({ name: '', brand: '', category: '', variants: [emptyVariant()] });

// Enter ينقل إلى الحقل التالي، وعند آخر حقل ينفّذ onLast (مفيد مع قارئ الباركود)
function enterNext(onLast) {
  return (e) => {
    if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
    e.preventDefault();
    const els = Array.from(e.currentTarget.querySelectorAll('input'));
    const i = els.indexOf(e.target);
    if (i >= 0 && i < els.length - 1) els[i + 1].focus();
    else if (onLast) onLast();
  };
}

// نافذة تعديل منتج / نسخة، أو إضافة نسخة جديدة لمنتج موجود
function EditModal({ ctx, state, onClose, onDone }) {
  const { t, notify, errText } = ctx;
  const r = state.row;
  const isNew = state.mode === 'variant';
  const [f, setF] = useState({
    name: r.name || '',
    brand: r.brand || '',
    category: r.category || '',
    label: isNew ? '' : r.label || '',
    barcode: isNew ? '' : r.barcode || '',
    cost: String(r.cost ?? ''),
    price: String(r.price ?? ''),
    stock: '',
    min_stock: String(r.min_stock ?? ''),
  });
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const num = (v) => (v === '' ? 0 : Number(v));

  const save = async () => {
    setBusy(true);
    try {
      if (isNew) {
        await api.addVariant({
          product_id: r.product_id, label: f.label, barcode: f.barcode,
          cost: num(f.cost), price: num(f.price), stock: num(f.stock), min_stock: num(f.min_stock),
        });
      } else {
        await api.updateItem({
          product_id: r.product_id, variant_id: r.variant_id,
          name: f.name, brand: f.brand, category: f.category,
          label: f.label, barcode: f.barcode, cost: num(f.cost), price: num(f.price), min_stock: num(f.min_stock),
        });
      }
      notify(t('saved'));
      onDone();
    } catch (e) {
      notify(errText(e), 'err');
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(t('confirm_delete'))) return;
    try {
      await api.archiveVariant(r.variant_id);
      notify(t('deleted_ok'));
      onDone();
    } catch (e) {
      notify(errText(e), 'err');
    }
  };

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" onKeyDown={enterNext(save)}>
        <h3>{isNew ? `${t('new_variant_title')} — ${r.name}` : t('edit_title')}</h3>
        {!isNew && (
          <div className="grid3">
            <label className="field">
              <span>{t('name')}</span>
              <input autoFocus value={f.name} onChange={(e) => set('name', e.target.value)} />
            </label>
            <label className="field">
              <span>{t('brand')}</span>
              <input value={f.brand} onChange={(e) => set('brand', e.target.value)} />
            </label>
            <label className="field">
              <span>{t('category')}</span>
              <input value={f.category} onChange={(e) => set('category', e.target.value)} />
            </label>
          </div>
        )}
        <div className="grid3">
          <label className="field">
            <span>{t('variant_label')}</span>
            <input autoFocus={isNew} value={f.label} onChange={(e) => set('label', e.target.value)} />
          </label>
          <label className="field">
            <span>{t('barcode')}</span>
            <input value={f.barcode} onChange={(e) => set('barcode', e.target.value)} />
          </label>
          <label className="field">
            <span>{t('cost')}</span>
            <input type="number" min="0" value={f.cost} onChange={(e) => set('cost', e.target.value)} />
          </label>
          <label className="field">
            <span>{t('price')}</span>
            <input type="number" min="0" value={f.price} onChange={(e) => set('price', e.target.value)} />
          </label>
          {isNew && (
            <label className="field">
              <span>{t('stock')}</span>
              <input type="number" min="0" value={f.stock} onChange={(e) => set('stock', e.target.value)} />
            </label>
          )}
          <label className="field">
            <span>{t('min_stock')}</span>
            <input type="number" min="0" value={f.min_stock} onChange={(e) => set('min_stock', e.target.value)} />
          </label>
        </div>
        <div className="btns spread">
          {!isNew ? (
            <button type="button" className="danger" onClick={remove}>
              {t('delete')}
            </button>
          ) : (
            <span />
          )}
          <div className="btns">
            <button type="button" className="ghost" onClick={onClose}>
              {t('cancel')}
            </button>
            <button type="button" className="pay small" disabled={busy} onClick={save}>
              {t('save')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Products({ ctx, active }) {
  const { t, money, notify, errText, low, refreshLow } = ctx;
  const [rows, setRows] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [search, setSearch] = useState('');
  const [adj, setAdj] = useState({});
  const [form, setForm] = useState(emptyForm);
  const [showAdd, setShowAdd] = useState(false);
  const [edit, setEdit] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setRows(await api.inventory(search));
      setLoaded(true);
    } catch (e) {
      notify(errText(e), 'err');
    }
  }, [search, notify, errText]);

  useEffect(() => {
    if (!active) return undefined;
    const id = setTimeout(load, 150);
    return () => clearTimeout(id);
  }, [active, load]);

  // أول مرة والقائمة فارغة: افتح نموذج الإضافة مباشرة
  useEffect(() => {
    if (loaded && rows.length === 0 && search === '') setShowAdd(true);
  }, [loaded, rows.length, search]);

  const brands = useMemo(() => [...new Set(rows.map((r) => r.brand).filter(Boolean))], [rows]);
  const categories = useMemo(() => [...new Set(rows.map((r) => r.category).filter(Boolean))], [rows]);

  const setField = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const setVar = (i, k, v) =>
    setForm((f) => ({ ...f, variants: f.variants.map((x, j) => (j === i ? { ...x, [k]: v } : x)) }));
  const addVar = () => setForm((f) => ({ ...f, variants: [...f.variants, emptyVariant()] }));
  const delVar = (i) =>
    setForm((f) => ({ ...f, variants: f.variants.length > 1 ? f.variants.filter((_, j) => j !== i) : f.variants }));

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

  const closeEdit = useCallback(() => setEdit(null), []);
  const doneEdit = async () => {
    setEdit(null);
    await load();
    refreshLow();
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

      <details className="card" open={showAdd} onToggle={(e) => setShowAdd(e.currentTarget.open)}>
        <summary>{t('add_product')}</summary>
        <div className="addform" onKeyDown={enterNext(null)}>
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
        <table className="grid inv">
          <thead>
            <tr>
              <th>{t('product')}</th>
              <th>{t('brand_category')}</th>
              <th>{t('barcode')}</th>
              <th>{t('cost')}</th>
              <th>{t('price')}</th>
              <th>{t('stock')}</th>
              <th>{t('min_stock')}</th>
              <th>{t('adjust')}</th>
              <th>{t('actions')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan="9" className="empty">
                  {search ? t('no_items') : t('products_empty')}
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.variant_id} className={r.stock <= r.min_stock ? 'lowrow' : ''}>
                <td>
                  <b>{r.name}</b> <span className="mute">{r.label}</span>
                </td>
                <td>
                  {r.brand || '—'}
                  <div className="mute small">{r.category || '—'}</div>
                </td>
                <td className="mono">{r.barcode || '—'}</td>
                <td>{money(r.cost)}</td>
                <td>{money(r.price)}</td>
                <td className="stockcell">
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
                <td>
                  <div className="rowbtns">
                    <button type="button" onClick={() => setEdit({ mode: 'edit', row: r })}>
                      {t('edit')}
                    </button>
                    <button type="button" onClick={() => setEdit({ mode: 'variant', row: r })}>
                      {t('new_variant')}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {edit && <EditModal ctx={ctx} state={edit} onClose={closeEdit} onDone={doneEdit} />}
    </div>
  );
}
