import { NavLink, Route, Routes, useLocation, Link } from 'react-router-dom';
import { Download, FileSpreadsheet, FileText, LogOut, Settings as Cog, User } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { STEPS } from './steps';
import ProfileHistory from './components/ProfileHistoryModal';
import { useStore } from './store/StoreProvider';
import { num, inr } from './lib/format';
import { downloadFullWorkbook } from './lib/export/excel';
import { downloadFullReportPdf } from './lib/export/pdf';
import Home from './pages/Home';
import Grinding from './pages/Grinding';
import Bottling from './pages/Bottling';
import Billing from './pages/Billing';
import Invoices from './pages/Invoices';
import Settings from './pages/Settings';
import HistoryPage from './pages/History';

function figure(i, t) {
  return [
    `${num(t.rawReceived, 0)} kg in`,
    `${num(t.oilProduced, 0)} L oil, ${num(t.cakeProduced, 0)} kg cake`,
    `${num(t.bottlesMade, 0)} bottles filled`,
    `${num(t.bottlesStock, 0)} bottles to sell`,
    `${t.invoiceCount} bills, ${inr(t.billed).replace('.00', '')}`,
  ][i];
}

function DownloadAll() {
  const { state, derived, notify } = useStore();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const h = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const k = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', h);
    document.addEventListener('keydown', k);
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k); };
  }, [open]);
  const go = async (fn, label) => {
    setOpen(false);
    setBusy(true);
    try { await fn(); } catch (e) { console.error(e); notify(`Could not create the ${label} file`, 'error'); }
    setBusy(false);
  };
  return (
    <div className="menu" ref={ref}>
      <button className="btn light" aria-expanded={open} aria-haspopup="menu" disabled={busy} onClick={() => setOpen((o) => !o)}>
        <Download size={16} /> <span className="lbl">{busy ? 'Preparing…' : 'Download all'}</span>
      </button>
      {open && (
        <div className="menu-pop" role="menu">
          <button role="menuitem" onClick={() => go(() => downloadFullWorkbook(state, derived), 'Excel')}>
            <FileSpreadsheet size={18} /> <span><b>Excel workbook</b><br /><small>Summary and every table</small></span>
          </button>
          <button role="menuitem" onClick={() => go(() => downloadFullReportPdf(state, derived), 'PDF')}>
            <FileText size={18} /> <span><b>PDF report</b><br /><small>Production, stock and sales</small></span>
          </button>
        </div>
      )}
    </div>
  );
}

export default function AppShell() {
  const { derived, profile, isAdmin, auth } = useStore();
  const loc = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [loc.pathname]);
  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Primary navigation">
        <Link to="/app" className="brand sidebar-brand">
          <img src="/rk_logo.png" alt="RK" />
          <div><b>Raadha Krishna Oil Mill</b><small>Billing and production</small></div>
        </Link>

        <nav className="sidebar-nav" aria-label="Mill steps">
          {STEPS.map((s, i) => (
            <NavLink key={s.path} to={s.path} end className={({ isActive }) => `side-step ${isActive ? 'active' : ''}`}>
              <span className="step-n">{i + 1}</span>
              <span className="side-step-txt"><b>{s.title}</b><span className="fig">{figure(i, derived.totals)}</span></span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-foot">
          <div className="sidebar-actions">
            <DownloadAll />
            <Link to="/app/settings" className="btn light" aria-label="Settings"><Cog size={16} /></Link>
          </div>
          <div className="sidebar-user">
            <div className="who" title={profile?.email}>
              <span className="avatar">{(profile?.full_name || profile?.email || '?').slice(0, 1).toUpperCase()}</span>
              <span className="who-t"><b>{profile?.full_name || 'Account'}</b><small>{isAdmin ? 'Admin' : 'Staff'}</small></span>
            </div>
            <button className="btn light" aria-label="Sign out" onClick={auth.signOut}><LogOut size={16} /></button>
          </div>
        </div>
      </aside>

      <main className="page app-main" key={loc.pathname}>
        <div className="top-corner-bar">
          <ProfileHistory />
        </div>
        <Routes>
          <Route index element={<Home />} />
          <Route path="grinding" element={<Grinding />} />
          <Route path="bottling" element={<Bottling />} />
          <Route path="billing" element={<Billing />} />
          <Route path="invoices" element={<Invoices />} />
          <Route path="settings" element={<Settings />} />
          <Route path="history" element={<HistoryPage />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>

      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        {STEPS.slice(0, 4).map((s, i) => (
          <NavLink key={s.path} to={s.path} end className={({ isActive }) => `mob-tab ${isActive ? 'active' : ''}`}>
            <span className="mob-tab-n">{i + 1}</span>
            <span className="mob-tab-lbl">{s.title}</span>
          </NavLink>
        ))}
        <NavLink to="/app/history" className={({ isActive }) => `mob-tab ${isActive ? 'active' : ''}`}>
          <span className="mob-tab-n"><User size={13} /></span>
          <span className="mob-tab-lbl">Profile</span>
        </NavLink>
      </nav>
    </div>
  );
}
