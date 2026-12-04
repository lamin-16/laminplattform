import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from './api.js';
import { CURRENCY, makeT } from './i18n.js';
import Sale from './Sale.jsx';
import Products from './Products.jsx';
import Reports from './Reports.jsx';
import Settings from './Settings.jsx';

const TABS = ['sale', 'products', 'reports', 'settings'];
const NO_SETTINGS = { store_name: '', store_phone: '', store_address: '', receipt_footer: '' };

function readLang() {
  try {
    return localStorage.getItem('lang') === 'fr' ? 'fr' : 'ar';
  } catch {
    return 'ar';
  }
}

export default function App() {
  const [lang, setLang] = useState(readLang);
  const [tab, setTab] = useState('sale');
  const [low, setLow] = useState([]);
  const [toast, setToast] = useState(null);
  const [settings, setSettings] = useState(NO_SETTINGS);
  const [info, setInfo] = useState(null);

  const t = useMemo(() => makeT(lang), [lang]);
  const money = useCallback(
    (n) => {
      const v = Math.round(Number(n || 0) * 100) / 100;
      return `${v.toLocaleString(lang === 'ar' ? 'en-US' : 'fr-FR')} ${CURRENCY[lang]}`;
    },
    [lang]
  );

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    try {
      localStorage.setItem('lang', lang);
    } catch {
      /* ignore */
    }
  }, [lang]);

  const notify = useCallback((msg, kind = 'ok') => setToast({ msg, kind, id: Date.now() }), []);

  useEffect(() => {
    if (!toast) return undefined;
    const id = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(id);
  }, [toast]);

  const refreshLow = useCallback(async () => {
    try {
      setLow(await api.lowStock());
    } catch {
      /* ignore */
    }
  }, []);
  const reloadSettings = useCallback(async () => {
    try {
      setSettings(await api.getSettings());
    } catch {
      /* ignore */
    }
  }, []);
  const reloadInfo = useCallback(async () => {
    try {
      setInfo(await api.appInfo());
    } catch {
      /* ignore */
    }
  }, []);
  useEffect(() => {
    refreshLow();
    reloadSettings();
    reloadInfo();
  }, [refreshLow, reloadSettings, reloadInfo]);

  const errText = useCallback(
    (e) => {
      const m = String((e && e.message) || e);
      if (m.includes('UNIQUE')) return t('err.DUPLICATE_BARCODE');
      const txt = t('err.' + m);
      return txt === 'err.' + m ? m : txt;
    },
    [t]
  );

  const ctx = {
    t, lang, money, currency: CURRENCY[lang], notify, errText,
    low, refreshLow, settings, reloadSettings, info, reloadInfo,
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          Lamin<span>Plattform</span>
        </div>
        <nav className="tabs">
          {TABS.map((k) => (
            <button key={k} type="button" className={tab === k ? 'tab on' : 'tab'} onClick={() => setTab(k)}>
              {t('tab_' + k)}
              {k === 'products' && low.length > 0 && <b className="badge">{low.length}</b>}
            </button>
          ))}
        </nav>
        <button type="button" className="lang" onClick={() => setLang(lang === 'ar' ? 'fr' : 'ar')}>
          {lang === 'ar' ? 'Français' : 'العربية'}
        </button>
      </header>

      <main>
        <div className="pane" hidden={tab !== 'sale'}>
          <Sale ctx={ctx} active={tab === 'sale'} />
        </div>
        <div className="pane" hidden={tab !== 'products'}>
          <Products ctx={ctx} active={tab === 'products'} />
        </div>
        <div className="pane" hidden={tab !== 'reports'}>
          <Reports ctx={ctx} active={tab === 'reports'} />
        </div>
        <div className="pane" hidden={tab !== 'settings'}>
          <Settings ctx={ctx} active={tab === 'settings'} />
        </div>
      </main>

      <footer className="footer">
        <div className="seal" title="LaminPlattform">
          <span className="seal-in">
            Copyright © {new Date().getFullYear()} lamin-16
            {info && info.version ? ` · v${info.version}` : ''}
          </span>
        </div>
      </footer>

      {toast && (
        <div key={toast.id} className={'toast ' + toast.kind}>
          {toast.msg}
        </div>
      )}
    </div>
  );
}
