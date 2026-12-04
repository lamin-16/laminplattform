import { useEffect, useRef, useState } from 'react';
import { api } from './api.js';

const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

export default function Sale({ ctx, active }) {
  const { t, lang, money, currency, notify, errText, refreshLow, settings } = ctx;
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [cart, setCart] = useState([]);
  const [discVal, setDiscVal] = useState('');
  const [discType, setDiscType] = useState('amt');
  const [method, setMethod] = useState('cash');
  const [paid, setPaid] = useState('');
  const [last, setLast] = useState(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);
  const cartRef = useRef([]);
  const payRef = useRef(null);

  const setCartBoth = (next) => {
    cartRef.current = next;
    setCart(next);
  };
  const focusInput = () =>
    setTimeout(() => {
      if (inputRef.current) inputRef.current.focus();
    }, 0);

  // بحث مباشر أثناء الكتابة
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      return undefined;
    }
    let cancelled = false;
    const id = setTimeout(async () => {
      try {
        const rows = await api.search(q);
        if (!cancelled) setResults(rows.slice(0, 8));
      } catch {
        /* ignore */
      }
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [query]);

  // التركيز على حقل الباركود عند فتح الشاشة
  useEffect(() => {
    if (active) focusInput();
  }, [active]);

  // اختصارات: F2 بحث، F9 دفع، وأي حرف يذهب لحقل الباركود
  useEffect(() => {
    if (!active) return undefined;
    const onKey = (e) => {
      if (e.key === 'F2') {
        e.preventDefault();
        if (inputRef.current) inputRef.current.focus();
        return;
      }
      if (e.key === 'F9') {
        e.preventDefault();
        if (payRef.current) payRef.current();
        return;
      }
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      const tag = (document.activeElement && document.activeElement.tagName) || '';
      if (e.key.length === 1 && e.key !== ' ' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) {
        if (inputRef.current) inputRef.current.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [active]);

  const addToCart = (p) => {
    const cur = cartRef.current;
    const i = cur.findIndex((l) => l.variant_id === p.variant_id);
    const have = i >= 0 ? cur[i].qty : 0;
    if (have + 1 > p.stock) {
      notify(`${t('err.INSUFFICIENT_STOCK')}: ${p.name} ${p.label || ''}`.trim(), 'err');
      return;
    }
    setLast(null);
    if (i >= 0) setCartBoth(cur.map((l, k) => (k === i ? { ...l, qty: l.qty + 1 } : l)));
    else
      setCartBoth([
        ...cur,
        { variant_id: p.variant_id, name: p.name, label: p.label, price: p.price, stock: p.stock, qty: 1 },
      ]);
  };

  const pick = (p) => {
    addToCart(p);
    setQuery('');
    setResults([]);
    focusInput();
  };

  const onEnter = async () => {
    const code = query.trim();
    if (!code) return;
    try {
      const hit = await api.findByBarcode(code);
      if (hit) {
        pick(hit);
        return;
      }
      const rows = await api.search(code);
      if (rows.length === 1) pick(rows[0]);
      else if (rows.length === 0) {
        notify(`${t('not_found')}: ${code}`, 'err');
        setQuery('');
        setResults([]);
      } else setResults(rows.slice(0, 8));
    } catch (e) {
      notify(errText(e), 'err');
    }
  };

  const setQty = (id, value) => {
    const n = Math.floor(Number(value));
    if (!Number.isFinite(n)) return;
    setCartBoth(
      cartRef.current.map((l) => (l.variant_id === id ? { ...l, qty: Math.min(Math.max(n, 1), l.stock) } : l))
    );
  };
  const removeLine = (id) => setCartBoth(cartRef.current.filter((l) => l.variant_id !== id));
  const clearAll = () => {
    setCartBoth([]);
    setDiscVal('');
    setDiscType('amt');
    setPaid('');
    setQuery('');
    setResults([]);
    focusInput();
  };

  // الحسابات
  const subtotal = r2(cart.reduce((s, l) => s + l.price * l.qty, 0));
  const dv = Math.max(Number(discVal) || 0, 0);
  const rawDisc = discType === 'pct' ? (subtotal * Math.min(dv, 100)) / 100 : dv;
  const discount = r2(Math.min(rawDisc, subtotal));
  const total = r2(subtotal - discount);
  const paidNum = paid === '' ? total : Number(paid);
  const change = r2(paidNum - total);
  const canPay =
    cart.length > 0 && !busy && (method === 'card' || (Number.isFinite(paidNum) && paidNum >= total));

  const pay = async () => {
    if (!canPay) return;
    setBusy(true);
    try {
      const res = await api.checkout({
        items: cart.map((l) => ({ variant_id: l.variant_id, qty: l.qty })),
        discount,
        method,
        paid: method === 'cash' ? paidNum : total,
      });
      setLast({ ...res, method, lines: cart, at: new Date() });
      setCartBoth([]);
      setDiscVal('');
      setDiscType('amt');
      setPaid('');
      setQuery('');
      setResults([]);
      refreshLow();
      focusInput();
    } catch (e) {
      notify(errText(e), 'err');
    } finally {
      setBusy(false);
    }
  };
  payRef.current = pay;

  const sel = (e) => e.target.select();

  return (
    <div className="sale">
      <section className="sale-left">
        <div className="searchbox">
          <input
            ref={inputRef}
            className="scan"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                onEnter();
              } else if (e.key === 'Escape') {
                setQuery('');
                setResults([]);
              }
            }}
            placeholder={t('scan_ph')}
            autoComplete="off"
            spellCheck={false}
          />
          {results.length > 0 && (
            <ul className="results">
              {results.map((p) => (
                <li key={p.variant_id}>
                  <button type="button" disabled={p.stock <= 0} onClick={() => pick(p)}>
                    <span className="r-name">
                      {p.name} {p.label}
                    </span>
                    <span className="r-meta">{p.barcode || ''}</span>
                    <span className="r-price">{money(p.price)}</span>
                    <span className={p.stock <= 0 ? 'r-stock out' : 'r-stock'}>
                      {p.stock <= 0 ? t('out_of_stock') : `${t('stock')}: ${p.stock}`}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="cart-wrap">
          <table className="cart">
            <thead>
              <tr>
                <th>{t('product')}</th>
                <th>{t('price')}</th>
                <th>{t('qty')}</th>
                <th>{t('line_total')}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {cart.length === 0 && (
                <tr>
                  <td colSpan="5" className="empty">
                    {t('cart_empty')}
                  </td>
                </tr>
              )}
              {cart.map((l) => (
                <tr key={l.variant_id}>
                  <td>
                    <b>{l.name}</b> <span className="mute">{l.label}</span>
                  </td>
                  <td>{money(l.price)}</td>
                  <td>
                    <div className="qty">
                      <button type="button" onClick={() => setQty(l.variant_id, l.qty - 1)}>
                        −
                      </button>
                      <input
                        type="number"
                        min="1"
                        max={l.stock}
                        value={l.qty}
                        onFocus={sel}
                        onChange={(e) => setQty(l.variant_id, e.target.value)}
                      />
                      <button type="button" onClick={() => setQty(l.variant_id, l.qty + 1)}>
                        ＋
                      </button>
                    </div>
                  </td>
                  <td>
                    <b>{money(l.price * l.qty)}</b>
                  </td>
                  <td>
                    <button type="button" className="x" onClick={() => removeLine(l.variant_id)}>
                      ✕
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="hint">{t('hint_keys')}</div>
      </section>

      <aside className="sale-right">
        <div className="row">
          <span>{t('subtotal')}</span>
          <b>{money(subtotal)}</b>
        </div>
        <div className="row">
          <span>{t('discount')}</span>
          <div className="disc">
            <input type="number" min="0" value={discVal} onFocus={sel} onChange={(e) => setDiscVal(e.target.value)} />
            <select value={discType} onChange={(e) => setDiscType(e.target.value)}>
              <option value="amt">{currency}</option>
              <option value="pct">%</option>
            </select>
          </div>
        </div>
        <div className="total">
          <span>{t('total')}</span>
          <b>{money(total)}</b>
        </div>

        <div className="seg">
          <button type="button" className={method === 'cash' ? 'on' : ''} onClick={() => setMethod('cash')}>
            {t('method_cash')}
          </button>
          <button type="button" className={method === 'card' ? 'on' : ''} onClick={() => setMethod('card')}>
            {t('method_card')}
          </button>
        </div>

        {method === 'cash' && (
          <>
            <div className="field">
              <span>{t('paid')}</span>
              <div className="paid-row">
                <input
                  type="number"
                  min="0"
                  value={paid}
                  placeholder={String(total)}
                  onFocus={sel}
                  onChange={(e) => setPaid(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') pay();
                  }}
                />
                <button type="button" onClick={() => setPaid(String(total))}>
                  {t('exact')}
                </button>
              </div>
            </div>
            <div className={change < 0 ? 'change neg' : 'change'}>
              <span>{t('change')}</span>
              <b>{money(change)}</b>
            </div>
          </>
        )}

        <button type="button" className="pay" disabled={!canPay} onClick={pay}>
          {busy ? '…' : t('pay')}
        </button>
        <button type="button" className="ghost" disabled={cart.length === 0} onClick={clearAll}>
          {t('clear')}
        </button>

        {last && (
          <div className="last">
            <div className="last-h">
              {t('last_sale')} #{last.sale_id}
            </div>
            <div className="row">
              <span>{t('total')}</span>
              <b>{money(last.total)}</b>
            </div>
            {last.method === 'cash' && (
              <div className="row big">
                <span>{t('change')}</span>
                <b>{money(last.change)}</b>
              </div>
            )}
            <div className="btns">
              <button type="button" onClick={() => window.print()}>
                {t('print')}
              </button>
              <button
                type="button"
                className="ghost"
                onClick={() => {
                  setLast(null);
                  focusInput();
                }}
              >
                {t('dismiss')}
              </button>
            </div>
          </div>
        )}
      </aside>

      {last && (
        <div className="receipt">
          <h3>{settings.store_name || 'LaminPlattform'}</h3>
          {settings.store_phone && <p className="center">{settings.store_phone}</p>}
          {settings.store_address && <p className="center">{settings.store_address}</p>}
          <p>
            {t('receipt_no')} {last.sale_id} — {last.at.toLocaleString(lang === 'ar' ? 'en-GB' : 'fr-FR')}
          </p>
          <table>
            <tbody>
              {last.lines.map((l) => (
                <tr key={l.variant_id}>
                  <td>
                    {l.name} {l.label}
                  </td>
                  <td>
                    {l.qty} × {money(l.price)}
                  </td>
                  <td>{money(l.qty * l.price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <hr />
          <p>
            {t('subtotal')}: {money(last.subtotal)}
          </p>
          {last.discount > 0 && (
            <p>
              {t('discount')}: {money(last.discount)}
            </p>
          )}
          <p>
            <b>
              {t('total')}: {money(last.total)}
            </b>
          </p>
          {last.method === 'cash' && (
            <>
              <p>
                {t('paid')}: {money(last.paid)}
              </p>
              <p>
                {t('change')}: {money(last.change)}
              </p>
            </>
          )}
          <p className="center">{settings.receipt_footer || t('thanks')}</p>
        </div>
      )}
    </div>
  );
}
