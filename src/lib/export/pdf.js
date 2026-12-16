import { saveBlob, stamp } from './download';
import { summaryRows, fullReportDatasets } from './datasets';
import { inrPlain, num, fmtDate, fmtDateTime, invLabel } from '../format';

const FOREST = [31, 66, 50];
const GOLD = [201, 154, 46];
const CREAM = [251, 246, 233];
const INK = [35, 40, 36];
const MUTED = [107, 118, 110];
const RED = [168, 62, 46];

async function logoDataUrl() {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}rk_logo.png`);
    const blob = await res.blob();
    return await new Promise((ok) => {
      const fr = new FileReader();
      fr.onload = () => ok(fr.result);
      fr.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}
async function libs() {
  const [{ jsPDF }, at] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  return { jsPDF, autoTable: at.default || at.autoTable };
}

const LOGO_W = 354;
const LOGO_H = 201;

function letterhead(doc, business, logo, right) {
  const w = doc.internal.pageSize.getWidth();
  doc.setFillColor(...CREAM);
  doc.rect(0, 0, w, 40, 'F');
  doc.setFillColor(...GOLD);
  doc.rect(0, 40, w, 1.2, 'F');
  if (logo) doc.addImage(logo, 'PNG', 12, 7, 26 * (LOGO_W / LOGO_H), 26);
  const x = logo ? 12 + 26 * (LOGO_W / LOGO_H) + 6 : 14;
  doc.setTextColor(...FOREST);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(business.name, x, 16);
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  doc.text(business.tagline || '', x, 21.5);
  doc.setFont('helvetica', 'normal');
  const lines = [business.address, [business.phone, business.email].filter(Boolean).join('   '), business.gstin && `GSTIN: ${business.gstin}`].filter(Boolean);
  lines.forEach((l, i) => doc.text(l, x, 27 + i * 4.4));
  if (right) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...FOREST);
    doc.text(right[0], w - 12, 16, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...MUTED);
    doc.text(right[1], w - 12, 21.5, { align: 'right' });
  }
}

function footer(doc, business) {
  const n = doc.getNumberOfPages();
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.setFont('helvetica', 'normal');
    doc.text(`${business.name}   |   Generated ${new Date().toLocaleString('en-IN')}`, 12, h - 8);
    doc.text(`Page ${i} of ${n}`, w - 12, h - 8, { align: 'right' });
  }
}

const cellText = (c, v) => {
  if (v === undefined || v === null || v === '') return '';
  if (c.type === 'money') return inrPlain(v);
  if (c.type === 'int') return num(v, 0);
  if (c.type === 'num') return num(v, 2);
  if (c.type === 'date') return fmtDate(v);
  return String(v);
};

function tableFor(doc, autoTable, ds, startY) {
  const { columns, rows } = ds;
  const align = (c) => (c.type === 'text' || c.type === 'date' ? 'left' : 'right');
  const hasTotals = rows.length && (columns.some((c) => c.total) || ds.totalsOverride);
  const foot = hasTotals
    ? [columns.map((c, i) => {
        if (i === 0) return 'Total';
        if (ds.totalsOverride && c.key in ds.totalsOverride) return cellText(c, ds.totalsOverride[c.key]);
        if (c.total === 'sum') return cellText(c, rows.reduce((a, r) => a + (Number(r[c.key]) || 0), 0));
        return '';
      })]
    : undefined;
  autoTable(doc, {
    startY,
    head: [columns.map((c) => c.header)],
    body: rows.map((r) => columns.map((c) => cellText(c, r[c.key]))),
    foot,
    margin: { left: 12, right: 12, top: 46, bottom: 16 },
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 2, lineColor: [213, 220, 210], lineWidth: 0.2, textColor: INK },
    headStyles: { fillColor: FOREST, textColor: 255, fontStyle: 'bold' },
    footStyles: { fillColor: [233, 201, 106], textColor: FOREST, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [247, 249, 245] },
    columnStyles: Object.fromEntries(columns.map((c, i) => [i, { halign: align(c) }])),
    didParseCell: (data) => {
      if (data.section === 'head') data.cell.styles.halign = align(columns[data.column.index]);
      if (data.section === 'foot') data.cell.styles.halign = align(columns[data.column.index]);
      if (data.section === 'body' && rows[data.row.index]?._cancelled) data.cell.styles.textColor = [150, 158, 152];
    },
  });
  return doc.lastAutoTable.finalY;
}

/** A report with an optional row of headline figures and one or more tables. */
export async function downloadReportPdf({ business, title, kpis = [], datasets, file }) {
  const { jsPDF, autoTable } = await libs();
  const logo = await logoDataUrl();
  const wide = datasets.some((d) => d.columns.length > 7);
  const doc = new jsPDF({ orientation: wide ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
  const w = doc.internal.pageSize.getWidth();
  letterhead(doc, business, logo, [title, new Date().toLocaleDateString('en-IN', { dateStyle: 'long' })]);
  let y = 50;
  if (kpis.length) {
    const gap = 3;
    const per = Math.min(kpis.length, wide ? 5 : 4);
    const bw = (w - 24 - gap * (per - 1)) / per;
    kpis.forEach((k, i) => {
      const row = Math.floor(i / per);
      const x = 12 + (i % per) * (bw + gap);
      const yy = y + row * 19;
      doc.setFillColor(...CREAM);
      doc.setDrawColor(...GOLD);
      doc.roundedRect(x, yy, bw, 16, 1.5, 1.5, 'FD');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...MUTED);
      doc.text(k.label, x + 3, yy + 5.5);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(...FOREST);
      doc.text(k.value, x + 3, yy + 12.5);
    });
    y += Math.ceil(kpis.length / per) * 19 + 4;
  }
  datasets.forEach((ds, i) => {
    if (y > doc.internal.pageSize.getHeight() - 50 && i > 0) {
      doc.addPage();
      y = 48;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...FOREST);
    doc.text(ds.title, 12, y + 2);
    if (!ds.rows.length) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(9);
      doc.setTextColor(...MUTED);
      doc.text('No entries yet.', 12, y + 9);
      y += 16;
      return;
    }
    y = tableFor(doc, autoTable, ds, y + 5) + 10;
  });
  // repaint the letterhead on pages added by long tables
  const n = doc.getNumberOfPages();
  for (let p = 2; p <= n; p++) {
    doc.setPage(p);
    letterhead(doc, business, logo, [title, new Date().toLocaleDateString('en-IN', { dateStyle: 'long' })]);
  }
  footer(doc, business);
  saveBlob(doc.output('blob'), `${file}-${stamp()}.pdf`);
}

export async function downloadFullReportPdf(state, d) {
  const t = d.totals;
  await downloadReportPdf({
    business: state.business,
    title: 'Mill report',
    file: 'RK-Mill-Report',
    kpis: [
      { label: 'Raw material received', value: `${num(t.rawReceived, 0)} kg` },
      { label: 'Oil produced', value: `${num(t.oilProduced, 0)} L` },
      { label: 'Cake produced', value: `${num(t.cakeProduced, 0)} kg` },
      { label: 'Bottles filled', value: num(t.bottlesMade, 0) },
      { label: 'Total billed', value: inrPlain(t.billed) },
    ],
    datasets: fullReportDatasets(state, d),
  });
}

// ---- Amount in words (Indian numbering) -----------------------------------
const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
const below100 = (n) => (n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ''}`);
const below1000 = (n) => (n >= 100 ? `${ONES[Math.floor(n / 100)]} Hundred${n % 100 ? ` ${below100(n % 100)}` : ''}` : below100(n));
export function amountInWords(amount) {
  const rupees = Math.floor(amount + 1e-9);
  const paise = Math.round((amount - rupees) * 100);
  if (rupees === 0 && paise === 0) return 'Zero Rupees Only';
  const parts = [];
  let n = rupees;
  const crore = Math.floor(n / 1e7); n %= 1e7;
  const lakh = Math.floor(n / 1e5); n %= 1e5;
  const thousand = Math.floor(n / 1e3); n %= 1e3;
  if (crore) parts.push(`${below1000(crore)} Crore`);
  if (lakh) parts.push(`${below100(lakh)} Lakh`);
  if (thousand) parts.push(`${below100(thousand)} Thousand`);
  if (n) parts.push(below1000(n));
  let out = `${parts.join(' ')} Rupees`.trim();
  if (paise) out += ` and ${below100(paise)} Paise`;
  return `${out} Only`;
}

export async function downloadInvoicePdf(inv, business) {
  const { jsPDF, autoTable } = await libs();
  const logo = await logoDataUrl();
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const w = doc.internal.pageSize.getWidth();
  letterhead(doc, business, logo);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(...FOREST);
  doc.text('INVOICE', 12, 56);
  const statusColor = inv.status === 'paid' ? [47, 122, 80] : inv.status === 'cancelled' ? RED : [180, 110, 20];
  doc.setFontSize(10);
  doc.setTextColor(...statusColor);
  doc.text(inv.status.toUpperCase(), 12, 62);

  const meta = [['Invoice no.', invLabel(inv.no)], ['Date', fmtDateTime(inv.date)], ['Payment', inv.method]];
  meta.forEach(([k, v], i) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...MUTED);
    doc.text(k, w - 62, 52 + i * 6);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...INK);
    doc.text(v, w - 12, 52 + i * 6, { align: 'right' });
  });

  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.3);
  doc.line(12, 70, w - 12, 70);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  doc.text('Billed to', 12, 77);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...INK);
  doc.text(inv.customer.name, 12, 83.5);
  if (inv.customer.phone) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(`Phone: ${inv.customer.phone}`, 12, 89.5);
  }

  autoTable(doc, {
    startY: 96,
    head: [['#', 'Item', 'Qty', 'Unit', 'Rate', 'Amount']],
    body: inv.items.map((it, i) => [i + 1, it.name, num(it.qty, 2), it.unit, inrPlain(it.rate), inrPlain(it.qty * it.rate)]),
    margin: { left: 12, right: 12, bottom: 20 },
    theme: 'grid',
    styles: { fontSize: 9.5, cellPadding: 2.6, lineColor: [213, 220, 210], lineWidth: 0.2, textColor: INK },
    headStyles: { fillColor: FOREST, textColor: 255 },
    alternateRowStyles: { fillColor: [247, 249, 245] },
    columnStyles: { 0: { cellWidth: 10, halign: 'center' }, 2: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' } },
    didParseCell: (d) => {
      if (d.section === 'head' && [2, 4, 5].includes(d.column.index)) d.cell.styles.halign = 'right';
    },
  });

  let y = doc.lastAutoTable.finalY + 8;
  if (y > 225) {
    doc.addPage();
    y = 20;
  }
  const lx = w - 82;
  const line = (label, value, bold) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(10);
    doc.setTextColor(...(bold ? FOREST : INK));
    doc.text(label, lx, y);
    doc.text(value, w - 12, y, { align: 'right' });
    y += 6.5;
  };
  line('Subtotal', inrPlain(inv.subtotal));
  if (inv.discount) line('Discount', `- ${inrPlain(inv.discount)}`);
  if (inv.gstRate) line(`GST (${inv.gstRate}%)`, inrPlain(inv.gst));
  doc.setFillColor(...FOREST);
  doc.roundedRect(lx - 3, y - 4.5, w - 12 - lx + 3 + 0, 10, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(255, 255, 255);
  doc.text('Grand total', lx, y + 2);
  doc.text(inrPlain(inv.total), w - 15, y + 2, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  doc.text('Amount in words', 12, y - 7);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...INK);
  doc.text(doc.splitTextToSize(amountInWords(inv.total), lx - 20), 12, y - 2);

  y += 24;
  doc.setDrawColor(...MUTED);
  doc.setLineWidth(0.2);
  doc.line(w - 70, y + 10, w - 12, y + 10);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  doc.text(`For ${business.name}`, w - 12, y + 4, { align: 'right' });
  doc.text('Authorised signatory', w - 12, y + 15, { align: 'right' });
  doc.setFont('helvetica', 'italic');
  doc.text('Goods once sold will not be taken back. Thank you for your business.', 12, y + 15);

  if (inv.status === 'cancelled') {
    doc.setTextColor(230, 200, 195);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(70);
    doc.text('CANCELLED', w / 2, 170, { align: 'center', angle: 35 });
  }
  footer(doc, business);
  saveBlob(doc.output('blob'), `Invoice-${invLabel(inv.no)}.pdf`);
}

export { summaryRows };
