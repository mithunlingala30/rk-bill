import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, FileSpreadsheet, FileText, X } from 'lucide-react';
import { STEPS } from '../steps';
import { useStore } from '../store/StoreProvider';
import { totalsFor } from '../lib/export/datasets';
import { inr, num, fmtDate } from '../lib/format';
import { downloadDatasetXlsx } from '../lib/export/excel';
import { downloadReportPdf } from '../lib/export/pdf';

export function PageHead({ title, sub, children }) {
  return (
    <div className="page-head">
      <div style={{ flex: 1, minWidth: 240 }}>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {children && <div className="actions">{children}</div>}
    </div>
  );
}

export function Field({ label, hint, unit, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {unit ? <div className="input-unit">{children}<em>{unit}</em></div> : children}
      {hint && <div className="hint" style={{ margin: '5px 0 0' }}>{hint}</div>}
    </label>
  );
}

export function Tile({ tone = 'raw', label, value, unit, foot, children }) {
  return (
    <div className={`tile ${tone}`}>
      <div className="label">{label}</div>
      <div className="big-n">{value}{unit && <small>{unit}</small>}</div>
      {foot && <div className="foot">{foot}</div>}
      {children}
    </div>
  );
}

export function Empty({ title, children }) {
  return <div className="empty"><b>{title}</b>{children}</div>;
}

export function Modal({ title, onClose, children }) {
  useEffect(() => {
    const h = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Toast() {
  const { toast } = useStore();
  if (!toast) return null;
  return <div className={`toast ${toast.tone === 'error' ? 'error' : ''}`} role="status">{toast.msg}</div>;
}

/** Back / Next buttons that follow the mill's flow. */
export function Pager({ index }) {
  const prev = STEPS[index - 1];
  const next = STEPS[index + 1];
  return (
    <div className="pager">
      {prev ? <Link className="btn" to={prev.path}><ArrowLeft size={16} /> {prev.title}</Link> : <span />}
      {next && <Link className="btn primary" to={next.path}>Next: {next.title} <ArrowRight size={16} /></Link>}
    </div>
  );
}

/** Excel + PDF buttons for any set of datasets. */
export function ExportButtons({ datasets, file, title, kpis, disabled }) {
  const { state, notify } = useStore();
  const [busy, setBusy] = useState(null);
  const run = async (kind, fn) => {
    setBusy(kind);
    try {
      await fn();
    } catch (e) {
      console.error(e);
      notify(`Could not create the ${kind} file`, 'error');
    } finally {
      setBusy(null);
    }
  };
  const list = typeof datasets === 'function' ? datasets() : datasets;
  return (
    <>
      <button className="btn" disabled={disabled || !!busy} onClick={() => run('Excel', () => downloadDatasetXlsx(list, state.business, file))}>
        <FileSpreadsheet size={16} /> {busy === 'Excel' ? 'Preparing…' : 'Excel'}
      </button>
      <button className="btn" disabled={disabled || !!busy} onClick={() => run('PDF', () => downloadReportPdf({ business: state.business, title, kpis, datasets: list, file }))}>
        <FileText size={16} /> {busy === 'PDF' ? 'Preparing…' : 'PDF'}
      </button>
    </>
  );
}

const fmtCell = (c, v) => {
  if (v === undefined || v === null || v === '') return '';
  if (v === 'Total') return v;
  if (c.type === 'money') return inr(v);
  if (c.type === 'int') return num(v, 0);
  if (c.type === 'num') return num(v, 2);
  if (c.type === 'date') return fmtDate(v);
  return v;
};

/** Renders a dataset (the same one used for Excel and PDF) so screen and files always match. */
export function DataTable({ ds, render = {}, actions, onRowClick, empty }) {
  const { columns, rows } = ds;
  const align = (c) => (c.type === 'text' || c.type === 'date' ? '' : 'r');
  const tot = rows.length ? totalsFor(ds) : null;
  if (!rows.length) return empty || <Empty title="Nothing here yet" />;
  return (
    <div className="table-wrap">
      <table className="dt">
        <thead>
          <tr>
            {columns.map((c) => <th key={c.key} className={align(c)}>{c.header}</th>)}
            {actions && <th />}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id || i} className={`${r._cancelled ? 'cancelled' : ''} ${onRowClick ? 'clickable' : ''}`} onClick={onRowClick ? () => onRowClick(r) : undefined}>
              {columns.map((c) => (
                <td key={c.key} className={align(c)}>{render[c.key] ? render[c.key](r) : fmtCell(c, r[c.key])}</td>
              ))}
              {actions && <td className="act" onClick={(e) => e.stopPropagation()}>{actions(r)}</td>}
            </tr>
          ))}
        </tbody>
        {tot && (columns.some((c) => c.total) || ds.totalsOverride) && (
          <tfoot>
            <tr>
              {columns.map((c) => <td key={c.key} className={align(c)}>{c.key in tot ? fmtCell(c, tot[c.key]) : ''}</td>)}
              {actions && <td />}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}

export const Badge = ({ status }) => <span className={`badge ${status.toLowerCase()}`}>{status}</span>;

export function ViewOnly({ what }) {
  return (
    <div className="card sticky-col">
      <h2>View only</h2>
      <p className="sub">Only the admin can add or remove {what}. You can see everything and bill customers.</p>
    </div>
  );
}

/** Counts up to a number when it first appears. */
export function AnimatedNumber({ value, decimals = 0 }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { setShown(value); return undefined; }
    let raf;
    const from = 0;
    const t0 = performance.now();
    const dur = 900;
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      setShown(from + (value - from) * (1 - (1 - p) ** 3));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{num(shown, decimals)}</>;
}
