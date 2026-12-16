import { MATERIALS, SIZES, MAT } from '../../config';
import { parseDate } from '../format';

// Column types: text | date | int | num | money.  total: 'sum' adds a totals row.
const col = (key, header, type = 'text', extra = {}) => ({ key, header, type, ...extra });
const byDateDesc = (a, b) => parseDate(b.date) - parseDate(a.date);

export function overviewDataset(state, d) {
  const rows = MATERIALS.map((m) => {
    const r = d.raw[m.key];
    const o = d.oil[m.key];
    return {
      material: m.raw, received: r.received, ground: r.ground, stock: r.stock,
      oil: o.produced, cake: d.cake[m.key].produced,
      yield: r.ground ? (o.produced / r.ground) * 100 : 0,
    };
  });
  return {
    name: 'Raw material to oil', title: 'Raw material received and oil produced', rows,
    columns: [
      col('material', 'Raw material', 'text', { width: 24 }),
      col('received', 'Received (kg)', 'num', { total: 'sum' }),
      col('ground', 'Ground (kg)', 'num', { total: 'sum' }),
      col('stock', 'Raw stock left (kg)', 'num', { total: 'sum' }),
      col('oil', 'Oil produced (L)', 'num', { total: 'sum' }),
      col('cake', 'Cake produced (kg)', 'num', { total: 'sum' }),
      col('yield', 'Oil per 100 kg (L)', 'num'),
    ],
    totalsOverride: { yield: d.totals.yieldPer100 },
  };
}

export function intakeDataset(state) {
  const rows = [...state.intakes].sort(byDateDesc).map((i) => ({
    id: i.id, date: i.date, material: MAT[i.material].raw, supplier: i.supplier || '', qty: i.qty,
    rate: i.rate || 0, amount: i.qty * (i.rate || 0),
  }));
  return {
    name: 'Raw material', title: 'Raw material received', rows,
    columns: [
      col('date', 'Date', 'date'), col('material', 'Raw material', 'text', { width: 24 }),
      col('supplier', 'Supplier', 'text', { width: 22 }), col('qty', 'Quantity (kg)', 'num', { total: 'sum' }),
      col('rate', 'Rate (Rs/kg)', 'money'), col('amount', 'Amount', 'money', { total: 'sum' }),
    ],
  };
}

export function grindingDataset(state) {
  const rows = [...state.grindings].sort(byDateDesc).map((g) => ({
    id: g.id, date: g.date, material: MAT[g.material].raw, raw: g.raw, oil: g.oil, cake: g.cake,
    yield: g.raw ? (g.oil / g.raw) * 100 : 0, cakePct: g.raw ? (g.cake / g.raw) * 100 : 0,
  }));
  const tRaw = rows.reduce((a, r) => a + r.raw, 0);
  const tOil = rows.reduce((a, r) => a + r.oil, 0);
  const tCake = rows.reduce((a, r) => a + r.cake, 0);
  return {
    name: 'Grinding', title: 'Grinding batches: raw material to oil and cake', rows,
    columns: [
      col('date', 'Date', 'date'), col('material', 'Raw material', 'text', { width: 24 }),
      col('raw', 'Ground (kg)', 'num', { total: 'sum' }), col('oil', 'Oil (L)', 'num', { total: 'sum' }),
      col('cake', 'Cake (kg)', 'num', { total: 'sum' }), col('yield', 'Oil per 100 kg (L)', 'num'),
      col('cakePct', 'Cake (%)', 'num'),
    ],
    totalsOverride: { yield: tRaw ? (tOil / tRaw) * 100 : 0, cakePct: tRaw ? (tCake / tRaw) * 100 : 0 },
  };
}

export function bottlingDataset(state) {
  const rows = [...state.bottlings].sort(byDateDesc).map((b) => {
    const row = { id: b.id, date: b.date, oil: MAT[b.oil].oil, litres: b.litres, total: 0 };
    for (const s of SIZES) {
      row[`s${s.key}`] = b.counts[s.key] || 0;
      row.total += row[`s${s.key}`];
    }
    return row;
  });
  return {
    name: 'Bottling', title: 'Bottling: oil filled into bottles', rows,
    columns: [
      col('date', 'Date', 'date'), col('oil', 'Oil', 'text', { width: 20 }),
      ...SIZES.map((s) => col(`s${s.key}`, `${s.label} bottles`, 'int', { total: 'sum' })),
      col('total', 'Total bottles', 'int', { total: 'sum' }), col('litres', 'Oil used (L)', 'num', { total: 'sum' }),
    ],
  };
}

export function stockDataset(state, d) {
  const rows = MATERIALS.map((m) => {
    const row = { oil: m.oil, raw: d.raw[m.key].stock, tank: d.oil[m.key].tank, cake: d.cake[m.key].stock };
    for (const s of SIZES) row[`s${s.key}`] = d.bottles[m.key][s.key].stock;
    return row;
  });
  return {
    name: 'Stock', title: 'Current stock', rows,
    columns: [
      col('oil', 'Oil', 'text', { width: 20 }), col('raw', 'Raw material (kg)', 'num', { total: 'sum' }),
      col('tank', 'Oil in tank (L)', 'num', { total: 'sum' }),
      ...SIZES.map((s) => col(`s${s.key}`, `${s.label} bottles`, 'int', { total: 'sum' })),
      col('cake', 'Cake (kg)', 'num', { total: 'sum' }),
    ],
  };
}

export function invoicesDataset(state, list = state.invoices) {
  const rows = [...list].sort((a, b) => b.no - a.no).map((i) => ({
    id: i.id, no: `RK${i.no}`, date: i.date, customer: i.customer.name, phone: i.customer.phone || '',
    method: i.method, status: i.status[0].toUpperCase() + i.status.slice(1),
    subtotal: i.subtotal, discount: i.discount, gst: i.gst, total: i.total, _cancelled: i.status === 'cancelled',
  }));
  const live = rows.filter((r) => !r._cancelled);
  const sum = (k) => live.reduce((a, r) => a + r[k], 0);
  return {
    name: 'Invoices', title: 'Invoices', rows,
    columns: [
      col('no', 'Invoice', 'text'), col('date', 'Date', 'date'), col('customer', 'Customer', 'text', { width: 26 }),
      col('phone', 'Phone', 'text'), col('method', 'Payment', 'text'), col('status', 'Status', 'text'),
      col('subtotal', 'Subtotal', 'money'), col('discount', 'Discount', 'money'),
      col('gst', 'GST', 'money'), col('total', 'Total', 'money'),
    ],
    totalsOverride: { subtotal: sum('subtotal'), discount: sum('discount'), gst: sum('gst'), total: sum('total') },
    note: 'Totals exclude cancelled invoices.',
  };
}

export function invoiceItemsDataset(state, list = state.invoices) {
  const rows = [];
  for (const i of [...list].sort((a, b) => b.no - a.no)) {
    if (i.status === 'cancelled') continue;
    for (const it of i.items) {
      rows.push({
        no: `RK${i.no}`, date: i.date, customer: i.customer.name, item: it.name, unit: it.unit,
        qty: it.qty, rate: it.rate, amount: it.qty * it.rate,
      });
    }
  }
  return {
    name: 'Invoice items', title: 'Invoice items', rows,
    columns: [
      col('no', 'Invoice'), col('date', 'Date', 'date'), col('customer', 'Customer', 'text', { width: 26 }),
      col('item', 'Item', 'text', { width: 30 }), col('unit', 'Unit'), col('qty', 'Qty', 'num', { total: 'sum' }),
      col('rate', 'Rate', 'money'), col('amount', 'Amount', 'money', { total: 'sum' }),
    ],
  };
}

/** Headline figures for the Summary sheet and the PDF report. */
export function summaryRows(d) {
  const t = d.totals;
  return [
    ['Raw material received', t.rawReceived, 'kg'],
    ['Raw material ground', t.rawGround, 'kg'],
    ['Raw material still in stock', t.rawStock, 'kg'],
    ['Oil produced', t.oilProduced, 'L'],
    ['Cake produced', t.cakeProduced, 'kg'],
    ['Oil yield', t.yieldPer100, 'L per 100 kg'],
    ['Oil filled into bottles', t.oilBottled, 'L'],
    ['Oil left in tank', t.oilTank, 'L'],
    ...SIZES.map((s) => [`${s.label} bottles filled`, d.sizeTotals[s.key].made, 'bottles']),
    ['Bottles in stock', t.bottlesStock, 'bottles'],
    ['Invoices raised', t.invoiceCount, ''],
    ['Total billed', t.billed, 'Rs'],
    ['Paid', t.paid, 'Rs'],
    ['Pending', t.pending, 'Rs'],
  ];
}

export function fullReportDatasets(state, d) {
  return [
    overviewDataset(state, d), intakeDataset(state), grindingDataset(state), bottlingDataset(state),
    stockDataset(state, d), invoicesDataset(state), invoiceItemsDataset(state),
  ];
}

/** Totals row values for on-screen tables (same rules as Excel and PDF). */
export function totalsFor(ds) {
  const out = {};
  ds.columns.forEach((c, i) => {
    if (ds.totalsOverride && c.key in ds.totalsOverride) out[c.key] = ds.totalsOverride[c.key];
    else if (c.total === 'sum') out[c.key] = ds.rows.reduce((a, r) => a + (Number(r[c.key]) || 0), 0);
    else if (i === 0) out[c.key] = 'Total';
  });
  return out;
}
