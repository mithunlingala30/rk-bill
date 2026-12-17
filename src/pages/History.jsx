import { useMemo, useState } from 'react';
import { ArrowDownLeft, Calendar, Download, FileSpreadsheet, FileText, Package, X } from 'lucide-react';
import ExcelJS from 'exceljs';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { useStore } from '../store/StoreProvider';
import { fmtDateTime, inr, parseDate, todayStr } from '../lib/format';
import { downloadInvoicePdf } from '../lib/export/pdf';
import { PageHead } from '../components/ui';

function drawHistoryScroll(doc) {
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  doc.setFillColor(248, 238, 214);
  doc.rect(10, 12, w - 20, h - 28, 'F');
  doc.setDrawColor(186, 145, 82);
  doc.setLineWidth(0.6);
  doc.rect(13, 16, w - 26, h - 36);
  doc.setLineWidth(0.25);
  doc.rect(15, 18, w - 30, h - 40);
}

function drawHistorySticks(doc) {
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  [7, h - 17].forEach((y) => {
    doc.setFillColor(110, 67, 35);
    doc.roundedRect(5, y, w - 10, 6, 2, 2, 'F');
    doc.setFillColor(156, 102, 58);
    doc.rect(7, y + 1.2, w - 14, 1.5, 'F');
    [3, w - 7].forEach((kx) => {
      doc.setFillColor(74, 43, 20);
      doc.roundedRect(kx, y - 1.5, 4, 9, 1.2, 1.2, 'F');
      doc.setFillColor(211, 160, 44);
      doc.rect(kx + 1, y - 0.5, 2, 7, 'F');
    });
  });
}

async function exportReportExcel(rows, dateLabel) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Invoice History');
  ws.columns = [
    { header: 'Date', key: 'date', width: 14 },
    { header: 'Customer', key: 'title', width: 28 },
    { header: 'Details', key: 'sub', width: 34 },
    { header: 'Amount', key: 'amount', width: 16 },
  ];
  ws.getRow(1).font = { bold: true };
  rows.forEach((r) => ws.addRow({ date: r.date || '-', title: r.title, sub: r.sub, amount: r.amount }));

  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `RK-Invoice-History-${dateLabel}.xlsx`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function exportReportPdf(rows, dateLabel) {
  const doc = new jsPDF();
  drawHistoryScroll(doc);
  doc.setFont('times', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(74, 43, 20);
  doc.text('Raadha Krishna Oil Mill - Invoice History', 20, 28);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text(`Scope: ${dateLabel === 'All-Dates' ? 'All Dates' : dateLabel} | Total bills: ${rows.length}`, 20, 35);

  autoTable(doc, {
    startY: 41,
    margin: { left: 20, right: 20, top: 22, bottom: 26 },
    head: [['Date', 'Customer', 'Details', 'Amount']],
    body: rows.map((r) => [r.date || '-', r.title, r.sub, r.amount]),
    styles: { fontSize: 9 },
    headStyles: { fillColor: [23, 56, 43] },
    alternateRowStyles: { fillColor: [247, 249, 245] },
  });

  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    drawHistorySticks(doc);
  }
  doc.save(`RK-Invoice-History-${dateLabel}.pdf`);
}

export default function HistoryPage() {
  const { state } = useStore();
  const [selectedDate, setSelectedDate] = useState('');

  const events = useMemo(() => {
    return (state.invoices || [])
      .map((inv) => {
        const d = parseDate(inv.date);
        const dateKey = d
          ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
          : String(inv.date || '').slice(0, 10);
        return {
          id: `inv-${inv.id}`,
          title: inv.customer?.name || (typeof inv.customer === 'string' ? inv.customer : 'Walk-in Customer'),
          sub: `Bill #${inv.no || inv.id} · ${fmtDateTime(inv.date) || ''}`,
          amount: `+${inr(inv.total || 0)}`,
          date: dateKey,
          rawDate: inv.date || '',
          invoice: inv,
        };
      })
      .sort((a, b) => String(b.rawDate || '').localeCompare(String(a.rawDate || '')));
  }, [state.invoices]);

  const filtered = useMemo(() => {
    if (!selectedDate) return events;
    return events.filter((e) => e.date === selectedDate);
  }, [events, selectedDate]);

  const dateLabel = selectedDate || 'All-Dates';

  return (
    <>
      <PageHead
        title="Invoice History"
        sub="Select a date to download that day's bills, or export all dates in Excel or PDF."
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
        <div className="date-bar">
          <div className="date-pill">
            <Calendar size={16} className="date-pill-ic" />
            <input
              type="date"
              className="date-pill-input"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              aria-label="Filter by date"
            />
            {selectedDate && (
              <button type="button" className="date-pill-clear" onClick={() => setSelectedDate('')} aria-label="Clear date">
                <X size={14} />
              </button>
            )}
          </div>

          <div className="date-quick">
            <button type="button" className={`chip ${selectedDate === '' ? 'on' : ''}`} onClick={() => setSelectedDate('')}>
              All dates
            </button>
            <button type="button" className={`chip ${selectedDate === todayStr() ? 'on' : ''}`} onClick={() => setSelectedDate(todayStr())}>
              Today
            </button>
            <button
              type="button"
              className={`chip ${selectedDate === new Date(Date.now() - 86400000).toISOString().slice(0, 10) ? 'on' : ''}`}
              onClick={() => setSelectedDate(new Date(Date.now() - 86400000).toISOString().slice(0, 10))}
            >
              Yesterday
            </button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="hist-empty">
            <Package size={32} />
            <p>No invoices found{selectedDate ? ` for ${selectedDate}` : ''}.</p>
          </div>
        ) : (
          <div className="hist-list" style={{ padding: 0 }}>
            {filtered.map((ev) => (
              <div className="hist-item" key={ev.id}>
                <div className="hist-ic in"><ArrowDownLeft size={17} /></div>
                <div className="hist-info">
                  <b>{ev.title}</b>
                  <small>{ev.sub}</small>
                </div>
                <div className="hist-amt in">{ev.amount}</div>
                <button
                  type="button"
                  className="btn sm"
                  onClick={() => downloadInvoicePdf(ev.invoice, state.business)}
                  title="Download invoice PDF"
                  aria-label={`Download invoice PDF for ${ev.title}`}
                >
                  <Download size={14} /> PDF
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
