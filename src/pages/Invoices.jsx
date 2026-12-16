import { useMemo, useState } from 'react';
import { Ban, CheckCheck, FileSpreadsheet, FileText } from 'lucide-react';
import { useStore } from '../store/StoreProvider';
import { Badge, DataTable, Empty, ExportButtons, Modal, PageHead, Pager, Tile } from '../components/ui';
import { invoiceItemsDataset, invoicesDataset } from '../lib/export/datasets';
import { downloadInvoicePdf } from '../lib/export/pdf';
import { downloadInvoiceXlsx } from '../lib/export/excel';
import { fmtDateTime, inr, invLabel, parseDate, num } from '../lib/format';

export default function Invoices() {
  const { state, derived: d, actions, notify, isAdmin, userId, busy } = useStore();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [openId, setOpenId] = useState(null);
  const t = d.totals;

  const list = useMemo(() => state.invoices.filter((i) => {
    const text = `${invLabel(i.no)} ${i.customer.name} ${i.customer.phone}`.toLowerCase();
    if (q && !text.includes(q.toLowerCase())) return false;
    if (status !== 'all' && i.status !== status) return false;
    if (from && parseDate(i.date) < parseDate(from)) return false;
    if (to && parseDate(i.date) > new Date(`${to}T23:59:59`)) return false;
    return true;
  }), [state.invoices, q, status, from, to]);

  const ds = invoicesDataset(state, list);
  const items = invoiceItemsDataset(state, list);
  const open = state.invoices.find((i) => i.id === openId);
  const run = async (fn) => { try { await fn(); } catch (e) { console.error(e); notify('Could not create the file', 'error'); } };

  return (
    <>
      <PageHead title="Invoices" sub="Every bill you have created. Download any invoice, or export the list.">
        <ExportButtons datasets={[ds, items]} file="RK-Invoices" title="Invoices" disabled={!list.length}
          kpis={[{ label: 'Invoices', value: String(list.filter((i) => i.status !== 'cancelled').length) }, { label: 'Billed', value: `Rs. ${num(ds.totalsOverride.total, 2)}` }]} />
      </PageHead>

      <div className="stats">
        <Tile tone="money" label="Total billed" value={inr(t.billed).replace('.00', '')} foot={`${t.invoiceCount} invoices`} />
        <Tile tone="raw" label="Paid" value={inr(t.paid).replace('.00', '')} />
        <Tile tone="oil" label="Pending" value={inr(t.pending).replace('.00', '')} foot="Credit bills not yet paid" />
      </div>

      <div className="card">
        <div className="filters">
          <input className="input grow" placeholder="Search by customer, phone or invoice number" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search invoices" />
          <select className="input" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
            <option value="all">All statuses</option><option value="paid">Paid</option><option value="pending">Pending</option><option value="cancelled">Cancelled</option>
          </select>
          <input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
          <input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
        </div>
        <DataTable ds={ds} onRowClick={(r) => setOpenId(r.id)}
          render={{ status: (r) => <Badge status={r.status} /> }}
          empty={<Empty title={state.invoices.length ? 'No invoices match' : 'No invoices yet'}>{state.invoices.length ? 'Try clearing the filters.' : 'Create your first bill on the Billing step.'}</Empty>}
          actions={(r) => {
            const inv = state.invoices.find((i) => i.id === r.id);
            return <button className="icon-btn" aria-label={`Download PDF for ${r.no}`} onClick={() => run(() => downloadInvoicePdf(inv, state.business))}><FileText size={15} /></button>;
          }} />
      </div>

      {open && (
        <Modal title={`Invoice ${invLabel(open.no)}`} onClose={() => setOpenId(null)}>
          <div className="kv"><span>Customer</span><b>{open.customer.name}{open.customer.phone ? `, ${open.customer.phone}` : ''}</b></div>
          <div className="kv"><span>Date</span><b>{fmtDateTime(open.date)}</b></div>
          <div className="kv" style={{ marginBottom: 10 }}><span>Payment</span><b>{open.method} <Badge status={open.status[0].toUpperCase() + open.status.slice(1)} /></b></div>
          <div className="table-wrap">
            <table className="dt">
              <thead><tr><th>Item</th><th className="r">Qty</th><th className="r">Rate</th><th className="r">Amount</th></tr></thead>
              <tbody>{open.items.map((it) => <tr key={it.key}><td>{it.name}</td><td className="r">{num(it.qty, 2)} {it.unit === 'kg' ? 'kg' : ''}</td><td className="r">{inr(it.rate)}</td><td className="r">{inr(it.qty * it.rate)}</td></tr>)}</tbody>
              <tfoot><tr><td colSpan={3}>Total{open.discount ? ` (after ${inr(open.discount)} discount)` : ''}</td><td className="r">{inr(open.total)}</td></tr></tfoot>
            </table>
          </div>
          <div className="actions" style={{ marginTop: 16 }}>
            <button className="btn primary" onClick={() => run(() => downloadInvoicePdf(open, state.business))}><FileText size={16} /> PDF</button>
            <button className="btn" onClick={() => run(() => downloadInvoiceXlsx(open, state.business))}><FileSpreadsheet size={16} /> Excel</button>
            {open.status === 'pending' && (isAdmin || open.createdBy === userId) && <button disabled={busy} className="btn" onClick={() => actions.setInvoiceStatus(open.id, 'paid')}><CheckCheck size={16} /> Mark as paid</button>}
            {open.status !== 'cancelled' && (isAdmin || open.createdBy === userId) && (
              <button className="btn danger" disabled={busy} onClick={() => window.confirm(`Cancel ${invLabel(open.no)}? Its items go back into stock.`) && actions.setInvoiceStatus(open.id, 'cancelled')}><Ban size={16} /> Cancel invoice</button>
            )}
          </div>
        </Modal>
      )}
      <Pager index={4} />
    </>
  );
}
