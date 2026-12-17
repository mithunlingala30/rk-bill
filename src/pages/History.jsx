import { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Calendar, Download, Droplets, Factory, FileSpreadsheet, FileText, History as HistoryIcon, Package } from 'lucide-react';
import ExcelJS from 'exceljs';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { useStore } from '../store/StoreProvider';
import { inr, num } from '../lib/format';
import { downloadInvoicePdf } from '../lib/export/pdf';
import { PageHead } from '../components/ui';

function downloadItemPdf(ev) {
  const doc = new jsPDF();
  doc.setFontSize(18);
  doc.text('Raadha Krishna Oil Mill', 14, 20);
  doc.setFontSize(11);
  doc.setTextColor(100);
  doc.text('Transaction / Activity Receipt', 14, 28);
  doc.setDrawColor(210);
  doc.line(14, 33, 196, 33);

  doc.setTextColor(20);
  doc.setFontSize(12);
  const rows = [
    ['Activity', ev.title],
    ['Category', ev.type.toUpperCase()],
    ['Date', ev.date || '-'],
    ['Details', ev.sub],
    ['Amount / Qty', ev.amount],
  ];
  let y = 44;
  rows.forEach(([k, v]) => {
    doc.setFont(undefined, 'bold');
    doc.text(`${k}:`, 14, y);
    doc.setFont(undefined, 'normal');
    doc.text(String(v), 58, y);
    y += 10;
  });
  doc.save(`RK-${ev.id}.pdf`);
}

async function exportReportExcel(rows, dateLabel) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('History Report');
  ws.columns = [
    { header: 'Date', key: 'date', width: 14 },
    { header: 'Category', key: 'type', width: 14 },
    { header: 'Activity', key: 'title', width: 28 },
    { header: 'Details', key: 'sub', width: 40 },
    { header: 'Amount / Qty', key: 'amount', width: 18 },
  ];
  ws.getRow(1).font = { bold: true };
  rows.forEach((r) => ws.addRow({ date: r.date || '-', type: r.type.toUpperCase(), title: r.title, sub: r.sub, amount: r.amount }));

  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `RK-History-${dateLabel}.xlsx`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function exportReportPdf(rows, dateLabel) {
  const doc = new jsPDF();
  doc.setFontSize(16);
  doc.text('Raadha Krishna Oil Mill - History Report', 14, 18);
  doc.setFontSize(10.5);
  doc.setTextColor(100);
  doc.text(`Scope: ${dateLabel === 'All-Dates' ? 'All Dates' : dateLabel} | Total entries: ${rows.length}`, 14, 25);

  autoTable(doc, {
    startY: 31,
    head: [['Date', 'Category', 'Activity', 'Details', 'Amount / Qty']],
    body: rows.map((r) => [r.date || '-', r.type.toUpperCase(), r.title, r.sub, r.amount]),
    styles: { fontSize: 9 },
    headStyles: { fillColor: [23, 56, 43] },
  });

  doc.save(`RK-History-${dateLabel}.pdf`);
}

export default function HistoryPage() {
  const { state } = useStore();
  const [filter, setFilter] = useState('all');
  const [selectedDate, setSelectedDate] = useState('');

  const events = useMemo(() => {
    const list = [];
    (state.invoices || []).forEach((inv) => {
      list.push({
        id: `inv-${inv.id}`,
        type: 'billing',
        title: inv.customer?.name || (typeof inv.customer === 'string' ? inv.customer : 'Walk-in Customer'),
        sub: `Bill #${inv.id} · ${inv.date || ''}`,
        amount: `+${inr(inv.total || 0)}`,
        tone: 'in',
        date: inv.date || '',
        icon: ArrowDownLeft,
        invoice: inv,
      });
    });
    (state.intakes || []).forEach((it) => {
      list.push({
        id: `in-${it.id}`,
        type: 'intake',
        title: `${it.material || 'Raw'} intake`,
        sub: `${num(it.qty, 0)} kg${it.supplier ? ` · ${it.supplier}` : ''} · ${it.date || ''}`,
        amount: it.rate ? `-${inr((it.qty || 0) * it.rate)}` : `${num(it.qty, 0)} kg`,
        tone: 'out',
        date: it.date || '',
        icon: ArrowUpRight,
      });
    });
    (state.grindings || []).forEach((g) => {
      list.push({
        id: `gr-${g.id}`,
        type: 'grinding',
        title: `Ground ${g.material || ''}`,
        sub: `${num(g.raw_qty, 0)} kg → ${num(g.oil_qty, 0)} L oil · ${g.date || ''}`,
        amount: `${num(g.oil_qty, 0)} L`,
        tone: 'neutral',
        date: g.date || '',
        icon: Factory,
      });
    });
    (state.bottlings || []).forEach((b) => {
      list.push({
        id: `bt-${b.id}`,
        type: 'bottling',
        title: `Bottled ${b.material || ''}`,
        sub: `${num(b.bottles, 0)} bottles (${b.size || ''}L) · ${b.date || ''}`,
        amount: `${num(b.bottles, 0)} btl`,
        tone: 'neutral',
        date: b.date || '',
        icon: Droplets,
      });
    });
    return list.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  }, [state.invoices, state.intakes, state.grindings, state.bottlings]);

  const filtered = useMemo(() => {
    return events.filter((e) => {
      if (selectedDate && e.date !== selectedDate) return false;
      if (filter !== 'all' && e.type !== filter) return false;
      return true;
    });
  }, [events, selectedDate, filter]);

  const dateLabel = selectedDate || 'All-Dates';

  return (
    <>
      <PageHead
        title="Activity History"
        sub="Select a date to download that day's report, or export all dates in Excel or PDF."
      >
        <div className="actions">
          <button
            type="button"
            className="btn"
            disabled={filtered.length === 0}
            onClick={() => exportReportExcel(filtered, dateLabel)}
          >
            <FileSpreadsheet size={16} /> Excel ({selectedDate || 'All'})
          </button>
          <button
            type="button"
            className="btn primary"
            disabled={filtered.length === 0}
            onClick={() => exportReportPdf(filtered, dateLabel)}
          >
            <FileText size={16} /> PDF ({selectedDate || 'All'})
          </button>
        </div>
      </PageHead>

      <div className="card">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Calendar size={16} style={{ color: 'var(--muted)' }} />
            <input
              type="date"
              className="input"
              style={{ width: 'auto', minHeight: 38, padding: '6px 10px' }}
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              aria-label="Filter by date"
            />
            {selectedDate && (
              <button type="button" className="btn sm" onClick={() => setSelectedDate('')}>
                All dates
              </button>
            )}
          </div>

          <div className="hist-filters" style={{ border: 0, background: 'transparent', padding: 0 }}>
            {[
              { id: 'all', label: 'All' },
              { id: 'billing', label: 'Bills (₹)' },
              { id: 'intake', label: 'Raw In' },
              { id: 'grinding', label: 'Grinding' },
              { id: 'bottling', label: 'Bottling' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                className={`chip ${filter === t.id ? 'on' : ''}`}
                onClick={() => setFilter(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="hist-empty">
            <Package size={32} />
            <p>No history found{selectedDate ? ` for ${selectedDate}` : ''}.</p>
          </div>
        ) : (
          <div className="hist-list" style={{ padding: 0 }}>
            {filtered.map((ev) => {
              const Icon = ev.icon || HistoryIcon;
              return (
                <div className="hist-item" key={ev.id}>
                  <div className={`hist-ic ${ev.tone}`}><Icon size={17} /></div>
                  <div className="hist-info">
                    <b>{ev.title}</b>
                    <small>{ev.sub}</small>
                  </div>
                  <div className={`hist-amt ${ev.tone}`}>{ev.amount}</div>
                  <button
                    type="button"
                    className="btn sm"
                    onClick={() => (ev.invoice ? downloadInvoicePdf(ev.invoice, state.business) : downloadItemPdf(ev))}
                    title="Download PDF receipt"
                    aria-label={`Download PDF for ${ev.title}`}
                  >
                    <Download size={14} /> PDF
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
