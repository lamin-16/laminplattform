import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';

const pad = (n) => String(n).padStart(2, '0');
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export default function Reports({ ctx, active }) {
  const { t, money, notify, errText, refreshLow } = ctx;
  const [date, setDate] = useState(today);
  const [rep, setRep] = useState({ sales: 0, revenue: 0, profit: 0 });
  const [list, setList] = useState([]);

  const load = useCallback(async () => {
    try {
      const [r, l] = await Promise.all([api.dailyReport(date), api.salesOn(date)]);
      setRep(r);
      setList(l);
    } catch (e) {
      notify(errText(e), 'err');
    }
  }, [date, notify, errText]);

  useEffect(() => {
    if (active) load();
  }, [active, load]);

  const refund = async (s) => {
    if (!window.confirm(`${t('confirm_refund')} #${s.id}?`)) return;
    try {
      await api.refund(s.id);
      notify(t('refunded_ok'));
      await load();
      refreshLow();
    } catch (e) {
      notify(errText(e), 'err');
    }
  };

  return (
    <div className="reports">
      <div className="listhead">
        <h3>{t('sales_list')}</h3>
        <label className="datefield">
          <span>{t('date')}</span>
          <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </label>
      </div>

      <div className="cards">
        <div className="stat">
          <span>{t('sales_count')}</span>
          <b>{rep.sales}</b>
        </div>
        <div className="stat">
          <span>{t('revenue')}</span>
          <b>{money(rep.revenue)}</b>
        </div>
        <div className="stat good">
          <span>{t('profit')}</span>
          <b>{money(rep.profit)}</b>
        </div>
      </div>

      <div className="tablewrap">
        <table className="grid">
          <thead>
            <tr>
              <th>#</th>
              <th>{t('time')}</th>
              <th>{t('items')}</th>
              <th>{t('total')}</th>
              <th>{t('status')}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.length === 0 && (
              <tr>
                <td colSpan="6" className="empty">
                  {t('no_sales')}
                </td>
              </tr>
            )}
            {list.map((s) => (
              <tr key={s.id} className={s.status === 'refunded' ? 'refunded' : ''}>
                <td>{s.id}</td>
                <td>{String(s.created_at).slice(11, 16)}</td>
                <td>{s.items}</td>
                <td>
                  <b>{money(s.total)}</b> <span className="mute">({t(s.method === 'card' ? 'method_card' : 'method_cash')})</span>
                </td>
                <td>{t(s.status === 'refunded' ? 'status_refunded' : 'status_done')}</td>
                <td>
                  {s.status === 'done' && (
                    <button type="button" className="danger" onClick={() => refund(s)}>
                      {t('refund')}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
