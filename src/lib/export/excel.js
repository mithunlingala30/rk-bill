import { saveBlob, stamp } from './download';
import { summaryRows, fullReportDatasets } from './datasets';
import { parseDate, invLabel } from '../format';

const FOREST = 'FF1F4232';
const GOLD = 'FFE9C96A';
const MINT = 'FFEAF1E8';
const FMT = { int: '#,##0', num: '#,##0.0#', money: '"₹"#,##0.00', date: 'dd-mmm-yyyy' };
const thin = { style: 'thin', color: { argb: 'FFD5DCD2' } };
const box = { top: thin, left: thin, bottom: thin, right: thin };

async function newBook() {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  wb.creator = 'RK Billing';
  wb.created = new Date();
  return wb;
}

function titleBlock(ws, title, business, span, subtitle) {
  ws.mergeCells(1, 1, 1, span);
  ws.getCell(1, 1).value = business.name;
  ws.getCell(1, 1).font = { name: 'Calibri', size: 16, bold: true, color: { argb: FOREST } };
  ws.mergeCells(2, 1, 2, span);
  ws.getCell(2, 1).value = subtitle ? `${title}   |   ${subtitle}` : title;
  ws.getCell(2, 1).font = { size: 11, color: { argb: 'FF5B6B62' } };
  ws.getRow(1).height = 24;
}

/** Writes a dataset as a formatted table starting at `startRow`. Returns the next free row. */
function writeTable(ws, ds, startRow) {
  const { columns, rows } = ds;
  const head = ws.getRow(startRow);
  columns.forEach((c, i) => {
    const cell = head.getCell(i + 1);
    cell.value = c.header;
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: FOREST } };
    cell.alignment = { vertical: 'middle', horizontal: c.type === 'text' || c.type === 'date' ? 'left' : 'right', wrapText: true };
    cell.border = box;
  });
  head.height = 30;

  rows.forEach((r, ri) => {
    const row = ws.getRow(startRow + 1 + ri);
    columns.forEach((c, i) => {
      const cell = row.getCell(i + 1);
      cell.value = c.type === 'date' ? parseDate(r[c.key]) : r[c.key];
      if (FMT[c.type]) cell.numFmt = FMT[c.type];
      cell.alignment = { horizontal: c.type === 'text' || c.type === 'date' ? 'left' : 'right' };
      cell.border = box;
      if (ri % 2) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF7F9F5' } };
      if (r._cancelled) cell.font = { color: { argb: 'FF9AA39D' }, strike: true };
    });
  });

  let next = startRow + 1 + rows.length;
  const hasTotals = columns.some((c) => c.total) || ds.totalsOverride;
  if (hasTotals && rows.length) {
    const row = ws.getRow(next);
    const first = startRow + 1;
    const last = startRow + rows.length;
    columns.forEach((c, i) => {
      const cell = row.getCell(i + 1);
      const letter = ws.getColumn(i + 1).letter;
      if (i === 0) cell.value = 'Total';
      else if (ds.totalsOverride && c.key in ds.totalsOverride) cell.value = ds.totalsOverride[c.key];
      else if (c.total === 'sum') {
        cell.value = { formula: `SUM(${letter}${first}:${letter}${last})`, result: rows.reduce((a, r) => a + (Number(r[c.key]) || 0), 0) };
      }
      if (FMT[c.type]) cell.numFmt = FMT[c.type];
      cell.font = { bold: true, color: { argb: FOREST } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GOLD } };
      cell.alignment = { horizontal: c.type === 'text' || c.type === 'date' ? 'left' : 'right' };
      cell.border = box;
    });
    next += 1;
  }
  if (ds.note) {
    ws.getCell(next + 1, 1).value = ds.note;
    ws.getCell(next + 1, 1).font = { italic: true, size: 9, color: { argb: 'FF7A867F' } };
    next += 2;
  }
  columns.forEach((c, i) => {
    ws.getColumn(i + 1).width = Math.max(c.width || 0, Math.min(18, c.header.length + 4), 13);
  });
  return next;
}

function addDatasetSheet(wb, ds, business, subtitle) {
  const ws = wb.addWorksheet(ds.name.slice(0, 31), { views: [{ state: 'frozen', ySplit: 4 }] });
  titleBlock(ws, ds.title, business, Math.max(ds.columns.length, 4), subtitle);
  writeTable(ws, ds, 4);
  ws.pageSetup = { orientation: ds.columns.length > 7 ? 'landscape' : 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
  return ws;
}

async function finish(wb, filename) {
  const buf = await wb.xlsx.writeBuffer();
  saveBlob(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), filename);
}

/** One formatted sheet for a single table (used by every page's Excel button). */
export async function downloadDatasetXlsx(list, business, file) {
  const wb = await newBook();
  for (const ds of [].concat(list)) addDatasetSheet(wb, ds, business, `Generated ${new Date().toLocaleDateString('en-IN')}`);
  await finish(wb, `${file}-${stamp()}.xlsx`);
}

/** Whole business in one workbook: summary + every table. */
export async function downloadFullWorkbook(state, d) {
  const wb = await newBook();
  const business = state.business;
  const ws = wb.addWorksheet('Summary');
  titleBlock(ws, 'Mill summary', business, 3, `Generated ${new Date().toLocaleDateString('en-IN')}`);
  const head = ws.getRow(4);
  ['Measure', 'Value', 'Unit'].forEach((h, i) => {
    const c = head.getCell(i + 1);
    c.value = h;
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: FOREST } };
    c.border = box;
  });
  summaryRows(d).forEach(([label, value, unit], i) => {
    const row = ws.getRow(5 + i);
    row.getCell(1).value = label;
    const v = row.getCell(2);
    v.value = value;
    v.numFmt = unit === 'Rs' ? FMT.money : '#,##0.0#';
    row.getCell(3).value = unit === 'Rs' ? '' : unit;
    [1, 2, 3].forEach((n) => {
      row.getCell(n).border = box;
      if (i % 2) row.getCell(n).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: MINT } };
    });
  });
  ws.getColumn(1).width = 34;
  ws.getColumn(2).width = 18;
  ws.getColumn(3).width = 16;
  for (const ds of fullReportDatasets(state, d)) addDatasetSheet(wb, ds, business);
  await finish(wb, `RK-Mill-Report-${stamp()}.xlsx`);
}

/** A single invoice laid out like a bill. */
export async function downloadInvoiceXlsx(inv, business) {
  const wb = await newBook();
  const ws = wb.addWorksheet(`Invoice ${invLabel(inv.no)}`);
  ws.columns = [{ width: 6 }, { width: 38 }, { width: 10 }, { width: 10 }, { width: 14 }, { width: 16 }];
  ws.mergeCells('A1:F1');
  ws.getCell('A1').value = business.name;
  ws.getCell('A1').font = { size: 18, bold: true, color: { argb: FOREST } };
  ws.mergeCells('A2:F2');
  ws.getCell('A2').value = [business.address, business.phone, business.email, business.gstin && `GSTIN ${business.gstin}`].filter(Boolean).join('  |  ');
  ws.getCell('A2').font = { size: 9, color: { argb: 'FF5B6B62' } };
  ws.getCell('A4').value = 'INVOICE';
  ws.getCell('A4').font = { size: 14, bold: true };
  ws.getCell('E4').value = 'Invoice no.';
  ws.getCell('F4').value = invLabel(inv.no);
  ws.getCell('E5').value = 'Date';
  ws.getCell('F5').value = parseDate(inv.date);
  ws.getCell('F5').numFmt = 'dd-mmm-yyyy';
  ws.getCell('E6').value = 'Payment';
  ws.getCell('F6').value = `${inv.method} (${inv.status})`;
  ws.getCell('A5').value = 'Billed to';
  ws.getCell('B5').value = inv.customer.name;
  ws.getCell('B5').font = { bold: true };
  ws.getCell('A6').value = 'Phone';
  ws.getCell('B6').value = inv.customer.phone || '-';
  ['E4', 'E5', 'E6', 'A5', 'A6'].forEach((a) => (ws.getCell(a).font = { color: { argb: 'FF5B6B62' } }));
  ['F4', 'F5', 'F6'].forEach((a) => (ws.getCell(a).alignment = { horizontal: 'right' }));

  const hr = 8;
  ['#', 'Item', 'Qty', 'Unit', 'Rate', 'Amount'].forEach((h, i) => {
    const c = ws.getRow(hr).getCell(i + 1);
    c.value = h;
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: FOREST } };
    c.alignment = { horizontal: i >= 2 && i !== 3 ? 'right' : 'left' };
  });
  inv.items.forEach((it, i) => {
    const r = ws.getRow(hr + 1 + i);
    r.getCell(1).value = i + 1;
    r.getCell(2).value = it.name;
    r.getCell(3).value = it.qty;
    r.getCell(4).value = it.unit;
    r.getCell(5).value = it.rate;
    r.getCell(5).numFmt = FMT.money;
    r.getCell(6).value = { formula: `C${hr + 1 + i}*E${hr + 1 + i}`, result: it.qty * it.rate };
    r.getCell(6).numFmt = FMT.money;
    for (let n = 1; n <= 6; n++) r.getCell(n).border = box;
  });
  const first = hr + 1;
  const last = hr + inv.items.length;
  let r = last + 2;
  const put = (label, cell, bold) => {
    ws.getCell(r, 5).value = label;
    ws.getCell(r, 6).value = cell;
    ws.getCell(r, 6).numFmt = FMT.money;
    ws.getCell(r, 5).font = ws.getCell(r, 6).font = { bold: !!bold, color: { argb: bold ? FOREST : 'FF000000' } };
    r += 1;
  };
  const sub = r;
  put('Subtotal', { formula: `SUM(F${first}:F${last})`, result: inv.subtotal });
  const disc = r;
  put('Discount', inv.discount);
  const gst = r;
  put(`GST (${inv.gstRate}%)`, inv.gst);
  put('Grand total', { formula: `F${sub}-F${disc}+F${gst}`, result: inv.total }, true);
  ws.getCell(r - 1, 5).fill = ws.getCell(r - 1, 6).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GOLD } };
  ws.getCell(r + 1, 1).value = 'Thank you for choosing us.';
  ws.getCell(r + 1, 1).font = { italic: true, color: { argb: 'FF5B6B62' } };
  await finish(wb, `Invoice-${invLabel(inv.no)}.xlsx`);
}
