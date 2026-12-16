import { MATERIALS, SIZES, MAT, SIZE, OIL_DENSITY } from '../config';
import { r3 } from './format';

const EPS = 0.0005;

/** Every stock figure is derived from the records, so nothing can drift out of sync. */
export function derive(state) {
  const raw = {};
  const oil = {};
  const cake = {};
  const bottles = {};
  for (const m of MATERIALS) {
    raw[m.key] = { received: 0, ground: 0, stock: 0, cost: 0 };
    oil[m.key] = { produced: 0, bottled: 0, tank: 0 };
    cake[m.key] = { produced: 0, sold: 0, stock: 0 };
    bottles[m.key] = {};
    for (const s of SIZES) bottles[m.key][s.key] = { made: 0, sold: 0, stock: 0 };
  }
  for (const i of state.intakes) {
    raw[i.material].received += i.qty;
    raw[i.material].cost += i.qty * (i.rate || 0);
  }
  for (const g of state.grindings) {
    raw[g.material].ground += g.raw;
    oil[g.material].produced += g.oil;
    cake[g.material].produced += g.cake;
  }
  for (const b of state.bottlings) {
    for (const [size, n] of Object.entries(b.counts)) {
      bottles[b.oil][size].made += n;
      oil[b.oil].bottled += n * SIZE[size].litres;
    }
  }
  for (const inv of state.invoices) {
    if (inv.status === 'cancelled') continue;
    for (const it of inv.items) {
      if (it.kind === 'bottle') bottles[it.oil][it.size].sold += it.qty;
      else cake[it.oil].sold += it.qty;
    }
  }
  for (const m of MATERIALS) {
    const k = m.key;
    raw[k].stock = r3(raw[k].received - raw[k].ground);
    oil[k].tank = r3(oil[k].produced - oil[k].bottled);
    cake[k].stock = r3(cake[k].produced - cake[k].sold);
    for (const s of SIZES) bottles[k][s.key].stock = bottles[k][s.key].made - bottles[k][s.key].sold;
  }

  const sum = (obj, f) => Object.values(obj).reduce((a, v) => a + f(v), 0);
  const active = state.invoices.filter((i) => i.status !== 'cancelled');
  const sizeTotals = {};
  for (const s of SIZES) {
    sizeTotals[s.key] = {
      made: MATERIALS.reduce((a, m) => a + bottles[m.key][s.key].made, 0),
      stock: MATERIALS.reduce((a, m) => a + bottles[m.key][s.key].stock, 0),
    };
  }
  const totals = {
    rawReceived: sum(raw, (v) => v.received),
    rawGround: sum(raw, (v) => v.ground),
    rawStock: sum(raw, (v) => v.stock),
    oilProduced: sum(oil, (v) => v.produced),
    oilBottled: sum(oil, (v) => v.bottled),
    oilTank: sum(oil, (v) => v.tank),
    cakeProduced: sum(cake, (v) => v.produced),
    cakeStock: sum(cake, (v) => v.stock),
    bottlesMade: sum(sizeTotals, (v) => v.made),
    bottlesStock: sum(sizeTotals, (v) => v.stock),
    billed: active.reduce((a, i) => a + i.total, 0),
    paid: active.filter((i) => i.status === 'paid').reduce((a, i) => a + i.total, 0),
    pending: active.filter((i) => i.status === 'pending').reduce((a, i) => a + i.total, 0),
    invoiceCount: active.length,
  };
  totals.yieldPer100 = totals.rawGround ? (totals.oilProduced / totals.rawGround) * 100 : 0;
  return { raw, oil, cake, bottles, sizeTotals, totals };
}

/** Returns an error message if the records would make any stock negative. */
export function validate(state) {
  const d = derive(state);
  for (const m of MATERIALS) {
    if (d.raw[m.key].stock < -EPS) return `Not enough ${m.raw.toLowerCase()} in stock`;
    if (d.oil[m.key].tank < -EPS) return `Not enough ${m.oil.toLowerCase()} in the tank`;
    if (d.cake[m.key].stock < -EPS) return `Not enough ${m.cake.toLowerCase()} in stock`;
    for (const s of SIZES) {
      if (d.bottles[m.key][s.key].stock < 0) return `Not enough ${m.oil.toLowerCase()} ${s.label} bottles in stock`;
    }
  }
  return null;
}

/** Soft check: oil (by weight) plus cake should not exceed the raw material ground. */
export function massWarning(rawKg, oilL, cakeKg) {
  if (!rawKg || (!oilL && !cakeKg)) return null;
  const out = oilL * OIL_DENSITY + cakeKg;
  if (out > rawKg * 1.02) {
    return `Oil (${Math.round(oilL * OIL_DENSITY)} kg) plus cake (${Math.round(cakeKg)} kg) is more than the ${Math.round(rawKg)} kg ground. Please re-check the figures.`;
  }
  return null;
}

export function sellableItems(state, derived) {
  const items = [];
  for (const m of MATERIALS) {
    for (const s of SIZES) {
      const stock = derived.bottles[m.key][s.key].stock;
      const price = state.prices.bottle[m.key][s.key];
      items.push({ key: `b:${m.key}:${s.key}`, kind: 'bottle', oil: m.key, size: s.key, name: `${m.oil} ${s.label}`, unit: 'bottle', stock, price });
    }
    items.push({
      key: `c:${m.key}`, kind: 'cake', oil: m.key, size: null, name: m.cake, unit: 'kg',
      stock: derived.cake[m.key].stock, price: state.prices.cake[m.key],
    });
  }
  return items;
}

export function priceInvoice(lines, discount, gstRate) {
  const subtotal = lines.reduce((a, l) => a + l.qty * l.rate, 0);
  const disc = Math.min(Math.max(Number(discount) || 0, 0), subtotal);
  const taxable = subtotal - disc;
  const gst = Math.round(taxable * (Number(gstRate) || 0)) / 100;
  return { subtotal, discount: disc, gst, total: taxable + gst };
}

export const matName = (k) => MAT[k]?.name ?? k;
