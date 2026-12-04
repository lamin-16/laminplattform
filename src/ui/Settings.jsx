import { useEffect, useState } from 'react';
import { api } from './api.js';

export default function Settings({ ctx, active }) {
  const { t, lang, notify, errText, settings, reloadSettings, info, reloadInfo } = ctx;
  const [form, setForm] = useState(settings);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  useEffect(() => {
    if (active) reloadInfo();
  }, [active, reloadInfo]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const saveStore = async () => {
    try {
      await api.saveSettings(form);
      await reloadSettings();
      notify(t('saved'));
    } catch (e) {
      notify(errText(e), 'err');
    }
  };

  const doBackup = async () => {
    setBusy(true);
    try {
      const r = await api.createBackup({ lang });
      if (r && !r.canceled) notify(t('backup_saved'));
      reloadInfo();
    } catch (e) {
      notify(errText(e), 'err');
    } finally {
      setBusy(false);
    }
  };

  // عند النجاح يُعاد تشغيل البرنامج تلقائياً ببيانات النسخة المختارة
  const doRestore = async () => {
    setBusy(true);
    try {
      await api.restoreBackup({ lang });
    } catch (e) {
      notify(errText(e), 'err');
    } finally {
      setBusy(false);
    }
  };

  const openFolder = async (which) => {
    try {
      await api.openFolder(which);
    } catch (e) {
      notify(errText(e), 'err');
    }
  };

  const fmt = (ms) => {
    const d = new Date(ms);
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  };

  return (
    <div className="settings">
      <section className="card block">
        <h3>{t('store_info')}</h3>
        <p className="mute">{t('store_hint')}</p>
        <div className="grid2">
          <label className="field">
            <span>{t('store_name')}</span>
            <input value={form.store_name} maxLength={200} onChange={(e) => set('store_name', e.target.value)} />
          </label>
          <label className="field">
            <span>{t('store_phone')}</span>
            <input value={form.store_phone} maxLength={200} onChange={(e) => set('store_phone', e.target.value)} />
          </label>
          <label className="field">
            <span>{t('store_address')}</span>
            <input value={form.store_address} maxLength={200} onChange={(e) => set('store_address', e.target.value)} />
          </label>
          <label className="field">
            <span>{t('receipt_footer')}</span>
            <input value={form.receipt_footer} maxLength={200} onChange={(e) => set('receipt_footer', e.target.value)} />
          </label>
        </div>
        <div className="btns">
          <button type="button" className="pay small" onClick={saveStore}>
            {t('save')}
          </button>
        </div>
      </section>

      <section className="card block">
        <h3>{t('backup_title')}</h3>
        <p className="mute">{t('backup_hint')}</p>
        <div className="btns start">
          <button type="button" className="pay small" disabled={busy} onClick={doBackup}>
            {t('backup_now')}
          </button>
          <button type="button" className="ghost" disabled={busy} onClick={doRestore}>
            {t('backup_restore')}
          </button>
        </div>

        {info && (
          <>
            <h4>{t('data_location')}</h4>
            <code className="path" dir="ltr">
              {info.dataDir}
            </code>
            <div className="btns start">
              <button type="button" className="ghost" onClick={() => openFolder('data')}>
                {t('open_data')}
              </button>
              <button type="button" className="ghost" onClick={() => openFolder('backups')}>
                {t('open_backups')}
              </button>
            </div>

            <h4>{t('auto_backups')}</h4>
            {info.backups.length === 0 ? (
              <p className="mute">{t('no_backups')}</p>
            ) : (
              <ul className="baklist" dir="ltr">
                {info.backups.map((b) => (
                  <li key={b.name}>
                    <span className="mono">{b.name}</span>
                    <span className="mute">
                      {fmt(b.mtime)} · {Math.max(1, Math.round(b.size / 1024))} KB
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </section>
    </div>
  );
}
